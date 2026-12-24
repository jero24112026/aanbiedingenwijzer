// Prijzen vergelijken: tekst van een schapkaartje of verpakking lezen, en uitrekenen waar het product per rol,
// stuk, kilo of liter het goedkoopst is. Zonder scherm; dat staat in js/vergelijkscherm.js.
// Ook gebruikt door scripts/schapprijzen.js.
"use strict";
let SCHAPP = null; // data/schapprijzen.json: { op: { aldi: datum }, woorden: { toiletpapier: { aldi: [[naam, formaat, prijs]] } }, ook: { "wc papier": "toiletpapier" } }

const VMAAT = { kilo: [1000, "g"], kg: [1000, "g"], gram: [1, "g"], gr: [1, "g"], g: [1, "g"], liter: [1000, "ml"], ltr: [1000, "ml"], l: [1000, "ml"], cl: [10, "ml"], dl: [100, "ml"], ml: [1, "ml"] };
const VEENHEID = "(kilo|kg|gram|gr|g|liter|ltr|cl|dl|ml|l)\\b";
const VGETAL = "(\\d+(?:[.,]\\d+)?)";
const VTEL = "(?:toilet|keuken|wc-?)?(?:rol(?:len)?|stuks?|st|tabletten|capsules|pads|cups|luiers|doekjes|zakjes|eieren|vaatwastabletten)\\b";
// Bij deze producten telt het aantal en niet het gewicht.
const VSTUKS = /papier|luier|doekjes|vaatwas|keukenrol|koffie(pads|cups)|eieren|tissues|zakdoek|vuilniszak|afvalzak|batterij/;
const VNAAM = [
  [/papier|keukenrol/, "rol"],
  [/luier/, "luier"],
  [/eieren|\bei\b/, "ei"],
];
const vGetal = t => +t.replace(",", ".");
// "2 of 3 stuks" en "100-150 g": dan weten we niet waar de prijs bij hoort.
const VREEKS = /\d\s*(-|\/|,|en|of|tot)\s*$/;

// Hoeveel zit erin? -> { v, u } met u = "g", "ml", "st" of "was", of null als het niet zeker is.
// `deal` is de actietekst: bij "3 voor 5,00" geldt de prijs per verpakking.
function hoeveel(tekst, deal, soortnaam) {
  const t = tekst.toLowerCase().replace(/m\.u\.v.*/, "").replace(/×/g, "x"),
    stuks = VSTUKS.test(soortnaam || t);
  let m;
  // "12=18 rollen": 12 dikke rollen die volgens het merk gelijk zijn aan 18 gewone.
  if ((m = t.match(/(\d+)\s*=\s*(\d+)/))) return { v: +m[2], u: "st", telt: +m[1] };
  if ((m = t.match(/(\d+)\s*(?:wasbeurten|wasbeurt|wassingen|sc\b)/))) return VREEKS.test(t.slice(0, m.index)) || t.match(/\d+\s+of\s+[a-z ]*\d+\s*wasb/) ? null : { v: +m[1], u: "was" };
  const tel = () => {
    const l = [...t.matchAll(new RegExp("(\\d+)\\s*" + VTEL, "g"))].filter(x => +x[1]);
    if (new Set(l.map(x => x[1])).size === 1) return VREEKS.test(t.slice(0, l[0].index)) ? null : { v: +l[0][1], u: "st" };
    return !l.length && /\bper stuk\b/.test(t) ? { v: 1, u: "st" } : null;
  };
  if (stuks) return tel();
  const maal = (n, g, e) => ({ v: +n * vGetal(g) * VMAAT[e][0], u: VMAAT[e][1] });
  if ((m = t.match(new RegExp(`(\\d+)\\s*x\\s*${VGETAL}\\s*${VEENHEID}`)))) return maal(m[1], m[2], m[3]);
  if ((m = t.match(new RegExp(`(?:(\\d+)-pack|(?:tray|krat|doos|set|pak) van (\\d+))[^\\d]*à\\s*${VGETAL}\\s*${VEENHEID}`)))) return maal(m[1] || m[2], m[3], m[4]);
  if (/\d-?pack|tray|krat|\bset\b/.test(t)) return null;
  const n = t.match(/(?:^|\s)(\d+)\s+[a-z/]+\s+à/);
  if (n && +n[1] > 1 && !(deal || "").startsWith(n[1] + " voor")) return null;
  const l = [...t.matchAll(new RegExp(`${VGETAL}\\s*${VEENHEID}`, "g"))].filter(x => vGetal(x[1]));
  if (l.length) {
    const alle = l.map(x => maal(1, x[1], x[2]));
    // Meer dan één maat, of een reeks ervoor: niet zeker.
    if (VREEKS.test(t.slice(0, l[0].index)) || alle.some(x => x.v !== alle[0].v || x.u !== alle[0].u)) return null;
    return alle[0];
  }
  if (/\b(per|los per) (kilo|kg)\b/.test(t)) return { v: 1000, u: "g" };
  if (/\bper liter\b/.test(t)) return { v: 1000, u: "ml" };
  return tel();
}
const lagen = t => {
  const m = t.match(/(\d)\s*-?\s*laa?g/i);
  return m ? +m[1] : null;
};
// De naam van de eenheid waarin we vergelijken.
const perNaam = (u, term) => (u === "g" ? "kilo" : u === "ml" ? "liter" : u === "was" ? "wasbeurt" : (VNAAM.find(([re]) => re.test(term)) || [0, "stuk"])[1]);
const perPrijs = (p, m) => (p / m.v) * (m.u === "g" || m.u === "ml" ? 1000 : 1);

