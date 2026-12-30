// Rondleiding voor nieuwe gebruikers: een donkere laag, het onderdeel uitgelicht en een ballon met uitleg.
// Daarnaast losse tips die één keer verschijnen op het moment dat ze nuttig zijn.
// Wat iemand gezien heeft, staat in localStorage onder aanbiedingenwijzer.rondleiding.
"use strict";
const STAPPEN = [
  { doel: "#town", tab: "profiel", deel: "reis", titel: "Je woonplaats", tekst: "Vul je woonplaats in. Daarmee zoekt de app winkels bij jou in de buurt." },
  { doel: "#km", tab: "profiel", deel: "reis", titel: "Reisafstand en vervoer", tekst: "Hoe ver wil je reizen, en hoe? Met de auto tellen we de parkeerkosten mee." },
  { doel: "#vast", tab: "profiel", deel: "winkels", titel: "Je vaste winkels", tekst: "Kies één of meer winkels waar je altijd komt, bijvoorbeeld Albert Heijn en Lidl. Een extra winkel alleen als je daar genoeg bespaart." },
  { doel: ".priv", tab: "profiel", deel: "app", titel: "Jouw gegevens", tekst: "Je lijstje en instellingen blijven op dit toestel. Hier lees je meer en wis je alles." },
  { doel: "#addIn", tab: "lijst", titel: "Zet iets op je lijstje", tekst: "Typ wat je nodig hebt. ‘Kaas’ vindt alle kaasacties; kies je een suggestie, dan vergelijk je precies dat product." },
  { doel: "#inlezen", tab: "lijst", titel: "Lijstje of recept inlezen", tekst: "Tik hier en maak een foto, kies een schermafdruk of plak de tekst. De app haalt de boodschappen eruit en vraagt wat je al in huis hebt." },
  { doel: "#plan", tab: "winkels", titel: "Waar haal je wat", tekst: "Per winkel zie je wat je daar in de aanbieding haalt, met reistijd en parkeren. Vink af terwijl je winkelt." },
  { doel: ".route", tab: "winkels", titel: "Je looproute", tekst: "Zet de afdelingen in de volgorde waarin jij door de winkel loopt. Je afvinklijst volgt die volgorde." },
  { doel: "#tabEten", tab: "lijst", titel: "Wat eten we?", tekst: "Geef aan waar je zin in hebt en krijg gerechten voorgesteld. De boodschappen zet je in één keer op je lijstje." },
  { doel: "#tabAanb", tab: "lijst", titel: "Alle aanbiedingen", tekst: "Blader door alle acties, ook die van volgende week. Met één tik zet je iets op je lijstje." },
  { doel: "#vergKnop", tab: "lijst", titel: "Is dit een goede prijs?", tekst: "Twijfel je in de winkel? Tik hier en maak een foto van het schapkaartje. Je ziet waar het goedkoper is en zet het op je lijstje of wenslijstje." },
  { doel: "#menuKnop", tab: "lijst", titel: "Menu en opties", tekst: "Hier vind je je profiel en deze rondleiding. Wat bij één scherm hoort, staat naast de titel onder Opties." },
];

const RL = Object.assign({ klaar: false, tips: {} }, lees("rondleiding", {}));
const rlBewaar = () => bewaar("rondleiding", RL);
let rlStap = -1,
  rlTerug = null;

function rlDoel(s) {
  const el = document.querySelector(s.doel);
  if (!el || el.closest("[hidden]")) return null;
  return el.closest("label") || el;
}

function rondleiding(begin = 0) {
  rlTerug = document.activeElement;
  $("tour").hidden = false;
  document.addEventListener("keydown", rlToets);
  addEventListener("resize", rlPlaats);
  addEventListener("scroll", rlPlaats, { passive: true });
  rlNaar(begin, 1);
}

