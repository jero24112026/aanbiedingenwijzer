// Tab "Eten": gerechten voorstellen, vervolgvragen, historie en favorieten. De rekenregels staan in gerechten.js.
"use strict";
const GERCHIPS = ["Groente", "Vlees", "Kip", "Vis", "Vega", "Aardappel", "Pasta", "Rijst", "Soep", "Stamppot", "Stoofpot", "Italiaans", "Mexicaans", "Aziatisch", "Bbq", "Snel"];
let gerTab = "voor", // voor, hist of fav
  gerNu = [], // de voorgestelde gerechten: { id, a }
  gerGezien = [], // eerder getoond bij deze wens, voor "Andere gerechten"
  gerMeld = "",
  gerOpen = null; // het gerecht in het venster: { id, a }

const gerTijd = m => (m < 60 ? `${m} min` : `${gerGetal(Math.round(m / 30) / 2)} uur`);
const gerFeiten = g => `${gerTijd(g.min)} werk${g.totaal > g.min + 10 ? `, ${gerTijd(g.totaal)} in totaal` : ""} · ≈ ${eur(g.prijs)} p.p.`;

async function etenOpen() {
  if (typeof weekplanStart === "function") weekplanStart();
  try {
    await gerechtenLaden();
  } catch (e) {
    $("gerMeta").textContent = "De gerechten konden niet worden geladen.";
    return;
  }
  renderEten();
}
function renderEten() {
  const { wel } = gerWensen($("gerWens").value),
    wens = wel.map(w => GERTAG[w] || w);
  $("gerChips").innerHTML = GERCHIPS.map(
    c => `<button class="chip" data-gchip="${c}" aria-pressed="${wens.includes(GERTAG[norm(c)] || norm(c))}">${c}</button>`,
  ).join("");
  $("gerTabs").innerHTML = [
    ["voor", "Voorstellen"],
    ["hist", `Eerder voorgesteld (${gerechtHistorie().length})`],
    ["fav", `Favorieten (${gerechtFavorieten().length})`],
  ]
    .map(([k, n]) => `<button class="chip" data-gtab="${k}" aria-pressed="${gerTab === k}">${n}</button>`)
    .join("");
  const L = gerTab === "voor" ? gerNu : gerTab === "hist" ? gerechtHistorie() : gerechtFavorieten();
  $("gerMeta").textContent =
    gerTab === "voor"
      ? gerMeld
      : L.length
        ? ""
        : gerTab === "hist"
          ? "Hier komen de gerechten die je kreeg voorgesteld."
          : "Tik op de ster bij een gerecht om het hier te bewaren.";
  $("gerLijst").innerHTML = L.map(gerKaart).join("");
  $("gerMeer").hidden = gerTab !== "voor" || !gerNu.length;
}
function gerKaart(x) {
  const g = GERECHT(x.id),
    M = gerechtMet(x.id, x.a, GERO.personen),
    fav = gerechtIsFav(x.id),
    n = g.vragen.length;
  return `<div class="off ger"><div class="kopr">${gerechtTeken(g.naam)}<h4>${esc(gerTab === "voor" ? g.naam : M.naam)}</h4><button class="fav" data-gfav="${esc(x.id)}" aria-pressed="${fav}" aria-label="Favoriet">${fav ? "★" : "☆"}</button></div><div class="sz">${gerFeiten(M)}</div>${g.bbq ? '<span class="stk">Bbq</span>' : g.feest ? '<span class="stk">Feestelijk</span>' : ""}${x.d ? `<div class="sz">${x.k ? "Gekozen" : "Voorgesteld"} op ${esc(fdate(x.d))}</div>` : ""}<button data-gopen="${esc(x.id)}">${n ? `Kiezen (${n} ${n === 1 ? "vraag" : "vragen"})` : "Bekijken"}</button></div>`;
}

// Stel gerechten voor. Bij "Andere gerechten" slaan we over wat je net zag.
function gerStel(anders) {
  if (!GERD) return etenOpen();
  const wens = $("gerWens").value;
  if (!anders) gerGezien = [];
  const vraag = {
    wens,
    maxMin: +$("gerTijd").value || 0,
    maxPrijs: +$("gerPrijs").value || 0,
    dag: $("gerDag").value,
    zaad: String(Math.random()),
  };
  gerMeld = "";
  let L = gerechtenZoeken({ ...vraag, niet: gerGezien });
  if (!L.length && gerGezien.length) {
    gerGezien = [];
    gerMeld = "Je hebt alles gezien wat hierbij past. We beginnen opnieuw.";
    L = gerechtenZoeken(vraag);
  }
  if (!L.length) {
    const weg = gerechtOnbekend(wens);
    gerMeld = weg.length
      ? `Met ‘${weg.join(", ")}’ hebben we nog geen gerecht. Probeer het zonder.`
      : "Geen gerecht past bij al je wensen. Vink iets uit, of kies meer tijd of budget.";
  }
  gerNu = L.map(g => ({ id: g.id, a: gerechtBegin(g.id, wens) }));
  gerGezien.push(...gerNu.map(x => x.id));
  for (const x of [...gerNu].reverse()) gerechtOnthoud(x.id, x.a);
  gerTab = "voor";
  renderEten();
}

