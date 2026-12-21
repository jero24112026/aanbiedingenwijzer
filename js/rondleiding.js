// Rondleiding voor nieuwe gebruikers: een donkere laag, het onderdeel uitgelicht en een ballon met uitleg.
// Daarnaast losse tips die één keer verschijnen op het moment dat ze nuttig zijn.
// Wat iemand gezien heeft, staat in localStorage onder aanbiedingenwijzer.rondleiding.
"use strict";
const STAPPEN = [
  { doel: "#town", tab: "inst", titel: "Je woonplaats", tekst: "Vul je woonplaats in. Daarmee zoekt de app winkels bij jou in de buurt." },
  { doel: "#km", tab: "inst", titel: "Hoe ver wil je reizen?", tekst: "Kies ook je vervoer. Met de auto tellen we de parkeerkosten mee." },
  { doel: "#vast", tab: "inst", titel: "Je vaste winkels", tekst: "Kies één of meer winkels waar je altijd komt, bijvoorbeeld Albert Heijn en Lidl. Een extra winkel komt er alleen bij als je daar genoeg bespaart." },
  { doel: "#addIn", tab: "lijst", titel: "Zet iets op je lijstje", tekst: "Typ wat je nodig hebt. ‘Kaas’ vindt alle kaasacties; kies je een suggestie, dan vergelijk je precies dat product." },
  { doel: "#items", tab: "lijst", titel: "Meteen de beste actie", tekst: "Bij elk product zie je waar het nu het voordeligst is. Tik erop om het aantal te wijzigen of het te verwijderen." },
  { doel: "#bulk", tab: "lijst", titel: "Plak een heel lijstje", tekst: "Heb je al een lijstje in je notities? Plak het hier in één keer." },
  { doel: "#planTabs", tab: "winkels", titel: "Waar haal je wat", tekst: "Kies een winkel en vink af terwijl je loopt. Met ‘Start met winkelen’ zie je alleen die lijst, lekker groot." },
  { doel: ".route", tab: "winkels", titel: "Je looproute", tekst: "Zet de afdelingen in de volgorde waarin jij door de winkel loopt. Je afvinklijst volgt die volgorde." },
  { doel: "#q", tab: "aanb", titel: "Alle aanbiedingen", tekst: "Zoek of blader door alle acties, ook die van volgende week. Met de plus zet je iets op je lijstje." },
  { doel: ".priv", tab: "inst", titel: "Jouw gegevens", tekst: "Je lijstje en instellingen blijven op dit toestel. Hier lees je meer en wis je alles." },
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
  tab("lijst");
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
  { id: "plan", doel: "#plan .store:not([hidden])", tekst: "Dit is je afvinklijst per winkel. Bovenin wissel je van winkel." },
  { id: "wachten", doel: "#plan .wait", tekst: "Volgende week wordt dit goedkoper. Haal je het nu, tik dan op het product in je lijstje en haal het vinkje ‘Mag wachten’ weg." },
  { id: "alternatief", doel: "#plan .store:not([hidden]) .alt", tekst: "Hier staan andere acties voor hetzelfde product, vaak ook een huismerk." },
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
