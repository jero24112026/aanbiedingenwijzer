// Tests voor de klantenkaart: streepjescodes, opslag en de koppeling met de pagina.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const opslag = {},
  luister = {},
  elementen = {};
const element = id => ({ addEventListener(soort, f) { if (id === "kaartDlg" && soort === "click") luister.klik = f; }, close() { this.open = false; }, showModal() { this.open = true; } });
const ctx = {
  PLAATSEN: "Utrecht,52.09,5.12,4",
  localStorage: {
    getItem: k => (k in opslag ? opslag[k] : null),
    setItem: (k, v) => (opslag[k] = v),
    removeItem: k => delete opslag[k],
  },
  document: {
    getElementById: id => (elementen[id] = elementen[id] || element(id)),
    addEventListener: (soort, f) => (luister[soort] = f),
    querySelector: () => (elementen.kaartDlg.open ? elementen.kaartDlg : null),
  },
  setTimeout: f => f(),
};
vm.createContext(ctx);
for (const f of ["basis", "winkels", "status", "kaartscan", "klantenkaart"])
  vm.runInContext(lees(`js/${f}.js`), ctx, { filename: `js/${f}.js` });
const run = code => vm.runInContext(code, ctx);

// Vinkt het laatste product van een winkel af; de andere vakjes staan in `rest`.
function vinkAf(c, rest = [true]) {
  elementen.kaartDlg.open = false;
  const vak = { checked: true, matches: () => true };
  const st = { isConnected: true, dataset: { c }, querySelectorAll: () => [vak, ...rest.map(checked => ({ checked }))] };
  vak.closest = () => st;
  luister.change({ target: vak });
  return elementen.kaartDlg.open;
}

test("EAN-13: controlecijfer en strepen", () => {
  assert.equal(run('eanGeldig("4006381333931")'), true);
  assert.equal(run('eanGeldig("4006381333932")'), false);
  const b = run('ean13("4006381333931")');
  assert.equal([...b].reduce((a, c) => a + +c, 0), 95);
});

test("Code 128: elk teken is 11 breed, met controlegetal", () => {
  assert.equal(run("C128.length"), 106);
  assert.ok(run('C128.every(p => [...p].reduce((a, c) => a + +c, 0) === 11)'));
  assert.equal(run("new Set(C128).size"), 106);
  assert.equal(run('code128("1234").length'), 6 * 4 + 7);
  assert.equal(run('code128("123").length'), 6 * 5 + 7);
});

// Tekent een streepjescode als RGBA-beeld, met ruis en onscherpte, eventueel op zijn kop of een kwartslag gedraaid.
function beeld(breedtes, { schaal = 2.6, ruis = 20, kop = false, staand = false } = {}) {
  const strepen = [...breedtes].map(Number),
    lang = Math.round((strepen.reduce((a, b) => a + b, 0) + 40) * schaal),
    hoog = 60,
    lijn = new Float32Array(lang).fill(230);
  let x = 20 * schaal;
  strepen.forEach((b, i) => {
    if (i % 2 === 0) for (let p = Math.round(x); p < Math.round(x + b * schaal); p++) lijn[p] = 40;
    x += b * schaal;
  });
  const zacht = lijn.map((v, i) => ((lijn[i - 1] ?? v) + 2 * v + (lijn[i + 1] ?? v)) / 4 - (i / lang) * 30);
  if (kop) zacht.reverse();
  const w = staand ? hoog : lang,
    h = staand ? lang : hoog,
    d = new Uint8ClampedArray(w * h * 4);
  let zaad = 1;
  for (let r = 0; r < h; r++)
    for (let k = 0; k < w; k++) {
      zaad = (zaad * 16807) % 2147483647;
      const v = zacht[staand ? r : k] + (zaad / 2147483647 - 0.5) * ruis;
      d.set([v, v, v, 255], (r * w + k) * 4);
    }
  Object.assign(ctx, { d, w, h });
  const uit = run("leesBeeld(d, w, h)");
  return uit && { ...uit };
}

test("een gescande kaart wordt gelezen en precies zo nagetekend", () => {
  for (const [nr, soort, maak] of [
    ["4006381333931", "ean", "ean13"],
    ["12345678", "128", "code128"],
    ["AB-1234x", "128", "code128"],
    ["4006381333931", "128", "code128"], // geldig als EAN, maar op de kaart staat Code 128
  ]) {
    const b = run(`${maak}("${nr}")`);
    for (const o of [{}, { schaal: 2, ruis: 5 }, { kop: true }, { staand: true }, { schaal: 6, ruis: 40 }])
      assert.deepEqual(beeld(b, o), { nr, soort }, JSON.stringify([nr, soort, o]));
  }
  assert.notEqual(run('streepjes("4006381333931", "ean")'), run('streepjes("4006381333931", "128")'));
});

test("een beeld zonder leesbare code levert niets op", () => {
  assert.equal(beeld("1".repeat(95)), null);
  assert.equal(beeld(run('ean13("4006381333932")')), null); // fout controlecijfer
  assert.equal(beeld("3"), null);
});

test("overnemen: scannen, schermafdruk kiezen of typen", () => {
  run('kaartOpen("albert heijn", true)');
  const h = elementen.kaartInhoud.innerHTML;
  for (const s of ['data-kaartdoe="scan"', 'id="kaartFoto"', 'id="kaartNr"']) assert.ok(h.includes(s), s);
  assert.doesNotMatch(lees("js/kaartscan.js"), /fetch|XMLHttp|sendBeacon/);
});

