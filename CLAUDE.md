# Aanbiedingenwijzer

Statische webapp (GitHub Pages) die folderacties van Nederlandse winkels bundelt. Geen bouwstap, geen framework, geen server: gewone bestanden die de browser direct laadt.

## Waar staat wat

| Bestand | Inhoud | Lezen? |
|---|---|---|
| `index.html` | Alleen de HTML (kop, tabbladen, lijst, aanbiedingen, welkomstscherm, rondleiding, accountvenster, voettekst met privacytekst) | Ja, klein |
| `css/plan.css` | Opmaak van de tab Plan, het profiel en de profielknop | Alleen bij werk daaraan |
| `css/eten.css` | Opmaak van de week en de dagkeuze in de tab Eten | Alleen bij werk daaraan |
| `css/lijst.css` | Opmaak van de tab Lijstje | Alleen bij werk daaraan |
| `css/vragen.css` | Opmaak van de vragenlijst | Alleen bij werk daaraan |
| `css/kaart.css` | Opmaak van de klantenkaarten en de kaartknop in de winkelmodus | Alleen bij werk daaraan |
| `css/vergelijk.css` | Opmaak van Prijs vergelijken en de zwevende knop rechtsonder, en van het wenslijstje | Alleen bij werk daaraan |
| `css/boodschappen.css` | Opmaak van de winkelkeuze per lijstje, de kosten per winkel en de afvinklijst in de winkel | Alleen bij werk daaraan |
| `css/menu.css` | Opmaak van de keuzemenu's en de knop Opties | Alleen bij werk daaraan |
| `css/app.css` | Alle opmaak, in dezelfde volgorde als de onderdelen in `index.html`; nieuwe onderdelen onderaan | Alleen bij opmaakwijzigingen |
| `js/*.js` | De app, verdeeld in losse scripts (zie hieronder). Ze delen één globale ruimte en laden in de volgorde van `index.html` | Alleen het bestand dat je nodig hebt (zoek eerst met grep) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installeerbare app en offline gebruik. Nieuw script in `js/`? Zet het ook in `SCHIL` in `sw.js` | Alleen bij werk daaraan |
| `data/plaatsen.js` | 1.401 woonplaatsen: `naam,breedte,lengte,grootte` per regel | Nee. Zoek met grep als je één plaats nodig hebt |
| `data/offers.json` | De acties (circa 200 KB), elke ochtend door de Action bijgewerkt | Nee. Formaat staat in `README.md`; filter met `python3 -c` of `grep` |
| `data/prijzen.json`, `data/filialen.json`, `data/producten.json` | Prijsverloop, filialen en producten van AH en Jumbo, door Actions bijgewerkt | Nee |
| `data/vakantie.json` | Woordenlijst voor de vakantiestand, één product per regel; met de hand bijgehouden. Formaat staat in `README.md` | Nee, zoek met grep |
| `data/gerechten.json` | Gerechten, vervolgvragen en ingrediënten voor de tab Eten, één gerecht per regel; met de hand bijgehouden. Formaat staat in `README.md` | Nee, zoek met grep |
| `data/varianten.json` | Soorten per boodschap voor de pop-up "Welke bedoel je?", één product per regel; met de hand bijgehouden. Formaat staat in `README.md` | Nee, zoek met grep |
| `data/herkend.json` | Wat een product is als de folder het niet zegt ("Tunupa Estate" is wijn), per merk of actie; met de hand bijgehouden. Formaat staat in `README.md` | Nee, zoek met grep |
| `data/lidl-folder.json` | Acties uit de folder van Lidl, elke week door Claude van de pagina's gelezen. Werkwijze staat in `README.md` | Nee, zoek met grep |
| `data/twijfel.json` | Acties waarvan nog onduidelijk is wat het is, met plaatje; elke ochtend opnieuw gemaakt | Alleen als je ze uitzoekt |
| `data/voeding.json` | Nutri-Score en allergenen van Open Food Facts (ODbL), elke ochtend door `scripts/voeding.py` bijgewerkt | Nee |
| `data/ingredienten.json` | Woordenlijst van ingrediënt naar winkelproduct, één product per regel; met de hand bijgehouden. Formaat staat in `README.md` | Nee, zoek met grep |
| `ocr/` | Leesprogramma voor schermafdrukken (Tesseract), zie `ocr/LEESMIJ.md` | Nee |
| `cloudflare/handschrift/` | Programma bij Cloudflare dat een foto van een handgeschreven briefje leest, zie `LEESMIJ.md` daar | Alleen bij werk daaraan |
| `data/acties-fr.json` | Acties van Aldi Frankrijk voor de vakantiestand, elke ochtend bijgewerkt door `scripts/update_vakantie.py` | Nee |
| `fonts/` | Lettertype Sora, lokaal (AVG) | Nee |
| `scripts/update_offers.py` | Haalt de acties op en schrijft `data/offers.json` | Alleen bij werk aan het ophalen |
| `scripts/aanbiedingen/<winkel>.py` | Eén ophaler per winkel | Alleen de winkel waar het om gaat |
| `scripts/aanbiedingen/keuring.py` | Keurt elke prijs bij het ophalen: wat niet bij de actietekst past, gaat eruit | Alleen bij werk daaraan |
| `scripts/aanbiedingen/dekafolder.py` | Leest de folder van DekaMarkt voor volgende week uit de pdf, aangeroepen door `detailresult.py` | Alleen bij werk daaraan |
| `scripts/aanbiedingen/lidlfolder.py` | Folder van Lidl: pagina's ophalen, gelezen acties keuren en samenvoegen met lidl.nl | Alleen bij werk daaraan |
| `scripts/aanbiedingen/etosfolder.py` | Leest de folder van Etos uit de pdf en vult daarmee de acties uit `ah.py` aan | Alleen bij werk daaraan |
| `scripts/aanbiedingen/foldertekst.py` | Naam en voorwaarden uit de foldertekst van Kruidvat en Trekpleister | Alleen bij werk daaraan |
| `scripts/prijsverloop.py`, `filialen.py`, `winkelcheck.py` | Prijsverloop, filialen uit OpenStreetMap, melding bij een winkel die niets oplevert | Alleen bij werk daaraan |
| `scripts/aanbiedingen/herken.py` | Zoekt uit wat een product is als de naam het niet zegt en zet dat in `s` | Alleen bij werk daaraan |
| `scripts/producten.py`, `scripts/boodschappen.txt` | Productnummers voor Online bestellen: welke zoekterm hoort bij welke boodschap | Alleen bij werk daaraan |
| `scripts/schapprijzen.js` | Gewone prijzen per winkel (Checkjebon.nl en aldi.nl) naar `data/schapprijzen.json`, met de zoekregels van de app zelf | Alleen bij werk daaraan |
| `scripts/controle.py` | Controle op grootte, externe domeinen, tracking en het formaat van de acties | Draai hem, lees hem niet |
| `OVERZICHT.md` | Wat Jelle en Martijn om en om hebben gewijzigd. Gemaakt door `scripts/overzicht.py` na elke merge, nooit met de hand aanpassen; `data/overzicht.json` bevat de zinnen van oude pull requests | Alleen als ernaar gevraagd wordt |
| `logboek.html`, `js/logboek.js`, `css/logboek.css` | Het logboek voor Jelle en Martijn, los van de app. Leest `data/logboek.json` (gemaakt door `scripts/overzicht.py`) en `data/ontwerpen.json` (met de hand) | Alleen bij werk daaraan |
| `tests/` | Tests van de rekenlogica: `node --test tests/*.test.js`, en van de ophalers: `python3 -m unittest discover tests` | Draai ze |
| `supabase/` | Server voor accounts en pakketten: SQL en zes functies (Deno, zonder pakketten) | Alleen bij werk aan accounts |

