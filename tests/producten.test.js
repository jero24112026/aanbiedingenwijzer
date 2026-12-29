// Vaste gevallen: welke actie hoort wel en niet bij een woord op het lijstje. Echte namen uit de folders.
// Kwam er een verkeerd product bij een woord te staan? Zet het hier bij, dan komt de fout niet terug.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const opslag = {},
  luister = [];
const ctx = {
  PLAATSEN: lees("data/plaatsen.js").match(/`([\s\S]*)`/)[1],
  localStorage: { getItem: k => opslag[k] || null, setItem: (k, v) => (opslag[k] = v), removeItem: k => delete opslag[k] },
  document: { getElementById: () => ({ showModal() {}, close() {}, querySelector: () => null }), addEventListener: (s, f) => luister.push(f), querySelectorAll: () => [], querySelector: () => null },
  PROD: null,
  setTimeout() {},
  clearTimeout() {},
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "prijs", "plan", "tekeningen", "scherm", "alternatief", "boodschappen", "vergelijk", "schapprijs", "keuze", "varianten", "voeding"])
  vm.runInContext(lees(`js/${f}.js`), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);
ctx.V = JSON.parse(lees("data/varianten.json"));
run("variantenZetten(V); all = () => {}; renderList = () => {}; renderPlan = () => {}; toast = (m, u) => { TERUG = u; }; var TERUG;");
const actie = (n, f = "", w = "Plus") => {
  ctx.X = { w, n, f };
  return run('({ ...X, d: "Actieprijs", p: 1, a: "2000-01-01", b: "2999-01-01", c: cls(X.n), ch: norm(X.w), k: norm(X.w + " " + X.n + " " + X.f) })');
};
const hoort = (t, n, f) => {
  ctx.O = [actie(n, f)];
  ctx.T = t;
  return run("matches(T, O).length") === 1;
};

