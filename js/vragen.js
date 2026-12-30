// Vragenlijst bij de eerste keer openen: één vraag per scherm, daarna kloppen plan en gerechten meteen.
// Later opnieuw invullen kan bij Profiel. De antwoorden staan in S (js/status.js), het dieet apart onder "dieet".
"use strict";
const VR_ICOON = {
  lopen: "M13 4.5a1.2 1.2 0 1 0 0-.01M9 21l3-6-2-3 1-5 3 1 2 3h3M12 15l3 6M10 8l-3 3",
  fiets: "M9.5 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM21.5 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM6 16l3.5-7h6L18 16M9.5 9l2.5 7M12 16l3.5-7L14.5 6H17M8 7h3",
  auto: "M4 16v-4l2-5h12l2 5v4zM4 16v2.5M20 16v2.5M4 12h16",
  euro: "M17 6.5A7 7 0 1 0 17 17.5M4 10.5h9M4 13.5h9",
  weeg: "M12 4v16M8 20h8M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z",
  klok: "M12 3a9 9 0 1 0 .01 0M12 7v5l3 2",
  p: "M8 20V4h5a4.5 4.5 0 0 1 0 9H8",
  nee: "M12 3a9 9 0 1 0 .01 0M6 6l12 12",
  ster: "M12 4l2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8z",
  pan: "M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 11h2M20 11h2M8 10V8a4 4 0 0 1 8 0v2",
  pak: "M6 4h12v16H6zM6 8h12M9.5 13h5M9.5 16h5",
  huis: "M4 11l8-7 8 7v9H4zM10 20v-6h4v6",
};
const VRAGEN = [
  { id: "town", t: "Waar woon je?", h: "Zo vinden we de winkels bij jou in de buurt." },
  { id: "vast", t: "Waar winkel je graag?", h: "Kies er zoveel als je wilt. Je lijstje en je plan gebruiken alleen deze winkels. Later aanpassen kan bij Profiel." },
  { id: "kaart", t: "Welke klantenkaarten heb je?", h: "Zet ze er één keer in, dan staan ze klaar bij het afrekenen. Je kaarten blijven op dit toestel." },
  { id: "mode", t: "Hoe ga je naar de winkel?", h: "Dit bepaalt je reistijd en wat de rit kost." },
  { id: "km", t: "Hoe ver wil je gaan?", h: "De afstand van huis tot de winkel." },
  { id: "doel", t: "Wat vind je belangrijk?", h: "Hiermee kiezen we de winkels in je plan." },
  { id: "dagen", t: "Wanneer doe je boodschappen?", h: "Kies een of meer vaste dagen. Is een andere dag voordeliger, dan zie je dat bij je plan." },
  { id: "pers", t: "Voor wie kook je?", h: "Voor de juiste hoeveelheden en gerechten." },
  { id: "merk", t: "Wat komt er in je mandje?", h: "Is een product er niet, dan zoeken we zo een alternatief." },
];
// De vraag over klantenkaarten slaan we over als geen van je winkels er een heeft.
const vrStappen = () => VRAGEN.filter(v => v.id !== "kaart" || kaartWinkels().length);
const vrKaart = (k, v, t, s, icoon) =>
  `<button type="button" class="vrk" data-vr="${k}|${v}" aria-pressed="${String(S[k] == null ? "" : S[k]) === String(v)}"><i><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${VR_ICOON[icoon]}"/></svg></i><span><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ""}</span></button>`;
