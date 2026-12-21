# Aanbiedingenwijzer

Een webapp die folderacties van Nederlandse winkels bundelt (boodschappen, dranken, drogist, baby, dierenverzorging, huishouden). Je maakt een boodschappenlijstje, kiest je woonplaats, reisafstand en vaste winkel, en de app laat per winkel zien wat je daar in de aanbieding haalt, met reistijd, verwachte parkeerkosten en advies om op de volgende folder te wachten.

## Bestanden

| Bestand | Wat het is |
|---|---|
| `index.html` | De HTML van de app |
| `css/app.css` | De opmaak |
| `js/app.js` | De rekenlogica en het scherm |
| `data/plaatsen.js` | De plaatsenlijst (1.401 woonplaatsen) |
| `data/offers.json` | De acties. Wordt elke ochtend automatisch bijgewerkt |
| `fonts/` | Het lettertype Archivo, lokaal zodat er niets naar Google gaat |
| `scripts/update_offers.py` | Haalt de acties op en werkt `data/offers.json` bij |
| `scripts/aanbiedingen/` | Per winkel een ophaler die de acties van de eigen website of app leest |
| `scripts/controle.py` | Controle op grootte, externe domeinen, tracking en het formaat van de acties |
| `.github/workflows/update-offers.yml` | GitHub Action die het ophalen elke ochtend draait |
| `.github/workflows/controle.yml` | GitHub Action die de controle bij elke pull request draait |
| `CLAUDE.md` | Kaart van de app en de regels voor Claude |

## Formaat van `data/offers.json`

```json
{"updated":"2026-12-13T22:05","bron":"websites van de winkels zelf","offers":[
 {"w":"Albert Heijn","n":"AH Rundergehakt","f":"500 g","d":"Actieprijs","p":4.49,"o":5.31,"a":"2026-12-14","b":"2026-12-20","c":"boodschappen"}
]}
```

`w` winkel · `n` product · `f` formaat · `d` actietekst · `p` actieprijs per stuk (optioneel) · `o` normale prijs (optioneel) · `a`/`b` geldig van/tot · `c` categorie (`boodschappen`, `dranken`, `drogist`, `baby`, `dier`, `huishouden`).

Zonder `p` en `o` staat er een actie op een hele reeks producten ("Alle Axe", "Pepsi, 7UP of Rivella") en noemt de folder geen prijs. Laat de velden dan weg en verzin geen prijs: de app toont "Prijs verschilt per product" en schat het voordeel per stuk uit de actietekst (`1+1 gratis`, `25% korting`, `€1 korting`) en de normale prijzen die wel bekend zijn in dezelfde categorie.

## Acties bijwerken

Elke ochtend rond 06:15 draait de GitHub Action **Acties bijwerken**. Die haalt per winkel de acties van de eigen website of app, vervangt daarmee de oude acties van die winkel en haalt verlopen acties weg. Je kunt hem ook zelf starten: tabblad Actions → Acties bijwerken → Run workflow. In de samenvatting van elke run staat per winkel hoeveel acties er zijn opgehaald.

| Winkel | Bron |
|---|---|
| Jumbo | jumbo.com/aanbiedingen/nu |
| Dirk | dirk.nl (de acties van de komende acht dagen) |
| Dekamarkt | dekamarkt.nl/aanbiedingen |
| Plus | plus.nl/aanbiedingen (deze en volgende week) |
| Hoogvliet | hoogvliet.nl/aanbiedingen |
| Poiesz | webwinkel.poiesz-supermarkten.nl/aanbiedingen |
| Albert Heijn en Etos | De bonuspagina uit de API van de Appie-app (api.ah.nl), met een anoniem token zonder account. ah.nl zelf weigert de servers van GitHub, de app-API niet. Etos staat in dezelfde API |
| Aldi | aldi.nl/aanbiedingen.html (en volgende week, zodra die er staat). Non-food (lampen, kleding, pannen) gaat eruit |
| Lidl | lidl.nl/c/aanbiedingen: de tegels in de HTML (de eerste 30 acties). Acties die alleen met Lidl Plus gelden staan erbij als "Met Lidl Plus" |
| Action | action.com/nl-nl/weekactie (alle pagina's). Alleen boodschappen, drogist, huishouden en dier; de rest van de weekactie is non-food |
| Kruidvat en Trekpleister | De folders op folder.kruidvat.nl en folder.trekpleister.nl (Publitas): de acties die naar een actiepagina linken, zonder prijs. kruidvat.nl en trekpleister.nl zelf weigeren GitHub |
| Vomar | Nog niet automatisch: de acties staan alleen als losse tekst in de bladerfolder |

Mislukt een winkel, of komen er verdacht weinig acties terug, dan blijven de bestaande acties van die winkel staan tot ze verlopen. Verandert een winkel zijn website, dan moet alleen het bestand van die winkel in `scripts/aanbiedingen/` worden aangepast.

Lokaal draaien kan met Python 3.10 of nieuwer (voor Plus ook `pip install brotli`):

```bash
python3 scripts/update_offers.py             # alles
python3 scripts/update_offers.py --only Plus # één winkel
python3 scripts/update_offers.py --dry-run   # alleen kijken, niets wegschrijven
```

## Lokaal testen

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

`data/offers.json` wordt met `fetch` geladen, dus open de app via een server en niet als los bestand.

## Online

De app staat via GitHub Pages online op https://jero24112026.github.io/aanbiedingenwijzer/ . Elke wijziging op `main` staat binnen een paar minuten live.

## Samenwerken

- Kleine wijziging: open het bestand op GitHub, klik op het potlood, pas aan en kies "Commit changes".
- Grotere wijziging: maak een eigen branch, en open een pull request naar `main` zodat de ander kan meekijken.
- Met Claude: koppel GitHub aan Claude (claude.ai → Instellingen → Connectors → GitHub) en vraag Claude om de repository `jero24112026/aanbiedingenwijzer` aan te passen.
- Bespreek ideeën en bugs onder Issues, zodat jullie zien wie waar mee bezig is.

## Licht en AVG-proof

Bij elke pull request draait de controle `scripts/controle.py` (ook lokaal te draaien). Die keurt af als een code- of opmaakbestand groter wordt dan 40 KB, als de app iets van een andere website noemt of laadt, als er tracking of cookies in staan, of als `data/offers.json` niet het juiste formaat heeft. Het sjabloon van de pull request heeft een korte checklist voor de rest. De regels staan in `CLAUDE.md`.

De app bewaart het lijstje en de instellingen alleen in de browser (`localStorage`) en stuurt niets weg. Onderaan de app staan de privacytekst en de knop "Wis mijn gegevens".

## Let op

- Acties komen alleen van de eigen websites en apps van de winkels. Vergelijkingssites zoals supermarktscanner.nl verbieden het overnemen van hun data.
- Filiaallocaties en parkeertarieven zijn schattingen per woonplaats, geen echte adressen.
- Bedoeld voor eigen gebruik.
