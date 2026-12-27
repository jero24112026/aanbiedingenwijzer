// Duidelijk maken wat je koopt: de verpakking bij elk product ("tray van 20 stuks") en "Klopt niet" bij een
// verkeerde actie. Welke soort je bedoelt, staat in js/varianten.js.
// Meldingen staan apart van S en gaan nooit naar een server. Het formaat is geschikt om later, alleen als de
// gebruiker dat wil, met de makers te delen:
//   aanbiedingenwijzer.fouten = [{ zoek, winkel, naam, omschrijving, datum }]
"use strict";
const MAX_FOUTEN = 200;
let FOUTEN = lees("fouten", []);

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
  // Kennen we de gewone prijs bij deze winkel, dan hoort de maat bij dezelfde verpakking.
  const s = schapProduct(t, c),
    sm = s && maat(s).replace(/^per (?=\d)/i, "");
  if (sm) return sm;
  if (!PROD || !PROD.woorden) return "";
  const b = bedoeld(t),
    k = norm(b.t),
    eigen = !!PROD.woorden[c];
  for (const w of [PROD.woorden[c], PROD.woorden["albert heijn"], PROD.woorden.jumbo]) {
    const p = w && (w[norm(t)] || w[k] || w[k.split(" ").map(stem).join(" ")]);
    if (!p) continue;
    const o = { n: p[1], f: p[2] || (p[1].match(/\d+(?:[.,]\d+)?\s*(?:x\s*\d+\s*)?(?:stuks|gram|kg|g|ml|cl|l)\b/i) || [""])[0] };
    if (b.ok && !b.ok(o)) continue;
    const m = maat(o);
    if (m) return (eigen ? "" : "meestal ") + m;
  }
  return (norm(t).match(/^(doos|tray) eieren/) || ["", ""])[1];
}
// "2 × tray van 20 stuks (40 eieren)"
function maatHtml(it, o, c) {
  const m = o ? maat(o) : schapMaat(it.t, c);
  if (!m) return "";
  const n = o && isEi(o) ? eiAantal(o) : 0;
  return `<span class="maat">${it.q} × ${esc(m)}${n && it.q > 1 ? ` (${n * it.q} eieren)` : ""}</span>`;
}

// --- "Klopt niet" ---
isFout = (t, o) => FOUTEN.length > 0 && FOUTEN.some(f => f.zoek === norm(t) && f.winkel === o.w && f.naam === o.n);
const kloptKnop = (t, o) => (o ? `<button class="lbtn klopt" data-klopt="${esc(norm(t))}" data-o="${esc(actieKey(o))}">Klopt niet</button>` : "");
const foutenVan = t => FOUTEN.filter(f => f.zoek === norm(t));
const herstelHtml = t => (foutenVan(t).length ? `<button class="lbtn" data-herstel="${esc(norm(t))}">Gemelde fouten terugzetten (${foutenVan(t).length})</button>` : "");

function foutKlaar() {
  bewaar("fouten", FOUTEN);
  ZOEK = { van: null, m: new Map() }; // het plan opnieuw laten zoeken
  renderList();
}
function foutMelden(t, key) {
  const o = OFF.find(x => actieKey(x) === key);
  if (!o) return;
  const oud = FOUTEN;
  FOUTEN = [{ zoek: norm(t), winkel: o.w, naam: o.n, omschrijving: o.f, datum: TODAY }, ...FOUTEN].slice(0, MAX_FOUTEN);
  foutKlaar();
  toast(`${o.n} telt niet meer mee voor ${t}`, () => {
    FOUTEN = oud;
    foutKlaar();
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-klopt],[data-herstel]"),
    d = b && b.dataset;
  if (!d) return;
  if (d.klopt) foutMelden(d.klopt, d.o);
  else if (d.herstel) {
    const weg = foutenVan(d.herstel);
    FOUTEN = FOUTEN.filter(f => !weg.includes(f));
    foutKlaar();
  }
});
