// Boodschappen doen: de winkels voor dit lijstje kiezen, wat je per winkel ongeveer kwijt bent, en de rustige
// afvinklijst voor in de winkel (de winkelmodus uit js/extra.js). "Is er niet" werkt met js/alternatief.js.
// S.mee = de winkels die je alleen voor dit lijstje koos; leeg = de keuze uit je profiel. Alleen op dit toestel.
"use strict";
const producten = n => n + (n === 1 ? " product" : " producten");
const isAf = key => !!(S.done || {})[key];

// --- Winkels voor dit lijstje ---
// Wat er aan staat: je eigen keuze, anders je vaste winkels. Doen alle winkels in de buurt mee, dan staat er niets aan.
const meeAan = () => (lijstMee().length ? lijstMee() : alleenVast() ? Object.keys(planWinkels()) : []);
function meeTekenen() {
  const kan = OFF.length > 0 && TWM.has(norm(S.town)) && !S.land;
  $("mee").hidden = !kan;
  if (!kan) return;
  const eigen = lijstMee().length > 0,
    aan = meeAan(),
    N = { ...buurtWinkels(plaats(), []), ...planWinkels() },
    l = Object.keys(N).sort((a, b) => (CHM[b].k === "super") - (CHM[a].k === "super") || N[a].d - N[b].d);
  $("meeKop").textContent = !aan.length ? "Alle winkels in de buurt" : aan.length > 3 ? winkelsTxt(aan.length) : laterEn(aan.map(c => CHM[c].n));
  $("meeKeuze").innerHTML =
    l.map(c => `<button class="chip" data-mee="${esc(c)}" aria-pressed="${aan.includes(c)}">${esc(CHM[c].n)}</button>`).join("") +
    (eigen ? `<button class="lbtn" data-mee="">${plaats() === S.town && !ookAnders() ? "Terug naar mijn vaste winkels" : "Terug naar alle winkels"}</button>` : "");
}
function meeKies(c) {
  let l = [];
  if (c) {
    const aan = meeAan();
    l = aan.includes(c) ? aan.filter(x => x !== c) : [...aan, c];
    if (!l.length) return toast("Kies minstens één winkel");
  }
  S.mee = [];
  // Precies je vaste winkels aangetikt? Dan volgt het lijstje gewoon weer je profiel.
  if (!alleenVast() || l.slice().sort().join() !== meeAan().sort().join()) S.mee = l;
  save();
  all();
  const terug = [...document.querySelectorAll("[data-mee]")].find(b => b.dataset.mee === c);
  if (terug) terug.focus({ preventScroll: true });
}

// --- Wat je per winkel ongeveer kwijt bent ---
// Het bedrag voor één regel, of null als we het niet weten. ca = geschat.
function regelKosten(x, o, w, c) {
  const { t, q } = x.it;
  if (w && w.s) return { som: r2(w.s.p * q), ca: true };
  if (o) {
    const k = kost(o, q);
    if (k.som != null) return { som: k.som, ca: !!(k.geschat || o.v) };
    if (o.e.va != null) return { som: r2(o.e.va * k.pak), ca: true };
  }
  const p = richtProduct(t, c); // geen actie, of een actie zonder prijs: dan de gewone prijs
  return p ? { som: r2(p.p * q), ca: true } : null;
}
// Per winkel in het plan: { c, n: producten, nog: niet afgevinkt, som, ca, onb: zonder bekende prijs }.
function winkelKosten(R) {
  const B = R.best;
  return B.mem
    .map(c => {
      const r = { c, n: 0, nog: 0, som: 0, ca: false, onb: 0 };
      R.its.forEach((x, j) => {
        if (B.waar[j] !== c) return;
        r.n++;
        if (!isAf(norm(x.it.t))) r.nog++;
        if (B.weg[j] && B.weg[j].k === "open") return; // is er niet: telt pas mee als je iets anders kiest
        const k = regelKosten(x, B.pick[j], B.weg[j], c);
        if (!k) return void r.onb++;
        r.som = r2(r.som + k.som);
        r.ca = r.ca || k.ca;
      });
      return r;
    })
    .filter(r => r.n);
}
const bedragTxt = r => (r.som ? (r.ca ? "≈ " : "") + eur(r.som) : "Prijs onbekend");
function kostenHtml(K) {
  if (!K || !K.length) return "";
  const tot = { som: r2(K.reduce((a, r) => a + r.som, 0)), ca: K.some(r => r.ca) },
    onb = K.reduce((a, r) => a + r.onb, 0);
  return `<div class="kosten"><h3>Ongeveer te betalen</h3><ul>${K.map(r => `<li><span><span class="wchip" style="${wstijl(r.c)}">${esc(CHM[r.c].n)}</span> <small>${producten(r.n)}</small></span><b class="price">${bedragTxt(r)}</b></li>`).join("")}${K.length > 1 ? `<li class="tot"><span>Samen</span><b class="price">${bedragTxt(tot)}</b></li>` : ""}</ul>${onb ? `<p class="hint">Van ${producten(onb)} weten we de prijs niet. Die ${onb === 1 ? "zit" : "zitten"} er niet bij.</p>` : ""}</div>`;
}
const kostenZet = K => ($("bonKosten").innerHTML = kostenHtml(K));

