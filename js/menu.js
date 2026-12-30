// Keuzemenu's: Menu rechtsboven voor de hele app, en Opties naast de titel van elk scherm.
// De menu's staan in index.html (dialog.menu); een knop met data-menu="<id>" opent er een.
"use strict";
const MENUS = ["menuApp", "menuLijst", "menuEten", "menuAanb", "menuPlan"];
// Pictogrammen voor de regels in een menu: <button class="mrij" data-ic="plek">.
const MENUIC = {
  plek: "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  winkel: "M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5",
  schuif: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
  vraag: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.1",
  kar: "M3 4h2.5l2 11h10l2-8H6.5M9 19.5v.1M16 19.5v.1",
  dag: "M5 5h14v15H5zM5 9.5h14M9 3v4M15 3v4",
  bak: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13",
  zoek: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L20 20",
};
for (const b of document.querySelectorAll(".mrij[data-ic]"))
  b.insertAdjacentHTML("afterbegin", `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${MENUIC[b.dataset.ic]}"/></svg>`);
const buitenMenu = (D, e) => {
  const r = D.getBoundingClientRect();
  return e.target === D && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right);
};
for (const id of MENUS) {
  const D = $(id);
  // Eerst het menu dicht (daarom 'true'), dan pas doet de knop zijn werk: die opent soms zelf een venster.
  D.addEventListener("click", e => (e.target.closest("button") || buitenMenu(D, e)) && D.close(), true);
  D.addEventListener("change", () => D.close(), true);
}
// Naar een onderdeel van het profiel.
function menuNaar(deel) {
  tab("profiel");
  profielTab(deel);
  scrollTo(0, 0);
}
// Klapt een onderdeel op het scherm open en brengt het in beeld.
function menuKlap(kies) {
  const el = document.querySelector(kies);
  if (!el) return;
  el.open = true;
  el.scrollIntoView({ block: "start", behavior: rustig() ? "auto" : "smooth" });
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-menu],[data-naar],[data-klap]");
  if (!b || !b.dataset) return;
  const d = b.dataset;
  if (d.menu) $(d.menu).showModal();
  else if (d.naar) menuNaar(d.naar);
  else if (d.klap) menuKlap(d.klap);
});
$("menuTour").onclick = () => rondleiding(0);
