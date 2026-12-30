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
ids.add("undo"); ids.add("vrTown"); // maakt toast() zelf aan

async function app(opslag = {}, data = {}) {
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
    requestAnimationFrame() {}, scrollTo() {}, innerWidth: 390, innerHeight: 844, addEventListener() {},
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
      addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    },
    fetch: async url => ({ ok: true, json: async () => data[url] || JSON.parse(lees(url)) }),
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
const LIJST = ["melk", "kaas", "koffie", "wasmiddel", "shampoo", "kattensnoepjes"].map(t => ({ t, q: 1, w: true }));
const v2 = s => ({
  "aanbiedingenwijzer.welkom": "1",
  "aanbiedingenwijzer.rondleiding": '{"klaar":true}',
  "aanbiedingenwijzer.v2": JSON.stringify({ list: LIJST, ...s }),
});

test("de app start bij een nieuwe gebruiker en tekent het plan", async () => {
  const a = await app();
  assert.equal(a.els.welkom.hidden, false);
  assert.match(a.els.items.innerHTML, /Je lijstje is nog leeg/);
  assert.match(a.els.favLijst.innerHTML, /data-favadd="melk"/);
  a.run('addT("melk")');
  assert.match(a.els.plan.innerHTML, /class="store"/);
  assert.match(a.els.plan.innerHTML, /data-gang="melk"[^>]*>Gangpad kiezen/);
  assert.match(a.els.plan.innerHTML, /data-pg="albert heijn"[\s\S]*<span class="pgnr">1<\/span>Zuivel/);
  assert.match(a.els.plan.innerHTML, /<select data-fil="albert heijn">/);
  assert.match(a.els.src.textContent, /echte folderacties van \d+ winkels/);
  a.klaar();
});

test("producten zonder actie krijgen een gewone prijs, en de melding noemt de prijs", async () => {
  const a = await app(v2({}), { "data/offers.json": { offers: [{ w: "Jumbo", n: "Pindakaas", f: "Pot 350 gram", d: "Actieprijs", o: 3, p: 2, a: "2000-01-01", b: "2999-01-01" }] } });
  a.run('addT("melk")');
  assert.match(a.els.plan.innerHTML, /melk × 2[\s\S]*?<div class="price"><b>≈ €/);
  assert.match(a.els.toast.innerHTML, /melk staat op je lijstje: ongeveer €\s\d+,\d\d bij /);
  a.run('addT("pindakaas")');
  assert.match(a.els.toast.innerHTML, /in de aanbieding bij Jumbo voor €\s2,00/);
  a.klaar();
});

test("een bestaande gebruiker houdt lijstje en vaste winkel", async () => {
  const a = await app(v2({ town: "Assen", vast: "jumbo", list: [{ t: "melk", q: 2, w: true }] }));
  assert.deepEqual([...a.run("S.vast")], ["jumbo"]);
  assert.equal(a.run("S.town + S.list[0].t + S.list[0].q"), "Assenmelk2");
  assert.match(a.els.plan.innerHTML, /melk × 2/);
  a.klaar();
});

