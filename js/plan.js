// Het plan: welke winkels, welke acties, looproute en slim wachten.
"use strict";
const AIS = {
  agf: "Groente & fruit",
  brood: "Brood & banket",
  vlees: "Vlees, vis & vega",
  kaas: "Kaas & vleeswaren",
  zuivel: "Zuivel & eieren",
  maaltijd: "Verse maaltijden & soep",
  houdbaar: "Pasta, sauzen & conserven",
  ontbijt: "Ontbijt, koffie & thee",
  snoep: "Snoep, koek & chips",
  dranken: "Frisdrank, bier & wijn",
  drogist: "Drogisterij & baby",
  huishouden: "Huishouden",
  dier: "Dierenvoer",
  diepvries: "Diepvries",
};
const ROUTE0 = [
  "agf",
  "brood",
  "vlees",
  "kaas",
  "zuivel",
  "maaltijd",
  "houdbaar",
  "ontbijt",
  "snoep",
  "dranken",
  "drogist",
  "huishouden",
  "dier",
  "diepvries",
];
const AISRE = [
  ["diepvries", /diepvries|\bijs\b|roomijs|ijssalon|ben & jerry|hertog|frites|bevroren|wagner/],
  ["kaas", /kaas|zaanlander|vleeswaren|\bpate\b|yorkham|salami|filet americain|johma/],
  [
    "zuivel",
    /melk|yoghurt|kwark|\bvla\b|\bpap\b|boter|margarine|halvarine|becel|lurpak|eieren|\bei\b|slagroom|drinkyoghurt|chocomel|optimel|almhof|fristi|mullermilk|protein|alpro/,
  ],
  [
    "maaltijd",
    /maaltijd|soep|pizza|pinsa|oosterse|shared dining|easy eats|stamppotten|ovenschotel|ovenspecialiteit|kadir|wereldgerecht/,
  ],
  [
    "vlees",
    /vlees|gehakt|\bkip|varken|rund|biefstuk|worst|spek|\bham\b|rollade|schnitzel|hamburger|zalm|\bvis\b|garnalen|kabeljauw|dorade|surimi|tonijn|vega|falafel|tenders|ragout|beenham|carpaccio|gourmet|pizzarette|porchetta|cordon/,
  ],
  [
    "houdbaar",
    /pasta|spaghetti|penne|rijst|noedel|noodle|samyang|tortilla|saus|ketchup|mayonaise|olie|azijn|conserv|bonen|\bmais\b|linzen|in pak|\bhak\b|bonduelle|kruiden|bouillon|knorr|santa maria|conimex|calve|hellmann|tafelzuren|bakmix|pannenkoek|meel|silvo|cup a soup|cup-a-soup|unox/,
  ],
  [
    "agf",
    /groente|fruit|appel|\bpeer|peren|banaan|bananen|sinaas|mandarijn|citroen|tomaat|tomaten|komkommer|\bsla\b|avocado|kiwi|ananas|meloen|bessen|druif|aardappel|\buien\b|paprika|courgette|broccoli|boerenkool|andijvie|wortel|champignon|rauwkost|lychee|grapefruit|pompoen|hutspot|zuurkool|salade|smoothie|verse sap|innocent|slaverrijker|roerbak/,
  ],
  [
    "brood",
    /brood|bollen|croissant|stol|vlaai|banket|muffin|danerolles|afbak|toast|beschuit|crackers|ontbijtkoek|krentenbol|pavlova|bladerdeeg/,
  ],
  [
    "ontbijt",
    /koffie|\bthee\b|cups|capsule|hagelslag|pindakaas|\bjam\b|muesli|cornflakes|granola|cafe royal|pickwick/,
  ],
  [
    "snoep",
    /chips|snoep|chocola|koek|reep|kransjes|noten|popcorn|borrel|zoutjes|cookies|oreo|milka|verkade|croky|doritos|bugles|scrocchi|picos|dennenappel|suikerspin|kerstkrans|rice cookies|hands off/,
  ],
];
function aisle(x, o) {
  const c = o ? o.c : cls(x.it.t);
  if (c === "dranken") return "dranken";
  if (c === "drogist" || c === "baby") return "drogist";
  if (c === "huishouden") return "huishouden";
  if (c === "dier") return "dier";
  const k = norm((o ? o.n + " " : "") + x.it.t);
  for (const [a, re] of AISRE) if (re.test(k)) return a;
  return "houdbaar";
}
const route = () => {
  const r = (S.route || []).filter(a => AIS[a]);
  for (const a of ROUTE0) if (!r.includes(a)) r.push(a);
  return r;
};
function routeHtml() {
  const r = route();
  return `<details class="route"><summary>Looproute aanpassen</summary><p class="hint">Zet de afdelingen in de volgorde waarin jij door je winkel loopt. De volgorde geldt voor alle winkels.</p><ol>${r.map((a, i) => `<li><span>${AIS[a]}</span><button class="cp" data-mv="${i}:-1" aria-label="${AIS[a]} omhoog" ${i ? "" : "disabled"}>↑</button><button class="cp" data-mv="${i}:1" aria-label="${AIS[a]} omlaag" ${i < r.length - 1 ? "" : "disabled"}>↓</button></li>`).join("")}</ol><button class="lbtn" data-rr="1">Standaardroute herstellen</button></details>`;
}

