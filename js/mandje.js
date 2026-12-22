// Laadanimatie: producten vallen één voor één in een winkelmandje, dat daardoor echt voller wordt.
// De producten van je eigen lijstje eerst. De kleuren van het mandje staan bij .mandje in css/app.css.
"use strict";
// De tekeningen staan in js/tekeningen.js.
const MANDVORM = Object.fromEntries(
  ["brood", "zuivel", "agf", "koffie", "kaas", "dranken", "ei", "drogist", "huishouden", "dier", "snoep", "papier", "baby", "vis", "vlees"].map(n => [n, TEKENING[n]]),
);
// Welke tekening hoort bij een product; dranken, drogist, baby, dier en huishouden komen uit cls().
const MANDRE = [
  ["papier", /toiletpapier|keukenpapier|keukenrol|tissue|zakdoek/],
  ["kaas", /kaas/],
  ["koffie", /koffie|espresso|cappuccino/],
  ["ei", /\beieren\b|\bei\b/],
  ["vis", /zalm|\bvis|kabeljauw|tonijn|haring|garnal/],
  ["vlees", /vlees|gehakt|\bkip|worst|\bham\b|spek|burger|biefstuk/],
  ["zuivel", /melk|yoghurt|kwark|\bvla\b|boter|room/],
  ["brood", /brood|bol(len)?\b|croissant|cracker|beschuit/],
  ["snoep", /snoep|chocola|\bdrop\b|koek|chips/],
  ["agf", /wortel|groente|\bsla\b|toma|komkommer|paprika|appel|banan|fruit|aardappel|\bui(en)?\b/],
];
// Vaste plekken in het mandje, van de bodem tot boven de rand: [x, y, draaiing].
const MANDPLEK = [
  [82, 176, -8], [158, 177, 10], [120, 178, 4],
  [66, 144, 12], [174, 145, -12], [102, 143, -6], [139, 144, 8],
  [80, 110, -14], [160, 111, 14], [120, 107, -4],
  [100, 80, 10], [141, 80, -10],
];
function mandVormen(lijst) {
  const uit = new Set();
  for (const { t } of lijst) {
    const c = cls(t),
      k = norm(t),
      m = MANDRE.find(([, re]) => re.test(k));
    if (c === "dier" || c === "baby") uit.add(c);
    else if (m) uit.add(m[0]);
    else if (MANDVORM[c]) uit.add(c);
  }
  for (const n of Object.keys(MANDVORM)) uit.add(n);
  return [...uit].slice(0, MANDPLEK.length);
}
function mandjeHtml(tekst) {
  const dingen = mandVormen(S.list)
    .map((n, i) => {
      const [x, y, r] = MANDPLEK[i];
      return `<g transform="translate(${x} ${y}) rotate(${r}) scale(.54) translate(-48 -48)"><g class="valt" style="--i:${i}">${MANDVORM[n]}</g></g>`;
    })
    .join("");
  // De voorkant is een rooster met gaten, zodat je de producten erachter ziet stapelen.
  let gaten = "";
  for (const [y, b, n] of [[128, 154, 4], [165, 140, 4]])
    for (let i = 0; i < n; i++) gaten += `M${120 - b / 2 + (i * b) / n + 3} ${y}h${b / n - 6}v31h-${b / n - 6}z`;
  return `<div class="mandje"><svg viewBox="0 0 240 216" aria-hidden="true"><ellipse class="m-schaduw" cx="120" cy="206" rx="78" ry="7"/><g class="veert"><path class="m-hengsel" d="M46 116C52 22 188 22 194 116"/><path class="m-binnen" d="M34 116h172l-18 86H52z"/>${dingen}<path class="m-voor" fill-rule="evenodd" d="M34 116h172l-16 80a10 10 0 0 1-10 8H60a10 10 0 0 1-10-8z${gaten}"/><rect class="m-rand" x="26" y="108" width="188" height="15" rx="7.5"/></g></svg><p>${esc(tekst)}</p></div>`;
}

// Het hele scherm: mandjeStart() bij het begin van het laden, mandjeKlaar() als alles binnen is.
let mandNood = 0;
function mandjeStart(tekst) {
  const el = $("laden");
  el.innerHTML = mandjeHtml(tekst);
  el.classList.remove("uit");
  el.hidden = false;
  clearTimeout(mandNood);
  mandNood = setTimeout(mandjeWeg, 12000); // blijft het netwerk hangen, dan zit het mandje niet in de weg
}
function mandjeWeg() {
  clearTimeout(mandNood);
  $("laden").hidden = true;
  $("laden").innerHTML = "";
}
// Wat nog niet gevallen is, valt nu snel (samen hooguit 0,8 seconde), zodat het mandje altijd vol eindigt.
async function mandjeKlaar() {
  const el = $("laden");
  if (el.hidden) return;
  if (!rustig() && el.getAnimations) {
    const an = el.getAnimations({ subtree: true }).filter(a => a.effect.getComputedTiming().endTime < Infinity);
    const rest = Math.max(0, ...an.map(a => a.effect.getComputedTiming().endTime - (a.currentTime || 0)));
    for (const a of an) a.playbackRate = Math.max(1, rest / 800);
    const pauze = ms => new Promise(r => setTimeout(r, ms));
    await Promise.race([Promise.allSettled(an.map(a => a.finished)), pauze(1000)]);
    el.classList.add("uit");
    await pauze(200);
  }
  mandjeWeg();
}
$("laden").addEventListener("click", mandjeWeg); // tikken slaat de animatie over
