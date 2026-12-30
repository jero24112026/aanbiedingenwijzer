// Tests voor de rekenlogica. Draaien zonder npm:  node --test tests/*.test.js*.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const root = path.join(__dirname, "..");
const ctx = {
  console,
  PLAATSEN: fs.readFileSync(path.join(root, "data/plaatsen.js"), "utf8").match(/`([\s\S]*)`/)[1],
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: { getElementById: () => ({}), addEventListener() {} },
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "prijs", "plan", "planscherm"])
  vm.runInContext(fs.readFileSync(path.join(root, `js/${f}.js`), "utf8"), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);

test("norm haalt accenten en tekens weg", () => {
  assert.equal(run('norm("Crème Fraîche, 200ml!")'), "creme fraiche 200ml");
});

test("cls deelt producten in een categorie in", () => {
  assert.equal(run('cls("Ariel wasmiddel")'), "huishouden");
  assert.equal(run('cls("Pampers luiers")'), "baby");
  assert.equal(run('cls("Heineken pils")'), "dranken");
  assert.equal(run('cls("Jonge kaas")'), "boodschappen");
});

test("est: actieprijs en normale prijs", () => {
  const e = run('est({ d: "Actieprijs", p: 2, o: 3 })');
  assert.equal(e.sav, 1);
  assert.equal(e.approx, false);
  assert.ok(Math.abs(e.pct - 1 / 3) < 1e-9);
});

test("est: 1+1 gratis is de helft", () => {
  const e = run('est({ d: "1+1 gratis", p: null, o: null })');
  assert.equal(e.pct, 0.5);
  assert.equal(e.approx, true);
});

test("est: 2 voor 5,00 geeft de prijs per stuk", () => {
  assert.equal(run('est({ d: "2 voor 5,00", p: null, o: null })').p, 2.5);
});

test("est: euro korting en procent korting", () => {
  assert.equal(run('est({ d: "€1 korting", p: null, o: 3 })').sav, 1);
  assert.equal(run('est({ d: "25% korting", p: null, o: 4 })').pct, 0.25);
});

test("matches vindt het woord, maar geen koffiemelk of een merk dat ermee begint", () => {
  const r = run(`matches("melk", [
    "Jumbo halfvolle melk", "AH koffiemelk", "Melkan yoghurt", "Jumbo kaas",
  ].map(n => ({ w: "Jumbo", n, f: "", c: "boodschappen", k: norm(n) }))).map(o => o.k)`);
  assert.deepEqual([...r], ["jumbo halfvolle melk"]);
});

test("dichtstePlaats vindt de woonplaats bij een filiaal", () => {
  assert.equal(run("dichtstePlaats(52.09, 5.12).n"), "Utrecht");
});

test("Nettorama staat alleen op echte filialen", () => {
  run('OFF = []; FIL = null; build()');
  assert.equal(run('CHM.nettorama.n + "," + CHM.nettorama.k'), "Nettorama,super");
  assert.equal(run('BR.filter(b => b.c === "nettorama").length'), 0);
  run('FIL = { winkels: { nettorama: [[52.0907, 5.1214]] } }; build()');
  assert.equal(run('BR.filter(b => b.c === "nettorama" && b.echt).length'), 1);
  run("FIL = null");
});

test("Die Grenze staat alleen op echte filialen", () => {
  run('OFF = []; FIL = null; build()');
  assert.equal(run('BR.some(b => b.c === "die grenze")'), false);
  run('FIL = { winkels: { "die grenze": [[52.695, 6.19]] } }; build()');
  assert.equal(run('BR.filter(b => b.c === "die grenze").length'), 1);
  run("FIL = null");
});

test("plan kiest een winkel met de actie", () => {
  run(`
    OFF = [
      { w: "Jumbo", n: "Jumbo halfvolle melk", f: "1 l", d: "Actieprijs", p: 0.8, o: 1.2, a: "2000-01-01", b: "2999-01-01", c: "boodschappen" },
    ].map((o, i) => ({ ...o, id: i, ch: norm(o.w), k: norm(o.w + " " + o.n + " " + o.f) }));
    OFF.forEach(o => (o.e = est(o)));
    build();
    S.town = "Utrecht"; S.km = 25; S.vast = ["albert heijn"]; S.max = "1"; S.stop = "0";
    S.list = [{ t: "melk", q: 2, w: false }];
  `);
  const p = run("plan()");
  assert.ok(p.best.mem.includes("jumbo"));
  assert.equal(p.best.pick[0].n, "Jumbo halfvolle melk");
});

