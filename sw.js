// Service worker: maakt de app installeerbaar en bruikbaar zonder internet.
// Alleen bestanden van deze site zelf; er gaat niets naar andere domeinen.
"use strict";
const CACHE = "mazzelkar-35";
const SCHIL = [
  "./",
  "index.html",
  "css/app.css",
  "css/lijst.css",
  "css/plan.css",
  "css/eten.css",
  "css/vragen.css",
  "css/vergelijk.css",
  "css/kaart.css",
  "css/boodschappen.css",
  "css/menu.css",
  "fonts/sora.woff2",
  "data/plaatsen.js",
  "js/basis.js",
  "js/winkels.js",
  "js/status.js",
  "js/zoeken.js",
  "js/prijs.js",
  "js/plan.js",
  "js/tekeningen.js",
  "js/planscherm.js",
  "js/scherm.js",
  "js/later.js",
  "js/vakantie.js",
  "js/alternatief.js",
  "js/boodschappen.js",
  "js/welkom.js",
  "js/rondleiding.js",
  "js/keuze.js",
  "js/varianten.js",
  "js/actiekeuze.js",
  "js/voeding.js",
  "js/extra.js",
  "js/account.js",
  "js/profiel.js",
  "js/winkelslijst.js",
  "js/effecten.js",
  "js/mandje.js",
  "js/kaartscan.js",
  "js/klantenkaart.js",
  "js/bestellen.js",
  "js/bijwinkel.js",
  "js/gangpad.js",
  "js/plattegrond.js",
  "js/gerechten.js",
  "js/gerechtscherm.js",
  "js/weekplan.js",
  "js/agenda.js",
  "js/ingredienten.js",
  "js/dagkeuze.js",
  "js/inhuis.js",
  "js/recept.js",
  "js/handschrift.js",
  "js/vergelijk.js",
  "js/schapprijs.js",
  "js/wenslijst.js",
  "js/vergelijkscherm.js",
  "js/vragen.js",
  "js/menu.js",
  "js/app.js",
  "icons/icoon-192.png",
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches
      .open(CACHE)
      // Rechtstreeks van de server: anders komt er een oude versie uit het geheugen van de browser mee.
      .then(c => c.addAll(SCHIL.map(u => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches
      .keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Gegevens (acties, prijzen, filialen): eerst het netwerk, zonder bereik de laatste versie.
  if (url.pathname.includes("/data/") && url.pathname.endsWith(".json")) {
    e.respondWith(
      fetch(e.request)
        .then(r => {
          if (r.ok) {
            const kopie = r.clone();
            caches.open(CACHE).then(c => c.put(url.pathname, kopie));
          }
          return r;
        })
        .catch(() => caches.match(url.pathname)),
    );
    return;
  }
  // De app zelf: meteen uit de cache, en op de achtergrond bijwerken voor de volgende keer.
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(oud => {
      const nieuw = fetch(e.request)
        .then(r => {
          if (r.ok) {
            const kopie = r.clone();
            caches.open(CACHE).then(c => c.put(e.request, kopie));
          }
          return r;
        })
        .catch(() => oud);
      return oud || nieuw;
    }),
  );
});
