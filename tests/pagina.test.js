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

test("gebruikersoverzicht en instellingen per gebruiker", () => {
  const sql = lees("supabase/migrations/20261221120000_gebruikers.sql");
  for (const t of ["profielen", "instellingen"]) {
    assert.match(sql, new RegExp(`create table public\\.${t}[^;]*on delete cascade`));
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`));
  }
  assert.match(sql, /create trigger nieuw_profiel after insert on auth\.users/);
  assert.match(sql, /create view public\.gebruikers/);
  assert.match(sql, /revoke all on public\.gebruikers, public\.profielen from anon, authenticated/);
  const js = lees("js/account.js");
  assert.match(js, /rest\/v1\/instellingen/);
  assert.match(js, /naOpslaan = \(\) =>/);
});

test("profiel: wizard bij eerste login, alleen Google", () => {
  assert.ok(html.includes('id="profielDlg"'));
  assert.ok(scripts.includes("js/profiel.js"));
  assert.ok(lees("sw.js").includes('"js/profiel.js"'));
  assert.ok(!html.includes('data-login="apple"') && !lees("js/account.js").includes('data-login="apple"'));
  const acc = lees("js/account.js"),
    prof = lees("js/profiel.js");
  assert.match(acc, /if \(!S\.ingesteld\) profielWizard\(\)/);
  assert.match(acc, /"ingesteld"/);
  assert.match(prof, /profielVelden\(true\)/); // wizard: niets voorgekozen
  assert.match(acc, /profielHtml\(\)/);
});

test("hoofdmenu: vier schermen, elk met een eigen kop", () => {
  const knoppen = [...html.matchAll(/role="tab" id="(\w+)" data-t="(\w+)" aria-controls="(\w+)"/g)];
  assert.deepEqual(knoppen.map(k => k[2]), ["lijst", "winkels", "aanb", "inst"]);
  const scherm = lees("js/scherm.js");
  for (const [, id, t, paneel] of knoppen) {
    assert.equal(t, paneel);
    assert.match(html, new RegExp(`<section id="${t}" role="tabpanel" aria-labelledby="${id}"[^>]*>\\s*<header class="top">`));
    assert.ok(scherm.includes(`${t}: "${id}"`), `${t} staat niet in TABS`);
  }
});

test("rondleiding en tips wijzen naar onderdelen die bestaan", () => {
  const bron = html + lees("js/scherm.js") + lees("js/plan.js");
  const doelen = [...lees("js/rondleiding.js").matchAll(/doel: "([^"]+)"/g)].map(m => m[1]);
  assert.ok(doelen.length > 5);
  for (const d of doelen)
    for (const deel of d.replace(/:not\([^)]*\)/g, "").split(" "))
      assert.match(bron, new RegExp(deel[0] === "#" ? `id="${deel.slice(1)}"` : `class="[^"]*\\b${deel.slice(1)}\\b`), `${d} ontbreekt`);
});
