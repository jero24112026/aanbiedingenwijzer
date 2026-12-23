// Duidelijk maken wat je koopt: de verpakking bij elk product ("tray van 20 stuks"), de vraag "Bedoel je ...?"
// als een woord meer kan betekenen, en "Klopt niet" bij een verkeerde actie.
// Antwoorden en meldingen staan apart van S en gaan nooit naar een server. Het formaat is geschikt om later,
// alleen als de gebruiker dat wil, met de makers te delen:
//   aanbiedingenwijzer.keuzes = { eieren: "doos" }
//   aanbiedingenwijzer.fouten = [{ zoek, winkel, naam, omschrijving, datum }]
"use strict";
const MAX_FOUTEN = 200;
let KEUZES = lees("keuzes", {}),
  FOUTEN = lees("fouten", []);

// --- Verpakking ---
const eiAantal = o => {
  const m = (o.n + " " + o.f).match(/(\d+)\s*(?:stuks|st\b|eieren)/i);
  return m ? +m[1] : 0;
};
const isTray = o => eiAantal(o) >= 18 || /tray/i.test(o.n + " " + o.f);
const isEi = o => /\bei\b|eieren/.test(norm(o.n));
function maat(o) {
  if (isEi(o)) {
    const n = eiAantal(o);
    return n ? `${isTray(o) ? "tray" : "doos"} van ${n} stuks` : isTray(o) ? "tray" : (o.f || "").trim();
  }
  const f = (o.f || "").replace(/op=op|m\.u\.v.*|van de versafdeling/gi, "").replace(/^\s*alle\s+/i, "").replace(/[\s.,]+$/, "").trim();
  if (f.length <= 34 && /\d|^per\b|^los\b/i.test(f)) return f;
  const m = f.match(/(?:\b(?:per\s+)?(?:per|pak|zak|schaal|bak|kuip|fles|pot|blik|doos|net|krat|tray|stuk|beker)\s+(?:van\s+|à\s+|ca\.?\s+)*)?\d+(?:[.,]\d+)?(?:\s*(?:-|\/|of|tot|x)\s*\d+(?:[.,]\d+)?)?\s*(?:stuks|st|gram|gr|g|kilo|kg|liter|l|ml|cl)\b/i);
  return m ? m[0].trim() : (f.match(/\bper (?:stuk|zak|net|pak|bos|schaal|bak|doos|krop|fles|pot)\b/i) || [""])[0];
}
// Geen actie: de gewone verpakking uit de webwinkel (alleen AH en Jumbo; de grootte zegt bij een andere winkel "meestal").
function schapMaat(t, c) {
  if (!PROD || !PROD.woorden) return "";
  const b = bedoeld(t),
    k = norm(b.t),
    eigen = !!PROD.woorden[c];
  for (const w of [PROD.woorden[c], PROD.woorden["albert heijn"], PROD.woorden.jumbo]) {
    const p = w && (w[k] || w[k.split(" ").map(stem).join(" ")]);
    if (!p) continue;
    const o = { n: p[1], f: p[2] || (p[1].match(/\d+(?:[.,]\d+)?\s*(?:x\s*\d+\s*)?(?:stuks|gram|kg|g|ml|cl|l)\b/i) || [""])[0] };
    if (b.ok && !b.ok(o)) continue;
    const m = maat(o);
    if (m) return (eigen ? "" : "meestal ") + m;
  }
  return /^(ei|eieren)$/.test(k) && KEUZES.eieren ? (KEUZES.eieren === "tray" ? "tray" : "doos") : "";
}
// "2 × tray van 20 stuks (40 eieren)"
function maatHtml(it, o, c) {
  const m = o ? maat(o) : schapMaat(it.t, c);
  if (!m) return "";
  const n = o && isEi(o) ? eiAantal(o) : 0;
  return `<span class="maat">${it.q} × ${esc(m)}${n && it.q > 1 ? ` (${n * it.q} eieren)` : ""}</span>`;
}

