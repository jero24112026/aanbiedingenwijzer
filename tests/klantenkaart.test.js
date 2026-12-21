// Tests voor de klantenkaart: streepjescodes, opslag en de koppeling met de pagina.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const opslag = {},
  luister = {},
  elementen = {};
const element = () => ({ addEventListener() {}, close() { this.open = false; }, showModal() { this.open = true; } });
const ctx = {
  PLAATSEN: "Utrecht,52.09,5.12,4",
  localStorage: {
    getItem: k => (k in opslag ? opslag[k] : null),
    setItem: (k, v) => (opslag[k] = v),
    removeItem: k => delete opslag[k],
  },
  document: {
    getElementById: id => (elementen[id] = elementen[id] || element()),
    addEventListener: (soort, f) => (luister[soort] = f),
    querySelector: () => (elementen.kaartDlg.open ? elementen.kaartDlg : null),
  },
  setTimeout: f => f(),
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "klantenkaart"])
  vm.runInContext(lees(`js/${f}.js`), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);

// Vinkt het laatste product van een winkel af; de andere vakjes staan in `rest`.
function vinkAf(c, rest = [true]) {
  elementen.kaartDlg.open = false;
  const vak = { checked: true, matches: () => true };
  const st = { isConnected: true, dataset: { c }, querySelectorAll: () => [vak, ...rest.map(checked => ({ checked }))] };
  vak.closest = () => st;
  luister.change({ target: vak });
  return elementen.kaartDlg.open;
}

test("EAN-13: controlecijfer en strepen", () => {
  assert.equal(run('eanGeldig("4006381333931")'), true);
  assert.equal(run('eanGeldig("4006381333932")'), false);
  const b = run('ean13("4006381333931")');
  assert.equal([...b].reduce((a, c) => a + +c, 0), 95);
});

test("Code 128: elk teken is 11 breed, met controlegetal", () => {
  assert.equal(run("C128.length"), 106);
  assert.ok(run('C128.every(p => [...p].reduce((a, c) => a + +c, 0) === 11)'));
  assert.equal(run("new Set(C128).size"), 106);
  assert.equal(run('code128("1234").length'), 6 * 4 + 7);
  assert.equal(run('code128("123").length'), 6 * 5 + 7);
});

test("de kaart komt vanzelf als alles van de winkel is afgevinkt", () => {
  run('kaartBewaar("albert heijn", { nr: "4006381333931" })');
  assert.equal(vinkAf("albert heijn", [true, false]), false);
  assert.equal(vinkAf("albert heijn"), true);
  assert.match(elementen.kaartInhoud.innerHTML, /Bonuskaart[\s\S]*<svg/);
});

test("zonder kaart vraagt de app er één keer om, en niet bij Aldi of Lidl", () => {
  assert.equal(vinkAf("jumbo"), true);
  assert.match(elementen.kaartInhoud.innerHTML, /toevoegen/);
  assert.equal(vinkAf("jumbo"), false);
  assert.equal(vinkAf("lidl"), false);
  assert.equal(run('kaartKnop("aldi")'), "");
  run('kaartBewaar("etos", { geen: 1 })');
  assert.equal(vinkAf("etos"), false);
});

test("kaarten blijven op het toestel en worden mee gewist", () => {
  assert.ok("aanbiedingenwijzer.kaarten" in opslag);
  assert.doesNotMatch(lees("js/account.js") + lees("js/profiel.js"), /kaarten|kaartLees/);
  run('kaartBewaar("albert heijn", null)');
  assert.equal(run('kaartLees("albert heijn")'), undefined);
});

test("de pagina heeft de knoppen en het venster", () => {
  for (const id of ["kaartDlg", "kaartInhoud", "kaartSluit", "wmKaart"]) assert.ok(lees("index.html").includes(`id="${id}"`));
  assert.match(lees("js/scherm.js"), /kaartKnop\(c\)/);
});
