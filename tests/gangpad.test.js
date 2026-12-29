// Tests voor het gangpad per winkel: kiezen, onthouden per filiaal, sorteren en weghalen.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

function app(opslag = {}) {
  const el = {},
    toasts = [];
  const $ = id =>
    (el[id] = el[id] || {
      id, value: "", innerHTML: "", textContent: "", checked: false, hidden: false,
      addEventListener() {}, showModal() { this.open = true; }, close() { this.open = false; },
    });
  const ctx = {
    PLAATSEN: "Utrecht,52.09,5.12,4\nZwolle,52.51,6.09,3",
    localStorage: { getItem: k => opslag[k] ?? null, setItem: (k, v) => (opslag[k] = v), removeItem: k => delete opslag[k] },
    navigator: {},
    document: { getElementById: $, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] },
    toast: (t, terug) => toasts.push({ t, terug }), renderPlan() {}, WM: null,
  };
  vm.createContext(ctx);
  for (const f of ["basis", "winkels", "status", "plan"]) vm.runInContext(lees(`js/${f}.js`), ctx);
  vm.runInContext(
    `FIL = { winkels: { "albert heijn": [[52.09, 5.12], [52.11, 5.12], [52.51, 6.09]], jumbo: [[52.092, 5.12]] } };
     build();
     S.list = ["Hagelslag", "Appels", "Koffie", "Cola"].map(t => ({ t, q: 1 }));
     const lijst = c => gangSorteer(S.list.map(it => ({ x: { it }, a: aisle({ it }) })), c, route()).map(r => r.kop + ": " + r.x.it.t).join(", ");`,
    ctx,
  );
  for (const f of ["bijwinkel", "gangpad", "plattegrond"]) vm.runInContext(lees(`js/${f}.js`), ctx, { filename: f });
  const run = c => vm.runInContext(c, ctx);
  return {
    el, toasts, opslag, run,
    kies(key, afd, c, v, heleAfdeling) {
      run(`gangOpen("${key}", "${afd}", "${c}")`);
      $("gangAfd").checked = !!heleAfdeling;
      run(`gangZet(${JSON.stringify(v)})`);
    },
  };
}
const LOS = "Groente & fruit: Appels, Ontbijt, koffie & thee: Hagelslag, Ontbijt, koffie & thee: Koffie, Frisdrank, bier & wijn: Cola";

test("zonder gekozen gangpad blijft de lijst op afdeling staan", () => {
  assert.equal(app().run('lijst("albert heijn")'), LOS);
});

test("gangpaden komen op nummer, de rest houdt zijn plek in de looproute", () => {
  const a = app();
  a.kies("hagelslag", "ontbijt", "albert heijn", "10");
  a.kies("cola", "dranken", "albert heijn", "gangpad 9");
  assert.equal(a.run('lijst("albert heijn")'), "Groente & fruit: Appels, Gangpad 9: Cola, Ontbijt, koffie & thee: Koffie, Gangpad 10: Hagelslag");
  assert.equal(a.run('lijst("jumbo")'), LOS, "een andere winkel verandert niet mee");
});

test("een hele afdeling in één keer, en een product dat ergens anders ligt", () => {
  const a = app();
  a.kies("koffie", "ontbijt", "albert heijn", "4", true);
  a.kies("hagelslag", "ontbijt", "albert heijn", "achterin");
  assert.equal(a.run('lijst("albert heijn")'), "Groente & fruit: Appels, Gangpad 4: Koffie, Achterin: Hagelslag, Frisdrank, bier & wijn: Cola");
  a.kies("hagelslag", "ontbijt", "albert heijn", "");
  assert.match(a.run('lijst("albert heijn")'), /Gangpad 4: Hagelslag, Gangpad 4: Koffie/);
  a.kies("hagelslag", "ontbijt", "albert heijn", "");
  assert.equal(a.run('lijst("albert heijn")'), LOS);
});

test("per filiaal onthouden, ook na opnieuw openen en bij het filiaal waar je staat", () => {
  const a = app();
  a.kies("cola", "dranken", "albert heijn", "3");
  const b = app(a.opslag);
  assert.match(b.run('lijst("albert heijn")'), /Gangpad 3: Cola/);
  b.run('S.town = "Zwolle"');
  assert.equal(b.run('lijst("albert heijn")'), LOS);
  b.run('S.town = "Utrecht"; HIER = { c: ["albert heijn"], f: filialenHier(52.11, 5.12, 10), t: Date.now() }');
  assert.equal(b.run('lijst("albert heijn")'), LOS);
  b.kies("cola", "dranken", "albert heijn", "8");
  assert.match(b.el.gangWaar.textContent, /waar je nu bent/);
  b.run("HIER = null");
  assert.match(b.run('lijst("albert heijn")'), /Gangpad 3: Cola/);
});

test("ongedaan maken, andere winkel kiezen in het venster en opslag die Wis mijn gegevens meeneemt", () => {
  const a = app();
  a.kies("cola", "dranken", "albert heijn", "3");
  a.toasts.at(-1).terug();
  assert.equal(a.run('lijst("albert heijn")'), LOS);
  a.run('S.vast = ["albert heijn", "jumbo"]; gangOpen("cola", "dranken", "albert heijn")');
  assert.match(a.el.gangWinkel.innerHTML, /value="jumbo"/);
  a.el.gangWinkel.value = "jumbo";
  a.el.gangWinkel.onchange();
  a.el.gangNrs.onclick({ target: { closest: () => ({ dataset: { gangnr: "6" } }) } });
  assert.match(a.run('lijst("jumbo")'), /Gangpad 6: Cola/);
  assert.equal(a.run('lijst("albert heijn")'), LOS);
  assert.ok(Object.keys(a.opslag).every(k => k.startsWith("aanbiedingenwijzer.")));
});

test("het gangpad gaat nooit mee met een account, en tekst wordt veilig getoond", () => {
  const a = app();
  a.kies("cola", "dranken", "albert heijn", "<b>x</b>");
  assert.ok(!JSON.stringify(a.run("S")).includes("<b>"));
  assert.match(lees("js/scherm.js"), /esc\(kop\)/);
  assert.match(a.run('gangKnop("cola", "dranken", "albert heijn")'), /Gangpad wijzigen/);
});
