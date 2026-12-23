// Openingsscherm en laadpictogram: het mandje vult zich, met de producten van het lijstje eerst.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function laad({ list = [], rustig = true, nu = 0 } = {}) {
  const maak = hidden => ({ hidden, innerHTML: "", classList: { add() {} } });
  const els = { laden: maak(true), opening: maak(false), openingMandje: maak(false) };
  const ctx = vm.createContext({
    document: { getElementById: id => els[id] || null },
    S: { list }, rustig: () => rustig, clearTimeout, performance: { now: () => nu },
    setTimeout: (f, ms) => { const t = setTimeout(f, ms); if (ms > 5000) t.unref(); return t; },
  });
  for (const f of ["js/basis.js", "js/tekeningen.js", "js/mandje.js"]) vm.runInContext(lees(f), ctx);
  return { els, run: c => vm.runInContext(c, ctx) };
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

test("het laadpictogram is klein en verdwijnt als het laden klaar is", () => {
  const a = laad();
  a.run('mandjeStart("Producten ophalen…")');
  assert.equal(a.els.laden.hidden, false);
  assert.match(a.els.laden.innerHTML, /Producten ophalen/);
  a.run("mandjeWeg()");
  assert.equal(a.els.laden.hidden, true);
  assert.doesNotMatch(lees("css/app.css").match(/\.laden\{[^}]*\}/)[0], /inset:0/);
});

test("de app opent met de naam beeldvullend, niet met het mandje", () => {
  assert.match(lees("index.html"), /<body>\s*<div id="opening" class="opening"><span class="logo"><svg [^>]*aria-label="Mazzelkar"/);
  assert.doesNotMatch(lees("js/app.js"), /mandjeStart/);
});

test("het openingsscherm blijft kort staan en verdwijnt dan", async () => {
  const a = laad({ rustig: false, nu: 700 });
  const klaar = a.run("openingKlaar()");
  assert.equal(a.els.opening.hidden, false);
  await klaar;
  assert.equal(a.els.opening.hidden, true);
});

test("bij minder beweging verdwijnt het openingsscherm zodra alles geladen is", async () => {
  const a = laad();
  await a.run("openingKlaar()");
  assert.equal(a.els.opening.hidden, true);
});