test("vaste winkels: oude opslag met één winkel wordt een lijst, onbekende winkels vallen weg", () => {
  run("OFF = []; build();");
  assert.deepEqual([...run('vastLijst("lidl")')], ["lidl"]);
  assert.deepEqual([...run('vastLijst(["lidl", "lidl", "bestaat niet", "albert heijn"])')], ["lidl", "albert heijn"]);
  assert.deepEqual([...run("vastLijst([])")], ["albert heijn"]);
  assert.deepEqual([...run("vastLijst(undefined)")], ["albert heijn"]);
});

const tweeWinkels = `
  OFF = [
    { w: "Albert Heijn", n: "AH halfvolle melk", p: 0.8, o: 1.2 },
    { w: "Lidl", n: "Lidl koffie", p: 3, o: 5 },
    { w: "Lidl", n: "Lidl shampoo", p: 1, o: 2 },
    { w: "Jumbo", n: "Jumbo wasmiddel", p: 5, o: 6 },
  ].map((o, i) => ({ ...o, f: "1 stuk", d: "Actieprijs", a: "2000-01-01", b: "2999-01-01", c: cls(o.n), id: i, ch: norm(o.w), k: norm(o.w + " " + o.n + " " + o.f) }));
  OFF.forEach(o => (o.e = est(o)));
  build();
  S.town = "Utrecht"; S.km = 25; S.mode = "fiets"; S.vast = ["albert heijn", "lidl"]; S.ook = ""; S.max = "0"; S.stop = "5";
  S.list = ["melk", "koffie", "shampoo", "wasmiddel"].map(t => ({ t, q: 1, w: false }));
`;

test("plan: alle vaste winkels gaan mee, ook zonder extra winkels en zonder drempel", () => {
  run(tweeWinkels);
  const p = run("plan()");
  assert.deepEqual([...p.best.mem], ["albert heijn", "lidl"]);
  assert.deepEqual([...p.best.pick].map(o => o && o.ch), ["albert heijn", "lidl", "lidl", null]);
  assert.equal(p.best.basis, "lidl"); // zonder actie: waar je al het meeste haalt
});

test("plan: extra winkels komen bovenop de vaste winkels", () => {
  run(tweeWinkels + 'S.ook = "1"; S.max = "1"; S.stop = "0";');
  assert.deepEqual([...run("plan()").best.mem], ["albert heijn", "lidl", "jumbo"]);
});

test("plan: zonder acties gaat alles naar de dichtstbijzijnde vaste winkel", () => {
  run(tweeWinkels + 'S.list = [{ t: "kaarsen", q: 1, w: false }];');
  const p = run("plan()");
  const dichtst = p.N["albert heijn"].d <= p.N.lidl.d ? "albert heijn" : "lidl";
  assert.equal(p.best.basis, dichtst);
});

test("scherm: het plan toont beide vaste winkels en het keuzevak heeft beide aangevinkt", () => {
  const els = {};
  let klik;
  const el = id => (els[id] = els[id] || { dataset: {}, classList: { toggle() {} } });
  const c2 = vm.createContext({
    ...ctx,
    document: { getElementById: el, addEventListener: (_, f) => (klik = f), querySelectorAll: () => [], documentElement: { dataset: {} } },
    tipsNaPlan() {},
    laterTekenen() {},
    kaartKnop: () => "",
    kaartenTonen() {},
    gangKnop: () => "",
    gangSorteer: r => r,
    plattegrondHtml: () => "",
    filiaalHtml: () => "",
    vakantiePlan: () => false,
    laterEn: l => l.join(" en "),
    winkelsTxt: n => n + " winkels",
  });
  for (const f of ["basis", "winkels", "status", "zoeken", "prijs", "plan", "tekeningen", "scherm", "alternatief", "boodschappen", "vergelijk", "schapprijs", "keuze", "varianten", "voeding", "extra", "winkelslijst"])
    vm.runInContext(fs.readFileSync(path.join(root, `js/${f}.js`), "utf8"), c2, { filename: `js/${f}.js` });
  c2.PROD = null;
  vm.runInContext(tweeWinkels + "instellingenTonen(); all();", c2);
  assert.equal((els.plan.innerHTML.match(/Vaste winkel/g) || []).length, 2);
  assert.match(els.plan.innerHTML, /1 product heeft nu geen actie bij je vaste winkels: die haal je bij Lidl\./);
  assert.match(els.vast.innerHTML, /<summary>Albert Heijn \+ Lidl<\/summary>/);
  assert.equal((els.vast.innerHTML.match(/ checked/g) || []).length, 2);
  // Profiel, bij Winkels: aan- en uitzetten, maar er blijft minstens één vaste winkel over.
  const tik = c => klik({ target: { closest: () => ({ dataset: { vast: c } }) } });
  vm.runInContext("toast = () => {};", c2);
  const vast = () => [...vm.runInContext("S.vast", c2)];
  tik("jumbo");
  assert.deepEqual(vast(), ["albert heijn", "lidl", "jumbo"]);
  assert.equal((els.wlijst.innerHTML.match(/✓ Vaste winkel/g) || []).length, 3);
  for (const c of ["jumbo", "lidl", "albert heijn"]) tik(c);
  assert.deepEqual(vast(), ["albert heijn"]);
});

