// Tests voor het lijstje van de winkel waar je bent: filiaal herkennen, keuze en terugkerende vraag.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

// Drie winkels op een kluitje, één verderop. `plan`: aantal open producten per winkel.
function app({ plan, opslag = {}, plek = [52.09, 5.12], acc = 20, fout = null }) {
  const el = {},
    toasts = [],
    luister = {};
  const maak = id => ({
    id, hidden: true, checked: false, innerHTML: "", textContent: "",
    addEventListener(s, f) { this["on" + s] = f; },
    showModal() { this.open = true; },
    close() { this.open = false; },
    querySelectorAll() { return [...this.innerHTML.matchAll(/data-bij="([^"]+)"/g)].map(m => ({ dataset: { bij: m[1] } })); },
  });
  const $ = id => (el[id] = el[id] || maak(id));
  const ctx = {
    PLAATSEN: "Utrecht,52.09,5.12,4",
    localStorage: { getItem: k => opslag[k] ?? null, setItem: (k, v) => (opslag[k] = v), removeItem: k => delete opslag[k] },
    navigator: {
      geolocation: {
        getCurrentPosition: (ok, nee) =>
          fout ? nee({ code: fout }) : ok({ coords: { latitude: ctx.plek[0], longitude: ctx.plek[1], accuracy: acc } }),
      },
    },
    document: {
      visibilityState: "visible",
      getElementById: $,
      addEventListener: (s, f) => (luister[s] = f),
      querySelector: () => Object.values(el).find(e => e.open) || null,
      querySelectorAll: () =>
        Object.entries(ctx.plan).map(([c, n]) => ({
          dataset: { c },
          querySelectorAll: () => [{ checked: true }, ...Array(n).fill({ checked: false })],
        })),
    },
    plan, plek, tab() {}, toast: t => toasts.push(t),
  };
  vm.createContext(ctx);
  for (const f of ["basis", "winkels", "status"]) vm.runInContext(lees(`js/${f}.js`), ctx);
  vm.runInContext(
    `let WM = null; const winkelmodus = c => (WM = c); OFF = [{ w: "Jumbo" }];
     FIL = { winkels: { "albert heijn": [[52.09, 5.12]], kruidvat: [[52.0905, 5.12]], lidl: [[52.0902, 5.1203]], jumbo: [[52.12, 5.12]] } };
     build();`,
    ctx,
  );
  vm.runInContext(lees("js/bijwinkel.js"), ctx, { filename: "js/bijwinkel.js" });
  const run = c => vm.runInContext(c, ctx);
  return {
    ctx, run, el, toasts, opslag, luister,
    keuzes: () => (el.bijDlg && el.bijDlg.open ? $("bijKeuze").querySelectorAll().map(b => b.dataset.bij) : null),
    kies: c => $("bijKeuze").onclick({ target: { closest: () => ({ dataset: { bij: c } }) } }),
    klaar: () => run("{ const c = WM; winkelmodus(null); bijNaWinkel(c); }"),
    wm: () => run("WM"),
  };
}

test("alleen echte filialen dichtbij tellen mee, dichtstbijzijnde eerst", () => {
  const a = app({ plan: {} });
  assert.deepEqual([...a.run("winkelsHier(52.09, 5.12, 20)")], ["albert heijn", "lidl", "kruidvat"]);
  assert.deepEqual([...a.run("winkelsHier(52.12, 5.12, 20)")], ["jumbo"]);
  assert.ok(a.run("BR.some(b => !b.echt)"));
  assert.equal(a.run("BR.filter(b => !b.echt).some(b => winkelsHier(b.la, b.lo, 0).includes(b.c) && !BR.some(x => x.echt && x.c === b.c))"), false);
});

test("één winkel met een lijst: die gaat meteen open", () => {
  const a = app({ plan: { "albert heijn": 3, jumbo: 2, kruidvat: 0 } });
  a.el.bijKnop.onclick();
  assert.equal(a.wm(), "albert heijn");
  assert.equal(a.keuzes(), null);
});

test("meer winkels: kiezen, en na Klaar komt de vraag terug met wat over is", () => {
  const a = app({ plan: { "albert heijn": 3, kruidvat: 1, lidl: 2, jumbo: 2 } });
  a.el.bijKnop.onclick();
  assert.deepEqual(a.keuzes(), ["albert heijn", "lidl", "kruidvat"]);
  a.kies("lidl");
  assert.equal(a.wm(), "lidl");
  a.klaar();
  assert.deepEqual(a.keuzes(), ["albert heijn", "kruidvat"]);
  a.kies("albert heijn");
  a.klaar();
  assert.deepEqual(a.keuzes(), ["kruidvat"]);
  assert.match(a.el.bijTitel.textContent, /Ook nog naar Kruidvat/);
  a.kies("kruidvat");
  a.klaar();
  assert.equal(a.keuzes(), null);
  assert.equal(a.wm(), null);
});

test("vanzelf: alleen als het aan staat, en na opnieuw laden verder in de gekozen winkel", () => {
  const plan = { "albert heijn": 3, kruidvat: 1 };
  const uit = app({ plan });
  uit.run("bijAuto()");
  assert.equal(uit.keuzes(), null);

  const a = app({ plan, opslag: { "aanbiedingenwijzer.bijwinkel": '{"aan":true}' } });
  a.luister.visibilitychange();
  assert.deepEqual(a.keuzes(), ["albert heijn", "kruidvat"]);
  a.kies("kruidvat");
  const b = app({ plan, opslag: a.opslag });
  b.run("bijAuto()");
  assert.equal(b.wm(), "kruidvat");
});

test("Nu niet: vanzelf niet opnieuw vragen, met de knop wel", () => {
  const plan = { "albert heijn": 3, kruidvat: 1 };
  const a = app({ plan, opslag: { "aanbiedingenwijzer.bijwinkel": '{"aan":true}' } });
  a.run("bijAuto()");
  a.el.bijNiet.onclick();
  a.run("bijLaatst = 0; bijAuto()");
  assert.equal(a.keuzes(), null);
  a.el.bijKnop.onclick();
  assert.deepEqual(a.keuzes(), ["albert heijn", "kruidvat"]);
});

test("thuis even kijken telt niet als afgesloten", () => {
  const a = app({ plan: { "albert heijn": 3 }, plek: [52.2, 5.3], opslag: { "aanbiedingenwijzer.bijwinkel": '{"aan":true}' } });
  a.run('winkelmodus("albert heijn")');
  a.klaar();
  a.ctx.plek = [52.09, 5.12];
  a.run("bijAuto()");
  assert.equal(a.wm(), "albert heijn");
});

test("geen toestemming of een onnauwkeurige locatie: uitleg en geen lijst", () => {
  const a = app({ plan: { "albert heijn": 1 }, fout: 1, opslag: { "aanbiedingenwijzer.bijwinkel": '{"aan":true}' } });
  a.run("bijAuto()");
  assert.equal(a.el.bijAan.checked, false);
  assert.equal(a.toasts.length, 1);
  const b = app({ plan: { "albert heijn": 1 }, acc: 3000 });
  b.el.bijKnop.onclick();
  assert.equal(b.wm(), null);
  assert.match(b.toasts[0], /onnauwkeurig/);
});

test("de locatie wordt niet bewaard en de code verstuurt niets", () => {
  const a = app({ plan: { "albert heijn": 1 } });
  a.el.bijKnop.onclick();
  assert.doesNotMatch(JSON.stringify(a.opslag), /52\.|5\.12/);
  assert.doesNotMatch(lees("js/bijwinkel.js"), /fetch|XMLHttp|sendBeacon/);
});

test("Klaar in de winkelmodus is gekoppeld", () => {
  assert.match(lees("js/extra.js"), /bijNaWinkel\(c\)/);
  assert.match(lees("js/app.js"), /bijAuto\(\)/);
});
