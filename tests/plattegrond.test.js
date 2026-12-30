// Tests voor de geschatte plattegrond met looproute en voor het kiezen van een filiaal.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function app(opslag = {}) {
  const el = {};
  const $ = id => (el[id] = el[id] || { id, addEventListener() {}, close() {}, showModal() {} });
  const ctx = {
    PLAATSEN: "Utrecht,52.09,5.12,4\nZwolle,52.51,6.09,3",
    localStorage: { getItem: k => opslag[k] ?? null, setItem: (k, v) => (opslag[k] = v), removeItem: k => delete opslag[k] },
    navigator: {},
    document: { getElementById: $, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] },
    toast() {}, renderPlan() {}, all() {}, WM: null,
  };
  vm.createContext(ctx);
  for (const f of ["basis", "winkels", "status", "plan"]) vm.runInContext(lees(`js/${f}.js`), ctx);
  vm.runInContext(
    `FIL = { winkels: { "albert heijn": [[52.09, 5.121, "Voorstraat 1"], [52.11, 5.12], [52.51, 6.09]], jumbo: [[52.092, 5.12]] } };
     build();
     S.list = ["Hagelslag", "Appels", "Koffie", "Cola", "Vissticks"].map(t => ({ t, q: 1 }));
     const rijen = c => gangSorteer(S.list.map(it => ({ x: { it }, a: aisle({ it }) })), c, route());`,
    ctx,
  );
  for (const f of ["bijwinkel", "gangpad", "plattegrond"]) vm.runInContext(lees(`js/${f}.js`), ctx, { filename: f });
  return { opslag, run: c => vm.runInContext(c, ctx) };
}
const AH = '"albert heijn"';

test("één stop per afdeling, in de volgorde van de lijst", () => {
  const a = app();
  assert.equal(a.run(`pgStops(rijen(${AH})).map(s => s.kop + "=" + s.keys.length).join("; ")`), "Groente & fruit=1; Ontbijt, koffie & thee=2; Frisdrank, bier & wijn=1; Diepvries=1");
});

test("de route loopt alleen over de looppaden, van ingang tot kassa langs elke stop", () => {
  const a = app();
  // Eerst een gewoon lijstje, dan een met alle afdelingen, dan met een eigen looproute.
  for (const voor of ["", "S.route = ['diepvries', 'dranken'];"]) {
    a.run(`${voor} st = pgPlaats(pgStops(rijen(${AH})), route()); alle = pgPlaats(route().map(p => ({ kop: p, plek: p, keys: [p] })), route())`);
    for (const l of ["st", "alle"]) {
      const pad = JSON.parse(a.run(`JSON.stringify(pgRoute(${l}))`)),
        stops = JSON.parse(a.run(`JSON.stringify(${l})`));
      assert.deepEqual([pad[0].y, pad.at(-1).y], [392, 392]);
      for (let i = 1; i < pad.length; i++) {
        const [p, q] = [pad[i - 1], pad[i]];
        assert.ok(p.x === q.x || p.y === q.y, "geen schuine stukken");
        if (p.x === q.x) assert.ok([20, 260].includes(p.x) || i === pad.length - 1, `door een schap op x=${p.x}`);
        else assert.ok(a.run("PGY").includes(p.y), `door een schap op y=${p.y}`);
      }
      let i = 0;
      for (const p of pad) if (stops[i] && p.x === stops[i].x && p.y === stops[i].y) i++;
      assert.equal(i, stops.length, "elke stop komt in volgorde langs");
    }
  }
});

test("gekozen gangpaden staan op de tekening, op de plek die ze in de lijst hebben", () => {
  const a = app();
  a.run(`gangOpen("hagelslag", "ontbijt", ${AH}); gangZet("10"); gangOpen("cola", "dranken", ${AH}); gangZet("9")`);
  assert.equal(a.run(`pgStops(rijen(${AH})).map(s => s.kop + "@" + s.plek).join("; ")`), "Groente & fruit@agf; Gangpad 9@ontbijt; Ontbijt, koffie & thee@ontbijt; Gangpad 10@dranken; Diepvries@diepvries");
  a.run(`gangOpen("cola", "dranken", ${AH}); gangZet("<b>x</b>")`);
  const h = a.run(`plattegrondHtml(rijen(${AH}), ${AH}, route())`);
  assert.ok(!h.includes("<b>x"));
});

test("de tekening zegt dat het een schatting is, vinkt mee en is er alleen voor supermarkten", () => {
  const a = app();
  a.run("S.done = { appels: true, koffie: true }");
  const h = a.run(`plattegrondHtml(rijen(${AH}), ${AH}, route())`);
  assert.match(h, /Dit is een schatting/);
  assert.match(h, /aria-label="Geschatte route: ingang, Groente &amp; fruit, /);
  assert.match(h, /class="stop af" data-pgs="0"/);
  assert.match(h, /class="stop nu" data-pgs="1"/); // koffie is af, hagelslag nog niet
  assert.equal(a.run('plattegrondHtml(rijen("kruidvat"), "kruidvat", route())'), "");
});

test("filiaal kiezen: geldt voor die plaats, blijft bewaard en gaat niet mee met een account", () => {
  const a = app();
  const waar = x => x.run(`near(false)[${AH}].b.la`);
  assert.equal(waar(a), 52.09);
  assert.match(a.run(`filiaalHtml(${AH})`), /selected>Voorstraat 1 \([\s\S]*Utrecht-noord \(/);
  assert.equal(a.run('filiaalHtml("jumbo")'), "", "bij één filiaal valt er niets te kiezen");
  a.run(`filiaalZet(${AH}, "52.11,5.12")`);
  assert.equal(waar(a), 52.11);
  assert.ok(!a.run("JSON.stringify(S)").includes("52.11"));
  const b = app(a.opslag);
  assert.equal(waar(b), 52.11);
  b.run('S.town = "Zwolle"');
  assert.equal(waar(b), 52.51);
  b.run('S.town = "Utrecht"; S.km = 1');
  assert.equal(waar(b), 52.09, "te ver weg: het dichtstbijzijnde");
  assert.ok(Object.keys(a.opslag).every(k => k.startsWith("aanbiedingenwijzer.")));
});

test("je eigen keuze gaat voor het filiaal waar de app denkt dat je bent", () => {
  const a = app();
  a.run(`HIER = { c: [${AH}], f: filialenHier(52.09, 5.121, 10), t: Date.now() }; filiaalZet(${AH}, "52.11,5.12")`);
  assert.equal(a.run(`gangFiliaal(${AH}).b.la`), 52.11);
});