// --- "Bedoel je ...?" --- Een antwoord is een ander zoekwoord (t) of een controle op de actie (ok).
const KLEINTOM = /cherry|snoep|snack|kerstoma/;
const BEDOEL = {
  eieren: { w: ["ei", "eitjes"], o: { doos: { n: "Doos (6 tot 12)", ok: o => !isTray(o) }, tray: { n: "Tray (18 of meer)", ok: isTray } } },
  koffie: {
    o: {
      gemalen: { n: "Gemalen", ok: o => !/bonen|pads|cups|capsule|oplos/.test(norm(o.n)) },
      bonen: { n: "Bonen", t: "koffiebonen" },
      pads: { n: "Pads", t: "koffiepads" },
      cups: { n: "Cups", t: "koffiecups" },
    },
  },
  paprika: { w: ["paprikas", "paprika s"], o: { gewoon: { n: "Gewone paprika", ok: o => !/punt|snoep|snack/.test(norm(o.n)) }, punt: { n: "Puntpaprika", t: "puntpaprika" } } },
  tomaten: { w: ["tomaat"], o: { gewoon: { n: "Gewone of tros", ok: o => !KLEINTOM.test(norm(o.n)) }, klein: { n: "Snoep of cherry", ok: o => KLEINTOM.test(norm(o.n)) } } },
  zalm: { o: { vers: { n: "Verse zalm", ok: o => !/rook|roasted/.test(norm(o.n)) }, gerookt: { n: "Gerookte zalm", t: "gerookte zalm" } } },
  bier: { w: ["biertjes"], o: { pils: { n: "Pils", t: "pils" }, speciaal: { n: "Speciaalbier", t: "speciaalbier" }, vrij: { n: "Alcoholvrij", t: "alcoholvrij bier" } } },
};
const BEDOELOP = new Map(Object.entries(BEDOEL).flatMap(([k, v]) => [k, ...(v.w || [])].map(w => [w, k])));
bedoeld = t => {
  const k = BEDOELOP.get(norm(t)),
    a = k && BEDOEL[k].o[KEUZES[k]];
  return { t: (a && a.t) || t, ok: (a && a.ok) || null };
};
function bedoelHtml(t, open) {
  const k = BEDOELOP.get(norm(t));
  if (!k || (KEUZES[k] && !open)) return "";
  const knop = (id, n) => `<button class="chip" data-bedoel="${k}|${id}" aria-pressed="${KEUZES[k] === id}">${esc(n)}</button>`;
  return `<div class="bedoel" role="group" aria-label="Wat bedoel je met ${esc(t)}"><span>Bedoel je:</span>${Object.entries(BEDOEL[k].o).map(([id, a]) => knop(id, a.n)).join("")}${knop("alles", "Maakt niet uit")}</div>`;
}

// --- "Klopt niet" ---
isFout = (t, o) => FOUTEN.length > 0 && FOUTEN.some(f => f.zoek === norm(bedoeld(t).t) && f.winkel === o.w && f.naam === o.n);
const kloptKnop = (t, o) => (o ? `<button class="lbtn klopt" data-klopt="${esc(norm(t))}" data-o="${esc(actieKey(o))}">Klopt niet</button>` : "");
const foutenVan = t => FOUTEN.filter(f => f.zoek === norm(bedoeld(t).t));
const herstelHtml = t => (foutenVan(t).length ? `<button class="lbtn" data-herstel="${esc(norm(t))}">Gemelde fouten terugzetten (${foutenVan(t).length})</button>` : "");

function keuzeKlaar() {
  bewaar("keuzes", KEUZES);
  bewaar("fouten", FOUTEN);
  ZOEK = { van: null, m: new Map() }; // het plan opnieuw laten zoeken
  renderList();
}
function foutMelden(t, key) {
  const o = OFF.find(x => actieKey(x) === key);
  if (!o) return;
  const oud = FOUTEN;
  FOUTEN = [{ zoek: norm(bedoeld(t).t), winkel: o.w, naam: o.n, omschrijving: o.f, datum: TODAY }, ...FOUTEN].slice(0, MAX_FOUTEN);
  keuzeKlaar();
  toast(`${o.n} telt niet meer mee voor ${t}`, () => {
    FOUTEN = oud;
    keuzeKlaar();
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-bedoel],[data-klopt],[data-herstel]"),
    d = b && b.dataset;
  if (!d) return;
  if (d.bedoel) {
    const [k, id] = d.bedoel.split("|");
    KEUZES = { ...KEUZES, [k]: id };
    keuzeKlaar();
  } else if (d.klopt) foutMelden(d.klopt, d.o);
  else if (d.herstel) {
    const weg = foutenVan(d.herstel);
    FOUTEN = FOUTEN.filter(f => !weg.includes(f));
    keuzeKlaar();
  }
});
