// Uiterlijk: elke winkel een leesbare eigen kleur, elk product en gerecht een tekening, en het plan op de tab Winkels.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const ctx = { PLAATSEN: "Utrecht,52.09,5.12,3" };
vm.createContext(ctx);
for (const f of ["basis", "winkels", "plan", "tekeningen"]) vm.runInContext(lees(`js/${f}.js`), ctx, { filename: f });
const run = c => vm.runInContext(c, ctx);
const html = lees("index.html");

const licht = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [licht(a), licht(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("elke winkel heeft een eigen kleur waarop de naam leesbaar is", () => {
  for (const c of run("KNOWN.map(k => norm(k[0]))")) {
    const k = run(`WINKELKLEUR[${JSON.stringify(c)}]`);
    assert.ok(k, `${c} heeft geen kleur in js/tekeningen.js`);
    assert.ok(contrast(...k) >= 4.5, `${c}: contrast ${contrast(...k).toFixed(2)}`);
  }
});

test("de tekstkleuren zijn leesbaar, licht en donker", () => {
  const css = lees("css/app.css"),
    kleur = n => css.match(new RegExp(`--${n}:light-dark\\((#\\w{6}),(#\\w{6})\\)`)).slice(1);
  for (const [tekst, vlak] of [["ink", "bg"], ["mute", "bg"], ["mute", "tint"], ["acc", "bg"], ["on", "acc"], ["ok", "bg"]])
    for (const i of [0, 1]) assert.ok(contrast(kleur(tekst)[i], kleur(vlak)[i]) >= 4.5, `${tekst} op ${vlak} (${i ? "donker" : "licht"})`);
});

test("elk product en elk gerecht krijgt een bestaande tekening", () => {
  for (const [t, n] of [["jonge kaas", "kaas"], ["Pampers luiers", "baby"], ["kattenvoer", "dier"], ["iets raars", "houdbaar"]])
    assert.equal(run(`tekenNaam(${JSON.stringify(t)})`), n);
  assert.ok(run("TEKENRE.concat(GERTEKEN).every(([n]) => TEKENING[n])"));
  assert.ok(run("Object.keys(AIS).every(a => TEKENING[a])"));
  assert.equal(run('gerechtTeken("Boerenkoolstamppot met rookworst") === gerechtTeken("Hutspot met klapstuk")'), true);
});

test("het plan staat op de tab Plan, de besparing onderaan de kassabon, elke tab heeft een icoon", () => {
  const deel = id => html.slice(html.indexOf(`<section id="${id}"`), html.indexOf("</section>", html.indexOf(`<section id="${id}"`)));
  for (const id of ["plan", "land", "bijKnop"]) assert.ok(deel("winkels").includes(`id="${id}"`), id);
  assert.ok(!deel("winkels").includes('id="wlijst"'), "Winkels bij jou hoort in het profiel");
  for (const id of ["spaar", "spaarBalk", "spaarLeg", "naarWinkels"]) assert.ok(deel("lijst").includes(`id="${id}"`), id);
  const bon = deel("lijst").slice(deel("lijst").indexOf('class="bon"'));
  assert.ok(bon.indexOf('id="items"') < bon.indexOf('id="spaar"') && bon.indexOf('id="spaar"') < bon.indexOf('id="naarWinkels"'));
  assert.equal((html.match(/<button role="tab"[^>]*><svg/g) || []).length, 4);
});
