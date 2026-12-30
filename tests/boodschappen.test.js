// Tests voor boodschappen doen: winkels per lijstje, wat je per winkel kwijt bent, de afvinklijst in de winkel
// en het advies voor een extra winkel als iets er niet is.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const els = {},
  luister = [],
  meldingen = [];
const ctx = {
  PLAATSEN: lees("data/plaatsen.js").match(/`([\s\S]*)`/)[1],
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: {
    getElementById: id => (els[id] = els[id] || { dataset: {}, showModal() { this.open = true; }, close() { this.open = false; } }),
    addEventListener: (soort, f) => soort === "click" && luister.push(f),
    querySelector: () => null,
    querySelectorAll: () => [],
  },
  setTimeout() {},
  clearTimeout() {},
  geopend: [],
  spaarZet() {},
  tipsNaPlan() {},
  renderFav() {},
  isFav: () => false,
  prijsInfo: () => "",
  winkelmodus() {},
  wensTekenen() {},
  PROD: null,
  fetch: async () => ({ ok: false }),
  vakantiePlan: () => false,
  kaartKnop: () => "",
  gangKnop: () => "",
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "prijs", "plan", "tekeningen", "planscherm", "scherm", "later", "alternatief", "boodschappen", "plattegrond", "vergelijk", "schapprijs", "keuze", "varianten", "actiekeuze", "voeding"])
  vm.runInContext(lees(`js/${f}.js`), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);
ctx.meld = t => meldingen.push(t);
run("filiaalHtml = () => ''; toast = meld; bijOpen = c => geopend.push(c); gangSorteer = r => (r.forEach(x => (x.kop = AIS[x.a])), r)");
const plan = () => els.plan.innerHTML;
const tekst = h => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const tik = (data, c = "", actie = "") => {
  const b = { dataset: data };
  b.closest = s => (s === ".store" ? { dataset: { c } } : s === ".row" ? { dataset: { actie } } : Object.keys(data).some(k => s.includes(`[data-${k}]`)) ? b : null);
  luister.forEach(f => f({ target: b }));
};

const ACTIES = [
  ["Jumbo", "Jumbo kaas", "Stuk 500 gram", 4, 5],
  ["Aldi", "Aldi koffie", "Pak 500 gram", 3, 5],
  ["Dirk", "Dirk pindakaas", "Pot 350 gram", 1, 3],
];
function begin(lijst = ["kaas", "koffie", "pindakaas"], extra = "") {
  ctx.ACTIES = ACTIES;
  ctx.LIJST = lijst;
  run(`
    OFF = ACTIES.map(([w, n, f, p, o], i) => ({ w, n, f, p, o, d: "Actieprijs", a: "2000-01-01", b: "2999-01-01", c: cls(n), id: i, ch: norm(w), k: norm(w + " " + n + " " + f) }));
    OFF.forEach(o => (o.e = est(o)));
    build();
    WM = null; WTAB = null; PROD = null; SCHAPP = null;
    Object.assign(S, { town: "Utrecht", km: 25, mode: "fiets", vast: ["jumbo", "aldi"], ook: "", max: "0", stop: "1", doel: "", done: {}, weg: {}, merk: "", mee: [], kies: {}, land: "", lijsten: [], open: "" });
    S.list = LIJST.map(t => ({ t, q: 1, w: false }));
    ${extra}
    all();
  `);
}
const weg = (key, c, meer = {}) => {
  ctx.W = { d: run("TODAY"), c, k: "open", mis: [], bij: [c], ...meer };
  run(`S.weg[${JSON.stringify(key)}] = W; renderPlan()`);
};

test("winkels voor dit lijstje: alleen de gekozen winkels doen mee, het profiel blijft gelijk", () => {
  begin();
  assert.equal(els.meeKop.textContent, "Jumbo en Aldi");
  assert.equal((els.meeKeuze.innerHTML.match(/aria-pressed="true"/g) || []).length, 2);
  tik({ mee: "dirk" });
  tik({ mee: "jumbo" });
  assert.deepEqual([...run("S.mee")], ["aldi", "dirk"]);
  assert.deepEqual([...run("S.vast")], ["jumbo", "aldi"]);
  assert.deepEqual([...run("Object.keys(plan().N).sort()")], ["aldi", "dirk"]);
  assert.match(plan(), /data-c="dirk"/);
  assert.doesNotMatch(plan(), /Jumbo/);
  tik({ mee: "" });
  assert.deepEqual([...run("S.mee")], []);
  assert.match(plan(), /data-c="jumbo"/);
});

