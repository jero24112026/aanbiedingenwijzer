// Instellingen inklappen, thema, winkelmodus, favorieten en prijsverloop.
"use strict";

// --- Instellingen: na de eerste keer ingeklapt tot één regel ---
function instSamenvatting() {
  $("instSam").textContent = [S.town, S.km + " km", { lopen: "lopen", fiets: "fiets", auto: "auto" }[S.mode], vastNamen(S.vast)]
    .filter(Boolean)
    .join(" · ");
}
function instellingenOpen(open) {
  $("inst").open = open;
}
$("inst").open = !lees("welkom", 0);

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
});
// Zet de bewaarde instellingen in de velden bovenaan de app.
function instellingenTonen() {
  S.vast = vastLijst(S.vast);
  $("vast").innerHTML = vastHtml(S.vast);
  for (const k of ["town", "km", "mode", "max", "stop"]) $(k).value = S[k];
  for (const k of ["park", "doel"]) $(k).value = S[k] || "";
  $("parkVeld").hidden = !car();
  // Bij een gekozen doel bepaalt de app zelf hoeveel winkels er in het plan komen.
  $("maxVeld").hidden = $("stopVeld").hidden = !!S.doel;
  $("chainSel").value = S.chain;
  $("reach").checked = S.reach;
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
    $("wmKaart").textContent = kaartNaam(c);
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
function renderFav() {
  const nowP = OFF.filter(isNow),
    op = new Set(S.list.map(i => norm(i.t)));
  const los = (S.fav || []).filter(f => !op.has(norm(f)));
  $("favs").hidden = !los.length;
  $("favLijst").innerHTML = los
    .map(f => {
      const n = matches(f, nowP).length;
      return `<li><span><b>${esc(f)}</b><small>${n ? n + (n === 1 ? " actie" : " acties") + " deze week" : "Nu geen actie"}</small></span><button class="cp" data-favadd="${esc(f)}">+ Op lijstje</button><button class="x" data-fav="${esc(f)}" aria-label="${esc(f)} geen favoriet meer">×</button></li>`;
    })
    .join("");
}
function favMelding() {
  // Eén keer per dag: hoeveel favorieten nu in de aanbieding zijn.
  if (!(S.fav || []).length || S.favDag === TODAY) return;
  const nowP = OFF.filter(isNow),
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
  if (!o.p) return "";
  const h = PRIJZEN[`${o.w}|${o.n}|${o.f}`.toLowerCase()];
  if (!h) return "";
  const eerder = h.filter(([a]) => a < o.a);
  if (!eerder.length) return "";
  const min = Math.min(...eerder.map(x => x[1])),
    [y, m] = eerder[0][0].split("-").map(Number);
  if (o.p <= min) return ` · <span class="pv-goed">Laagste actieprijs sinds ${MAAND[m - 1]} ${y}</span>`;
  return ` · Eerder al voor ${eur(min)}`;
}
function prijzenLaden() {
  return fetch("data/prijzen.json")
    .then(r => (r.ok ? r.json() : {}))
    .then(d => (PRIJZEN = (d && d.prijzen) || {}))
    .catch(() => {});
}