function rlNaar(i, richting) {
  // Sla stappen over waarvan het onderdeel nu niet in beeld is (bijvoorbeeld nog geen plan).
  while (i >= 0 && i < STAPPEN.length) {
    const s = STAPPEN[i];
    if (s.tab && S.tab !== s.tab) tab(s.tab);
    if (s.deel) profielTab(s.deel);
    if (rlDoel(s)) break;
    i += richting;
  }
  if (i < 0 || i >= STAPPEN.length) return rlStop();
  rlStap = i;
  const s = STAPPEN[i],
    el = rlDoel(s);
  const hoog = el.getBoundingClientRect().height > innerHeight * 0.5;
  el.scrollIntoView({ block: hoog ? "start" : "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  $("tourTitel").textContent = s.titel;
  $("tourTekst").textContent = s.tekst;
  $("tourTeller").textContent = `Stap ${i + 1} van ${STAPPEN.length}`;
  $("tourVorige").hidden = i === 0;
  $("tourVolgende").textContent = i === STAPPEN.length - 1 ? "Klaar" : "Volgende";
  rlPlaats();
  setTimeout(rlPlaats, 400);
  setTimeout(rlPlaats, 900);
  $("tourVolgende").focus({ preventScroll: true });
}

// Zet het uitgelichte gat over het onderdeel en de ballon ernaast, binnen het scherm.
function rlPlaats() {
  if (rlStap < 0) return;
  const el = rlDoel(STAPPEN[rlStap]);
  if (!el) return;
  const r = el.getBoundingClientRect(),
    m = 6,
    gat = $("tourGat"),
    bal = $("tourBallon");
  Object.assign(gat.style, {
    left: r.left - m + "px",
    top: r.top - m + "px",
    width: r.width + 2 * m + "px",
    height: r.height + 2 * m + "px",
  });
  const bw = bal.offsetWidth,
    bh = bal.offsetHeight,
    vw = innerWidth,
    vh = innerHeight,
    ruimte = 14;
  let kant = "onder",
    y = r.bottom + m + ruimte;
  if (y + bh > vh - 8) {
    kant = "boven";
    y = r.top - m - ruimte - bh;
  }
  if (y < 8) {
    // Groot onderdeel: de ballon onderin het scherm, over het onderdeel heen.
    kant = "in";
    y = vh - bh - 12;
  }
  const x = Math.max(8, Math.min(vw - bw - 8, r.left + r.width / 2 - bw / 2));
  bal.style.left = x + "px";
  bal.style.top = y + "px";
  bal.dataset.kant = kant;
  bal.style.setProperty("--pijl", Math.max(16, Math.min(bw - 16, r.left + r.width / 2 - x)) + "px");
}

function rlStop() {
  rlStap = -1;
  $("tour").hidden = true;
  document.removeEventListener("keydown", rlToets);
  removeEventListener("resize", rlPlaats);
  removeEventListener("scroll", rlPlaats);
  RL.klaar = true;
  rlBewaar();
  if (rlTerug && rlTerug.focus) rlTerug.focus({ preventScroll: true });
}

function rlToets(e) {
  if (e.key === "Escape") rlStop();
  else if (e.key === "ArrowRight") rlNaar(rlStap + 1, 1);
  else if (e.key === "ArrowLeft" && rlStap > 0) rlNaar(rlStap - 1, -1);
  else if (e.key === "Tab") {
    // Focus blijft in de ballon.
    const k = [...$("tourBallon").querySelectorAll("button:not([hidden])")];
    const i = k.indexOf(document.activeElement);
    e.preventDefault();
    k[(i + (e.shiftKey ? k.length - 1 : 1)) % k.length].focus();
  }
}

$("tourVolgende").onclick = () => (rlStap === STAPPEN.length - 1 ? rlStop() : rlNaar(rlStap + 1, 1));
$("tourVorige").onclick = () => rlNaar(rlStap - 1, -1);
$("tourSluit").onclick = rlStop;
$("tourOpnieuw").onclick = () => rondleiding(0);

// Losse tips: één keer, alleen na de rondleiding, en nooit twee tegelijk.
const TIPS = [
  { id: "plan", doel: "#plan .best", tekst: "Dit is wat je bespaart met de acties. Hierboven wissel je tussen de beste deal, een goede balans en zo snel klaar." },
  { id: "wachten", doel: "#plan .wait", tekst: "Volgende week wordt dit goedkoper. Haal je het nu, haal dan het vinkje ‘Mag wachten’ weg." },
  { id: "alternatief", doel: "#plan .store:not(.dicht) .alt", tekst: "Tik op ‘alternatieven’ om een andere aanbieding te kiezen, bijvoorbeeld een huismerk." },
];
let tipNu = null;
function tipsNaPlan() {
  // Is de tip door opnieuw tekenen verdwenen, dan zetten we hem terug.
  if (tipNu && !document.querySelector(".tip")) tipNu = null;
  if (!RL.klaar || rlStap >= 0 || tipNu || !$("welkom").hidden || S.tab !== "winkels") return;
  const t = TIPS.find(t => !RL.tips[t.id] && document.querySelector(t.doel));
  if (!t) return;
  const el = document.querySelector(t.doel),
    b = document.createElement("div");
  b.className = "tip";
  b.setAttribute("role", "status");
  b.innerHTML = `<span>${esc(t.tekst)}</span><button type="button">Begrepen</button>`;
  el.before(b);
  tipNu = t.id;
  b.querySelector("button").onclick = () => {
    RL.tips[t.id] = 1;
    rlBewaar();
    b.remove();
    tipNu = null;
  };
}
