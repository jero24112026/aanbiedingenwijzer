// Nutri-Score en allergenen bij een actie: tonen wat bekend is, en nooit doen alsof iets veilig is.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const ctx = { dieet: [], esc: s => String(s) };
ctx.lees = () => ctx.dieet;
vm.createContext(ctx);
vm.runInContext(lees("js/voeding.js"), ctx);
const run = c => vm.runInContext(c, ctx);
run('voedingZetten({ acties: { "dirk|room|250 g": { s: "e", a: ["melk", "ei"], t: ["noten"] }, "dirk|friet|": { s: "a" } } })');
const html = (n, f, dieet = []) => {
  ctx.dieet = dieet;
  ctx.O = { w: "Dirk", n, f };
  return run("voedingHtml(O)");
};

test("toont score, allergenen, sporen en het etiket", () => {
  const h = html("Room", "250 g");
  assert.match(h, /Nutri-Score E\. Bevat melk en ei\. Kan sporen bevatten van noten\. Lees altijd het etiket\./);
  assert.equal(run("nutriScore(O)"), "e");
});
test("waarschuwt alleen als het bij je dieet hoort", () => {
  assert.match(html("Room", "250 g", ["lactosevrij"]), /Let op:/);
  assert.match(html("Room", "250 g", ["ei"]), /Let op:/);
  assert.doesNotMatch(html("Room", "250 g", ["gluten"]), /Let op:/);
});
test("zonder gegevens: niets, en nooit 'vrij van'", () => {
  assert.equal(html("Kaas", ""), "");
  assert.equal(run("nutriScore(O)"), "");
  assert.match(html("Friet", "", ["gluten"]), /Allergenen niet bekend/);
});
test("data/voeding.json heeft het formaat uit de README", () => {
  const d = JSON.parse(lees("data/voeding.json"));
  assert.match(d.bron, /Open Database License/);
  for (const v of Object.values(d.acties)) {
    assert.ok(!v.s || /^[a-e]$/.test(v.s));
    assert.ok(v.s || v.a || v.t);
  }
});
