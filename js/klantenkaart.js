// Klantenkaart per winkel (bij Albert Heijn de Bonuskaart): tonen met een knop, en vanzelf als alles is afgevinkt.
// De kaarten staan alleen op dit toestel, onder aanbiedingenwijzer.kaarten. Ze zitten bewust niet in S,
// zodat ze ook met een account nooit naar de server gaan.
"use strict";
const KAARTNAAM = { "albert heijn": "Bonuskaart", jumbo: "Extra's-pas", lidl: "Lidl Plus" };
const ZONDERKAART = ["aldi"]; // Aldi heeft geen klantenkaart
// Waar je een kaart aanvraagt. De pagina opent pas na een tik; de app kan niet zien wat je daar invult.
const KAARTVRAAG = {
  "albert heijn": { url: "https://www.ah.nl/mijn/inschrijven/invullen", waarom: "Voor de meeste bonusacties heb je hem nodig.", daarna: "Open je Bonuskaart in de app van Albert Heijn en maak een schermafdruk, of kopieer het nummer." },
  jumbo: { url: "https://www.jumbo.com/extras", waarom: "Hiermee spaar je punten.", daarna: "Open je pas in de app van Jumbo en maak een schermafdruk. Een pas van de servicebalie kun je scannen." },
  lidl: { url: "https://www.lidl.nl/c/lidl-plus/s10008463", waarom: "Sommige acties gelden alleen met de app Lidl Plus.", daarna: "Zet de app Lidl Plus op je telefoon en maak daar je account." },
};
// Lidl Plus zit in de eigen app van Lidl. Of een kopie van die code blijft werken is niet zeker, en coupons moet je toch
// daar aanzetten. We onthouden dus alleen dat je hem hebt ({ app: 1 }) en helpen je er op het goede moment aan herinneren.
const inEigenApp = c => c === "lidl";
const kaartNaam = c => KAARTNAAM[c] || "Klantenkaart";
const kaartLees = c => lees("kaarten", {})[c];
function kaartBewaar(c, k) {
  const alle = lees("kaarten", {});
  if (k) alle[c] = k;
  else delete alle[c];
  bewaar("kaarten", alle);
  // bewaar() meldt een volle opslag niet, dus kijk of het gelukt is.
  return JSON.stringify(kaartLees(c)) === JSON.stringify(k || undefined);
}
const kaartKnop = c =>
  ZONDERKAART.includes(c) ? "" : `<button class="cp" data-kaart="${esc(c)}">${esc(kaartNaam(c))}</button>`;

// --- Streepjescodes: een reeks breedtes, om en om streep en wit ---
const eanGeldig = s =>
  /^\d{13}$/.test(s) && [...s].reduce((a, c, i) => a + c * (i % 2 ? 3 : 1), 0) % 10 === 0;
const EAN_L = ["3211", "2221", "2122", "1411", "1132", "1231", "1114", "1312", "1213", "3112"];
const EAN_G = EAN_L.map(p => [...p].reverse().join(""));
const EAN_KANT = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
function ean13(s) {
  const links = [...s.slice(1, 7)].map((c, i) => (EAN_KANT[s[0]][i] === "L" ? EAN_L : EAN_G)[c]);
  return "111" + links.join("") + "11111" + [...s.slice(7)].map(c => EAN_L[c]).join("") + "111";
}
const C128 = (
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 " +
  "123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 " +
  "232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 " +
  "313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 " +
  "111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 " +
  "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 " +
  "114311 411113 411311 113141 114131 311141 411131 211412 211214 211232"
).split(" ");
function code128(s) {
  // Even aantal cijfers: set C (twee cijfers per teken), anders set B.
  const c = /^(\d\d)+$/.test(s);
  const w = c ? [105, ...s.match(/\d\d/g).map(Number)] : [104, ...[...s].map(t => t.charCodeAt(0) - 32)];
  w.push(w.reduce((a, v, i) => a + v * (i || 1), 0) % 103);
  return w.map(v => C128[v]).join("") + "2331112";
}
const C128_LEES = [...C128, "233111"]; // met de stopcode, voor js/kaartscan.js
const kaartNrGoed = nr => /^[!-~]{4,30}$/.test(nr);
// `soort` is bekend als de kaart gescand is; bij een getypt nummer kiezen we zelf.
function streepjes(nr, soort) {
  const rand = 10; // witte rand die een scanner nodig heeft
  let x = rand,
    pad = "";
  [...((soort ? soort === "ean" : eanGeldig(nr)) ? ean13(nr) : code128(nr))].forEach((b, i) => {
    if (i % 2 === 0) pad += `M${x} 0h${b}v50h-${b}z`;
    x += +b;
  });
  return `<svg viewBox="0 0 ${x + rand} 50" preserveAspectRatio="none" shape-rendering="crispEdges" role="img" aria-label="Streepjescode ${esc(nr)}"><path fill="#000" d="${pad}"/></svg>`;
}