// Acties die bij een regel van het lijstje passen. Een groothandel telt alleen mee als hij per kilo, liter of stuk
// goedkoper is dan de supermarkt (js/groothandel.js): grote verpakkingen zijn anders niet te vergelijken.
const passend = (it, pool) =>
  matches(it.t, pool)
    .map(o => (METPAS.includes(o.ch) ? groothandelActie(it, o) : o))
    .filter(Boolean);
function plan() {
  const N = near(false),
    ALL = near(true),
    vast = S.vast;
  const reach = Object.keys(N);
  for (const c of vast) if (!N[c] && ALL[c]) N[c] = ALL[c];
  const nowP = OFF.filter(o => isNow(o) && o.ch in N),
    soonP = OFF.filter(o => isSoon(o) && o.ch in N);
  const its = S.list.map(it => {
    const m = passend(it, nowP);
    const by = {};
    for (const o of m) if (!by[o.ch] || o.e.sav > by[o.ch].e.sav) by[o.ch] = o;
    return { it, by, m, sm: passend(it, soonP) };
  });
  const cand = [...new Set(its.flatMap(x => Object.keys(x.by)))].filter(
    c => !vast.includes(c) && reach.includes(c),
  );
  const K = +S.max;
  let best = null;
  const evalC = sub => {
    const mem = [...vast, ...sub];
    let sc = sub.length * +S.stop;
    const pick = [];
    for (const x of its) {
      let o = null;
      for (const c of mem) {
        const v = x.by[c];
        if (v && (!o || v.e.sav > o.e.sav)) o = v;
      }
      pick.push(o);
      if (o) sc -= o.e.sav * x.it.q;
    }
    if (car()) for (const c of sub) sc += pkCost(N[c].b.pk);
    if (!best || sc < best.sc - 1e-9) best = { sc, sub: sub.slice(), mem, pick };
  };
  const rec = (st, sub) => {
    evalC(sub);
    if (sub.length < K)
      for (let i = st; i < cand.length; i++) {
        sub.push(cand[i]);
        rec(i + 1, sub);
        sub.pop();
      }
  };
  rec(0, []);
  // Wat nergens in de actie is, haal je bij de vaste winkel waar je toch al het meeste haalt; anders bij de dichtstbijzijnde.
  const aantal = c => best.pick.filter(o => o && o.ch === c).length,
    ver = c => (N[c] ? N[c].d : 1e9);
  best.basis = [...vast].sort((a, b) => aantal(b) - aantal(a) || ver(a) - ver(b))[0];
  const waits = [];
  its.forEach((x, j) => {
    if (!x.it.w || !x.sm.length) return;
    const o = best.pick[j];
    const cur = o ? o.e.sav : 0;
    const s = x.sm.reduce((a, b) => (b.e.sav > a.e.sav ? b : a));
    if (s.e.sav * x.it.q >= cur * x.it.q + 0.25) waits.push({ x, s, save: r2((s.e.sav - cur) * x.it.q) });
  });
  const per = reach
    .map(c => {
      let n = 0,
        sv = 0;
      for (const x of its) {
        const o = x.by[c];
        if (o) {
          n++;
          sv += o.e.sav * x.it.q;
        }
      }
      return { c, n, sv: r2(sv) };
    })
    .filter(x => x.n)
    .sort((a, b) => b.sv - a.sv);
  return { N, its, best, waits, per, nowP };
}
function alts(x, o, pool) {
  const tk = norm(x.it.t)
    .split(" ")
    .filter(t => t.length >= 4);
  const kw = new Set(tk.map(stem));
  const cat = o ? o.c : x.m[0] && x.m[0].c;
  return pool
    .filter(
      a =>
        a !== o &&
        !METPAS.includes(a.ch) &&
        (!cat || a.c === cat) &&
        tk.some(t => wq(t, a.ws || (a.ws = a.k.split(" "))) >= 2) &&
        (!o || a.e.sav >= o.e.sav * 0.6 || HUIS.test(norm(a.n))),
    )
    .sort((a, b) => HUIS.test(norm(b.n)) - HUIS.test(norm(a.n)) || b.e.sav - a.e.sav)
    .slice(0, 4);
}
// Hoeveel verpakkingen je afrekent: bij de groothandel dekt één verpakking vaak meer dan één stuk van je lijstje.
const stuks = (o, q) => (o.gh ? Math.max(1, Math.ceil((q * o.gh.ref) / o.gh.pak - 0.01)) : q);
const exBtw = (o, q = 1) => (o.x ? `<small class="exbtw">${eur(r2(o.x * q))} excl. btw</small>` : "");
const priceHtml = (o, q) =>
  o.e.p
    ? `${o.e.o ? `<s>${eur(r2(o.e.o * stuks(o, q)))}</s>` : ""}<b>${eur(r2(o.e.p * stuks(o, q)))}</b>${exBtw(o, stuks(o, q))}`
    : `<small>prijs verschilt per product${o.e.sav ? "<br>≈ " + eur(r2(o.e.sav * q)) + " korting" : ""}</small>`;
