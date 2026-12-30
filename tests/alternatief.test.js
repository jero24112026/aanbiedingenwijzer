// Tests voor "Niet aanwezig": het alternatief, de goedkopere winkel en wat er op het scherm komt.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const elementen = {},
  luister = [];
let vakjes = [];
const ctx = {
  PLAATSEN: lees("data/plaatsen.js").match(/`([\s\S]*)`/)[1],
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: {
    getElementById: id => (elementen[id] = elementen[id] || {}),
    addEventListener: (soort, f) => soort === "click" && luister.push(f),
    querySelector: () => null,
    querySelectorAll: s => (s.includes("data-k") ? vakjes : []),
  },
  Event: class { constructor(type) { this.type = type; } },
  setTimeout() {},
  clearTimeout() {},
  // Uit scripts die hier niet nodig zijn:
  spaarZet() {},
  tipsNaPlan() {},
  prijsInfo: () => "",
  winkelmodus() {},
  PROD: null,
  fetch: async () => ({ ok: false }),
  vakantiePlan: () => false,
  laterEn: l => l.join(" en "),
  winkelsTxt: n => n + " winkels",
  kaartKnop: () => "",
  gangKnop: () => "",
  gangSorteer: r => r,
  plattegrondHtml: () => "",
  filiaalHtml: () => "",
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "prijs", "plan", "tekeningen", "scherm", "alternatief", "boodschappen", "vergelijk", "schapprijs", "keuze", "varianten", "voeding"])
  vm.runInContext(lees(`js/${f}.js`), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);
const scherm = () => elementen.plan.innerHTML;

function begin(acties, lijst = '[{ t: "kaas", q: 2, w: false }]') {
  vakjes = [];
  ctx.ACTIES = acties;
  run(`
    OFF = ACTIES.map(([w, n, f, p, d], i) => ({ w, n, f, p, d: d || "Actieprijs", o: p ? p + 1 : null, a: "2000-01-01", b: "2999-01-01", c: cls(n), id: i, ch: norm(w), k: norm(w + " " + n + " " + f) }));
    OFF.forEach(o => (o.e = est(o)));
    build();
    S.town = "Utrecht"; S.km = 25; S.mode = "fiets"; S.vast = ["jumbo"]; S.ook = "1"; S.max = "0"; S.stop = "1";
    S.done = {}; S.weg = {}; S.merk = ""; S.list = ${lijst};
    renderPlan();
  `);
}
const knop = (data, c = "jumbo", actie = "") => {
  const b = { dataset: data };
  b.closest = s => (s === ".store" ? { dataset: { c } } : s === ".row" ? { dataset: { actie } } : b);
  luister.forEach(f => f({ target: b }));
};
const nietAanwezig = (key, c = "jumbo") =>
  knop({ weg: key }, c, run(`(() => { const R = plan(); wegToepassen(R); const j = R.its.findIndex(x => norm(x.it.t) === ${JSON.stringify(key)}); return R.best.pick[j] ? actieKey(R.best.pick[j]) : ""; })()`));
const kies = (soort, c) => {
  const i = run(`KEUS.findIndex(k => k.k === ${JSON.stringify(soort)})`);
  assert.ok(i >= 0, `knop ${soort} ontbreekt`);
  knop({ keus: String(i) }, c);
};

const KAAS = [
  ["Jumbo", "Jumbo belegen kaas", "Stuk 500 gram", 4],
  ["Jumbo", "Milner kaas", "Stuk 500 gram", 5],
  ["Jumbo", "Calvé pindakaas", "Pot 500 gram", 2],
  ["Dirk", "Goudse kaas", "Stuk 1 kilo", 6],
];

test("alternatief is hetzelfde soort product, niet het product dat er niet was", () => {
  begin(KAAS);
  nietAanwezig("kaas");
  const h = scherm();
  assert.match(h, /Niet aanwezig bij Jumbo/);
  const eerste = run('R0 = plan(), wegToepassen(R0), alternatieven(R0.its[0], R0.best.was[0], "jumbo", wegVan("kaas"), R0)');
  assert.equal(eerste.hier.length, 1);
  assert.match(eerste.hier[0].n, /kaas/);
  assert.notEqual(run("actieKey")(eerste.hier[0]), run('S.weg.kaas.mis[0]'));
  assert.doesNotMatch(h, /pindakaas/);
});

