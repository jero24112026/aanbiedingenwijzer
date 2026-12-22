// Tests voor de weekplanner: feestdagen, wensen, tijd, budget en afwisseling. Zonder pagina, met proefgerechten.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

const G = [];
for (const h of ["vlees", "kip", "vis", "vega"])
  for (const b of ["aardappel", "pasta", "rijst"]) {
    G.push({ id: `${h}-${b}`, min: 20, totaal: 30, prijs: 3, tags: [h, b] });
    G.push({ id: `${h}-${b}-lang`, min: 25, totaal: 150, prijs: 6, tags: [h, b], zondag: true });
  }
G.push({ id: "bbq", min: 20, totaal: 30, prijs: 2, bbq: true, tags: ["vlees", "bbq"] });
G.push({ id: "tomatensoep", min: 20, totaal: 30, prijs: 1, tags: ["soep", "vega"] });
G.push({ id: "uiensoep", min: 20, totaal: 40, prijs: 1, tags: ["soep", "vega"] });
const zoek = v =>
  G.filter(
    g =>
      (!v.wens || g.tags.some(t => v.wens.includes(t))) &&
      (!v.maxMin || g.min <= v.maxMin) &&
      (!v.maxPrijs || g.prijs <= v.maxPrijs) &&
      (!v.soort || g.tags.includes(v.soort)) &&
      (!g.bbq || v.wens) && // zoals gerechtenZoeken buiten het seizoen
      (!v.dag || g.zondag) &&
      !v.niet.includes(g.id),
  ).slice(0, v.aantal);

function laad(opslag = {}) {
  const c = {
    console, URL, setTimeout, clearTimeout,
    localStorage: { getItem: k => opslag[k] ?? null, setItem: (k, v) => (opslag[k] = v), removeItem() {} },
    document: { getElementById: () => null, querySelector: () => null },
    zoek, gerecht: id => G.find(g => g.id === id),
  };
  vm.createContext(c);
  for (const f of ["data/plaatsen.js", "js/basis.js", "js/winkels.js", "js/status.js", "js/weekplan.js"])
    vm.runInContext(lees(f), c, { filename: f });
  return { run: s => vm.runInContext(s, c), json: s => JSON.parse(vm.runInContext(`JSON.stringify(${s})`, c)), opslag };
}
// Een week van maandag 11 tot en met zondag 17 januari 2027, zonder feestdagen.
const plan = (a, opties = {}, zaad = "z") => {
  a.run(`var W = Object.assign({ wens: "", personen: 2, budget: 0, dagen: wpDagen("2027-01-11") }, ${JSON.stringify(opties)})`);
  a.run(`var gemist = wpVullen(W, [0, 1, 2, 3, 4, 5, 6], zoek, gerecht, "${zaad}")`);
  return { dagen: a.json("W.dagen"), gemist: a.json("gemist") };
};
const van = d => G.find(g => g.id === d.id);

test("Nederlandse feestdagen, ook die elk jaar verschuiven", () => {
  const a = laad();
  const f = d => a.run(`wpFeestdag("${d}")`);
  assert.equal(f("2026-12-25"), "Eerste kerstdag");
  assert.equal(f("2027-03-28"), "Eerste paasdag");
  assert.equal(f("2027-03-29"), "Tweede paasdag");
  assert.equal(f("2027-05-06"), "Hemelvaartsdag");
  assert.equal(f("2027-05-16"), "Eerste pinksterdag");
  assert.equal(f("2025-04-26"), "Koningsdag"); // 27 april was een zondag
  assert.equal(f("2025-04-27"), "");
  assert.equal(a.run('wpSoortDag("2026-12-27")'), "zondag");
  assert.equal(a.run('wpSoortDag("2026-12-28")'), "");
});

test("wensen splitsen op komma's, met aantallen", () => {
  const a = laad();
  const w = t => a.json(`wpWensen(${JSON.stringify(t)})`);
  assert.deepEqual(w("2x vis, pasta en iets met aardappelen"), ["vis", "vis", "pasta", "iets met aardappelen"]);
  assert.deepEqual(w("zalm en spinazie"), ["zalm en spinazie"]);
  assert.deepEqual(w(" , "), []);
});

test("elke dag een ander gerecht, en niet twee dagen achter elkaar hetzelfde soort", () => {
  const { dagen } = plan(laad());
  assert.equal(new Set(dagen.map(d => d.id)).size, 7);
  for (let i = 1; i < 7; i++) assert.deepEqual(van(dagen[i]).tags.filter(t => van(dagen[i - 1]).tags.includes(t)), []);
});

test("weinig tijd geeft geen gerechten die lang garen", () => {
  const { dagen } = plan(laad());
  for (const d of dagen.filter(d => d.tijd === "weinig")) assert.ok(van(d).totaal <= 45, d.id);
});

test("alle wensen komen in de week, en wat niet past wordt gemeld", () => {
  const { dagen, gemist } = plan(laad(), { wens: "2x vis, bbq, olifant" });
  assert.equal(dagen.filter(d => d.wens === "vis" && van(d).tags.includes("vis")).length, 2);
  assert.ok(dagen.some(d => d.id === "bbq"));
  assert.deepEqual(gemist, ["olifant"]);
});

test("budget: gewone dagen binnen het bedrag, en een melding als niets past", () => {
  let r = plan(laad(), { budget: 6 });
  for (const d of r.dagen.slice(0, 5)) assert.ok(van(d).prijs * 2 <= 6 * 1.15 && !d.duur);
  r = plan(laad(), { budget: 1 });
  assert.ok(r.dagen.every(d => d.id && d.duur));
});

test("zondag: uitgebreid met soep vooraf, snel, of niet koken", () => {
  const a = laad();
  assert.ok(plan(a).dagen[6].soep);
  const met = tijd => {
    a.run(`var D = wpDagen("2027-01-11"); D[6].tijd = "${tijd}"`);
    return plan(a, { dagen: a.json("D") }).dagen[6];
  };
  assert.ok(met("weinig").id && !met("weinig").soep);
  assert.equal(met("niet").id, undefined);
});

test("een ander gerecht verandert alleen die dag en houdt de wens", () => {
  const a = laad();
  const voor = plan(a, { wens: "vis" }).dagen;
  const i = voor.findIndex(d => d.wens === "vis");
  a.run(`wpVullen(W, [${i}], zoek, gerecht, "anders")`);
  const na = a.json("W.dagen");
  assert.notEqual(na[i].id, voor[i].id);
  assert.ok(van(na[i]).tags.includes("vis"));
  na.forEach((d, j) => j !== i && assert.deepEqual(d, voor[j]));
});

test("dagen verschuiven behoudt wat al gepland was, en een voorbije week begint opnieuw", () => {
  const a = laad();
  a.run('var D = wpDagen("2027-01-11"); D[3].id = "vis-pasta"');
  assert.equal(a.json('wpDagen("2027-01-13", D)')[1].id, "vis-pasta");
  const oud = laad({ "aanbiedingenwijzer.weekplan": JSON.stringify({ wens: "vis", dagen: [{ d: "2020-01-01", id: "x" }] }) });
  assert.equal(oud.run("WP.dagen[0].d === TODAY && WP.dagen.length === 7 && WP.wens === 'vis'"), true);
});

test("de keuzes van een dag staan ingeklapt, met de gekozen antwoorden", async () => {
  const js = lees("js/weekplan.js");
  assert.match(js, /<details data-wpo=/);
  assert.match(js, /Keuzes: \$\{esc\(wpGekozen\(d\)/);
});
