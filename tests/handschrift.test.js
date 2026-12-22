// Tests voor het lezen van handgeschreven briefjes: het programma bij Cloudflare en de koppeling in de app.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const lees = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const APP = "https://jero24112026.github.io";
const FOTO = "data:image/jpeg;base64," + "A".repeat(200);

async function roep({ origin = APP, method = "POST", body = FOTO, mag = true, ai = async () => ({}) } = {}) {
  const { default: w } = await import("../cloudflare/handschrift/index.mjs");
  const gezien = [];
  const env = { GRENS: { limit: async () => ({ success: mag }) }, AI: { run: async (...a) => (gezien.push(a), ai(...a)) } };
  const r = await w.fetch(new Request("https://x.test/", { method, headers: { Origin: origin }, body: method === "POST" ? body : undefined }), env);
  return { status: r.status, tekst: await r.text(), cors: r.headers.get("Access-Control-Allow-Origin"), gezien };
}
const zeg = content => async () => ({ choices: [{ message: { content } }] });

test("een briefje komt als tekst terug, alleen voor de app", async () => {
  const r = await roep({ ai: zeg("2 melk\nbrood\n") });
  assert.deepEqual([r.status, r.tekst, r.cors], [200, "2 melk\nbrood", APP]);
  assert.equal(r.gezien[0][1].messages[1].content[1].image_url.url, FOTO);
  assert.equal((await roep({ ai: zeg("LEEG") })).tekst, "");
});

test("andere sites, andere inhoud en te veel verzoeken komen niet bij de AI", async () => {
  for (const [o, status] of [[{ origin: "https://elders.test" }, 403], [{ method: "GET" }, 405], [{ body: "hallo" }, 400], [{ mag: false }, 429], [{ body: FOTO + "A".repeat(2_500_000) }, 413]]) {
    const r = await roep(o);
    assert.equal(r.status, status);
    assert.equal(r.gezien.length, 0);
  }
});

test("daglimiet en storing geven een eigen foutcode", async () => {
  const fout = m => async () => { throw new Error(m); };
  assert.equal((await roep({ ai: fout("4006: you have used up your daily free allocation of 10,000 neurons") })).status, 429);
  assert.equal((await roep({ ai: fout("capacity") })).status, 502);
});

test("het programma logt niets, en het adres staat ook in de beveiligingsregel", () => {
  assert.match(lees("cloudflare/handschrift/wrangler.jsonc"), /"observability": \{ "enabled": false \}/);
  assert.doesNotMatch(lees("cloudflare/handschrift/index.mjs"), /console\./);
  const adres = lees("js/handschrift.js").match(/const HANDSCHRIFT = "([^"]*)"/)[1];
  if (adres) assert.ok(lees("index.html").includes(new URL(adres).origin), "zet het adres achter connect-src");
});
