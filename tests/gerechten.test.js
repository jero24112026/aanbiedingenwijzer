// Tests voor de gerechten: gegevens, wensen begrijpen, variatie, varianten, hoeveelheden, historie en favorieten.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const opslag = {},
  els = {};
const maak = () => ({ innerHTML: "", textContent: "", value: "", addEventListener() {}, querySelector: () => maak(), showModal() {}, close() {}, focus() {} });
const ctx = {
  console,
  PLAATSEN: lees("data/plaatsen.js").match(/`([\s\S]*)`/)[1],
  localStorage: { getItem: k => opslag[k] ?? null, setItem: (k, v) => (opslag[k] = v), removeItem: k => delete opslag[k] },
  document: { getElementById: id => (els[id] = els[id] || maak()) },
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "tekeningen", "gerechten", "gerechtscherm"]) vm.runInContext(lees(`js/${f}.js`), ctx, { filename: f });
const run = c => vm.runInContext(c, ctx);
const D = JSON.parse(lees("data/gerechten.json"));
ctx.D = D;
run("gerechtenZetten(D)");
const zoek = o => {
  ctx.O = { zaad: "vast", maand: 12, ...o };
  return [...run("gerechtenZoeken(O)")];
};
const met = (id, a = {}, p = 4) => {
  ctx.A = [id, a, p];
  return run("gerechtMet(...A)");
};

test("de gegevens kloppen: unieke id's, bekende vragen, alles ingevuld", () => {
  const G = [...run("GERECHTEN")];
  assert.equal(new Set(G.map(g => g.id)).size, G.length);
  assert.ok(D.gerechten.length >= 90 && G.length >= 350, `${G.length} gerechten`);
  for (const g of G) {
    assert.ok(g.min > 0 && g.totaal >= g.min && g.prijs > 0.5, g.id);
    for (const v of g.vragen) {
      assert.ok(v.opties.length > 1, `${g.id}: ${v.id}`);
      for (const o of v.opties)
        for (const p of [1, 2, 4, 7]) {
          const m = met(g.id, { [v.id]: o.id }, p);
          for (const r of [...m.ingredienten, ...m.stappen, m.naam]) {
            assert.doesNotMatch(r, /[{}]|undefined|NaN/, `${g.id} ${v.id}=${o.id}: ${r}`);
            assert.ok(r.trim() && r === r.trim(), `${g.id}: "${r}"`);
          }
        }
    }
  }
});

test("los getelde ingrediënten hebben enkelvoud en meervoud", () => {
  for (const g of run("GERECHTEN").filter(g => !g.bron.groente || g.id.startsWith("gehaktbal")))
    for (const [p, fout] of [[1, "GEREV"], [8, "GERMV"]])
      for (const r of met(g.id, {}, p).ingredienten) {
        const [n, w] = r.split(" ");
        if (/^\d+$/.test(n) && (p === 1) === (n === "1")) assert.ok(!run(fout)[w], `${g.id}: ${r}`);
      }
});

test("groente, vlees en iets met aardappelen: gevarieerd, en elk gerecht past", () => {
  const L = zoek({ wens: "groente, vlees en graag iets met aardappelen", aantal: 6 });
  assert.equal(L.length, 6);
  for (const g of L) for (const t of ["groente", "vlees", "aardappel"]) assert.ok(g.tags.includes(t), g.naam);
  assert.ok(new Set(L.map(g => g.bron.delen[0])).size >= 5);
});

test("het voorbeeld: boontjes, gehaktbal en aardappelschijfjes, met de vraag welk gehakt", () => {
  const [g] = zoek({ wens: "boontjes, gehaktbal en aardappelen" });
  assert.equal(g.id, "gehaktbal.sperziebonen.aardappel");
  assert.deepEqual([...g.vragen.map(v => v.id)], ["gehakt", "groente", "aardappel"]);
  const m = met(g.id, { gehakt: "mager", aardappel: "schijfjes" }, 2);
  assert.match(m.naam, /aardappelschijfjes uit de oven/);
  assert.ok(m.ingredienten.includes("250 g mager rundergehakt"));
  assert.ok(m.ingredienten.includes("300 g sperziebonen"));
});

