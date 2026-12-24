#!/usr/bin/env node
// Gewone prijzen per winkel voor "Prijs vergelijken" -> data/schapprijzen.json, eens per week.
// Bronnen: Checkjebon.nl, dat de prijzen van supermarkten verzamelt en hergebruik toestaat
// (https://github.com/supermarkt/checkjebon/wiki, "Open data"), en voor Aldi de productpagina's van aldi.nl.
// Lidl niet: die prijzen heeft Checkjebon van een andere site, en lidl.nl toont er geen.
// Bewaart per boodschap uit boodschappen.txt en per winkel de voordeligste producten per kilo, liter of stuk.
//
//     node scripts/schapprijzen.js              # als de vorige keer een week geleden is
//     node scripts/schapprijzen.js --nu         # meteen
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const UIT = path.join(ROOT, "data", "schapprijzen.json");
const BRON = "https://www.checkjebon.nl/data/supermarkets.json";
// Hun code -> onze winkel. Winkels die de app niet kent, slaan we over.
const WINKELS = { ah: "albert heijn", aldi: "aldi", dekamarkt: "dekamarkt", dirk: "dirk", hoogvliet: "hoogvliet", jumbo: "jumbo", plus: "plus", vomar: "vomar", poiesz: "poiesz" };
const ALDI = "https://www.aldi.nl";
const PER_WINKEL = 3;

