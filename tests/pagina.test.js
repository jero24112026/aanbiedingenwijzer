// Controles die anders met de hand in de browser werden doorgeklikt. Draaien zonder npm.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const lees = f => fs.readFileSync(path.join(root, f), "utf8");
const html = lees("index.html");
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
const jsBestanden = scripts.filter(s => s.startsWith("js/"));

test("elk script in index.html bestaat en heeft geen syntaxfout", () => {
  assert.ok(jsBestanden.length > 0);
  for (const s of scripts) {
    assert.ok(fs.existsSync(path.join(root, s)), `${s} ontbreekt`);
    assert.doesNotThrow(() => new vm.Script(lees(s), { filename: s }), `${s} bevat een syntaxfout`);
  }
});

test("geen twee scripts gebruiken dezelfde const, let of class", () => {
  // De scripts delen één globale ruimte: een dubbele naam breekt de app in de browser.
  assert.doesNotThrow(() => new vm.Script(scripts.map(lees).join("\n;\n")));
});

test("js/app.js laadt als laatste", () => {
  assert.equal(jsBestanden[jsBestanden.length - 1], "js/app.js");
});

test("elk element dat de code met $(\"id\") zoekt, staat in index.html", () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const dynamisch = new Set(["undo", "pakketten", "kaartNr", "kaartFout", "kaartFoto", "kaartVideo", "vrTown", "svIn", "svTips", "svKeuzes", "svKop", "svVerder"]); // ids die de code zelf aanmaakt
  const ontbreekt = [];
  for (const s of jsBestanden) {
    for (const m of lees(s).matchAll(/\$\("([A-Za-z0-9_-]+)"\)/g)) {
      if (!ids.has(m[1]) && !dynamisch.has(m[1])) ontbreekt.push(`${s}: ${m[1]}`);
    }
  }
  assert.deepEqual([...new Set(ontbreekt)], []);
});

test("sw.js cachet alle scripts en bestanden die index.html laadt", () => {
  const schil = lees("sw.js").match(/SCHIL = \[([\s\S]*?)\]/)[1];
  for (const s of [...scripts, "css/app.css", "css/lijst.css", "css/plan.css", "css/eten.css", "css/vragen.css", "css/vergelijk.css", "css/kaart.css", "css/boodschappen.css", "css/menu.css"]) assert.ok(schil.includes(`"${s}"`), `${s} staat niet in SCHIL`);
  for (const m of schil.matchAll(/"([^"]+)"/g)) {
    if (m[1] !== "./") assert.ok(fs.existsSync(path.join(root, m[1])), `${m[1]} in SCHIL bestaat niet`);
  }
});

test("manifest.webmanifest is geldige JSON met naam en pictogrammen", () => {
  const m = JSON.parse(lees("manifest.webmanifest"));
  assert.ok(m.name && m.icons.length > 0);
  for (const i of m.icons) assert.ok(fs.existsSync(path.join(root, i.src)), `${i.src} ontbreekt`);
});

test("data/offers.json en de andere gegevensbestanden zijn geldige JSON", () => {
  for (const f of ["data/offers.json", "data/prijzen.json", "data/filialen.json", "data/vakantie.json", "data/gerechten.json"]) {
    assert.doesNotThrow(() => JSON.parse(lees(f)), `${f} is geen geldige JSON`);
  }
});

test("de tabbladen in index.html verwijzen naar bestaande panelen", () => {
  for (const m of html.matchAll(/aria-controls="([^"]+)"/g)) {
    assert.ok(html.includes(`id="${m[1]}"`), `paneel ${m[1]} ontbreekt`);
  }
});

