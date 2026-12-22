// Laadanimatie: producten vallen één voor één in een winkelmandje, dat daardoor echt voller wordt.
// De producten van je eigen lijstje eerst. De kleuren van het mandje staan bij .mandje in css/app.css.
"use strict";
const MANDVORM = {
  brood: '<path d="M14 44c0-14 14-22 34-22s34 8 34 22c0 6-4 9-7 10v20a5 5 0 0 1-5 5H26a5 5 0 0 1-5-5V54c-3-1-7-4-7-10z" fill="#D98B3A"/><path d="M22 44c0-9 11-14 26-14s26 5 26 14c0 4-3 6-6 6v21H28V50c-3 0-6-2-6-6z" fill="#FFE0A8"/><path d="M38 42l6 10M52 42l6 10" stroke="#E9B765" stroke-width="4" stroke-linecap="round"/>',
  zuivel: '<path d="M26 34h44v52H26z" fill="#FFFFFF"/><path d="M26 34l9-18h26l9 18z" fill="#D9ECFF"/><path d="M35 8h26v8H35z" fill="#2F7DF6"/><path d="M26 56c12-8 18 8 28 1 7-5 12-2 16 0v29H26z" fill="#2F7DF6"/>',
  agf: '<path d="M48 88 30 34c10-9 26-9 36 0z" fill="#FF8A2B"/><path d="M36 50l12 3M41 64l11 2M58 45l-9 2" stroke="#D9640F" stroke-width="3" stroke-linecap="round"/><path d="M48 32C34 28 28 18 30 8c10 2 17 9 18 20 2-12 9-20 20-20 1 12-6 21-20 24z" fill="#4FB24A"/>',
  koffie: '<path d="M24 26h48l4 58H20z" fill="#5A2A1B"/><path d="M24 26l5-12h38l5 12z" fill="#7C3F2A"/><path d="M22.5 46h51l1.7 24H20.8z" fill="#FFF4E3"/><ellipse cx="48" cy="58" rx="8" ry="10" fill="#5A2A1B" transform="rotate(28 48 58)"/><path d="M44 50c6 4-1 10 7 16" stroke="#FFF4E3" stroke-width="2.5" fill="none"/>',
  kaas: '<path d="M8 58 78 26c6 6 10 14 10 24v8z" fill="#FFE27A"/><path d="M8 58h80v20H8z" fill="#FFC21A"/><circle cx="30" cy="68" r="6" fill="#E89A00"/><circle cx="58" cy="65" r="4" fill="#E89A00"/><circle cx="74" cy="71" r="5" fill="#E89A00"/><ellipse cx="62" cy="47" rx="7" ry="4" fill="#F0AE12"/>',
  dranken: '<path d="M26 26h44l-6 58H32z" fill="#DDF1FF"/><path d="M28 40h40l-4 40H32z" fill="#FF8A2B"/><path d="M50 40 60 8l12 4" stroke="#FF5E87" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="42" cy="54" r="4" fill="#FFC58F"/><circle cx="54" cy="64" r="5" fill="#FFC58F"/><circle cx="43" cy="70" r="3" fill="#FFC58F"/>',
  ei: '<path d="M48 12c18 0 30 26 30 44S66 86 48 86 18 74 18 56s12-44 30-44z" fill="#FFF4E3"/><circle cx="48" cy="58" r="15" fill="#FFC21A"/><ellipse cx="43" cy="53" rx="4" ry="3" fill="#FFE27A"/>',
  drogist: '<path d="M28 34h40v46a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6z" fill="#9C6BFF"/><path d="M28 48h40v22H28z" fill="#FFFFFF"/><path d="M42 24h12v10H42z" fill="#D9CCFF"/><path d="M36 14h22a4 4 0 0 1 4 4v6H36z" fill="#FFD21E"/><path d="M48 52c5 6 7 8 7 11a7 7 0 0 1-14 0c0-3 2-5 7-11z" fill="#2FB7E8"/>',
  huishouden: '<path d="M30 30h30l12 16v36a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6V42c0-7 4-12 10-12z" fill="#19B5C9"/><rect x="32" y="12" width="22" height="18" rx="4" fill="#FF5E87"/><path d="M58 42c6 2 7 8 7 16h-7z" fill="#0B7C8C"/><circle cx="42" cy="64" r="13" fill="#FFFFFF"/><circle cx="42" cy="64" r="6" fill="#FFD21E"/>',
  dier: '<path d="M20 28 24 10l16 10h16l16-10 4 18c6 10 6 24 0 34-6 11-16 18-28 18S26 73 20 62c-6-10-6-24 0-34z" fill="#FF9F43"/><path d="M26 22l3-6 7 5zM70 22l-3-6-7 5z" fill="#FFD0A0"/><circle cx="35" cy="44" r="5" fill="#2A1459"/><circle cx="61" cy="44" r="5" fill="#2A1459"/><path d="M43 54h10l-5 6z" fill="#E8475A"/><path d="M48 60c-2 6-9 6-11 2M48 60c2 6 9 6 11 2M26 56l-14-2M26 62l-13 4M70 56l14-2M70 62l13 4" stroke="#2A1459" stroke-width="3" fill="none" stroke-linecap="round"/>',
  snoep: '<path d="M18 48 6 34v28zM78 48l12-14v28z" fill="#FF9BC0"/><circle cx="48" cy="48" r="28" fill="#FF5E87"/><path d="M48 20c10 9 10 18 0 28s-10 19 0 28M22 38c12-4 20 0 26 10s14 14 26 10" stroke="#FFFFFF" stroke-width="5" fill="none" stroke-linecap="round"/>',
  papier: '<rect x="18" y="24" width="50" height="56" rx="6" fill="#FFFFFF"/><ellipse cx="43" cy="24" rx="25" ry="9" fill="#DCE6F5"/><ellipse cx="43" cy="24" rx="9" ry="3.5" fill="#9C6BFF"/><path d="M68 24v52c6 4 10 0 14-2V34c0-6-6-10-14-10z" fill="#F1F5FC"/><path d="M26 46h34M26 60h34" stroke="#C9B3FF" stroke-width="3" stroke-dasharray="5 5"/>',
  baby: '<path d="M12 30h72v14c0 22-14 36-36 36S12 66 12 44z" fill="#FFFFFF"/><path d="M12 30h72v12H12z" fill="#7FC8FF"/><path d="M12 48c14 0 22 10 24 28M84 48c-14 0-22 10-24 28" stroke="#C9E6FF" stroke-width="4" fill="none"/><path d="M48 66c-9-6-10-10-6-13 3-2 6 0 6 3 0-3 3-5 6-3 4 3 3 7-6 13z" fill="#FF5E87"/>',
  vis: '<path d="M8 48c12-20 40-24 58-6l20-14c-4 14-4 26 0 40L66 54C48 72 20 68 8 48z" fill="#3FB6E8"/><path d="M8 48c12 20 40 24 58 6-18 4-40 4-58-6z" fill="#A9E1F8"/><circle cx="24" cy="44" r="4" fill="#1D0B45"/><path d="M38 38c4 6 4 12 0 18" stroke="#1D86B8" stroke-width="3" fill="none" stroke-linecap="round"/>',
  vlees: '<path d="M14 52c-4-20 14-36 38-34 22 2 34 16 30 34-4 20-22 28-40 28-16 0-25-12-28-28z" fill="#E8475A"/><path d="M22 52c-3-15 12-26 30-25 17 2 25 12 22 25-3 14-17 20-31 20-12 0-19-9-21-20z" fill="#FF8E98"/><circle cx="58" cy="44" r="9" fill="#FFF4E3"/><circle cx="58" cy="44" r="4" fill="#F1C7B2"/><path d="M30 54c6-2 10 2 14 6" stroke="#FFD3D6" stroke-width="4" fill="none" stroke-linecap="round"/>',
};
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
