// "Niet aanwezig" in de boodschappenlijst: een alternatief in de winkel waar je staat, en een seintje als
// een andere winkel goedkoper is. De keuze geldt voor vandaag en staat in S.weg, alleen op dit toestel:
//   S.weg[product] = { d: datum, c: winkel, k: "open"|"neem"|"elders"|"over", o: gekozen actie, mis: acties die er niet waren, bij: winkels waar het er niet was,
//                      s: gekozen product tegen de gewone prijs, x: 1 = een winkel die niet in je plan stond }
// S.merk = "" | "huis" | "a": liever een huismerk of een A-merk als alternatief.
"use strict";
// Soort product, van specifiek naar algemeen: de eerste die past telt. Zo is pindakaas geen alternatief voor kaas.
const SOORT = [
  ["spullen", /machine|apparaat|glazen\b|servies|\bpan\b|pannenset|kaars|speelgoed|decoratie/],
  ["kattensnack", /katten?snack|kattensnoep|catisfaction|dreamies/],
  ["kattenvoer", /kattenvoer|kattenbrok|whiskas|felix|sheba|gourmet gold/],
  ["hondensnack", /honden?snack|hondenkoek|kauwstaaf|dentastix/],
  ["hondenvoer", /hondenvoer|hondenbrok|pedigree|frolic/],
  ["babydoekjes", /babydoek|billendoek|waterwipes/],
  ["luiers", /luier|pampers|huggies/],
  ["babymelk", /opvolgmelk|zuigelingenvoeding|peutermelk/],
  ["wasverzachter", /^(?!.*wasmiddel).*(wasverzachter|wasparfum)/],
  ["afwasmiddel", /afwasmiddel|handafwas/],
  ["vaatwas", /vaatwas/],
  ["wasmiddel", /wasmiddel|waspoeder|wascapsule|waspods/],
  ["vochtig toiletpapier", /vochtig toiletpapier/],
  ["toiletpapier", /toiletpapier|wc papier/],
  ["keukenpapier", /keukenpapier|keukenrol/],
  ["shampoo", /shampoo/],
  ["conditioner", /conditioner|cremespoeling/],
  ["douchegel", /douchegel|douchecreme|showergel|douche/],
  ["deodorant", /\bdeo|odorex/],
  ["tandpasta", /tandpasta/],
  ["toetje", /mousse|dessert|toetje|pudding|tiramisu|cheesecake|creme brulee|viennetta/],
  ["ijs", /roomijs|schepijs|handijs|\bijs\b|ijsjes|ben & jerry/],
  ["soep", /soep|bouillon/],
  ["pizza", /pizza(?!rette)|pinsa/],
  ["aardappelgerecht", /gratin|hasselback|rosti|aardappelpuree/],
  ["friet", /friet|frites|patat/],
  ["salade", /salade|rauwkost/],
  ["gebak", /gebak(?!ken)|taart|vlaai|\bstol\b|feeststol|kerststol|\bcake|muffin|beignet|monkeybread|suikerbrood|kerststaaf|banket|kerstslof/],
  ["ontbijtkoek", /ontbijtkoek|peperkoek/],
  ["croissant", /croissant/],
  ["beschuit", /beschuit|crackers|knackebrod|\bwasa\b/],
  ["broodjes", /broodjes|\bbollen\b|bolletjes|pistolet|kaiserbrood/],
  ["stokbrood", /stokbrood|baguette|breekbrood|ciabatta/],
  ["brood", /brood(?!beleg)/],
  ["koffiemelk", /koffiemelk|koffiecreamer/],
  ["ijskoffie", /ijskoffie/],
  ["koffiecups", /koffiecup|koffiecapsule|nespresso/],
  ["koffiepads", /koffiepad|senseo/],
  ["koffiebonen", /koffiebonen/],
  ["oploskoffie", /oploskoffie/],
  ["koffie", /koffie/],
  ["thee", /\bthee(?!licht|doek)/],
  ["chocolademelk", /chocomel|chocolademelk/],
  ["plantaardige drink", /alpro|haverdrink|sojadrink|amandeldrink|kokosmelk|oatly/],
  ["karnemelk", /karnemelk/],
  ["drinkyoghurt", /drinkyoghurt|optimel|fristi|vifit|yoghurtdrink/],
  ["yoghurt", /yoghurt|skyr/],
  ["kwark", /kwark/],
  ["vla", /\bvla\b/],
  ["slagroom", /slagroom|kookroom/],
  ["pindakaas", /pindakaas/],
  ["kaaskoekjes", /kaas(zout|pretzel|stengel|vlinder|koek)|pretzel/],
  ["smeerkaas", /smeerkaas|heks ?nkaas|heks n ?kaas|roomkaas|kruidenkaas|philadelphia|boursin/],
  ["geraspte kaas", /geraspte/],
  ["zachte kaas", /\bbrie\b|camembert/],
  ["mozzarella", /mozzarella/],
  ["kaas", /kaas(?!land)|kaasjes/],
  ["boter", /^(?!.*(koek|krakeling|deeg|zoutjes)).*(roomboter|\bboter\b|margarine|halvarine|becel)/],
  ["melk", /^(?!.*(choco|\breep\b)).*melk(?!unie|an\b|meisje)/],
  ["eieren", /\bei\b|eieren/],
  ["gehakt", /gehakt(?!schnitzel|bal)/],
  ["hamburger", /hamburger|\bburgers?\b/],
  ["kipfilet", /kipfilet/],
  ["kip", /\bkip/],
  ["spek", /\bspek|bacon|ontbijtspek/],
  ["ham", /\bham\b|beenham|achterham|schouderham|yorkham/],
  ["worst", /worst|salami|kabanos/],
  ["zalm", /zalm/],
  ["garnalen", /garnalen/],
  ["tonijn", /tonijn/],
  ["pasta", /\bpasta(?!saus)|spaghetti|penne|macaroni|fusilli|lasagne/],
  ["pastasaus", /pastasaus|tomatensaus|pesto/],
  ["rijst", /\brijst(?!zout|wafel)/],
  ["mayonaise", /mayonaise/],
  ["ketchup", /ketchup/],
  ["olijfolie", /olijfolie/],
  ["hagelslag", /hagelslag|vlokken/],
  ["jam", /\bjam\b|confiture/],
  ["ontbijtgranen", /muesli|granola|cornflakes|cruesli|havermout/],
  ["chips", /^(?!.*chocoladechips).*(chips|doritos|\blays\b|croky|\blay s\b|bugles|pringles)/],
  ["noten", /\bnoten|pinda|cashew|amandel/],
  ["chocolade", /chocola|milka|toblerone|\breep\b/],
  ["koek", /koek|cookies|oreo|biscuit|stroopwafel/],
  ["snoep", /snoep(?!groente|tomat)|drop\b|winegum/],
  ["appels", /^(?!.*(stroop|sap\b)).*\bappels?\b/],
  ["bananen", /banaan|bananen/],
  ["mandarijnen", /mandarijn/],
  ["sinaasappels", /^(?!.*sap).*sinaas/],
  ["druiven", /druif|druiven/],
  ["aardappelen", /aardappel|krieltjes/],
  ["tomaten", /^(?!.*(conserven|producten|saus)).*(tomaat|tomaten|tomaatjes)/],
  ["champignons", /champignons?\b/],
  ["bier", /\bbier|pilsener|\bpils\b|heineken|grolsch|amstel|hertog jan|leffe|bavaria/],
  ["wijn", /wijn(?!azijn)|merlot|chardonnay|sauvignon/],
  ["bubbels", /prosecco|\bcava\b|champagne/],
  ["cola", /\bcola\b|pepsi/],
  ["sap", /\bsap\b|sinaasappelsap|appelsap/],
  ["frisdrank", /frisdrank|ijsthee|ice tea|fanta|sprite|sinas|dubbelfris|taksi|7up/],
  ["water", /\bwater\b|\bspa\b/],
];
const soort = t => {
  const k = norm(t);
  const s = SOORT.find(([, re]) => re.test(k));
  return s ? s[0] : null;
};
const VAAG = /^(alle|verse?|excellent|diverse|soorten|luxe|feestelijk|mini|groot|grote|klein|kleine|naturel|biologisch|jumbo|plus|hoogvliet|poiesz|heijn|albert|lidl|aldi|dirk|kies|stuk|stuks|gram|liter|varianten)$/;
// Staat dit in je lijstje, dan moet het alternatief het ook zijn.
const EISEN = [/\b0 0\b|alcoholvrij/, /glutenvrij/, /lactosevrij|lactose vrij/, /\bveg(a|et)|plantaardig/, /suikervrij|zonder suiker|\bzero\b/, /cafeinevrij|decaf/];
const kern = t => [...new Set(norm(t).split(" ").filter(w => w.length >= 4 && !VAAG.test(w)))];
const actieKey = o => `${o.w}|${o.n}|${o.f}`;