test("gebruikersoverzicht en instellingen per gebruiker", () => {
  const sql = lees("supabase/migrations/20261221120000_gebruikers.sql");
  for (const t of ["profielen", "instellingen"]) {
    assert.match(sql, new RegExp(`create table public\\.${t}[^;]*on delete cascade`));
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`));
  }
  assert.match(sql, /create trigger nieuw_profiel after insert on auth\.users/);
  assert.match(sql, /create view public\.gebruikers/);
  assert.match(sql, /revoke all on public\.gebruikers, public\.profielen from anon, authenticated/);
  const js = lees("js/account.js");
  assert.match(js, /rest\/v1\/instellingen/);
  assert.match(js, /naOpslaan = \(\) =>/);
});

test("agenda: eigen rij, eigen link, en alles weg met het account", () => {
  const sql = lees("supabase/migrations/20261223090000_agenda.sql");
  assert.match(sql, /create table public\.agenda[^;]*on delete cascade/);
  assert.match(sql, /alter table public\.agenda enable row level security/);
  assert.equal((sql.match(/auth\.uid\(\) = user_id/g) || []).length, 5);
  assert.match(sql, /grant insert \(user_id, tijd, dagen, bijgewerkt\)/); // de link kiest de server, niet de app
  assert.match(lees("supabase/config.toml"), /\[functions\.agenda\]\nverify_jwt = false/);
  assert.match(lees("supabase/functions/account-verwijderen/index.ts"), /await gebruiker\(req\)[\s\S]*DELETE/);
  assert.match(html, /id="privAccount"[^\n]*geheime link/);
});

test("profiel: wizard bij eerste login, alleen Google", () => {
  assert.ok(html.includes('id="profielDlg"'));
  assert.ok(scripts.includes("js/profiel.js"));
  assert.ok(lees("sw.js").includes('"js/profiel.js"'));
  assert.ok(!html.includes('data-login="apple"') && !lees("js/account.js").includes('data-login="apple"'));
  const acc = lees("js/account.js"),
    prof = lees("js/profiel.js");
  assert.match(acc, /if \(!S\.ingesteld\) profielWizard\(\)/);
  assert.match(acc, /"ingesteld"/);
  assert.match(prof, /profielVelden\(true\)/); // wizard: niets voorgekozen
  assert.match(acc, /profielHtml\(\)/);
});

test("de app heet Mazzelkar en het lettertype staat lokaal", () => {
  assert.match(html, /<title>Mazzelkar<\/title>/);
  assert.equal(JSON.parse(lees("manifest.webmanifest")).name, "Mazzelkar");
  assert.equal(html.match(/aria-label="Mazzelkar"/g).length, 3); // openingsscherm, kop en welkomstscherm
  for (const id of ["mkKar", "mkNaam"]) assert.ok(html.includes(`id="${id}"`), `${id} ontbreekt`);
  assert.doesNotMatch(html, /pakkel/i);
  assert.ok(fs.existsSync(path.join(root, "fonts/sora.woff2")));
  assert.match(lees("sw.js"), /fonts\/sora\.woff2/);
  assert.doesNotMatch(lees("css/app.css"), /https?:\/\//);
});

test("nergens staat nog het oude logo, en een nieuwe versie komt meteen door", () => {
  assert.doesNotMatch(html + lees("js/effecten.js") + lees("logboek.html"), /M5 9h14l-1\.2 11|icons\/start-|icons\/apple-touch/);
  for (const m of html.matchAll(/icons\/[\w.-]+/g)) assert.ok(fs.existsSync(path.join(root, m[0])), `${m[0]} ontbreekt`);
  assert.match(lees("js/effecten.js"), /href="#mkKar"/);
  assert.match(lees("sw.js"), /cache: "reload"/);
  assert.match(lees("js/app.js"), /controllerchange/);
});

test("tabs Winkels en Profiel, besparingsteller en effecten staan in de pagina", () => {
  for (const id of ["winkels", "profiel", "wlijst", "spaar", "spaarBedrag", "tabWinkels", "menuKnop", "pfReis", "pfWinkels", "pfApp"]) {
    assert.ok(html.includes(`id="${id}"`), `id ${id} ontbreekt`);
  }
  for (const f of ["js/winkelslijst.js", "js/effecten.js"]) {
    assert.ok(scripts.includes(f), `${f} niet geladen`);
    assert.match(lees("sw.js"), new RegExp(f.replace(".", "\\.")));
  }
});

test("elke alinea in de privacytekst staat er één keer", () => {
  const p = [...html.match(/<details class="priv">[\s\S]*?<\/details>/)[0].matchAll(/<p[^>]*>(.{30})/g)].map(m => m[1]);
  assert.ok(p.length > 3);
  assert.equal(new Set(p).size, p.length);
});

test("bij elke fotokeuze staat vooraf dat je zelf verantwoordelijk bent voor wat er op de foto staat", () => {
  const melding = t => (t.match(/<p class="hint fotolet">([^<]+)<\/p>/) || [])[1];
  const kaart = lees("js/klantenkaart.js");
  assert.match(melding(html), /zelf verantwoordelijk/);
  assert.equal(melding(kaart), melding(html));
  assert.ok(html.indexOf("fotolet") < html.indexOf('id="receptFoto"'));
  assert.ok(kaart.indexOf("fotolet") < kaart.indexOf('id="kaartFoto"'));
});

test("dubbel tikken en invulvelden zoomen niet in, met twee vingers vergroten blijft werken", () => {
  assert.match(lees("css/app.css"), /html\{touch-action:manipulation\}/);
  assert.doesNotMatch(html.match(/<meta name="viewport"[^>]*>/)[0], /user-scalable|maximum-scale/);
  // Safari zoomt in op een veld met letters kleiner dan 16px.
  for (const f of ["css/app.css", "css/lijst.css", "css/plan.css", "css/vragen.css", "css/boodschappen.css"]) {
    for (const [regel, kies, maat] of lees(f).matchAll(/([^{}]+)\{[^{}]*font-size:(\d+)px[^{}]*\}/g)) {
      if (/(select|textarea|input(?!\[type=(range|checkbox)))[^\s,>+~]*\s*(,|$)/.test(kies)) assert.ok(+maat >= 16, `${f}: ${regel}`);
    }
  }
});

test("lijstje: foto en tekst inlezen zit achter één knop, de voortgang blijft ernaast zichtbaar", () => {
  const lijst = html.match(/<section id="lijst"[\s\S]*?<\/section>/)[0];
  const vak = lijst.slice(lijst.indexOf('<details id="inlezen">'), lijst.indexOf("</div></details>"));
  for (const id of ["cameraFoto", "receptFoto", "plakKnop", "bulk"]) assert.ok(vak.includes(`id="${id}"`), id);
  assert.ok(vak.includes("fotolet"));
  assert.ok(!vak.includes('id="receptMeld"') && lijst.includes('id="receptMeld"'));
});

test("profiel legt uit hoe je de app op je beginscherm zet", () => {
  const uitleg = html.match(/<details class="opscherm"[\s\S]*?<\/details>/)[0];
  assert.ok(html.indexOf('id="profiel"') < html.indexOf(uitleg));
  for (const t of ["iPhone", "Zet op beginscherm", "Android", "Toevoegen aan startscherm"]) assert.ok(uitleg.includes(t), t);
  assert.match(lees("css/plan.css"), /display-mode:standalone\)\{\.opscherm\{display:none/);
});

test("profiel: elke instelling staat onder het tabblad waar hij bij hoort", () => {
  const profiel = html.match(/<section id="profiel"[\s\S]*?<\/section>/)[0];
  const deel = id => profiel.split(/(?=<div class="ctl" id=")/).find(d => d.includes(`id="${id}"`));
  for (const [id, velden] of Object.entries({
    pfReis: ["town", "mode", "km", "park"],
    pfWinkels: ["vast", "doel", "max", "stop", "wlijst"],
    pfApp: ["thema", "vragenOpnieuw", "opScherm"],
  }))
    for (const v of velden) assert.ok(deel(id).includes(`id="${v}"`), `${v} hoort bij ${id}`);
  for (const t of ["reis", "winkels", "app"]) assert.ok(profiel.includes(`data-pftab="${t}"`), t);
});
