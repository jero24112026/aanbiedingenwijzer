// Tests voor zelf een actie kiezen op het lijstje: de knop, de volgorde in de pop-up en wat het plan met de keuze doet.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const el = {},
  luister = [];
const ctx = {
  PLAATSEN: lees("data/plaatsen.js").match(/`([\s\S]*)`/)[1],
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: {
    getElementById: id => (el[id] = el[id] || { showModal() { this.open = true; }, close() { this.open = false; if (this.onclose) this.onclose(); }, focus() {} }),
    addEventListener: (soort, f) => soort === "click" && luister.push(f),
    querySelector: s => (s.includes("data-acties") ? {} : null),
    querySelectorAll: () => [],
  },
  scrollTo() {},
  setTimeout() {},
  clearTimeout() {},
  spaarZet() {},
  tipsNaPlan() {},
  renderFav() {},
  laterTekenen() {},
  prijsInfo: () => "",
  isFav: () => false,
  PROD: null,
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
for (const f of ["basis", "winkels", "status", "zoeken", "prijs", "plan", "tekeningen", "scherm", "alternatief", "boodschappen", "vergelijk", "schapprijs", "keuze", "varianten", "actiekeuze", "voeding"])
  vm.runInContext(lees(`js/${f}.js`), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);
const tik = data => {
  const b = { dataset: data };
  b.closest = s => (Object.keys(data).some(k => s.includes(`[data-${k}]`)) ? b : null);
  luister.forEach(f => f({ target: b }));
};
const begin = (extra = "") =>
  run(`
    OFF = [["Jumbo", "Taksi tropisch", 1.5, 2], ["Dirk", "Taksi multivitamine", 1, 3], ["Jumbo", "Taksi appel", 1.8, 2], ["Jumbo", "Goudse kaas", 4, 5]]
      .map(([w, n, p, o], i) => ({ w, n, f: "Pak 1,5 liter", wat: "", p, o, d: "Actieprijs", r: null, v: "", a: "2000-01-01", b: "2999-01-01", c: cls(n), id: i, ch: norm(w), k: norm(w + " " + n) }));
    OFF.forEach(o => (o.e = est(o)));
    build();
    S.town = "Utrecht"; S.km = 25; S.mode = "fiets"; S.vast = ["jumbo"]; S.ook = "1"; S.max = "0"; S.stop = "1"; S.doel = "";
    S.done = {}; S.weg = {}; S.kies = {}; S.langs = null; S.list = [{ t: "taksi", q: 1, w: false }, { t: "kaas", q: 1, w: false }];
    ${extra}
    renderList();
  `);
const pick = () => run("(() => { const R = plan(); return R.best.pick.map(o => o && o.n).join('|'); })()");

test("knop telt de acties, en is er niet zonder actie", () => {
  begin();
  assert.match(run("actieKnop(plan().its[0])"), /Kies uit 3 acties</);
  assert.match(run("actieKnop(plan().its[1])"), /Bekijk actie</);
  assert.equal(run('actieKnop({ it: { t: "x", q: 1 }, m: [] })'), "");
});

test("pop-up: de beste actie voorop, daarna de andere", () => {
  begin();
  tik({ acties: "taksi" });
  assert.equal(el.actieDlg.open, true);
  assert.equal(el.actieTitel.textContent, "3 acties voor taksi");
  const namen = [...el.akRij.innerHTML.matchAll(/<h3>(.*?)<\/h3>/g)].map(m => m[1]);
  assert.deepEqual(namen, ["Taksi multivitamine", "Taksi tropisch", "Taksi appel"]);
  assert.equal(el.akRij.innerHTML.match(/Beste actie/g).length, 1);
  assert.equal(el.akTel.textContent, "1 van 3");
});

test("gekozen actie: het plan houdt zich eraan, ook bij een extra winkel en bij elk doel", () => {
  begin();
  assert.equal(pick(), "Taksi tropisch|Goudse kaas"); // zonder keuze alleen de vaste winkel
  tik({ acties: "taksi" });
  tik({ akies: "0" });
  assert.equal(el.actieDlg.open, false);
  for (const doel of ["", "deal", "balans", "snel"]) {
    run(`S.doel = "${doel}"`);
    assert.equal(pick(), "Taksi multivitamine|Goudse kaas", doel);
  }
  assert.equal(run("S.list[0].t"), "taksi");
  assert.match(el.plan.innerHTML, /Taksi multivitamine/);
});

test("ongedaan maken en weer automatisch kiezen", () => {
  begin();
  tik({ acties: "taksi" });
  tik({ akies: "2" });
  assert.equal(pick(), "Taksi appel|Goudse kaas");
  el.undo.onclick();
  assert.equal(run("S.kies.taksi"), undefined);
  tik({ acties: "taksi" });
  tik({ akies: "2" });
  tik({ acties: "taksi" });
  assert.equal(el.akAuto.hidden, false);
  tik({ akies: "auto" });
  assert.equal(pick(), "Taksi tropisch|Goudse kaas");
});

test("een afgelopen actie telt niet meer als keuze", () => {
  begin('S.kies = { taksi: "Jumbo|Taksi van vorige week|Pak 1,5 liter" };');
  assert.equal(pick(), "Taksi tropisch|Goudse kaas");
});

const langs = `S.list = [{ t: "taksi", q: 1 }, { t: "kaas", q: 1 }, { t: "taksi appel", q: 1 }, { t: "sap", q: 1 }];
  OFF.push(...["Jumbo", "Dirk"].map((w, i) => { const a = { ...OFF[3], w, n: "Appelsientje sap " + i, ch: norm(w), c: "dranken", id: 4 + i, k: norm(w + " appelsientje sap " + i), ws: null, dl: null }; a.e = est(a); return a; })); ZOEK = { van: null, m: new Map() }; tab = t => (NAAR = t); NAAR = "";`;

test("maak mijn plan: langs elk product met keuze, en daarna het plan", () => {
  begin(langs);
  el.naarWinkels.onclick();
  const rij = run("[...LANGS.rij]");
  assert.ok(rij.length >= 2 && rij.includes("taksi") && rij.includes("sap") && !rij.includes("kaas"), rij.join());
  assert.equal(el.akStap.textContent, `Voor je plan: product 1 van ${rij.length}`);
  tik({ akies: "0" });
  assert.equal(el.actieDlg.open, true); // meteen het volgende product
  assert.equal(run("NAAR"), "");
  for (let i = 1; i < rij.length; i++) el.akOver.onclick();
  assert.equal(el.actieDlg.open, false);
  assert.equal(run("NAAR"), "winkels");
  assert.equal(run("Object.keys(S.kies).join()"), rij[0]);
  run('NAAR = ""');
  el.naarWinkels.onclick(); // alles gehad: niet nog een keer vragen
  assert.equal(run("NAAR"), "winkels");
});

test("maak mijn plan: de rest overslaan, of met het kruisje terug naar het lijstje", () => {
  begin(langs);
  el.naarWinkels.onclick();
  el.actieSluit.onclick();
  assert.equal(run("LANGS"), null);
  assert.equal(run("NAAR"), "");
  el.naarWinkels.onclick();
  assert.equal(el.actieDlg.open, true);
  el.akRest.onclick();
  assert.equal(run("NAAR"), "winkels");
  assert.equal(el.actieDlg.open, false);
});
