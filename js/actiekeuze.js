// Zelf een actie kiezen: achter een product op het lijstje staat "3 acties!". Tik erop en je ziet de beste actie,
// met de andere acties ernaast om doorheen te swipen.
// De keuze staat in S.kies, alleen op dit toestel: { taksi: actieKey }. js/plan.js houdt zich daaraan zolang
// de actie loopt en bij het product past; daarna kiest de app weer zelf.
"use strict";
const AKMAX = 20;
let AK = null; // de open pop-up: { key, l: acties }

// De acties bij winkels in de buurt, de meeste besparing voor jouw aantal eerst, bij gelijk de laagste prijs.
const actieLijst = x =>
  [...x.m].sort((a, b) => kort(b, x.it.q) - kort(a, x.it.q) || (a.e.p || 1e9) - (b.e.p || 1e9)).slice(0, AKMAX);
function actieKnop(x) {
  const n = Math.min(x.m.length, AKMAX);
  return n ? `<button class="akknop" data-acties="${esc(norm(x.it.t))}" aria-label="${n === 1 ? "Bekijk de actie" : `Kies uit ${n} acties`} voor ${esc(x.it.t)}"><span class="stk">${n === 1 ? "Actie" : n + " acties"}!</span></button>` : "";
}
function actieKaart(x, o, i, R, nu) {
  const nb = R.N[o.ch];
  return `<li class="akkaart"><p class="akkop"><span class="wchip" style="${wstijl(o.ch)}">${esc(CHM[o.ch].n)}</span>${nb ? ` ${km1(nb.d)}` : ""}${i ? "" : ' <b class="akbest">Beste actie</b>'}</p>${teken(o.n, o)}<h3>${esc(actieNaam(o))}</h3><p>${esc(o.f)}</p><p><span class="stk">${esc(o.d)}</span></p><div class="akprijs price">${priceHtml(o, x.it.q)}</div><small>${x.it.q > 1 ? `Voor ${x.it.q} stuks. ` : ""}Geldig ${o.a > TODAY ? "vanaf " + esc(fdate(o.a)) + " " : ""}t/m ${esc(fdate(o.b))}</small><button type="button" class="start" data-akies="${i}">${o === nu ? "Houd deze actie" : "Kies deze actie"}</button>${o === nu ? "<small>Deze staat nu op je lijstje</small>" : ""}</li>`;
}
function actiesOpen(key) {
  const R = plan();
  wegToepassen(R);
  const j = R.its.findIndex(x => norm(x.it.t) === key),
    x = R.its[j];
  if (!x || !x.m.length) return;
  const l = actieLijst(x),
    n = l.length;
  AK = { key, l };
  $("actieTitel").textContent = n === 1 ? `Actie voor ${x.it.t}` : `${n} acties voor ${x.it.t}`;
  $("akRij").innerHTML = l.map((o, i) => actieKaart(x, o, i, R, R.best.pick[j])).join("");
  $("akNav").hidden = n < 2;
  $("akAuto").hidden = !x.eigen;
  if (!$("actieDlg").open) $("actieDlg").showModal();
  $("actieDlg").scrollTop = 0;
  $("akRij").scrollLeft = 0;
  actieTel();
}
// Welke kaart in beeld staat, volgt uit hoe ver er geveegd is.
function actiePlek() {
  const r = $("akRij"),
    ver = r.scrollWidth - r.clientWidth;
  return ver > 0 ? Math.round((r.scrollLeft / ver) * (AK.l.length - 1)) : 0;
}
function actieTel() {
  if (!AK || AK.l.length < 2) return;
  const i = actiePlek();
  $("akTel").textContent = `${i + 1} van ${AK.l.length}`;
  for (const b of document.querySelectorAll("[data-akstap]")) b.disabled = b.dataset.akstap === "1" ? i === AK.l.length - 1 : i === 0;
}
function actieStap(d) {
  const r = $("akRij"),
    i = Math.max(0, Math.min(AK.l.length - 1, actiePlek() + d));
  r.scrollTo({ left: ((r.scrollWidth - r.clientWidth) * i) / (AK.l.length - 1), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function actieKies(o) {
  const { key } = AK,
    it = S.list.find(i => norm(i.t) === key);
  $("actieDlg").close();
  if (!it) return;
  const oud = (S.kies || {})[key],
    weg = (S.weg || {})[key];
  const zet = (a, w) => {
    // Alleen keuzes van producten die nu op het lijstje staan, blijven bewaard.
    const op = new Set(S.list.map(i => norm(i.t)));
    S.kies = Object.fromEntries(Object.entries({ ...S.kies, [key]: a }).filter(([k, v]) => v && op.has(k)));
    if (w) S.weg = { ...S.weg, [key]: w };
    else if (S.weg) delete S.weg[key]; // "Niet aanwezig" gaat over de vorige keuze
    save();
    renderList();
  };
  zet(o ? actieKey(o) : "", null);
  const knop = [...document.querySelectorAll("[data-acties]")].find(b => b.dataset.acties === key);
  if (knop) knop.focus({ preventScroll: true });
  toast(o ? `${it.t}: ${actieNaam(o)} bij ${CHM[o.ch].n}` : `De app kiest weer de actie voor ${it.t}`, () => zet(oud, weg));
}
$("akRij").onscroll = actieTel;
$("actieSluit").onclick = () => $("actieDlg").close();
document.addEventListener("click", e => {
  const b = e.target.closest("[data-acties],[data-akies],[data-akstap]"),
    d = b && b.dataset;
  if (!d) return;
  if (d.acties != null) actiesOpen(d.acties);
  else if (!AK) return;
  else if (d.akstap) actieStap(+d.akstap);
  else if (d.akies) actieKies(d.akies === "auto" ? null : AK.l[+d.akies]);
});
