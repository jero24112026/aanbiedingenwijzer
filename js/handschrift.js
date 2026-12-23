// Een foto van een handgeschreven briefje laten lezen door AI bij Cloudflare (cloudflare/handschrift/).
// Dit is de enige foto die het toestel verlaat, en pas nadat de gebruiker op Versturen tikt.
"use strict";
// Adres van het programma bij Cloudflare. Leeg = uit: niemand ziet de knop. Zet het adres ook achter connect-src in index.html.
const HANDSCHRIFT = "";
let handBestand = null; // wacht op akkoord

// Opnieuw getekend als jpg van hooguit 1600 pixels: kleiner, en zonder verborgen gegevens zoals de plaats van de foto.
async function handBeeld(bestand) {
  const b = await createImageBitmap(bestand).catch(() => {
    throw new Error("beeld");
  });
  const v = naarCanvas(b, b.width, b.height, 1600);
  b.close();
  return v.toDataURL("image/jpeg", 0.8);
}
const HAND_FOUT = {
  beeld: "Deze foto kan niet worden geopend. Kies een jpg- of png-foto.",
  429: "Het maximum aantal briefjes is even bereikt. Probeer het later opnieuw, of typ je lijstje over.",
  413: "Deze foto is te groot. Maak hem opnieuw, dichter op het briefje.",
};
async function handLees(bestand) {
  $("handFoto").disabled = true;
  receptMeld("Briefje lezen…");
  try {
    const r = await fetch(HANDSCHRIFT, { method: "POST", body: await handBeeld(bestand), credentials: "omit", referrerPolicy: "no-referrer" });
    if (!r.ok) throw new Error(r.status);
    const tekst = (await r.text()).trim();
    if (!tekst) return receptMeld("Er is geen lijstje gevonden op deze foto. Maak hem recht van boven, met genoeg licht.");
    $("bulkIn").value = tekst;
    receptVak(true);
    await receptLezen();
  } catch (e) {
    receptMeld(HAND_FOUT[e.message] || "Het lezen is niet gelukt. Controleer je internet en probeer het opnieuw.");
  } finally {
    $("handFoto").disabled = false;
  }
}
// Eerst de melding, tenzij de gebruiker die heeft uitgezet.
function handKies(bestand) {
  if (!bestand) return;
  if (lees("handMelding", 0)) return handLees(bestand);
  handBestand = bestand;
  $("handNiet").checked = false;
  $("handDlg").showModal();
}
$("handKnop").hidden = $("privHand").hidden = !HANDSCHRIFT;
$("handFoto").onchange = e => {
  const f = e.target.files[0];
  e.target.value = "";
  handKies(f);
};
$("handJa").onclick = () => {
  const f = handBestand;
  handBestand = null;
  if ($("handNiet").checked) bewaar("handMelding", 1);
  $("handDlg").close();
  if (f) return handLees(f);
};
$("handNee").onclick = () => $("handDlg").close();
$("handDlg").addEventListener("close", () => (handBestand = null));