const VR_SCHERM = {
  town: () => `<label class="vrveld">Woonplaats<input id="vrTown" list="towns" autocomplete="off" placeholder="Bijv. Amersfoort" value="${esc(VR.nieuw ? "" : S.town)}"></label>`,
  vast: () => {
    // Supermarkten eerst, en daarbinnen de dichtstbijzijnde.
    const N = near(true, S.town),
      l = CH.filter(c => S.vast.includes(c.id) || (N[c.id] && N[c.id].d <= 25)).sort((a, b) => (b.k === "super") - (a.k === "super") || (N[a.id] ? N[a.id].d : 99) - (N[b.id] ? N[b.id].d : 99));
    const gekozen = c => !VR.nieuw && S.vast.includes(c);
    return `<div class="vrw">${l.map(c => `<button type="button" data-vrw="${esc(c.id)}" aria-pressed="${gekozen(c.id)}"><span class="wchip" style="${wstijl(c.id)}">${esc(c.n)}</span><small>${N[c.id] ? km1(N[c.id].d) : ""}</small></button>`).join("")}</div>`;
  },
  kaart: () => kaartRijen(),
  mode: () =>
    vrKaart("mode", "lopen", "Lopend", "", "lopen") +
    vrKaart("mode", "fiets", "Met de fiets", "", "fiets") +
    vrKaart("mode", "auto", "Met de auto", "", "auto") +
    (car() ? "<h2>En parkeren?</h2>" + vrKaart("park", "vermijd", "Betaald parkeren vermijden", "", "nee") + vrKaart("park", "", "Meetellen in de kosten", "", "p") + vrKaart("park", "maakt", "Maakt niet uit, beste deal", "", "euro") : ""),
  km: () =>
    [2, 5, 10].map(k => vrKaart("km", k, `Tot ${k} km`, mins(k), S.mode)).join("") +
    vrKaart("km", 25, "Maakt niet uit, beste deal", "We kijken tot 25 km van huis", "euro"),
  doel: () =>
    vrKaart("doel", "deal", "Altijd de beste deal", "Reistijd, brandstof en parkeren tellen niet mee", "euro") +
    vrKaart("doel", "balans", "Goede balans", "Hoogstens 2 winkels, de rit telt mee", "weeg") +
    vrKaart("doel", "snel", "Zo snel klaar", "Alles bij 1 winkel", "klok"),
  dagen: () =>
    `<div class="vrd">${["ma", "di", "wo", "do", "vr", "za", "zo"].map(d => `<button type="button" data-vrd="${d}" aria-pressed="${(S.dagen || []).includes(d)}">${d}</button>`).join("")}</div>` +
    `<button type="button" class="vrk" data-vrd="" aria-pressed="${!(S.dagen || []).length}"><i><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${VR_ICOON.euro}"/></svg></i><span><b>Maakt niet uit, beste deal</b><small>Je plan is voor vandaag, met een tip als wachten loont</small></span></button>`,
  pers: () =>
    `<div class="vrp"><b>Personen</b><div class="qty"><button type="button" data-vrp="-1" aria-label="Minder personen">−</button><span role="status">${GERO.personen}</span><button type="button" data-vrp="1" aria-label="Meer personen">+</button></div></div><h2>Hoe kook je het liefst?</h2>` +
    vrKaart("maak", "", "Alles zelf maken", "", "pan") +
    vrKaart("maak", "pakje", "Met pakjes en potjes", "", "pak") +
    `<h2>Dieet of allergie</h2><div class="fl">${Object.entries(DIEETNAAM).map(([k, n]) => `<button type="button" class="chip" data-vre="${k}" aria-pressed="${DIEET.includes(k)}">${n}</button>`).join("")}</div><p class="hint">Dit blijft altijd op je eigen toestel. We kiezen gerechten op naam en ingrediënten, en vragen bij je boodschappen of ze ook zo moeten zijn. Lees bij een allergie altijd zelf het etiket.</p>`,
  merk: () =>
    vrKaart("merk", "", "Maakt niet uit, beste deal", "", "euro") +
    vrKaart("merk", "a", "Liever een A-merk", "", "ster") +
    vrKaart("merk", "huis", "Liever een huismerk", "", "huis"),
};
const VR = { stap: 0, nieuw: false, klaar: null };

