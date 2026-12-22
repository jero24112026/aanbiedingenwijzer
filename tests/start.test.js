// Start de hele app met alle scripts en de echte gegevens, in een nagebootste pagina. Vangt fouten tussen
// onderdelen onderling, die de tests per onderdeel niet zien.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const html = lees("index.html");
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));

async function app(opslag = {}) {
  const els = {},
    fouten = [];
  const maak = (id = "") => ({
    id, innerHTML: "", textContent: "", value: "", hidden: /^(welkom|tour)$/.test(id), checked: false, open: false,
    dataset: {}, style: { setProperty() {} }, children: [], isConnected: true,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, removeAttribute() {}, append() {}, remove() {},
    focus() {}, scrollIntoView() {}, querySelector: () => maak(), querySelectorAll: () => [], closest: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }),
    showModal() { this.open = true; },
    close() { this.open = false; },
  });
  const ctx = {
    console, URL, URLSearchParams, Event, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0,
    requestAnimationFrame() {}, scrollTo() {}, innerWidth: 390, innerHeight: 844, addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: true, addEventListener() {} }),
    location: { protocol: "http:", hash: "", search: "", pathname: "/", origin: "http://localhost", reload() {} },
    history: { replaceState() {} },
    navigator: {},
    localStorage: {
      getItem: k => opslag[k] ?? null, setItem: (k, v) => (opslag[k] = v), removeItem: k => delete opslag[k],
    },
    document: {
      visibilityState: "visible", body: maak("body"), documentElement: maak("html"), createElement: () => maak(),
      getElementById: id => (ids.has(id) ? (els[id] = els[id] || maak(id)) : null),
      addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    },
    fetch: async url => ({ ok: true, json: async () => JSON.parse(lees(url)) }),
  };
  ctx.window = ctx.self = ctx;
  vm.createContext(ctx);
  const fout = e => fouten.push(e);
  process.on("unhandledRejection", fout);
  for (const s of scripts) vm.runInContext(lees(s), ctx, { filename: s });
  const wacht = () => new Promise(r => setTimeout(r, 50));
  await wacht();
  return { els, opslag, run: c => vm.runInContext(c, ctx), wacht, klaar() {
    process.off("unhandledRejection", fout);
    assert.deepEqual(fouten, []);
  } };
}
const v2 = s => ({
  "aanbiedingenwijzer.welkom": "1",
  "aanbiedingenwijzer.rondleiding": '{"klaar":true}',
  "aanbiedingenwijzer.v2": JSON.stringify(s),
});

test("de app start bij een nieuwe gebruiker en tekent het plan", async () => {
  const a = await app();
  assert.equal(a.els.welkom.hidden, false);
  assert.match(a.els.plan.innerHTML, /class="store"/);
  assert.match(a.els.src.textContent, /echte folderacties van \d+ winkels/);
  a.klaar();
});

test("een bestaande gebruiker houdt lijstje en vaste winkel", async () => {
  const a = await app(v2({ town: "Assen", vast: "jumbo", list: [{ t: "melk", q: 2, w: true }] }));
  assert.deepEqual([...a.run("S.vast")], ["jumbo"]);
  assert.equal(a.run("S.town + S.list[0].t + S.list[0].q"), "Assenmelk2");
  assert.match(a.els.plan.innerHTML, /melk × 2/);
  a.klaar();
});

test("elk tabblad, winkelmodus, klantenkaart, bestellen en vakantiestand openen na elkaar", async () => {
  const a = await app(v2({ vast: ["jumbo", "lidl"] }));
  for (const t of ["aanb", "winkels", "profiel", "lijst"]) a.run(`tab("${t}")`);
  assert.equal((a.els.wlijst.innerHTML.match(/✓ Vaste winkel/g) || []).length, 2);
  assert.match(a.els.plan.innerHTML, /data-kaart="jumbo"/);
  assert.match(a.els.plan.innerHTML, /data-weg="/);
  await a.run('winkelmodus("jumbo")');
  a.els.wmUit.onclick();
  a.run('kaartOpen("jumbo")');
  assert.match(a.els.kaartInhoud.innerHTML, /Extra&#39;s-pas|Extra's-pas/);
  await a.els.bestelKnop.onclick();
  assert.equal(a.run("BW"), "jumbo"); // de eerste vaste winkel met een webwinkel
  assert.match(a.els.bestelInhoud.innerHTML, /Geschat totaal/);
  a.run('landKiezen("fr")');
  await a.wacht();
  assert.match(a.els.plan.innerHTML, /Je lijstje in Frankrijk/);
  a.run('landKiezen("")');
  assert.match(a.els.plan.innerHTML, /Waar haal je wat/);
  a.klaar();
});

test("groothandels: de pasvraag komt na het welkomstscherm en is later te wijzigen", async () => {
  const a = await app();
  assert.ok(!a.els.pasDlg || !a.els.pasDlg.open);
  a.els.welkomStart.onclick();
  assert.equal(a.els.pasDlg.open, true);
  assert.match(a.els.pasKeuze.innerHTML, /Makro[\s\S]*Sligro[\s\S]*Hanos/);
  a.els.pasKlaar.onclick(); // niets aangevinkt
  assert.equal(a.els.pasDlg.open, false);
  assert.deepEqual([...a.run("S.pas")], []);
  assert.equal(a.run('METPAS.some(c => CHM[c])'), false);
  a.run('pasZet(["makro"])');
  assert.equal(a.run('!!CHM.makro && !CHM.sligro'), true);
  assert.match(a.els.pas.innerHTML, /value="makro" checked/);
  assert.equal(JSON.parse(a.opslag["aanbiedingenwijzer.v2"]).pas[0], "makro");
  a.klaar();
});

test("groothandels: acties en vaste winkel tellen alleen mee met pas", async () => {
  const a = await app(v2({ town: "Utrecht", km: 25, pas: ["makro"], vast: ["makro", "jumbo"], chain: "makro" }));
  assert.ok(!a.els.pasDlg || !a.els.pasDlg.open); // al beantwoord
  a.run(`
    FIL = { winkels: { ...FIL.winkels, makro: [[52.09, 5.12]], sligro: [[52.09, 5.12]] } };
    for (const w of ["Makro", "Sligro"])
      ALLES.push({ w, n: "Koffie", f: "1 kg", d: "Actieprijs", p: 5, o: 9, a: "2000-01-01", b: "2999-01-01", c: "dranken", ch: norm(w), k: norm(w + " koffie") });
    pasZet(["makro"]);
  `);
  assert.deepEqual([...a.run("S.vast")], ["makro", "jumbo"]);
  assert.equal(a.run('OFF.some(o => o.ch === "makro") && !OFF.some(o => o.ch === "sligro")'), true);
  assert.equal(a.run('"makro" in near(false) && !("sligro" in near(true))'), true);
  assert.equal(a.run("OFF.every((o, i) => o.id === i)"), true);
  a.run("pasZet([])");
  assert.deepEqual([...a.run("S.vast")], ["jumbo"]);
  assert.equal(a.run("S.chain"), "");
  assert.equal(a.run('OFF.some(o => o.ch === "makro") || "makro" in near(true)'), false);
  a.klaar();
});

test("groothandels: de passen gaan niet naar de server", async () => {
  const a = await app();
  assert.equal(a.run('INST_VELDEN.includes("pas")'), false);
  a.klaar();
});