// Hoeveel lijkt deze actie op wat je zocht? 0 = geen alternatief.
function lijktOp(t, was, a) {
  const kt = norm(t);
  if (isFout(t, a)) return 0;
  if (EISEN.some(re => re.test(kt) && !re.test(a.k))) return 0;
  const st = soort(t) || soort(bedoeld(t).t) || (was && soort(was.n));
  const w = kern(t + " " + (was ? was.n : ""));
  const ws = actieWoorden(a);
  const n = w.filter(v => wq(v, ws) >= 2).length;
  // Noemt alleen de omschrijving het product ("Buitenlandse kaasjes: brie ..."), dan is het ook goed.
  if (st) return soort(a.n) === st || matches(t, [a]).length ? 1 + n - (EISEN[0].test(a.k) && !EISEN[0].test(kt) ? 0.5 : 0) : 0;
  if (!hoortBij(t, a)) return 0;
  // Onbekende soort: dan moet een kernwoord van het lijstje zelf kloppen, op dezelfde afdeling.
  const eigen = [hoofdwoord(t)].filter(Boolean);
  if (soort(a.n) === "spullen" || !(eigen.length ? eigen.some(v => wq(v, ws) >= 2) : matches(t, [a]).length)) return 0;
  return !was || aisle({ it: { t: a.n } }, a) === aisle({ it: { t } }, was) ? n || 1 : 0;
}

