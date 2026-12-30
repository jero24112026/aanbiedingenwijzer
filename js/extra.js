// Tabbladen in het profiel, thema, winkelmodus, favorieten en prijsverloop.
"use strict";

// --- Profiel: de instellingen soort bij soort, onder de tabbladen Reis, Winkels en App ---
const PFTABS = { reis: "pfReis", winkels: "pfWinkels", app: "pfApp" };
let PFTAB = "reis";
function profielTab(t = PFTAB) {
  PFTAB = t;
  for (const k in PFTABS) $(PFTABS[k]).hidden = k !== t;
  for (const b of document.querySelectorAll("[data-pftab]")) b.setAttribute("aria-pressed", b.dataset.pftab === t);
  if (t === "winkels") {
    renderWinkels();
    kaartenTonen();
  }
  voetTonen();
}
// De voettekst met uitleg en privacy staat alleen in het profiel bij het tabblad App, zodat de andere schermen rustig blijven.
function voetTonen() {
  $("voet").hidden = S.tab !== "profiel" || PFTAB !== "app";
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-pftab]");
  if (b && b.dataset.pftab) profielTab(b.dataset.pftab);
});

// --- Vaste winkels: een uitklaplijst met vinkjes, in de instellingen en in het profiel ---
const vastNamen = l => (l.length > 3 ? l.length + " vaste winkels" : l.map(c => (CHM[c] ? CHM[c].n : c)).join(" + "));
const vastHtml = l =>
  `<details class="kies"><summary>${esc(vastNamen(l) || "Kies…")}</summary><div>${CH.map(c => `<label><input type="checkbox" value="${esc(c.id)}"${l.includes(c.id) ? " checked" : ""}> ${esc(c.n)}</label>`).join("")}</div></details>`;
const vastGekozen = el => [...el.querySelectorAll(".kies input:checked")].map(i => i.value);
document.addEventListener("change", e => {
  const kies = e.target.closest(".kies");
  if (!kies) return;
  const app = !!kies.closest("#vast");
  if (app && !vastGekozen(kies.parentNode).length) {
    e.target.checked = true;
    toast("Kies minstens één vaste winkel");
  }
  const l = vastGekozen(kies.parentNode);
  kies.querySelector("summary").textContent = vastNamen(l) || "Kies…";
  if (!app) return; // in het profiel pas bij opslaan
  S.vast = l;
  save();
  all();
  kaartenTonen();
});
// Zet de bewaarde instellingen in de velden van het profiel.
function instellingenTonen() {
  S.vast = vastLijst(S.vast);
  $("vast").innerHTML = vastHtml(S.vast);
  for (const k of ["town", "km", "mode", "max", "stop"]) $(k).value = S[k];
  for (const k of ["park", "doel"]) $(k).value = S[k] || "";
  $("parkVeld").hidden = !car();
  // Bij een gekozen doel bepaalt de app zelf hoeveel winkels er in het plan komen.
  $("ook").value = ookAnders() ? "1" : "";
  $("maxVeld").hidden = $("stopVeld").hidden = !!S.doel || !ookAnders();
  $("chainSel").value = S.chain;
}

// --- Thema: systeem, licht of donker ---
function thema() {
  const t = { licht: "light", donker: "dark" }[S.thema];
  if (t) document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}
$("thema").value = S.thema || "";
$("thema").onchange = () => {
  S.thema = $("thema").value;
  save();
  thema();
};
thema();

// --- Winkelmodus: alleen de afvinklijst van één winkel, groot, en het scherm blijft aan ---
let wakker = null;
async function winkelmodus(c) {
  WM = c;
  document.body.classList.toggle("wm", !!c);
  $("wmBar").hidden = !c;
  if (c) {
    $("wmNaam").textContent = CHM[c] ? CHM[c].n : "";
    $("wmKaart").innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3zM7 9v6M10 9v6M13 9v6M17 9v6"/></svg>${esc(kaartNaam(c))}`;
    $("wmKaart").hidden = ZONDERKAART.includes(c);
  }
  renderPlan();
  scrollTo(0, 0);
  try {
    if (c && navigator.wakeLock) wakker = await navigator.wakeLock.request("screen");
    else if (wakker) {
      wakker.release();
      wakker = null;
    }
  } catch (e) {}
}
$("wmUit").onclick = () => {
  const c = WM;
  winkelmodus(null);
  bijNaWinkel(c);
};
document.addEventListener("visibilitychange", () => {
  // Een wake lock vervalt als de app naar de achtergrond gaat; vraag hem opnieuw aan.
  if (WM && document.visibilityState === "visible" && navigator.wakeLock)
    navigator.wakeLock.request("screen").then(w => (wakker = w), () => {});
});