// Drie winkels: Jumbo dichtbij, Lidl iets verder en Plus ver weg met betaald parkeren.
const doelen = `
  S.town = "Utrecht"; S.km = 25; S.mode = "auto"; S.park = ""; S.vast = ["jumbo", "lidl"]; S.ook = "1"; S.max = "0"; S.stop = "1";
  { const t = TWM.get("utrecht"), pk = { t: "gratis" };
    BR = [{ c: "jumbo", la: t.la, lo: t.lo, pk }, { c: "lidl", la: t.la + 0.01, lo: t.lo, pk }, { c: "plus", la: t.la + 0.1, lo: t.lo, pk: { t: "betaald", h: 6 } }]; }
  OFF = [["Jumbo", "Kaas", 0.8], ["Lidl", "Koffie", 4], ["Plus", "Kaas", 3.5]].map(([w, n, sav]) => ({ w, n, ch: norm(w), c: "boodschappen", k: norm(w + " " + n), a: TODAY, b: "9999-12-31", e: { sav, p: 1 } }));
  S.list = [{ t: "kaas", q: 1 }, { t: "koffie", q: 1 }];`;
const winkels = doel => [...run(`plan("${doel}").best.mem`)].sort().join();

test("doel: snel is één eigen winkel, balans telt de rit mee, deal niet", () => {
  run(doelen);
  assert.equal(winkels("snel"), "lidl");
  assert.equal(winkels("balans"), "lidl"); // Plus kost rit en parkeren, Jumbo scheelt te weinig
  assert.equal(winkels("deal"), "lidl,plus");
  assert.equal(run('plan("deal").best.basis'), "lidl"); // zonder actie koop je bij een eigen winkel
});

test("parkeren: vermijden slaat betaalde winkels over, maakt niet uit telt niet mee", () => {
  run(doelen + 'S.park = "vermijd";');
  assert.equal(winkels("deal"), "jumbo,lidl");
  run('S.park = "maakt"');
  assert.equal(run("pkTelt(near(true).plus)"), 0);
  // Een verder filiaal met gratis parkeren gaat dan voor.
  run('S.park = "vermijd"; BR.push({ c: "plus", la: TWM.get("utrecht").la + 0.12, lo: TWM.get("utrecht").lo, pk: { t: "gratis" } })');
  assert.equal(run("near(false).plus.b.pk.t"), "gratis");
});

test("doel: zonder eigen winkel in de buurt blijft er een plan", () => {
  run(doelen + 'S.vast = ["vomar"];');
  for (const d of ["snel", "balans", "deal"]) assert.ok(run(`plan("${d}").best.basis`), d);
});

test("opbrengst: rit en parkeren gaan van de korting af, op de fiets kost de rit niets", () => {
  run(doelen);
  const t = run('CHM = { jumbo: {}, lidl: {}, plus: {} }; planTotaal(plan("deal"))');
  assert.equal(t.korting, 7.5);
  assert.ok(t.km > 20 && t.rit > 6 && Math.abs(t.netto + t.rit - t.korting) < 0.01);
  run('S.mode = "fiets"');
  assert.equal(run('planTotaal(plan("deal")).rit'), 0);
});