test("goedkoper elders wordt omgerekend naar dezelfde inhoud en het aantal", () => {
  begin(KAAS.filter(a => a[1] !== "Jumbo belegen kaas"));
  run('S.weg = { kaas: { d: TODAY, c: "jumbo", k: "open", mis: [], bij: ["jumbo"] } }; renderPlan()');
  // 500 gram Milner € 5 tegen een kilo Goudse € 6: scheelt € 2 per stuk, twee stuks is € 4.
  assert.match(scherm(), /Goedkoper bij Dirk: scheelt €\s4,00/);
});

test("extra winkel wordt alleen gemeld als het de drempel uit de instellingen waard is", () => {
  begin(KAAS.filter(a => a[1] !== "Jumbo belegen kaas"));
  run('S.stop = "5"; S.weg = { kaas: { d: TODAY, c: "jumbo", k: "open", mis: [], bij: ["jumbo"] } }; renderPlan()');
  assert.doesNotMatch(scherm(), /class="elders"/);
});

test("inhoud: alleen bij één duidelijke hoeveelheid", () => {
  const v = (f, d = "") => run(`inhoud({ f: ${JSON.stringify(f)}, d: ${JSON.stringify(d)} })`);
  assert.equal(v("Pak 250 gram").v, 250);
  assert.equal(v("1,5 liter").v, 1500);
  assert.equal(v("3 flessen à 750 ml", "3 voor 9,99").v, 750);
  for (const f of ["6-pack blik à 33 cl", "6 x 300 ml", "Zak 145 of 150 gram", "Pot 245 - 650 ml", "2 pakjes à 100 gram", "bijv. 1 zak 500 gram", "per stuk", ""])
    assert.equal(v(f, "Actieprijs"), null, f);
});

test("onbekende inhoud: geen bedrag beloofd, en veel lagere prijzen niet gemeld", () => {
  const s = (p, q) => run(`scheelt({ n: "zalm", f: "per stuk", d: "", e: { p: ${p} } }, { n: "zalm", f: "", d: "", e: { p: ${q} } })`);
  assert.equal(s(3, 2).zeker, false);
  assert.equal(s(14, 1.65), null);
});

test("dieetwoorden op het lijstje gelden ook voor het alternatief", () => {
  begin([["Jumbo", "Amstel bier", "Blik 500 ml", 1], ["Jumbo", "Bavaria bier 0.0", "Blik 500 ml", 1]]);
  assert.equal(run('lijktOp("alcoholvrij bier", null, OFF[0])'), 0);
  assert.ok(run('lijktOp("alcoholvrij bier", null, OFF[1])') > 0);
});

test("neem dit: het alternatief blijft in dezelfde winkel en is af te vinken", () => {
  begin(KAAS);
  nietAanwezig("kaas");
  kies("neem", "jumbo");
  const p = run("R0 = plan(), wegToepassen(R0), { waar: R0.best.waar[0], n: R0.best.pick[0].n }");
  assert.equal(p.waar, "jumbo");
  assert.match(scherm(), /Alternatief, want je product was er niet/);
  assert.doesNotMatch(scherm(), /disabled><span>/);
  assert.equal(run("S.list[0].t"), "kaas");
});

test("haal daar: het product verhuist naar de andere winkel", () => {
  begin(KAAS.filter(a => a[0] !== "Jumbo" || a[1].includes("pinda")));
  nietAanwezig("kaas");
  assert.match(scherm(), /Geen vergelijkbaar product gevonden bij Jumbo/);
  kies("elders", "jumbo");
  assert.match(scherm(), /data-c="dirk"/);
  assert.doesNotMatch(scherm(), /data-c="jumbo"/);
});

test("overslaan geldt voor vandaag en is terug te zetten", () => {
  begin(KAAS);
  nietAanwezig("kaas");
  kies("over", "jumbo");
  assert.match(scherm(), /Vandaag overgeslagen/);
  kies(null);
  assert.doesNotMatch(scherm(), /Vandaag overgeslagen/);
  run('S.weg = { kaas: { d: "2000-01-01", c: "jumbo", k: "over", mis: [], bij: [] } }; renderPlan()');
  assert.doesNotMatch(scherm(), /Vandaag overgeslagen/);
  assert.equal(run("Object.keys(S.weg).length"), 0);
});