const FOUT = {
  paprika: ["Doritos Pure Paprika, Cool American of Mexican-Style Taco", "Pringles Paprika, Cream & Onion, Hot & Spicy of Cheesy Cheese", "Krautsalat Limoen-Gember, Paprika of Sinaasappel-Chili"],
  suiker: ["Stimorol Wild Cherry Suikervrij", "Suikervrije kauwgom", "Fries Suikerbrood", "Kaneel en bruine suiker boter", "Baking Fun Suikerdecoratie", "Jos Poell gebaksbodems of suikerschelpen"],
  appels: ["Handsinaasappels", "Appel-kaneelstroop met rozijn", "Lodewijker appel rozijnen brood", "Feestbubbels Appel & Aardbei"],
  aardbeien: ["Noordertrots aardbeien of blauwe bessen jam", "Paw Patrol/Heldinnen Muesli Appel & Aardbei of Banaan"],
  bananen: ["Paw Patrol/Heldinnen Muesli Appel & Aardbei of Banaan"],
  peren: ["Komkommer", "Hollandse Gieser Wildeman Stoofperen", "Aarts Peren en asperges"],
  mango: ["Mochi Mango of Matcha", "Smirnoff, STËLZ, Bacardi Mango, Original of Cuba"],
  zout: ["Klene Drop Zout & Salmiak of Dropfruit Smakkers", "Rijstwafels Zeezout", "Neusspoelzout of -set"],
  bloem: ["Wortel bloemkool broccoli mix"],
  honing: ["Varkenshaas culinair"],
  kaas: ["Pindakaas", "Kaasfondue met Zwitserse kaas", "Kaas breekbrood", "Mini-rook- of grillworst kaas", "Uit de keuken van PLUS Lunchsalade Geitenkaas", "Twiggles Kaas of Gezouten"],
  melk: ["Biologische kokosmelk", "Kruidvat Opvolgmelk", "Melkan koffiemelk", "Choco fruits chocoladedruiven"],
  boter: ["Roomboter croissants", "Stokbrood met kruidenboter", "Luxe roomboter kaaszoutjes", "Noordertrots luxe roomboter stol"],
  kwark: ["Dr. Oetker kwark- of monchoutaart"],
  brood: ["Brood & Toast Salades", "Fries Suikerbrood", "Kaas breekbrood"],
  pasta: ["Colgate Tandpasta", "Uit de Keuken van PLUS Pasta salades", "Pasta in glazen voorraadpot"],
  pesto: ["Soletti Brezel Tomaten Pesto"],
  pizza: ["Doritos Nacho Cheese, Pizza Pepperoni of Honey BBQ"],
  chocolade: ["Milka Chocolademelk Chocolade of Caramelsmaak", "Danerolles croissants pistache of chocolade", "Van 't Huijs Witte chocolade -of kaneelijs", "Chocolade Slagroom"],
  cola: ["Jonge bladsla met rucola", "Chupa Chups Popcorn Apple of Cola"],
  water: ["Garnier micellair water", "Kruidvat mondwater", "Champagne, water of wijnglazen"],
  ijs: ["Van 't Huijs Bavette"],
  kip: ["Zwarte Kip Advocaat", "Kip Supreme Ovenschotel"],
  biefstuk: ["Redefine Meat Biefstuk", "Hertenbiefstuk"],
  zalmfilet: ["Gerookte zalmfilet"],
  toiletpapier: ["Page vochtig toiletpapier"],
  wasmiddel: ["Max power afwasmiddel"],
  pleisters: ["Kneipp"], // van Trekpleister, zie hieronder
  port: ["Passport flavours chips"],
  siroop: ["Bitterdruppels of hoestsiroop", "Belsun fruit op siroop", "Ahornsiroop"],
  donuts: ["Kip schnitzel, kip krokant schnitzel, kip cordon bleu, kip burger, kip donut of kip gehaktbal"],
  kroketten: ["Aviko Kroketten, duchesse, rosti rondjes en gratins"],
  sun: ["Capri-Sun"],
  magnum: ["Corvezzo Magnum Prosecco Biologisch DOC"],
  aardappelen: ["Culinaire rode krielaardappelen", "Van 't Huijs Hasselback aardappelen of truffelgratin"],
  rose: ["Vida Cava", "Prosecco Grande Alberone Rosè, Italië"],
  knoflook: ["Olijven Knoflook"],
  houtskool: ["Oral-B Tandpasta 3D White, met houtskool"],
};
const GOED = {
  paprika: ["Rode puntpaprika's", "Snacktomaten of rode puntpaprika"],
  suiker: ["Kristalsuiker", "Van Gilse suiker"],
  appels: ["Elstar appels", "Conference peren of Elstar appels"],
  sinaasappels: ["AH Handsinaasappelen"],
  vaatwastabletten: ["AH Power all in 1 vaatwastabletten"],
  penne: ["Jumbo Penne Durum Tarwe"],
  bier: ["Grolsch pils"],
  "half om half gehakt": ["Gemengd gehakt"],
  peer: ["Conference peren of Elstar appels"],
  tomaat: ["Mini-cherry-trostomaten"],
  banaan: ["Chiquita Ready to eat en Later lekker bananen"],
  kaas: ["Alle Old Amsterdam en Maaslander kaas", "President kaas of boter"],
  boter: ["President kaas of boter", "Gezouten of ongezouten roomboter"],
  kwark: ["Optimel yoghurt, vla of kwark"],
  brood: ["Extra vezelrijk volkorenbrood"],
  kipfilet: ["Kipfilet"],
  kip: ["Alle Biologisch PLUS Kip"],
  zalm: ["Gerookte Zalm", "Zalmfilet met huid"],
  ijs: ["Bio Jersey Roomijs"],
  cola: ["Coca-Cola, Fanta of Sprite"],
  "paprika chips": ["Doritos Pure Paprika chips"],
  stimorol: ["Stimorol Wild Cherry Suikervrij"],
  doritos: ["Doritos Pure Paprika, Cool American of Mexican-Style Taco"],
  "Doritos Pure Paprika, Cool American of Mexican-Style Taco": ["Doritos Pure Paprika, Cool American of Mexican-Style Taco"],
  eieren: ["Scharreleieren"],
  ei: ["Scharreleieren"],
  crackers: ["LU mini crackers"],
  pleisters: ["Etos pleisters"],
  port: ["Offley port Ruby"],
  siroop: ["Limonadesiroop"],
  krieltjes: ["Krielaardappelen"],
  knoflook: ["Solo Knoflook"],
  slagroom: ["Chocolade Slagroom"],
  donuts: ["Feestdonuts", "Kerstdonuts"],
};
for (const [t, l] of Object.entries(FOUT)) test(`${t}: geen ander product`, () => l.forEach(n => assert.equal(hoort(t, n), false, n)));
for (const [t, l] of Object.entries(GOED)) test(`${t}: wel het product zelf`, () => l.forEach(n => assert.equal(hoort(t, n), true, n)));