test("dagtip: alleen als een andere dag duidelijk meer oplevert, en je vaste dag is de dag van het plan", () => {
  run(doelen + 'S.mode = "fiets"; S.doel = "balans"; S.dagen = []; PDAG = "";');
  assert.equal(run("planTip(plan())"), null);
  // Een dag waarop de winkels open zijn: met kerst en nieuwjaar raadt de app geen dag aan.
  run("var OPEN = [2, 3, 4, 5].map(n => dagPlus(TODAY, n)).filter(d => !winkelsDicht(d))");
  run('OFF = [...OFF, { ...OFF[0], a: OPEN[0], e: { sav: 9, p: 1 } }]');
  const tip = run("planTip(plan())");
  assert.equal(tip.dag, run("OPEN[0]"));
  assert.equal(tip.extra, 5.5); // 9 + 4 bij Jumbo en Lidl, tegen 3,50 + 4 bij Plus en Lidl vandaag
  run("PDAG = OPEN[0]");
  assert.equal(run("plan().dag"), run("OPEN[0]"));
  assert.equal(run("planTip(plan())"), null);
  run('PDAG = ""; S.dagen = [WEEKDAG[datumVan(OPEN[1]).getDay()]]');
  assert.equal(run("plan().dag"), run("OPEN[1]"));
  assert.deepEqual([...run('["2026-12-25", "2027-01-01", "2026-12-24"].map(winkelsDicht)')], [true, true, false]);
  run('S.dagen = []; S.mode = "fiets"; S.park = ""; S.doel = ""');
});

test("na sluitingstijd tellen de acties van morgen, per winkel", () => {
  const om = (t, c) => run(`KLOK = () => new Date("${t}"); winkelDag("${c}")`);
  assert.equal(om("2026-12-27T19:30", "aldi"), "2026-12-28"); // zondag
  assert.equal(om("2026-12-27T19:30", "albert heijn"), "2026-12-27");
  assert.equal(om("2026-12-27T22:00", "albert heijn"), "2026-12-28");
  assert.equal(om("2026-12-28T20:30", "kruidvat"), "2026-12-28"); // maandag langer open dan zaterdag
  assert.equal(om("2027-01-02T18:30", "kruidvat"), "2027-01-03");
  assert.equal(om("2026-12-31T19:00", "jumbo"), "2027-01-01"); // oudjaarsdag, over de jaargrens
  assert.equal(om("2026-12-30T19:00", "jumbo"), "2026-12-30");
});

test("het plan kiest na sluitingstijd meteen de nieuwe actieweek", () => {
  run(doelen + 'S.mode = "fiets"; S.doel = "deal"; S.dagen = []; PDAG = ""; S.list = [{ t: "kaas", q: 1, w: true }];');
  run(`var OUD = { ...OFF[0], n: "Kaas oud", a: TODAY, b: TODAY, ch: "jumbo", w: "Jumbo", e: { sav: 1, p: 2 } },
    NIEUW = { ...OUD, n: "Kaas nieuw", a: dagPlus(TODAY, 1), b: dagPlus(TODAY, 7), e: { sav: 2, p: 1 } };
    OFF = [OUD, NIEUW]`);
  const kies = uur => {
    run(`KLOK = () => new Date(TODAY + "T${uur}:00")`);
    return run('var R = plan(); [R.its[0].by.jumbo.n, R.waits.length, isNow(NIEUW), isSoon(NIEUW)].join()');
  };
  assert.equal(kies("12"), "Kaas oud,1,false,true");
  assert.equal(kies("23"), "Kaas nieuw,0,true,false");
  // Sta je nog in de winkel, dan blijft het lijstje zoals het was.
  run('var WM = "jumbo"');
  assert.equal(kies("23"), "Kaas oud,1,false,true");
  run("WM = null");
  // Is het je boodschappendag maar zijn je winkels dicht, dan is het plan voor de volgende.
  run("S.dagen = [WEEKDAG[datumVan(TODAY).getDay()]]");
  assert.equal(run('KLOK = () => new Date(TODAY + "T23:00"); planDag() > TODAY'), true);
  run('S.dagen = []; S.mode = "fiets"; S.park = ""; S.doel = ""; KLOK = () => new Date()');
});
