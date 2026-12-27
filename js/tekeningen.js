// Eigen producttekeningen en de herkenbare kleur per winkel. Geen foto's of logo's, dus niets van een ander domein.
"use strict";
const TEKENING = {
  agf: '<path d="M48 88 30 34c10-9 26-9 36 0z" fill="#FF8A2B"/><path d="M36 50l12 3M41 64l11 2M58 45l-9 2" stroke="#D9640F" stroke-width="3" stroke-linecap="round"/><path d="M48 32C34 28 28 18 30 8c10 2 17 9 18 20 2-12 9-20 20-20 1 12-6 21-20 24z" fill="#4FB24A"/>',
  baby: '<path d="M12 30h72v14c0 22-14 36-36 36S12 66 12 44z" fill="#FFFFFF"/><path d="M12 30h72v12H12z" fill="#7FC8FF"/><path d="M12 48c14 0 22 10 24 28M84 48c-14 0-22 10-24 28" stroke="#C9E6FF" stroke-width="4" fill="none"/><path d="M48 66c-9-6-10-10-6-13 3-2 6 0 6 3 0-3 3-5 6-3 4 3 3 7-6 13z" fill="#FF5E87"/>',
  bessen: '<circle cx="32" cy="58" r="19" fill="#4454D6"/><circle cx="64" cy="60" r="20" fill="#3441B8"/><circle cx="49" cy="34" r="19" fill="#6473F0"/><path d="M43 30l6-5 6 5-2 7h-8zM58 56l6-5 6 5-2 7h-8zM26 54l6-5 6 5-2 7h-8z" fill="#1E2675"/><path d="M58 20c4-12 16-14 24-10-3 10-14 15-24 10z" fill="#58B947"/>',
  brood: '<path d="M14 44c0-14 14-22 34-22s34 8 34 22c0 6-4 9-7 10v20a5 5 0 0 1-5 5H26a5 5 0 0 1-5-5V54c-3-1-7-4-7-10z" fill="#D98B3A"/><path d="M22 44c0-9 11-14 26-14s26 5 26 14c0 4-3 6-6 6v21H28V50c-3 0-6-2-6-6z" fill="#FFE0A8"/><path d="M38 42l6 10M52 42l6 10" stroke="#E9B765" stroke-width="4" stroke-linecap="round"/>',
  diepvries: '<path d="M34 46h28l-14 42z" fill="#E9A23B"/><path d="M40 56l14 12M56 56 43 72" stroke="#C77F1C" stroke-width="3"/><circle cx="37" cy="36" r="15" fill="#FF9BC0"/><circle cx="59" cy="36" r="15" fill="#FFF1C9"/><circle cx="48" cy="22" r="15" fill="#8C5A3C"/><circle cx="54" cy="9" r="5" fill="#E8475A"/>',
  dier: '<path d="M20 28 24 10l16 10h16l16-10 4 18c6 10 6 24 0 34-6 11-16 18-28 18S26 73 20 62c-6-10-6-24 0-34z" fill="#FF9F43"/><path d="M26 22l3-6 7 5zM70 22l-3-6-7 5z" fill="#FFD0A0"/><circle cx="35" cy="44" r="5" fill="#2A1459"/><circle cx="61" cy="44" r="5" fill="#2A1459"/><path d="M43 54h10l-5 6z" fill="#E8475A"/><path d="M48 60c-2 6-9 6-11 2M48 60c2 6 9 6 11 2M26 56l-14-2M26 62l-13 4M70 56l14-2M70 62l13 4" stroke="#2A1459" stroke-width="3" fill="none" stroke-linecap="round"/>',
  dranken: '<path d="M26 26h44l-6 58H32z" fill="#DDF1FF"/><path d="M28 40h40l-4 40H32z" fill="#FF8A2B"/><path d="M50 40 60 8l12 4" stroke="#FF5E87" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="42" cy="54" r="4" fill="#FFC58F"/><circle cx="54" cy="64" r="5" fill="#FFC58F"/><circle cx="43" cy="70" r="3" fill="#FFC58F"/>',
  drogist: '<path d="M28 34h40v46a6 6 0 0 1-6 6H34a6 6 0 0 1-6-6z" fill="#9C6BFF"/><path d="M28 48h40v22H28z" fill="#FFFFFF"/><path d="M42 24h12v10H42z" fill="#D9CCFF"/><path d="M36 14h22a4 4 0 0 1 4 4v6H36z" fill="#FFD21E"/><path d="M48 52c5 6 7 8 7 11a7 7 0 0 1-14 0c0-3 2-5 7-11z" fill="#2FB7E8"/>',
  ei: '<path d="M48 12c18 0 30 26 30 44S66 86 48 86 18 74 18 56s12-44 30-44z" fill="#FFF4E3"/><circle cx="48" cy="58" r="15" fill="#FFC21A"/><ellipse cx="43" cy="53" rx="4" ry="3" fill="#FFE27A"/>',
  garnaal: '<path d="M70 22C40 8 12 26 14 52c2 22 24 32 42 26 8-3 8-12 0-12-14 1-22-6-21-16 1-12 14-17 30-10 10 4 16-13 5-18z" fill="#FF8364"/><path d="M34 21l8 17M20 34l17 9M15 53l20-2M24 70l14-9M42 79l5-13" stroke="#FFC4B0" stroke-width="4" stroke-linecap="round"/><path d="M56 78l18 8-4-10 12-1-26-9z" fill="#E8543A"/><circle cx="66" cy="29" r="3.5" fill="#2A0F1E"/><path d="M74 25c8-2 12-8 13-15M73 29c8 1 14-2 18-7" stroke="#E8543A" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
  gehakt: '<rect x="8" y="26" width="80" height="50" rx="10" fill="#FFFFFF"/><rect x="14" y="32" width="68" height="38" rx="7" fill="#E8475A"/><path d="M20 42c8-8 12 8 20 0s12 8 20 0 10 6 16 0M20 53c8-8 12 8 20 0s12 8 20 0 10 6 16 0M20 63c8-7 12 7 20 0s12 7 20 0 10 5 16 0" stroke="#FFA3A8" stroke-width="4" fill="none" stroke-linecap="round"/>',
  houdbaar: '<path d="M22 22h52v52H22z" fill="#E8475A"/><path d="M22 36h52v24H22z" fill="#FFF4E3"/><ellipse cx="48" cy="22" rx="26" ry="8" fill="#C5CEDC"/><ellipse cx="48" cy="22" rx="19" ry="5" fill="#E9EEF5"/><path d="M22 74c0 5 12 9 26 9s26-4 26-9z" fill="#B8313F"/><circle cx="48" cy="48" r="9" fill="#FF5A3C"/><path d="M48 40c2-4 6-4 8-4-1 4-4 5-8 4z" fill="#4FB24A"/>',
  huishouden: '<path d="M30 30h30l12 16v36a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6V42c0-7 4-12 10-12z" fill="#19B5C9"/><rect x="32" y="12" width="22" height="18" rx="4" fill="#FF5E87"/><path d="M58 42c6 2 7 8 7 16h-7z" fill="#0B7C8C"/><circle cx="42" cy="64" r="13" fill="#FFFFFF"/><circle cx="42" cy="64" r="6" fill="#FFD21E"/>',
  kaas: '<path d="M8 58 78 26c6 6 10 14 10 24v8z" fill="#FFE27A"/><path d="M8 58h80v20H8z" fill="#FFC21A"/><circle cx="30" cy="68" r="6" fill="#E89A00"/><circle cx="58" cy="65" r="4" fill="#E89A00"/><circle cx="74" cy="71" r="5" fill="#E89A00"/><ellipse cx="62" cy="47" rx="7" ry="4" fill="#F0AE12"/>',
  koffie: '<path d="M24 26h48l4 58H20z" fill="#5A2A1B"/><path d="M24 26l5-12h38l5 12z" fill="#7C3F2A"/><path d="M22.5 46h51l1.7 24H20.8z" fill="#FFF4E3"/><ellipse cx="48" cy="58" rx="8" ry="10" fill="#5A2A1B" transform="rotate(28 48 58)"/><path d="M44 50c6 4-1 10 7 16" stroke="#FFF4E3" stroke-width="2.5" fill="none"/>',
  maaltijd: '<path d="M10 46h76c0 20-14 34-38 34S10 66 10 46z" fill="#FF7A45"/><path d="M10 46h76v7H11z" fill="#FFB48E"/><ellipse cx="48" cy="46" rx="38" ry="7" fill="#FFE08A"/><circle cx="36" cy="45" r="4" fill="#4FB24A"/><circle cx="54" cy="47" r="4" fill="#E8475A"/><path d="M34 32c-5-6 5-9 0-16M50 32c-5-6 5-9 0-16M66 32c-5-6 5-9 0-16" stroke="#C9B3FF" stroke-width="4" fill="none" stroke-linecap="round"/>',
  meloen: '<path d="M6 36a42 42 0 0 0 84 0z" fill="#7CC243"/><path d="M12 36a36 36 0 0 0 72 0z" fill="#F4F7C0"/><path d="M17 36a31 31 0 0 0 62 0z" fill="#FFB24D"/><path d="M34 44l3 6M48 46v7M62 44l-3 6M42 56l2 5M54 56l-2 5" stroke="#FFF4D6" stroke-width="4" stroke-linecap="round"/>',
  olie: '<path d="M40 8h16v10H40z" fill="#C9862B"/><path d="M41 18h14v12c0 6 11 8 11 20v32a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V50c0-12 11-14 11-20z" fill="#A8BF2E"/><path d="M30 54h36v20H30z" fill="#FFF8DC"/><ellipse cx="45" cy="64" rx="6" ry="4.5" fill="#6B8A1E"/><path d="M50 62c5-5 9-4 11-4-1 4-5 7-11 6" fill="#94B136"/>',
  ontbijt: '<path d="M12 48h64c0 20-12 32-32 32S12 68 12 48z" fill="#2F7DF6"/><ellipse cx="44" cy="48" rx="32" ry="8" fill="#FFFFFF"/><circle cx="32" cy="46" r="5" fill="#E9A23B"/><circle cx="44" cy="50" r="5" fill="#F5C15D"/><circle cx="55" cy="46" r="5" fill="#E9A23B"/><path d="M58 44l22-26" stroke="#C5CEDC" stroke-width="6" stroke-linecap="round"/>',
  papier: '<rect x="18" y="24" width="50" height="56" rx="6" fill="#FFFFFF"/><ellipse cx="43" cy="24" rx="25" ry="9" fill="#DCE6F5"/><ellipse cx="43" cy="24" rx="9" ry="3.5" fill="#9C6BFF"/><path d="M68 24v52c6 4 10 0 14-2V34c0-6-6-10-14-10z" fill="#F1F5FC"/><path d="M26 46h34M26 60h34" stroke="#C9B3FF" stroke-width="3" stroke-dasharray="5 5"/>',
  snoep: '<path d="M18 48 6 34v28zM78 48l12-14v28z" fill="#FF9BC0"/><circle cx="48" cy="48" r="28" fill="#FF5E87"/><path d="M48 20c10 9 10 18 0 28s-10 19 0 28M22 38c12-4 20 0 26 10s14 14 26 10" stroke="#FFFFFF" stroke-width="5" fill="none" stroke-linecap="round"/>',
  vis: '<path d="M8 48c12-20 40-24 58-6l20-14c-4 14-4 26 0 40L66 54C48 72 20 68 8 48z" fill="#3FB6E8"/><path d="M8 48c12 20 40 24 58 6-18 4-40 4-58-6z" fill="#A9E1F8"/><circle cx="24" cy="44" r="4" fill="#1D0B45"/><path d="M38 38c4 6 4 12 0 18" stroke="#1D86B8" stroke-width="3" fill="none" stroke-linecap="round"/>',
  vlees: '<path d="M14 52c-4-20 14-36 38-34 22 2 34 16 30 34-4 20-22 28-40 28-16 0-25-12-28-28z" fill="#E8475A"/><path d="M22 52c-3-15 12-26 30-25 17 2 25 12 22 25-3 14-17 20-31 20-12 0-19-9-21-20z" fill="#FF8E98"/><circle cx="58" cy="44" r="9" fill="#FFF4E3"/><circle cx="58" cy="44" r="4" fill="#F1C7B2"/><path d="M30 54c6-2 10 2 14 6" stroke="#FFD3D6" stroke-width="4" fill="none" stroke-linecap="round"/>',
  wijn: '<path d="M40 8h16v20c0 8 12 10 12 24v28a8 8 0 0 1-8 8H36a8 8 0 0 1-8-8V52c0-14 12-16 12-24z" fill="#5B1737"/><path d="M40 8h16v12H40z" fill="#FFC21A"/><path d="M28 54h40v20H28z" fill="#FFF4E3"/><circle cx="44" cy="62" r="4" fill="#9C2A5B"/><circle cx="52" cy="62" r="4" fill="#9C2A5B"/><circle cx="48" cy="69" r="4" fill="#9C2A5B"/>',
  zuivel: '<path d="M26 34h44v52H26z" fill="#FFFFFF"/><path d="M26 34l9-18h26l9 18z" fill="#D9ECFF"/><path d="M35 8h26v8H35z" fill="#2F7DF6"/><path d="M26 56c12-8 18 8 28 1 7-5 12-2 16 0v29H26z" fill="#2F7DF6"/>',
  pasta: '<path d="M8 48h80c0 21-15 32-40 32S8 69 8 48z" fill="#FFFFFF"/><path d="M8 48h80c0 4-1 8-2 11H10c-1-3-2-7-2-11z" fill="#E4DCF5"/><path d="M16 46c0-16 14-24 32-24s32 8 32 24z" fill="#FFD25E"/><path d="M22 44c4-12 14-14 18-4s14 8 16-2 14-6 16 6M30 32c6-6 14-4 18 2s12 4 16-2" stroke="#E9A21B" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="48" cy="27" rx="15" ry="8" fill="#E8475A"/><path d="M46 22c2-6 9-7 13-5-2 5-7 8-13 5z" fill="#4FB24A"/>',
  kip: '<path d="M20 34c4-18 30-24 46-10s14 36-2 44c-10 5-20 2-28 6l-10-10c4-8-8-16-6-30z" fill="#D98B3A"/><path d="M28 36c3-11 20-16 31-8" stroke="#F3B976" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M28 64l9 9-14 14a6 6 0 0 1-9-3 6 6 0 0 1-3-8z" fill="#FFF4E3"/>',
  gourmet: '<path d="M8 40h54v12a14 14 0 0 1-14 14H22A14 14 0 0 1 8 52z" fill="#5A5570"/><path d="M60 42h28v9H60z" fill="#D98B3A"/><ellipse cx="35" cy="40" rx="27" ry="8" fill="#787295"/><circle cx="27" cy="38" r="8" fill="#E8475A"/><path d="M34 34h16v9H34z" fill="#FFC21A"/><path d="M24 28c-4-5 4-8 0-13M38 26c-4-5 4-8 0-13" stroke="#C9B3FF" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M20 78c0-6 5-6 5-10 6 4 7 7 7 10zM40 78c0-6 5-6 5-10 6 4 7 7 7 10z" fill="#FF8A2B"/>',
  stamp: '<ellipse cx="48" cy="58" rx="42" ry="24" fill="#FFFFFF"/><ellipse cx="48" cy="56" rx="34" ry="17" fill="#E4DCF5"/><path d="M20 54c0-12 10-10 14-18s18-8 24 0 18 6 18 18c0 8-12 12-28 12s-28-4-28-12z" fill="#7DBB4C"/><path d="M30 50l6 3M46 44l6-3M60 52l6 2M42 57l7 1" stroke="#4C8A2B" stroke-width="4" stroke-linecap="round"/><path d="M34 34c10-12 26-10 32 2" stroke="#A83E2B" stroke-width="12" fill="none" stroke-linecap="round"/>',
  nasi: '<path d="M8 50h80c0 20-15 32-40 32S8 70 8 50z" fill="#2F7DF6"/><path d="M14 50c0-14 14-24 34-24s34 10 34 24z" fill="#F0C27A"/><circle cx="24" cy="44" r="3" fill="#4FB24A"/><circle cx="74" cy="43" r="3" fill="#E8475A"/><circle cx="68" cy="34" r="3" fill="#4FB24A"/><path d="M28 36c2-14 34-14 36 0 1 8-8 10-18 10S27 44 28 36z" fill="#FFFFFF"/><circle cx="46" cy="33" r="7" fill="#FFC21A"/>',
};
// Producten met een eigen tekening; de rest krijgt de tekening van de afdeling (zie aisle in js/plan.js).
const TEKENRE = [
  ["baby", /luier|pampers|billendoek|\bbaby(?!bel)/],
  ["papier", /toiletpapier|keukenpapier|keukenrol|tissue|zakdoek/],
  ["kaas", /(?<!pinda)kaas(?!stengel|broodje|saus)/],
  ["vlees", /filet americain|salami|leverworst|\bham\b|\bpate\b|vleeswaren/],
  ["ontbijt", /pindakaas/],
  ["koffie", /koffie|espresso|cappuccino|senseo/],
  ["ei", /\beieren\b|\bei\b/],
  ["garnaal", /garnal/],
  ["vis", /zalm|\bvis\b|kabeljauw|tonijn|haring|forel|makreel/],
  ["gehakt", /gehakt/],
  ["meloen", /meloen/],
  ["bessen", /bessen|bosvruchten/],
  ["olie", /olijfolie|zonnebloemolie/],
  ["wijn", /\bwijn|prosecco|\bcava\b|champagne|merlot|chardonnay/],
];
// Welke tekening hoort bij deze naam? o is de actie, als die er is.
function tekenNaam(t, o) {
  const k = norm(t);
  if (o ? o.c === "dier" : cls(t) === "dier") return "dier";
  for (const [n, re] of TEKENRE) if (re.test(k)) return n;
  const a = aisle({ it: { t } }, o);
  return TEKENING[a] ? a : "houdbaar";
}
const tekenSvg = n => `<svg class="tek" viewBox="0 0 96 96" aria-hidden="true">${TEKENING[n]}</svg>`;
const teken = (t, o) => `<span class="tegel">${tekenSvg(tekenNaam(t, o))}</span>`;
// Een gerecht, op naam en anders op soort (zie data/gerechten.json).
const GERTEKEN = [
  ["gourmet", /gourmet|fondue|bbq|barbecue/],
  ["garnaal", /garnal/],
  ["pasta", /pasta|spaghetti|penne|macaroni|lasagne|gnocchi|bolognese|carbonara|arrabbiata/],
  ["stamp", /stamp|hutspot|boerenkool|zuurkool|andijvie/],
  ["vis", /\bvis|zalm|mosselen|tonijn|kabeljauw|lekkerbek/],
  ["maaltijd", /soep|stoof|goulash|bourguignon|moussaka|witlof|shepherd|hachee|chili|curry|kerrie|\bdal\b|ramen/],
  ["kip", /\bkip|sate/],
  ["ei", /omelet|quiche|shakshuka|pannenkoek/],
  ["nasi", /nasi|rijst|risotto|paella|bami|noedel|wok/],
  ["brood", /burger|shoarma|falafel|pizza|flammkuchen|wrap|fajita|enchilada|brood/],
  ["kaas", /kaas/],
  ["vlees", /biefstuk|rollade|speklap|karbonade|schnitzel|slavink|worst|gehaktbal|varkenshaas|ribs|brisket|wellington|\blam|\bwild|\beend|tomahawk|pork/],
  ["agf", /salade|paprika|groente|gado|aardappel/],
];
function gerechtTeken(naam) {
  const k = norm(naam),
    m = GERTEKEN.find(([, re]) => re.test(k));
  return `<span class="tegel">${tekenSvg(m ? m[0] : "maaltijd")}</span>`;
}

