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
  // Woorden waar een ander woord in zit: aluminiumfolie is geen olie, pindakaas geen kaas en appeltaart geen appel.
  ["huishouden", /folie\b/],
  ["ontbijt", /pindakaas|hazelnootpasta|(?<!ijs)thee\b/],
  ["snoep", /(?<!chocolade ?)chips\b/],
  ["brood", /appeltaart/],
  ["diepvries", /vissticks?\b/],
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
    /pasta|spaghetti|penne|rijst|noedel|noodle|samyang|tortilla|saus|ketchup|mayonaise|olie|azijn|conserv|(?<!sperzie|snij|tuin)bonen|\bmais\b|linzen|in pak|\bhak\b|bonduelle|kruiden|bouillon|knorr|santa maria|conimex|calve|hellmann|tafelzuren|bakmix|pannenkoek|meel|silvo|cup a soup|cup-a-soup|unox/,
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
  // Losse woorden van een lijstje die hierboven nergens onder vallen. Hele woorden: aardbeienjam is geen fruit.
  ["huishouden", /batterij|kaars(en)?\b|bakpapier|diepvrieszak|afvalzak|lampen?\b|lucifer|aansteker|spons|zeem|servet/],
  ["kaas", /\bbrie\b|mozzarella|\bfeta\b|parmezaan|halloumi|burrata|\bham\b|leverworst/],
  ["vlees", /karbonade|speklap|gyros|shoarma|\btofu\b|tempe\b|entrecote|ossenhaas|sparerib|procureur|slavink|kalkoen|haring|makreel|forel|mossel|sushi/],
  ["diepvries", /patat|friet|kroket|frikandel|bitterbal|ijsblok|ijsjes?\b/],
  ["dranken", /energydrink|energiedrank|red bull|ijsthee|sap\b|limonade|siroop|drinken\b|\bspa\b|sinas\b|seven up/],
  ["ontbijt", /havermout|cruesli|cornflakes|ontbijt|\bhoning\b|stroop\b|thee\b|jam\b|vlokken|broodbeleg/],
  ["snoep", /kauwgom|drop(jes)?\b|stroopwafel|wafels?\b|winegum|loll(y|ies)|pinda|nootjes|studentenhaver|nacho|kaakje|speculaas|bonbon|marsepein/],
  ["brood", /taart|\bcake|gebak|wraps?\b|pita|naan\b|donut|oliebol/],
  [
    "agf",
    /\b(druif|druiven|aardbei(en)?|framb(oos|ozen)|bramen|mango('?s)?|perzik(en)?|nectarines?|pruim(en)?|kers(en)?|vijgen|dadels|limoen(en)?|bloemkool|\w*kool|spinazie|witlof|\w*sla|rucola|radijs(jes)?|venkel|knoflook|sjalot(ten|jes)?|ui|uitjes|bosui(tjes)?|gember|prei(en)?|paksoi|spruitjes|spruiten|asperges?|aubergines?|biet(en|jes)?|selderij|bleekselderij|knolselderij|peultjes|sugarsnaps|mais(kolf|kolven)|krieltjes|taug\w*|sperziebonen|snijbonen|tuinbonen|basilicum|peterselie|bieslook|koriander|munt|dille)\b/,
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
  return `<details class="route"><summary>Looproute aanpassen</summary><p class="hint">Zet de afdelingen in de volgorde waarin jij door je winkel loopt. De volgorde geldt voor alle winkels. Kies je bij een product het gangpad, dan staat het in die winkel op gangpadnummer.</p><ol>${r.map((a, i) => `<li><span>${AIS[a]}</span><button class="cp" data-mv="${i}:-1" aria-label="${AIS[a]} omhoog" ${i ? "" : "disabled"}>↑</button><button class="cp" data-mv="${i}:1" aria-label="${AIS[a]} omlaag" ${i < r.length - 1 ? "" : "disabled"}>↓</button></li>`).join("")}</ol><button class="lbtn" data-rr="1">Standaardroute herstellen</button></details>`;
}

// Wat een winkel in het plan extra kost, in euro's. S.doel is het antwoord op "Wat vind je belangrijk?":
// deal = de rit telt niet mee, balans = brandstof en parkeren tellen mee, snel = de dichtstbijzijnde bij gelijke acties.
const DOELMAX = { deal: 4, balans: 2, snel: 1 },
  BRANDSTOF = 0.15; // schatting per km
const pkTelt = n => (car() && S.park !== "maakt" ? pkCost(n.b.pk) : 0);
function ritKosten(n, doel) {
  if (!n) return 0;
  if (doel === "deal") return 0.05; // geen extra winkel voor een paar cent
  if (doel === "snel") return n.d * 0.1;
  return (car() ? 2 * n.d * BRANDSTOF : 0) + pkTelt(n);
}

// --- De dag van het plan ---
let PDAG = ""; // gekozen via de dagtip; leeg = je vaste boodschappendag, of anders vandaag
const datumVan = d => {
  const [y, m, dd] = d.split("-").map(Number);
  return new Date(y, m - 1, dd);
};
function dagPlus(d, n) {
  const x = datumVan(d);
  x.setDate(x.getDate() + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}
const WEEKDAG = ["zo", "ma", "di", "wo", "do", "vr", "za"];
// Op eerste kerstdag en nieuwjaarsdag zijn bijna alle winkels dicht.
const winkelsDicht = d => /-(12-25|01-01)$/.test(d);
function planDag() {
  const l = openLijst();
  if (l && l.dag) return l.dag > TODAY ? l.dag : TODAY; // een lijstje voor later heeft zijn eigen dag
  if (PDAG >= TODAY) return PDAG;
  // Is het je boodschappendag, maar zijn je winkels al dicht? Dan de volgende.
  const w = lijstMee().length ? lijstMee() : S.vast,
    dicht = (w.length ? w : ["albert heijn"]).every(c => winkelDag(c) > TODAY);
  if ((S.dagen || []).length)
    for (let i = dicht ? 1 : 0; i < 8; i++) {
      const d = dagPlus(TODAY, i);
      if (S.dagen.includes(WEEKDAG[datumVan(d).getDay()]) && !winkelsDicht(d)) return d;
    }
  return TODAY;
}
// Doen in lijstje en plan ook andere winkels mee dan je vaste? Je kiest het bij Profiel (S.ook: "" = nee, "1" = ja).
// Nog niets gekozen: alleen je vaste winkels, behalve als je die zelf nog nooit hebt ingevuld.
const ookAnders = () => (S.ook != null ? !!S.ook : !S.ingesteld && S.vast.join() === vastLijst().join());
// De winkels die je alleen voor dit lijstje koos (S.mee, js/boodschappen.js). Leeg = de keuze uit je profiel geldt.
const lijstMee = (mee = S.mee) => (mee || []).filter(c => CHM[c]);
// Je vaste winkels, of bij een lijstje voor een andere plaats de vaste winkels die daar zitten. Zit er geen een,
// dan de dichtstbijzijnde supermarkt.
function vastHier(N, ALL, town = plaats(), mee = S.mee) {
  const eigen = lijstMee(mee).filter(c => N[c] || ALL[c]);
  if (eigen.length) return eigen;
  if (town === S.town) return S.vast;
  const l = S.vast.filter(c => N[c]);
  if (l.length) return l;
  const M = Object.keys(N).some(c => CHM[c].k === "super") ? N : ALL,
    s = Object.keys(M).filter(c => CHM[c].k === "super").sort((a, b) => M[a].d - M[b].d);
  return s.length ? [s[0]] : S.vast;
}
// Alle winkels in de buurt van de plaats van je lijstje, met je vaste winkels erbij als die verder weg zijn.
function buurtWinkels(town = plaats(), mee = S.mee) {
  const N = near(false, town),
    ALL = near(true, town);
  for (const c of vastHier(N, ALL, town, mee)) if (!N[c] && ALL[c]) N[c] = ALL[c];
  return N;
}
// De winkels waar lijstje en plan mee rekenen. In een andere plaats doen alle winkels daar mee: je eigen winkels zitten er vaak niet.
const alleenVast = (town = plaats(), mee = S.mee) => lijstMee(mee).length > 0 || (town === S.town && !ookAnders());
function planWinkels(town = plaats(), mee = S.mee) {
  const N = buurtWinkels(town, mee);
  if (alleenVast(town, mee)) {
    const l = vastHier(N, N, town, mee);
    for (const c of Object.keys(N)) if (!l.includes(c)) delete N[c];
  }
  return N;
}
// Zoeken in alle acties is het zware deel; het plan wordt per scherm voor meer dagen en keuzes berekend.
let ZOEK = { van: null, m: new Map() };
function zoekActies(soort, dag, t, pool) {
  if (ZOEK.van !== OFF || ZOEK.m.size > 2000) ZOEK = { van: OFF, m: new Map() };
  const nu = dag === TODAY ? dichtNu() : "";
  const k = `${soort}|${dag}${nu}|${norm(t)}`;
  if (!ZOEK.m.has(k)) ZOEK.m.set(k, matches(t, pool()));
  return ZOEK.m.get(k);
}

// De gewone prijs van een product per winkel, omgerekend naar dezelfde verpakking. Ingevuld door js/schapprijs.js.
let gewonePrijzen = () => ({});
// De goedkoopste van deze winkels voor een product zonder actie. Blijft bij `thuis` als het nog geen 5 cent scheelt.
function gewoonBij(gew, thuis, winkels) {
  let best = thuis;
  if (gew[thuis] > 0) for (const c of winkels) if (gew[c] > 0 && gew[c] < gew[best] - (best === thuis ? 0.045 : 0)) best = c;
  return best;
}

function plan(doel = S.doel, dag = planDag()) {
  const vast = vastHier(near(false), near(true)),
    N = planWinkels(),
    binnen = near(false),
    reach = Object.keys(N).filter(c => c in binnen);
  const nowP = OFF.filter(o => geldtOp(o, dag) && o.ch in N),
    soonP = OFF.filter(o => begintNa(o, dag) && o.ch in N),
    waar = Object.keys(N).sort().join();
  const its = S.list.map(it => {
    const m = zoekActies("nu" + waar, dag, it.t, () => nowP);
    const by = {};
    for (const o of m) if (!by[o.ch] || kort(o, it.q) > kort(by[o.ch], it.q)) by[o.ch] = o;
    // Zelf gekozen in de pop-up met acties (js/actiekeuze.js): geldt zolang die actie loopt en bij het product past.
    const ke = (S.kies || {})[norm(it.t)],
      eigen = (ke && m.find(o => actieKey(o) === ke)) || null;
    return { it, by, m, eigen, gew: gewonePrijzen(it.t, Object.keys(N)), sm: zoekActies("straks" + waar, dag, it.t, () => soonP) };
  });
  const moet = [...new Set(its.filter(x => x.eigen).map(x => x.eigen.ch))]; // hier kom je door je eigen keuze toch al
  const cand = [...new Set(its.flatMap(x => Object.keys(x.by)))].filter(
    c => !vast.includes(c) && !moet.includes(c) && reach.includes(c) && !pkMijd(N[c].b),
  );
  // Wat de producten zonder actie bij deze winkels samen gewoon kosten. Kennen we de prijs bij een winkel niet,
  // dan rekenen we met de hoogste die we wel kennen: een winkel wint nooit op een prijs die we niet weten.
  const gewoonSom = (pick, l) =>
    its.reduce((a, x, j) => {
      const bekend = pick[j] ? [] : Object.values(x.gew);
      return bekend.length ? a + Math.min(...l.map(c => x.gew[c] || Math.max(...bekend))) * x.it.q : a;
    }, 0);
  const K = +S.max;
  let best = null;
  const evalC = sub => {
    const mem = [...new Set(doel ? [...sub, ...moet] : [...vast, ...moet, ...sub])];
    let sc = doel ? mem.reduce((a, c) => a + ritKosten(N[c], doel), 0) + (doel === "balans" ? mem.length - 1 : 0) : sub.length * +S.stop;
    const pick = [];
    for (const x of its) {
      let o = x.eigen;
      if (!o) for (const c of mem) {
        const v = x.by[c];
        if (v && (!o || kort(v, x.it.q) > kort(o, x.it.q))) o = v;
      }
      pick.push(o);
      if (o) sc -= kort(o, x.it.q);
    }
    if (!doel) for (const c of sub) sc += pkTelt(N[c]);
    // Leveren de acties evenveel op, dan winnen de winkels waar de rest het goedkoopst is.
    if (!best || sc < best.sc - 1e-9 || (sc < best.sc + 1e-9 && gewoonSom(pick, mem) < gewoonSom(best.pick, best.mem) - 0.045)) best = { sc, sub: sub.slice(), mem, pick };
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
  // Met een doel: een klein aantal winkels, waarvan minstens één van je eigen winkels.
  const recDoel = (l, st, sub) => {
    for (let i = st; i < l.length; i++) {
      sub.push(l[i]);
      if (vast.includes(sub[0])) {
        evalC(sub);
        if (sub.length < DOELMAX[doel]) recDoel(l, i + 1, sub);
      }
      sub.pop();
    }
  };
  if (DOELMAX[doel]) {
    const dichtbij = vast.filter(c => reach.includes(c)),
      vrij = dichtbij.filter(c => !pkMijd(N[c].b)),
      eigen = [vrij, dichtbij, vast].find(l => l.length);
    recDoel(doel === "snel" ? eigen : [...eigen, ...cand], 0, []);
  } else rec(0, []);
  // Wat nergens in de actie is, haal je bij de vaste winkel waar je toch al het meeste haalt;
  // anders bij de goedkoopste, en daarna de dichtstbijzijnde.
  const aantal = c => best.pick.filter(o => o && o.ch === c).length,
    ver = c => (N[c] ? N[c].d : 1e9),
    som = c => r2(gewoonSom(best.pick, [c]));
  best.basis = vast.filter(c => best.mem.includes(c)).sort((a, b) => aantal(b) - aantal(a) || (doel === "snel" ? 0 : som(a) - som(b)) || ver(a) - ver(b))[0];
  // Kom je ook bij een andere winkel waar het gewoon goedkoper is, dan haal je het daar.
  const route = [...new Set(best.pick.filter(Boolean).map(o => o.ch))];
  best.gewoon = its.map(x => gewoonBij(x.gew, best.basis, route));
  const waits = [];
  its.forEach((x, j) => {
    if (!x.it.w || !x.sm.length) return;
    const o = best.pick[j];
    const cur = o ? kort(o, x.it.q) : 0;
    const s = x.sm.reduce((a, b) => (kort(b, x.it.q) > kort(a, x.it.q) ? b : a)),
      dan = kort(s, x.it.q);
    if (dan >= cur + 0.25) waits.push({ x, s, save: r2(dan - cur) });
  });
  const per = reach
    .map(c => {
      let n = 0,
        sv = 0;
      for (const x of its) {
        const o = x.by[c];
        if (o) {
          n++;
          sv += kort(o, x.it.q);
        }
      }
      return { c, n, sv: r2(sv) };
    })
    .filter(x => x.n)
    .sort((a, b) => b.sv - a.sv);
  return { N, its, best, waits, per, nowP, dag };
}
// Andere acties voor hetzelfde product. pool = de acties van winkels waar je volgens het plan toch al komt.
function alts(x, o, pool) {
  const hw = hoofdwoord(x.it.t);
  if (!hw) return [];
  // "Kaasplakken" is ook kaas, maar koffiecapsules zijn geen alternatief voor koffie.
  const zelfde = a => {
    const q = wq(hw, actieWoorden(a));
    return q >= 2 || (q === 1 && !!soort(a.n) && soort(a.n) === soort(hw));
  };
  const cat = o ? o.c : x.m[0] && x.m[0].c;
  return pool
    .filter(
      a =>
        a !== o &&
        hoortBij(x.it.t, a) &&
        (!cat || a.c === cat) &&
        zelfde(a) &&
        (!o || a.e.sav >= o.e.sav * 0.6 || HUIS.test(norm(a.n))),
    )
    .sort((a, b) => HUIS.test(norm(b.n)) - HUIS.test(norm(a.n)) || b.e.sav - a.e.sav)
    .slice(0, 4);
}
