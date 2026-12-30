// Tests voor de gewone prijs op het lijstje: de juiste winkel, de juiste maat, en een actie bij een andere winkel.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const ctx = {
  PLAATSEN: "Utrecht,52.09,5.12,4",
  PROD: null,
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: { getElementById: () => ({}), addEventListener() {}, querySelectorAll: () => [], querySelector: () => null },
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "prijs", "plan", "tekeningen", "scherm", "alternatief", "boodschappen", "vergelijk", "schapprijs", "keuze", "varianten"])
  vm.runInContext(lees(`js/${f}.js`), ctx, { filename: f });
const run = code => vm.runInContext(code, ctx);
ctx.V = JSON.parse(lees("data/varianten.json"));
run(`variantenZetten(V);
PROD = { acties: {}, woorden: { "albert heijn": { melk: [1, "AH Halfvolle melk", "1 l", 1.29], boter: [2, "AH Roomboter", "250 g", 2.5] }, jumbo: {} } };
SCHAPP = { op: {}, ook: { "halfvolle melk": "melk" }, woorden: { kipfilet: { hoogvliet: [["Knorr Wereldgerechten kipfilet", "261 gram", 3.95]] }, melk: { hoogvliet: [["Melkan Halfvolle melk", "6 liter", 5.49], ["Melkan Halfvolle melk", "1 liter", 0.92]], dirk: [["Halfvolle melk", "1 liter", 0.89]] } } };
CHM = { "albert heijn": { n: "Albert Heijn" }, hoogvliet: { n: "Hoogvliet" }, dirk: { n: "Dirk" }, lidl: { n: "Lidl" } };
actie = (ch, n, f, d, o, p) => { const a = { ch, w: CHM[ch].n, n, f, d, o, p, r: null, v: "" }; a.e = est(a); return a; };
rij = (t, q, ...l) => ({ it: { t, q }, by: Object.fromEntries(l.map(a => [a.ch, a])) });`);
const plat = h => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

test("gewone prijs: van de winkel zelf, in de gewone maat", () => {
  assert.equal(run('schapProduct("melk", "albert heijn").p'), 1.29);
  assert.equal(run('schapProduct("melk", "hoogvliet").p'), 0.92); // niet de doos van 6 liter
  assert.equal(run('schapMaat("melk", "hoogvliet")'), "1 liter");
  assert.equal(run('schapProduct("melk", "lidl")'), null);
  assert.equal(run('schapProduct("volle melk", "dirk")'), null); // een andere soort: liever geen prijs
});

test("gekozen soort: alleen een product van die soort telt", () => {
  assert.equal(run('schapProduct("kipfilet", "hoogvliet")'), null); // een maaltijdpakket
  assert.equal(run('schapProduct("biologische melk", "dirk")'), null);
});

test("zonder actie: de gewone prijs keer het aantal", () => {
  assert.equal(plat(run('lijstPrijs(rij("melk", 3), null, "dirk")')), "≈ € 2,67");
  assert.match(run('PRIJSTXT.get("melk")'), /^ongeveer €\s2,67 bij Dirk$/);
});

test("winkel zonder bekende prijzen: de prijs van AH, met de naam erbij", () => {
  assert.equal(plat(run('lijstPrijs(rij("melk", 1), null, "lidl")')), "≈ € 1,29 bij Albert Heijn");
  assert.equal(run('lijstPrijs(rij("eenhoornsaus", 1), null, "lidl")'), "");
});

test("met actie: de actieprijs met de normale prijs doorgestreept", () => {
  const h = run('A = actie("dirk", "Roomboter", "250 gram", "Actieprijs", 2.5, 1.5); lijstPrijs(rij("boter", 1, A), A, "dirk")');
  assert.match(h, /<s>€\s2,50<\/s><b>€\s1,50<\/b>/);
  assert.match(run('PRIJSTXT.get("boter")'), /^in de aanbieding bij Dirk voor €\s1,50$/);
});

test("actie bij een andere winkel staat onder de gewone prijs, maar alleen als hij echt lager is", () => {
  assert.equal(plat(run('lijstPrijs(rij("boter", 1, A), null, "albert heijn")')), "≈ € 2,50 actie € 1,50 bij Dirk");
  assert.equal(plat(run('lijstPrijs(rij("boter", 1, actie("dirk", "Roomboter", "100 gram", "Actieprijs", 2, 1.5)), null, "albert heijn")')), "≈ € 2,50");
});

test("eieren zonder actie: Aldi goedkoper dan AH staat eronder, per ei vergeleken", () => {
  run(`PROD.woorden["albert heijn"].eieren = [3, "AH Scharreleieren", "12 stuks", 3.39];
  CHM.aldi = { n: "Aldi" };
  SCHAPP.woorden.eieren = { aldi: [["Scharreleieren", "12 stuks", 3.29], ["Mega scharreleieren", "10 stuks", 3.99]], dirk: [["Scharreleieren", "30 stuks", 6.99]], hoogvliet: [["Scharreleieren", "10 stuks", 3.2]] };
  gewoon = (t, l) => ({ ...rij(t, 2), gew: gewonePrijzen(t, l) });`);
  const h = l => plat(run(`lijstPrijs(gewoon("eieren", ${JSON.stringify(l)}), null, "albert heijn")`));
  assert.equal(h(["albert heijn", "aldi"]), "≈ € 6,78 goedkoper ≈ € 6,58 bij Aldi");
  assert.match(run('PRIJSTXT.get("eieren")'), /goedkoper bij Aldi: ongeveer €\s6,58$/);
  assert.equal(h(["albert heijn", "dirk"]), "≈ € 6,78"); // een tray van 30 is geen doos van 12
  assert.equal(h(["albert heijn", "hoogvliet"]), "≈ € 6,78"); // 10 voor 3,20 is per ei duurder
  assert.equal(h(["albert heijn"]), "≈ € 6,78"); // Aldi doet niet mee
});