// --- De afvinklijst in de winkel ---
// kaart = de plattegrond (js/plattegrond.js) of leeg; de nummers van de stops blijven gelijk als je iets afvinkt.
function winkelLijst(c, rows, R, K, kaart = "") {
  const af = rows.filter(r => isAf(norm(r.x.it.t))),
    nog = rows.filter(r => !af.includes(r)),
    k = K.find(r => r.c === c),
    straks = K.filter(r => r.c !== c && r.nog),
    was = document.querySelector(".bsaf"),
    naam = esc(CHM[c].n),
    stops = kaart ? pgStops(rows) : [];
  const vak = (r, uit) =>
    `<input type="checkbox" data-k="${esc(norm(r.x.it.t))}" ${isAf(norm(r.x.it.t)) ? "checked" : ""} ${uit ? "disabled" : ""}>`;
  const titel = r => `<b>${esc(r.x.it.t)}${r.x.it.q > 1 ? ` × ${r.x.it.q}` : ""}</b>`;
  const rij = r => {
    const { x, o, w } = r,
      open = !!w && w.k === "open",
      g = open ? null : regelKosten(x, o, w, c),
      pak = o ? kost(o, x.it.q).pak : 0,
      onder = open ? `Niet aanwezig bij ${naam}` : o ? esc(actieNaam(o)) + (o.f ? ", " + esc(o.f) : "") : "";
    return `<div class="row" data-actie="${o ? esc(actieKey(o)) : ""}"><label class="ck">${vak(r, open)}<span>${titel(r)}${onder ? `<small>${onder}</small>` : ""}${o ? `<small><span class="stk">${esc(o.d)}</span>${pak > x.it.q ? ` pak er ${pak}` : ""}</small>` : ""}</span></label><div class="price">${g ? `<b>${g.ca ? "≈ " : ""}${eur(g.som)}</b>` : ""}</div>${w ? wegHtml(x, r.was, c, w, R) : `<button class="lbtn weg" data-weg="${esc(norm(x.it.t))}">Is er niet</button>`}</div>`;
  };
  const kop = r =>
    `<div class="aisle bsgang"><span>${kaart ? `<span class="pgnr">${stops.findIndex(s => s.keys.includes(norm(r.x.it.t))) + 1}</span>` : ""}${esc(r.kop)}</span><button class="lbtn" data-bsgang="${esc(norm(r.x.it.t))}" data-bsafd="${r.a}" data-bsw="${esc(c)}">${r.kop === AIS[r.a] ? "Gangpad kiezen" : "Wijzig"}</button></div>`;
  return (
    `<div class="store wm-actief bs" data-c="${esc(c)}"><div class="bskop"><p><b>${nog.length ? "Nog " + producten(nog.length) : "Alles is afgevinkt"}</b><span class="price">${bedragTxt(k)}</span></p><progress max="${rows.length}" value="${af.length}" aria-label="${af.length} van ${producten(rows.length)} afgevinkt"></progress></div>${kaart}` +
    nog.map((r, i) => (i && nog[i - 1].kop === r.kop ? "" : kop(r)) + rij(r)).join("") +
    (nog.length
      ? ""
      : `<div class="bsklaar"><p>Je hebt alles bij ${naam}.</p>${straks.map(r => `<button class="start" data-bsnaar="${esc(r.c)}">Door naar ${esc(CHM[r.c].n)} (${r.nog})</button>`).join("")}</div>`) +
    (af.length
      ? `<details class="bsaf"${was && was.open ? " open" : ""}><summary>In je kar (${af.length})</summary>${af.map(r => `<div class="row dn"><label class="ck">${vak(r)}<span>${titel(r)}</span></label></div>`).join("")}</details>`
      : "") +
    (nog.length && straks.length ? `<button class="lbtn" data-bood="1">Naar een andere winkel</button>` : "") +
    "</div>"
  );
}
// Even wachten met opruimen: je ziet het vinkje, kunt een vergissing terugdraaien, en de klantenkaart
// (js/klantenkaart.js, na 700 ms) vindt de lijst nog terug.
let bsTimer;
document.addEventListener("change", e => {
  if (!WM || !e.target.matches(".bs [data-k]")) return;
  clearTimeout(bsTimer);
  bsTimer = setTimeout(() => WM && renderPlan(), 1000);
});

// --- Kiezen naar welke winkel je gaat ---
function boodOpen() {
  const R = plan();
  wegToepassen(R);
  const K = winkelKosten(R).filter(r => r.c !== WM),
    open = K.filter(r => r.nog);
  if (!K.length) return toast("Zet eerst producten op je lijstje");
  if (!WM && K.length === 1) return bijOpen(K[0].c);
  $("boodKeuze").innerHTML = [...open, ...K.filter(r => !r.nog)]
    .map(
      r =>
        `<button class="boodk" data-bsnaar="${esc(r.c)}"><span><span class="wchip" style="${wstijl(r.c)}">${esc(CHM[r.c].n)}</span><small>${r.nog ? producten(r.nog) : "Alles is afgevinkt"}${R.N[r.c] ? ", " + km1(R.N[r.c].d) : ""}</small></span><b class="price">${bedragTxt(r)}</b></button>`,
    )
    .join("");
  $("boodBij").hidden = !!WM;
  $("boodMee").hidden = !!WM;
  $("boodDlg").showModal();
}
$("boodSluit").onclick = () => $("boodDlg").close();
$("boodBij").onclick = () => {
  $("boodDlg").close();
  bijZoek({ knop: true });
};
$("boodMee").onclick = () => {
  $("boodDlg").close();
  tab("lijst");
  $("mee").open = true;
  $("mee").scrollIntoView({ block: "center" });
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-mee],[data-bood],[data-bsnaar],[data-bsgang]"),
    d = b && b.dataset;
  if (!d) return;
  if (d.mee != null) meeKies(d.mee);
  else if (d.bood) boodOpen();
  else if (d.bsnaar) {
    if ($("boodDlg").open) $("boodDlg").close();
    bijOpen(d.bsnaar);
  } else if (d.bsgang) {
    gangOpen(d.bsgang, d.bsafd, d.bsw);
    $("gangAfd").checked = true; // de knop staat bij de afdeling, dus het gangpad geldt voor alles daarvan
  }
});
