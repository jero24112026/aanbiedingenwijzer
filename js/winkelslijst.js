// Winkels-tab (winkels in de buurt, vaste winkels kiezen) en de besparingsteller bovenaan.
"use strict";
function spaarZet(sv, apx) {
  const el = $("spaar");
  el.hidden = !(sv > 0);
  if (sv > 0) $("spaarBedrag").textContent = (apx ? "≈ " : "") + eur(r2(sv));
}
function renderWinkels() {
  const el = $("wlijst");
  if (!OFF.length || !TWM.has(norm(S.town))) {
    el.innerHTML = '<p class="empty">Kies eerst je woonplaats bij Profiel.</p>';
    return;
  }
  const N = plan().N;
  const ids = Object.keys(N).sort((a, b) => N[a].d - N[b].d);
  el.innerHTML = ids
    .map(c => {
      const n = OFF.filter(o => o.ch === c && isNow(o)).length;
      const vast = S.vast.includes(c);
      return `<div class="wk"><div><b class="wlabel" style="--h:${tint(c)}">${esc(CHM[c].n)}</b><small>${km1(N[c].d)} · ${n} acties nu</small></div><button class="cp${vast ? " aan" : ""}" data-vast="${esc(c)}" aria-pressed="${vast}">${vast ? "✓ Vaste winkel" : "Maak vast"}</button></div>`;
    })
    .join("") || '<p class="empty">Geen winkels binnen je reisafstand.</p>';
  // Een groothandel is vaak verder weg: laat wie een pas heeft zien hoe ver.
  const alle = near(true);
  el.innerHTML += METPAS.filter(c => CHM[c] && !N[c] && alle[c])
    .map(c => `<div class="wk"><div><b class="wlabel" style="--h:${tint(c)}">${esc(CHM[c].n)}</b><small>${km1(alle[c].d)} · verder dan je reisafstand van ${S.km} km, dus niet in je plan</small></div></div>`)
    .join("");
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-vast]");
  if (!b) return;
  const c = b.dataset.vast;
  if (S.vast.length === 1 && S.vast[0] === c) return toast("Kies minstens één vaste winkel");
  S.vast = S.vast.includes(c) ? S.vast.filter(x => x !== c) : [...S.vast, c];
  $("vast").innerHTML = vastHtml(S.vast);
  save();
  all();
  renderWinkels();
});