function vragenTonen(nieuw, klaar) {
  Object.assign(VR, { stap: 0, nieuw, klaar, dieet: DIEET.join() });
  if (!S.doel) S.doel = "balans";
  vrTeken();
  $("vragenDlg").showModal();
}
function vrTeken() {
  const l = vrStappen(),
    v = l[VR.stap];
  $("vrTel").textContent = `Vraag ${VR.stap + 1} van ${l.length}`;
  $("vrBalk").style.width = ((VR.stap + 1) / l.length) * 100 + "%";
  $("vrTitel").textContent = v.t;
  $("vrHint").textContent = v.h;
  $("vrInhoud").innerHTML = VR_SCHERM[v.id]();
  $("vrFout").textContent = "";
  $("vrTerug").hidden = !VR.stap;
  $("vrVerder").textContent = VR.stap === l.length - 1 ? "Klaar" : "Volgende";
}
// Controleert het antwoord op vragen waar niets is voorgekozen; geeft een melding of niets terug.
function vrControle() {
  const id = vrStappen()[VR.stap].id;
  if (id === "town") {
    const t = TWM.get(norm($("vrTown").value));
    if (!t) return "Kies een woonplaats uit de lijst";
    S.town = t.n;
  }
  if (id === "vast") {
    const l = [...$("vrInhoud").querySelectorAll('[data-vrw][aria-pressed="true"]')].map(b => b.dataset.vrw);
    if (!l.length) return "Kies minstens één winkel";
    S.vast = l;
  }
}
function vrVerder() {
  const fout = vrControle();
  if (fout) return void ($("vrFout").textContent = fout);
  save();
  if (VR.stap === vrStappen().length - 1) return vrSluit(true);
  VR.stap++;
  vrTeken();
  $("vragenDlg").scrollTop = 0;
  $("vrTitel").focus({ preventScroll: true });
}
function vrSluit(af) {
  if (af) S.ingesteld = true; // dan vraagt js/profiel.js hetzelfde niet nog eens na het inloggen
  $("vragenDlg").close();
  RL.klaar = true; // de vragenlijst vervangt de rondleiding; die staat nog in het profiel bij App
  rlBewaar();
  instellingenTonen();
  save();
  all();
  if (af) toast("Klaar. Je plan houdt hier nu rekening mee");
  if (VR.dieet !== DIEET.join()) dieetWeek();
  if (VR.klaar) VR.klaar();
  else if (VR.dieet !== DIEET.join()) soortVragen(S.list.map(i => i.t)); // moet je melk nu lactosevrij zijn?
}
function vrPersonen(n) {
  // Dezelfde stappen als de keuzelijst op de tab Eten.
  const l = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12],
    i = Math.max(0, l.indexOf(GERO.personen)) + n;
  GERO.personen = l[Math.min(l.length - 1, Math.max(0, i))];
  WP.personen = GERO.personen;
  $("gerPers").value = GERO.personen;
  gerBewaar();
  wpBewaar();
}
$("vrInhoud").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b || b.dataset.kaart) return; // een klantenkaart opent js/klantenkaart.js
  const { vr, vrw, vrp, vrd, vre } = b.dataset;
  if (vrw) return b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
  if (vr) {
    const [k, v] = vr.split("|");
    S[k] = k === "km" ? +v : v;
  } else if (vrp) vrPersonen(+vrp);
  else if (vre) {
    dieetZetten(DIEET.includes(vre) ? DIEET.filter(d => d !== vre) : [...DIEET, vre]);
  } else if (vrd != null) {
    const l = S.dagen || [];
    S.dagen = !vrd ? [] : l.includes(vrd) ? l.filter(d => d !== vrd) : [...l, vrd];
    PDAG = "";
  }
  vrTeken();
  const zelfde = $("vrInhoud").querySelector(vr ? `[data-vr="${vr}"]` : vrp ? `[data-vrp="${vrp}"]` : vre ? `[data-vre="${vre}"]` : `[data-vrd="${vrd}"]`);
  if (zelfde) zelfde.focus({ preventScroll: true });
});
$("vrInhoud").addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.id === "vrTown") vrVerder();
});
$("vrVerder").onclick = vrVerder;
$("vrTerug").onclick = () => {
  VR.stap--;
  if (["town", "vast"].includes(vrStappen()[VR.stap].id)) VR.nieuw = false; // het eerdere antwoord blijft staan
  vrTeken();
};
$("vrOver").onclick = () => vrSluit(false);
$("vragenDlg").addEventListener("cancel", e => {
  e.preventDefault();
  vrSluit(false);
});
$("vragenOpnieuw").onclick = () => vragenTonen(false, null);