// Knoppen voor de vervolgvragen; ook de weekplanner gebruikt deze.
function gerechtVragenHtml(id, antwoorden) {
  const g = GERECHT(id);
  if (!g) return "";
  const k = gerechtKeuze(g, antwoorden);
  return g.vragen
    .map(
      v =>
        `<fieldset class="gvraag"><legend>${esc(v.vraag)}</legend><div>${v.opties.map(o => `<button type="button" class="chip" data-gv="${v.id}:${o.id}" aria-pressed="${k[v.id].i === o.id}">${esc(o.naam)}</button>`).join("")}</div></fieldset>`,
    )
    .join("");
}
function renderGerecht() {
  const { id, a } = gerOpen,
    g = GERECHT(id),
    M = gerechtMet(id, a, GERO.personen),
    fav = gerechtIsFav(id);
  $("gerechtInhoud").innerHTML =
    `<h2>${esc(M.naam)}</h2><p class="hint">${gerFeiten(M)} · prijs is een schatting</p>` +
    `<button class="cp" data-gfav="${esc(id)}" aria-pressed="${fav}">${fav ? "★ Favoriet" : "☆ Maak favoriet"}</button>` +
    gerechtVragenHtml(id, a) +
    (g.bbq
      ? '<p class="gercheck"><b>Heb je nog genoeg kolen en kruiden?</b> Ze staan bij de ingrediënten. In de volgende stap vink je aan wat je al in huis hebt.</p>'
      : "") +
    `<h3>Voor ${GERO.personen} ${GERO.personen === 1 ? "persoon" : "personen"}</h3><ul>${M.ingredienten.map(i => `<li>${esc(i)}</li>`).join("")}</ul>` +
    `<button class="start" data-glijst="1">Zet op mijn lijstje</button>` +
    `<h3>Zo maak je het</h3><ol>${M.stappen.map(s => `<li>${esc(s)}</li>`).join("")}</ol>`;
}
async function gerOpLijst() {
  const { id, a } = gerOpen,
    M = gerechtMet(id, a, GERO.personen);
  // Omzetten naar winkelproducten en "Wat heb je al in huis?" (js/inhuis.js)
  const ok = await inHuisVragen(M.ingredienten, { titel: M.naam });
  if (!ok) return;
  gerechtOnthoud(id, a, true);
  $("gerechtDlg").close();
  renderEten();
}

$("gerPers").innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map(n => `<option value="${n}">${n}</option>`).join("");
$("gerPers").value = GERO.personen;
$("gerPers").onchange = () => {
  GERO.personen = +$("gerPers").value;
  gerBewaar();
  renderEten();
};
$("gerStel").onclick = () => gerStel(false);
$("gerMeer").onclick = () => gerStel(true);
$("gerWens").addEventListener("input", () => GERD && renderEten());
$("gerWens").addEventListener("keydown", e => {
  if (e.key === "Enter") gerStel(false);
});
// Een aangetikte chip zet zijn woord in de wens, of haalt het er weer uit.
function gerChip(c) {
  const t = GERTAG[norm(c)] || norm(c),
    hoort = w => (GERTAG[w] || w) === t,
    veld = $("gerWens");
  if (gerWensen(veld.value).wel.some(hoort))
    veld.value = veld.value
      .split(/([\s,;.]+)/)
      .filter(w => !hoort(norm(w)))
      .join("")
      .replace(/[\s,]*,[\s,]*/g, ", ")
      .replace(/^[\s,]+|[\s,]+$/g, "");
  else veld.value = (veld.value.trim() ? veld.value.trim().replace(/,$/, "") + ", " : "") + c.toLowerCase();
  renderEten();
}
$("eten").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.gchip) gerChip(d.gchip);
  else if (d.gtab) {
    gerTab = d.gtab;
    renderEten();
  } else if (d.gopen) {
    const L = gerTab === "voor" ? gerNu : gerTab === "hist" ? GERO.hist : GERO.fav,
      x = L.find(y => y.id === d.gopen);
    gerOpen = { id: x.id, a: { ...x.a } };
    renderGerecht();
    $("gerechtDlg").showModal();
  } else if (d.gfav) {
    const x = [...gerNu, ...GERO.hist].find(y => y.id === d.gfav);
    gerechtFavoriet(d.gfav, x && x.a);
    renderEten();
  }
});
$("gerechtInhoud").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.gv) {
    const [v, o] = d.gv.split(":");
    gerOpen.a[v] = o;
    // Onthoud de keuze, ook in de historie en bij een favoriet.
    for (const L of [gerNu, GERO.hist, GERO.fav]) for (const x of L) if (x.id === gerOpen.id) x.a = { ...gerOpen.a };
    gerBewaar();
    renderGerecht();
    $("gerechtInhoud").querySelector(`[data-gv="${d.gv}"]`).focus();
  } else if (d.gfav) {
    gerechtFavoriet(d.gfav, gerOpen.a);
    renderGerecht();
    renderEten();
  } else if (d.glijst) gerOpLijst();
});
$("gerechtSluit").onclick = () => $("gerechtDlg").close();