// Inhoud uit de folder ("Pak 250 gram"), alleen als er één duidelijke hoeveelheid staat.
function inhoud(o) {
  const f = (o.f || "").toLowerCase();
  if (/bijv|tray|krat|doos|\bset\b|\d\s*x\b|\bx\s*\d|pack\b/.test(f)) return null;
  // "3 flessen à 750 ml": alleen bij "3 voor ..." weten we zeker dat de prijs per fles is.
  const n = f.match(/^(\d+)\s+[a-z/]+\s+à/);
  if (n && +n[1] > 1 && !o.d.startsWith(n[1] + " voor")) return null;
  const m = [...f.matchAll(/(\d+(?:[.,]\d+)?)\s*(kilo|kg|gram|gr|g|liter|ml|cl|l)\b/g)];
  if (m.length !== 1 || /\d\s*(-|,|en|of|tot)\s*$/.test(f.slice(0, m[0].index))) return null;
  const [maat, u] = { kilo: [1000, "g"], kg: [1000, "g"], gram: [1, "g"], gr: [1, "g"], g: [1, "g"], liter: [1000, "ml"], l: [1000, "ml"], cl: [10, "ml"], ml: [1, "ml"] }[m[0][2]];
  const v = +m[0][1].replace(",", ".") * maat;
  return v ? { v, u } : null;
}
const GROOT = /tray|krat|\bset\b|pack|\d+\s*(x|blik|fles)/i;
// Wat scheelt b (elders) per stuk van a (hier)? Bij bekende inhoud omgerekend; null = niet te vergelijken.
function scheelt(a, b) {
  if (!a.e.p || !b.e.p || a.v || b.v) return null; // v: de prijs van alleen een voorbeeld
  const x = inhoud(a),
    y = inhoud(b);
  if (x && y) {
    const f = x.v / y.v;
    return x.u !== y.u || f > 4 || f < 0.25 ? null : { sav: r2(a.e.p - b.e.p * f), zeker: true };
  }
  if (GROOT.test(a.n + " " + a.f) || GROOT.test(b.n + " " + b.f)) return null;
  // Onbekende inhoud: een veel lagere prijs is dan meestal een kleinere verpakking, dus die melden we niet.
  return b.e.p < a.e.p * 0.5 ? null : { sav: r2(a.e.p - b.e.p), zeker: false };
}

