// Tests voor Prijs vergelijken: inhoud, schapkaartje lezen en eerlijk vergelijken.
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
  document: { getElementById: () => ({}), addEventListener() {} },
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "zoeken", "prijs", "plan", "alternatief", "vergelijk"]) vm.runInContext(lees(`js/${f}.js`), ctx, { filename: `js/${f}.js` });
const run = (code, x) => {
  ctx.x = x;
  return JSON.parse(JSON.stringify(vm.runInContext(code, ctx) ?? null));
};
const hoeveel = (t, d = "", s = "") => run("hoeveel(...x)", [t, d, s]);

test("inhoud: gewicht, liters, rollen, wasbeurten en multipacks", () => {
  assert.deepEqual(hoeveel("Pak 500 gram"), { v: 500, u: "g" });
  assert.deepEqual(hoeveel("1,5 l"), { v: 1500, u: "ml" });
  assert.deepEqual(hoeveel("6x330 ml"), { v: 1980, u: "ml" });
  assert.deepEqual(hoeveel("tray van 6 blikjes à 33 cl"), { v: 1980, u: "ml" });
  assert.deepEqual(hoeveel("4-laags toiletpapier 18 rollen"), { v: 18, u: "st" });
  assert.deepEqual(hoeveel("PLUS Toiletpapier 4-laags Per 12 st"), { v: 12, u: "st" });
  assert.deepEqual(hoeveel("toiletpapier 4-laags 12=18 rollen"), { v: 18, u: "st", telt: 12 });
  assert.deepEqual(hoeveel("Wasmiddel 40 Wasbeurten 2200 ml"), { v: 40, u: "was" });
  assert.deepEqual(hoeveel("los per kilo"), { v: 1000, u: "g" });
});

test("inhoud: bij twijfel niets", () => {
  for (const t of ["100-150 g", "Fles 1 of 1.25 liter", "60-77 wasbeurten", "Pods 44, poeder 40 of vloeibaar 50 wasbeurten", "3 flessen à 750 ml", "70 x 23 cm", "per pak", ""]) assert.equal(hoeveel(t), null, t);
  assert.deepEqual(hoeveel("3 flessen à 750 ml", "3 voor 10,00"), { v: 750, u: "ml" });
});

const kaartje = t => run("leesKaartje(x, ['toiletpapier', 'kaas', 'cola', 'wasmiddel'])", t);
test("schapkaartje: product, prijs en inhoud, niet de prijs per rol of kilo", () => {
  const a = kaartje("AH Toiletpapier 2-laags\n16=24 rollen\nprijs per stuk 0.41\n6.49");
  assert.deepEqual([a.t, a.prijs, a.inhoud, a.laag, a.onzeker], ["toiletpapier", 6.49, "16=24 rollen", 2, false]);
  const b = kaartje("Goudse jong belegen kaas\n400 g\nper kg 12.48\n4.99\n21-12-2026");
  assert.deepEqual([b.t, b.prijs, b.inhoud], ["kaas", 4.99, "400 g"]);
});
test("schapkaartje: leesfout, kleine centen en 2 voor", () => {
  const a = kaartje("Page Tolletpapier\n8 rollen\n6 79");
  assert.deepEqual([a.t, a.prijs, a.inhoud], ["toiletpapier", 6.79, "8 rollen"]);
  assert.equal(kaartje("Coca-Cola\n1.5 l\nvan 2.65\n2 voor 4.00").prijs, 2);
  assert.equal(kaartje("Zeldzaam ding").onzeker, true);
  assert.equal(kaartje("Zeldzaam ding").prijs, null);
});

test("schapkaartje: een verkeerd gelezen prijs valt op", () => {
  const k = (...t) => run("leesKaartje(x[0], ['toiletpapier'], x.slice(1))", t);
  const kop = "Toiletpapier\n12=18 rollen\n";
  const a = k(kop + "prijs per stuk 0,67\n1.99", "7.99", "7.99");
  assert.deepEqual([a.prijs, a.zeker], [7.99, true]); // 12 x 0,67
  assert.equal(k(kop + "1.99", "7.99", "7.99").zeker, false);
  assert.equal(k(kop + "7.99").zeker, false); // één keer gelezen, niets om mee te controleren
  assert.equal(k(kop + "7.99", "7.99").zeker, true);
});

const zet = l => {
  ctx.lijst = l.map(([w, n, f, p]) => ({ w, n, f, p, d: "Actieprijs", c: "huishouden" }));
  run(`OFF = lijst.map(o => ({ ...o, a: TODAY, b: TODAY, ch: norm(o.w), k: norm(o.w + " " + o.n + " " + o.f), e: { p: o.p } })); build(); 0`);
};
const verg = x => run("vergelijk(x, Object.fromEntries(CH.map(c => [c.id, { d: 1 }])))", x);
test("vergelijken gaat per rol en niet per pak", () => {
  zet([
    ["Aldi", "4-laags toiletpapier", "18 rollen", 5.99],
    ["Plus", "PLUS Toiletpapier 4-laags", "Per 6 st", 3.5],
    ["Dirk", "Page vochtig toiletpapier", "Pak 38 stuks", 0.99],
    ["Hoogvliet", "Toiletpapier 2-laags", "24 rollen", 4],
    ["Jumbo", "Page toiletpapier", "", 4],
  ]);
  const r = verg({ t: "toiletpapier", prijs: 6.49, inhoud: "16 rollen", laag: 4, winkel: "albert heijn" });
  assert.equal(r.eenheid, "rol");
  assert.equal(r.uitslag.goedkoper, true);
  assert.equal(r.uitslag.r.a.ch, "aldi"); // het pak van Plus is goedkoper, maar per rol niet
  assert.equal(r.uitslag.scheelt, 1.17);
  assert.deepEqual(r.winkels.map(w => w.a.ch), ["aldi", "plus", "hoogvliet"]); // 2-laags achteraan, vochtig hoort er niet bij
  assert.equal(r.winkels[2].anders, true);
  assert.deepEqual(r.los.map(w => w.a.ch), ["jumbo"]); // inhoud onbekend
  assert.ok(r.onbekend.includes("lidl") && !r.onbekend.includes("albert heijn"));
});
test("geen prijs ingevuld, of al de laagste", () => {
  assert.equal(verg({ t: "toiletpapier", prijs: null, inhoud: "", winkel: "" }).uitslag, null);
  assert.equal(verg({ t: "toiletpapier", prijs: 4, inhoud: "16 rollen", laag: 4, winkel: "" }).uitslag.goedkoper, false);
});