// Achtergrond en letterkleur per winkel. Naar het oog gekozen, met genoeg contrast (zie tests/ontwerp.test.js).
const WINKELKLEUR = {
  "albert heijn": ["#00a0e2", "#00203a"],
  jumbo: ["#ffc800", "#1d0b45"],
  lidl: ["#0050aa", "#ffffff"],
  aldi: ["#ff7a1a", "#2b0f00"],
  plus: ["#7ab51d", "#0f2400"],
  dirk: ["#e3000f", "#ffffff"],
  vomar: ["#ffe14d", "#8a0014"],
  hoogvliet: ["#1a6fc4", "#ffffff"],
  dekamarkt: ["#c4122f", "#ffffff"],
  poiesz: ["#ffa01e", "#3a0d00"],
  kruidvat: ["#d1003f", "#ffffff"],
  etos: ["#0b7f7a", "#ffffff"],
  da: ["#3b5fc9", "#ffffff"],
  trekpleister: ["#d9006c", "#ffffff"],
  action: ["#0a62b5", "#ffffff"],
  "pets place": ["#9acb3c", "#14290a"],
  nettorama: ["#f07d00", "#2b0f00"],
  welkoop: ["#0a7a3d", "#ffffff"],
  "die grenze": ["#ffb400", "#1b1b1b"],
};
const wkleur = c => WINKELKLEUR[c] || ["#c9b3ff", "#1d0b45"];
const wstijl = c => `--wk:${wkleur(c)[0]};--wf:${wkleur(c)[1]}`;
