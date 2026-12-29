// De status van de gebruiker (lijstje en instellingen), bewaard in localStorage.
"use strict";
let S = {
  town: "Utrecht",
  km: 5,
  mode: "fiets",
  vast: ["albert heijn"],
  max: "1",
  stop: "1",
  tab: "lijst",
  cat: "alle",
  when: "nu",
  chain: "",
  q: "",
  done: {},
  list: [],
};
// Alle opslag staat onder deze voorvoegsel; "Wis mijn gegevens" wist alles wat ermee begint.
const OPSLAG = "aanbiedingenwijzer.";
const lees = (k, standaard) => {
  try {
    const v = JSON.parse(localStorage.getItem(OPSLAG + k) || "null");
    return v == null ? standaard : v;
  } catch (e) {
    return standaard;
  }
};
const bewaar = (k, v) => {
  try {
    localStorage.setItem(OPSLAG + k, JSON.stringify(v));
  } catch (e) {}
};
function wisAlles() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(OPSLAG)) localStorage.removeItem(k);
  } catch (e) {}
}
// Oude opslag (v1) eenmalig overzetten en daarna weggooien.
{
  const v1 = lees("v1", null);
  if (v1 && !lees("v2", null)) for (const k of ["town", "km", "mode", "stop"]) if (k in v1) S[k] = v1[k];
  try {
    localStorage.removeItem(OPSLAG + "v1");
  } catch (e) {}
}
S = Object.assign(S, lees("v2", {}));
if (!TWM.has(norm(S.town))) S.town = "Utrecht";
// De vaste winkels: altijd een lijst met minstens één bekende winkel. Vroeger was het één winkel als tekst.
function vastLijst(v) {
  const l = [...new Set([].concat(v || []))].filter(c => !CH.length || CHM[c]);
  return l.length ? l : [norm(KNOWN[0][0])];
}
S.vast = vastLijst(S.vast);
// Na elk opslaan; js/account.js gebruikt dit om het lijstje op andere toestellen bij te werken.
let naOpslaan = () => {};
let naWeek = () => {}; // na elke wijziging in de week (js/agenda.js)
const save = () => {
  bewaar("v2", S);
  naOpslaan();
};
const SPEED = { lopen: 5, fiets: 15, auto: 30 },
  VERB = { lopen: "lopen", fiets: "fietsen", auto: "rijden" };
const mins = k => Math.max(1, Math.round((k / SPEED[S.mode]) * 60)) + " min " + VERB[S.mode];
const car = () => S.mode === "auto";
// Betaald parkeren vermijden: dan telt per winkel het dichtstbijzijnde filiaal waar je gratis staat.
const pkMijd = b => car() && S.park === "vermijd" && b.pk.t === "betaald";

// Het geopende lijstje voor later (js/later.js), en de plaats waar je boodschappen doet: die van dat lijstje of je woonplaats.
const openLijst = () => (S.open && (S.lijsten || []).find(l => l.id === S.open)) || null;
function plaats() {
  const l = openLijst();
  return l && TWM.has(norm(l.town)) ? l.town : S.town;
}

// Het dichtstbijzijnde filiaal per winkel. Het plan vraagt dit vaak achter elkaar, dus de uitkomst blijft bewaard.
// Zelf gekozen filialen: { plaats: { winkel: [breedte, lengte] } }. Blijft alleen op het toestel (js/plattegrond.js).
const FILKEUS = lees("filiaal", {});
let NABIJ = { van: null, n: 0, m: {} };
function near(all, town = plaats()) {
  const t = TWM.get(norm(town));
  const m = {};
  if (!t) return m;
  if (NABIJ.van !== BR || NABIJ.n !== BR.length) NABIJ = { van: BR, n: BR.length, m: {} };
  const sleutel = [t.n, S.km, S.mode, S.park, !!all].join("|");
  if (NABIJ.m[sleutel]) return { ...NABIJ.m[sleutel] };
  for (const b of BR) {
    const d = dist(t.la, t.lo, b.la, b.lo);
    // Een betaald filiaal telt als veel verder weg, zodat een gratis filiaal binnen je afstand voorgaat.
    const r = d + (!all && pkMijd(b) ? 1000 : 0);
    if ((all || d <= S.km) && (!(b.c in m) || r < m[b.c].r)) m[b.c] = { d, b, r };
  }
  const keus = FILKEUS[norm(t.n)] || {};
  for (const c in keus) {
    // Een kleine verschuiving op de kaart is nog hetzelfde filiaal. Is het weg of te ver, dan telt het dichtstbijzijnde.
    const b = BR.find(b => b.c === c && b.echt && dist(b.la, b.lo, ...keus[c]) / 1.25 < 0.05),
      d = b ? dist(t.la, t.lo, b.la, b.lo) : 0;
    if (b && (all || d <= S.km)) m[c] = { d, b, r: d };
  }
  NABIJ.m[sleutel] = m;
  return { ...m };
}