// Huismerk van de winkel zelf, bekend A-merk, of null als de folder geen (bekend) merk noemt.
const HUISMERK = {
  "albert heijn": /\bah\b|\bperla\b|zaanse hoeve/,
  jumbo: /\bjumbo( s)?\b/,
  plus: /\bplus\b/,
  dirk: /1 de beste|van t huijs/,
  dekamarkt: /\bdeka(markt|vers| s)?\b/,
  hoogvliet: /\bhoogvliet\b|g woon/,
  poiesz: /\bpoiesz\b|noordertrots|g woon/,
  vomar: /\bvomar\b|g woon/,
  nettorama: /g woon/,
  lidl: /milbona|vita d or|floralys|kordaat|\bdeluxe\b|formil|\bw5\b|\bcien\b/,
  kruidvat: /\bkruidvat\b/,
  etos: /\betos\b/,
};
const AMERK =
  /\b(alpro|almhof|amstel|andrelon|appelsientje|aquafresh|ariel|arla|autodrop|aviko|axe|bar le duc|bavaria|becel|beemster|bertolli|blue band|bolletje|bonduelle|bonne maman|boursin|brand|brinta|calve|campina|celebrations|chio|chiquita|chocomel|cif|clipper|coca cola|conimex|cote d or|croky|croma|danerolles|danio|de cecco|de ruijter|del monte|delifrance|doritos|douwe egberts|dove|dr oetker|dreft|dubbelfris+|duyvis|edet|elephant|fanta|felix|ferrero|finish|fristi|galbani|glorix|go tan|grand italia|grolsch|haribo|hak|head&shoulders|heineken|heinz|hellmann s|hero|hertog|hertog jan|honig|huggies|illy|innocent|johma|jupiler|karvan cevitam|kellogg s|knorr|koopmans|l or|lassie|lavazza|lay s|leffe|lenor|libresse|lindt|lipton|lu|maggi|magnum|maretti|melkunie|merci|milka|milner|mora|mutti|nalys|nespresso|nivea|ola|old amsterdam|optimel|oral b|oreo|page|palmolive|pampers|pedigree|pepsi|philadelphia|pickwick|president|pringles|prodent|remia|rivella|robijn|royal club|sanicur|santa maria|senseo|sheba|silvo|spa|sprite|starbucks|sun|taksi|toblerone|tony s|twinings|tyrrells|uniekaas|unox|venz|verkade|vergeer|verstegen|vifit|wagner|warsteiner|wasa|whiskas|zendium|zonnatura|zwitsal)\b/;
function merk(a) {
  const k = norm(a.n);
  if (HUISMERK[a.ch] && HUISMERK[a.ch].test(k)) return "huis";
  return AMERK.test(k) ? "a" : null;
}

// Gewone producten uit het schap (data/producten.json, alleen AH en Jumbo), in de vorm van een actie.
function schap(c, t) {
  const w = PROD && PROD.woorden && PROD.woorden[c];
  if (!w) return [];
  const k = norm(t),
    zelf = w[k] || w[k.split(" ").map(stem).join(" ")];
  return [...new Map(Object.values(w).filter(Boolean).map(p => [p[0], p])).values()].map(([id, n, f, p]) => {
    const s = { n, f: norm(n).endsWith(norm(f)) ? "" : f, p };
    return { ...s, f, w: CHM[c].n, ch: c, d: "", k: norm(n), e: { p, sav: 0 }, s, zelf: !!zelf && zelf[0] === id };
  });
}
let schapGevraagd = false;
async function schapLaden() {
  if (PROD || schapGevraagd) return;
  schapGevraagd = true;
  try {
    const r = await fetch("data/producten.json");
    if (!r.ok) throw 0;
    const d = await r.json();
    PROD = PROD || d;
    renderPlan();
  } catch (e) {
    schapGevraagd = false; // geen bereik: bij de volgende keer opnieuw
  }
}

