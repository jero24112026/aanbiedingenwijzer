// Winkels bij jou in het profiel (afstand, aantal acties, vaste winkels kiezen) en de besparingsteller onderaan de kassabon.
"use strict";
// per: besparing per winkel, bijvoorbeeld { lidl: 1.6 }
function spaarZet(sv, apx, per = {}) {
  const el = $("spaar");
  el.hidden = !(sv > 0);
  $("naarBedrag").textContent = sv > 0 ? (apx ? "≈ " : "") + eur(r2(sv)) + " voordeel" : "";
  if (!(sv > 0)) return;
  $("spaarBedrag").textContent = (apx ? "≈ " : "") + eur(r2(sv));
  const L = Object.entries(per).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  $("spaarBalk").innerHTML = L.map(([c, v]) => `<i style="${wstijl(c)};flex:${r2(v)}"></i>`).join("");
  $("spaarLeg").innerHTML = L.map(([c, v]) => `<span style="${wstijl(c)}">${esc(CHM[c].n)} <b class="price">${eur(r2(v))}</b></span>`).join("");
}
function renderWinkels() {
  const el = $("wlijst");
  if (!OFF.length || !TWM.has(norm(S.town))) {
    el.innerHTML = '<p class="empty">Kies eerst je woonplaats bij Profiel, onder Reis.</p>';
    return;
  }
  const N = buurtWinkels(S.town); // instellingen gaan over je eigen plaats, ook als er een lijstje voor later open staat
  const ids = Object.keys(N).sort((a, b) => N[a].d - N[b].d);
  el.innerHTML = ids
    .map(c => {
      const n = OFF.filter(o => o.ch === c && opLijst(o)).length;
      const vast = S.vast.includes(c);
      return `<div class="wk"><div><b class="wchip" style="${wstijl(c)}">${esc(CHM[c].n)}</b><small>${km1(N[c].d)}, ${n} acties ${planDag() === TODAY || !openLijst() ? "nu" : "op " + esc(fdate(planDag()))}</small></div><button class="cp${vast ? " aan" : ""}" data-vast="${esc(c)}" aria-pressed="${vast}">${vast ? "✓ Vaste winkel" : "Maak vast"}</button></div>`;
    })
    .join("") || '<p class="empty">Geen winkels binnen je reisafstand.</p>';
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
  kaartenTonen();
});

// In het profiel bij App: welke winkels meedoen in de vergelijking. Volgt vanzelf uit de geladen acties.
const WSOORT = { super: "Supermarkten", drogist: "Drogisten" };
function welkeWinkels() {
  $("welkeWinkels").hidden = !OFF.length;
  const nu = {};
  for (const o of OFF) nu[o.ch] = (nu[o.ch] || 0) + (isNow(o) ? 1 : 0);
  const groep = {},
    zonder = [];
  for (const c of CH)
    if (c.id in nu) (groep[WSOORT[c.k] || "Andere winkels"] ||= []).push(`${esc(c.n)} (${nu[c.id]})`);
    else zonder.push(esc(c.n));
  $("welkeLijst").innerHTML =
    "<p>Tussen haakjes staat hoeveel acties er nu gelden, of na sluitingstijd morgen.</p>" +
    Object.entries(groep).map(([g, l]) => `<p><b>${g}:</b> ${l.join(", ")}</p>`).join("") +
    ("die grenze" in nu ? "<p>Bij Die Grenze is de doorgestreepte prijs de prijs bij andere winkels, zoals die in hun folder staat.</p>" : "") +
    (zonder.length ? `<p><b>Nu geen acties in de app:</b> ${zonder.join(", ")}</p>` : "");
}
