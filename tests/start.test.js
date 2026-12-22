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

test("groothandels: prijs met btw groot, zonder btw klein, en eerlijk vergeleken per kilo", async () => {
  const a = await app(v2({ town: "Utrecht", km: 25, pas: ["hanos"], vast: ["albert heijn"], max: "1", stop: "0", list: [{ t: "kaas", q: 1, w: false }] }));
  a.run(`
    PROD = { woorden: { "albert heijn": { kaas: [1, "AH Kaas", "500 g", 5] } }, acties: {} };
    FIL = { winkels: { ...FIL.winkels, hanos: [[52.09, 5.12]] } };
    const maakGh = (n, f, p, x) => ({ w: "Hanos", n, f, d: "Folderprijs", p, x, a: "2000-01-01", b: "2999-01-01", c: "boodschappen", ch: "hanos", k: norm("Hanos " + n) });
    ALLES = [maakGh("Goudse kaas", "Stuk 1 kilo", 10.9, 10)];
    pasZet(["hanos"]);
  `);
  // 10,90 per kilo met btw is duurder dan 10,00 bij de supermarkt: geen reden om te gaan.
  assert.equal(a.run('plan().best.mem.includes("hanos")'), false);
  assert.match(a.run("exBtw(OFF[0])"), /10,00 excl\. btw/);
  a.run('ALLES[0].x = 8; ALLES[0].p = 8.72; pasZet(["hanos"])');
  assert.equal(a.run('plan().best.mem.includes("hanos")'), true);
  assert.equal(a.run("plan().best.pick[0].e.sav"), 0.64); // (10 - 8,72) per kilo, over 500 gram
  assert.match(a.els.plan.innerHTML, /<b>€\s8,72<\/b><small class="exbtw">€\s8,00 excl\. btw/);
  // Met een onderneming telt de prijs zonder btw, maar 8,72 blijft het bedrag dat je afrekent.
  a.run('ALLES[0].x = 9.5; ALLES[0].p = 10.36; pasZet(["hanos"])');
  assert.equal(a.run('plan().best.mem.includes("hanos")'), false);
  a.run('pasZet(["hanos", "zaak"])');
  assert.equal(a.run("S.zaak && plan().best.pick[0].e.sav"), 0.25);
  assert.match(a.els.plan.innerHTML, /<b>€\s10,36<\/b>/);
  // Te ver weg: niet in het plan, wel de afstand bij Winkels.
  a.run('FIL.winkels.hanos = [[53.2, 6.56]]; pasZet(["hanos", "zaak"]); tab("winkels")');
  assert.equal(a.run('plan().best.mem.includes("hanos")'), false);
  assert.match(a.els.wlijst.innerHTML, /Hanos<\/b><small>[^<]*verder dan je reisafstand/);
  assert.equal(a.run('INST_VELDEN.includes("zaak")'), false);
  a.klaar();
});

test("groothandels: inhoud van verpakkingen", async () => {
  const a = await app();
  const i = f => JSON.stringify(a.run(`(x => x && [+x.v.toFixed(3), x.u])(inhoudGroot(${JSON.stringify(f)}))`));
  assert.equal(i("Doos 12 zakken - 120 gram"), '[1.44,"kg"]');
  assert.equal(i("2 trays van 6 x 1 liter"), '[12,"liter"]');
  assert.equal(i("Tray 24 PET flesjes - 50 cl"), '[12,"liter"]');
  assert.equal(i("per kilo (Circa 1800 gram)"), '[1,"kg"]');
  assert.equal(i("pot 1.700 ml"), '[1.7,"liter"]');
  assert.equal(i("Pak 24 rollen"), '[24,"stuk"]');
  for (const f of ["Pak 2 x 110-140 gram", "2 flacons à 110 scoops", "Bak", ""]) assert.equal(i(f), "null", f);
  a.klaar();
});

test("groothandels: een ander product met hetzelfde woord telt niet mee", async () => {
  const a = await app();
  assert.equal(a.run('anderProduct("aardbeien", "Bonne Maman Confituren Aardbeien")'), true);
  assert.equal(a.run('anderProduct("kaas", "Te Voert Mini kroketten Kaas")'), true);
  assert.equal(a.run('anderProduct("koffiebonen", "Cafe Riche Koffiebonen")'), false);
  assert.equal(a.run('anderProduct("tomatensoep", "Knorr Tomatensoep")'), false);
  a.klaar();
});