test("de naam van de winkel telt niet mee als product", () => {
  ctx.O = [actie("Kneipp", "", "Trekpleister"), actie("Etos pleisters", "", "Etos")];
  assert.deepEqual([...run('matches("pleisters", O).map(o => o.w)')], ["Etos"]);
});

test("de omschrijving telt alleen mee bij een verzamelnaam of merk", () => {
  assert.equal(hoort("appelmoes", "Hak", "Appelmoes. Pot 720 gram"), true);
  assert.equal(hoort("brie", "Buitenlandse Kaasjes", "Brie of camembert"), true);
  assert.equal(hoort("witlof", "Ovenschotel", "Witlof, pompoen of sperziebonen"), false);
  assert.equal(hoort("chips", "Lay's of Doritos", "Lay's chips 300 gram"), true);
});

test("zoeken op de tab Aanbiedingen blijft gewoon op tekst", () => {
  ctx.O = [actie("Doritos Pure Paprika")];
  assert.equal(run('matches("paprika", O, true).length'), 1);
});

test("verpakking: doos of tray bij eieren, en de maat uit lange omschrijvingen", () => {
  const m = (n, f) => ((ctx.X = { n, f }), run("maat(X)"));
  assert.equal(m("Scharreleieren", "20 stuks"), "tray van 20 stuks");
  assert.equal(m("Scharreleieren", "10 stuks"), "doos van 10 stuks");
  assert.equal(m("Kaas", "Zak 400 gram. OP=OP"), "Zak 400 gram");
  assert.equal(m("Snackgroenten", "Komkommer, paprika, tomaten of tomatenmix. Per schaal 175 - 250 gram"), "Per schaal 175 - 250 gram");
  assert.equal(m("Prei", "Per stuk"), "Per stuk");
  assert.equal(m("Appels", "Diverse soorten"), "");
  ctx.X = actie("Scharreleieren", "20 stuks");
  assert.match(run('maatHtml({ t: "eieren", q: 2 }, X)'), /2 × tray van 20 stuks \(40 eieren\)/);
});

test("verpakking zonder actie: de maat uit de webwinkel", () => {
  ctx.PROD = { woorden: { "albert heijn": { eieren: [1, "AH Scharreleieren", "12 stuks", 3.39] }, jumbo: { eieren: [2, "Scharreleieren 10 Stuks", "", 3] } } };
  assert.equal(run('schapMaat("eieren", "albert heijn")'), "doos van 12 stuks");
  assert.equal(run('schapMaat("eieren", "jumbo")'), "doos van 10 stuks");
  assert.equal(run('schapMaat("eieren", "lidl")'), "meestal doos van 12 stuks");
});

const tik = dataset => luister.forEach(f => f({ target: { closest: s => (Object.keys(dataset).some(k => s.includes(`[data-${k}]`)) ? { dataset } : null) } }));
const VAR = JSON.parse(lees("data/varianten.json"));
// Zet de pop-up open voor deze regel en tik de knoppen met deze teksten aan.
const kies = (t, ...knoppen) => {
  ctx.T = t;
  run('S.list = [{ t: T, q: 1, w: true }]; soortVragen([T], true)');
  for (const n of knoppen) {
    const g = run("SV.rijen[0].g"),
      i = g.o.findIndex(o => o.n === n),
      x = VAR.extra.find(e => e.n === n);
    tik({ sv: "0|" + (n === "Maakt niet uit" ? "a" : i >= 0 ? "o" + i : "e" + x.i) });
  }
  if (run("!!SV")) tik({ sv: "klaar" });
  return run("S.list.map(i => i.t).join()");
};
const wis = () => run("KEUZES = {}; variantenZetten(V); S.list = []; bewaar('dieet', []);");

test("varianten.json: elke soort wijst ergens naar en geen woord staat dubbel", () => {
  const woorden = VAR.producten.flatMap(g => [g.k, ...(g.w || [])]).map(w => run(`norm(${JSON.stringify(w)})`));
  assert.equal(new Set(woorden).size, woorden.length);
  for (const g of VAR.producten) {
    for (const e of g.e || []) assert.ok(VAR.extra.some(x => x.i === e), g.k + ": " + e);
    for (const o of g.o) {
      ctx.T = o.l;
      assert.ok(run("VARSOORT.has(norm(T)) || VARGROEP.has(norm(T))"), g.k + ": " + o.l);
      assert.ok(!run("VARSOORT.has(norm(T)) && VARGROEP.has(norm(T))"), "dubbel: " + o.l);
    }
  }
});