// --- Het venster ---
const kaartTonen = (k, naam, winkel, melding) =>
  `<h2>${naam}</h2><p class="hint">${winkel}: laat deze code scannen bij de kassa of met de handscanner.</p>${melding ? `<p class="kaartmeld" role="status">${esc(melding)}</p>` : ""}
        <div class="kaartvlak">${k.foto ? `<img src="${esc(k.foto)}" alt="${naam}">` : `${streepjes(k.nr, k.soort)}<b>${esc(k.nr)}</b>`}</div>
        <p class="knoppen"><button class="start" data-kaartdoe="sluit">Klaar</button><button class="cp" data-kaartdoe="wijzig">Wijzigen</button><button class="cp gevaar" data-kaartdoe="weg">Verwijderen</button></p>`;
const kaartInApp = () =>
  `<h2>Lidl Plus</h2><p>Open de app Lidl Plus en laat daar je kaart scannen bij de kassa.</p>
        <ul><li>Zet je coupons in die app aan voordat je afrekent. Anders tellen ze niet mee.</li><li>Werkt de app even niet? Noem bij de kassa het mobiele nummer waarmee je je hebt aangemeld.</li></ul>
        <p class="hint">Deze kaart kan niet in Mazzelkar staan, want hij hoort bij de app van Lidl.</p>
        <p class="knoppen"><button class="start" data-kaartdoe="sluit">Klaar</button><button class="cp" data-kaartdoe="geen">Ik heb geen Lidl Plus</button></p>`;
// Nog geen kaart: uitleg en de weg naar de winkel zelf.
function kaartAanvraag(c, naam, winkel) {
  const v = KAARTVRAAG[c],
    app = inEigenApp(c);
  return `<h2>Nog geen ${naam}?</h2><p>${v.waarom} Aanmelden is gratis en gaat via ${winkel} zelf.</p>
        <ol><li>Tik op Aanvragen. De website van ${winkel} opent.</li><li>${v.daarna}</li><li>Kom hier terug en ${app ? "tik op Ik heb hem al" : "zet je kaart erin"}.</li></ol>
        <p class="kaartkies"><a class="start" href="${v.url}" target="_blank" rel="noopener noreferrer" data-kaartdoe="aanvraag">Aanvragen bij ${winkel}</a><button class="cp" data-kaartdoe="${app ? "app" : "wijzig"}">Ik heb hem al</button></p>
        <p class="hint">Mazzelkar ziet niet wat je op die website invult.</p>
        <p class="knoppen"><button class="lbtn" data-kaartdoe="geen">Nu niet</button></p>`;
}
let kaartWinkel = null,
  kaartTwijfel = "";