test("winkels voor dit lijstje: nooit nul winkels, en weer je vaste winkels betekent geen eigen keuze", () => {
  begin();
  tik({ mee: "jumbo" });
  tik({ mee: "aldi" });
  assert.deepEqual([...run("S.mee")], ["aldi"]);
  assert.equal(meldingen.pop(), "Kies minstens één winkel");
  tik({ mee: "jumbo" });
  assert.deepEqual([...run("S.mee")], []);
});

test("doen alle winkels in de buurt mee, dan kiest de eerste tik alleen die winkel", () => {
  begin(undefined, 'S.ook = "1";');
  assert.equal(els.meeKop.textContent, "Alle winkels in de buurt");
  tik({ mee: "aldi" });
  assert.deepEqual([...run("S.mee")], ["aldi"]);
  assert.deepEqual([...run("Object.keys(plan().N)")], ["aldi"]);
});

test("de winkelkeuze hoort bij het lijstje en blijft op het toestel", () => {
  begin(undefined, 'S.mee = ["aldi"]; S.lijsten = [{ ...LATERLEEG(), id: "x", naam: "Weg", dag: "", town: "", list: [] }];');
  run('laterWissel("x")');
  assert.deepEqual([...run("S.mee")], []);
  run('laterWissel("")');
  assert.deepEqual([...run("S.mee")], ["aldi"]);
  assert.doesNotMatch(lees("js/account.js"), /"mee"/);
});

test("kosten per winkel: actieprijs, gewone prijs met ≈, en onbekend telt niet mee", () => {
  begin(["kaas", "koffie", "melk", "kaarsen"], 'S.list[0].q = 2; PROD = { woorden: { jumbo: { melk: [1, "Jumbo melk 1 L", "1 L", 1.29] } } }; S.mee = ["jumbo", "aldi"];');
  const K = Object.fromEntries(run("(() => { const R = plan(); wegToepassen(R); return winkelKosten(R); })()").map(r => [r.c, r]));
  const basis = run("plan().best.basis"),
    ander = basis === "jumbo" ? "aldi" : "jumbo";
  const actie = { jumbo: 8, aldi: 3 };
  assert.equal(K[basis].som, actie[basis] + 1.29);
  assert.equal(K[basis].ca, true);
  assert.equal(K[basis].onb, 1);
  assert.equal(K[ander].som, actie[ander]);
  assert.equal(K[ander].ca, false);
  for (const h of [plan(), els.bonKosten.innerHTML]) {
    assert.match(tekst(h), /Samen ≈ €\s12,29/);
    assert.match(h, /Van 1 product weten we de prijs niet/);
  }
  run("S.list = []; all()");
  assert.equal(els.bonKosten.innerHTML, "");
});

test("in de winkel: alleen die winkel, wat je hebt staat apart, daarna door naar de volgende", () => {
  begin(["kaas", "koffie"], 'WM = "jumbo";');
  assert.match(plan(), /class="store wm-actief bs" data-c="jumbo"/);
  const vak = () => plan().slice(plan().indexOf("wm-actief"), plan().indexOf('<div class="planmeer"')).split('<div class="store')[0];
  assert.match(vak(), /Nog 1 product/);
  assert.match(vak(), /data-weg="kaas">Is er niet/);
  assert.match(vak(), /<details class="pg" data-pg="jumbo"[\s\S]*class="pgnr">1</); // de plattegrond is er juist in de winkel
  assert.doesNotMatch(vak().replace(/<svg[\s\S]*?<\/svg>/g, ""), /koffie|Klopt niet|alternatie|Kopieer/);
  run("S.done = { kaas: true }; renderPlan()");
  assert.match(vak(), /Alles is afgevinkt/);
  assert.match(vak(), /In je kar \(1\)[\s\S]*data-k="kaas" checked/);
  assert.match(vak(), /data-bsnaar="aldi">Door naar Aldi \(1\)/);
});

test("kiezen waar je heen gaat: elke winkel met aantal en bedrag; bij één winkel meteen door", () => {
  begin(["kaas", "koffie"]);
  tik({ bood: "1" });
  assert.equal(els.boodDlg.open, true);
  assert.match(tekst(els.boodKeuze.innerHTML), /Jumbo 1 product, [\d,]+ (km|m) €\s4,00/);
  tik({ bsnaar: "aldi" });
  assert.equal(els.boodDlg.open, false);
  assert.equal(ctx.geopend.pop(), "aldi");
  begin(["kaas"]);
  tik({ bood: "1" });
  assert.equal(els.boodDlg.open, false);
  assert.equal(ctx.geopend.pop(), "jumbo");
});

