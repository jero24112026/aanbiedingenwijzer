// Prijzen: wat kost een actie, wat bespaar je, en wat betaal je bij de kassa (js/prijs.js).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ctx = vm.createContext({ console });
for (const f of ["basis", "prijs"]) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "js", f + ".js"), "utf8"), ctx, { filename: f });
const maak = x => ({ n: "Test", f: "", v: "", r: null, p: null, o: null, c: "boodschappen", ...x });
ctx.maak = maak;
const est = x => vm.runInContext(`est(maak(${JSON.stringify(x)}))`, ctx);
const met = (x, wat) => vm.runInContext(`(o => { o.e = est(o); return ${wat}; })(maak(${JSON.stringify(x)}))`, ctx);

test("prijs per stuk uit de actietekst", () => {
  const rij = [
    // actie, normale prijs, verwachte prijs, aantal
    ["1+1 gratis", 3, 1.5, 2],
    ["2+1 gratis", 3, 2, 3],
    ["1+2 gratis", 3, 1, 3],
    ["2e gratis", 3, 1.5, 2],
    ["2e halve prijs", 4, 3, 2],
    ["2e 40% korting", 5, 4, 2],
    ["2e voor 1,00", 5, 3, 2],
    ["25% korting", 4, 3, 1],
    ["20% korting per 2 stuks", 5, 4, 2],
    ["Met Lidl Plus: 25% korting", 4, 3, 1],
    ["€0,20 korting", 2.09, 1.89, 1],
    ["1,50 euro korting", 9.99, 8.49, 1],
    ["1,00 korting", 4, 3, 1],
    ["3 voor 5,00", 2, 1.67, 3],
    ["2 voor €3", 2, 1.5, 2],
    ["Voor 3,49", 4.19, 3.49, 1],
    ["1,49 per kilo", 1.99, 1.49, 1],
    ["2 voor 1,00 (elders 2,38)", 1.19, 0.5, 2],
  ];
  for (const [d, o, p, n] of rij) {
    const e = est({ d, o });
    assert.deepEqual([d, e.p, e.o, e.n], [d, p, o, n]);
    assert.ok(Math.abs(e.sav - (o - p)) < 0.011, d);
  }
});

test("een prijs per 100 gram is geen prijs per stuk en geeft geen voordeel", () => {
  for (const d of ["100 gram voor 3,39", "1,19 per 100 gram"]) {
    const e = est({ d });
    assert.equal(e.p, null);
    assert.equal(e.sav, 0);
    assert.equal(e.per[1], "per 100 gram");
  }
  assert.match(met({ d: "1,19 per 100 gram" }, "priceHtml(o, 2)"), /1,19.*per 100 gram/);
});

test("het tweede product voor 1 euro is niet 1 euro per stuk", () => {
  assert.equal(est({ d: "2e voor 1,00" }).p, null);
  assert.equal(est({ d: "2e voor 1,00", r: [3, 9] }).va, 2);
});

test("'tot 25%' is geen 25%", () => {
  const e = est({ d: "Tot 25% korting" });
  assert.equal(e.pct, null);
  assert.equal(e.sav, 0);
});

test("verschillende normale prijzen: vanaf, en het voordeel is dat van het goedkoopste product", () => {
  const e = est({ d: "1+1 gratis", r: [0.99, 8.29] });
  assert.equal(e.p, null);
  assert.equal(e.va, 0.5);
  assert.equal(e.sav, 0.5);
  assert.ok(e.approx);
  const vast = est({ d: "3 voor 5,00", p: 1.667, r: [1.99, 2.99] });
  assert.equal(vast.sav, 0.32);
  assert.equal(vast.o, null);
  // Het goedkoopste product kost normaal net zo veel: dan beloven we niets.
  assert.equal(est({ d: "Actieprijs", p: 3.49, r: [3.49, 3.99] }).sav, 0);
});

test("een normale prijs die niet hoger is dan de actieprijs wordt niet getoond", () => {
  const e = est({ d: "Actieprijs", p: 2, o: 2 });
  assert.equal(e.o, null);
  assert.equal(e.sav, 0);
});

test("kassa: 1+1 met één stuk op je lijstje betaal je als setje", () => {
  const o = { d: "1+1 gratis", o: 3 };
  assert.deepEqual({ ...met(o, "kost(o, 1)") }, { pak: 2, som: 3, normaal: 6, geschat: false });
  assert.equal(met(o, "kort(o, 1)"), 1.5);
  assert.match(met(o, "priceHtml(o, 1)"), /pak er 2/);
  assert.doesNotMatch(met(o, "priceHtml(o, 2)"), /pak er/);
});

test("kassa: wat boven een vol setje uitkomt, kost de normale prijs", () => {
  assert.equal(met({ d: "3 voor 5,00", p: 1.667, o: 2 }, "kost(o, 3).som"), 5); // en niet 5,01
  assert.equal(met({ d: "3 voor 5,00", p: 1.667, o: 2 }, "kost(o, 4).som"), 7);
  assert.equal(met({ d: "3 voor 5,00", p: 1.667, o: 2 }, "kort(o, 4)"), 0.99);
  assert.equal(met({ d: "1+1 gratis", o: 3 }, "kost(o, 3).som"), 6);
  assert.equal(met({ d: "1+1 gratis", p: 0.895, o: 1.79 }, "kost(o, 2).som"), 1.79);
  assert.equal(met({ d: "25% korting", o: 4 }, "kost(o, 3).som"), 9);
});

test("een prijs van alleen een voorbeeld staat er als voorbeeld", () => {
  const o = { d: "25% korting", p: 1.31, o: 1.75, v: "Mozzarella" };
  assert.ok(est(o).approx);
  assert.match(met(o, "stukHtml(o)"), /bijv\. Mozzarella/);
  assert.match(met(o, "priceHtml(o, 1)"), /bijv\. Mozzarella/);
});

test("schatting per categorie alleen als de winkel echt geen prijs geeft", () => {
  const sav = vm.runInContext(
    `(L => { L.forEach(o => (o.e = est(o))); fillBase(L); return L.slice(-2).map(o => o.e.sav); })([...Array(12)].map(() => maak({ d: "Actieprijs", p: 1, o: 2 })).concat(maak({ d: "50% korting" }), maak({ d: "50% korting", r: [0.8, 9] })))`,
    ctx,
  );
  assert.deepEqual([...sav], [1, 0.4]);
});
