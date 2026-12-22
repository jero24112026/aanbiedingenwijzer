// Gerechten: zoeken op wens, varianten kiezen, ingrediënten omrekenen, historie en favorieten.
// Zonder scherm (dat staat in gerechtscherm.js); ook de weekplanner gebruikt deze functies.
"use strict";
let GERD = null; // data/gerechten.json
let GERECHTEN = [];
const GER = new Map();
const GERECHT = id => GER.get(id) || null;

// --- Laden: vaste gerechten, plus elke combinatie van hoofdonderdeel, groente en basis ---
let gerBezig = null;
function gerechtenLaden() {
  gerBezig =
    gerBezig ||
    fetch("data/gerechten.json")
      .then(r => {
        if (!r.ok) throw new Error("gerechten.json");
        return r.json();
      })
      .then(gerechtenZetten)
      .catch(e => {
        gerBezig = null;
        throw e;
      });
  return gerBezig;
}
function gerechtenZetten(d) {
  GERD = d;
  const L = d.gerechten.map(g => gerechtMaak({ ...g, delen: [g.i] }));
  for (const h of d.hoofd)
    for (const gr of d.groenten)
      for (const b of d.basis) {
        if (!(h.b || ["aardappel"]).includes(b.i)) continue;
        L.push(
          gerechtMaak({
            i: [h.i, gr.i, b.i].join("."),
            n: `${h.n} met ${gr.n} en ${b.n}`,
            kort: `${h.n} met ${gr.n}`,
            z: [h.z, gr.z].filter(Boolean).join(" "),
            g: [...h.g, "groente", ...b.g],
            v: [...(h.v || []), "groente", ...b.v],
            x: [...h.x, ...gr.x, ...(b.x || [])],
            p: h.p + gr.p + b.p,
            m: h.m + 5 + b.m,
            t: h.t,
            sz: gr.sz,
            s: [...h.s, "{#groente}", ...(b.s || [])],
            groente: gr,
            delen: [h.i, gr.i],
          }),
        );
      }
  GERECHTEN = L;
  GER.clear();
  for (const g of L) GER.set(g.id, g);
  return L;
}
const gerOpties = (bron, v) => {
  const o = GERD.vragen[v].o;
  return v === "groente" && bron.groente ? bron.groente.w.map(i => o.find(x => x.i === i)) : o;
};
function gerechtMaak(bron) {
  const g = {
    id: bron.i,
    naam: bron.n,
    tags: bron.g,
    zondag: ["bijzonder", "soep", "stoof"].some(t => bron.g.includes(t)),
    feest: bron.g.includes("feest"),
    bbq: bron.g.includes("bbq"),
    vragen: (bron.v || []).map(v => ({
      id: v,
      vraag: v === "groente" && bron.groente ? `Hoe wil je de ${bron.groente.n}?` : GERD.vragen[v].v,
      opties: gerOpties(bron, v).map(o => ({ id: o.i, naam: o.n })),
    })),
    bron,
  };
  Object.assign(g, gerechtTelling(g, gerechtKeuze(g, {})));
  const w = s => norm(s).split(" ").filter(Boolean),
    opt = (bron.v || []).map(v => gerOpties(bron, v)),
    optW = o => w([o.n, o.w, o.t, ...(o.x || [])].filter(Boolean).join(" "));
  g.zoek = {
    naam: w([bron.n, bron.z, bron.i].filter(Boolean).join(" ")),
    ing: w(bron.x.join(" ").replace(/\{\w+\}/g, "")),
    optie: opt.flat().flatMap(optW),
    eerste: opt.flatMap(o => optW(o[0])),
  };
  return g;
}