test("schapprijzen: per winkel de voordeligste, met de zoekregels van de app", () => {
  const { maak, regel } = require("../scripts/schapprijzen.js");
  const d = maak([
    { n: "aldi", d: [{ n: "Toiletpapier 3-laags", s: "8 rollen", p: 2.99 }, { n: "Toiletpapier 4-laags", s: "18 rollen", p: 5.99 }, { n: "Vochtig toiletpapier", s: "60 stuks", p: 0.89 }] },
    { n: "picnic", d: [{ n: "Toiletpapier", s: "8 rollen", p: 1 }] },
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(d.woorden.toiletpapier)), { aldi: [["Toiletpapier 4-laags", "18 rollen", 5.99], ["Toiletpapier 3-laags", "8 rollen", 2.99]] });
  assert.equal(d.ook["wc papier"], "toiletpapier");
  const terug = JSON.parse(regel({ op: { aldi: "2026-12-23" }, ...d }));
  assert.deepEqual(terug.woorden, JSON.parse(JSON.stringify(d.woorden)));
  ctx.s = terug;
  run("SCHAPP = s; OFF = []; 0");
  assert.equal(verg({ t: "wc papier", prijs: 8, inhoud: "16 rollen", winkel: "" }).uitslag.r.a.ch, "aldi");
});

test("schapprijzen: smaak is geen product, en jong is nog geen kaas", () => {
  const { maak } = require("../scripts/schapprijzen.js");
  const d = maak([{ n: "ah", d: [{ n: "AH Bruisend mineraalwater citroen", s: "1,5 l", p: 1.19 }, { n: "AH Citroenen", s: "500 g", p: 1.29 }, { n: "Jonge jenever", s: "1 l", p: 14.99 }, { n: "Goudse jong 48+ stuk", s: "900 g", p: 7.48 }, { n: "AH Roomboter spritsen", s: "400 g", p: 2.69 }, { n: "AH Roomboter ongezouten", s: "250 g", p: 2.49 }] }]).woorden;
  assert.deepEqual(d.citroenen["albert heijn"].map(x => x[0]), ["AH Citroenen"]);
  assert.deepEqual(d["jonge kaas"]["albert heijn"].map(x => x[0]), ["Goudse jong 48+ stuk"]);
  assert.deepEqual(d.boter["albert heijn"].map(x => x[0]), ["AH Roomboter ongezouten"]);
});
test("schapprijzen: Aldi-pagina lezen, en een winkel die wegvalt houdt zijn oude prijzen", () => {
  const { aldiPagina, samen } = require("../scripts/schapprijzen.js");
  const hits = [{ name: "3-laags toiletpapier", salesUnit: "12 rollen", currentPrice: { priceValue: 3.59 } }];
  const data = { props: { pageProps: { algoliaState: { initialResults: { x: { results: [{ hits }] } } } } } };
  assert.deepEqual(aldiPagina(`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script>`), [{ n: "3-laags toiletpapier", s: "12 rollen", p: 3.59 }]);
  const oud = { op: { aldi: "2026-12-16", plus: "2026-12-16" }, woorden: { melk: { aldi: [["Melk", "1 l", 1]], plus: [["Melk", "1 l", 2]] } } };
  const { d, gemist } = samen(oud, { woorden: { melk: { plus: [["Melk", "1 l", 3]] } }, ook: {} }, "2026-12-23");
  assert.deepEqual([gemist, d.op], [["aldi"], { aldi: "2026-12-16", plus: "2026-12-23" }]);
  assert.deepEqual(d.woorden.melk, { plus: [["Melk", "1 l", 3]], aldi: [["Melk", "1 l", 1]] });
});

test("snelknop en venster staan in de pagina", () => {
  const html = lees("index.html"),
    v = html.slice(html.indexOf('id="vergDlg"'));
  assert.ok(html.indexOf('id="vergKnop"') < html.indexOf("</nav>"));
  assert.match(html.slice(html.indexOf('id="wmBar"'), html.indexOf("<header>")), /id="wmVerg"/);
  assert.ok(v.indexOf("fotolet") < v.indexOf('id="vergCamera"'));
  assert.match(v, /id="vergCamera" accept="image\/\*" capture="environment"/);
});

test("schapprijzen: een winkel die uit staat, gaat eruit", () => {
  const { zonder } = require("../scripts/schapprijzen.js");
  const d = { op: { aldi: "2026-12-20", plus: "2026-12-20" }, ook: { "wc papier": "toiletpapier", peen: "wortel" }, woorden: { toiletpapier: { aldi: [["a", "", 1]] }, wortel: { aldi: [["b", "", 1]], plus: [["c", "", 1]] } } };
  assert.deepEqual(zonder(d, new Set(["aldi"])), { op: { plus: "2026-12-20" }, ook: { peen: "wortel" }, woorden: { wortel: { plus: [["c", "", 1]] } } });
});
