// Bij de winkel: opent het lijstje van de winkel waar je bent. Zitten er meer winkels naast elkaar, dan kies je
// welke eerst; sluit je die lijst af met Klaar, dan komt de vraag terug voor de winkels die nog over zijn.
// De locatie wordt alleen op het toestel vergeleken met data/filialen.json en nergens bewaard of verstuurd.
"use strict";
// Op het toestel: staat automatisch aan, welke lijst is open en welke zijn net afgesloten (winkel → tijdstip).
const BIJ = Object.assign({ aan: false, bezig: null, klaar: {} }, lees("bijwinkel", {}));
const bijBewaar = () => bewaar("bijwinkel", BIJ);
const onlangs = t => Date.now() - t < 3 * 3600e3; // zo lang duurt één rondje winkelen hooguit
let HIER = null, // winkels op deze plek, alleen in het geheugen: { c: [ids], f: filiaal per id, t }
  bijLaatst = 0;

// Het dichtstbijzijnde echte filiaal per keten binnen loopafstand: { winkel: { d, b } }. Geschatte filialen tellen niet mee.
function filialenHier(la, lo, acc) {
  const straal = 150 + Math.min(acc || 0, 100), // meter
    m = {};
  for (const b of BR) {
    if (!b.echt) continue;
    const d = (dist(la, lo, b.la, b.lo) / 1.25) * 1000; // dist() rekent 25% omweg mee
    if (d <= straal && !(m[b.c] && m[b.c].d <= d)) m[b.c] = { d, b };
  }
  return m;
}
// De winkelketens op deze plek, dichtstbijzijnde eerst.
function winkelsHier(la, lo, acc) {
  const m = filialenHier(la, lo, acc);
  return Object.keys(m).sort((a, b) => m[a].d - m[b].d);
}
// Winkels in het plan waar nog iets af te vinken is: { winkel: aantal }.
function lijstenOpen() {
  const uit = {};
  for (const s of document.querySelectorAll("#plan .store")) {
    const n = [...s.querySelectorAll("[data-k]")].filter(v => !v.checked).length;
    if (n) uit[s.dataset.c] = n;
  }
  return uit;
}
const bijNaam = c => (CHM[c] ? CHM[c].n : c);
const bijBezet = () =>
  !!WM || !!document.querySelector("dialog[open]") || !$("welkom").hidden || !$("tour").hidden;

function bijOpen(c) {
  BIJ.bezig = { c, t: Date.now() };
  bijBewaar();
  tab("winkels");
  winkelmodus(c);
}
// Opent de lijst, of vraagt welke eerst. `terug`: er is net een lijst afgesloten, dus altijd vragen.
function bijKies(terug) {
  const open = lijstenOpen(),
    k = HIER.c.filter(c => open[c] && !onlangs(BIJ.klaar[c] || 0)),
    bezig = BIJ.bezig && onlangs(BIJ.bezig.t) ? BIJ.bezig.c : null;
  if (!k.length) return false;
  if (!terug && k.includes(bezig)) bijOpen(bezig);
  else if (!terug && k.length === 1) bijOpen(k[0]);
  else {
    $("bijTitel").textContent =
      k.length === 1 ? `Ook nog naar ${bijNaam(k[0])}?` : terug ? "Naar welke winkel nu?" : "Welke winkel eerst?";
    $("bijKeuze").innerHTML = k
      .map(
        c =>
          `<button class="cp" data-bij="${esc(c)}"><b>${esc(bijNaam(c))}</b><small>${open[c]} ${open[c] === 1 ? "product" : "producten"}</small></button>`,
      )
      .join("");
    $("bijDlg").showModal();
  }
  return true;
}
// knop: zelf gevraagd, dus altijd antwoord geven. net: de winkel waarvan de lijst net is afgesloten.
function bijZoek({ knop, net } = {}) {
  if (!navigator.geolocation) {
    if (knop) toast("Je browser kan je locatie niet bepalen");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    p => {
      if (bijBezet()) return;
      const { latitude, longitude, accuracy } = p.coords;
      if (accuracy > 500) {
        if (knop) toast("Je locatie is te onnauwkeurig. Zet precieze locatie aan of probeer het buiten.");
        return;
      }
      HIER = { c: winkelsHier(latitude, longitude, accuracy), f: filialenHier(latitude, longitude, accuracy), t: Date.now() };
      if (knop) {
        BIJ.klaar = {};
        BIJ.bezig = null;
      }
      if (net && HIER.c.includes(net)) BIJ.klaar[net] = Date.now();
      bijBewaar();
      if (!bijKies(!!net) && knop)
        toast(
          HIER.c.length
            ? `Voor ${HIER.c.map(bijNaam).join(" en ")} staat er niets open op je lijstje`
            : "Geen bekende winkel gevonden op deze plek",
        );
    },
    e => {
      if (e.code === 1) {
        // Geen toestemming: zet automatisch openen uit, zodat we het niet blijven vragen.
        BIJ.aan = $("bijAan").checked = false;
        bijBewaar();
        toast("De app mag je locatie niet gebruiken. Je zet dat aan in de instellingen van je browser.");
      } else if (knop) toast("Je locatie is nu niet te bepalen");
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
  );
}
// Vanzelf: bij het openen van de app en als je ernaar terugkeert, hooguit één keer per minuut.
function bijAuto() {
  if (!BIJ.aan || !OFF.length || bijBezet() || Date.now() - bijLaatst < 60000) return;
  bijLaatst = Date.now();
  bijZoek();
}
// Na Klaar in de winkelmodus (zie js/extra.js).
function bijNaWinkel(c) {
  BIJ.bezig = null;
  if (HIER && onlangs(HIER.t) && HIER.c.includes(c)) {
    BIJ.klaar[c] = Date.now();
    bijBewaar();
    bijKies(true);
  } else {
    bijBewaar();
    if (BIJ.aan) bijZoek({ net: c });
  }
}
// Nu niet: vraag voorlopig niet meer naar deze winkels.
function bijNiet() {
  for (const b of $("bijKeuze").querySelectorAll("[data-bij]")) BIJ.klaar[b.dataset.bij] = Date.now();
  bijBewaar();
}

$("bijAan").checked = BIJ.aan;
$("bijAan").onchange = () => {
  BIJ.aan = $("bijAan").checked;
  bijBewaar();
  if (BIJ.aan) bijZoek({ knop: true });
};
$("bijKnop").onclick = () => bijZoek({ knop: true });
$("bijNiet").onclick = () => {
  bijNiet();
  $("bijDlg").close();
};
$("bijDlg").addEventListener("cancel", bijNiet);
$("bijKeuze").onclick = e => {
  const b = e.target.closest("[data-bij]");
  if (!b) return;
  $("bijDlg").close();
  bijOpen(b.dataset.bij);
};
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") bijAuto();
});