// --- Varianten: per vraag de gekozen optie, anders de eerste ---
function gerechtKeuze(g, antwoorden) {
  const k = {};
  for (const v of g.bron.v || []) {
    const o = gerOpties(g.bron, v);
    k[v] = o.find(x => x.i === (antwoorden || {})[v]) || o[0];
  }
  return k;
}
function gerechtTelling(g, keuze) {
  const b = g.bron;
  let min = b.m,
    prijs = b.p,
    tot = b.t || b.m,
    naast = 0;
  for (const [v, o] of Object.entries(keuze)) {
    min += o.m || 0;
    prijs += o.p || 0;
    // Aardappelen garen terwijl de rest opstaat; andere keuzes maken het gerecht zelf langer.
    if (v === "aardappel") naast = 25 + (o.m || 0) + (o.r || 0);
    else tot += (o.m || 0) + (o.r || 0);
  }
  return { min, totaal: Math.max(min, tot, naast), prijs: r2(prijs) };
}
function gerechtMet(id, antwoorden, personen = 4) {
  const g = GERECHT(id);
  if (!g) return null;
  const b = g.bron,
    keuze = gerechtKeuze(g, antwoorden);
  const vul = s =>
    s.replace(/\{#?(\w+)\}/g, (heel, v) => {
      const o = keuze[v];
      if (v === "g") return b.groente.n;
      if (v === "k") return b.groente.k;
      return !o ? heel : heel[1] === "#" ? o.s || "" : o.w || o.n.toLowerCase();
    });
  const regels = [...b.x, ...Object.values(keuze).flatMap(o => o.x || [])];
  // Stappen van een keuze: waar {#vraag} staat; anders vuur, deeg en aardappelen vooraan en de rest achteraan.
  const los = eerst =>
    Object.entries(keuze)
      .filter(([v, o]) => o.s && !b.s.includes(`{#${v}}`) && /^(vuur|rook|deeg|aardappel)$/.test(v) === eerst)
      .map(([, o]) => o.s);
  const a = keuze.aardappel;
  return {
    id,
    naam: !a ? g.naam : b.kort ? `${b.kort} en ${a.t}` : g.naam + (!/ met /.test(g.naam) ? " met " : / en /.test(g.naam) ? ", met " : " en ") + a.t,
    ...gerechtTelling(g, keuze),
    ingredienten: gerOptellen(regels.map(r => gerSchaal(vul(r), personen / 4))),
    stappen: [...los(true), ...b.s, ...los(false)].map(s => vul(vul(s))).filter(Boolean),
  };
}

// --- Hoeveelheden: de gegevens zijn voor 4 personen ---
const GERMV = Object.fromEntries(
  "ui:uien,ei:eieren,appel:appels,aardappel:aardappelen,aubergine:aubergines,avocado:avocado's,bakje:bakjes,biefstuk:biefstukken,blik:blikken,blikje:blikjes,bosje:bosjes,bosui:bosuien,bouillonblokje:bouillonblokjes,braadworst:braadworsten,broodje:broodjes,hamburgerbroodje:hamburgerbroodjes,pitabroodje:pitabroodjes,naanbrood:naanbroden,citroen:citroenen,limoen:limoenen,courgette:courgettes,eendenborstfilet:eendenborstfilets,fles:flessen,flesje:flesjes,jeneverbes:jeneverbessen,karbonade:karbonades,kippendij:kippendijen,kippenpoot:kippenpoten,komkommer:komkommers,krop:kroppen,kruidnagel:kruidnagels,lamskotelet:lamskoteletten,laurierblaadje:laurierblaadjes,lekkerbekje:lekkerbekjes,maiskolf:maiskolven,paprika:paprika's,peper:pepers,plakje:plakjes,pompoen:pompoenen,portobello:portobello's,pot:potten,potje:potjes,prei:preien,rol:rollen,sinaasappel:sinaasappels,slavink:slavinken,sneetje:sneetjes,steel:stelen,stokbrood:stokbroden,stronk:stronken,stronkje:stronkjes,takje:takjes,teen:tenen,tomaat:tomaten,wortel:wortels,zak:zakken,zakje:zakjes,pak:pakken,reep:repen,stukje:stukjes,chorizo:chorizo's,rookworst:rookworsten,runderrookworst:runderrookworsten,varkensschnitzel:varkensschnitzels,kipschnitzel:kipschnitzels,schnitzel:schnitzels,kaasschnitzel:kaasschnitzels,runderhamburger:runderhamburgers,kipburger:kipburgers,burger:burgers,tortillawrap:tortillawraps,wrap:wraps,maistortilla:maistortilla's,kip:kippen,bloemkool:bloemkolen,knolselderij:knolselderijen,venkel:venkels"
    .split(",")
    .map(p => p.split(":")),
);
const GEREV = Object.fromEntries(Object.entries(GERMV).map(([e, m]) => [m, e]));
const gerGetal = v => {
  const h = Math.floor(v);
  if (Math.abs(v - h - 0.5) < 0.01) return (h || "") + "½";
  return String(r2(v)).replace(".", ",");
};
function gerSchaal(regel, f) {
  const m = regel.match(/^(\d+(?:\.\d+)?) (\S+)(.*)$/);
  if (!m || m[2] === "snuf") return regel;
  let [, n, een, rest] = m;
  n = +n * (/houtskool|briketten|rookhout|aanmaakblokjes|gasfles|rookplank/.test(regel) ? 1 : f);
  if (een === "kg" || een === "l") {
    if (n < 1) [n, een] = [n * 1000, een === "kg" ? "g" : "ml"];
    else return `${gerGetal(Math.round(n * 10) / 10)} ${een}${rest}`;
  }
  if (een === "g" || een === "ml") {
    const stap = n < 50 ? 5 : n < 200 ? 10 : 25;
    return `${Math.max(stap, Math.round(n / stap) * stap)} ${een}${rest}`;
  }
  if (een === "el" || een === "tl") return `${gerGetal(Math.max(0.5, Math.round(n * 2) / 2))} ${een}${rest}`;
  // Een bosje of potje is snel genoeg; van losse stuks liever één te veel dan te weinig.
  n = /^(bosje|potjes?|fles|flesje|pak|zakjes?|reep|stukje)$/.test(een) ? Math.max(1, Math.round(n)) : Math.max(1, Math.ceil(n - 0.01));
  return `${n} ${gerVorm(n, een + rest)}`;
}
// "2 rode peper" -> "rode pepers", "1 uien" -> "ui".
function gerVorm(n, tekst) {
  const w = tekst.split(" "),
    i = w.slice(0, 3).findIndex(x => GERMV[x] || GEREV[x]);
  if (i >= 0) w[i] = n === 1 ? GEREV[w[i]] || w[i] : GERMV[w[i]] || w[i];
  return w.join(" ");
}
// Staat hetzelfde er twee keer (boter in het gerecht en in de puree), dan wordt het één regel.
function gerOptellen(regels) {
  const m = new Map();
  for (const r of regels) {
    const d = r.match(/^(\d+) (.+)$/),
      k = d ? gerVorm(1, d[2]) : r;
    m.set(k, d ? (m.get(k) || 0) + +d[1] : null);
  }
  return [...m].map(([k, n]) => (n == null ? k : `${n} ${gerVorm(n, k)}`));
}

