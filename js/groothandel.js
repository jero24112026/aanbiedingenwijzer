// Groothandels (Makro, Sligro, Hanos): daar kom je alleen binnen met een eigen pas. De app vraagt er één keer naar,
// na het welkomstscherm; daarna staat de keuze in de instellingen. Zonder pas doet een groothandel nergens mee.
// Prijzen van groothandels zijn in data/offers.json met btw (p) en zonder (x).
// S.pas is een lijst met winkels, of ontbreekt zolang de vraag niet beantwoord is. S.pas en S.zaak (onderneming)
// blijven op dit toestel en gaan bewust niet mee in INST_VELDEN (js/account.js).
"use strict";
const pasHtml = () =>
  KNOWN.filter(k => k[1] === "groot")
    .map(([n]) => {
      const c = norm(n);
      return `<label><input type="checkbox" value="${esc(c)}"${(S.pas || []).includes(c) ? " checked" : ""}> ${esc(n)}</label>`;
    })
    .join("") +
  `<label><input type="checkbox" value="zaak"${S.zaak ? " checked" : ""}> Ik heb een onderneming</label><p class="hint">Dan vergelijken we groothandels zonder btw. Terugvragen mag alleen over zakelijke inkopen, niet over boodschappen voor jezelf.</p>`;
const pasGekozen = el => [...el.querySelectorAll("input:checked")].map(i => i.value);

function pasZet(l) {
  S.pas = l.filter(c => METPAS.includes(c));
  S.zaak = l.includes("zaak");
  winkelsKiezen(); // haalt ook vaste winkels en het winkelfilter weg waar je niet meer in mag
  save();
  all();
  if (S.tab === "winkels") renderWinkels();
  groothandelLaden();
}
// Schapprijzen van AH en Jumbo om mee te vergelijken; alleen nodig met een pas.
function groothandelLaden() {
  if (PROD || !(S.pas || []).length) return;
  prodLaden().then(all, () => {});
}

