// Welkomstscherm bij het eerste bezoek, voorbereid op inloggen met Apple en Google.
// De knoppen voor Apple en Google verschijnen pas als het inloggen aan staat (zie js/account.js).
"use strict";
function welkomTonen(klaar) {
  const W = $("welkom");
  $("welkomLogin").hidden = !accountAan();
  $("welkomStart").textContent = accountAan() ? "Doorgaan zonder account" : "Beginnen";
  W.hidden = false;
  document.body.classList.add("vast");
  const sluit = () => {
    W.hidden = true;
    document.body.classList.remove("vast");
    bewaar("welkom", 1);
    if (klaar) klaar();
  };
  $("welkomStart").onclick = sluit;
  for (const b of W.querySelectorAll("[data-login]"))
    b.onclick = () => {
      bewaar("welkom", 1);
      inloggen(b.dataset.login);
    };
  $("welkomStart").focus();
}
