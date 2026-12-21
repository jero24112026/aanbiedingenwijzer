# Aanbiedingenwijzer

Een webapp die folderacties van Nederlandse winkels bundelt (boodschappen, dranken, drogist, baby, dierenverzorging, huishouden). Je maakt een boodschappenlijstje, kiest je woonplaats, reisafstand en vaste winkel, en de app laat per winkel zien wat je daar in de aanbieding haalt, met reistijd, verwachte parkeerkosten en advies om op de volgende folder te wachten.

## Bestanden

| Bestand | Wat het is |
|---|---|
| `index.html` | De hele app: opmaak, plaatsenlijst (1.401 woonplaatsen) en de rekenlogica |
| `offers.json` | De acties. Wordt een paar keer per week bijgewerkt |

## Formaat van `offers.json`

```json
{"updated":"2026-12-13T22:05","bron":"websites van de winkels zelf","offers":[
 {"w":"Albert Heijn","n":"AH Rundergehakt","f":"500 g","d":"Actieprijs","p":4.49,"o":5.31,"a":"2026-12-14","b":"2026-12-20","c":"boodschappen"}
]}
```

`w` winkel · `n` product · `f` formaat · `d` actietekst · `p` actieprijs per stuk (optioneel) · `o` normale prijs (optioneel) · `a`/`b` geldig van/tot · `c` categorie (`boodschappen`, `dranken`, `drogist`, `baby`, `dier`, `huishouden`).

Zonder `p` en `o` staat er een actie op een hele reeks producten ("Alle Axe", "Pepsi, 7UP of Rivella") en noemt de folder geen prijs. Laat de velden dan weg en verzin geen prijs: de app toont "Prijs verschilt per product" en schat het voordeel per stuk uit de actietekst (`1+1 gratis`, `25% korting`, `€1 korting`) en de normale prijzen die wel bekend zijn in dezelfde categorie.

## Lokaal testen

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

`offers.json` wordt met `fetch` geladen, dus open de app via een server en niet als los bestand.

## Online

De app staat via GitHub Pages online op https://jero24112026.github.io/aanbiedingenwijzer/ . Elke wijziging op `main` staat binnen een paar minuten live.

## Samenwerken

- Kleine wijziging: open het bestand op GitHub, klik op het potlood, pas aan en kies "Commit changes".
- Grotere wijziging: maak een eigen branch, en open een pull request naar `main` zodat de ander kan meekijken.
- Met Claude: koppel GitHub aan Claude (claude.ai → Instellingen → Connectors → GitHub) en vraag Claude om de repository `jero24112026/aanbiedingenwijzer` aan te passen.
- Bespreek ideeën en bugs onder Issues, zodat jullie zien wie waar mee bezig is.

## Let op

- Acties komen alleen van de eigen websites van de winkels. Vergelijkingssites zoals supermarktscanner.nl verbieden het overnemen van hun data.
- Filiaallocaties en parkeertarieven zijn schattingen per woonplaats, geen echte adressen.
- Bedoeld voor eigen gebruik.