// --- Een schapkaartje of verpakking lezen ---
// Een prijs per kilo, liter of rol staat klein op het kaartje en is niet de prijs die je betaalt.
const VPER = /\bper\s*(kilo|kg|liter|ltr|l|100|stuk|st|rol|wasbeurt|eenheid)\b|\/\s*(kg|l|st)\b|(kilo|kg|liter|stuks?|rol)prijs|prijs per/i;
function leesPrijs(tekst) {
  const kand = [];
  for (const regel of tekst.split("\n")) {
    const r = regel.replace(/\d{1,2}[-.\/]\d{1,2}[-.\/]\d{2,4}/g, " "); // datums
    if (VPER.test(r)) continue;
    for (const m of r.matchAll(/(voor\s*)?(?:€\s*)?(\d{1,3})\s?[.,]\s?(\d{2})(?!\d)(?!\s*(?:kilo|kg|gram|gr|g|liter|ltr|l|cl|ml|%)\b)/gi)) {
      const twee = r.slice(0, m.index).match(/(\d+)\s*$/) && m[1]; // "2 voor 5,00"
      kand.push({ p: +(m[2] + "." + m[3]), n: twee ? +r.slice(0, m.index).match(/(\d+)\s*$/)[1] : 1, voor: !!m[1] });
    }
  }
  if (!kand.length)
    // Grote cijfers met kleine centen worden vaak gelezen als "6 49".
    for (const regel of tekst.split("\n")) {
      const m = regel.trim().match(/^€?\s*(\d{1,2})\s(\d{2})$/);
      if (m) kand.push({ p: +(m[1] + "." + m[2]), n: 1 });
    }
  const voor = kand.filter(k => k.voor && k.p > 0),
    k = (voor.length ? voor : kand.filter(x => x.p > 0)).sort((a, b) => a.p - b.p)[0];
  return k ? r2(k.p / (k.n || 1)) : null;
}
// De kleine prijs per kilo, liter of rol op het kaartje, om de grote prijs mee te controleren.
function leesPer(tekst) {
  for (const r of tekst.split("\n")) {
    const m = VPER.test(r) && r.match(/(\d{1,3})[.,](\d{2})(?!\d)/);
    if (m) return +(m[1] + "." + m[2]);
  }
  return null;
}
// Grote cijfers worden soms verkeerd gelezen (7,99 als 1,99). Daarom lezen we de foto in meer maten: de prijs is
// zeker als hij klopt met de prijs per rol of kilo, of als alle keren hetzelfde uitkomt.
function kiesPrijs(teksten, m) {
  const l = teksten.map(leesPrijs).filter(Boolean);
  if (!l.length) return { prijs: null, zeker: false };
  const per = teksten.map(leesPer).find(Boolean),
    klopt = p => !!(m && per) && [m.v, m.telt, m.v / 1000, m.v / 100].some(x => x && Math.abs(per * x - p) <= 0.04 * p),
    n = p => l.filter(x => x === p).length,
    best = l.find(klopt) || l.slice().sort((a, b) => n(b) - n(a))[0];
  return { prijs: best, zeker: klopt(best) || (n(best) === l.length && l.length > 1) };
}
// Scheelt een woord hoogstens één letter? Het leesprogramma leest soms een letter verkeerd.
function bijna(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}
const vergWoorden = () => [
  ...new Set([
    ...Object.values((PROD && PROD.woorden) || {}).flatMap(Object.keys),
    ...Object.keys((SCHAPP && SCHAPP.woorden) || {}),
    ...SOORT.map(s => s[0]).filter(s => s !== "spullen" && s !== "gebak"),
  ]),
];
// Welke boodschap staat er op de foto? Het langste bekende woord wint; een heel woord gaat voor een deel van een woord.
function leesProduct(tekst, woorden) {
  let best = null;
  for (const regel of tekst.split("\n")) {
    const ws = norm(regel).split(" ").filter(Boolean);
    if (!ws.length) continue;
    for (const w of woorden) {
      let q = 3;
      for (const d of norm(w).split(" ")) q = Math.min(q, wq(d, ws) >= 3 ? 3 : wq(d, ws) === 2 && d.length > 3 ? 2 : d.length > 6 && ws.some(x => bijna(x, d)) ? 2 : 0);
      const s = q && w.length + (q === 3 ? 2 : 0);
      if (s && (!best || s > best.s)) best = { t: w, s, regel: regel.trim() };
    }
  }
  // Onbekend product: neem de regel met de meeste letters, dan kan de gebruiker hem verbeteren.
  if (!best) {
    const r = tekst.split("\n").map(x => x.replace(/[^\p{L}\s&'-]/gu, " ").replace(/\s+/g, " ").trim()).filter(x => x.length > 3 && !VPER.test(x)).sort((a, b) => b.length - a.length)[0];
    return r ? { t: r.slice(0, 60), regel: r, onzeker: true } : null;
  }
  return best;
}
function leesKaartje(tekst, woorden, extra) {
  const w = leesProduct(tekst, woorden),
    // Per regel zoeken, zodat de prijs per kilo niet als inhoud telt.
    m = tekst.split("\n").filter(r => !VPER.test(r)).map(r => {
      const h = hoeveel(r.replace(/€\s*\d+[.,]\d{2}/g, ""), "", w ? w.t : "");
      return h && !/per stuk/i.test(r) ? h : null;
    }).find(Boolean);
  const k = kiesPrijs([tekst, ...(extra || [])], m);
  return { prijs: k.prijs, zeker: k.zeker, t: w ? w.t : "", onzeker: !w || !!w.onzeker, regel: w ? w.regel : "", inhoud: m ? inhoudTekst(m, w ? w.t : "") : "", laag: lagen(tekst) };
}
function inhoudTekst(m, term) {
  const g = v => v.toLocaleString("nl-NL", { maximumFractionDigits: 2, useGrouping: false });
  if (m.u === "g") return m.v >= 1000 ? g(m.v / 1000) + " kg" : g(m.v) + " g";
  if (m.u === "ml") return m.v >= 1000 ? g(m.v / 1000) + " l" : g(m.v) + " ml";
  if (m.u === "was") return g(m.v) + " wasbeurten";
  return (m.telt ? m.telt + "=" : "") + g(m.v) + (perNaam("st", term) === "rol" ? " rollen" : " stuks");
}

// --- Vergelijken ---
// Hoort deze actie of dit product bij wat je zoekt?
function vergPast(term, l) {
  const st = soort(term),
    kt = norm(term);
  return matches(term, l).filter(a => (!st || soort(a.n) === st) && !EISEN.some(re => re.test(kt) && !re.test(a.k)) && (EISEN[0].test(kt) || !EISEN[0].test(a.k)));
}
const vergWoord = term => {
  if (!SCHAPP) return null;
  const k = norm(term),
    zoek = w => (SCHAPP.woorden[w] ? w : (SCHAPP.ook || {})[w]);
  return zoek(k) || zoek(k.split(" ").map(stem).join(" ")) || null;
};
// Alle bekende prijzen: acties van nu, en gewone prijzen uit het schap.
function vergBronnen(term) {
  const uit = vergPast(term, OFF.filter(isNow));
  for (const c of ["albert heijn", "jumbo"]) {
    const l = CHM[c] ? schap(c, term) : [],
      goed = new Set(vergPast(term, l));
    uit.push(...l.filter(a => a.zelf || goed.has(a)));
  }
  const w = vergWoord(term);
  for (const [c, l] of Object.entries((w && SCHAPP.woorden[w]) || {}))
    if (CHM[c] && !WUIT.has(c)) for (const [n, f, p] of l) uit.push({ n, f, w: CHM[c].n, ch: c, d: "", k: norm(n), e: { p }, s: { n, f, p } });
  return uit;
}
// hier = { t, prijs, inhoud, laag, winkel }. N = winkels binnen je reisafstand (van near()).
function vergelijk(hier, N) {
  const m = hier.inhoud ? hoeveel(hier.inhoud, "", hier.t) : null,
    laag = hier.laag || lagen(hier.t),
    per = m && hier.prijs ? perPrijs(hier.prijs, m) : null;
  const rijen = vergBronnen(hier.t).filter(a => a.ch in N || a.ch === hier.winkel).map(a => {
    const tekst = `${a.n} ${norm(a.n).endsWith(norm(a.f)) ? "" : a.f}`,
      inh = hoeveel(tekst, a.d, hier.t),
      l = lagen(tekst);
    return { a, m: inh, per: a.e.p && !a.v && inh ? perPrijs(a.e.p, inh) : null, laag: l, anders: !!(laag && l && l !== laag) };
  });
  // Zonder eigen inhoud vergelijken we in de eenheid die het vaakst voorkomt.
  const tel = {};
  for (const r of rijen) if (r.per) tel[r.m.u] = (tel[r.m.u] || 0) + 1;
  const u = m ? m.u : Object.keys(tel).sort((x, y) => tel[y] - tel[x])[0] || null;
  const goed = rijen.filter(r => r.per && r.m.u === u).sort((x, y) => x.anders - y.anders || x.per - y.per);
  // Per winkel de voordeligste; een ander aantal lagen alleen als er niets beters is.
  const winkels = [...new Map(goed.slice().reverse().map(r => [r.a.ch, r])).values()].sort((x, y) => x.anders - y.anders || x.per - y.per);
  const heeft = new Set(winkels.map(r => r.a.ch));
  const los = [...new Map(rijen.filter(r => !heeft.has(r.a.ch)).map(r => [r.a.ch, r])).values()];
  const top = winkels.find(r => !r.anders) || null;
  let uitslag = null;
  if (per && top) {
    const s = r2((per - top.per) * (m.v / (u === "g" || u === "ml" ? 1000 : 1)));
    // Een paar cent verschil is geen omweg en vaak afronding.
    uitslag = { goedkoper: s >= 0.05 && top.per < per * 0.98, scheelt: s, r: top };
  }
  for (const r of los) heeft.add(r.a.ch);
  // Alleen supermarkten: een dierenwinkel mist niet in een vergelijking van wc-papier.
  const onbekend = CH.filter(c => c.k === "super" && c.id in N && c.id !== hier.winkel && !heeft.has(c.id)).map(c => c.id);
  return { per, m, u, eenheid: u ? perNaam(u, hier.t) : "", winkels, los, uitslag, onbekend };
}