const SOORT_GOED = [
  ["kipfilet plakjes", "Gerookte kipfilet"],
  ["kipfilet plakjes", "Provençaalse of pittige kipfilet", "125 g"],
  ["kipfilet naturel", "Kipfilet", "500 g"],
  ["kipshoarma", "Kipshoarma", "400 g"],
  ["roomboter gezouten", "Gezouten of ongezouten roomboter"],
  ["roomboter ongezouten", "Gezouten of ongezouten roomboter"],
  ["margarine", "Bona Margarine"],
  ["tray eieren", "Scharreleieren", "20 stuks"],
  ["doos eieren", "Scharreleieren", "10 stuks"],
  ["mager rundergehakt", "Extra mager rundergehakt"],
  ["trostomaten", "AH Biologisch cherrytomaten 250 gram, trostomaten 500 gram"],
  ["melk lactosevrij", "Campina lactosevrije melk"],
  ["halfvolle melk biologisch", "Biologische halfvolle melk"],
  ["kipfilet vegetarisch", "Vegetarische kipfilet"],
  ["bier glutenvrij", "Glutenvrij bier"],
  ["kaas plakken belegen", "Belegen kaas plakken"],
  ["chips paprika", "Lay's chips"],
];
const SOORT_FOUT = [
  ["kipfilet plakjes", "Kipfilet", "500 g"],
  ["kipfilet naturel", "Gerookte kipfilet"],
  ["kipfilet naturel", "Kipshoarma"],
  ["roomboter ongezouten", "Gezouten roomboter"],
  ["roomboter gezouten", "Ongezouten roomboter"],
  ["roomboter ongezouten", "Bona Margarine"],
  ["roomboter ongezouten", "Mini roomboter rozijnenbollen"],
  ["tray eieren", "Scharreleieren", "10 stuks"],
  ["doos eieren", "Scharreleieren", "20 stuks"],
  ["biefstuk", "Vegetarische biefstuk"],
  ["biefstuk heel", "Vegetarische biefstuk"],
  ["melk lactosevrij", "Campina halfvolle melk"],
  ["kipfilet vegetarisch", "Kipfilet"],
  ["bier glutenvrij", "Heineken bier"],
  ["chips paprika", "Lay's chips naturel"],
  ["chips paprika", "Chazz chips Matcha"],
  ["kaas plakken belegen", "Jong belegen kaas plakken"],
  ["kip", "Olvarit pompoen kip 8+ maanden"],
  ["bier", "Alcoholvrije bieren"],
  ["alcoholvrij bier", "Heineken pilsener*", "* m.u.v. 0.0% tray van 6 flesjes"],
  ["zwarte thee", "Pickwick 1-kopsthee", "M.u.v. zwarte thee en fruitthee"],
  ["kaas", "Macaroni ham-kaas"],
  ["kaas", "Borrelnoten kaas"],
  ["gehakt", "Spinazie fijn gehakt"],
  ["citroenen", "Mineraalwater citroen"],
  ["bananen", "Müllermilk banaan"],
  ["boter", "Koekjes met roomboter"],
  ["brie", "Portobello brie schaal"],
];
test("soorten: de gekozen soort bepaalt welke acties meetellen", () => {
  wis();
  for (const [t, n, f] of SOORT_GOED) assert.equal(hoort(t, n, f), true, `${t} hoort bij ${n}`);
  for (const [t, n, f] of SOORT_FOUT) assert.equal(hoort(t, n, f), false, `${t} hoort niet bij ${n}`);
  assert.ok(!VAR.producten.find(g => g.k === "biefstuk").e.includes("vegetarisch"));
});

test("noemt de folder de soort niet, dan zegt de app dat erbij", () => {
  ctx.O = actie("Lay's chips");
  assert.equal(run('soortTwijfel("chips paprika", O)'), true);
  assert.equal(run('soortTwijfel("chips", O)'), false);
  ctx.O = actie("Lay's chips paprika");
  assert.equal(run('soortTwijfel("chips paprika", O)'), false);
});