test("de winkel telt pas als klaar als het ontbrekende product is opgelost", () => {
  begin(KAAS, '[{ t: "kaas", q: 1, w: false }, { t: "pindakaas", q: 1, w: false }]');
  nietAanwezig("kaas");
  // Nog geen keuze: het vakje staat er, uit en niet aan te vinken.
  assert.match(scherm(), /data-k="kaas"\s+disabled/);
  const gemeld = [];
  vakjes = [{ checked: true, closest: () => ({ dataset: { c: "jumbo" } }), dispatchEvent: e => gemeld.push(e.type) }];
  kies("over", "jumbo");
  assert.deepEqual(gemeld, ["change"]);
});

test("merk: huismerk hoort bij de eigen winkel, onbekend blijft onbekend", () => {
  const m = (w, n) => run(`merk({ ch: norm(${JSON.stringify(w)}), n: ${JSON.stringify(n)} })`);
  assert.equal(m("Albert Heijn", "Alle AH Goudse kaas"), "huis");
  assert.equal(m("Plus", "Feestelijk PLUS Feeststol"), "huis");
  assert.equal(m("Poiesz", "g'woon roomijs"), "huis");
  assert.equal(m("Dirk", "Dreft Platinum Plus"), "a");
  assert.equal(m("Dirk", "Lay's Sensations"), "a");
  assert.equal(m("Aldi", "Geraspte kaas"), null);
});

const MERKKAAS = [
  ["Jumbo", "Jumbo belegen kaas", "Stuk 500 gram", 4],
  ["Jumbo", "Milner kaas", "Stuk 500 gram", 5],
];
const open = () => run('S.weg = { kaas: { d: TODAY, c: "jumbo", k: "open", mis: [], bij: ["jumbo"] } }; renderPlan()');

test("voorkeur voor huismerk of A-merk bepaalt welk alternatief je ziet", () => {
  begin(MERKKAAS);
  open();
  knop({ merk: "huis" });
  let h = scherm().split('class="wegvak"')[1];
  assert.match(h, /Jumbo belegen kaas[^<]* <em>huismerk/);
  assert.doesNotMatch(h, /Milner/);
  knop({ merk: "a" });
  h = scherm().split('class="wegvak"')[1];
  assert.match(h, /Milner kaas[^<]* <em>A-merk/);
  assert.doesNotMatch(h, /Jumbo belegen/);
  assert.match(h, /data-merk="a" aria-pressed="true"/);
});

test("is het gewenste merk er niet, dan zegt de app dat en toont de rest", () => {
  begin([MERKKAAS[1], ["Plus", "PLUS kaas", "Stuk 500 gram", 3]]);
  open();
  knop({ merk: "huis" });
  const h = scherm();
  assert.match(h, /Geen huismerk gevonden bij Jumbo\. Dit is er wel/);
  assert.match(h, /Milner kaas/);
  assert.match(h, /In de actie bij Plus/);
});

test("AH en Jumbo: ook een gewoon product uit het schap, te kiezen en opnieuw te melden", () => {
  begin([["Dirk", "Dirk iets", "", 1]], '[{ t: "melk", q: 1, w: false }]');
  ctx.PROD = { woorden: { jumbo: { melk: [1, "Jumbo Halfvolle Melk 1 L", "1 L", 1.29], "volle melk": [2, "Jumbo Volle Melk 1 L", "1 L", 1.39] } } };
  nietAanwezig("melk");
  assert.match(scherm(), /Halfvolle Melk 1 L[^<]* <em>huismerk<\/em><br>gewone prijs, ongeveer €\s1,29/);
  kies("neem", "jumbo");
  assert.match(scherm(), /Neem: <b>Jumbo Halfvolle Melk 1 L/);
  nietAanwezig("melk");
  const h = scherm();
  ctx.PROD = null;
  assert.doesNotMatch(h, /Halfvolle/);
  assert.match(h, /Jumbo Volle Melk/);
});

test("de keuzes blijven op het toestel", () => {
  assert.doesNotMatch(lees("js/account.js"), /S\.(weg|merk)|"(weg|merk)"/);
});