// Dezelfde zoek- en rekenregels als in de app.
function regels() {
  const ctx = {
    PLAATSEN: "Utrecht,52.09,5.12,4",
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { getElementById: () => ({}), addEventListener() {} },
  };
  vm.createContext(ctx);
  for (const f of ["basis", "winkels", "status", "zoeken", "plan", "alternatief", "vergelijk"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "js", f + ".js"), "utf8"), ctx, { filename: f });
  return vm.runInContext("({ norm, uitLezen, cls, soort, vergPast, hoeveel, perPrijs, lagen })", ctx);
}
function boodschappen(norm) {
  let afd = "";
  return fs
    .readFileSync(path.join(__dirname, "boodschappen.txt"), "utf8")
    .split("\n")
    .map(r => r.trim())
    .flatMap(r => {
      if (r[0] === "[") afd = r;
      if (!r || /[[#]/.test(r[0])) return [];
      const [links, niet = ""] = r.split("!"),
        [l, zoek = ""] = links.split("="),
        namen = l.split(",").map(norm).filter(Boolean);
      return [{ afd, namen, zoek: zoek.trim() ? zoek.split("|").map(norm) : namen.slice(0, 1), niet: norm(niet).split(" ").filter(Boolean) }];
    });
}
// Waar het woord wel in de naam staat, maar het product iets anders is. Bij een heel assortiment komt dat vaker voor
// dan bij acties: spritsen met roomboter, spinazie "fijn gehakt", babyhapjes met banaan.
const ANDERS =
  /olvarit|confituur|\bjam\b|cultura|brinta|ovenschaal|ovensch|broccoli ov|uitstovers|runderlap|tortilla ?chips|\b\d+ ?(m|mnd|maanden)\b|\b\d+m\d*\b|\bbaby|peuter|\bhond|\bkat(ten)?\b|spritsen|carre|cakes?\b|cakejes|koekjes|kano ?s|wafels|digestive|bruintjes|korrels|spinazie|gehakte|tortellini|ravioli|macaroni ham|ham kaas|bolognese|knabbel|noten\b|flips|olijven|schotel|krieltjes|stoof|maaltijd|roerbak|thuisbakmix|\bmix voor|bakmix|creamer|zakjes|vlaai|taart|smoothie|milkshake|mullermilk|yo to go|gedemineraliseerd|gazeuse|toegevoegd|vegetarisch|vegan|vega\b|sweet chili|cups\b|navulling|cornet|pastasaus|grissini|\bebi\b|surimi|pad thai|gepaneerd|ringe?t?j?e?s\b|davitamon|luier zakjes/;
// Bij groente en fruit is het woord vaak een smaak: citroenwater, knijpfruit met aardbei.
const SMAAKVAN =
  /tablet|slurpfruit|bonne maman|red band|smarties|balconi|pouch|griekse|\bhero\b|daily chef|knijpfruit|fruithap|spread|cakerol|goedemorgen|multivit|\btouch\b|blokjes knoflook|\bpolpa|partjes|geroosterd|creme|ragout|snoep|snack|stemgember|stem gember|bak gember|\bshot|groenteshot|roosvicee|red bull|karvan|tortilla|torti\b|aardappel|airfryer|zuurkool|bonbebe|yogh?|kwark|\btomatenblokjes/;
const mediaan = l => l.slice().sort((a, b) => a - b)[Math.floor(l.length / 2)];
function maak(bron, R = regels()) {
  const woorden = {},
    ook = {},
    pools = [];
  for (const s of bron) {
    const c = WINKELS[s.n];
    if (!c || !Array.isArray(s.d)) continue;
    pools.push([
      c,
      s.d
        .filter(p => p && p.n && +p.p > 0)
        .map(p => {
          const n = String(p.n).trim(),
            f = String(p.s || "").trim();
          return { w: c, ch: c, n, f, d: "", c: R.cls(n), k: R.norm(n + " " + f), e: { p: +p.p } };
        }),
    ]);
  }
  for (const { afd, namen, zoek, niet } of boodschappen(R.norm)) {
    const st = R.soort(namen[0]),
      eigen = [...namen, ...zoek].join(" "),
      mag = a => {
        const x = a.k.match(ANDERS);
        if (/groente|fruit/.test(afd) && a.k.match(SMAAKVAN) && !eigen.includes(a.k.match(SMAAKVAN)[0])) return false;
        if (st === "kaas" && !/kaas|\d\d ?\+/.test(a.k)) return false; // "jong" en "oud" zeggen nog niet dat het kaas is
        return (!x || eigen.includes(x[0])) && !a.k.split(" ").some(w => niet.includes(w)) && (!st || [st, null].includes(R.soort(a.n)));
      };
    const per = [];
    for (const [c, pool] of pools) {
      // De eerste zoekterm die iets oplevert: zo staat bij elke winkel dezelfde soort melk of kaas.
      let l = [];
      for (const z of zoek) {
        l = R.vergPast(z, pool).filter(mag).map(a => ({ a, m: R.hoeveel(a.n + " " + a.f, "", namen[0]) })).filter(x => x.m && !(x.m.u === "ml" && /groente|fruit/.test(afd) && !/conserven/.test(afd)));
        if (l.length) break;
      }
      for (const x of l) per.push({ c, ...x, p: R.perPrijs(x.a.e.p, x.m) });
    }
    // Per winkel de eenheid die er het meest voorkomt, anders vergelijk je stuks met kilo's.
    const best = {};
    for (const c of new Set(per.map(x => x.c))) {
      const l = per.filter(x => x.c === c),
        tel = {};
      for (const x of l) tel[x.m.u] = (tel[x.m.u] || 0) + 1;
      const u = Object.keys(tel).sort((p, q) => tel[q] - tel[p])[0];
      best[c] = l.filter(x => x.m.u === u).sort((p, q) => p.p - q.p);
    }
    // Veel goedkoper dan overal is meestal een fout in de bron (een verkeerd gewicht).
    const uit = {};
    for (const [c, l] of Object.entries(best)) {
      const ander = Object.values(best).filter(b => b[0].m.u === l[0].m.u).map(b => b[0].p),
        alle = l.filter(x => ander.length < 3 || x.p >= 0.23 * mediaan(ander)),
        // Bij papier ook de voordeligste per aantal lagen, anders staat er alleen 2-laags.
        laag = alle.filter((x, i) => R.lagen(x.a.n) && alle.findIndex(y => R.lagen(y.a.n) === R.lagen(x.a.n)) === i),
        goed = [...new Set([...laag, ...alle])].slice(0, Math.max(PER_WINKEL, laag.length));
      if (goed.length) uit[c] = goed.map(({ a }) => [a.n, a.f, a.e.p]);
    }
    if (!Object.keys(uit).length) continue;
    woorden[namen[0]] = uit;
    for (const n of namen.slice(1)) ook[n] = namen[0];
  }
  return { woorden, ook };
}
// Alle producten van aldi.nl, van de afdelingspagina's uit hun sitemap (robots.txt staat dat toe). Zelfde vorm als Checkjebon.
function aldiPagina(html) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s),
    begin = m && JSON.parse(m[1]).props.pageProps.algoliaState;
  return Object.values((begin && begin.initialResults) || {})
    .flatMap(x => x.results || [])
    .flatMap(x => x.hits || [])
    .map(h => ({ n: h.name, s: (h.salesUnit || "").replace(/\.$/, ""), p: ((h.currentPrice || {}).strikePrice || {}).strikePriceValue || (h.currentPrice || {}).priceValue }));
}
async function haal(url) {
  const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; Mazzelkar; wekelijks)" }, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${url} gaf ${r.status}`);
  return r;
}
async function aldi() {
  const kaart = await (await haal(ALDI + "/sitemaps/.aldi-nord-sitemap-pages.xml")).text(),
    paginas = [...new Set(kaart.match(/https:\/\/www\.aldi\.nl\/producten\/[a-z-]+\/[^<]+\.html/g) || [])].filter(u => !/aldi-merken/.test(u)),
    uit = new Map();
  const werk = async () => {
    for (let u; (u = paginas.pop()); ) for (const p of aldiPagina(await (await haal(u)).text())) uit.set(p.n + "|" + p.s, p);
  };
  await Promise.all([werk(), werk(), werk()]);
  return { n: "aldi", d: [...uit.values()] };
}

