// Basis: kleine hulpfuncties, datums en categorieën. Wordt als eerste geladen.
"use strict";
const $ = id => document.getElementById(id);
const esc = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const eur = v => v.toLocaleString("nl-NL", { style: "currency", currency: "EUR" });
const km1 = v => v.toLocaleString("nl-NL", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + " km";
const r2 = v => Math.round(v * 100) / 100;
function rnd(k) {
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) {
    h ^= k.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let t = (h >>> 0) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const norm = s =>
  String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9+&]+/g, " ")
    .trim();
const d0 = new Date(),
  TODAY = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, "0")}-${String(d0.getDate()).padStart(2, "0")}`;
const fdate = s => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("nl-NL", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const CAT = [
  ["boodschappen", "Boodschappen"],
  ["dranken", "Dranken"],
  ["drogist", "Drogist & verzorging"],
  ["baby", "Baby"],
  ["dier", "Dierenverzorging"],
  ["huishouden", "Huishouden"],
];
const CATN = Object.fromEntries(CAT);
const KW = [
  ["baby", /luier|pampers|\bbaby|billendoek|waterwipes|huggies|difrax|\bkids\b/],
  [
    "dier",
    /\bkat|katten|\bhond|honden|catisfaction|whiskas|felix|sheba|pedigree|brokken|vogelzaad|konijn|dierenvoer/,
  ],
  [
    "drogist",
    /deo|shampoo|conditioner|douchegel|showergel|tandpasta|tandenborstel|scheer|verband|inlegkruis|tampon|vitamine|lucovitaal|melatonine|omega 3|dagcreme|bodylotion|handzeep|make up|haarkleur|tissues|zakdoek|andrelon|head&shoulders|odorex|rexona|\bdove\b|\baxe\b|nivea|sensodyne|oral b|always|paracetamol/,
  ],
  [
    "huishouden",
    /wasmiddel|wasverzachter|wasparfum|wascapsule|vaatwas|afwas|toiletblok|\bwc\b|luchtverfris|ambi pur|febreze|swiffer|glorix|bleek|reinig|keukenpapier|keukenrol|toiletpapier|vuilniszak|biotex|glansspoel|handwas|vloerdoek/,
  ],
  [
    "dranken",
    /cola|fanta|sprite|\bbier\b|pils|wijn|cava|prosecco|\bsap\b|juice|ice tea|oasis|schweppes|tonic|\bwater\b|\bspa\b|frisdrank|taksi|fristi|punchy|soda|bubbly|electrolyte|heineken|grolsch|amstel/,
  ],
];
const cls = n => {
  const k = norm(n);
  for (const [c, re] of KW) if (re.test(k)) return c;
  return "boodschappen";
};

// Vaste pastelkleur (tint 0-359) per winkel, voor het label op de kaart.
const tint = id => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
