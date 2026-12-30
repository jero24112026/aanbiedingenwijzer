// De bovenkant van de tab Plan: Beste deal, Balans of Snelst, wat je overhoudt, en de tip voor een voordeligere dag.
// De berekening zelf staat in js/plan.js.
"use strict";
const DOELNAAM = { deal: "Beste deal", balans: "Balans", snel: "Snelst" },
  TIPVANAF = 2; // euro: voor minder raden we geen andere dag aan
const dagNaam = d => (d === TODAY ? "vandaag" : datumVan(d).toLocaleDateString("nl-NL", { weekday: "long" })),
  dagLang = d => datumVan(d).toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });

// Wat een plan oplevert: korting, winkels waar je echt iets haalt, de hele rit en de tijd (schatting).
function planTotaal(R) {
  const B = R.best,
    w = [...new Set(B.waar || B.pick.map((o, j) => (o ? o.ch : B.gewoon[j])))].filter(c => c && CHM[c]);
  let korting = 0;
  B.pick.forEach((o, j) => o && (korting += kort(o, R.its[j].it.q)));
  // Rondje van huis langs de winkels, steeds naar de dichtstbijzijnde.
  const huis = TWM.get(norm(plaats()));
  let hier = huis,
    km = 0;
  const nog = w.filter(c => R.N[c]).map(c => R.N[c].b);
  while (nog.length) {
    nog.sort((a, b) => dist(hier.la, hier.lo, a.la, a.lo) - dist(hier.la, hier.lo, b.la, b.lo));
    const b = nog.shift();
    km += dist(hier.la, hier.lo, b.la, b.lo);
    hier = b;
  }
  if (hier !== huis) km += dist(hier.la, hier.lo, huis.la, huis.lo);
  const parkeren = w.reduce((a, c) => a + (R.N[c] ? pkTelt(R.N[c]) : 0), 0),
    rit = r2((car() ? km * BRANDSTOF : 0) + parkeren);
  return { winkels: w, korting: r2(korting), km, rit, netto: r2(korting - rit), min: Math.round((km / SPEED[S.mode]) * 60 + w.length * 12) };
}
// De dag in de komende week waarop hetzelfde lijstje duidelijk meer oplevert dan op de dag van het plan.
function planTip(nu) {
  const t0 = planTotaal(nu);
  let beste = null;
  for (let i = 0; i < 7; i++) {
    const d = dagPlus(TODAY, i);
    if (d === nu.dag || winkelsDicht(d)) continue;
    const t = planTotaal(plan(S.doel, d)),
      extra = r2(t.netto - t0.netto);
    if (extra >= TIPVANAF && (!beste || extra > beste.extra + 0.005)) beste = { dag: d, extra, winkels: t.winkels };
  }
  return beste;
}
const winkelsTxt = n => n + (n === 1 ? " winkel" : " winkels");
function planBoven(R, apx) {
  const T = planTotaal(R),
    ca = apx ? "≈ " : "";
  const later = openLijst();
  if (later && !T.korting) return laterPlanHtml(later); // nog geen acties bekend: dan zeggen de drie keuzes niets
  let h = `<div class="doelen" role="group" aria-label="Wat vind je belangrijk">${Object.entries(DOELNAAM)
    .map(([d, n]) => {
      const t = d === S.doel ? T : planTotaal(plan(d));
      return `<button data-doel="${d}" aria-pressed="${d === S.doel}">${n}<b class="price">${eur(t.korting)}</b><small>${winkelsTxt(t.winkels.length)}<br>± ${t.min} min</small></button>`;
    })
    .join("")}</div>`;
  if (later) h = laterPlanHtml(later) + h;
  else if (R.dag !== TODAY) h += `<p class="plandag">Plan voor <b>${esc(dagLang(R.dag))}</b> <button class="lbtn" data-pdag="">Toch vandaag</button></p>`;
  else if (T.winkels.some(c => winkelDag(c) > TODAY)) h += `<p class="plandag">Na sluitingstijd rekenen we met de acties van morgen.</p>`;
  h += `<div class="best"><p class="groot price">${ca}${eur(T.korting)}</p><p><b>korting op je boodschappen</b></p><p>${
    T.rit > 0 ? `De rit kost ongeveer ${eur(T.rit)}, dus je houdt ${ca}${eur(T.netto)} over.` : car() ? "" : "Je rit kost niets, dus dit houd je helemaal over."
  }</p><p class="cijfers"><span>${winkelsTxt(T.winkels.length)}</span><span>${km1(T.km)} ${{ lopen: "lopen", fiets: "op de fiets", auto: "met de auto" }[S.mode]}</span><span>± ${T.min} min</span></p></div>`;
  const tip = later && later.dag ? null : planTip(R); // de dag van een lijstje voor later staat vast
  if (tip)
    h += `<div class="dagtip"><b>Ga ${esc(dagNaam(tip.dag))} in plaats van ${esc(dagNaam(R.dag))}</b><p>Dan scheelt je lijstje ongeveer ${eur(tip.extra)} extra, met acties bij ${esc(tip.winkels.map(c => CHM[c].n).join(" en "))}.</p><button data-pdag="${tip.dag}">Plan voor ${esc(dagNaam(tip.dag))}</button></div>`;
  return h;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-doel],[data-pdag]");
  if (!b || !b.dataset) return;
  if (b.dataset.doel) {
    S.doel = b.dataset.doel;
    instellingenTonen();
  } else if (b.dataset.pdag != null) {
    // "Toch vandaag" geldt ook als je vaste boodschappendagen hebt.
    PDAG = b.dataset.pdag || TODAY;
    scrollTo(0, 0);
  } else return;
  save();
  all();
});
