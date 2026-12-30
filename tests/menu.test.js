// Keuzemenu's: elke knop opent een bestaand menu, en wat van een scherm naar een menu ging is nog te vinden.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const html = lees("index.html");
const menu = id => (html.match(new RegExp(`<dialog id="${id}"[\\s\\S]*?</dialog>`)) || [""])[0];

test("elke menuknop opent een bestaand menu, en elk menu heeft een knop", () => {
  const knoppen = [...html.matchAll(/data-menu="(\w+)"/g)].map(m => m[1]).sort(),
    menus = [...html.matchAll(/<dialog id="(\w+)" class="dlg dagdlg menu"/g)].map(m => m[1]).sort();
  assert.deepEqual(knoppen, menus);
  for (const id of menus) {
    assert.ok(lees("js/menu.js").includes(`"${id}"`), `${id} staat niet in MENUS`);
    assert.match(menu(id), /aria-label="Sluiten"/);
  }
});

test("de keuzes staan in het menu van hun eigen scherm", () => {
  for (const [id, delen] of Object.entries({
    menuApp: ['data-naar="reis"', 'data-naar="winkels"', 'data-naar="app"', 'id="menuTour"'],
    menuLijst: ['id="bestelKnop"', 'id="laterKnop"', 'id="clear"'],
    menuEten: ['data-klap="#gerZoek"', 'data-klap="#weekplan .wpinst"'],
    menuAanb: ['id="cats"'],
    menuPlan: ['id="bijKnop"', 'id="bijAan"', 'id="land"'],
  }))
    for (const d of delen) assert.ok(menu(id).includes(d), `${d} hoort in ${id}`);
  assert.ok(html.includes('id="gerZoek"') && lees("js/weekplan.js").includes('class="wpinst"'));
});

test("elke regel in een menu heeft een pictogram dat bestaat", () => {
  const regels = [...html.matchAll(/<button class="mrij"[^>]*>/g)].map(m => (m[0].match(/data-ic="(\w+)"/) || [])[1]);
  assert.ok(regels.length > 5);
  for (const r of regels) assert.match(lees("js/menu.js"), new RegExp(`^  ${r}: "M`, "m"));
});

test("de schermen staan onderin in de volgorde waarin je ze gebruikt", () => {
  assert.deepEqual([...html.matchAll(/role="tab" id="tab\w+" data-t="(\w+)"/g)].map(m => m[1]), ["lijst", "eten", "aanb", "winkels"]);
});

test("een tik sluit eerst het menu en doet dan pas de keuze", () => {
  const gedaan = [],
    els = {},
    doc = [];
  const el = id => (els[id] = els[id] || {
    luister: {}, addEventListener(s, f, eerst) { this.luister[s] = { f, eerst }; }, close: () => gedaan.push("dicht " + id), showModal: () => gedaan.push("open " + id),
    getBoundingClientRect: () => ({ left: 0, top: 400, right: 390, bottom: 844 }),
  });
  const uitklap = { open: false, scrollIntoView: () => gedaan.push("in beeld") };
  const ctx = {
    $: el, tab: t => gedaan.push("tab " + t), profielTab: t => gedaan.push("deel " + t), scrollTo() {}, rustig: () => true,
    rondleiding: () => gedaan.push("rondleiding"),
    document: { addEventListener: (s, f) => doc.push(f), querySelectorAll: () => [], querySelector: k => (k === "#gerZoek" ? uitklap : null) },
  };
  vm.createContext(ctx);
  vm.runInContext(lees("js/menu.js"), ctx);
  const { f, eerst } = els.menuApp.luister.click;
  assert.equal(eerst, true);
  const tik = dataset => { const b = { dataset }; return { target: { closest: () => b } }; };
  doc[0](tik({ menu: "menuApp" }));
  f(tik({}));
  doc[0](tik({ naar: "winkels" }));
  doc[0](tik({ klap: "#gerZoek" }));
  doc[0](tik({ klap: "#bestaatniet" }));
  assert.deepEqual(gedaan, ["open menuApp", "dicht menuApp", "tab profiel", "deel winkels", "in beeld"]);
  assert.equal(uitklap.open, true);
  // Naast het menu tikken sluit het, op de rand van het menu zelf niet.
  gedaan.length = 0;
  const D = els.menuApp;
  D.closest = () => null;
  f({ target: D, clientX: 100, clientY: 500 });
  assert.deepEqual(gedaan, []);
  f({ target: D, clientX: 100, clientY: 100 });
  assert.deepEqual(gedaan, ["dicht menuApp"]);
});
