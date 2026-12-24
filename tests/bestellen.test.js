// Tests voor Online bestellen (js/bestellen.js en data/producten.json).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const root = path.join(__dirname, "..");
const lees = f => fs.readFileSync(path.join(root, f), "utf8");
const el = () => ({ addEventListener() {}, showModal() {}, close() {} });
const els = {};
const ctx = {
  PLAATSEN: lees("data/plaatsen.js").match(/`([\s\S]*)`/)[1],
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: { getElementById: id => (els[id] = els[id] || el()) },
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "prijs", "plan", "bestellen"])
  vm.runInContext(lees(`js/${f}.js`), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);

run(`
  OFF = [
    { w: "Jumbo", n: "Alle Jumbo kaas", f: "200 g", d: "1+1 gratis", a: "2000-01-01", b: "2999-01-01", c: "boodschappen" },
    { w: "Jumbo", n: "Verlopen koekjes", f: "", d: "1+1 gratis", a: "2000-01-01", b: "2000-01-02", c: "boodschappen" },
  ].map((o, i) => ({ ...o, id: i, ch: norm(o.w), k: norm(o.w + " " + o.n + " " + o.f) }));
  OFF.forEach(o => (o.e = est(o)));
  build();
  PROD = {
    woorden: {
      jumbo: { melk: ["1PAK", "Jumbo melk", "1 l", 1.2], "halfvolle melk": ["1PAK", "Jumbo melk", "1 l", 1.2] },
      "albert heijn": { melk: [123, "AH melk", "1 l", 1.3] },
    },
    acties: { "jumbo|alle jumbo kaas|200 g": ["2STK", "Jumbo kaas <plak>", "200 g", 3], "jumbo|verlopen koekjes|": ["3STK", "Koekjes", "", 1] },
  };
`);
const lijst = l => run(`S.list = ${JSON.stringify(l)}; BUIT.clear();`);

test("betaal: een actie telt pas bij genoeg stuks", () => {
  const b = (q, d, extra = "{}") => run(`r2(betaal(${q}, 2, { d: ${JSON.stringify(d)}, ...${extra} }))`);
  assert.equal(b(1, "1+1 gratis"), 2);
  assert.equal(b(2, "1+1 gratis"), 2);
  assert.equal(b(3, "2+1 gratis"), 4);
  assert.equal(b(5, "2+1 gratis"), 8);
  assert.equal(b(3, "2e gratis"), 4);
  assert.equal(b(2, "2e halve prijs"), 3);
  assert.equal(b(3, "2 voor 3,00"), 5);
  assert.equal(b(2, "25% korting"), 3);
  assert.equal(b(2, "€0,50 korting"), 3);
  assert.equal(b(2, "Actieprijs", "{ p: 1.5 }"), 3);
  assert.equal(b(2, "1,50 euro korting"), 1);
  assert.equal(b(2, "0,50 korting"), 3);
  assert.equal(b(3, "2e voor 1,00"), 5);
  assert.equal(b(1, "20% korting per 2 stuks"), 2);
  assert.equal(b(2, "100 gram voor 1,00"), 4); // geen prijs per stuk
  assert.equal(b(2, "Iets onbekends"), 4);
  assert.equal(run("betaal(3, 2, undefined)"), 6);
});

test("Jumbo: link, actieprijs en regels zonder product", () => {
  lijst([{ t: "Melk", q: 2 }, { t: "kaas", q: 2 }, { t: "eenhoornvoer", q: 1 }]);
  const b = run('bestelling("jumbo")');
  assert.equal(b.som, 5.4); // 2 x 1,20 en kaas 1+1 gratis
  assert.equal(b.mist, 1);
  assert.equal(b.totaal, null);
  const u = new URL(b.link);
  assert.equal(u.origin + u.pathname, "https://www.jumbo.com/mandje/");
  assert.deepEqual(JSON.parse(u.searchParams.get("add")), [{ sku: "1PAK", quantity: 2 }, { sku: "2STK", quantity: 2 }]);
});

test("Albert Heijn: link en totaal met laagste en hoogste bezorgkosten", () => {
  lijst([{ t: "melk", q: 3 }]);
  const b = run('bestelling("albert heijn")');
  assert.equal(b.link, "https://www.ah.nl/mijnlijst/add-multiple?p=123:3");
  assert.deepEqual([...b.totaal], [5.85, 11.85]);
  assert.equal(b.teWeinig, true);
});

test("hetzelfde product wordt één regel, uitgevinkt telt niet mee", () => {
  lijst([{ t: "melk", q: 1 }, { t: "biologische halfvolle melk", q: 2 }, { t: "kaas", q: 1 }]);
  run('BUIT.add("kaas")');
  const b = run('bestelling("jumbo")');
  assert.equal(b.aantal, 1);
  assert.equal(b.som, 3.6);
  assert.deepEqual(JSON.parse(new URL(b.link).searchParams.get("add")), [{ sku: "1PAK", quantity: 3 }]);
});

test("verlopen acties doen niet mee en zonder producten is er geen link", () => {
  lijst([{ t: "koekjes", q: 1 }]);
  assert.equal(run('bestelling("jumbo").link'), "");
});

test("het venster toont het totaal en maakt namen veilig", () => {
  lijst([{ t: "kaas", q: 1 }, { t: "<b>x</b>", q: 1 }]);
  run('BW = "jumbo"; renderBestel()');
  const h = els.bestelInhoud.innerHTML;
  assert.match(h, /Geschat totaal/);
  assert.match(h, /Jumbo kaas &lt;plak&gt;/);
  assert.ok(!h.includes("<b>x</b>"));
  assert.match(h, /Geen product gevonden/);
});

test("data/producten.json: beide winkels, juiste vorm en gewone boodschappen", () => {
  const d = JSON.parse(lees("data/producten.json"));
  const id = { "albert heijn": /^\d+$/, jumbo: /^\d+[A-Z]+$/ };
  for (const w of ["albert heijn", "jumbo"]) {
    for (const t of ["melk", "brood", "kaas", "eieren", "wasmiddel"]) assert.ok(d.woorden[w][t], `${w}: ${t}`);
    for (const p of Object.values(d.woorden[w])) assert.ok(id[w].test(p[0]) && p[1] && p[3] > 0, JSON.stringify(p));
  }
  for (const [k, p] of Object.entries(d.acties)) assert.ok(id[k.split("|")[0]].test(p[0]) && p[3] > 0, k);
});