// --- Vergelijken met de supermarkt ---
const EENHEID = { kilo: [1, "kg"], kg: [1, "kg"], gram: [0.001, "kg"], gr: [0.001, "kg"], g: [0.001, "kg"], liter: [1, "liter"], l: [1, "liter"], dl: [0.1, "liter"], cl: [0.01, "liter"], ml: [0.001, "liter"] };
const MAATRE = "(\\d+(?:,\\d+)?)\\s*(kilo|kg|gram|gr|g|liter|l|dl|cl|ml)\\b";
// "Doos 12 zakken - 120 gram" -> { v: 1.44, u: "kg" }; null als de inhoud niet duidelijk is.
function inhoudGroot(f) {
  const t = String(f || "").toLowerCase().replace(/(\d)\.(\d{3})\b/g, "$1$2").replace(/(\d)\.(\d)/g, "$1,$2"),
    getal = s => +s.replace(",", ".");
  if (/per (kilo|kg)\b/.test(t)) return { v: 1, u: "kg" };
  if (/\d\s*(-|of)\s*\d+(,\d+)?\s*(gram|gr|g|ml|cl)\b/.test(t)) return null; // "110-140 gram"
  const maten = [...t.matchAll(new RegExp(MAATRE, "g"))];
  if (maten.length > 1) return null;
  if (maten.length) {
    const [maat, u] = EENHEID[maten[0][2]],
      voor = t.slice(0, maten[0].index);
    let v = getal(maten[0][1]) * maat;
    // Alles ervoor telt mee: "2 trays van 6 x", "24 flesjes -", "10 porties x".
    for (const m of voor.matchAll(/(\d+)\s*(?:x|[a-z]+(?: [a-z]+)?\s*(?:x|-|à|van)|[a-z]+$)/g)) v *= +m[1];
    return v ? { v, u } : null;
  }
  const s = [...t.matchAll(/(\d+)\s*(stuks?|rollen|zakjes|cups|tabs|tabletten|scoops|wasbeurten)\b/g)];
  if (s.length === 1 && !/\d.*(\bx\b|à|-|van)/.test(t)) return { v: +s[0][1], u: "stuk" };
  return /^per stuk$/.test(t) ? { v: 1, u: "stuk" } : null;
}
// De goedkoopste gewone prijs bij AH of Jumbo voor dit woord op het lijstje, met de inhoud.
function supermarktprijs(t) {
  const k = norm(t),
    st = k.split(" ").map(stem).join(" ");
  let best = null;
  for (const w of Object.values((PROD && PROD.woorden) || {})) {
    const p = w[k] || w[st],
      i = p && p[3] && inhoudGroot(p[2]);
    if (i && (!best || p[3] / i.v < best.p / best.v)) best = { p: p[3], ...i };
  }
  return best;
}
// Woorden die er een ander product van maken: aardbeienjam is geen aardbeien, een kaaskroket geen kaas.
const ANDERS = /confitu|\bjam\b|siroop|saus|kroket|bitterbal|snack|chips|deeg|nougat|soep|mayo|\bdips?\b|puree|taart|broodje|croissant|koek|bonbon|praline|chocola|toast|stengel|tapenade|ragout|snoep|yoghurt|bouillon|poeder|topping|dessert|sticks|carpaccio|gerookt|gemarineerd|gegrild|fondue|crouton|pate\b|kruidenboter|smaakboter|spray|frites|fries|tosti|souflesse|burger|schnitzel|\bijs\b|noten|pinda|nootjes/g;
const anderProduct = (t, n) => (norm(n).match(ANDERS) || []).some(w => !norm(t).includes(w));
// De actie met het voordeel ten opzichte van de supermarkt, of null als hij niet goedkoper of niet te vergelijken is.
// Met een onderneming telt de prijs zonder btw; anders de prijs die je afrekent.
function groothandelActie(it, o) {
  const zelf = norm(o.n) === norm(it.t) ? o : null, // precies dit artikel op het lijstje gezet
    ref = supermarktprijs(it.t),
    pak = inhoudGroot(o.f),
    prijs = S.zaak && o.x ? o.x : o.e.p;
  if (!ref || !pak || !prijs || ref.u !== pak.u) return zelf;
  if (anderProduct(it.t, o.n)) return zelf;
  if (soort(it.t) ? soort(o.n) !== soort(it.t) : mq(norm(it.t).split(" ").filter(Boolean), o) < 3) return zelf;
  if (!S.zaak && pak.v > 6 * ref.v * it.q) return zelf; // voor thuis: geen emmer van 10 liter
  const hier = prijs / pak.v,
    daar = ref.p / ref.v,
    sav = r2((daar - hier) * ref.v);
  if (sav <= 0) return zelf;
  const txt = `${eur(hier)} per ${pak.u}${S.zaak && o.x ? " zonder btw" : ""}, supermarkt ${eur(daar)}`;
  return { ...o, e: { ...o.e, sav, approx: true }, gh: { ref: ref.v, pak: pak.v, txt } };
}
$("pas").addEventListener("change", e => {
  const c = e.target.value;
  pasZet(pasGekozen($("pas")));
  // De vinkjes zijn opnieuw getekend: zet de focus terug voor wie met het toetsenbord werkt.
  const v = $("pas").querySelector(`[value="${c}"]`);
  if (v) v.focus();
});

// De vraag bij het eerste gebruik. Wie de app al had, krijgt hem ook één keer.
function pasVragen(klaar) {
  if (S.pas) return klaar();
  const D = $("pasDlg");
  $("pasKeuze").innerHTML = pasHtml();
  $("pasKeuze").onchange = () =>
    ($("pasKlaar").textContent = pasGekozen($("pasKeuze")).length ? "Opslaan" : "Ik heb geen pas");
  $("pasKlaar").onclick = () => {
    pasZet(pasGekozen($("pasKeuze")));
    D.close();
    klaar();
  };
  D.oncancel = e => e.preventDefault(); // eerst antwoorden
  D.showModal();
}