const KAART_OK = "Kaart overgenomen. Klopt het nummer met dat op je kaart?";
function kaartOpen(c, wijzig, melding) {
  cameraUit();
  const k = kaartLees(c),
    naam = esc(kaartNaam(c)),
    winkel = esc(CHM[c] ? CHM[c].n : c),
    D = $("kaartDlg");
  kaartWinkel = c;
  kaartTwijfel = "";
  $("kaartInhoud").innerHTML =
    k && k.app
      ? kaartInApp()
      : k && !k.geen && !wijzig
      ? kaartTonen(k, naam, winkel, melding)
      : KAARTVRAAG[c] && (inEigenApp(c) || (k && !wijzig))
      ? kaartAanvraag(c, naam, winkel)
      : `<h2>${naam} toevoegen</h2><p class="hint">${winkel}: neem je kaart één keer over. Daarna staat hij klaar bij het afrekenen. Hij blijft alleen op dit toestel.</p>
        <p class="hint fotolet">Let op: je bent zelf verantwoordelijk voor wat er op je foto staat. Zorg dat er geen onnodige of persoonlijke informatie in beeld is, want de app leest alles wat zichtbaar is.</p>
        <p class="kaartkies"><button class="start" data-kaartdoe="scan">Kaart scannen</button><label class="cp">Schermafdruk of foto kiezen<input id="kaartFoto" type="file" accept="image/*"></label></p>
        <p class="err" id="kaartFout" role="alert"></p>
        <p class="hint">Heb je je kaart in een app? Maak daar een schermafdruk van de kaart en kies die hier.</p>
        <label>Of typ het kaartnummer<input id="kaartNr" inputmode="numeric" autocomplete="off" value="${esc((k && k.nr) || "")}"></label>
        <p class="knoppen"><button class="cp" data-kaartdoe="bewaar">Bewaren</button>${k && !k.geen ? "" : '<button class="cp" data-kaartdoe="geen">Ik heb geen kaart</button>'}</p>`;
  if (!D.open) D.showModal();
}
function kaartOpslaan(k, melding) {
  if (kaartBewaar(kaartWinkel, k)) return kaartOpen(kaartWinkel, false, melding);
  if (!$("kaartFout")) kaartOpen(kaartWinkel, true);
  $("kaartFout").textContent = "Bewaren lukt niet: de opslag van je browser is vol of staat uit.";
}
function kaartNummer() {
  const nr = $("kaartNr").value.replace(/\s/g, "");
  if (!kaartNrGoed(nr)) $("kaartFout").textContent = "Vul het nummer van je kaart in.";
  else if (/^\d{13}$/.test(nr) && !eanGeldig(nr) && kaartTwijfel !== nr) {
    kaartTwijfel = nr;
    $("kaartFout").textContent = "Dit nummer lijkt een tikfout te hebben. Klopt het toch, tik dan nog eens op Bewaren.";
  } else kaartOpslaan({ nr });
}
// Een foto of schermafdruk: lees de code uit. Lukt dat niet (zoals bij een QR-code), bewaar dan de afbeelding zelf.
async function kaartFoto(bestand) {
  const c = kaartWinkel,
    nog = () => $("kaartDlg").open && kaartWinkel === c;
  $("kaartFout").textContent = "Kaart uitlezen…";
  try {
    const b = await createImageBitmap(bestand);
    // Laat het scherm eerst de melding tekenen.
    await new Promise(r => setTimeout(r, 30));
    const k = nog() && leesAfbeelding(b);
    if (!nog()) return;
    if (k) kaartOpslaan(k, KAART_OK);
    else
      kaartOpslaan(
        { foto: naarCanvas(b, b.width, b.height, 1600).toDataURL("image/jpeg", 0.8) },
        "Er is geen streepjescode gelezen, daarom zie je je afbeelding zelf. Bij een QR-code is dat goed. Staat er een streepjescode op, probeer dan een scherpere foto.",
      );
  } catch (e) {
    if (nog() && $("kaartFout")) $("kaartFout").textContent = "Deze afbeelding kan niet worden gelezen.";
  }
}
function kaartScan() {
  const c = kaartWinkel;
  $("kaartInhoud").innerHTML = `<h2>${esc(kaartNaam(c))} scannen</h2><p class="hint">Houd de streepjescode recht en helemaal in beeld, op ongeveer 15 cm. De app neemt hem vanzelf over.</p>
    <video id="kaartVideo" class="kaartvideo" playsinline muted></video>
    <p class="knoppen"><button class="cp" data-kaartdoe="wijzig">Terug</button></p>`;
  const start = navigator.mediaDevices ? cameraAan($("kaartVideo"), k => kaartOpslaan(k, KAART_OK)) : Promise.reject();
  start.catch(() => {
    if (!$("kaartDlg").open || kaartWinkel !== c || !$("kaartVideo")) return;
    kaartOpen(c, true);
    $("kaartFout").textContent = "De camera kan niet worden gebruikt. Geef toestemming, of kies een foto van je kaart.";
  });
}
$("kaartDlg").addEventListener("click", e => {
  const b = e.target.closest("[data-kaartdoe]"),
    doe = b && b.dataset.kaartdoe;
  if (doe === "bewaar") kaartNummer();
  else if (doe === "scan") kaartScan();
  else if (doe === "wijzig") kaartOpen(kaartWinkel, true);
  else if (doe === "app") kaartOpslaan({ app: 1 });
  else if (doe === "aanvraag") {
    // De link opent zelf een nieuw tabblad. Als je terugkomt, staat het invullen klaar.
    const c = kaartWinkel;
    if (!inEigenApp(c)) setTimeout(() => $("kaartDlg").open && kaartWinkel === c && kaartOpen(c, true), 500);
  } else if (doe) {
    const k = kaartLees(kaartWinkel);
    if (doe === "weg") kaartBewaar(kaartWinkel, null);
    if (doe === "geen") {
      kaartBewaar(kaartWinkel, { geen: 1 });
      // Voor het eerst "geen kaart": laat zien hoe je er een krijgt. Daarna is "Nu niet" gewoon dicht.
      if (!k && KAARTVRAAG[kaartWinkel] && !inEigenApp(kaartWinkel)) return kaartOpen(kaartWinkel);
    }
    $("kaartDlg").close();
  }
});
$("kaartDlg").addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.id === "kaartNr") kaartNummer();
});
$("kaartDlg").addEventListener("change", e => {
  if (e.target.id === "kaartFoto" && e.target.files[0]) kaartFoto(e.target.files[0]);
});
$("kaartDlg").addEventListener("close", () => {
  cameraUit();
  kaartenTonen();
});
$("kaartSluit").onclick = () => $("kaartDlg").close();
$("wmKaart").onclick = () => kaartOpen(WM);
document.addEventListener("click", e => {
  const b = e.target.closest("[data-kaart]");
  if (!b) return;
  if (b.dataset.geen) kaartBewaar(b.dataset.kaart, { geen: 1 });
  if (b.dataset.app) kaartBewaar(b.dataset.kaart, { app: 1 });
  kaartOpen(b.dataset.kaart);
});

