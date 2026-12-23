// Allergenen en Nutri-Score bij een actie, uit data/voeding.json (Open Food Facts, elke ochtend door de Action).
// Bij de meeste acties weten we niets. De app zegt daarom nooit dat iets ergens vrij van is, en verwijst altijd
// naar het etiket.
"use strict";
let VOEDING = {};
function voedingZetten(d) {
  VOEDING = (d && d.acties) || {};
}
const voedingVan = o => VOEDING[`${o.w}|${o.n}|${o.f || ""}`.toLowerCase()];
// "a" tot en met "e", of "" als hij niet bekend is.
const nutriScore = o => (voedingVan(o) || {}).s || "";

// Wat je met een dieet uit de vragenlijst niet wilt.
const NIETBIJ = { gluten: ["gluten"], ei: ["ei"], noten: ["noten", "pinda"], geenvis: ["vis", "schaaldieren", "weekdieren"], vega: ["vis", "schaaldieren", "weekdieren"], lactosevrij: ["melk"], vegan: ["melk", "ei", "vis", "schaaldieren", "weekdieren"] };
const opsom = l => (l.length > 1 ? l.slice(0, -1).join(", ") + " en " + l[l.length - 1] : l[0]);

function voedingHtml(o) {
  const v = voedingVan(o);
  if (!v) return "";
  const a = v.a || [],
    t = v.t || [],
    dieet = lees("dieet", []),
    mijd = new Set((Array.isArray(dieet) ? dieet : []).flatMap(d => NIETBIJ[d] || [])),
    raak = a.some(x => mijd.has(x)),
    delen = [];
  if (v.s) delen.push(`Nutri-Score ${esc(v.s.toUpperCase())}`);
  delen.push(a.length ? `${raak ? "<b>Let op:</b> bevat" : "Bevat"} ${esc(opsom(a))}` : "Allergenen niet bekend");
  if (t.length) delen.push(`Kan sporen bevatten van ${esc(opsom(t))}`);
  return `<span class="voeding${raak ? " let" : ""}">${delen.join(". ")}. Lees altijd het etiket.</span>`;
}