// Alternatieven in winkel c, en de beste andere winkel als die goedkoper is (of als er hier niets is).
function alternatieven(x, was, c, w, R) {
  const alles = [...R.nowP, ...schap(c, x.it.t)]
    .filter(a => !w.mis.includes(actieKey(a)))
    .map(a => ({ a, s: lijktOp(x.it.t, was, a) + (a.zelf ? 1 : 0) }))
    .filter(k => k.s);
  const prijs = k => (k.a.e.p ? k.a.e.p : 1e9);
  // Voorkeur voor een merk: alleen als die hier niet is, tonen we ook de rest.
  const past = S.merk ? alles.filter(k => merk(k.a) === S.merk) : alles;
  const anders = !past.some(k => k.a.ch === c) && alles.some(k => k.a.ch === c);
  const kand = past;
  const hier = (anders ? alles : past)
    .filter(k => k.a.ch === c)
    .sort((p, q) => q.s - p.s || prijs(p) - prijs(q))
    .slice(0, 3)
    .map(k => k.a);
  const route = new Set(R.best.waar.filter(z => z && !winkelKlaar(R, z)));
  let elders = null;
  for (const { a, s } of kand) {
    if (a.ch === c || w.bij.includes(a.ch) || !R.N[a.ch]) continue;
    const opRoute = route.has(a.ch);
    // Alleen je vaste winkels? Dan sturen we je niet voor één product naar een winkel die niet in je plan staat.
    if (!opRoute && alleenVast()) continue;
    // Een extra winkel moet de drempel uit je instellingen en het parkeren waard zijn.
    const extra = opRoute ? 0 : (S.doel ? (S.doel === "deal" ? 0 : 1) : +S.stop) + pkTelt(R.N[a.ch]);
    let v = null,
      score;
    if (!anders && hier.length && hier[0].e.p) {
      const alle = hier.map(h => scheelt(h, a));
      v = alle[0];
      if (!v || alle.some(z => z && z.sav <= 0)) continue;
      const netto = v.sav * x.it.q - extra;
      if (netto < 0 || v.sav < 0.05) continue;
      score = [v.zeker ? 1 : 0, netto];
    } else score = [opRoute ? 1 : 0, s, -prijs({ a })];
    const i = elders ? score.findIndex((z, j) => z !== elders.score[j]) : 0;
    if (i >= 0 && (!elders || score[i] > elders.score[i])) elders = { a, v, opRoute, score };
  }
  const t = x.it.t,
    q = x.it.q;
  // Geen betere actie op je route? Dan is het product zelf misschien wel te halen bij een winkel waar je toch nog komt.
  let daar = null;
  if (!elders)
    for (const z of route) {
      if (z === c || w.bij.includes(z) || CHM[z].k !== "super") continue;
      const p = schapProduct(t, z);
      if (p ? !daar || !daar.p || p.p < daar.p.p : !daar && !hier.length) daar = { c: z, p };
    }
  // Advies: een winkel buiten je plan, alleen met een goede actie op precies dit product. Is er op je route
  // niets te krijgen, dan is elke actie de moeite waard; anders moet het minstens een euro schelen.
  let derde = null;
  if (!elders || elders.opRoute) {
    const buurt = near(false),
      vanaf = hier.length || elders || daar ? 1 : 0.01;
    for (const a of matches(t, OFF.filter(o => o.ch in buurt && !(o.ch in R.N) && !w.bij.includes(o.ch) && geldtOp(o, R.dag)))) {
      if (!a.e.p || a.v || w.mis.includes(actieKey(a)) || !lijktOp(t, was, a) || pkMijd(buurt[a.ch].b)) continue;
      const netto = r2(kort(a, q) - pkTelt(buurt[a.ch]));
      if (netto >= vanaf && (!derde || netto > derde.netto)) derde = { a, netto, n: buurt[a.ch] };
    }
  }
  return { hier, elders, anders, daar, derde };
}
// Alles wat je bij deze winkel zou halen is afgevinkt: daar kom je dus niet meer.
function winkelKlaar(R, c) {
  const l = R.its.filter((x, j) => R.best.waar[j] === c);
  return l.length > 0 && l.every(x => (S.done || {})[norm(x.it.t)]);
}