test("profiel: één tabblad tegelijk, en de voettekst alleen bij App", async () => {
  const a = await app(v2({}));
  const dicht = () => ["pfReis", "pfWinkels", "pfApp", "voet"].filter(id => a.els[id].hidden).join(" ");
  a.run('tab("profiel")');
  assert.equal(dicht(), "pfWinkels pfApp voet");
  a.run('profielTab("winkels")');
  assert.match(a.els.mijnKaarten.innerHTML, /data-kaart="|geen klantenkaart/);
  assert.equal(dicht(), "pfReis pfApp voet");
  a.run('profielTab("app")');
  assert.equal(dicht(), "pfReis pfWinkels");
  a.run('profielTab("reis"); tab("lijst")');
  for (const t of ["lijst", "eten", "winkels", "aanb"]) {
    a.run(`profielTab("app"); tab("${t}")`);
    assert.equal(a.els.voet.hidden, true, t);
  }
  a.klaar();
});

test("elk tabblad, winkelmodus, klantenkaart, bestellen en vakantiestand openen na elkaar", async () => {
  const a = await app(v2({ vast: ["jumbo", "lidl"] }));
  for (const t of ["eten", "aanb", "winkels", "profiel", "lijst"]) a.run(`tab("${t}")`);
  a.run('tab("profiel"); profielTab("winkels")');
  assert.equal((a.els.wlijst.innerHTML.match(/✓ Vaste winkel/g) || []).length, 2);
  a.run('S.vast = ["jumbo"]; all()'); // de lijst volgt een keuze in het uitklapmenu
  assert.equal((a.els.wlijst.innerHTML.match(/✓ Vaste winkel/g) || []).length, 1);
  a.run('S.vast = ["jumbo", "lidl"]; all()');
  assert.match(a.els.plan.innerHTML, /data-kaart="jumbo"/);
  assert.match(a.els.plan.innerHTML, /data-weg="/);
  await a.run('winkelmodus("jumbo")');
  assert.match(a.els.wmKaart.innerHTML, /Extra/);
  assert.equal(a.els.wmKaart.hidden, false);
  assert.match(a.els.plan.innerHTML, /class="store wm-actief bs" data-c="jumbo"/);
  a.els.wmUit.onclick();
  a.run("$(\"boodDlg\"); boodOpen()");
  assert.equal(a.run('!!WM || $("boodDlg").open'), true); // één winkel: meteen open, anders eerst kiezen
  a.els.boodSluit.onclick();
  await a.run("winkelmodus(null)");
  assert.equal(a.els.mee.hidden, false);
  assert.match(a.els.bonKosten.innerHTML, /Ongeveer te betalen/);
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

test("weekplanner: week voorstellen en op het lijstje zetten met de echte gerechten", async () => {
  const a = await app(v2({}));
  a.run('tab("eten")');
  await a.wacht();
  assert.match(a.els.weekplan.innerHTML, /Stel mijn week voor/);
  a.run('Object.assign(WP, { wens: "2x vis, pasta", dagen: wpDagen(TODAY) }); wpKnop("maak")');
  assert.equal(a.run("WP.dagen.filter(d => d.id).length"), 7);
  assert.equal(a.run('WP.dagen.filter(d => d.wens === "vis").length'), 2);
  assert.match(a.els.weekplan.innerHTML, /Zet de week op mijn lijstje/);
  a.run('S.list = []; wpKnop("lijst")');
  await a.wacht();
  assert.equal(a.els.huisDlg.open, true);
  a.els.huisSluit.onclick(); // annuleren: niets op het lijstje, de knop blijft
  assert.match(a.els.weekplan.innerHTML, /Zet de week op mijn lijstje/);
  a.run('wpKnop("lijst")');
  await a.wacht();
  a.run("{ const l = IH.p; ihToevoegen(l); ihSluit(l); }");
  assert.ok(a.run("S.list.length") > 15);
  assert.equal(a.run("new Set(S.list.map(i => norm(i.t))).size === S.list.length"), true);
  assert.match(a.els.weekplan.innerHTML, /Deze week staat op je lijstje/);
  assert.ok(a.run("gerechtHistorie().length") >= 7);
  a.run('wpKnop("ander", 0)');
  assert.match(a.els.weekplan.innerHTML, /Zet 1 nieuwe dag op mijn lijstje/);
  a.klaar();
});

test("receptregels: de pop-up vraagt wat er in huis is en de rest komt op het lijstje", async () => {
  const a = await app(v2({ list: [{ t: "zout", q: 1, w: true }] }));
  const klaar = a.run('inHuisVragen(["500 g gehakt", "1 el kaneel", "snufje zout", "3 kiwano"], { titel: "Test" })');
  await a.wacht();
  assert.equal(a.els.huisDlg.open, true);
  assert.match(a.els.huisInhoud.innerHTML, /Voorraadkast[\s\S]*kaneelpoeder/);
  a.run("IH.p[1].huis = true; { const l = IH.p.filter(p => !p.huis); ihToevoegen(l); ihSluit(l); }");
  assert.equal((await klaar).length, 3);
  assert.equal(a.run('S.list.map(i => i.t + i.q).join()'), "zout1,gehakt1,kiwano3");
  const nee = a.run('inHuisVragen(["1 ui"])');
  await a.wacht();
  a.els.huisSluit.onclick();
  assert.equal(await nee, false);
  a.klaar();
});

test("een geplakt lijstje gaat via dezelfde pop-up", async () => {
  const a = await app(v2({ list: [] }));
  a.run('$("bulkIn").value = "2 bosui\\nkattenbrokken"');
  a.els.receptLees.onclick();
  await a.wacht();
  assert.equal(a.run('IH.p.map(p => p.q + p.t).join()'), "1bosui,1kattenbrokken");
  a.klaar();
});

test("een gerecht komt via \"Wat heb je al in huis?\" op het lijstje en in de historie", async () => {
  const a = await app(v2({ list: [] }));
  a.run('tab("eten")');
  await a.wacht();
  assert.match(a.els.gerChips.innerHTML, /data-gchip="Bbq"/);
  a.run('gerOpen = { id: "bbqpizza", a: {} }; gerOpLijst()');
  await a.wacht();
  assert.match(a.els.huisInhoud.innerHTML, /houtskool/i);
  a.run("{ const l = IH.p.filter(p => !/houtskool/i.test(p.t)); ihToevoegen(l); ihSluit(l); }");
  await a.wacht();
  assert.ok(a.run("S.list.some(i => /mozzarella/i.test(i.t)) && !S.list.some(i => /houtskool/i.test(i.t))"));
  assert.equal(a.run("gerechtHistorie()[0].id + gerechtHistorie()[0].k"), "bbqpizzatrue");
  a.klaar();
});

test("handschrift: eerst de melding, met een vinkje om hem niet meer te tonen", async () => {
  const a = await app(v2({ list: [] }));
  assert.equal(a.els.handKnop.hidden, true); // uit zolang er geen adres is
  a.run("globalThis.verstuurd = []; handLees = f => verstuurd.push(f);");
  a.run('handKies("een")');
  assert.equal(a.els.handDlg.open, true);
  assert.equal(a.run("verstuurd.length"), 0);
  a.els.handNee.onclick();
  a.run('handKies("twee"); $("handNiet").checked = true');
  a.els.handJa.onclick();
  a.run('handKies("drie")');
  assert.equal(a.run("verstuurd.join()"), "twee,drie");
  assert.equal(a.els.handDlg.open, false);
  a.klaar();
});

test("vragenlijst: na het welkomstscherm, met controle per vraag, en daarna geen rondleiding", async () => {
  const a = await app();
  a.els.welkomStart.onclick();
  assert.equal(a.els.vragenDlg.open, true);
  a.run('$("vrTown").value = "Nergenshuizen"');
  a.els.vrVerder.onclick();
  assert.match(a.els.vrFout.textContent, /woonplaats/);
  a.run('$("vrTown").value = "assen"');
  a.els.vrVerder.onclick();
  assert.equal(a.run("S.town"), "Assen");
  assert.match(a.els.vrInhoud.innerHTML, /data-vrw="jumbo" aria-pressed="false"/);
  a.els.vrVerder.onclick();
  assert.match(a.els.vrFout.textContent, /minstens één winkel/);
  a.els.vrInhoud.querySelectorAll = () => [{ dataset: { vrw: "jumbo" } }, { dataset: { vrw: "lidl" } }];
  a.els.vrVerder.onclick();
  assert.deepEqual([...a.run("S.vast")], ["jumbo", "lidl"]);
  assert.match(a.els.vrTel.textContent, /3 van 9/);
  assert.match(a.els.vrInhoud.innerHTML, /data-kaart="jumbo"[\s\S]*data-kaart="lidl"/);
  a.els.vrVerder.onclick();
  assert.doesNotMatch(a.els.vrInhoud.innerHTML, /parkeren/);
  a.run('S.mode = "auto"; vrTeken()');
  assert.match(a.els.vrInhoud.innerHTML, /Betaald parkeren vermijden/);
  a.els.vrVerder.onclick();
  a.els.vrVerder.onclick();
  assert.match(a.els.vrInhoud.innerHTML, /doel\|balans" aria-pressed="true"/);
  a.els.vrVerder.onclick();
  assert.match(a.els.vrInhoud.innerHTML, /data-vrd="wo"/);
  a.els.vrVerder.onclick();
  a.run("vrPersonen(1)");
  assert.match(a.els.vrInhoud.innerHTML, /data-vre="gluten"/);
  a.els.vrVerder.onclick();
  assert.match(a.els.vrInhoud.innerHTML, /A-merk/);
  a.els.vrVerder.onclick();
  assert.equal(a.els.vragenDlg.open, false);
  assert.equal(a.run("GERO.personen + WP.personen"), 6);
  assert.equal(a.run('$("tour").hidden'), true);
  assert.equal(JSON.parse(a.opslag["aanbiedingenwijzer.v2"]).doel, "balans");
  a.klaar();
});

test("vragenlijst overslaan kan meteen; een bestaande gebruiker krijgt hem niet vanzelf", async () => {
  const a = await app();
  a.els.welkomStart.onclick();
  a.els.vrOver.onclick();
  assert.equal(a.els.vragenDlg.open, false);
  a.klaar();
  const b = await app(v2({ vast: ["jumbo"], max: "2" }));
  assert.ok(!b.els.vragenDlg.open);
  assert.equal(b.run("S.doel || ''"), "");
  b.els.vragenOpnieuw.onclick();
  assert.match(b.els.vrInhoud.innerHTML, /value="Utrecht"/);
  b.klaar();
});

test("lijstje: extra keuzes klappen open, vaak gekocht komt terug als knopje, het voordeel staat op de knop", async () => {
  const a = await app(v2({}));
  assert.doesNotMatch(a.els.items.innerHTML, /data-w="/);
  a.run('LOPEN = "melk"; renderList()');
  assert.equal((a.els.items.innerHTML.match(/data-w="/g) || []).length, 1);
  assert.match(a.els.naarBedrag.textContent, /€.*voordeel/);
  a.run('addT("Hagelslag"); addT("hagelslag"); lijstWeg(S.list.length - 1)');
  assert.match(a.els.favLijst.innerHTML, /data-favadd="hagelslag"/);
  assert.equal(a.els.favKop.textContent, "Koop je vaak");
  a.run("S.list = []; S.vaak = {}; renderList()");
  assert.equal(a.els.favKop.textContent, "Om te beginnen");
  assert.equal(a.els.naarBedrag.textContent, "");
  a.klaar();
});

test("lijstje: tekst plakken opent het vak, een foto van de camera gaat naar het leesprogramma op het toestel", async () => {
  const a = await app(v2({}));
  a.els.plakKnop.onclick();
  assert.equal(a.els.bulk.open, true);
  a.els.plakKnop.onclick();
  assert.equal(a.els.bulk.open, false);
  a.run("globalThis.gelezen = []; receptFoto = l => gelezen.push(...l);");
  a.els.cameraFoto.onchange({ target: { files: ["foto"], value: "x" } });
  assert.equal(a.run("gelezen.join()"), "foto");
  a.klaar();
});

test("lijstje: de naam van de actie staat er pas als je het product aantikt", async () => {
  const a = await app(v2({ list: [{ t: "melk", q: 1, w: true }] }));
  const rij = open => a.run(`(() => {
    const el = { dataset: { wi: "0" }, innerHTML: "" }, oud = document.querySelectorAll;
    document.querySelectorAll = () => [el];
    LOPEN = "${open}";
    const o = OFF.find(isNow);
    lijstWinkels({ its: [{ it: S.list[0] }], best: { pick: [o], waar: [o.ch] } });
    document.querySelectorAll = oud;
    return [el.innerHTML.includes(esc(actieNaam(o))), el.innerHTML.includes("data-klopt"), el.innerHTML.includes("wchip")].join();
  })()`);
  assert.equal(rij(""), "false,false,true");
  assert.equal(rij("melk"), "true,true,true");
  assert.equal(a.els.clear.hidden, false);
  a.run("S.list = []; renderList()");
  assert.equal(a.els.clear.hidden, true);
  a.klaar();
});

test("lijstje: de naam van een product aanpassen, met aantal en al", async () => {
  const a = await app(v2({ list: [{ t: "roomboter", q: 3, w: false }, { t: "kaas", q: 1, w: true }, { t: "melk", q: 2, w: true }] }));
  const lijst = () => a.run('S.list.map(i => i.t + i.q + i.w).join("|")');
  assert.doesNotMatch(a.els.items.innerHTML, /data-naamvorm/); // dicht: geen invoerveld in beeld
  a.run('LOPEN = "roomboter"; renderList()');
  assert.match(a.els.items.innerHTML, /data-naamvorm="0"><input name="naam" value="roomboter"/);
  // De keuze van de vorige keer maakt er niet weer roomboter van.
  a.run('KEUZES = { boter: { l: "roomboter", e: [] } }; naamWijzig(0, " boter ")');
  assert.equal(lijst(), "boter3false|kaas1true|melk2true");
  assert.equal(JSON.parse(a.opslag["aanbiedingenwijzer.v2"]).list[0].t, "boter");
  assert.doesNotMatch(a.els.items.innerHTML, /data-naamvorm/);
  a.els.undo.onclick();
  assert.equal(lijst(), "roomboter3false|kaas1true|melk2true");
  // Leeg of hetzelfde verandert niets; alleen een hoofdletter wel.
  a.run('naamWijzig(0, "  "); naamWijzig(1, "kaas"); naamWijzig(2, "Melk")');
  assert.equal(lijst(), "roomboter3false|kaas1true|Melk2true");
  // Staat het er al, dan tellen de aantallen op, en het oude vinkje gaat eraf.
  a.run('S.done = { kaas: true }; naamWijzig(2, "kaas")');
  assert.equal(lijst(), "roomboter3false|kaas3true");
  assert.equal(a.run("S.done.kaas"), undefined);
  a.els.undo.onclick();
  assert.equal(lijst(), "roomboter3false|kaas1true|Melk2true");
  assert.equal(a.run("S.done.kaas"), true);
  a.klaar();
});

test("kassabon: elk product heeft een kruisje, en dat haalt alleen dat product eraf", async () => {
  const a = await app(v2({}));
  assert.equal((a.els.items.innerHTML.match(/data-x="/g) || []).length, LIJST.length);
  assert.match(a.els.items.innerHTML, /class="prs price" data-pi="0"/);
  assert.match(a.els.bonKop.textContent, /^6 producten, /);
  a.run("lijstWeg(1)");
  assert.equal(a.run('S.list.map(i => i.t).join()'), "melk,koffie,wasmiddel,shampoo,kattensnoepjes");
  assert.match(a.els.bonKop.textContent, /^5 producten, /);
  a.klaar();
});

test("plan: drie keuzes met opbrengst op de tab Plan, en wisselen verandert het aantal winkels", async () => {
  const a = await app(v2({ vast: ["jumbo", "lidl"], doel: "snel" }));
  assert.doesNotMatch(a.els.plan.innerHTML, /data-doel/); // pas rekenen als je ernaar kijkt
  a.run('tab("winkels")');
  assert.equal((a.els.plan.innerHTML.match(/data-doel=/g) || []).length, 3);
  assert.match(a.els.plan.innerHTML, /data-doel="snel" aria-pressed="true"/);
  assert.match(a.els.plan.innerHTML, /helemaal over/);
  assert.equal((a.els.plan.innerHTML.match(/class="store/g) || []).length, 1);
  assert.ok(a.run('planTotaal(plan("deal")).korting >= planTotaal(plan("snel")).korting'));
  a.run('PDAG = dagPlus(TODAY, 1); renderPlan()');
  assert.match(a.els.plan.innerHTML, /Plan voor <b>/);
  a.klaar();
});

test("eten: een dag openen, soort en pakje kiezen, eerder gegeten, en het gerecht blijft staan", async () => {
  const a = await app(v2({ list: [], maak: "" }));
  a.run('tab("eten")');
  await a.wacht();
  assert.match(a.els.weekplan.innerHTML, /Kies een gerecht/);
  a.run('GERO.hist = [{ id: "nasi", a: {}, d: dagPlus(TODAY, -28), k: true }]');
  await a.run("dagOpen(2)");
  assert.equal(a.els.dagDlg.open, true);
  assert.match(a.els.dagInhoud.innerHTML, /Nasi goreng[\s\S]*4 weken geleden/);
  a.run('dagKnop("keuken", "it")');
  assert.doesNotMatch(a.els.dagInhoud.innerHTML, /Nasi goreng/);
  assert.ok(a.run('dkZoeken(20).length > 5 && dkZoeken(20).every(g => g.bron.c === "it")'));
  a.run('dagKnop("maak", "pakje"); dagKnop("gerecht", "bolognese")');
  assert.equal(a.els.dagDlg.open, false);
  assert.equal(a.run("WP.dagen[2].id + WP.dagen[2].ant.pk + WP.dagen[2].vast"), "bolognesepakjetrue");
  assert.match(a.els.weekplan.innerHTML, /Pasta bolognese<\/b><small>35 min, met pakje/);
  const regels = a.run("wpGerechten(WP.dagen[2])[0].ingredienten.join()");
  assert.match(regels, /bolognesemix/);
  assert.doesNotMatch(regels, /bleekselderij|oregano/);
  a.run('wpKnop("maak")');
  assert.equal(a.run("WP.dagen[2].id"), "bolognese");
  await a.run("dagOpen(3)");
  a.run('dagKnop("verras")');
  assert.equal(a.run("WP.dagen[3].id"), "nasi");
  a.klaar();
});

test("eten: zelf samenstellen zet de producten op het lijstje en onthoudt de keuze", async () => {
  const a = await app(v2({ list: [] }));
  a.run('tab("eten")');
  await a.wacht();
  await a.run("dagOpen(1)");
  a.run('dagKnop("wijze", "zelf"); dagKnop("product", "aardappel:krieltjes"); dagKnop("product", "vlees:rookworst"); dagKnop("product", "groente:broccoli")');
  assert.match(a.els.dagInhoud.innerHTML, /Voor de jus/);
  a.run('dagKnop("maak", "pakje"); dagKnop("zet")');
  assert.equal(a.run("WP.dagen[1].id"), "eigen|aardappel:krieltjes+vlees:rookworst+groente:broccoli|jus|pakje");
  assert.match(a.els.weekplan.innerHTML, /Krieltjes, rookworst en broccoli/);
  assert.equal(a.run("S.list.map(i => i.t).sort().join()"), "broccoli,jus,krieltjes,rookworst");
  assert.equal(a.run("wpTeDoen().length"), 0);
  await a.run("dagOpen(1)");
  assert.equal(a.run("DK.wijze + DK.maak + DK.keuze.vlees"), "zelfpakjerookworst");
  a.klaar();
});

test("eten: lactosevrij, plantaardig, halal en noten gelden voor de gerechten en de boodschappen", async () => {
  const a = await app({ ...v2({}), "aanbiedingenwijzer.dieet": '["lactosevrij"]' });
  a.run('tab("eten")');
  await a.wacht();
  const alles = d => {
    a.run(`dieetZetten(${JSON.stringify(d)})`);
    assert.ok(a.run("gerechtenZoeken({ aantal: 50 }).length >= 14"), d.join());
    return a.run("GERECHTEN.filter(dieetOk).flatMap(g => gerechtMet(g.id, {}).ingredienten).join('\\n')");
  };
  const zuivel = alles(["lactosevrij"]);
  assert.match(zuivel, /lactosevrije melk/);
  assert.doesNotMatch(zuivel, /^[\d½.,]+ \S+ (melk|boter|kookroom|yoghurt)$/m);
  assert.doesNotMatch(zuivel, /kaas|feta|halloumi|zure room/);
  assert.equal(a.run('GERECHT("lasagne") && dieetOk(GERECHT("lasagne"))'), false);
  assert.doesNotMatch(alles(["vegan"]), /kaas|eieren|honing|kip|gehakt(?<!vegan gehakt)|vegetarisch/);
  const halal = alles(["halal"]);
  assert.match(halal, /halal rundergehakt/);
  assert.doesNotMatch(halal, /varken|spek|\bham\b|wijn|salami|chorizo/);
  assert.doesNotMatch(alles(["noten"]), /noten|pinda|pesto|saté/);
  assert.match(alles([]), /nootmuskaat|geraspte kaas/);
  a.klaar();
});

test("eten: een ander dieet vervangt de gerechten in je week die niet meer passen", async () => {
  const a = await app(v2({}));
  a.run('tab("eten")');
  await a.wacht();
  a.run('wpKnop("maak")');
  a.run('dieetZetten(["vegan"])');
  await a.run("dieetWeek()");
  assert.ok(a.run("WP.dagen.filter(d => d.id && !d.vast).every(d => dieetOk(GERECHT(d.id)))"));
  a.klaar();
});

test("eten: een dieet geldt overal en staat niet bij de instellingen die met een account meegaan", async () => {
  const a = await app({ ...v2({}), "aanbiedingenwijzer.dieet": '["vega","gluten"]' });
  a.run('tab("eten")');
  await a.wacht();
  a.run('wpKnop("maak")');
  assert.ok(a.run('WP.dagen.filter(d => d.id).every(d => GERECHT(d.id).tags.includes("vega"))'));
  assert.ok(a.run('gerechtenZoeken({ aantal: 50 }).length >= 7'));
  assert.ok(a.run('!gerechtenZoeken({ aantal: 200 }).some(g => /pasta|pizza|brood|noedel/i.test(g.naam + g.bron.x.join()))'));
  assert.equal(a.run('dieetOk(GERECHT("kaasfondue"))'), false); // twee stokbroden
  await a.run("dagOpen(0)");
  a.run('dagKnop("wijze", "zelf")');
  assert.doesNotMatch(a.els.dagInhoud.innerHTML, /soort\|vlees|soort\|pasta|Met een pakje/);
  assert.equal(a.run('"dieet" in S || INST_VELDEN.concat(SYNC_VELDEN).includes("dieet")'), false);
  a.klaar();
});

test("plus bij een actie zet dat product op het lijstje, ook als er acties verlopen zijn", async () => {
  const o = (n, b) => ({ w: "Jumbo", n, f: "", d: "1+1 gratis", a: "2000-01-01", b, c: "boodschappen" });
  const a = await app(v2({ list: [] }), { "data/offers.json": { offers: [o("Oud brood", "2000-01-02"), o("Verse melk", "2999-01-01"), o("Oude kaas", "2999-01-01")] } });
  assert.equal(a.run("OFF.length"), 2);
  assert.equal(a.run("OFF.every((x, i) => x.id === i)"), true);
  a.klaar();
});

test("voettekst: welke winkels we vergelijken volgt uit de geladen acties", async () => {
  const o = (w, a) => ({ w, n: "Verse melk", f: "", d: "1+1 gratis", a, b: "2999-01-01", c: "boodschappen" });
  const a = await app(v2({}), { "data/offers.json": { offers: [o("Jumbo", "2000-01-01"), o("Jumbo", "2998-01-01"), o("Etos", "2998-01-01"), o("Action", "2000-01-01")] } });
  const h = a.els.welkeLijst.innerHTML;
  assert.equal(a.els.welkeWinkels.hidden, false);
  assert.match(h, /Supermarkten:<\/b> Jumbo \(1\)</);
  assert.match(h, /Drogisten:<\/b> Etos \(0\)</);
  assert.match(h, /Andere winkels:<\/b> Action \(1\)</);
  assert.match(h, /Nu geen acties in de app:<\/b> Albert Heijn, .*Nettorama/);
  assert.doesNotMatch(h, /doorgestreepte/);
  a.klaar();
  const leeg = await app(v2({}), { "data/offers.json": { offers: [] } });
  assert.equal(leeg.els.welkeWinkels.hidden, true);
  leeg.klaar();
});

test("een product dat je opnieuw op je lijstje zet, is niet meer afgevinkt", async () => {
  const a = await app(v2({ list: [{ t: "elstar appels", q: 1, w: true }], done: { "elstar appels": true, melk: true } }));
  a.run('lijstWeg(0); addT("elstar appels")');
  assert.equal(a.run('S.done["elstar appels"]'), undefined);
  a.run('ihToevoegen([{ t: "melk", q: 1 }])');
  assert.equal(a.run("S.done.melk"), undefined);
  a.klaar();
});

test("typen en op Enter drukken: je eigen woord staat vooraan", async () => {
  const a = await app(v2({ list: [] }));
  a.els.addIn.value = "kauwgom";
  a.run("showSug()");
  assert.equal(a.run("sug[0]"), "kauwgom");
  a.klaar();
});

// Een woonplaats in het noorden en een weekend in Zandvoort, met acties die pas later gelden.
const iso = n => new Date(Date.now() + n * 864e5).toLocaleDateString("sv-SE");
const LATERDATA = () => ({
  "data/filialen.json": { winkels: { poiesz: [[52.99, 6.56]], "albert heijn": [[52.995, 6.56], [52.375, 4.53]], dirk: [[52.374, 4.532]] } },
  "data/offers.json": { offers: [
    { w: "Poiesz", n: "Pindakaas", f: "Pot 350 gram", d: "Actieprijs", o: 3, p: 1, a: iso(-1), b: iso(30) },
    { w: "Albert Heijn", n: "Pindakaas", f: "Pot 350 gram", d: "Actieprijs", o: 3, p: 2.5, a: iso(-1), b: iso(3) },
    { w: "Dirk", n: "Pindakaas", f: "Pot 350 gram", d: "Actieprijs", o: 3, p: 1.5, a: iso(8), b: iso(14) },
  ] },
});
const invullen = (a, naam, dag, town, mee = true) => {
  a.els.laterKnop.onclick();
  a.run(`$("laterNaam").value = "${naam}"; $("laterDag").value = "${dag}"; $("laterElders").checked = ${!!town}; $("laterTown").value = "${town}"; $("laterMee").checked = ${mee}`);
  a.els.laterKlaar.onclick();
};

test("lijstje voor later: rekent met de winkels en acties van die plaats en dag, en het gewone lijstje blijft staan", async () => {
  const a = await app(v2({ town: "Assen", vast: ["poiesz"], doel: "deal", list: [{ t: "pindakaas", q: 1, w: true }] }), LATERDATA());
  assert.equal(a.run("plan().best.pick[0].ch"), "poiesz");
  invullen(a, "Weekendje weg", iso(10), "zandvoort");
  assert.equal(a.els.laterFout.textContent, "");
  assert.equal(a.run("S.town + plaats() + planDag()"), "AssenZandvoort" + iso(10));
  assert.equal(a.run("plan().best.pick[0].ch"), "dirk");
  assert.ok(!a.run("Object.keys(plan().N).includes('poiesz')"));
  assert.equal(a.els.lijstKop.textContent, "Weekendje weg");
  a.run('addT("houtskool"); tab("winkels")');
  assert.match(a.els.plan.innerHTML, /in <b>Zandvoort<\/b>/);
  assert.match(a.els.plan.innerHTML, /zit ook Dirk/);
  assert.match(a.els.plan.innerHTML, /bekend van Dirk\. Van Albert Heijn nog niet/);
  assert.doesNotMatch(a.els.plan.innerHTML, /Slim wachten|data-pdag/);
  a.run('laterOpen("")');
  assert.equal(a.run("S.list.map(i => i.t).join() + plaats() + ('gewoon' in S)"), "pindakaasAssenfalse");
  assert.match(a.els.laterLijst.innerHTML, /Weekendje weg[\s\S]*in Zandvoort, 2 producten[\s\S]*1 van de 2 winkels/);
  a.klaar();
});

test("lijstje voor later: blijft open na herladen, en zonder folders staat dat erbij", async () => {
  const a = await app(v2({ town: "Assen", vast: ["poiesz"], doel: "deal", list: [{ t: "pindakaas", q: 1, w: true }] }), LATERDATA());
  invullen(a, "Vakantie", iso(60), "Zandvoort");
  a.klaar();
  const b = await app(a.opslag, LATERDATA());
  b.run('tab("winkels")');
  assert.equal(b.els.lijstKop.textContent, "Vakantie");
  assert.match(b.els.plan.innerHTML, /acties voor die dag zijn nog niet bekend/);
  assert.doesNotMatch(b.els.plan.innerHTML, /class="doelen"/);
  assert.match(b.els.laterNu.innerHTML, /nog niet bekend, meestal vanaf/);
  b.run('laterOpen("")');
  assert.equal(b.run("S.list.length"), 1);
  b.klaar();
});

test("lijstje voor later: controle van dag en plaats, wijzigen, verwijderen en terugzetten", async () => {
  const a = await app(v2({ town: "Assen", vast: ["poiesz"], list: [{ t: "melk", q: 2, w: true }] }), LATERDATA());
  invullen(a, "", iso(-2), "");
  assert.match(a.els.laterFout.textContent, /vanaf vandaag/);
  invullen(a, "", iso(5), "Nergenshuizen");
  assert.match(a.els.laterFout.textContent, /plaats uit de lijst/);
  assert.ok(!a.run("S.open"));
  invullen(a, "", "", "", false);
  assert.equal(a.run("openLijst().naam + S.list.length + plaats()"), "Bewaard lijstje0Assen");
  a.run('S.list.push({ t: "kaas", q: 1 }); S.done = { kaas: true }; laterVenster(S.open); $("laterDag").value = "' + iso(4) + '"');
  a.els.laterKlaar.onclick();
  assert.equal(a.run("openLijst().dag + Object.keys(S.done).length"), iso(4) + "0");
  a.run("laterVenster(S.open)");
  a.els.laterWeg.onclick();
  assert.equal(a.run("S.lijsten.length + S.list[0].t + S.list[0].q + S.open"), "0melk2");
  a.els.undo.onclick();
  assert.equal(a.run("S.lijsten[0].list[0].t"), "kaas");
  a.klaar();
});

test("lijstje voor later: bij synchroniseren gaat alleen het gewone lijstje mee", async () => {
  const a = await app(v2({ list: [{ t: "melk", q: 1, w: true }] }));
  invullen(a, "Weg", iso(5), "", false);
  assert.equal(a.run("syncBron('list').list[0].t + S.list.length"), "melk0");
  assert.equal(a.run("SYNC_VELDEN.concat(INST_VELDEN).some(k => ['lijsten', 'gewoon', 'open'].includes(k))"), false);
  a.klaar();
});

// Albert Heijn en Poiesz zitten in Assen, Dirk alleen in Zandvoort. Poiesz heeft de laagste prijs.
const KEUZEDATA = () => {
  const d = LATERDATA();
  d["data/offers.json"].offers.push({ w: "Dirk", n: "Pindakaas crunchy", f: "Pot 350 gram", d: "Actieprijs", o: 3, p: 0.5, a: iso(-1), b: iso(30) });
  return d;
};

test("gekozen winkels: een andere winkel staat niet in lijstje, plan, acties of suggesties", async () => {
  for (const doel of ["", "deal", "balans", "snel"]) {
    const a = await app(v2({ town: "Assen", vast: ["albert heijn"], ingesteld: true, doel, max: "1", stop: "0", tab: "winkels", list: [{ t: "pindakaas", q: 1, w: true }], weg: { pindakaas: { d: iso(0), c: "poiesz", k: "elders" } } }), KEUZEDATA());
    assert.deepEqual([...a.run("plan().its[0].m.map(o => o.ch)")], ["albert heijn"], doel);
    assert.doesNotMatch(a.els.plan.innerHTML, /Poiesz|Dirk/, doel);
    a.els.addIn.value = "pindakaas";
    a.run("showSug()");
    assert.doesNotMatch(a.els.sug.innerHTML, /Poiesz|Dirk/);
    // In het profiel bij Winkels staat Poiesz nog wel, zodat je hem kunt kiezen.
    a.run('tab("profiel"); profielTab("winkels")');
    assert.match(a.els.wlijst.innerHTML, /Poiesz[\s\S]*Maak vast/);
    a.klaar();
  }
});

test("gekozen winkels: andere winkels doen mee als je dat aanzet, of als je nog niets hebt gekozen", async () => {
  const lijst = { town: "Assen", doel: "deal", list: [{ t: "pindakaas", q: 1, w: true }] };
  const a = await app(v2({ ...lijst, vast: ["albert heijn"], ingesteld: true }), KEUZEDATA());
  assert.equal(a.els.ook.value, "");
  a.els.ook.value = "1";
  a.els.ook.onchange();
  assert.equal(a.run("plan().best.pick[0].ch"), "poiesz");
  a.klaar();
  const b = await app(v2(lijst), KEUZEDATA());
  assert.equal(b.els.ook.value, "1");
  assert.equal(b.run("plan().best.pick[0].ch"), "poiesz");
  b.klaar();
});

test("aanbiedingen: alleen winkels in de buurt, ook met een oude instelling, en bij een lijstje elders die van daar", async () => {
  const a = await app(v2({ town: "Assen", vast: ["albert heijn"], ingesteld: true, reach: false, chain: "dirk", tab: "aanb" }), KEUZEDATA());
  assert.match(a.els.grid.innerHTML, /Poiesz/);
  assert.doesNotMatch(a.els.grid.innerHTML + a.els.chainSel.innerHTML, /Dirk/);
  assert.match(a.els.weeks.innerHTML, /Nu geldig \(2\)/);
  invullen(a, "Weg", iso(1), "Zandvoort");
  a.run('tab("aanb")');
  assert.match(a.els.grid.innerHTML, /Dirk/);
  assert.doesNotMatch(a.els.grid.innerHTML, /Poiesz/);
  a.klaar();
});

test("acties: de zoekbalk blijft bovenin staan, en na zoeken halverwege de lijst begin je bij de eerste actie", async () => {
  assert.match(html, /id="zoekvast">\s*<input type="search" id="q"/);
  assert.match(lees("css/app.css"), /\.zoekvast\{position:sticky;top:0;/);
  const a = await app(v2({ tab: "aanb" }));
  a.run("$(\"zoekvast\"); var gescrold = []; scrollBy = (x, y) => gescrold.push(y)");
  a.els.zoekvast.getBoundingClientRect = () => ({ bottom: 60 });
  a.els.meta.getBoundingClientRect = () => ({ top: -900 });
  a.els.chainSel.onchange();
  assert.equal(a.run("gescrold.join()"), "-960");
  a.els.meta.getBoundingClientRect = () => ({ top: 300 });
  a.els.chainSel.onchange();
  assert.equal(a.run("gescrold.length"), 1);
  a.klaar();
});

test("eten: zoeken op ingrediënten bij het kiezen van een gerecht, met tikfouten en als niet alles kan", async () => {
  const a = await app(v2({ list: [] }));
  a.run('tab("eten")');
  await a.wacht();
  await a.run("dagOpen(1)");
  assert.match(a.els.dagInhoud.innerHTML, /id="dkZoek"/);
  const zoek = w => { a.run(`DK.zoek = ${JSON.stringify(w)}`); return [...a.run("dkZoeken(8).map(g => g.id)")]; };
  assert.deepEqual(zoek("aardappen, rookworst, andijvie"), ["andijvieworst"]);
  assert.deepEqual(zoek("andijvie rookwrst"), ["andijvieworst"]);
  assert.ok(zoek("stampot").length >= 6);
  assert.deepEqual(zoek("andijvie rookworst sp"), ["andijvieworst"]); // nog aan het typen
  assert.ok(zoek("rookworst en mosselen").length);
  assert.match(a.run("dkUit()"), /Geen gerecht met alles erin[\s\S]*Zonder (rookworst|mosselen)/);
  assert.equal(zoek("qqqqqq").length, 0);
  assert.match(a.run("dkUit()"), /Niets gevonden\. Zoek op een ander/);
  a.run('DK.zoek = ""; dagKnop("keuken", "stamppot")');
  assert.ok(a.run('dkZoeken(8).length > 4 && dkZoeken(8).every(g => g.tags.includes("stamppot"))'));
  a.klaar();
});

test("eten: de week in met waar je zin in hebt, en een dag wissen op het hoofdscherm", async () => {
  const a = await app(v2({ list: [] }));
  a.run('tab("eten")');
  await a.wacht();
  a.run('wpKnop("zin", 0); wpKnop("zin", 1); wpKnop("zin", 2); wpKnop("zin", 3); wpKnop("zin", 3)');
  assert.equal(a.run("WP.wens"), "stamppot, italiaans, mexicaans");
  assert.match(a.els.weekplan.innerHTML, /aria-pressed="true">Italiaans/);
  a.run('wpKnop("maak")');
  assert.equal(a.run("wpGemist.length"), 0);
  assert.ok(a.run('["it", "me"].every(c => WP.dagen.some(d => d.id && GERECHT(d.id).bron.c === c)) && WP.dagen.some(d => d.id && GERECHT(d.id).tags.includes("stamppot"))'));
  const i = a.run("WP.dagen.findIndex(d => d.id)"),
    id = a.run(`WP.dagen[${i}].id`);
  assert.match(a.els.weekplan.innerHTML, new RegExp(`data-wpa="dagleeg\\|${i}"`));
  a.run(`wpKnop("dagleeg", ${i})`);
  assert.equal(a.run(`WP.dagen[${i}].id`), undefined);
  assert.doesNotMatch(a.els.weekplan.innerHTML, new RegExp(`data-wpa="dagleeg\\|${i}"`));
  a.els.undo.onclick();
  assert.equal(a.run(`WP.dagen[${i}].id`), id);
  a.klaar();
});

test("eten: naast een merk in de actie staat het goedkopere huismerk", async () => {
  const actie = { w: "Hoogvliet", n: "Unox rookworst", f: "275 gram", d: "Actieprijs", o: 3.49, p: 2.79, a: "2000-01-01", b: "2999-01-01" };
  const rw = p => ({ op: {}, ook: {}, woorden: { rookworst: { hoogvliet: [["G'woon Gelderse rookworst", "275 gram", p]] } } });
  const open = async (offers, schap) => {
    const a = await app(v2({ list: [], town: "Utrecht", vast: ["hoogvliet"] }), { "data/offers.json": { offers }, "data/schapprijzen.json": schap });
    a.run('tab("eten")');
    await a.wacht();
    await a.run("dagOpen(1)");
    const h = a.run('dkRegel({ t: "rookworst" })');
    a.klaar();
    return h;
  };
  assert.match(await open([actie], rw(1.49)), /Unox rookworst[\s\S]*Goedkoper zonder actie[\s\S]*G&#39;woon Gelderse rookworst, 275 gram \(huismerk\)[\s\S]*≈ €\s1,49/);
  assert.doesNotMatch(await open([actie], rw(3.99)), /zonder actie/i);
  // Een klein worstje in de actie lijkt goedkoop, maar is het per kilo niet.
  assert.match(await open([{ ...actie, f: "100 gram", o: 2.19, p: 1.1 }], rw(1.49)), /Per kilo goedkoper, zonder actie/);
  assert.match(await open([{ ...actie, f: "per zak" }], rw(1.49)), /<b>Zonder actie/);
  assert.match(await open([{ ...actie, n: "Zeep" }], rw(1.49)), /Geen actie[\s\S]*≈ €\s1,49/);
});

test("vergelijken: het gevonden product op je lijstje of je wenslijstje zetten", async () => {
  const a = await app(v2({ list: [] }), { "data/offers.json": { offers: [{ w: "Albert Heijn", n: "Toiletpapier 4-laags", f: "18 rollen", d: "Actieprijs", o: 9, p: 5.99, a: "2000-01-01", b: "2999-01-01" }] } });
  a.run("SCHAPP = { op: {}, woorden: {}, ook: {} }; PROD = { woorden: {} }");
  a.run('vergOpen(); $("vergNaam").value = "toiletpapier"; $("vergPrijs").value = "6,49"; $("vergInhoud").value = "16 rollen"; $("vergWinkel").value = "jumbo"; vergToon()');
  assert.match(a.els.vergUit.innerHTML, /Goedkoper bij Albert Heijn/);
  assert.match(a.els.vergUit.innerHTML, /data-vergzet="lijst">Zet op mijn lijstje[\s\S]*data-vergzet="wens"/);
  assert.equal(a.els.wensVak.hidden, true);

  a.run("wensZet(vergHier); wensZet(vergHier)"); // twee keer hetzelfde blijft één regel
  assert.equal(a.run("S.wens.length + '/' + S.list.length"), "1/0");
  assert.equal(a.els.wensVak.hidden, false);
  assert.match(a.els.wensLijst.innerHTML, /Gezien voor €\s6,49 \(16 rollen\) bij Jumbo/);
  assert.match(a.els.wensLijst.innerHTML, /Nu in de aanbieding bij Albert Heijn/);
  assert.match(a.opslag["aanbiedingenwijzer.v2"], /"wens":\[\{"t":"toiletpapier"/);

  a.run("addT(wensWeg(0).t)");
  assert.equal(a.run("S.wens.length + '/' + S.list[0].t"), "0/toiletpapier");
  assert.equal(a.els.wensVak.hidden, true);
  a.klaar();
});
