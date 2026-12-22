// Tests voor het omzetten van receptregels naar winkelproducten. Draaien zonder npm:  node --test tests/*.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

const ctx = { console, document: { getElementById: () => ({}) } };
vm.createContext(ctx);
for (const f of ["basis", "zoeken", "ingredienten"]) vm.runInContext(lees(`js/${f}.js`), ctx, { filename: f });
ctx.DATA = JSON.parse(lees("data/ingredienten.json"));
vm.runInContext("ingZet(DATA)", ctx);
const roep = (f, x) => {
  ctx.X = x;
  return JSON.parse(vm.runInContext(`JSON.stringify(${f}(X))`, ctx));
};
const kort = (...r) => roep("ingredientenNaarProducten", r).map(p => `${p.q} ${p.t}`);

test("de woordenlijst heeft geen dubbele namen", () => {
  const zien = new Map();
  for (const p of ctx.DATA.producten)
    for (const n of [p.t, ...(p.s || [])]) {
      assert.ok(!zien.has(n), `${n} staat bij ${zien.get(n)} en ${p.t}`);
      zien.set(n, p.t);
    }
});

test("een maatje wordt de verpakking uit de winkel", () => {
  for (const [regel, product] of [
    ["een eetlepel kaneel poeder", "1 kaneelpoeder"],
    ["2 bosui", "1 bosui"],
    ["snufje zout", "1 zout"],
    ["1 tl grote zout korrels", "1 grof zout"],
    ["snuf grof zeezout", "1 grof zout"],
    ["eetlepel olie", "1 zonnebloemolie"],
    ["2 el extra vierge olijfolie", "1 olijfolie"],
    ["500 g half-om-halfgehakt", "1 half om half gehakt"],
    ["1½ kg aardappelen", "2 aardappelen"],
    ["12 eieren", "2 eieren"],
    ["sap van 1 citroen", "1 citroen"],
    ["1 blik tonijn in olie", "1 tonijn"],
    ["2 el grof gehakte peterselie", "1 peterselie"],
    ["1 geraspte wortel", "1 wortels"],
    ["100 g geraspte kaas", "1 geraspte kaas"],
    ["spaghetti 1000 g", "2 spaghetti"],
    ["300 g volkoren spaghetti", "1 volkoren spaghetti"],
    ["1 zak houtskool", "1 houtskool"],
  ])
    assert.deepEqual(kort(regel), [product], regel);
});

test("meer producten op één regel, en snijwerk telt niet mee", () => {
  assert.deepEqual(kort("zout en (versgemalen) peper"), ["1 zout", "1 zwarte peper"]);
  assert.deepEqual(kort("1 rode en 1 gele paprika"), ["1 paprika", "1 gele paprika"]);
  assert.deepEqual(kort("2 uien, gehakt"), ["1 uien"]);
  assert.deepEqual(kort("400 ml water"), []);
});

test("dezelfde ingrediënten tellen op voordat het verpakkingen worden", () => {
  assert.deepEqual(kort(...Array(7).fill("1 el olie"), "2 uien", "2 uien", "2 uien", "400 g gehakt", "300 g gehakt"), [
    "1 zonnebloemolie", "1 uien", "2 gehakt",
  ]);
  const [olie] = roep("ingredientenNaarProducten", ["1 el olie", "2 el olie"]);
  assert.equal(olie.nodig, "3 el");
  assert.equal(olie.voorraad, true);
});

test("een gewoon lijstje blijft een lijstje", () => {
  const p = roep("leesRecept", "09:41\nBoodschappen\nO 2 melk\n© koffiebonen\n[] wasmiddel x2\n- kattenbrokken\nhalfvolle yoghurt");
  assert.deepEqual(p.map(x => `${x.q} ${x.t}`), ["2 melk", "1 koffiebonen", "2 wasmiddel", "1 kattenbrokken", "1 halfvolle yoghurt"]);
  assert.ok(p.every(x => x.zeker));
});

test("een recept met bereiding: titel en herhalingen vallen weg, wat nieuw is komt erbij", () => {
  const p = roep(
    "leesRecept",
    "Gehaktballen met boontjes\n4 personen\nIngrediënten\n500 g\nrundergehakt\nTeetlepel paneermeel\n2 el olijfolie\n400 g sperziebonen\nBereiding\n1. Meng het gehakt met het paneermeel en breng op smaak met peper en\nzout.\n2. Verhit de olie. Voeg 1 eetlepel mosterd en 300 ml water toe.",
  );
  assert.deepEqual(p.map(x => x.t), ["rundergehakt", "paneermeel", "olijfolie", "sperziebonen", "zwarte peper", "zout", "mosterd"]);
});

test("alleen een bereidingswijze", () => {
  const p = roep("leesRecept", "Snijd 2 uien fijn en bak de ui in een eetlepel olie. Voeg 400 gram gehakt en een blik tomatenblokjes toe. Bestrooi met fijn gehakte peterselie.");
  assert.deepEqual(p.map(x => x.t), ["uien", "zonnebloemolie", "gehakt", "tomatenblokjes", "peterselie"]);
});

test("het leesprogramma staat compleet op de site zelf", () => {
  const js = lees("js/recept.js");
  for (const m of js.matchAll(/"((?:tesseract|worker)[\w.-]+\.js)"/g)) assert.ok(fs.existsSync(path.join(__dirname, "..", "ocr", m[1])), m[1]);
  assert.ok(fs.existsSync(path.join(__dirname, "..", "ocr/nld.traineddata.gz")));
  // Zonder deze paden zou de bibliotheek bestanden van een ander domein halen.
  for (const k of ["workerPath", "corePath", "langPath"]) assert.match(js, new RegExp(`${k}: map`));
  assert.match(js, /cacheMethod: "none"/);
});
