// Geschatte plattegrond van een supermarkt met je looproute erop, en de keuze van het filiaal.
// Winkels geven hun echte indeling niet vrij. De tekening is dus voor elke winkel dezelfde: de afdelingen staan in de
// volgorde van je eigen looproute, en gangpaden die je zelf koos (js/gangpad.js) komen op hun plek in die route.
"use strict";
// De looppaden: vijf dwars door de winkel (y) en twee aan de zijkanten (x).
const PGY = [66, 134, 202, 270, 338],
  PGX = [20, 260],
  PGIN = { x: 260, y: 392 }, // ingang
  PGKASSA = { x: 113, y: 338 };
// De veertien vakken op volgorde van lopen: [x, y, breedte, hoogte, waar je staat (x, y)].
const PGVAK = [
  [276, 214, 74, 124, 260, 276],
  [276, 82, 74, 124, 260, 144],
  ...[267, 182, 97, 12].map(x => [x, 10, 83, 40, x + 41, PGY[0]]),
  ...[1, 2, 3, 4].flatMap(r => {
    const vak = x => [x, PGY[r] - 52, 102, 36, x + 51, PGY[r]],
      l = [vak(36), vak(142)];
    return r % 2 ? l : l.reverse();
  }),
];
const PGKORT = { maaltijd: "Maaltijden & soep" };
let PGSTOPS = {}, // per winkel de stops op de tekening, om af te vinken
  PGOPEN = !!lees("plattegrond", false);

// De stops van één winkel: rijen onder dezelfde kop horen bij elkaar. Verwacht de rijen zoals gangSorteer ze teruggeeft.
function pgStops(rows) {
  const uit = [];
  for (const r of rows) {
    const l = uit[uit.length - 1];
    if (l && l.kop === r.kop) l.keys.push(norm(r.x.it.t));
    else uit.push({ kop: r.kop, plek: r.plek || r.a, keys: [norm(r.x.it.t)] });
  }
  return uit;
}
// Zet elke stop voor zijn vak. Meer stops bij hetzelfde vak komen naast elkaar, in looprichting.
function pgPlaats(stops, RT) {
  return stops.map(s => {
    const zelfde = stops.filter(z => z.plek === s.plek),
      i = zelfde.indexOf(s) - (zelfde.length - 1) / 2,
      nr = RT.indexOf(s.plek),
      [, , , , x, y] = PGVAK[nr],
      stap = Math.min(26, 80 / zelfde.length);
    if (nr < 2) return { ...s, x, y: y - i * stap };
    const links = nr < 6 || PGY.indexOf(y) % 2 === 0; // hier loop je van rechts naar links
    return { ...s, x: x + (links ? -i : i) * stap, y };
  });
}
// De kortste weg over de looppaden tussen twee plekken: rechtdoor, of via het zijpad dat het minst omloopt.
function pgWeg(p, q) {
  if (p.y === q.y || (p.x === q.x && PGX.includes(p.x))) return [q];
  const om = v => Math.abs(p.x - v) + Math.abs(q.x - v),
    v = om(PGX[0]) < om(PGX[1]) ? PGX[0] : PGX[1];
  return [{ x: v, y: p.y }, { x: v, y: q.y }, q];
}
function pgRoute(stops) {
  const pad = [PGIN];
  for (const s of [...stops, PGKASSA]) pad.push(...pgWeg(pad[pad.length - 1], s));
  pad.push({ x: PGKASSA.x, y: 392 });
  return pad.filter((p, i) => !i || p.x !== pad[i - 1].x || p.y !== pad[i - 1].y);
}
// Een naam over hooguit twee regels.
function pgRegels(t, max) {
  const uit = [""];
  for (const w of t.split(" ")) {
    const l = uit[uit.length - 1];
    if (!l || (l + " " + w).length <= max) uit[uit.length - 1] = (l + " " + w).trim();
    else uit.push(w);
  }
  if (uit.length > 2) uit.splice(1, uit.length, uit[1] + "…");
  return uit.map(l => (l.length > max + 1 ? l.slice(0, max) + "…" : l));
}
const pgAf = s => s.keys.every(k => (S.done || {})[k]);