test("camera: geen toestemming geeft uitleg, en na sluiten gaat hij weer uit", async () => {
  const wacht = () => new Promise(r => setImmediate(r));
  ctx.navigator = { mediaDevices: { getUserMedia: async () => { throw new Error("NotAllowedError"); } } };
  run('kaartOpen("albert heijn", true); kaartScan()');
  await wacht();
  assert.match(elementen.kaartFout.textContent, /camera kan niet/);

  let gestopt = 0,
    geef;
  const stream = { getTracks: () => [{ stop: () => gestopt++ }] };
  ctx.navigator.mediaDevices.getUserMedia = () => new Promise(r => (geef = r));
  run("kaartScan(); cameraUit()"); // gesloten voordat er toestemming was
  geef(stream);
  await wacht();
  assert.equal(gestopt, 1);
  assert.equal(run("camera"), null);
});

test("de kaart komt vanzelf als alles van de winkel is afgevinkt", () => {
  run('kaartBewaar("albert heijn", { nr: "4006381333931" })');
  assert.equal(vinkAf("albert heijn", [true, false]), false);
  assert.equal(vinkAf("albert heijn"), true);
  assert.match(elementen.kaartInhoud.innerHTML, /Bonuskaart[\s\S]*<svg/);
});

test("zonder kaart vraagt de app er één keer om, en niet bij Aldi", () => {
  assert.equal(vinkAf("jumbo"), true);
  assert.match(elementen.kaartInhoud.innerHTML, /toevoegen/);
  assert.equal(vinkAf("jumbo"), false);
  assert.equal(vinkAf("aldi"), false);
  assert.equal(run('kaartKnop("aldi")'), "");
  run('kaartBewaar("etos", { geen: 1 })');
  assert.equal(vinkAf("etos"), false);
});

test("geen kaart: uitleg en een link naar de winkel, daarna invullen", () => {
  const doe = d => luister.klik({ target: { closest: () => ({ dataset: { kaartdoe: d } }) } });
  const h = () => elementen.kaartInhoud.innerHTML;
  run('kaartBewaar("jumbo", null); kaartOpen("jumbo")');
  assert.match(h(), /toevoegen/);
  doe("geen");
  assert.match(h(), /Nog geen Extra[\s\S]*href="https:\/\/www\.jumbo\.com\/extras" target="_blank" rel="noopener noreferrer"/);
  assert.equal(elementen.kaartDlg.open, true);
  doe("aanvraag"); // de website opent; terug in de app staat het invullen klaar
  assert.match(h(), /toevoegen[\s\S]*id="kaartNr"/);
  doe("geen"); // de tweede keer gewoon dicht
  assert.equal(elementen.kaartDlg.open, false);
  assert.equal(run('kaartLees("jumbo").geen'), 1);
});

test("Lidl Plus: alleen onthouden dat je het hebt, geen code bewaren", () => {
  const doe = d => luister.klik({ target: { closest: () => ({ dataset: { kaartdoe: d } }) } });
  assert.equal(vinkAf("lidl"), true);
  assert.match(elementen.kaartInhoud.innerHTML, /Nog geen Lidl Plus/);
  assert.doesNotMatch(elementen.kaartInhoud.innerHTML, /kaartNr|kaartFoto/);
  doe("app");
  assert.match(elementen.kaartInhoud.innerHTML, /coupons/);
  assert.equal(run('JSON.stringify(kaartLees("lidl"))'), '{"app":1}');
  doe("geen");
  assert.equal(elementen.kaartDlg.open, false);
  assert.equal(vinkAf("lidl"), false);
});

test("mijn klantenkaarten: de bekende kaarten van je vaste winkels, en wat je zelf toevoegde", () => {
  delete opslag["aanbiedingenwijzer.kaarten"];
  run('S.vast = ["jumbo", "aldi", "lidl"]; kaartBewaar("lidl", { app: 1 }); kaartBewaar("jumbo", null); kaartBewaar("etos", { nr: "12345678" })');
  assert.equal(run("kaartWinkels().join()"), "jumbo,lidl,etos");
  const h = run("kaartRijen()");
  assert.match(h, /Nog niet ingevuld[\s\S]*data-geen="1"/);
  assert.match(h, /In de app van Lidl/);
  run('kaartBewaar("lidl", null)');
  assert.match(run("kaartRijen()"), /data-kaart="lidl" data-app="1">Ik heb hem/);
  run('S.vast = ["aldi"]; kaartBewaar("lidl", null); kaartBewaar("etos", null)');
  assert.equal(run("kaartRijen()"), "");
});

test("kaarten blijven op het toestel en worden mee gewist", () => {
  run('kaartBewaar("albert heijn", { nr: "4006381333931" })');
  assert.ok("aanbiedingenwijzer.kaarten" in opslag);
  assert.doesNotMatch(lees("js/account.js") + lees("js/profiel.js"), /kaarten|kaartLees/);
  run('kaartBewaar("albert heijn", null)');
  assert.equal(run('kaartLees("albert heijn")'), undefined);
});

test("de pagina heeft de knoppen en het venster", () => {
  for (const id of ["kaartDlg", "kaartInhoud", "kaartSluit", "wmKaart"]) assert.ok(lees("index.html").includes(`id="${id}"`));
  assert.match(lees("js/scherm.js"), /kaartKnop\(c\)/);
});
