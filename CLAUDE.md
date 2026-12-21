# Aanbiedingenwijzer

Statische webapp (GitHub Pages) die folderacties van Nederlandse winkels bundelt. Geen bouwstap, geen framework, geen server: gewone bestanden die de browser direct laadt.

## Waar staat wat

| Bestand | Inhoud | Lezen? |
|---|---|---|
| `index.html` | Alleen de HTML (kop, tabbladen, lijst, aanbiedingen, voettekst met privacytekst) | Ja, klein |
| `css/app.css` | Alle opmaak, in dezelfde volgorde als de onderdelen in `index.html` | Alleen bij opmaakwijzigingen |
| `js/app.js` | Alle rekenlogica en het tekenen van het scherm | Alleen het deel dat je nodig hebt (zoek eerst met grep) |
| `data/plaatsen.js` | 1.401 woonplaatsen: `naam,breedte,lengte,grootte` per regel | Nee. Zoek met grep als je één plaats nodig hebt |
| `data/offers.json` | De acties (circa 200 KB), elke ochtend door de Action bijgewerkt | Nee. Formaat staat in `README.md`; filter met `python3 -c` of `grep` |
| `fonts/` | Lettertype Archivo, lokaal (AVG) | Nee |
| `scripts/update_offers.py` | Haalt de acties op en schrijft `data/offers.json` | Alleen bij werk aan het ophalen |
| `scripts/aanbiedingen/<winkel>.py` | Eén ophaler per winkel | Alleen de winkel waar het om gaat |
| `scripts/controle.py` | Controle op grootte, externe domeinen, tracking en het formaat van de acties | Draai hem, lees hem niet |

In `js/app.js`: helpers bovenaan, dan categorieën (`CAT`, `KW`), winkels (`KNOWN`), filialen en parkeren (`build`, `park`), de status `S` met `localStorage`, en onderaan de event-handlers en het laden van `data/offers.json`.

## Werkwijze

- Eén wijziging per gesprek. Lees alleen de bestanden die de wijziging raakt.
- Werk op een branch en open een pull request naar `main`. Vul de checklist in het sjabloon in.
- Draai voor de pull request `python3 scripts/controle.py`; dezelfde controle draait in GitHub.
- Lokaal testen: `python3 -m http.server 8000` en open http://localhost:8000.
- Verandert de structuur, werk dan deze tabel en `README.md` bij.

## Regels: licht

- Geen bibliotheken, frameworks, npm of bouwstap.
- Code- en opmaakbestanden blijven onder de 40 KB. Wordt `js/app.js` te groot, splits het dan in losse scripts per onderdeel.
- Data hoort in `data/`, niet in de code.

## Regels: AVG

- Gegevens van gebruikers verlaten het toestel niet: geen server, database, accounts of formulieren die iets versturen.
- Niets laden van andere domeinen: geen CDN, Google Fonts, kaarten, embeds of externe afbeeldingen.
- Geen analytics, tracking, advertenties of cookies.
- Opslag alleen in `localStorage` onder `aanbiedingenwijzer.*`. Voeg je een sleutel toe, zet hem dan ook in de knop "Wis mijn gegevens" (`wipe` in `js/app.js`).
- Geen persoonsgegevens in code, data, commits of pull requests.
- Een functie die toch gegevens deelt, wordt eerst met de eigenaar besproken, voordat er gebouwd wordt.