test("de pop-up zet je keuze op het lijstje en vraagt het de volgende keer niet meer", () => {
  wis();
  assert.ok(run('onduidelijk("boter")'));
  assert.equal(kies("boter", "Roomboter ongezouten", "Lactosevrij"), "roomboter ongezouten lactosevrij");
  assert.deepEqual(JSON.parse(opslag["aanbiedingenwijzer.keuzes"]).boter, { l: "roomboter ongezouten", e: ["lactosevrij"] });
  assert.equal(run('metKeuze("boter")'), "roomboter ongezouten lactosevrij");
  assert.equal(run('onduidelijk("roomboter ongezouten lactosevrij")'), null);
  assert.equal(kies("melk", "Maakt niet uit"), "melk");
  assert.equal(run('onduidelijk("melk")'), null);
  assert.match(run('soortHtml("melk", true)'), /Andere soort/);
  assert.equal(run('soortHtml("melk", false)'), "");
  assert.equal(run("JSON.stringify(S).includes('keuzes')"), false);
});

test("niets gekozen: het woord blijft staan en de vraag blijft open", () => {
  wis();
  assert.equal(kies("kaas"), "kaas");
  assert.ok(run('onduidelijk("kaas")'));
});

test("het dieet uit de vragenlijst staat in de pop-up al aan", () => {
  wis();
  run('bewaar("dieet", ["gluten", "vega"])');
  assert.equal(kies("brood", "Volkoren"), "volkoren brood glutenvrij");
  assert.equal(kies("gehakt", "Half om half", "Vegetarisch"), "half om half gehakt");
  assert.ok(run('onduidelijk("spaghetti")'), "ook bij een duidelijk woord vragen we glutenvrij");
  assert.equal(run('onduidelijk("komkommer")'), null);
  wis();
});

test("lactosevrij uit de vragenlijst: gevraagd bij zuivel en kaas, en uitzetten wordt onthouden", () => {
  wis();
  assert.equal(kies("melk", "Halfvolle"), "halfvolle melk"); // al gekozen voordat het dieet er was
  run('bewaar("dieet", ["lactosevrij"])');
  assert.ok(run('onduidelijk("halfvolle melk")'), "na een nieuw dieet vragen we het opnieuw");
  assert.equal(kies("melk"), "halfvolle melk lactosevrij");
  assert.equal(run('onduidelijk("halfvolle melk lactosevrij")'), null);
  assert.equal(kies("kaas", "Plakken"), "kaas plakken lactosevrij");
  assert.equal(kies("yoghurt", "Volle", "Lactosevrij"), "volle yoghurt");
  assert.equal(run('onduidelijk("volle yoghurt")'), null, "uitgezet is uitgezet");
  assert.equal(run('variantLezen("lactosevrije melk").e.join()'), "lactosevrij");
  assert.deepEqual([hoort("halfvolle melk lactosevrij", "Campina halfvolle melk", "1 liter"), hoort("halfvolle melk lactosevrij", "Arla Lactosevrij halfvolle melk", "1 liter")], [false, true]);
  wis();
});

test("elk dieet uit de vragenlijst bestaat als wens in de pop-up, of gaat alleen over gerechten", () => {
  const namen = lees("js/gerechten.js").match(/const DIEETNAAM = \{(.*)\}/)[1].match(/(\w+):/g).map(x => x.slice(0, -1));
  for (const d of namen.filter(x => !["ei", "noten", "geenvis"].includes(x))) {
    ctx.E = d;
    assert.ok(run("VAR.producten.some(g => (g.e || []).includes(DIEETEXTRA[E] || E))"), d);
  }
});

test("dezelfde soort twee keer wordt één regel", () => {
  wis();
  run('S.list = [{ t: "melk", q: 2, w: true }, { t: "halfvolle melk", q: 1, w: true }]; lijstTekst("melk", "halfvolle melk")');
  assert.equal(run("S.list.map(i => i.q + i.t).join()"), "3halfvolle melk");
});

test("Klopt niet: de actie telt niet meer mee, is terug te draaien en blijft op het toestel", () => {
  ctx.O = [actie("Gemengd gehakt", "500 g")];
  run("OFF = O");
  tik({ klopt: "gehakt", o: run("actieKey(O[0])") });
  assert.equal(run('matches("gehakt", O).length'), 0);
  assert.deepEqual(Object.keys(JSON.parse(opslag["aanbiedingenwijzer.fouten"])[0]), ["zoek", "winkel", "naam", "omschrijving", "datum"]);
  run("TERUG()");
  assert.equal(run('matches("gehakt", O).length'), 1);
  tik({ klopt: "gehakt", o: run("actieKey(O[0])") });
  tik({ herstel: "gehakt" });
  assert.equal(run('matches("gehakt", O).length'), 1);
  assert.equal(run("JSON.stringify(S).includes('fouten')"), false);
});