De scripts in `js/`: `basis` (helpers, `CAT`, `KW`), `winkels` (`KNOWN`, filialen, `build`, `park`; na sluitingstijd de acties van morgen: `DICHT`, `winkelDag`), `status` (`S`, `lees`, `bewaar`, `save`, `wisAlles`), `zoeken` (`matches`; of een actie echt het product is: `past`, `BEWERKT`, `GEWOON`, `NIET`), `prijs` (prijs en voordeel van een actie: `dealLezen`, `est`; wat je betaalt voor het aantal op je lijstje: `kost`, `kort`), `plan` (`plan`, `planDag`, looproute), `planscherm` (bovenkant van de tab Plan: `planTotaal`, `planTip`), `tekeningen` (tekeningen en winkelkleuren), `scherm` (tekenen), `later` (lijstjes voor later met eigen dag en plaats: `S.lijsten`, `laterWissel`; `openLijst()` en `plaats()` staan in `status`), `vakantie` (lijstje vertalen in het buitenland), `alternatief` ("Niet aanwezig": `SOORT`, `alternatieven`, `S.weg`), `boodschappen` (winkels voor dit lijstje: `S.mee`; wat je per winkel kwijt bent: `winkelKosten`; de afvinklijst in de winkel: `winkelLijst`, `boodOpen`), `keuze` (verpakking tonen: `maat`; "Klopt niet": `FOUTEN`), `varianten` (pop-up "Welke bedoel je?", één vraag tegelijk, met zelf typen en suggesties, en dieetwensen: `variantLezen`, `soortVragen`, `soortTips`, `KEUZES`), `actiekeuze` (knop "Kies uit 3 acties" op het lijstje en de pop-up om zelf een actie te kiezen: `actieKnop`, `S.kies`; langs alle producten bij Maak mijn plan: `planMaken`), `voeding` (Nutri-Score en allergenen: `nutriScore`, `voedingHtml`), `extra` (tabbladen in het profiel: `profielTab`; thema, winkelmodus, favorieten, prijsverloop), `welkom`, `rondleiding` (`STAPPEN`, `TIPS`), `account` (`ACCOUNT`, `heeft()`), `winkelslijst` (Winkels bij jou in het profiel: `renderWinkels`, besparingsteller, `welkeWinkels` in de voettekst), `effecten` (karretje en confetti), `mandje` (openingsscherm: `openingKlaar`; laadpictogram: `mandjeStart`, `mandjeWeg`, `mandjeHtml`), `kaartscan` (streepjescode lezen uit camera of foto), `klantenkaart` (kaart per winkel tonen bij het afrekenen, aanvragen via `KAARTVRAAG`, overzicht in het profiel en de vragenlijst: `kaartRijen`), `bestellen` (mandje bij AH of Jumbo, `WEBWINKELS`), `bijwinkel` (lijstje openen op basis van locatie), `gangpad` (gangpad per filiaal kiezen en de lijst erop sorteren: `gangSorteer`), `plattegrond` (geschatte plattegrond met de looproute: `plattegrondHtml`, `pgStops`; filiaal kiezen: `filiaalHtml`, `FILKEUS`), `gerechten` (gerechten zoeken en omrekenen, `GERECHTEN`, `gerechtenZoeken`, `gerechtMet`), `gerechtscherm` (tab Eten), `weekplan` (weekplanner in de tab Eten), `agenda` (weekmenu via een geheime link in je agenda, `AG`, `agendaKaart`), `dagkeuze` (één dag kiezen of zelf samenstellen, `dagOpen`), `ingredienten` (receptregels naar winkelproducten: `ingredientenNaarProducten`, `leesRecept`), `inhuis` (pop-up "Wat heb je al in huis?": `inHuisVragen`), `recept` (lijstje of recept inlezen uit tekst of foto), `handschrift` (foto van een briefje na akkoord naar Cloudflare, `HANDSCHRIFT`), `vergelijk` (Prijs vergelijken, rekenen: `hoeveel`, `leesKaartje`, `vergelijk`), `wenslijst` (wat je misschien later wilt kopen: `S.wens`, `wensZet`), `vergelijkscherm` (het venster, de foto en de zwevende knop), `schapprijs` (gewone prijs op het lijstje als er geen actie is: `schapProduct`, `lijstPrijs`), `vragen` (vragenlijst bij de eerste keer openen, `VRAGEN`), `menu` (keuzemenu's: Menu rechtsboven en Opties per scherm; een nieuwe regel is een `button.mrij` in het `dialog.menu` in `index.html`), en als laatste `app` (event-handlers en het laden van de gegevens).

## Werkwijze

- Eén wijziging per gesprek, tenzij de eigenaar om meer vraagt. Lees alleen de bestanden die de wijziging raakt.
- Werk op een branch en open een pull request naar `main`. Vul de checklist in het sjabloon in, en achter `**In het kort:**` één zin in gewone taal: die komt in `OVERZICHT.md` voor Jelle en Martijn.
- Een ontwerp of voorbeeld gemaakt voor Jelle of Martijn, of een ontwerp gekozen of afgevallen? Zet het bovenaan in `data/ontwerpen.json` (`wie`, `op`, `titel`, `status`, `tekst`), dan ziet de ander het in het logboek. De repo is openbaar: beelden (`beelden`, in `ontwerpen/`) alleen na akkoord van degene die het vroeg.
- Draai voor de pull request `python3 scripts/controle.py` en `node --test tests/*.test.js`; dezelfde controle draait in GitHub.
- Zuinig met tokens: test niet in een browser maar vertrouw op de tests in GitHub Actions (`tests/`, `scripts/controle.py`). Wacht niet op runs: een mislukte geplande run maakt zelf een issue. Houd antwoorden in de chat kort en lees geen grote databestanden.
- Nieuw onderdeel of nieuw element in `index.html`? Voeg een test toe in `tests/`, zodat het niet met de hand hoeft te worden doorgeklikt. `tests/pagina.test.js` controleert al scripts, element-ids, `sw.js`, manifest en JSON.
- Lokaal testen (alleen als de eigenaar erom vraagt): `python3 -m http.server 8000` en open http://localhost:8000.
- Verkeerd product bij een woord op het lijstje? Los het op in `BEWERKT`, `GEWOON` of `NIET` in `js/zoeken.js`, of bij een gekozen soort in `data/varianten.json`, en zet het geval in `tests/producten.test.js`. Liever geen actie dan een verkeerde.
- Verandert de structuur, werk dan deze tabel en `README.md` bij.

## Regels: licht

- Geen bibliotheken, frameworks, npm of bouwstap. Enige uitzondering, goedgekeurd door de eigenaar (december 2026): het leesprogramma in `ocr/`, dat pas laadt als iemand een foto kiest.
- Code- en opmaakbestanden blijven onder de 40 KB. Wordt een script te groot, splits het dan verder.
- Data hoort in `data/`, niet in de code.

## Regels: AVG

- Zonder account verlaten gegevens van gebruikers het toestel niet. De app werkt altijd volledig zonder account.
- Accounts en betaalde pakketten zijn de enige uitzondering, besproken met de eigenaren (december 2026): inloggen via Supabase (EU, Frankfurt), betalen via Stripe. Op de server staat alleen het e-mailadres, de Stripe-klant, de functies uit het pakket en, alleen met de functie `lijst_sync` en als de gebruiker dat aanzet, het lijstje. Geen andere servers, databases of formulieren.
- Tweede uitzondering, goedgekeurd door de eigenaar (22 december 2026): een foto van een handgeschreven briefje mag naar het eigen programma bij Cloudflare, pas na een melding en een tik op Versturen. Er wordt daar niets bewaard of gelogd. Schermafdrukken en andere foto's blijven op het toestel.
- Derde uitzondering, goedgekeurd door de eigenaar (23 december 2026): wie inlogt en zijn agenda koppelt, zet de namen van de gerechten van de week en de etenstijd op de server in Frankfurt. De agenda-app haalt ze op via een geheime link. Meer gaat er niet mee; ontkoppelen wist het.
- Niets laden van andere domeinen: geen CDN, Google Fonts, kaarten, embeds of externe afbeeldingen. Alleen het eigen Supabase-adres en het eigen adres bij Cloudflare (`HANDSCHRIFT`) mogen in `connect-src`. Links naar ah.nl en jumbo.com (Online bestellen), naar ah.nl, jumbo.com en lidl.nl (klantenkaart aanvragen) en naar Google Agenda en Outlook (`js/agenda.js`) openen pas als de gebruiker erop tikt.
- Geen analytics, tracking, advertenties of cookies.
- Opslag op het toestel alleen in `localStorage` onder `aanbiedingenwijzer.*`. "Wis mijn gegevens" wist alles met dat voorvoegsel; gebruik `lees`/`bewaar` uit `js/status.js`.
- Een gebruiker kan zijn account en alles op de server zelf verwijderen. Nieuwe gegevens op de server gaan ook mee bij het verwijderen en staan in de privacytekst.
- Geen persoonsgegevens in code, data, commits of pull requests.
- Een nieuwe functie die gegevens naar de server stuurt, wordt eerst met de eigenaar besproken, voordat er gebouwd wordt.
