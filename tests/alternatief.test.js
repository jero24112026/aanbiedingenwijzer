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
    querySelectorAll: () => vakjes,
  },
  Event: class { constructor(type) { this.type = type; } },
  setTimeout() {},
  clearTimeout() {},
  // Uit scripts die hier niet nodig zijn:
  spaarZet() {},
  tipsNaPlan() {},
  prijsInfo: () => "",
  winkelmodus() {},
  vakantiePlan: () => false,
  kaartKnop: () => "",
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "plan", "scherm", "alternatief"])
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
    S.town = "Utrecht"; S.km = 25; S.mode = "fiets"; S.vast = ["jumbo"]; S.max = "0"; S.stop = "1";
    S.done = {}; S.weg = {}; S.list = ${lijst};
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
  assert.match(scherm(), /Geen vergelijkbare actie gevonden bij Jumbo/);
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

test("de keuzes blijven op het toestel", () => {
  assert.doesNotMatch(lees("js/account.js"), /S\.weg|"weg"/);
});
