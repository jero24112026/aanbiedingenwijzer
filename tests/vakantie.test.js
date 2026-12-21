// Tests voor de vakantiestand: de woordenlijst en het vertalen van het lijstje.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const root = path.join(__dirname, "..");
const lees = f => fs.readFileSync(path.join(root, f), "utf8");
const els = {};
const el = id =>
  (els[id] = els[id] || { innerHTML: "", querySelector: () => ({}) });
const klassen = new Set();
const ctx = {
  console,
  PLAATSEN: lees("data/plaatsen.js").match(/`([\s\S]*)`/)[1],
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: { getElementById: el, body: { classList: { toggle: (k, aan) => (aan ? klassen.add(k) : klassen.delete(k)) } } },
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "plan", "scherm", "vakantie", "winkelslijst"])
  vm.runInContext(lees(`js/${f}.js`).replace(/^document\.addEventListener[\s\S]*$/m, ""), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);
const D = JSON.parse(lees("data/vakantie.json"));
ctx.D = D;
run("VAK = D");
const LANDEN = ["de", "fr", "es", "it", "be"];
const zoek = t => {
  ctx.T = t;
  const p = run("vakZoek(T, VAK.producten)");
  return p && p.s[0];
};

test("de woordenlijst klopt: velden, afdelingen en dubbele namen", () => {
  assert.deepEqual(Object.keys(D.landen).sort(), [...LANDEN].sort());
  const gezien = new Map();
  for (const p of D.producten) {
    assert.ok(run("AIS")[p.g], `${p.s[0]}: onbekende afdeling ${p.g}`);
    assert.ok(Object.keys(p.n).every(k => [...LANDEN, "bf"].includes(k)), p.s[0]);
    assert.ok(Object.keys(p.t || {}).every(k => [...LANDEN, "*"].includes(k)), p.s[0]);
    assert.equal(!!p.d, !!p.v, p.s[0]);
    for (const s of p.s) {
      const k = run("norm")(s);
      assert.ok(!gezien.has(k), `"${s}" staat bij ${gezien.get(k)} en ${p.s[0]}`);
      gezien.set(k, p.s[0]);
    }
  }
});

test("elk product heeft per land een naam, of onderdelen om het zelf te maken", () => {
  for (const p of D.producten)
    for (const land of LANDEN) {
      ctx.P = p;
      ctx.L = land;
      assert.ok(run("vakNaam(P, L)") || p.d, `${p.s[0]} heeft niets voor ${land}`);
    }
});

test("elke naam vindt zijn eigen product, en elk onderdeel heeft een vertaling", () => {
  for (const p of D.producten) {
    for (const s of p.s) assert.equal(zoek(s), p.s[0], s);
    for (const [nl] of p.d || []) {
      const q = D.producten.find(x => x.s[0] === zoek(nl));
      assert.ok(q && !q.v, `${p.s[0]}: onderdeel ${nl} heeft geen eenvoudige vertaling`);
      for (const land of LANDEN) assert.ok(q.n[land] || land === "be", `${nl} mist ${land}`);
    }
  }
});

test("zoeken in gewone lijstregels", () => {
  assert.equal(zoek("AH Rundergehakt 500 g"), "Rundergehakt");
  assert.equal(zoek("Lay's paprika chips"), "Chips");
  assert.equal(zoek("kipfilet met citroen"), "Kip");
  assert.equal(zoek("Hollandse roerbakgroente"), "Roerbakgroente");
  assert.equal(zoek("crème fraîche"), "Creme fraiche");
  assert.equal(zoek("fietsband"), null);
});

test("het scherm toont vertaling, zelf snijden en onbekende producten, en gaat terug naar Nederland", () => {
  run(`S.land = "fr"; S.done = {}; S.list = [{ t: "kwark", q: 2 }, { t: "macaronigroente", q: 1 }, { t: "<b>fietsband", q: 1 }]; COPY.length = 0;`);
  assert.equal(run('vakantiePlan($("plan"))'), true);
  const h = els.plan.innerHTML;
  assert.match(h, /Fromage blanc × 2/);
  assert.match(h, /lijkt erop/);
  assert.match(h, /<details class="vakzelf" open>[\s\S]*Poireaux/);
  assert.match(h, /&lt;b&gt;fietsband[\s\S]*Nog geen vertaling/);
  assert.doesNotMatch(h, /undefined|null/);
  assert.match(run("COPY[0]"), /Poireaux \(prei\), 100 g/);
  assert.ok(klassen.has("vak"));
  run('S.land = "be"');
  run('vakantiePlan($("plan"))');
  assert.match(els.plan.innerHTML, /Platte kaas · Frans: Fromage blanc/);
  run('S.land = ""');
  assert.equal(run('vakantiePlan($("plan"))'), false);
  assert.ok(!klassen.has("vak"));
});

test("een onbekend land valt terug op Nederland", () => {
  run('S.land = "xx"');
  assert.equal(run('vakantiePlan($("plan"))'), false);
  assert.equal(run("S.land"), "");
});

test("de landkeuze in index.html heeft dezelfde landen als de woordenlijst", () => {
  const sel = lees("index.html").match(/<select id="land">([\s\S]*?)<\/select>/)[1];
  const v = [...sel.matchAll(/value="([^"]*)"/g)].map(m => m[1]).filter(Boolean);
  assert.deepEqual(v.sort(), Object.keys(D.landen).sort());
});
