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
  document: { getElementById: () => ({}), addEventListener: (s, f) => luister.push(f), querySelectorAll: () => [], querySelector: () => null },
  PROD: null,
  setTimeout() {},
  clearTimeout() {},
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "plan", "tekeningen", "scherm", "alternatief", "keuze"])
  vm.runInContext(lees(`js/${f}.js`), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);
run("renderList = () => {}; renderPlan = () => {}; toast = (m, u) => { TERUG = u; }; var TERUG;");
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
  kaas: ["Pindakaas", "Kaasfondue met Zwitserse kaas", "Kaas breekbrood", "Mini-rook- of grillworst kaas", "Uit de keuken van PLUS Lunchsalade Geitenkaas"],
  melk: ["Biologische kokosmelk", "Kruidvat Opvolgmelk", "Melkan koffiemelk", "Choco fruits chocoladedruiven"],
  boter: ["Roomboter croissants", "Stokbrood met kruidenboter", "Luxe roomboter kaaszoutjes", "Noordertrots luxe roomboter stol"],
  kwark: ["Dr. Oetker kwark- of monchoutaart"],
  brood: ["Brood & Toast Salades", "Fries Suikerbrood", "Kaas breekbrood"],
  pasta: ["Colgate Tandpasta", "Uit de Keuken van PLUS Pasta salades", "Pasta in glazen voorraadpot"],
  pesto: ["Soletti Brezel Tomaten Pesto"],
  pizza: ["Doritos Nacho Cheese, Pizza Pepperoni of Honey BBQ"],
  chocolade: ["Milka Chocolademelk Chocolade of Caramelsmaak", "Danerolles croissants pistache of chocolade", "Van 't Huijs Witte chocolade -of kaneelijs"],
  cola: ["Jonge bladsla met rucola", "Chupa Chups Popcorn Apple of Cola"],
  water: ["Garnier micellair water", "Kruidvat mondwater", "Champagne, water of wijnglazen"],
  ijs: ["Van 't Huijs Bavette"],
  kip: ["Zwarte Kip Advocaat", "Kip Supreme Ovenschotel"],
  biefstuk: ["Redefine Meat Biefstuk", "Hertenbiefstuk"],
  zalmfilet: ["Gerookte zalmfilet"],
  toiletpapier: ["Page vochtig toiletpapier"],
  wasmiddel: ["Max power afwasmiddel"],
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
};
for (const [t, l] of Object.entries(FOUT)) test(`${t}: geen ander product`, () => l.forEach(n => assert.equal(hoort(t, n), false, n)));
for (const [t, l] of Object.entries(GOED)) test(`${t}: wel het product zelf`, () => l.forEach(n => assert.equal(hoort(t, n), true, n)));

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

const tik = dataset => luister.forEach(f => f({ target: { closest: s => (s.includes("data-bedoel") ? { dataset } : null) } }));
test("Bedoel je: het antwoord stuurt het zoeken en blijft bewaard", () => {
  ctx.O = [actie("Scharreleieren", "20 stuks"), actie("Vrije uitloopeieren", "10 stuks")];
  assert.match(run('bedoelHtml("ei", false)'), /Tray/);
  tik({ bedoel: "eieren|tray" });
  assert.equal(run('matches("eieren", O).map(o => o.f).join()'), "20 stuks");
  tik({ bedoel: "eieren|doos" });
  assert.equal(run('matches("eieren", O).map(o => o.f).join()'), "10 stuks");
  assert.equal(run('bedoelHtml("eieren", false)'), "");
  assert.equal(JSON.parse(opslag["aanbiedingenwijzer.keuzes"]).eieren, "doos");
  tik({ bedoel: "eieren|alles" });
  assert.equal(run('matches("eieren", O).length'), 2);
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
