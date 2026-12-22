// Profiel: de standaardwaarden van een gebruiker met account.
// Bij de eerste keer inloggen is er nog niets ingevuld: een wizard vraagt het, daarna staat het in het profiel.
// Later aanpassen kan in het accountvenster ("Mijn account"). De waarden gaan via js/account.js naar de server.
"use strict";
const KMS = [1, 2, 3, 5, 10, 15, 25];
const optie = (w, t, gekozen) => `<option value="${esc(String(w))}"${String(w) === String(gekozen) ? " selected" : ""}>${esc(t)}</option>`;

// De velden. Bij leeg=true staat er niets voorgekozen (wizard bij de eerste keer).
function profielVelden(leeg) {
  const v = k => (leeg ? "" : S[k]);
  const kies = leeg ? '<option value="">Kies…</option>' : "";
  const kms = KMS.includes(+S.km) ? KMS : [...KMS, +S.km].sort((a, b) => a - b);
  return `<div class="stap" data-stap="1">
    <label>Woonplaats<input id="pf_town" list="towns" autocomplete="off" value="${esc(v("town"))}"></label>
    <label>Vervoer<select id="pf_mode">${kies}${optie("lopen", "Lopen", v("mode"))}${optie("fiets", "Fiets", v("mode"))}${optie("auto", "Auto", v("mode"))}</select></label>
    <label>Max. reisafstand<select id="pf_km">${kies}${kms.map(k => optie(k, k + " km", v("km"))).join("")}</select></label>
  </div><div class="stap" data-stap="2" ${leeg ? "hidden" : ""}>
    <div class="veld" id="pf_vast" role="group" aria-label="Vaste winkels"><span>Vaste winkels</span>${vastHtml(leeg ? [] : S.vast)}</div>
    <label>Extra winkels<select id="pf_max">${kies}${optie("0", "Alleen vaste winkels", v("max"))}${[1, 2, 3].map(n => optie(n, "+ " + n + " winkel" + (n > 1 ? "s" : ""), v("max"))).join("")}</select></label>
    <label>Extra winkel waard vanaf<select id="pf_stop">${kies}${[["0", "€ 0"], ["1", "€ 1"], ["1.5", "€ 1,50"], ["3", "€ 3"], ["5", "€ 5"]].map(([w, t]) => optie(w, t + " besparing", v("stop"))).join("")}</select></label>
  </div>`;
}

// Controleert de velden van één stap (of alle) en geeft de waarden terug, of null met een melding.
function profielLezen(root, stap) {
  const g = id => root.querySelector("#pf_" + id).value;
  const uit = {};
  if (!stap || stap === 1) {
    const t = TWM.get(norm(g("town")));
    if (!t) return toast("Kies een woonplaats uit de lijst"), null;
    uit.town = t.n;
    if (!g("mode") || !g("km")) return toast("Kies vervoer en reisafstand"), null;
    uit.mode = g("mode");
    uit.km = +g("km");
  }
  if (!stap || stap === 2) {
    const vast = vastGekozen(root.querySelector("#pf_vast"));
    if (!vast.length) return toast("Kies minstens één vaste winkel"), null;
    if (!g("max") || !g("stop")) return toast("Vul alle keuzes in"), null;
    uit.vast = vast;
    uit.max = g("max");
    uit.stop = g("stop");
  }
  return uit;
}

// Zet de waarden in S, in de instellingen bovenaan de app en bewaar ze (en dus ook op de server).
function profielToepassen(w) {
  Object.assign(S, w, { ingesteld: true });
  instellingenTonen();
  save();
  all();
}

// --- De wizard bij de eerste keer inloggen ---
function profielWizard() {
  const D = $("profielDlg");
  if (D.open || !accountAan() || !SESSIE) return;
  $("wizVelden").innerHTML = profielVelden(true);
  $("wizStap").textContent = "Stap 1 van 2";
  $("wizTerug").hidden = true;
  $("wizVerder").textContent = "Volgende";
  D.showModal();
}
$("profielDlg").addEventListener("cancel", e => e.preventDefault()); // eerst invullen
$("profielDlg").addEventListener("click", e => {
  const D = $("profielDlg");
  const stap = n => {
    D.querySelector('[data-stap="1"]').hidden = n !== 1;
    D.querySelector('[data-stap="2"]').hidden = n !== 2;
    $("wizStap").textContent = "Stap " + n + " van 2";
    $("wizTerug").hidden = n === 1;
    $("wizVerder").textContent = n === 1 ? "Volgende" : "Klaar";
  };
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "wizTerug") stap(1);
  else if (b.id === "wizVerder") {
    if (D.querySelector('[data-stap="1"]').hidden) {
      const w = profielLezen(D);
      if (!w) return;
      profielToepassen(w);
      D.close();
      toast("Je profiel is opgeslagen");
    } else if (profielLezen(D, 1)) stap(2);
  }
});

// --- Het profiel in het accountvenster ---
const profielHtml = () =>
  `<details class="prof"><summary>Profiel en standaardwaarden</summary>${profielVelden(false).replace(/ hidden>/, ">")}
    <p class="knoppen"><button class="cp" data-profiel="opslaan">Profiel opslaan</button><button class="cp" data-profiel="data">Mijn gegevens downloaden</button></p></details>`;

$("accountDlg").addEventListener("click", e => {
  const b = e.target.closest("[data-profiel]");
  if (!b) return;
  const D = $("accountDlg");
  if (b.dataset.profiel === "opslaan") {
    const w = profielLezen(D);
    if (w) {
      profielToepassen(w);
      toast("Profiel opgeslagen");
    }
  } else {
    const uit = { email: SESSIE.email, instellingen: Object.fromEntries(INST_VELDEN.map(k => [k, S[k]])), functies: [...FUNCTIES], lijstje: S.list };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(uit, null, 2)], { type: "application/json" }));
    a.download = "mijn-gegevens.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
});
