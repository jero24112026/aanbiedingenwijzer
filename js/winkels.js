// Winkels, woonplaatsen, filialen en parkeren.
"use strict";
const KNOWN = [
  ["Albert Heijn", "super", 0.9],
  ["Jumbo", "super", 0.8],
  ["Lidl", "super", 0.5],
  ["Aldi", "super", 0.45],
  ["Plus", "super", 0.45],
  ["Dirk", "super", 0.5, t => t.la > 51.7 && t.la < 52.75 && t.lo < 5.5],
  ["Vomar", "super", 0.5, t => t.la > 52.2 && t.la < 52.95 && t.lo < 5.3],
  ["Hoogvliet", "super", 0.5, t => t.la > 51.75 && t.la < 52.35 && t.lo < 5.4],
  ["Dekamarkt", "super", 0.45, t => t.la > 52.25 && t.lo < 5.2],
  ["Poiesz", "super", 0.6, t => t.la > 52.7 && t.lo > 5.4],
  ["Nettorama", "super", 0, () => false], // alleen echte filialen uit OpenStreetMap, geen schatting
  ["Die Grenze", "super", 0, () => false], // alleen echte filialen uit OpenStreetMap, geen schatting
  ["Kruidvat", "drogist", 0.7],
  ["Etos", "drogist", 0.45],
  ["DA", "drogist", 0.25],
  ["Trekpleister", "drogist", 0.25],
  ["Action", "nonfood", 0.5],
  ["Pets Place", "dier", 0.3],
  ["Welkoop", "dier", 0.3],
];
// Hoe laat een winkel meestal dichtgaat: [maandag t/m vrijdag, zaterdag, zondag]. Per keten nagekeken bij een steekproef van
// filialen op openingstijden.nl (december 2026); de zaterdag is een schatting. Liever wat te laat dan te vroeg: zolang je nog
// kunt gaan, gelden de acties van vandaag.
const DICHT = {
    "albert heijn": [22, 22, 22],
    jumbo: [22, 22, 22],
    dirk: [22, 22, 22],
    vomar: [22, 22, 22],
    lidl: [22, 22, 21],
    plus: [22, 22, 21],
    aldi: [20, 20, 18],
    action: [21, 20, 18],
    "die grenze": [20, 18, 18],
    super: [21, 21, 20],
    overig: [21, 18, 18],
  },
  DICHT_FEEST = 19; // op kerstavond en oudjaarsdag gaan winkels eerder dicht
let KLOK = () => new Date(); // los, zodat de tests de tijd kunnen zetten
// De dag waarvan de acties tellen: vandaag, en na sluitingstijd van de winkel morgen. In winkelmodus sta je in de winkel, dus vandaag.
function winkelDag(c) {
  const nu = KLOK(),
    w = nu.getDay(),
    vandaag = isoDag(nu),
    soort = (KNOWN.find(k => norm(k[0]) === c) || [])[1],
    uren = DICHT[c] || DICHT[soort] || DICHT.overig,
    uur = Math.min(uren[w === 0 ? 2 : w === 6 ? 1 : 0], /-12-(24|31)$/.test(vandaag) ? DICHT_FEEST : 24);
  if (nu.getHours() < uur || (typeof WM !== "undefined" && WM)) return vandaag;
  return isoDag(new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() + 1));
}
// Welke winkels al dicht zijn, als korte tekst: verandert die, dan tellen er andere acties.
const dichtNu = () => CH.map(c => +(winkelDag(c.id) > TODAY)).join("");
// Geldt een actie op deze dag, of begint hij daarna? Voor vandaag telt per winkel de sluitingstijd mee.
const dagBij = (c, dag) => (dag === TODAY ? winkelDag(c) : dag),
  geldtOp = (o, dag) => {
    const d = dagBij(o.ch, dag);
    return o.a <= d && d <= o.b;
  },
  begintNa = (o, dag) => o.a > dagBij(o.ch, dag);