// --- Keuzes van vandaag verwerken in het plan ---
const wegVan = key => {
  const w = (S.weg || {})[key];
  return w && w.d === TODAY ? w : null;
};
function wegToepassen(R) {
  const B = R.best,
    basis = B.basis;
  B.was = B.pick.slice();
  B.waar = B.pick.map(o => (o ? o.ch : basis));
  B.weg = R.its.map((x, j) => {
    const w = wegVan(norm(x.it.t));
    if (!w || !CHM[w.c]) return null;
    if (!(w.c in R.N)) {
      const n = w.x && near(false)[w.c];
      if (n) {
        // Je koos het advies voor een extra winkel: die hoort vandaag bij het plan.
        R.N[w.c] = n;
        R.nowP = R.nowP.concat(OFF.filter(o => o.ch === w.c && geldtOp(o, R.dag)));
      } else if (lijstMee().length || !S.vast.includes(w.c)) return null; // die winkel doet niet meer mee
    }
    B.pick[j] = (w.o && R.nowP.find(o => actieKey(o) === w.o)) || null;
    B.waar[j] = w.k === "over" ? null : w.c;
    return w;
  });
  for (const c of B.waar) if (c && !B.mem.includes(c)) B.mem.push(c);
  // Oude keuzes en keuzes van producten die niet meer op het lijstje staan, opruimen.
  const op = new Set(S.list.map(i => norm(i.t)));
  for (const k of Object.keys(S.weg || {})) if (!op.has(k) || !wegVan(k)) delete S.weg[k];
}

// --- Tekenen ---
let KEUS = [];
const keusKnop = (k, tekst) => `<button class="cp" data-keus="${KEUS.push(k) - 1}">${tekst}</button>`;
const MERKEN = { "": "Maakt niet uit", huis: "Huismerk", a: "A-merk" };
const merkTxt = a => (merk(a) ? ` <em>${MERKEN[merk(a)].replace("H", "h")}</em>` : "");
const merkKeuze = () =>
  `<p class="merk" role="group" aria-label="Welk merk wil je liever"><span>Liever een:</span>${Object.entries(MERKEN).map(([k, n]) => `<button class="chip" data-merk="${k}" aria-pressed="${(S.merk || "") === k}">${n}</button>`).join("")}</p>`;
const actieRegel = a =>
  a.s
    ? `${esc(a.n)} ${esc(a.s.f)}${merkTxt(a)}<br>gewone prijs, ongeveer ${eur(a.e.p)}`
    : `${esc(actieNaam(a))} ${esc(a.f)}${merkTxt(a)}<br><span class="stk">${esc(a.d)}</span> ${esc(stukTekst(a))}`;
const wegKnop = key => `<button class="lbtn weg" data-weg="${esc(key)}">Niet aanwezig</button>`;
function wegHtml(x, was, c, w, R) {
  const key = norm(x.it.t);
  const terug = keusKnop({ key, k: null }, "Toch gevonden");
  if (w.k === "neem") return `<div class="wegvak kort">${w.s ? `<span>Neem: <b>${esc(w.s.n)}</b> ${esc(w.s.f)}, ongeveer ${eur(w.s.p)}</span>` : ""}${wegKnop(key)}${terug}</div>`;
  if (w.k === "elders") return `<div class="wegvak kort">${wegKnop(key)}${keusKnop({ key, k: null }, "Terugzetten")}</div>`;
  const { hier, elders, anders, daar, derde } = alternatieven(x, was, c, w, R);
  const winkel = esc(CHM[c].n);
  let h = "";
  if (anders) h += `<p>Geen ${S.merk === "huis" ? "huismerk" : "A-merk"} gevonden bij ${winkel}. Dit is er wel:</p>`;
  h += hier.length
    ? `<p><b>${hier.length === 1 ? "Alternatief" : "Alternatieven"} bij ${winkel}</b></p>` +
      hier.map(a => `<div><span>${actieRegel(a)}</span>${keusKnop({ key, k: "neem", c, o: actieKey(a), s: a.s }, "Neem dit")}</div>`).join("")
    : `<p>Geen vergelijkbaar product gevonden bij ${winkel}. Kijk in het schap of er een ${S.merk === "huis" ? "huismerk" : S.merk === "a" ? "ander A-merk" : "ander merk of huismerk"} staat; de app kent hier niet alle producten.</p>`;
  if (elders) {
    const { a, v, opRoute } = elders,
      n = R.N[a.ch];
    const kop = v ? (v.zeker ? `Goedkoper bij ${esc(CHM[a.ch].n)}: scheelt ${eur(r2(v.sav * x.it.q))}` : `Misschien goedkoper bij ${esc(CHM[a.ch].n)}`) : `In de actie bij ${esc(CHM[a.ch].n)}`;
    h += `<div class="elders"><span><b>${kop}</b><br>${actieRegel(a)}<br><small>${opRoute ? "Staat al op je route" : "Extra winkel"} · ${km1(n.d)}${!opRoute && car() ? " · " + esc(pkTxt(n.b.pk)) : ""}${v ? (v.zeker ? " · omgerekend naar dezelfde inhoud" : " · let op: de inhoud kan verschillen") : ""}</small></span>${keusKnop({ key, k: "elders", c: a.ch, o: actieKey(a) }, "Haal daar")}</div>`;
  }
  if (daar)
    h += `<div class="elders"><span><b>Haal het bij ${esc(CHM[daar.c].n)}</b><br>${daar.p ? `${esc(daar.p.n)}, gewone prijs ongeveer ${eur(daar.p.p)}<br>` : ""}<small>Daar kom je toch nog</small></span>${keusKnop({ key, k: "elders", c: daar.c }, "Haal daar")}</div>`;
  if (derde)
    h += `<div class="derde"><span><b>Tip: in de actie bij ${esc(CHM[derde.a.ch].n)}</b><br>${actieRegel(derde.a)}<br><small>Extra winkel · ${km1(derde.n.d)}${car() ? " · " + esc(pkTxt(derde.n.b.pk)) : ""} · scheelt ongeveer ${eur(kort(derde.a, x.it.q))}</small></span>${keusKnop({ key, k: "elders", c: derde.a.ch, o: actieKey(derde.a), x: 1 }, "Haal daar")}</div>`;
  h += merkKeuze();
  return `<div class="wegvak" tabindex="-1">${h}<p class="knoppen">${terug}${keusKnop({ key, k: "over", c }, "Overslaan")}</p></div>`;
}
function wegOverHtml(R) {
  const l = R.its.filter((x, j) => R.best.weg[j] && R.best.weg[j].k === "over");
  return l.length
    ? `<div class="sec"><h3>Vandaag overgeslagen</h3><div class="wegvak">${l.map(x => `<div><span>${esc(x.it.t)} × ${x.it.q}</span>${keusKnop({ key: norm(x.it.t), k: null }, "Terugzetten")}</div>`).join("")}</div></div>`
    : "";
}

