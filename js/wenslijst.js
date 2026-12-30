// Het wenslijstje: wat je in de winkel tegenkwam en misschien later wilt kopen, bewaard vanuit Prijs vergelijken.
// S.wens = [{ t, prijs, inhoud, winkel }]; de laatste drie zijn wat er op het schapkaartje stond, of leeg. Alleen op dit toestel.
// Het staat los van je lijstjes: wissel je van lijstje (js/later.js), dan blijft het wenslijstje hetzelfde.
"use strict";
function wensZet({ t, prijs, inhoud, winkel }) {
  t = t.trim();
  if (!t) return;
  const w = { t, prijs: prijs || null, inhoud: inhoud || "", winkel: winkel || "" },
    oud = S.wens || [],
    i = oud.findIndex(x => norm(x.t) === norm(t));
  // Staat het er al, dan telt wat je nu gezien hebt.
  S.wens = i < 0 ? [...oud, w] : oud.map((x, j) => (j === i ? w : x));
  save();
  wensTekenen();
  toast(t + (i < 0 ? " staat op je wenslijstje" : " stond al op je wenslijstje en is bijgewerkt"));
}
function wensWeg(i) {
  const w = S.wens[i];
  S.wens = S.wens.filter(x => x !== w);
  save();
  wensTekenen();
  return w;
}
const wensGezien = w =>
  w.prijs ? `Gezien voor ${eur(w.prijs)}${w.inhoud ? ` (${w.inhoud})` : ""}${CHM[w.winkel] ? " bij " + CHM[w.winkel].n : ""}` : "";
function wensTekenen() {
  const l = S.wens || [],
    N = planWinkels(),
    nu = l.length ? OFF.filter(o => isNow(o) && o.ch in N) : [];
  $("wensVak").hidden = !l.length;
  $("wensLijst").innerHTML = l
    .map((w, i) => {
      const bij = [...new Set(vergPast(w.t, nu).map(o => CHM[o.ch].n))],
        gezien = wensGezien(w);
      return `<li><div class="laterk"><b>${esc(w.t)}</b>${gezien ? `<small>${esc(gezien)}</small>` : ""}${bij.length ? `<small class="wensnu">Nu in de aanbieding bij ${esc(laterEn(bij))}</small>` : ""}</div><button class="cp" data-wens-op="${i}" aria-label="Zet ${esc(w.t)} op mijn lijstje">Op lijstje</button><button class="x" data-wens-weg="${i}" aria-label="Haal ${esc(w.t)} van mijn wenslijstje">×</button></li>`;
    })
    .join("");
}
$("wensLijst").addEventListener("click", e => {
  const b = e.target.closest("[data-wens-op],[data-wens-weg]");
  if (!b) return;
  const d = b.dataset;
  if (d.wensOp != null) return addT(wensWeg(+d.wensOp).t);
  const i = +d.wensWeg,
    w = wensWeg(i);
  toast(w.t + " is van je wenslijstje af", () => {
    S.wens.splice(i, 0, w);
    save();
    wensTekenen();
  });
});
