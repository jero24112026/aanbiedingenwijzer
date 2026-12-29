// Het venster "Prijs vergelijken": foto van een schapkaartje of verpakking, of zelf typen, en de uitslag.
// De foto wordt op het toestel gelezen (js/recept.js) en niet bewaard.
"use strict";
let vergBeurt = 0, // telt op bij sluiten en bij een nieuwe foto, zodat een late uitslag niets meer aanpast
  vergLaag = null, // aantal lagen op de foto
  vergHier = null; // het product van de uitslag die in beeld staat
const vergMeld = t => {
  $("vergMeld").textContent = t;
  $("vergMeld").hidden = !t;
};
async function vergLaden() {
  const haal = f => fetch(f).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const [p, s] = await Promise.all([PROD || haal("data/producten.json"), SCHAPP || haal("data/schapprijzen.json")]);
  PROD = PROD || p;
  SCHAPP = SCHAPP || s;
}
function vergOpen() {
  $("vergWinkel").innerHTML =
    '<option value="">Een andere winkel</option>' + CH.filter(c => c.k === "super" || c.k === "drogist").map(c => `<option value="${esc(c.id)}">${esc(c.n)}</option>`).join("");
  const c = WM || lees("vergWinkel", "");
  $("vergWinkel").value = CHM[c] ? c : "";
  for (const id of ["vergNaam", "vergPrijs", "vergInhoud"]) $(id).value = "";
  $("vergUit").innerHTML = "";
  vergLaag = null;
  vergMeld("");
  vergLaden();
  $("vergDlg").showModal();
}
// De foto nog twee keer kleiner lezen: een schapkaartje heeft heel grote cijfers, en die leest het programma klein beter.
async function vergKlein(bestand) {
  const uit = [],
    b = await createImageBitmap(bestand),
    lezer = await ocrStart();
  await lezer.setParameters({ tessedit_pageseg_mode: "11" });
  for (const max of [1100, 500]) {
    const v = naarCanvas(b, b.width, b.height, max),
      g = v.getContext("2d"),
      px = g.getImageData(0, 0, v.width, v.height);
    ocrGrijs(px.data);
    g.putImageData(px, 0, 0);
    uit.push(ocrRegels((await lezer.recognize(v, {}, { text: false, blocks: true })).data.blocks).join("\n"));
  }
  b.close();
  return uit;
}
async function vergFoto(bestand) {
  const beurt = ++vergBeurt,
    nog = () => beurt === vergBeurt && $("vergDlg").open;
  $("vergUit").innerHTML = "";
  vergMeld("Foto openen…");
  let tekst = null,
    klein = [];
  try {
    tekst = await leesFotos([bestand], t => nog() && vergMeld(t));
    if (nog()) klein = await vergKlein(bestand);
  } catch (e) {
    if (nog()) vergMeld(e && e.message === "beeld" ? "Deze foto kan niet worden geopend. Kies een jpg- of png-foto." : "Het lezen is niet gelukt. Controleer je internet, of typ het product hieronder.");
  }
  if (beurt === vergBeurt) ocrStop(); // geeft het geheugen vrij
  if (tekst == null || !nog()) return;
  await vergLaden();
  if (!nog()) return;
  const k = leesKaartje(tekst, vergWoorden(), klein);
  $("vergNaam").value = k.t;
  $("vergPrijs").value = k.prijs ? k.prijs.toFixed(2).replace(".", ",") : "";
  $("vergInhoud").value = k.inhoud;
  vergLaag = k.laag;
  if (!k.t) return vergMeld("Er is geen product herkend. Ga dichter op het schapkaartje staan, of typ het product hieronder.");
  const mist = [k.onzeker && "het product", !k.prijs && "de prijs", !k.inhoud && "de inhoud"].filter(Boolean);
  // Een verkeerd gelezen prijs geeft een verkeerd advies: bij twijfel eerst laten nakijken.
  if (mist.length) vergMeld(`Niet goed te lezen: ${mist.join(" en ")}. Vul dat aan en tik op Vergelijk.`);
  else if (!k.zeker) vergMeld(`Staat er ${eur(k.prijs)} op het kaartje? Verbeter de prijs als dat niet klopt en tik op Vergelijk.`);
  else {
    vergMeld("Gelezen. Klopt het product, de prijs en de inhoud?");
    vergToon();
  }
}
const vergEur = v => eur(v < 0.1 ? Math.round(v * 1000) / 1000 : r2(v));
function vergRij(r, R, N) {
  const a = r.a,
    n = N[a.ch],
    bij = [a.s ? "winkelprijs" : `<span class="stk">${esc(a.d)}</span> t/m ${esc(fdate(a.b))}`, n && km1(n.d), r.anders && `${r.laag}-laags, dus niet hetzelfde`, r.m && r.m.telt && `telt als ${r.m.v} gewone rollen`].filter(Boolean).join(" · ");
  return `<li><div><span class="wchip" style="${wstijl(a.ch)}">${esc(CHM[a.ch].n)}</span> ${esc(actieNaam(a))} ${norm(a.n).endsWith(norm(a.f)) ? "" : esc(a.f)}<br><small>${bij}</small></div><div class="price"><b>${a.s ? eur(a.e.p) : a.e.p || a.e.va != null || a.e.per ? esc(stukTekst(a)) : "prijs onbekend"}</b>${r.per && r.m.u === R.u ? `<small>${vergEur(r.per)} per ${R.eenheid}</small>` : ""}</div></li>`;
}
function vergHtml(hier, R, N) {
  let h = "";
  const top = R.winkels[0],
    U = R.uitslag;
  if (U && U.goedkoper) {
    const zelf = U.r.a.ch === hier.winkel;
    h += `<div class="verguit"><h3>${zelf ? "Hier ligt iets goedkopers" : "Goedkoper bij " + esc(CHM[U.r.a.ch].n)}</h3><p>${esc(U.r.a.n)} kost ${vergEur(U.r.per)} per ${R.eenheid}, dit product ${vergEur(R.per)}. Op deze hoeveelheid scheelt dat <b>${eur(U.scheelt)}</b>.</p></div>`;
  } else if (U) h += `<div class="verguit"><h3>Dit is een goede prijs</h3><p>Je betaalt hier ${vergEur(R.per)} per ${R.eenheid}. Bij de prijzen die de app kent, zit niets dat duidelijk goedkoper is.</p></div>`;
  else if (top && R.per) h += `<div class="verguit"><h3>Niet eerlijk te vergelijken</h3><p>De app kent alleen prijzen van een andere soort. Die staan hieronder.</p></div>`;
  else if (top) h += `<div class="verguit"><h3>Laagste bekende prijs: ${esc(CHM[top.a.ch].n)}</h3><p>${vergEur(top.per)} per ${R.eenheid}. Vul de prijs en inhoud van jouw product in om te zien wat het scheelt.</p></div>`;
  else h += `<div class="verguit"><h3>Geen vergelijkbare prijs gevonden</h3><p>Probeer een algemener woord, zoals toiletpapier of kaas.</p></div>`;
  h += `<div class="vergknop"><button class="start" data-vergzet="lijst">Zet op ${openLijst() ? esc(openLijst().naam) : "mijn lijstje"}</button><button class="cp" data-vergzet="wens">Bewaar op wenslijstje</button></div>`;
  if (R.winkels.length) h += `<ul class="verglijst">${R.winkels.map(r => vergRij(r, R, N)).join("")}</ul>`;
  if (R.los.length) h += `<h3>Wel te koop, maar niet om te rekenen</h3><p class="hint">Hier ontbreekt de prijs of de inhoud.</p><ul class="verglijst">${R.los.map(r => vergRij(r, R, N)).join("")}</ul>`;
  if (R.onbekend.length) h += `<p class="hint">Geen prijs bekend bij ${esc(R.onbekend.map(c => CHM[c].n).join(", "))}. Daar kan het dus ook goedkoper zijn.</p>`;
  const oudste = SCHAPP && vergWoord(hier.t) && R.winkels.filter(r => r.a.s && SCHAPP.op[r.a.ch]).map(r => SCHAPP.op[r.a.ch]).sort()[0];
  h += `<p class="hint">Alleen winkels binnen ${S.km} km van ${esc(plaats())}. Merk en kwaliteit kunnen verschillen${R.eenheid === "rol" ? ", en ook het aantal vellen per rol" : ""}. De prijs in de winkel geldt.${oudste ? " Winkelprijzen van " + esc(fdate(oudste)) + ", via Checkjebon.nl en aldi.nl." : ""}</p>`;
  return h;
}
function vergToon() {
  const t = $("vergNaam").value.trim();
  if (!t) return vergMeld("Vul in welk product je wilt vergelijken.");
  const prijs = +$("vergPrijs").value.replace(/[^\d.,]/g, "").replace(",", ".") || null,
    hier = { t, prijs, inhoud: $("vergInhoud").value.trim(), laag: vergLaag, winkel: $("vergWinkel").value },
    N = near(false);
  vergHier = hier;
  bewaar("vergWinkel", hier.winkel);
  const R = vergelijk(hier, N);
  if (hier.inhoud && !R.m) vergMeld("Schrijf de inhoud als bijvoorbeeld 16 rollen, 500 g of 1,5 l.");
  $("vergUit").innerHTML = vergHtml(hier, R, N);
  $("vergUit").scrollIntoView({ block: "start", behavior: "smooth" }); // op een telefoon staat de uitslag onder de rand
}
$("vergKnop").onclick = vergOpen;
$("vergSluit").onclick = () => $("vergDlg").close();
$("vergDlg").addEventListener("close", () => vergBeurt++);
for (const id of ["vergCamera", "vergAlbum"])
  $(id).onchange = e => {
    const f = e.target.files[0];
    e.target.value = "";
    if (f) return vergFoto(f);
  };
$("vergNaam").addEventListener("input", () => (vergLaag = null));
$("vergVorm").addEventListener("submit", async e => {
  e.preventDefault();
  vergMeld("");
  await vergLaden();
  vergToon();
});
$("vergUit").addEventListener("click", e => {
  const b = e.target.closest("[data-vergzet]");
  if (!b || !vergHier) return;
  $("vergDlg").close();
  if (b.dataset.vergzet === "wens") wensZet(vergHier);
  else addT(vergHier.t);
});