let CH = [],
  CHM = {},
  BR = [],
  OFF = [],
  META = {};
const TW = PLAATSEN.trim()
  .split("\n")
  .map(s => {
    const a = s.split(",");
    return { n: a[0], la: +a[1], lo: +a[2], s: +a[3] };
  });
const TWM = new Map(TW.map(t => [norm(t.n), t]));

function park(t, d, k) {
  const r = rnd(k + "pk"),
    cen = d < 1 + t.s * 0.25,
    rate = [1, 1.2, 2.2, 3.4, 5.5][Math.ceil(t.s)] * (0.8 + rnd(k + "h") * 0.5);
  if (t.s >= 2 && cen && r < 0.85) return { t: "betaald", h: r2(rate) };
  if (r < 0.55) return { t: "gratis" };
  if (r < 0.8) return { t: "blauw" };
  return { t: "betaald", h: r2(rate * 0.8) };
}
const pkCost = p => (p.t === "betaald" ? Math.max(0.5, Math.round(p.h * 0.5 * 10) / 10) : 0);
const pkTxt = p =>
  p.t === "gratis"
    ? "Gratis parkeren (eigen terrein)"
    : p.t === "blauw"
      ? "Blauwe zone: gratis met parkeerschijf"
      : `Betaald parkeren, ca. ${eur(p.h)}/uur → ${eur(pkCost(p))} voor 30 min`;
function dist(a, b, c, d) {
  const x = ((c - a) * Math.PI) / 180,
    y = ((d - b) * Math.PI) / 180,
    h =
      Math.sin(x / 2) ** 2 +
      Math.cos((a * Math.PI) / 180) * Math.cos((c * Math.PI) / 180) * Math.sin(y / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h)) * 1.25;
}

// Filialen uit OpenStreetMap, geladen in js/app.js. Leeg = alles geschat.
let FIL = null;
function dichtstePlaats(la, lo) {
  let best = TW[0],
    bd = Infinity;
  const kx = Math.cos((la * Math.PI) / 180);
  for (const t of TW) {
    const d = (t.la - la) ** 2 + ((t.lo - lo) * kx) ** 2;
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}
const echteFilialen = () => !!(FIL && FIL.winkels && Object.keys(FIL.winkels).length);

function build() {
  const names = new Set(OFF.map(o => o.w));
  CH = KNOWN.map(([n, k, d, reg]) => ({ id: norm(n), n, k, d, reg }));
  for (const n of names)
    if (!CH.some(c => c.id === norm(n))) CH.push({ id: norm(n), n, k: "other", d: 0.3 });
  CHM = Object.fromEntries(CH.map(c => [c.id, c]));
  BR = [];
  // Echte filialen uit OpenStreetMap (data/filialen.json) waar die er zijn; anders een schatting per woonplaats.
  const echt = FIL && FIL.winkels ? FIL.winkels : {};
  for (const c of CH)
    for (const [la, lo, adr] of echt[c.id] || []) {
      const t = dichtstePlaats(la, lo),
        k = c.id + la + "," + lo;
      BR.push({ c: c.id, pk: park(t, dist(t.la, t.lo, la, lo), k), la, lo, adr, echt: true });
    }
  for (const t of TW)
    for (const c of CH) {
      if (echt[c.id] || (c.reg && !c.reg(t))) continue;
      const n = Math.round(c.d * t.s * (0.6 + rnd(t.n + c.id) * 0.8));
      for (let i = 0; i < n; i++) {
        const k = t.n + c.id + i,
          a = rnd(k + "a") * 6.283,
          d = 0.3 + rnd(k + "d") * (0.8 + t.s * 0.9);
        BR.push({
          c: c.id,
          pk: park(t, d, k),
          la: t.la + (d * Math.cos(a)) / 111,
          lo: t.lo + (d * Math.sin(a)) / (111 * Math.cos((t.la * Math.PI) / 180)),
        });
      }
    }
}