// --- Wensen begrijpen: "groente, vlees en iets met aardappelen, geen vis" ---
const GERSTOP = new Set(
  "ik wil graag iets wat met en of een de het van voor uit op in bij er erbij eten gerecht gerechten maaltijd lekker lekkere zin heb wel maar ook niet te als dan die dat vanavond vandaag simpel gewoon paar veel weinig verse soort".split(" "),
);
const GERTAG = {};
for (const r of [
  "vega vegetarisch vegetarische vegetaris vleesloos",
  "groente groenten groentes",
  "aardappel aardappelen aardappels aardappeltjes piepers",
  "pasta pastas",
  "rijst",
  "soep soepen soepje",
  "stoof stoofpot stoofpotje stoofpotjes stoofpotten stoofvlees stoofschotel",
  "bbq barbecue barbecuen bbqen",
  "vis visje",
  "vlees vleesje",
  "kip",
  "feest feestdag feestelijk kerst kerstdiner pasen",
  "bijzonder uitgebreid",
  "ei eieren eitje",
  "noedels noedel mie",
  "salade salades",
  "wraps wrap",
  "varken varkensvlees",
  "rund rundvlees",
  "stamppot stamppotten",
  "peulvruchten",
  "oven ovengerecht",
  "brood broodje broodjes",
]) {
  const w = r.split(" ");
  for (const x of w) GERTAG[x] = w[0];
}
function gerWensen(wens) {
  const wel = [],
    niet = [];
  for (const deel of String(wens || "").split(/[,;.\n]/)) {
    let uit = false;
    for (const w of norm(deel).split(" ").filter(Boolean)) {
      if (/^(geen|zonder)$/.test(w)) uit = true;
      else if (/^(wel|maar|met)$/.test(w)) uit = false;
      else if (!GERSTOP.has(w)) (uit ? niet : wel).push(w);
    }
  }
  return { wel, niet };
}
const gerIn = (t, ws) =>
  ws.some(w => w === norm(GERMV[t] || GEREV[t] || t) || w === t || stem(w) === stem(t) || (t.length >= 3 && w.endsWith(t)) || (t.length >= 4 && w.startsWith(stem(t))));
function gerWoord(g, t) {
  if (t === "snel" || t === "snelle") return g.min <= 25 && g.totaal <= 30 ? 3 : 0;
  if (t === "goedkoop" || t === "goedkope") return g.prijs <= 2 ? 3 : 0;
  if (t === "zondag") return g.zondag ? 3 : 0;
  if (GERTAG[t] && g.tags.includes(GERTAG[t])) return 3;
  if (gerIn(t, g.zoek.naam)) return 3;
  // "Vis" of "soep" gaat over het gerecht zelf, niet over visbouillon of soepgroente.
  if (GERTAG[t]) return 0;
  return gerIn(t, g.zoek.ing) ? 2 : gerIn(t, g.zoek.optie) ? 1.5 : 0;
}
// 0 = past niet. Elk woord uit de wens moet passen.
function gerechtScore(g, wens) {
  const W = typeof wens === "object" && wens ? wens : gerWensen(wens);
  for (const t of W.niet)
    if (g.tags.includes(GERTAG[t] || t) || gerIn(t, g.zoek.naam) || gerIn(t, g.zoek.ing) || gerIn(t, g.zoek.eerste)) return 0;
  let s = 1;
  for (const t of W.wel) {
    const v = gerWoord(g, t);
    if (!v) return 0;
    s += v;
  }
  return s;
}
// Woorden die bij geen enkel gerecht passen, om te kunnen melden.
const gerechtOnbekend = wens => gerWensen(wens).wel.filter(t => !GERECHTEN.some(g => gerWoord(g, t)));
// "Mager gehakt" of "frietjes" in de wens kiest vast het juiste antwoord.
function gerechtBegin(id, wens) {
  const g = GERECHT(id),
    a = {},
    { wel } = gerWensen(wens);
  for (const v of (g && g.bron.v) || []) {
    let best = 0;
    for (const o of gerOpties(g.bron, v)) {
      const ws = norm([o.n, o.w, o.t].filter(Boolean).join(" ")).split(" "),
        n = wel.filter(t => gerIn(t, ws)).length;
      if (n > best) {
        best = n;
        a[v] = o.i;
      }
    }
  }
  return a;
}

