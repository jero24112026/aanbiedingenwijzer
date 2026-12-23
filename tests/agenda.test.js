// Tests voor het weekmenu in de agenda: het agendabestand van de server en wat de app verstuurt.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const ics = import("../supabase/functions/_gedeeld/ics.mjs");
const TOKEN = "ab".repeat(32);

test("agendabestand: één afspraak per dag, op Nederlandse tijd", async () => {
  const { weekmenuIcs } = await ics;
  const t = weekmenuIcs({
    tijd: "18:30",
    bijgewerkt: "2026-12-23T09:00:00.123Z",
    dagen: [{ d: "2026-12-24", n: "Stamppot, met worst; lekker\nBEGIN:VEVENT" }, { d: "2026-12-25", n: "Crème brûlée ".repeat(12) }, { d: "fout", n: "x" }],
  });
  assert.equal((t.match(/^BEGIN:VEVENT/gm) || []).length, 2);
  assert.ok(t.includes("DTSTART;TZID=Europe/Amsterdam:20261224T183000\r\n"));
  assert.ok(t.includes("DTSTAMP:20261223T090000Z\r\n"));
  assert.ok(t.includes("SUMMARY:Stamppot\\, met worst\\; lekker BEGIN:VEVENT\r\n"));
  for (const r of t.split("\r\n")) assert.ok(Buffer.byteLength(r) <= 75, r);
  assert.ok(t.replace(/\r\n /g, "").includes("Crème brûlée ".repeat(12).trim()));
  assert.ok(!/[^\r]\n/.test(t));
});

test("een ander gerecht houdt hetzelfde kenmerk, en ontkoppelen geeft een lege agenda", async () => {
  const { weekmenuIcs, tokenUit } = await ics;
  const uid = n => weekmenuIcs({ tijd: "18:00", bijgewerkt: "2026-12-23T09:00:00Z", dagen: [{ d: "2026-12-24", n }] }).match(/UID:.*/)[0];
  assert.equal(uid("Soep"), uid("Pasta"));
  assert.ok(!weekmenuIcs(null).includes("VEVENT"));
  assert.equal(tokenUit(`/agenda/${TOKEN}.ics`), TOKEN);
  for (const p of ["/agenda", "/agenda/x.ics", `/agenda/${TOKEN}&select=*.ics`]) assert.equal(tokenUit(p), "");
});

function app({ aan = true, ingelogd = true, rij = [{ token: TOKEN }] } = {}) {
  const verstuurd = [],
    opslag = {},
    el = { innerHTML: "", addEventListener() {}, querySelectorAll: () => [], close() {}, showModal() {} };
  const c = {
    verstuurd, opslag, rij, console, setTimeout: () => 0, clearTimeout() {}, $: () => el, el,
    OPSLAG: "aanbiedingenwijzer.", lees: (k, v) => v, bewaar: (k, v) => (opslag[k] = JSON.stringify(v)),
    ACCOUNT: { supabase: "https://proef.supabase.co" }, accountAan: () => aan, SESSIE: ingelogd ? { id: "u1" } : null,
    sessieVernieuwen: async () => {}, gerechtenLaden: async () => {}, esc: s => s, fdate: s => s, toast() {}, wpTekenen() {}, wpKlaar: () => true,
    WP: { personen: 4, wens: "geen noten", dagen: [{ d: "2026-12-24", g: ["Tomatensoep", "Zalm"] }, { d: "2026-12-25", g: [] }] },
    wpGerechten: d => d.g.map(naam => ({ naam, prijs: 3 })),
    api: async (pad, o) => (verstuurd.push({ pad, ...o }), c.rij),
  };
  vm.createContext(c);
  vm.runInContext("let naWeek = () => {};" + lees("js/agenda.js"), c);
  return { c, verstuurd, run: s => vm.runInContext(s, c) };
}

test("staat uit zolang inloggen uit staat, en verstuurt niets zonder koppeling", async () => {
  const uit = app({ aan: false });
  assert.equal(uit.run("agendaKaart()"), "");
  await uit.run("agendaVersturen()");
  const a = app();
  assert.match(a.run("agendaKaart()"), /Zet in mijn agenda/);
  await a.run("agendaVersturen()");
  assert.equal(uit.verstuurd.length + a.verstuurd.length, 0);
});

test("alleen datum, naam van het gerecht en etenstijd gaan mee", async () => {
  const a = app();
  await a.run('agendaKnop("koppel")');
  const { body } = a.verstuurd[0];
  assert.deepEqual(Object.keys(body).sort(), ["bijgewerkt", "dagen", "tijd", "user_id"]);
  assert.equal(JSON.stringify(body.dagen), '[{"d":"2026-12-24","n":"Tomatensoep, daarna Zalm"}]');
  assert.equal(a.run("AG.token"), TOKEN);
  await a.run("agendaVersturen()");
  assert.equal(a.verstuurd.length, 1); // niets veranderd, dus niets versturen
  a.run('WP.dagen[1].g = ["Kip"]');
  await a.run("agendaVersturen()");
  assert.equal(a.verstuurd[1].methode, "PATCH");
  assert.equal(a.verstuurd[1].body.dagen.length, 2);
});

test("ontkoppelen wist de rij, ook als dat op een ander toestel gebeurde", async () => {
  const a = app();
  await a.run('agendaKnop("koppel")');
  await a.run('agendaKnop("los")');
  assert.equal(a.verstuurd[1].methode, "DELETE");
  assert.equal(a.run("AG.token"), undefined);
  await a.run('agendaKnop("koppel")');
  a.c.rij = [];
  a.run('AG.tijd = "19:00"');
  await a.run("agendaVersturen()");
  assert.equal(a.run("AG.token"), undefined);
});

test("etenstijd blijft tussen 16:00 en 21:30, en de links kloppen", () => {
  const a = app();
  assert.equal(a.run('agTijd("18:00", 1)'), "18:30");
  assert.equal(a.run('agTijd("16:00", -1)'), "16:00");
  assert.equal(a.run('agTijd("21:30", 1)'), "21:30");
  const l = "https://proef.supabase.co/functions/v1/agenda/x.ics";
  assert.equal(a.run(`agOpenen("apple", "${l}")`), l.replace("https", "webcal"));
  assert.equal(new URL(a.run(`agOpenen("google", "${l}")`)).searchParams.get("cid"), l.replace("https", "webcal"));
  assert.equal(new URL(a.run(`agOpenen("outlook", "${l}")`)).searchParams.get("url"), l);
});