const perWinkel = w => Object.values(w).reduce((t, x) => (Object.keys(x).forEach(c => (t[c] = (t[c] || 0) + 1)), t), {});
// Levert een winkel ineens veel minder op, dan is de bron veranderd: dan blijven de oude prijzen van die winkel staan.
function samen(oud, nieuw, vandaag) {
  const op = {},
    had = perWinkel(oud ? oud.woorden : {}),
    heeft = perWinkel(nieuw.woorden),
    gemist = [];
  for (const c of new Set([...Object.keys(had), ...Object.keys(heeft)])) {
    if ((heeft[c] || 0) >= 0.6 * (had[c] || 0)) {
      op[c] = vandaag;
      continue;
    }
    gemist.push(c);
    op[c] = oud.op[c];
    for (const w of Object.values(nieuw.woorden)) delete w[c];
    for (const [k, w] of Object.entries(oud.woorden)) if (w[c]) (nieuw.woorden[k] = nieuw.woorden[k] || {})[c] = w[c];
  }
  return { d: { op, ...nieuw }, gemist };
}
const regel = d =>
  `{"op":${JSON.stringify(d.op)},"ook":${JSON.stringify(d.ook)},"woorden":{\n` +
  Object.entries(d.woorden).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n") +
  "\n}}\n";

// Winkels die uit staan in data/winkels.json gaan er meteen uit, ook als de rest nog geen week oud is.
function zonder(d, uit) {
  const op = Object.fromEntries(Object.entries(d.op).filter(([c]) => !uit.has(c))),
    woorden = {};
  for (const [k, w] of Object.entries(d.woorden)) {
    const over = Object.entries(w).filter(([c]) => !uit.has(c));
    if (over.length) woorden[k] = Object.fromEntries(over);
  }
  return { ...d, op, ook: Object.fromEntries(Object.entries(d.ook).filter(([, k]) => woorden[k])), woorden };
}
async function main() {
  const uit = regels().uitLezen(JSON.parse(fs.readFileSync(path.join(ROOT, "data", "winkels.json"), "utf8"))),
    was = fs.existsSync(UIT) ? JSON.parse(fs.readFileSync(UIT, "utf8")) : null,
    oud = was && zonder(was, uit),
    vandaag = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });
  if (was && Object.keys(oud.op).length < Object.keys(was.op).length) fs.writeFileSync(UIT, regel(oud));
  // De nieuwste datum telt: een winkel die niets oplevert, laat de rest niet elke dag opnieuw ophalen.
  if (oud && !process.argv.includes("--nu") && (new Date(vandaag) - new Date(Object.values(oud.op).sort().pop())) / 864e5 < 7) return console.log("Nog geen week oud.");
  const bronnen = await Promise.allSettled([haal(BRON).then(r => r.json()), uit.has("aldi") ? [] : aldi().then(a => [a])]);
  for (const b of bronnen) if (b.status === "rejected") console.error(b.reason.message);
  const { d, gemist } = samen(oud, maak(bronnen.flatMap(b => b.value || []).filter(s => !uit.has(WINKELS[s.n]))), vandaag);
  if (Object.values(d.op).includes(vandaag)) fs.writeFileSync(UIT, regel(d));
  console.log(`${Object.keys(d.woorden).length} boodschappen. Per winkel: ${JSON.stringify(perWinkel(d.woorden))}`);
  if (gemist.length) throw new Error(`Te weinig prijzen, oude blijven staan: ${gemist.join(", ")}`);
}
module.exports = { zonder, maak, regel, samen, aldiPagina, aldi };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