// --- Alternatieven onder een product in het plan ---
const altRegels = () => [...scherm().matchAll(/<details class="alt">([\s\S]*?)<\/details>/g)].map(m => m[1]).join("");
const metSoorten = f => {
  ctx.VARDATA = JSON.parse(lees("data/varianten.json"));
  run("variantenZetten(VARDATA)");
  try {
    f();
  } finally {
    run("variantenZetten(null)");
  }
};
const TIJGER = [
  ["Jumbo", "Bakkersbrood tijger of Ribbelbrood", "wit, bruin of fijn volkoren heel", 2],
  ["Jumbo", "Bakkersbrood tijger half", "wit of bruin", 1.5],
  ["Jumbo", "Witte en bruine puntjes", "Per zak", 1],
  ["Jumbo", "Bollen", "wit, bruin of volkoren, zak 8 stuks", 1],
];

test("tijger bruin: ander tijgerbrood als alternatief, geen bruine bolletjes", () => {
  const kijk = t => {
    begin(TIJGER, `[{ t: "${t}", q: 1, w: false }]`);
    assert.match(scherm(), /Bakkersbrood tijger/, t);
    assert.match(altRegels(), /Bakkersbrood tijger/, t);
    assert.doesNotMatch(altRegels(), /puntjes|Bollen/, t);
  };
  kijk("tijger bruin"); // ook zonder de woordenlijst met soorten
  metSoorten(() => ["tijger bruin", "tijgerbrood bruin", "tijgerbrood", "bruin tijgerbrood"].forEach(kijk));
});

test("alleen bruine bolletjes in de actie: niets voorstellen bij tijger bruin", () => {
  begin(TIJGER.slice(2), '[{ t: "tijger bruin", q: 1, w: false }]');
  assert.doesNotMatch(scherm(), /puntjes|Bollen/);
});

const BRIE = [
  ["Jumbo", "President brie", "Stuk 200 gram", 2],
  ["Dirk", "Dirk brie", "Stuk 200 gram", 2],
];

test("een alternatief in het plan is nooit bij een winkel die niet op je route staat", () => {
  begin(BRIE, '[{ t: "brie", q: 1, w: false }]');
  assert.doesNotMatch(altRegels(), /Dirk brie/);
  // Kom je er toch al voor iets anders, dan wel.
  begin([...BRIE, ["Dirk", "Bananen", "Per kilo", 1]], '[{ t: "brie", q: 1, w: false }, { t: "bananen", q: 1, w: false }]');
  run('S.vast = ["jumbo", "dirk"]; renderPlan()');
  assert.match(altRegels(), /brie/);
});

test("niet aanwezig met alleen vaste winkels: geen extra winkel voor één product", () => {
  begin(BRIE, '[{ t: "brie", q: 1, w: false }]');
  const zet = ook => run(`S.vast = ["jumbo", "dirk"]; S.ook = "${ook}"; S.weg = { brie: { d: TODAY, c: "jumbo", k: "open", mis: [actieKey(OFF[0])], bij: ["jumbo"] } }; renderPlan()`);
  zet("");
  assert.match(scherm(), /Geen vergelijkbaar product gevonden bij Jumbo/);
  assert.doesNotMatch(scherm(), /class="elders"/);
  zet("1");
  assert.match(scherm(), /class="elders"/);
});

test("alternatief voor brie is brie, ook als alleen de omschrijving het noemt", () => {
  begin([["Jumbo", "Jumbo belegen kaas", "Stuk 500 gram", 4], ["Jumbo", "Buitenlandse kaasjes", "President brie of Port Salut", 2]]);
  assert.equal(run('lijktOp("brie", null, OFF[0])'), 0);
  assert.ok(run('lijktOp("brie", null, OFF[1])') > 0);
});

test("kaasplakken zijn een alternatief voor kaas, koffiecapsules niet voor koffie", () => {
  begin([["Jumbo", "Jumbo kaas", "Stuk", 2], ["Jumbo", "Maaslander kaasplakken", "Pak", 2]]);
  assert.match(altRegels(), /kaasplakken|Jumbo kaas/);
  begin([["Jumbo", "Melitta koffie", "Pak", 2], ["Jumbo", "L'OR koffiecapsules", "Doos", 2]], '[{ t: "koffie", q: 1, w: false }]');
  assert.doesNotMatch(altRegels(), /capsules/);
});