const gerSeizoen = (sz, m) => !sz || (sz[0] <= sz[1] ? m >= sz[0] && m <= sz[1] : m >= sz[0] || m <= sz[1]);
// Beste eerst en gevarieerd. Past niets, dan is de lijst leeg.
function gerechtenZoeken({ wens = "", maxMin, maxPrijs, dag = "", soort = "", niet = [], aantal = 5, zaad = "", maand = +TODAY.slice(5, 7) } = {}) {
  const W = gerWensen(wens),
    weg = new Set(niet),
    toen = new Map(GERO.hist.map(h => [h.id, h])),
    bbqMag = soort === "bbq" || W.wel.some(t => GERTAG[t] === "bbq") || (maand >= 5 && maand <= 9);
  let L = [];
  for (const g of GERECHTEN) {
    if (weg.has(g.id) || (maxMin && g.min > maxMin) || (maxPrijs && g.prijs > maxPrijs)) continue;
    if ((soort && !g.tags.includes(soort)) || (g.bbq && !bbqMag)) continue;
    let s = gerechtScore(g, W);
    if (!s) continue;
    if (!gerSeizoen(g.bron.sz, maand)) s -= 4;
    if (dag === "feest") s += g.feest ? 4 : g.zondag ? 1 : 0;
    else if (dag === "zondag") s += g.zondag ? 2.5 : 0;
    else s -= (g.feest ? 2 : 0) + (g.totaal > 90 ? 1 : 0);
    const h = toen.get(g.id);
    if (h) s -= h.k ? 2 : 1;
    L.push([g, s + rnd(zaad + "|" + g.id) * 2]);
  }
  // Steeds het beste gerecht kiezen; wat lijkt op een eerdere keuze zakt.
  const uit = [];
  while (uit.length < aantal && L.length) {
    let b = 0;
    for (let i = 1; i < L.length; i++) if (L[i][1] > L[b][1]) b = i;
    const [g] = L.splice(b, 1)[0];
    uit.push(g);
    for (const x of L) {
      if (x[0].bron.delen[0] === g.bron.delen[0]) x[1] -= 3;
      if (g.bron.delen[1] && x[0].bron.delen[1] === g.bron.delen[1]) x[1] -= 1.5;
      if (g.bron.groente && x[0].bron.groente) x[1] -= 0.5;
      for (const t of g.tags) if (/^(kip|vis|vega|rund|varken|pasta|rijst|soep|stoof|noedels|wraps)$/.test(t) && x[0].tags.includes(t)) x[1] -= 0.4;
    }
  }
  return uit;
}

// --- Historie en favorieten: alleen op dit toestel ---
const GERO = Object.assign({ personen: 2, hist: [], fav: [] }, lees("gerechten", {}));
const gerBewaar = () => bewaar("gerechten", GERO);
// gekozen = true: de boodschappen staan op het lijstje of het gerecht staat in de weekplanner.
function gerechtOnthoud(id, antwoorden, gekozen = false) {
  const oud = GERO.hist.find(h => h.id === id);
  GERO.hist = [
    { id, a: antwoorden || (oud && oud.a) || {}, d: TODAY, k: gekozen || !!(oud && oud.k) },
    ...GERO.hist.filter(h => h.id !== id),
  ].slice(0, 200);
  gerBewaar();
}
const gerechtHistorie = () => GERO.hist.filter(h => GERECHT(h.id));
const gerechtFavorieten = () => GERO.fav.filter(f => GERECHT(f.id));
const gerechtIsFav = id => GERO.fav.some(f => f.id === id);
function gerechtFavoriet(id, antwoorden) {
  if (gerechtIsFav(id)) GERO.fav = GERO.fav.filter(f => f.id !== id);
  else GERO.fav.unshift({ id, a: antwoorden || {} });
  gerBewaar();
  return gerechtIsFav(id);
}