test("is er niet: advies voor een derde winkel met een goede actie, en pas in het plan als je dat kiest", () => {
  begin(["kaas", "pindakaas"], 'S.vast = ["jumbo"];');
  assert.doesNotMatch(plan(), /Dirk/); // zolang alles er is, blijft het bij je eigen winkels
  weg("pindakaas", "jumbo");
  assert.match(tekst(plan()), /Tip: in de actie bij Dirk Dirk pindakaas .* Extra winkel · .* scheelt ongeveer €\s2,00/);
  const i = run("KEUS.findIndex(k => k.x)");
  tik({ keus: String(i) }, "jumbo");
  assert.match(plan(), /data-c="dirk"/);
  assert.equal(run("(() => { const R = plan(); wegToepassen(R); return R.best.pick[1].n; })()"), "Dirk pindakaas");
  // Ook daar niet: dan blijft het product bij Dirk openstaan, zonder dezelfde tip opnieuw.
  tik({ weg: "pindakaas" }, "dirk", run("actieKey(OFF[2])"));
  assert.match(plan(), /Niet aanwezig bij Dirk/);
  assert.doesNotMatch(plan(), /Tip: in de actie bij Dirk/);
});

test("is er niet: een klein voordeel is geen extra winkel waard als het ook op je route kan", () => {
  begin(["kaas", "koffie", "pindakaas"], 'OFF[2].e.sav = 0.5; PROD = { woorden: { aldi: { pindakaas: [1, "Pindakaas 350 gram", "350 gram", 1.5] } } };');
  weg("pindakaas", "jumbo");
  assert.match(tekst(plan()), /Haal het bij Aldi Pindakaas 350 gram, gewone prijs ongeveer €\s1,50 Daar kom je toch nog/);
  assert.doesNotMatch(plan(), /Tip: in de actie/);
  // Ben je bij Aldi al klaar, dan stuurt de app je er niet naar terug.
  run("S.done = { koffie: true }; renderPlan()");
  assert.doesNotMatch(plan(), /Haal het bij Aldi/);
  assert.match(plan(), /Tip: in de actie bij Dirk/);
});

// Gewone prijzen: eieren zijn bij Aldi goedkoper dan bij AH, melk bij AH.
const GEWOON = `PROD = { woorden: { "albert heijn": { eieren: [1, "AH Scharreleieren", "12 stuks", 3.39], melk: [2, "AH Halfvolle melk", "1 l", 0.8] } } };
  SCHAPP = { op: {}, ook: {}, woorden: { eieren: { aldi: [["Scharreleieren", "12 stuks", 3.29]], jumbo: [["Scharreleieren", "12 stuks", 3.6]] }, melk: { aldi: [["Halfvolle melk", "1 l", 0.89]] } } };`;
const waar = () => [...run("(() => { const R = plan(); wegToepassen(R); return R.best.waar; })()")];

test("geen acties: het lijstje gaat naar de eigen winkel waar het gewoon het goedkoopst is", () => {
  for (const vast of ['["albert heijn", "aldi"]', '["aldi", "albert heijn"]', '["lidl", "albert heijn", "aldi"]'])
    for (const doel of ["", "deal", "balans"]) {
      begin(["eieren"], `${GEWOON} S.vast = ${vast}; S.doel = "${doel}";`);
      assert.deepEqual(waar(), ["aldi"], vast + doel);
    }
  begin(["eieren"], `${GEWOON} S.vast = ["albert heijn"]; S.doel = "deal";`);
  assert.deepEqual(waar(), ["albert heijn"]); // Aldi is niet gekozen
});

test("kom je toch bij twee winkels, dan haal je een product zonder actie waar het goedkoopst is", () => {
  begin(["kaas", "koffie", "eieren"], GEWOON);
  assert.deepEqual(waar(), ["jumbo", "aldi", "aldi"]);
  assert.match(plan(), /1 product heeft nu geen actie bij je vaste winkels: die haal je bij Aldi\./);
});

test("een gewone prijs is geen reden voor een extra winkel, wel voor een regel op het lijstje", () => {
  begin(["kaas", "eieren"], `${GEWOON} S.doel = "deal";`);
  assert.deepEqual(waar(), ["jumbo", "jumbo"]);
  assert.match(tekst(run('(() => { const R = plan(); return lijstPrijs(R.its[1], null, "jumbo"); })()')), /goedkoper ≈ €\s3,29 bij Aldi/);
});
