// Groothandels (Makro, Sligro, Hanos): daar kom je alleen binnen met een eigen pas. De app vraagt er één keer naar,
// na het welkomstscherm; daarna staat de keuze in de instellingen. Zonder pas doet een groothandel nergens mee.
// S.pas is een lijst met winkels, of ontbreekt zolang de vraag niet beantwoord is. Hij blijft op dit toestel
// en gaat bewust niet mee in INST_VELDEN (js/account.js).
"use strict";
const pasHtml = () =>
  KNOWN.filter(k => k[1] === "groot")
    .map(([n]) => {
      const c = norm(n);
      return `<label><input type="checkbox" value="${esc(c)}"${(S.pas || []).includes(c) ? " checked" : ""}> ${esc(n)}</label>`;
    })
    .join("");
const pasGekozen = el => [...el.querySelectorAll("input:checked")].map(i => i.value);

function pasZet(l) {
  S.pas = l.filter(c => METPAS.includes(c));
  winkelsKiezen(); // haalt ook vaste winkels en het winkelfilter weg waar je niet meer in mag
  save();
  all();
  if (S.tab === "winkels") renderWinkels();
}
$("pas").addEventListener("change", e => {
  const c = e.target.value;
  pasZet(pasGekozen($("pas")));
  // De vinkjes zijn opnieuw getekend: zet de focus terug voor wie met het toetsenbord werkt.
  const v = $("pas").querySelector(`[value="${c}"]`);
  if (v) v.focus();
});

// De vraag bij het eerste gebruik. Wie de app al had, krijgt hem ook één keer.
function pasVragen(klaar) {
  if (S.pas) return klaar();
  const D = $("pasDlg");
  $("pasKeuze").innerHTML = pasHtml();
  $("pasKeuze").onchange = () =>
    ($("pasKlaar").textContent = pasGekozen($("pasKeuze")).length ? "Opslaan" : "Ik heb geen pas");
  $("pasKlaar").onclick = () => {
    pasZet(pasGekozen($("pasKeuze")));
    D.close();
    klaar();
  };
  D.oncancel = e => e.preventDefault(); // eerst antwoorden
  D.showModal();
}
