// Controles die anders met de hand in de browser werden doorgeklikt. Draaien zonder npm.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const lees = f => fs.readFileSync(path.join(root, f), "utf8");
const html = lees("index.html");
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const jsBestanden = scripts.filter(s => s.startsWith("js/"));

test("elk script in index.html bestaat en heeft geen syntaxfout", () => {
  assert.ok(jsBestanden.length > 0);
  for (const s of scripts) {
    assert.ok(fs.existsSync(path.join(root, s)), `${s} ontbreekt`);
    assert.doesNotThrow(() => new vm.Script(lees(s), { filename: s }), `${s} bevat een syntaxfout`);
  }
});

test("js/app.js laadt als laatste", () => {
  assert.equal(jsBestanden[jsBestanden.length - 1], "js/app.js");
});

test("elk element dat de code met $(\"id\") zoekt, staat in index.html", () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const dynamisch = new Set(["undo", "pakketten"]); // ids die de code zelf aanmaakt
  const ontbreekt = [];
  for (const s of jsBestanden) {
    for (const m of lees(s).matchAll(/\$\("([A-Za-z0-9_-]+)"\)/g)) {
      if (!ids.has(m[1]) && !dynamisch.has(m[1])) ontbreekt.push(`${s}: ${m[1]}`);
    }
  }
  assert.deepEqual([...new Set(ontbreekt)], []);
});

test("sw.js cachet alle scripts en bestanden die index.html laadt", () => {
  const schil = lees("sw.js").match(/SCHIL = \[([\s\S]*?)\]/)[1];
  for (const s of [...scripts, "css/app.css"]) assert.ok(schil.includes(`"${s}"`), `${s} staat niet in SCHIL`);
  for (const m of schil.matchAll(/"([^"]+)"/g)) {
    if (m[1] !== "./") assert.ok(fs.existsSync(path.join(root, m[1])), `${m[1]} in SCHIL bestaat niet`);
  }
});

test("manifest.webmanifest is geldige JSON met naam en pictogrammen", () => {
  const m = JSON.parse(lees("manifest.webmanifest"));
  assert.ok(m.name && m.icons.length > 0);
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(root, i.src)), `${i.src} ontbreekt`);
});

test("data/offers.json en de andere gegevensbestanden zijn geldige JSON", () => {
  for (const f of ["data/offers.json", "data/prijzen.json", "data/filialen.json"]) {
    assert.doesNotThrow(() => JSON.parse(lees(f)), `${f} is geen geldige JSON`);
  }
});

test("de tabbladen in index.html verwijzen naar bestaande panelen", () => {
  for (const m of html.matchAll(/aria-controls="([^"]+)"/g)) {
    assert.ok(html.includes(`id="${m[1]}"`), `paneel ${m[1]} ontbreekt`);
  }
});