test("wensen: geen, onbekende woorden, tijd, budget en vooraf gekozen varianten", () => {
  for (const g of zoek({ wens: "pasta, geen vlees of vis", aantal: 20 })) assert.ok(!g.tags.some(t => /^(vlees|vis)$/.test(t)), g.naam);
  assert.equal(zoek({ wens: "kangoeroe" }).length, 0);
  assert.deepEqual([...run('gerechtOnbekend("vlees met kangoeroe")')], ["kangoeroe"]);
  for (const g of zoek({ maxMin: 20, maxPrijs: 2, aantal: 20 })) assert.ok(g.min <= 20 && g.prijs <= 2, g.naam);
  assert.equal(run('gerechtBegin("gehaktbal.sperziebonen.aardappel", "mager gehakt met frietjes").gehakt'), "mager");
  assert.equal(run('gerechtBegin("gehaktbal.sperziebonen.aardappel", "mager gehakt met frietjes").aardappel'), "friet");
  assert.equal(run('gerechtScore(GERECHT("bolognese"), "vis")'), 0);
});

test("bbq alleen als je erom vraagt in de winter, met kolen, kruiden en lang garen", () => {
  assert.ok(!zoek({ aantal: 100 }).some(g => g.bbq));
  const L = zoek({ soort: "bbq", aantal: 50 });
  assert.ok(L.length >= 18);
  for (const g of L) {
    const m = met(g.id, {}, 8);
    assert.ok(m.ingredienten.includes("1 zak houtskool"), g.naam); // kolen gaan niet mee met het aantal personen
  }
  for (const w of ["pizza", "flammkuchen", "stoofpotjes"]) assert.ok(zoek({ soort: "bbq", wens: w })[0].bbq, w);
  assert.ok(L.some(g => g.totaal >= 180 && g.tags.includes("stoof")));
});

test("zondag en feestdag geven andere gerechten dan een gewone dag", () => {
  const deel = (dag, f) => zoek({ dag, aantal: 10 }).filter(f).length;
  assert.ok(deel("zondag", g => g.zondag) > deel("", g => g.zondag));
  assert.ok(deel("feest", g => g.feest) >= 6);
});

test("hoeveelheden schalen", () => {
  const s = (r, p) => run(`gerSchaal(${JSON.stringify(r)}, ${p / 4})`);
  assert.equal(s("2 uien", 2), "1 ui");
  assert.equal(s("1 ui", 8), "2 uien");
  assert.equal(s("1 ei", 2), "1 ei");
  assert.equal(s("1 el olie", 2), "½ el olie");
  assert.equal(s("1 kg aardappelen", 2), "500 g aardappelen");
  assert.equal(s("2 rode pepers", 2), "1 rode peper");
  assert.equal(s("1 snuf zout", 8), "1 snuf zout");
});

test("dubbele ingrediënten worden opgeteld en stappen staan op volgorde", () => {
  const m = met("gehaktbal.sperziebonen.aardappel", { groente: "spek", aardappel: "puree" });
  assert.ok(m.ingredienten.includes("2 uien") && m.ingredienten.includes("90 g boter"));
  const s = met("vis.broccoli.rijst", { visbak: "oven" }).stappen;
  assert.ok(s.findIndex(x => /Dep/.test(x)) < s.findIndex(x => /ovenschaal/.test(x)));
  assert.equal(met("stoofbier").naam, "Stoofvlees met donker bier en gekookte aardappelen");
});

test("een tag gaat over het gerecht, en tomaat vindt ook tomaten", () => {
  assert.ok(zoek({ wens: "soep", aantal: 30 }).every(g => g.tags.includes("soep")));
  assert.ok(zoek({ wens: "snel, pasta", aantal: 30 }).every(g => g.tags.includes("pasta")));
  assert.ok(zoek({ wens: "tomaat", aantal: 30 }).some(g => g.id === "tomatensoep"));
});

