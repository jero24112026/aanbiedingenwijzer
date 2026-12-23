// Tests voor het logboek van Jelle en Martijn (logboek.html).
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const lees = f => fs.readFileSync(path.join(root, f), "utf8");

const ctx = vm.createContext({ Intl });
vm.runInContext(lees("js/logboek.js"), ctx);
const ding = (nr, wie, op, titel = `Titel ${nr}`) => ({ nr, wie, op, titel, tekst: `Uitleg ${nr}`, link: `https://x.test/${nr}` });
const LOG = {
  laatste: { Jelle: "2026-12-23T09:00:00Z", Martijn: "2026-12-21T22:00:00Z" },
  live: [ding(9, "Jelle", "2026-12-23T09:00:00Z", "<b>Raar</b>"), ding(8, "Martijn", "2026-12-21T22:00:00Z"), ding(7, "Jelle", "2026-12-20T09:00:00Z")],
  open: [ding(10, "Martijn")],
};
const ONTW = [{ wie: "Jelle", op: "2026-12-22", titel: "Paars", status: "Gekozen", tekst: "Mooi" }];
const html = (ik, alles) => ctx.logboekHtml(ik, LOG, ONTW, alles);
const delen = h => h.split('<details class="zelf">');

test("je ziet het werk van de ander, en je eigen werk staat dichtgevouwen", () => {
  const [ander, zelf] = delen(html("Martijn"));
  assert.match(ander, /Jelle heeft 1 ding live gezet/);
  assert.ok(ander.includes("Titel 7") && ander.includes("Paars") && !ander.includes("Titel 8"));
  assert.equal(ander.match(/class="nieuw"/g).length, 1);
  assert.ok(zelf.includes("Titel 8") && zelf.includes("Titel 10") && !zelf.includes("Titel 7") && !zelf.includes('class="nieuw"'));
  assert.match(delen(html("Jelle"))[0], /Niets nieuws van Martijn[\s\S]*Titel 8[\s\S]*Titel 10[\s\S]*Nog geen ontwerpen van Martijn/);
});

test("zonder keuze vraagt de pagina wie je bent, en tekst wordt niet als HTML gelezen", () => {
  for (const ik of [null, "iemand"]) assert.match(html(ik), /Kies hierboven wie je bent/);
  assert.ok(!html("Martijn").includes("<b>Raar</b>"));
});

test("een lange lijst toont eerst de nieuwste", () => {
  const log = { ...LOG, live: Array.from({ length: 9 }, (_, i) => ding(i, "Jelle", "2026-12-20T09:00:00Z")) };
  const kort = delen(ctx.logboekHtml("Martijn", log, [], false))[0];
  assert.ok(kort.includes("Toon nog 3 eerdere") && !kort.includes("Titel 6"));
  assert.ok(delen(ctx.logboekHtml("Martijn", log, [], true))[0].includes("Titel 8"));
});

test("de bestanden van het logboek bestaan en de ontwerpen kloppen", () => {
  const pagina = lees("logboek.html");
  for (const m of pagina.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(root, m[1])), m[1]);
  assert.ok(pagina.includes('id="inhoud"'));
  for (const o of JSON.parse(lees("data/ontwerpen.json"))) {
    assert.ok(["Jelle", "Martijn"].includes(o.wie) && /^\d{4}-\d\d-\d\d$/.test(o.op) && o.titel && o.status && o.tekst, o.titel);
    for (const b of o.beelden || []) assert.ok(b.naam && fs.existsSync(path.join(root, b.bestand)), b.bestand);
  }
});