// --- Mijn klantenkaarten: in het profiel bij Winkels en in de vragenlijst ---
// Van je vaste winkels de kaarten die we kennen, en alles wat je al hebt toegevoegd.
function kaartWinkels() {
  const alle = lees("kaarten", {});
  return [...new Set([...Object.keys(KAARTVRAAG).filter(c => S.vast.includes(c)), ...Object.keys(alle).filter(c => !alle[c].geen)])];
}
function kaartRijen() {
  return kaartWinkels()
    .map(c => {
      const k = kaartLees(c),
        heeft = k && !k.geen;
      return `<div class="kaartrij"><span><b>${esc(kaartNaam(c))}</b><small>${esc(CHM[c] ? CHM[c].n : c)} · ${heeft ? (k.app ? "In de app van Lidl" : "Staat klaar") : k ? "Geen kaart" : "Nog niet ingevuld"}</small></span>${heeft ? `<button type="button" class="cp" data-kaart="${esc(c)}">Tonen</button>` : k ? `<button type="button" class="cp" data-kaart="${esc(c)}">Aanvragen</button>` : `<button type="button" class="cp" data-kaart="${esc(c)}"${inEigenApp(c) ? ' data-app="1"' : ""}>Ik heb hem</button><button type="button" class="cp" data-kaart="${esc(c)}" data-geen="1">Geen kaart</button>`}</div>`;
    })
    .join("");
}
function kaartenTonen() {
  $("mijnKaarten").innerHTML = kaartRijen() || '<p class="hint">Je vaste winkels hebben geen klantenkaart die we kennen.</p>';
  if ($("vragenDlg").open) vrTeken();
}

// --- Vanzelf: het laatste product van een winkel is afgevinkt, dus nu ga je betalen ---
const allesAf = vakjes => vakjes.length > 0 && vakjes.every(v => v.checked);
document.addEventListener("change", e => {
  if (!e.target.matches(".store [data-k]") || !e.target.checked) return;
  const st = e.target.closest(".store"),
    c = st.dataset.c;
  if (!c || ZONDERKAART.includes(c)) return; // zonder winkel: het vakantielijstje
  // Even wachten, zodat je het vinkje ziet en een vergissing kunt terugdraaien.
  setTimeout(() => {
    if (!st.isConnected || !allesAf([...st.querySelectorAll("[data-k]")]) || document.querySelector("dialog[open]")) return;
    const k = kaartLees(c);
    if (k && k.geen) return;
    if (!k) {
      // Nog geen kaart: vraag er één keer per winkel om.
      const gevraagd = lees("kaartGevraagd", {});
      if (gevraagd[c]) return;
      bewaar("kaartGevraagd", { ...gevraagd, [c]: 1 });
    }
    kaartOpen(c);
  }, 700);
});