test("glazen zijn geen champagne, en hoorbatterijen en Doritos horen niet bij batterijen en taco", () => {
  const past = (t, n) => {
    ctx.O = [actie(n)];
    ctx.T = t;
    return run("matches(T, O).length") === 1;
  };
  wis();
  assert.equal(past("champagne", "Champagne, water of wijnglazen"), false);
  assert.equal(past("champagne", "Champagne Brut Veuve Durand"), true);
  assert.equal(past("batterijen", "Kruidvat Hoorbatterijen"), false);
  assert.equal(past("batterijen", "AA- of AAA-batterijen 20-pack"), true);
  assert.equal(past("taco", "Doritos Mexican-Style Taco"), false);
  assert.equal(past("tandenborstel", "Philips Sonicare tandenborstel"), false);
  assert.equal(past("tandenborstel", "Oral-B Tandenborstel Medium"), true);
  assert.equal(past("kaarsen", "LED kaarsen"), false);
});

test("losse woorden staan bij de goede afdeling, met een passende tekening", () => {
  const afd = {
    agf: "druiven aardbeien bloemkool prei sperziebonen rucola",
    snoep: "kauwgom drop stroopwafels paprikachips chocolade",
    kaas: "brie mozzarella feta",
    huishouden: "batterijen kaarsen bakpapier afvalzakken aluminiumfolie",
    ontbijt: "pindakaas honing kruidenthee",
    houdbaar: "tomatensaus aardbeiensaus",
    brood: "appeltaart",
  };
  for (const [a, l] of Object.entries(afd))
    for (const w of l.split(" ")) {
      ctx.T = w;
      assert.equal(run("aisle({ it: { t: T } }, null)"), a, w);
    }
  assert.equal(run('tekenNaam("pindakaas")'), "ontbijt");
  assert.equal(run('tekenNaam("salami")'), "vlees");
  assert.equal(run('cls("chocolade")'), "boodschappen");
});

test("drogisterij en Action: geen snoep bij mango, wel de fopspeen en opvolgmelk", () => {
  wis();
  const hoort = (t, n, w = "Kruidvat") => ((ctx.O = [actie(n, "", w)]), run(`!!hoortBij(${JSON.stringify(t)}, O[0])`));
  assert.equal(hoort("mango", "Amos Peelerz mango", "Action"), false);
  assert.equal(hoort("truffel", "Oliespray Truffel", "Action"), false);
  assert.equal(hoort("olijfolie", "Olijfolie spray", "Action"), true);
  assert.equal(hoort("matcha", "Chazz chips Matcha", "Action"), false);
  assert.equal(hoort("opzetborstels", "Philips Sonicare elektrische tandenborstel 5300 wit"), false);
  assert.equal(hoort("opzetborstels", "Oral-B opzetborstels"), true);
  assert.equal(hoort("elektrische tandenborstel", "Philips Sonicare elektrische tandenborstel 5300 wit"), true);
  ctx.O = [{ ...actie("Philips Avent fopspeen", "2-pak", "Trekpleister"), c: "baby" }, { ...actie("Kruidvat opvolgmelk en peutermelk", "", "Kruidvat"), c: "baby" }];
  assert.equal(run('!!hoortBij("fopspeen", O[0])'), true);
  assert.equal(run('!!hoortBij("opvolgmelk", O[1])'), true);
  assert.equal(run('!!hoortBij("melk", O[1])'), false);
  wis();
});

test("wat een product is, telt mee als de folder het niet in de naam zet", () => {
  wis();
  const vind = (t, n, wat, w = "Dirk") => {
    const o = actie(n, "", w);
    ctx.O = [{ ...o, wat, c: "dranken", k: o.k + " " + wat }];
    ctx.T = t;
    return run("matches(T, O).length") === 1;
  };
  assert.equal(vind("wijn", "Tunupa Estate", ""), false);
  assert.equal(vind("wijn", "Tunupa Estate", "wijn"), true);
  assert.equal(vind("rode wijn", "Terensi", "rode wijn"), true);
  assert.equal(vind("witte wijn", "Terensi", "rode wijn"), false);
  assert.equal(vind("rode wijn", "Montaignan Chardonnay", "witte wijn"), false);
  assert.equal(vind("bier", "Hertog Jan", "bier"), true);
  assert.equal(vind("bier", "Heineken 0.0", "alcoholvrij bier"), false);
  assert.equal(vind("chips", "Alle Lay's 200 gram", "chips"), true);
  assert.equal(run("actieNaam(O[0])"), "Alle Lay's 200 gram (chips)");
  wis();
});