function pgTekening(stops, RT) {
  const st = pgPlaats(stops, RT),
    pad = pgRoute(st),
    nu = st.find(s => !pgAf(s));
  const vakken = RT.map((a, i) => {
    const [x, y, b, h] = PGVAK[i],
      hier = [...new Set(st.filter(s => s.plek === a).map(s => s.kop))],
      l = pgRegels(hier.length ? hier.join(", ") : PGKORT[a] || AIS[a], b > 100 ? 15 : 11),
      my = y + h / 2 + 4 - (l.length - 1) * 6.5;
    return `<rect class="${hier.length ? "vol" : ""}" x="${x}" y="${y}" width="${b}" height="${h}" rx="8"/><text x="${x + b / 2}" y="${my}">${l.map((t, j) => `<tspan x="${x + b / 2}"${j ? ' dy="13"' : ""}>${esc(t)}</tspan>`).join("")}</text>`;
  }).join("");
  const pijlen = pad.slice(1).map((q, i) => {
    const p = pad[i],
      dx = q.x - p.x,
      dy = q.y - p.y;
    if (Math.abs(dx) + Math.abs(dy) < 44) return "";
    // Net voor het midden: loop je hetzelfde stuk terug, dan staan de twee pijlen niet op elkaar.
    return `<path class="pijl" d="M-3 -4L3 0L-3 4" transform="translate(${p.x + dx * 0.36} ${p.y + dy * 0.36}) rotate(${dx ? (dx > 0 ? 0 : 180) : dy > 0 ? 90 : -90})"/>`;
  }).join("");
  const punten = st
    .map((s, i) => `<g class="stop${pgAf(s) ? " af" : s === nu ? " nu" : ""}" data-pgs="${i}"><circle cx="${s.x}" cy="${s.y}" r="11"/><text x="${s.x}" y="${s.y + 4}">${i + 1}</text></g>`)
    .join("");
  return `<svg viewBox="0 0 360 412" role="img" aria-label="${esc(`Geschatte route: ingang, ${stops.map(s => s.kop).join(", ")}, kassa`)}"><path class="muur" d="M232 392H141M85 392H4V4H356V392H288"/>${vakken}${[36, 62, 142, 168, 194].map(x => `<rect class="kassa" x="${x}" y="358" width="14" height="24" rx="4"/>`).join("")}<text class="deur" x="260" y="408">Ingang</text><text class="deur" x="113" y="408">Kassa</text><path class="pad" d="M${pad.map(p => p.x + " " + p.y).join("L")}"/>${pijlen}${punten}</svg>`;
}
// Alleen voor supermarkten: een drogist of bouwmarkt ziet er heel anders uit.
const pgKan = c => !!CHM[c] && CHM[c].k === "super";
function plattegrondHtml(rows, c, RT) {
  if (!pgKan(c) || !rows.length) return "";
  const stops = (PGSTOPS[c] = pgStops(rows));
  return `<details class="pg" data-pg="${esc(c)}"${PGOPEN ? " open" : ""}><summary>Plattegrond met je looproute</summary>${pgTekening(stops, RT)}<p class="hint"><b>Dit is een schatting.</b> ${esc(CHM[c].n)} geeft de echte indeling niet vrij. De nummers staan ook in je lijst hieronder. Ligt iets ergens anders? Kies het gangpad bij het product, of zet de afdelingen goed bij Looproute aanpassen.</p></details>`;
}

// --- Het filiaal kiezen ---
const WINDSTREEK = ["noord", "noordoost", "oost", "zuidoost", "zuid", "zuidwest", "west", "noordwest"];
// Het adres uit OpenStreetMap; is dat er niet, dan waar het filiaal ligt vanuit het midden van je plaats.
function filNaam(b, town = plaats()) {
  if (b.adr) return b.adr;
  const t = TWM.get(norm(town)),
    p = dichtstePlaats(b.la, b.lo);
  if (p !== t) return "in " + p.n;
  if (dist(t.la, t.lo, b.la, b.lo) < 0.5) return "Centrum";
  const hoek = Math.atan2((b.lo - t.lo) * Math.cos((t.la * Math.PI) / 180), b.la - t.la);
  return `${t.n}-${WINDSTREEK[(Math.round(hoek / (Math.PI / 4)) + 8) % 8]}`;
}
// De filialen binnen je reisafstand, dichtstbijzijnde eerst. Alleen echte filialen, geen schattingen.
function filialenVan(c) {
  const t = TWM.get(norm(plaats())),
    nu = gangFiliaal(c);
  if (!t) return [];
  return BR.filter(b => b.c === c && b.echt)
    .map(b => ({ b, d: dist(t.la, t.lo, b.la, b.lo) }))
    .filter(x => x.d <= S.km || (nu && x.b === nu.b))
    .sort((p, q) => p.d - q.d);
}
function filiaalHtml(c) {
  const l = filialenVan(c),
    nu = gangFiliaal(c);
  if (l.length < 2 || !nu) return "";
  return `<label class="filk">Naar welk filiaal ga je?<select data-fil="${esc(c)}">${l.map(({ b, d }) => `<option value="${b.la},${b.lo}"${b === nu.b ? " selected" : ""}>${esc(filNaam(b))} (${km1(d)})</option>`).join("")}</select></label>`;
}
function filiaalZet(c, v) {
  const [la, lo] = v.split(",").map(Number),
    k = norm(plaats());
  (FILKEUS[k] = FILKEUS[k] || {})[c] = [la, lo];
  bewaar("filiaal", FILKEUS);
  NABIJ.van = null;
  if (HIER && HIER.f) delete HIER.f[c]; // je eigen keuze gaat voor de plek waar je nu staat
  all();
}

document.addEventListener("change", e => {
  const s = e.target.closest("[data-fil]");
  if (s && s.dataset.fil) {
    const c = s.dataset.fil;
    filiaalZet(c, s.value);
    const terug = [...document.querySelectorAll("[data-fil]")].find(x => x.dataset.fil === c);
    if (terug) terug.focus({ preventScroll: true });
    return;
  }
  // Afgevinkt: kleur de stops op de tekening bij, zonder het hele plan opnieuw te tekenen.
  if (!e.target.closest("[data-k]")) return;
  for (const d of document.querySelectorAll("[data-pg]")) {
    const stops = PGSTOPS[d.dataset.pg] || [],
      nu = stops.findIndex(s => !pgAf(s));
    for (const g of d.querySelectorAll("[data-pgs]")) {
      const i = +g.dataset.pgs;
      g.classList.toggle("af", !!stops[i] && pgAf(stops[i]));
      g.classList.toggle("nu", i === nu);
    }
  }
});
// Open of dicht onthouden. Het toggle-event bubbelt niet, vandaar de opvang vooraf.
document.addEventListener(
  "toggle",
  e => {
    if (!e.target.dataset || !e.target.dataset.pg || e.target.open === PGOPEN || !e.target.isConnected) return;
    PGOPEN = e.target.open;
    bewaar("plattegrond", PGOPEN);
    for (const d of document.querySelectorAll("[data-pg]")) d.open = PGOPEN;
  },
  true,
);