test("historie en favorieten blijven bewaard op het toestel", () => {
  run('gerechtOnthoud("chili", {gehakt:"rund"}); gerechtOnthoud("nasi", {}); gerechtOnthoud("chili", null, true)');
  assert.deepEqual([...run("gerechtHistorie()").map(h => h.id)], ["chili", "nasi"]);
  assert.equal(run("gerechtHistorie()[0].k && gerechtHistorie()[0].a.gehakt"), "rund");
  assert.equal(run('gerechtFavoriet("chili")'), true);
  const o = JSON.parse(opslag["aanbiedingenwijzer.gerechten"]);
  assert.equal(o.fav[0].id, "chili");
  assert.equal(o.hist.length, 2);
  assert.equal(run('gerechtFavoriet("chili")'), false);
});

test("het scherm: voorstellen, andere gerechten, chips, vragen en de boodschappen", async () => {
  els.gerWens.value = "vlees, bbq";
  run("gerStel(false)");
  const eerste = run("gerNu.map(x => x.id)");
  assert.equal((els.gerLijst.innerHTML.match(/data-gopen=/g) || []).length, 5);
  run("gerStel(true)");
  assert.ok(!run("gerNu.map(x => x.id)").some(i => eerste.includes(i)));
  assert.match(els.gerChips.innerHTML, /data-gchip="Bbq" aria-pressed="true"/);
  run('gerChip("Bbq")');
  assert.equal(els.gerWens.value, "vlees");
  run('gerChip("Aardappel")');
  assert.equal(els.gerWens.value, "vlees, aardappel");
  run('gerOpen = { id: "bbqpizza", a: { vuur: "briketten" } }; renderGerecht()');
  assert.match(els.gerechtInhoud.innerHTML, /genoeg kolen en kruiden/);
  assert.match(els.gerechtInhoud.innerHTML, /data-gv="vuur:briketten" aria-pressed="true"/);
  ctx.inHuisVragen = async (r, o) => ((ctx.KREEG = [r, o]), [{ t: "briketten" }]);
  await run("gerOpLijst()");
  assert.ok(ctx.KREEG[0].includes("1 zak briketten"));
  assert.equal(run("gerechtHistorie()[0].id + gerechtHistorie()[0].k"), "bbqpizzatrue");
});

test("dieet: niets in de ingrediënten dat er niet in mag, ook niet via een keuze", () => {
  const verboden = {
    vega: /spek|rookworst|\bham|\bkip|garnal|zalm|(?<!cassave)kroepoek/,
    vegan: /spek|rookworst|\bham|\bkip|garnal|zalm|kaas|\bei\b|eieren|coleslaw/,
    halal: /varken|procureur|sparerib|spek|\bham|halal veg/,
    ei: /\bei\b|eieren|aardappelsalade|coleslaw|knoflooksaus|caesardressing/,
    geenvis: /zalm|garnal|tonijn|caesardressing|(?<!cassave)kroepoek/,
    suikervrij: /ontbijtkoek|chocola/,
    gluten: /vegetarische? (gehakt|kip|spek)|ontbijtkoek/,
  };
  for (const [d, re] of Object.entries(verboden)) {
    ctx.L = [d];
    run("dieetZetten(L)");
    const G = [...run("GERECHTEN.filter(dieetOk)")];
    assert.ok(G.length > 40, `${d}: ${G.length} gerechten`);
    for (const g of G)
      for (const a of [{}, ...g.vragen.flatMap(v => v.opties.map(o => ({ [v.id]: o.id })))])
        for (const r of met(g.id, a).ingredienten) assert.doesNotMatch(r.replace(/vegetarische? \w+|vegan \w+/g, m => (d === "gluten" ? m : "")), re, `${d}: ${g.id}`);
  }
  run("dieetZetten([])");
});