// --- Knoppen ---
function wegZet(key, w) {
  const oud = (S.weg || {})[key],
    vink = (S.done || {})[key];
  S.weg = S.weg || {};
  if (w) S.weg[key] = w;
  else delete S.weg[key];
  if (S.done) delete S.done[key];
  save();
  renderPlan();
  return () => {
    if (oud) S.weg[key] = oud;
    else delete S.weg[key];
    if (vink) S.done[key] = vink;
    save();
    renderPlan();
  };
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-weg],[data-keus],[data-merk]");
  if (!b) return;
  if (b.dataset.merk != null) {
    S.merk = b.dataset.merk;
    save();
    renderPlan();
    return;
  }
  if (b.dataset.weg != null) {
    const key = b.dataset.weg,
      c = b.closest(".store").dataset.c,
      oud = wegVan(key) || { mis: [], bij: [] },
      o = b.closest(".row").dataset.actie || oud.o;
    wegZet(key, { d: TODAY, c, k: "open", mis: o ? [...oud.mis, o] : oud.mis, bij: [...oud.bij, c], x: oud.x });
    schapLaden();
    const vak = document.querySelector(".store .wegvak[tabindex]");
    if (vak) vak.focus({ preventScroll: true });
    return;
  }
  const k = KEUS[+b.dataset.keus],
    st = b.closest(".store"),
    oud = wegVan(k.key);
  if (!oud) return;
  const undo = wegZet(k.key, k.k ? { ...oud, k: k.k, c: k.c, o: k.o, s: k.s, x: k.x || oud.x } : null);
  if (k.k === "elders") toast("Verplaatst naar " + CHM[k.c].n, undo);
  if (k.k === "over") toast("Overgeslagen voor vandaag", undo);
  if (!st || (k.k !== "elders" && k.k !== "over")) return;
  // Was dit het laatste open product van deze winkel, dan ben je hier klaar, net als bij het laatste vinkje.
  const vakjes = [...document.querySelectorAll(".store [data-k]")].filter(v => v.closest(".store").dataset.c === st.dataset.c);
  if (!vakjes.length && WM === st.dataset.c) winkelmodus(null);
  else if (vakjes.length && vakjes.every(v => v.checked)) vakjes[0].dispatchEvent(new Event("change", { bubbles: true }));
});