// --- Favorieten: producten die je vaak koopt ---
const isFav = t => (S.fav || []).some(f => norm(f) === norm(t));
// Wat je al vaker op je lijstje zette; telt mee vanaf de tweede keer.
function vaakTel(t) {
  const k = t.toLowerCase();
  S.vaak = S.vaak || {};
  S.vaak[k] = (S.vaak[k] || 0) + 1;
  const l = Object.entries(S.vaak);
  if (l.length > 80) S.vaak = Object.fromEntries(l.sort((a, b) => b[1] - a[1]).slice(0, 60).concat([[k, S.vaak[k]]]));
}
const BEGIN = ["melk", "brood", "kaas", "eieren", "koffie", "toiletpapier"];
// Knopjes om met één tik iets toe te voegen: favorieten, dan wat je vaak koopt, en voor een nieuwe gebruiker een begin.
function vaakLijst() {
  const op = new Set(S.list.map(i => norm(i.t))),
    vaak = Object.entries(S.vaak || {}).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).map(([t]) => t),
    uit = [];
  for (const t of [...(S.fav || []), ...vaak])
    if (!op.has(norm(t))) {
      op.add(norm(t));
      uit.push(t);
    }
  return uit.length ? uit.slice(0, 8) : S.list.length ? [] : BEGIN;
}
function renderFav() {
  const l = vaakLijst();
  $("favs").hidden = !l.length;
  $("favKop").textContent = l === BEGIN ? "Om te beginnen" : "Koop je vaak";
  $("favLijst").innerHTML = l.map(t => `<button class="chip" data-favadd="${esc(t)}">+ ${esc(t)}</button>`).join("");
}
function favMelding() {
  // Eén keer per dag: hoeveel favorieten nu in de aanbieding zijn.
  if (!(S.fav || []).length || S.favDag === TODAY) return;
  const N = planWinkels(),
    nowP = OFF.filter(o => isNow(o) && o.ch in N),
    n = S.fav.filter(f => matches(f, nowP).length).length;
  S.favDag = TODAY;
  save();
  if (n) toast(`${n} van je favorieten ${n === 1 ? "is" : "zijn"} deze week in de aanbieding`);
}
document.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.fav != null) {
    S.fav = S.fav || [];
    const i = S.fav.findIndex(f => norm(f) === norm(d.fav));
    if (i >= 0) S.fav.splice(i, 1);
    else S.fav.push(d.fav);
    save();
    renderList();
    toast(i >= 0 ? d.fav + " is geen favoriet meer" : d.fav + " is een favoriet");
  } else if (d.favadd != null) addT(d.favadd);
  else if (d.wm) winkelmodus(d.wm);
});

// --- Prijsverloop: eerdere actieprijzen van hetzelfde product (data/prijzen.json) ---
let PRIJZEN = {};
const MAAND = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
function prijsInfo(o) {
  if (!o.p || o.v) return "";
  const h = PRIJZEN[`${o.w}|${o.n}|${o.f}`.toLowerCase()];
  if (!h) return "";
  const eerder = h.filter(([a]) => a < o.a).sort();
  if (!eerder.length) return "";
  const min = Math.min(...eerder.map(x => x[1])),
    [y, m] = eerder[0][0].split("-").map(Number);
  // Met een paar weken geschiedenis zegt 'laagste' nog niets.
  if (o.p <= min && eerder[0][0] > dagPlus(o.a, -56)) return "";
  if (o.p <= min) return ` · <span class="pv-goed">Laagste actieprijs sinds ${MAAND[m - 1]} ${y}</span>`;
  return ` · Eerder al voor ${eur(min)}`;
}
function prijzenLaden() {
  return fetch("data/prijzen.json")
    .then(r => (r.ok ? r.json() : {}))
    .then(d => (PRIJZEN = (d && d.prijzen) || {}))
    .catch(() => {});
}
