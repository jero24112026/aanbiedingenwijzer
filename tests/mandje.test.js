// De laadanimatie: het mandje vult zich, met de producten van het lijstje eerst.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function laad({ list = [], rustig = true, animaties = [] } = {}) {
  const klik = [];
  const laden = {
    hidden: true, innerHTML: "", klassen: new Set(),
    classList: { add: k => laden.klassen.add(k), remove: k => laden.klassen.delete(k) },
    addEventListener: (_, f) => klik.push(f),
    getAnimations: () => animaties,
  };
  const ctx = vm.createContext({
    document: { getElementById: id => (id === "laden" ? laden : null) },
    S: { list }, rustig: () => rustig, clearTimeout,
    setTimeout: (f, ms) => { const t = setTimeout(f, ms); if (ms > 5000) t.unref(); return t; },
  });
  for (const f of ["js/basis.js", "js/tekeningen.js", "js/mandje.js"]) vm.runInContext(lees(f), ctx);
  return { laden, klik, run: c => vm.runInContext(c, ctx) };
}

test("producten van het lijstje liggen onderin, daarna wordt het mandje aangevuld", () => {
  const a = laad({ list: [{ t: "Kattensnoepjes" }, { t: "halfvolle melk" }, { t: "shampoo" }, { t: "melk" }, { t: "iets raars" }] });
  const v = [...a.run("mandVormen(S.list)")];
  assert.deepEqual(v.slice(0, 3), ["dier", "zuivel", "drogist"]);
  assert.equal(v.length, a.run("MANDPLEK.length"));
  assert.equal(new Set(v).size, v.length);
});

test("elk product valt later dan het vorige en de stapel groeit omhoog", () => {
  const a = laad();
  const i = [...a.run('mandjeHtml("Laden")').matchAll(/--i:(\d+)/g)].map(m => +m[1]);
  assert.deepEqual(i, [...Array(12).keys()]);
  const y = a.run("MANDPLEK.map(p => p[1])");
  assert.ok(y[0] > y[4] && y[4] > y[8] && y[8] > y[11]);
});

test("elke tekening waar een product naar verwijst bestaat", () => {
  const a = laad();
  assert.ok(a.run("MANDRE.every(([n]) => MANDVORM[n])"));
});

test("bij minder beweging verdwijnt het mandje meteen, en tikken slaat het over", async () => {
  const a = laad();
  a.run('mandjeStart("Laden")');
  assert.equal(a.laden.hidden, false);
  await a.run("mandjeKlaar()");
  assert.equal(a.laden.hidden, true);
  a.run('mandjeStart("Laden")');
  a.klik[0]();
  assert.equal(a.laden.hidden, true);
});

test("is het laden klaar, dan valt de rest versneld", async () => {
  const an = { effect: { getComputedTiming: () => ({ endTime: 3200 }) }, currentTime: 0, playbackRate: 1, finished: Promise.resolve() };
  const a = laad({ rustig: false, animaties: [an] });
  a.run('mandjeStart("Laden")');
  await a.run("mandjeKlaar()");
  assert.equal(an.playbackRate, 4);
  assert.equal(a.laden.hidden, true);
});
