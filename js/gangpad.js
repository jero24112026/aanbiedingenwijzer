// Gangpad per winkel: jij kiest in welk gangpad iets ligt, de app onthoudt dat per filiaal en zet de
// afvinklijst op gangpad. Winkels geven hun indeling niet vrij, dus er staat nooit een gegokt gangpad.
// Alles staat alleen op het toestel en gaat nooit mee met een account.
"use strict";
// Per winkel een lijst filialen: { la, lo, p: { product: gangpad }, a: { afdeling: gangpad } }.
let GANG = lees("gangpad", {});
let GANGNU = null; // het product in het venster: { key, afd, c }

// Het filiaal waar je bent, en anders het filiaal waar het plan mee rekent.
function gangFiliaal(c) {
  if (HIER && HIER.f && HIER.f[c] && onlangs(HIER.t)) return { b: HIER.f[c].b, hier: true };
  return near(false)[c] || near(true)[c] || null;
}
// De bewaarde gangpaden van dat filiaal. Een kleine verschuiving op de kaart (150 m) is nog hetzelfde filiaal.
function gangBewaard(c, maak) {
  const f = gangFiliaal(c),
    { la, lo } = f ? f.b : { la: 0, lo: 0 };
  let g = (GANG[c] || []).find(x => dist(la, lo, x.la, x.lo) / 1.25 < 0.15);
  if (!g && maak) (GANG[c] = GANG[c] || []).push((g = { la, lo, p: {}, a: {} }));
  return g;
}
// Een gangpad bij het product zelf gaat voor dat van de afdeling.
const gangVan = (g, key, afd) => (g && (g.p[key] || g.a[afd])) || "";
const gangNaam = v => (/^\d/.test(v) ? "Gangpad " + v : v[0].toUpperCase() + v.slice(1));

// Zet de rijen van één winkel op volgorde en geef elke rij een kop. Afdelingen zonder gangpad houden hun plek
// in de looproute; de gangpaden komen op nummer op de overige plekken. r.plek is de afdeling waar die plek bij hoort.
function gangSorteer(rows, c, RT) {
  const g = gangBewaard(c),
    groepen = new Map();
  rows.sort((p, q) => RT.indexOf(p.a) - RT.indexOf(q.a));
  for (const r of rows) {
    const v = gangVan(g, norm(r.x.it.t), r.a);
    r.kop = v ? gangNaam(v) : AIS[r.a];
    const k = v ? "g" + norm(v) : "a" + r.a;
    if (!groepen.has(k)) groepen.set(k, { v, rijen: [] });
    groepen.get(k).rijen.push(r);
  }
  const alle = [...groepen.values()],
    genummerd = alle.filter(x => x.v).sort((p, q) => p.v.localeCompare(q.v, "nl", { numeric: true }));
  return alle.flatMap(x => {
    const { rijen } = x.v ? genummerd.shift() : x,
      plek = x.rijen[0].a;
    for (const r of rijen) r.plek = plek;
    return rijen;
  });
}
const gangKnop = (key, afd, c) =>
  `<button class="lbtn gang" data-gang="${esc(key)}" data-afd="${afd}" data-gangc="${esc(c)}">${gangVan(gangBewaard(c), key, afd) ? "Gangpad wijzigen" : "Gangpad kiezen"}</button>`;

// --- Het venster ---
function gangTeken() {
  const { key, afd, c } = GANGNU,
    f = gangFiliaal(c),
    v = gangVan(gangBewaard(c), key, afd),
    it = S.list.find(x => norm(x.t) === key);
  $("gangTitel").textContent = `Waar ligt ${it ? it.t : key}?`;
  $("gangWinkel").innerHTML = CH.filter(w => w.id === c || S.vast.includes(w.id) || document.querySelector(`#plan .store[data-c="${w.id}"]`))
    .map(w => `<option value="${esc(w.id)}"${w.id === c ? " selected" : ""}>${esc(w.n)}</option>`)
    .join("");
  $("gangWaar").textContent = !f || !f.b.echt
    ? "Je keuze geldt voor deze winkel."
    : f.hier
      ? "Je keuze geldt voor het filiaal waar je nu bent."
      : `Je keuze geldt voor dit filiaal: ${filNaam(f.b)} (${km1(f.d)}).`;
  $("gangAfdNaam").textContent = AIS[afd];
  $("gangNrs").innerHTML = Array.from({ length: 20 }, (_, i) => String(i + 1))
    .map(n => `<button type="button" class="cp" data-gangnr="${n}" aria-label="Gangpad ${n}" aria-pressed="${n === v}">${n}</button>`)
    .join("");
  $("gangAnders").value = /^([1-9]|1\d|20)$/.test(v) ? "" : v;
  $("gangWeg").hidden = !v;
}
function gangOpen(key, afd, c) {
  GANGNU = { key, afd, c };
  $("gangAfd").checked = false;
  gangTeken();
  $("gangDlg").showModal();
}
// v leeg = het gangpad vergeten: eerst dat van het product, anders dat van de afdeling.
function gangZet(v) {
  const { key, afd, c } = GANGNU,
    oud = JSON.stringify(GANG);
  v = v.trim().replace(/^gangpad\s*/i, "").slice(0, 20);
  const g = gangBewaard(c, true);
  if (!v) {
    if (g.p[key]) delete g.p[key];
    else delete g.a[afd];
  } else if ($("gangAfd").checked) {
    g.a[afd] = v;
    delete g.p[key];
  } else g.p[key] = v;
  bewaar("gangpad", GANG);
  $("gangDlg").close();
  renderPlan();
  const knop = [...document.querySelectorAll("[data-gang]")].find(b => b.dataset.gang === key);
  if (knop) knop.focus({ preventScroll: true });
  toast(v ? `${gangNaam(v)} bij ${CHM[c].n} onthouden` : "Gangpad weggehaald", () => {
    GANG = JSON.parse(oud);
    bewaar("gangpad", GANG);
    renderPlan();
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-gang]");
  if (b && b.dataset.gang) gangOpen(b.dataset.gang, b.dataset.afd, b.dataset.gangc);
});
$("gangWinkel").onchange = () => {
  GANGNU.c = $("gangWinkel").value;
  gangTeken();
};
$("gangNrs").onclick = e => {
  const b = e.target.closest("[data-gangnr]");
  if (b) gangZet(b.dataset.gangnr);
};
$("gangForm").onsubmit = e => {
  e.preventDefault();
  if ($("gangAnders").value.trim()) gangZet($("gangAnders").value);
};
$("gangWeg").onclick = () => gangZet("");
$("gangSluit").onclick = () => $("gangDlg").close();
