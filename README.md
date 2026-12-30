# Mazzelkar

Een webapp die folderacties van Nederlandse winkels bundelt (boodschappen, dranken, drogist, baby, dierenverzorging, huishouden). Je maakt een boodschappenlijstje, kiest je woonplaats, reisafstand en vaste winkels, en de app laat per winkel zien wat je daar in de aanbieding haalt, met reistijd, verwachte parkeerkosten en advies om op de volgende folder te wachten.

## Bestanden

| Bestand | Wat het is |
|---|---|
| `index.html` | De HTML van de app, met welkomstscherm, rondleiding en accountvenster |
| `css/app.css` | De opmaak |
| `css/plan.css`, `js/planscherm.js` | Bovenkant van de tab Plan: keuze tussen beste deal, balans en snelst, de opbrengst en de dagtip |
| `css/eten.css`, `js/dagkeuze.js` | Een dag van het weekmenu: gerecht kiezen op soort, met of zonder pakje, of zelf samenstellen |
| `css/lijst.css` | Opmaak van de tab Lijstje |
| `css/vragen.css`, `js/vragen.js` | Vragenlijst bij de eerste keer openen, ook te starten vanuit Profiel |
| `js/basis.js` | Hulpfuncties, datums en categorieën |
| `js/winkels.js` | Winkels, woonplaatsen, filialen, sluitingstijden (`DICHT`, `winkelDag`) en parkeren |
| `js/status.js` | Lijstje en instellingen, bewaard in `localStorage` |
| `js/zoeken.js` | Producten zoeken en het voordeel van een actie schatten |
| `js/plan.js` | Welke winkels, looproute en slim wachten |
| `js/tekeningen.js` | Eigen tekeningen van producten en gerechten, en de kleur per winkel |
| `js/scherm.js` | Het scherm tekenen |
| `js/vakantie.js` | Vakantiestand: je lijstje vertaald, met vervangers en zelf maken |
| `js/alternatief.js` | "Niet aanwezig": alternatief in dezelfde winkel (naar keuze huismerk of A-merk), en melden als een andere winkel goedkoper is, of een tip voor een extra winkel met een goede actie |
| `js/boodschappen.js`, `css/boodschappen.css` | Per lijstje kiezen welke winkels meedoen (`S.mee`), wat je per winkel ongeveer kwijt bent, en de rustige afvinklijst in de winkel |
| `js/actiekeuze.js` | De knop "Kies uit 3 acties" achter een product op het lijstje: pop-up met de beste actie voorop, swipen langs de andere en zelf kiezen. "Maak mijn plan" gaat eerst langs de producten waarvoor nog niets gekozen is. De keuze staat in `S.kies`, alleen op het toestel |
| `js/keuze.js` | Verpakking bij elk product en "Klopt niet" bij een verkeerde actie; alles blijft op het toestel |
| `js/varianten.js` | Pop-up als een boodschap er in soorten is: één vraag tegelijk, kiezen of zelf typen met suggesties, met wensen zoals lactosevrij en glutenvrij; onthoudt je keuze op het toestel |
| `js/extra.js` | Instellingen inklappen, vaste winkels kiezen, thema, winkelmodus, favorieten, prijsverloop |
| `js/winkelslijst.js` | In het profiel bij Winkels: de winkels bij jou in de buurt en je vaste winkels kiezen; de besparing per winkel onderaan de kassabon op het lijstje; en in het profiel bij App welke winkels we vergelijken (`welkeWinkels`, volgt vanzelf uit de geladen acties) |
| `js/effecten.js` | Tasje dat naar het lijstje vliegt en confetti bij afstrepen |
| `js/mandje.js` | Openingsscherm met de naam van de app, en een klein winkelmandje dat zich vult als laadpictogram |
| `js/kaartscan.js` | Streepjescode van een klantenkaart lezen met de camera of uit een foto of schermafdruk, zonder bibliotheek |
| `js/klantenkaart.js`, `css/kaart.css` | Klantenkaart per winkel (zoals de Bonuskaart) tonen, ook vanzelf als alles is afgevinkt. Nog geen kaart: de weg naar het aanvragen (`KAARTVRAAG`). Van Lidl Plus onthouden we alleen dat je het hebt; de code zit in de app van Lidl. Blijft alleen op het toestel |
| `js/later.js` | Lijstjes voor later: bewaren met een dag en een plaats, openen en teruggaan naar het gewone lijstje. Het plan rekent dan met de winkels en acties van die plaats en dag. Alles blijft op het toestel (`S.lijsten`) |
| `js/bijwinkel.js` | Opent het lijstje van de winkel waar je bent, met een keuze bij meer winkels naast elkaar. De locatie blijft op het toestel |
| `js/gangpad.js` | Zelf kiezen in welk gangpad een product of afdeling ligt, onthouden per filiaal; de afvinklijst volgt de gangpaden. Blijft alleen op het toestel |
| `js/plattegrond.js` | Geschatte plattegrond van een supermarkt met je looproute erop, en kiezen naar welk filiaal je gaat. De keuze blijft alleen op het toestel |
| `js/welkom.js` | Welkomstscherm bij het eerste bezoek |
| `js/rondleiding.js` | Rondleiding met ballonnen en losse tips |
| `js/account.js` | Inloggen met Google, instellingen per gebruiker en betaalde pakketten (staat uit tot hij is ingesteld) |
| `js/profiel.js` | Profiel: wizard bij de eerste keer inloggen en standaardwaarden aanpassen in "Mijn account" |
| `js/bestellen.js` | Online bestellen: het lijstje als gevuld mandje bij AH of Jumbo, met geschat totaal |
| `js/gerechten.js` | Gerechten zoeken op wens, varianten, hoeveelheden, historie en favorieten (zonder scherm) |
| `js/gerechtscherm.js` | Tab Eten: gerechten voorstellen met vervolgvragen |
| `js/weekplan.js` | Tab Eten: weekplanner op wens, tijd en budget, met zon- en feestdagen |
| `js/agenda.js` | Het weekmenu koppelen aan Google, Apple of Outlook via een geheime link; verborgen zolang inloggen uit staat |
| `js/ingredienten.js` | Receptregels omzetten naar winkelproducten ("1 el kaneel" wordt een potje kaneelpoeder) |
| `js/inhuis.js` | Pop-up "Wat heb je al in huis?", voor elk onderdeel dat ingrediënten toevoegt |
| `js/recept.js` | Lijstje of recept inlezen uit geplakte tekst, een schermafdruk of een foto |
| `js/handschrift.js` | Handgeschreven briefje laten lezen door AI bij Cloudflare, na een melding (staat uit tot het adres is ingevuld) |
| `js/vergelijk.js`, `js/vergelijkscherm.js`, `css/vergelijk.css` | Prijs vergelijken: foto van een schapkaartje of verpakking, en waar het per rol, kilo of liter goedkoper is. Openen met de zwevende knop rechtsonder |
| `js/wenslijst.js` | Wenslijstje op de tab Lijstje, gevuld vanuit Prijs vergelijken |
| `js/schapprijs.js` | De gewone prijs op het lijstje als er geen actie is, welke van je winkels dan het goedkoopst is, en de actie bij een andere winkel in de buurt |
| `js/menu.js`, `css/menu.css` | De keuzemenu's: Menu rechtsboven en Opties naast de titel van elk scherm. De menu's zelf staan in `index.html` |
| `js/app.js` | Knoppen, invoer en het laden van de gegevens |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installeerbare app, offline gebruik, iconen en opstartbeelden |
| `data/plaatsen.js` | De plaatsenlijst (1.401 woonplaatsen) |
| `data/offers.json` | De acties. Wordt elke ochtend automatisch bijgewerkt |
| `data/lidl-folder.json` | Acties uit de folder van Lidl, elke week door Claude gelezen |
| `data/herkend.json`, `data/twijfel.json` | Wat een product is als de folder dat niet zegt (met de hand), en wat nog onduidelijk is (automatisch) |
| `data/prijzen.json` | Eerdere actieprijzen per product, voor "Laagste actieprijs sinds …" |
| `data/producten.json` | Productnummers en prijzen van AH en Jumbo voor Online bestellen |
| `data/schapprijzen.json` | Gewone prijzen per winkel voor Prijs vergelijken en voor producten zonder actie op het lijstje, eens per week van Checkjebon.nl en aldi.nl |
| `data/filialen.json` | Echte filialen uit OpenStreetMap: `[breedte, lengte, adres]`, zonder adres als dat niet bekend is (verschijnt na de eerste run van **Filialen bijwerken**) |
| `data/gerechten.json` | Gerechten, vervolgvragen en ingrediënten; met de hand bijgehouden |
| `data/vakantie.json` | Woordenlijst voor de vakantiestand en het prijsniveau per winkelketen |
| `data/varianten.json` | Soorten per boodschap (boter: ongezouten, gezouten, margarine ...); met de hand bijgehouden |
| `data/voeding.json` | Nutri-Score en allergenen van Open Food Facts bij de acties; elke ochtend bijgewerkt |
| `data/ingredienten.json` | Woordenlijst van ingrediënt naar winkelproduct |
| `ocr/` | Leesprogramma voor schermafdrukken (Tesseract, circa 7 MB), draait op het toestel en laadt pas bij de eerste foto |
| `cloudflare/handschrift/` | Het programma bij Cloudflare dat briefjes leest, met uitleg om het aan te zetten |
| `data/acties-fr.json` | Acties van Aldi Frankrijk voor de vakantiestand, zelfde formaat als `offers.json` |
| `fonts/` | Het lettertype Sora, lokaal zodat er niets naar Google gaat |
| `scripts/update_offers.py` | Haalt de acties op en werkt `data/offers.json` bij |
| `scripts/update_vakantie.py` | Haalt de acties van buitenlandse winkels op voor de vakantiestand |
| `scripts/aanbiedingen/` | Per winkel een ophaler die de acties van de eigen website of app leest |
| `scripts/prijsverloop.py` | Werkt `data/prijzen.json` bij |
| `scripts/producten.py`, `scripts/boodschappen.txt` | Kiest per actie en per gewone boodschap een product bij AH en Jumbo. Kiest hij het verkeerde, pas dan de regel in `boodschappen.txt` aan en draai `producten.py --woorden` |
| `scripts/schapprijzen.js` | Haalt de gewone prijzen op en bewaart per boodschap de voordeligste producten van elke winkel |
| `scripts/filialen.py` | Haalt de filialen uit OpenStreetMap |
| `scripts/voeding.py` | Zoekt acties op in Open Food Facts en werkt `data/voeding.json` bij |
| `scripts/winkelcheck.py` | Meldt winkels waarvoor het ophalen niets meer oplevert |
| `logboek.html`, `js/logboek.js`, `css/logboek.css` | Logboek voor Jelle en Martijn: kies wie je bent en zie wat de ander deed |
| `data/logboek.json`, `data/ontwerpen.json` | De wijzigingen (automatisch) en de ontwerpen (met de hand) voor het logboek |
| `ontwerpen/` | Beelden van ontwerpen voor het logboek (webp, 900 pixels breed) |
| `OVERZICHT.md`, `scripts/overzicht.py`, `data/overzicht.json` | Overzicht van wat Jelle en Martijn hebben gewijzigd, na elke merge bijgewerkt door **Overzicht bijwerken** |
| `scripts/controle.py` | Controle op grootte, externe domeinen, tracking en het formaat van de acties |
| `tests/` | Tests voor de rekenlogica (`node --test tests/*.test.js`, zonder npm) |
| `supabase/` | De server voor accounts en pakketten: database en zes kleine functies |
| `.github/workflows/update-offers.yml` | Haalt elke ochtend de acties op |
| `.github/workflows/na-bijwerken.yml` | Daarna: prijsverloop en producten bijwerken, en een issue bij een winkel die niets oplevert |
| `.github/workflows/voeding.yml` | Daarna: Nutri-Score en allergenen |
| `.github/workflows/filialen.yml` | Eens per maand de filialen uit OpenStreetMap |
| `.github/workflows/controle.yml` | Controle en tests bij elke pull request |
| `CLAUDE.md` | Kaart van de app en de regels voor Claude |
| `docs/privacyverklaring.md` | Concept-privacyverklaring voor als inloggen aan gaat |

## Formaat van `data/offers.json`

```json
{"updated":"2026-12-13T22:05","bron":"websites van de winkels zelf","offers":[
 {"w":"Albert Heijn","n":"AH Rundergehakt","f":"500 g","d":"Actieprijs","p":4.49,"o":5.31,"a":"2026-12-14","b":"2026-12-20","c":"boodschappen"}
]}
```

`w` winkel · `n` product · `f` formaat · `d` actietekst · `p` actieprijs per stuk (optioneel) · `o` normale prijs per stuk (optioneel) · `r` laagste en hoogste normale prijs, als de producten in de actie verschillen (dan geen `o`) · `v` voorbeeldproduct waar `p` en `o` alleen bij horen · `s` wat het is, als de folder dat zelf niet zegt ("Tunupa Estate" is wijn; optioneel) · `a`/`b` geldig van/tot · `c` categorie (`boodschappen`, `dranken`, `drogist`, `baby`, `dier`, `huishouden`).

Met `r` toont de app "vanaf" en rekent met het goedkoopste product, dus nooit met te veel voordeel. `scripts/aanbiedingen/keuring.py` keurt elke actie bij het ophalen: een prijs die niet bij de actietekst past, gaat eruit.

Zonder `p`, `o` en `r` staat er een actie op een hele reeks producten ("Alle Axe", "Pepsi, 7UP of Rivella") en noemt de folder geen prijs. Laat de velden dan weg en verzin geen prijs: de app toont "Prijs verschilt per product" en schat het voordeel per stuk uit de actietekst (`1+1 gratis`, `25% korting`, `€1 korting`) en de normale prijzen die wel bekend zijn in dezelfde categorie.

## Formaat van `data/lidl-folder.json`

In de folder van Lidl staan de prijzen alleen in afbeeldingen. Claude leest hem elke week; de ochtendrun voegt de acties samen met die van lidl.nl. Per folder `folder` (naam bij Lidl), `tot` (laatste dag) en `acties`, één per regel:

```json
{"n":"WASA Crackers","f":"260 g","p":0.99,"o":1.79,"plus":1,"k":45,"a":"2026-12-28"}
```

`n` naam, `f` maat, `p` prijs, `o` doorgestreepte prijs, `plus` alleen met Lidl Plus, `k` het afgedrukte percentage, `a` eerste dag, `c` afdeling als de naam die niet verraadt. Verschilt de prijs per soort, dan is `p` of `o` een lijst `[laagste, hoogste]`. Staat er "tot -37%", laat `k` dan weg.

Werkwijze, vanuit `scripts/`:

1. `python3 -m aanbiedingen.lidlfolder haal /tmp/lidl` haalt de pagina's van de nieuwste folder op. Staat die folder al in het bestand, dan ben je klaar.
2. Bekijk elke pagina. Neem alle boodschappen over, met de begindatum bovenaan de pagina, of die bij het product als daar een andere staat. Sla over: planten, vogelvoer, vuurwerk, spullen en de vaste prijsverlagingen achterin. Niet goed te lezen? Laat de actie weg.
3. Zet de folder vooraan in `folders`, haal folders weg die voorbij zijn, en draai `python3 -m aanbiedingen.lidlfolder keur`. Kijk elke fout na op de pagina.

## Formaat van `data/herkend.json` en `data/twijfel.json`

`scripts/aanbiedingen/herken.py` zoekt bij elke actie uit wat het is als de folder dat niet zegt, en zet dat in `s`. De app toont het achter de naam en zoekt erop; `n` blijft zoals in de folder. Eerst telt wat de winkel er zelf bij zet, daarna `data/herkend.json`, met de hand bijgehouden:

- `merken`: merk en wat het is (`"elmex":"tandpasta"`). Leeg betekent: een merk met van alles, dus niets invullen.
- `producten`: per actie (`winkel|naam`, kleine letters) `s` wat het is, `c` de categorie als die niet klopt en `p` een stuk van het adres van het plaatje, als het antwoord alleen bij dat plaatje geldt.
- `gezien`: bekeken, de naam is duidelijk genoeg.

Wat dan nog onduidelijk is, staat in `data/twijfel.json` (elke ochtend opnieuw gemaakt): `w`, `n`, `f` en `c` zoals hierboven, `t` wat de winkel erover zegt en `p` het adres van het plaatje. Werkwijze: bekijk het plaatje, vergelijk met de teksten en zet het antwoord in `herkend.json`. Winkels zetten er soms een verkeerd plaatje bij: spreekt het plaatje de naam tegen, dan telt de naam. Zonder zekerheid niets invullen.

## Formaat van `data/gerechten.json`

Eén gerecht per regel, met ingrediënten voor 4 personen:

```json
{"i":"chili","n":"Chili con carne","z":"zoekwoorden","g":["vlees","rijst"],"v":["gehakt"],"x":["500 g {gehakt}"],"p":2.7,"m":25,"t":45,"s":["Bak het {gehakt} rul."]}
```

`i` id (niet meer wijzigen: staat in historie en favorieten) · `n` naam · `z` extra zoekwoorden · `g` tags (`vlees`, `vis`, `bbq`, `soep`, `stoof`, `bijzonder` voor zondag, `feest`) · `v` vervolgvragen · `x` ingrediënten · `p` geschatte prijs per persoon · `m` minuten werk · `t` minuten in totaal · `sz` eerste en laatste maand van het seizoen · `s` stappen. `stamppot` als tag zet het gerecht bij de soort Stamppot. `c` keuken (`nl`, `it`, `az`, `me`, `fr`; ook als zoekwoord, zoals "italiaans") · `pk` versie met een pakje: `x` wat je dan koopt, `w` welke ingrediënten vervallen (deel van de regel), `m` minuten minder werk. `{gehakt}` wordt het gekozen product, `{#gehakt}` de stap die bij de keuze hoort.

`vragen` bevat per vraag de tekst (`v`) en de opties (`o`): `n` naam, `w` product, `x` extra ingrediënten, `p` meerprijs, `m` en `r` extra minuten werk en wachten, `s` stap; de eerste optie is de standaard. `hoofd`, `groenten` en `basis` worden met elkaar gecombineerd tot complete maaltijden (`samen` en `erbij` zijn de producten voor zelf samenstellen: `t` product, `x` hoeveelheid voor 4 personen, `p` prijs per persoon; `t` niet hernoemen, staat in bewaarde weken) (`k` is de kooktijd, `w` de bereidingen die bij die groente passen). Prijzen zijn schattingen.

## Formaat van `data/voeding.json`

Gegevens van [Open Food Facts](https://openfoodfacts.org), [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Dit bestand valt daarom ook onder die licentie.

- `acties`: per actie (`winkel|naam|omschrijving`, kleine letters) `s` (Nutri-Score a tot en met e), `a` (bevat) en `t` (kan sporen bevatten van). Wat niet bekend is, ontbreekt.
- `producten`: per streepjescode wat Open Food Facts gaf en wanneer (`op`). Na 30 dagen wordt het opnieuw opgehaald.

Een actie telt alleen mee als merk en naam precies gelijk zijn. Dat lukt bij weinig acties; de app zegt dan niets over het product en verwijst altijd naar het etiket.

## Formaat van `data/varianten.json`

Eén product per regel in `producten`:

```json
{"k":"boter","w":["botertje"],"v":"Welke boter?","e":["lactosevrij"],"z":1,"o":[{"n":"Margarine","l":"margarine","t":"margarine","nee":"deeg"}]}
```

`k` woord op het lijstje · `w` andere woorden · `v` de vraag (anders "Welke boter?") · `e` wensen uit `extra` · `z` ook acties tonen waarin de folder de soort niet noemt, met een melding erbij · `o` de soorten: `n` tekst op de knop, `l` tekst op het lijstje, `w` andere manieren om dat te schrijven, `t` zoekwoord (anders `k`), `ja` en `nee` regels waar de actie wel of niet aan moet voldoen (kleine letters, zonder accenten), `min`/`max` aantal eieren, `mag` bewerkte soorten uit `BEWERKT` die hier wel mogen (`-` = alleen `NIET` overslaan), `x` = nooit tonen als de folder de soort niet noemt. Een soort met alleen `n` en `l` verwijst naar een soort of product elders in het bestand.

In `extra` staan de wensen: `i` id, `n` knop, `w` hoe je het op het lijstje schrijft, `r` hoe het in de folder staat, `t` tekst op het lijstje als die anders is dan `i`. Een wens telt alleen als de folder het echt zegt. Eén uitzondering: `48+` telt ook als er geen vetgehalte staat, want gewone kaas is 48+ en minder vet staat er altijd bij.

## Formaat van `data/vakantie.json`

Eén product per regel, met de hand bijgehouden:

```json
{"s":["Kwark","magere kwark"],"g":"zuivel","n":{"de":"Magerquark","fr":"~Fromage blanc"},"t":{"fr":"Vaak iets dunner"}}
```

`s` Nederlandse namen (de eerste is de hoofdnaam) · `g` afdeling (zie `AIS` in `js/plan.js`) · `n` naam per land (`de`, `fr`, `es`, `it`, `be`; `bf` is Belgisch Frans) · `~` ervoor betekent "lijkt erop" · `t` tip per land, `*` voor alle landen · `d` onderdelen om het zelf te maken (`[Nederlandse naam, hoeveelheid, hoe]`), voor de hoeveelheid in `v`. Zonder naam in een land toont de app meteen de onderdelen. Voor België geldt de Nederlandse naam als er geen eigen naam staat.

`z` extra zoeknamen per land, om acties bij het product te vinden.

Onder `landen` staat per land het prijsniveau van de ketens met bron, en per winkel een link naar de acties op de eigen website (`[naam, prijsniveau, link]`). `acties` noemt de winkels waarvan we zelf acties ophalen; `niet` zijn acties die op een product lijken maar iets anders zijn. Lidl Frankrijk halen we niet op: hun voorwaarden verbieden dat zonder toestemming.

## Formaat van `data/ingredienten.json`

Eén product per regel, met de hand bijgehouden:

```json
{"t":"bosui","s":["bosuitje","lente ui"],"g":100,"st":6}
```

`t` naam op het lijstje · `s` andere namen in recepten (kleine letters) · `g` gram of milliliter per verpakking · `st` stuks per verpakking · `k` ligt vaak al in de voorraadkast · `x` niet kopen (kraanwater) · `e` eenheden die als stuk tellen, zoals een zakje bakpoeder. Staat een woord er niet in, dan komt het met de eigen naam op het lijstje.

## Acties bijwerken

Elke ochtend rond 06:15 draait de GitHub Action **Acties bijwerken**. Die haalt per winkel de acties van de eigen website of app, vervangt daarmee de oude acties van die winkel en haalt verlopen acties weg. Je kunt hem ook zelf starten: tabblad Actions → Acties bijwerken → Run workflow. In de samenvatting van elke run staat per winkel hoeveel acties er zijn opgehaald.

| Winkel | Bron |
|---|---|
| Jumbo | jumbo.com/aanbiedingen/nu |
| Dirk | dirk.nl (de acties van de komende acht dagen) |
| Dekamarkt | dekamarkt.nl/aanbiedingen; de volgende week van dekamarkt.nl/aanbiedingen/volgende-week, en zolang die leeg is uit de folder-pdf (Publitas, `dekafolder.py`) |
| Plus | plus.nl/aanbiedingen (deze en volgende week) |
| Hoogvliet | hoogvliet.nl/aanbiedingen; de volgende week per afdeling via hoogvliet.nl/api/promotion-group-products, zoals de site zelf doet |
| Poiesz | webwinkel.poiesz-supermarkten.nl/aanbiedingen |
| Albert Heijn en Etos | De bonuspagina uit de API van de Appie-app (api.ah.nl), met een anoniem token zonder account. ah.nl zelf weigert de servers van GitHub, de app-API niet. Etos staat in dezelfde API, maar niet compleet; de rest komt uit de folder van Etos (view.publitas.com/etos, `etosfolder.py`) |
| Aldi | aldi.nl/aanbiedingen.html (en volgende week, zodra die er staat). Non-food (lampen, kleding, pannen) gaat eruit. Een A-merk komt achter de naam: "Chips (Lay's)"; huismerken staan in `HUISMERK` in `aldi.py` |
| Lidl | lidl.nl/c/aanbiedingen: de tegels in de HTML (de eerste 30 acties; de rest sluit robots.txt af), aangevuld met de acties op de afdelingspagina's lidl.nl/h/... (hoogstens 48 producten per afdeling). Aangevuld met de folder zelf, die Claude elke week leest (`data/lidl-folder.json`). Acties die alleen met Lidl Plus gelden staan erbij als "Met Lidl Plus" |
| Action | action.com/nl-nl/weekactie (alle pagina's). Alleen boodschappen, drogist, huishouden en dier; de rest van de weekactie is non-food |
| Kruidvat en Trekpleister | De folders op folder.kruidvat.nl en folder.trekpleister.nl (Publitas): de acties die naar een actiepagina linken, zonder prijs. Volledige naam en voorwaarden ("M.u.v. ...", "Alleen met klantenkaart.") komen uit de foldertekst, zie `foldertekst.py`. kruidvat.nl en trekpleister.nl zelf weigeren GitHub |
| Die Grenze | De folder in pdf op diegrenze.nl/folder. De doorgestreepte prijs is de prijs "elders" uit de folder, niet de eigen normale prijs; bij "5 voor 1,00" gedeeld door het aantal. Gebruiksvoorwerpen gaan eruit |
| Vomar | De weekfolder in pdf (view.publitas.com, dezelfde als op vomar.nl/acties). Elk woord heeft daar een plek, dus prijs en product horen bij elkaar op afstand. Past een ander product bijna even goed, klopt de prijs niet met de doorgestreepte prijs en de actie, of staat er een onbekend teken in, dan vervalt de actie. Acties met een voucher uit de app van Vomar staan erbij als "Met KIK-voucher". Pagina's met "Alléén op donderdag, vrijdag & zaterdag" gelden alleen op die dagen. Dagknallers gelden alleen op hun eigen dag; welke dag dat is, staat in `KNALLERS` in `vomar.py` |
| Nettorama | De weekfolder op view.publitas.com (dezelfde als op nettorama.nl/actiefolder). Er is geen pdf, dus `nettorama.py` leest de paginaplaatjes: prijsvakken op kleur, cijfers met vaste voorbeelden, woorden met tesseract. Prijs, label en naam moeten ook in de tekst van de folder staan, anders vervalt de actie. "Verkrijgbaar vanaf dinsdag" telt mee. Rond een wissel leest hij ook de nieuwste folder bij Publitas. Kratten bier vallen weg: het merk staat alleen op de foto. Hun voorwaarden vragen toestemming voor het overnemen van informatie; die vragen we voordat de app echt gepubliceerd wordt |

Mislukt een winkel, of komen er verdacht weinig acties terug, dan blijven de bestaande acties van die winkel staan tot ze verlopen. Verandert een winkel zijn website, dan moet alleen het bestand van die winkel in `scripts/aanbiedingen/` worden aangepast.

Lokaal draaien kan met Python 3.10 of nieuwer (voor Plus ook `pip install brotli`, voor Die Grenze en Vomar `pip install pdfplumber`, voor Nettorama `pip install numpy pillow` en tesseract met Nederlands):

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

Bij elke pull request draaien de controle `scripts/controle.py` en de tests. De controle keurt af als een code- of opmaakbestand groter wordt dan 40 KB, als de app iets van een andere website noemt of laadt (alleen het eigen Supabase-adres en het eigen Cloudflare-adres mogen), als er tracking of cookies in staan, of als `data/offers.json` niet het juiste formaat heeft. Daarnaast verbiedt een Content Security Policy in `index.html` de browser zelf om iets van een ander domein te laden. Het sjabloon van de pull request heeft een korte checklist voor de rest. De regels staan in `CLAUDE.md`.

Zonder account bewaart de app het lijstje en de instellingen alleen in de browser (`localStorage`, onder `aanbiedingenwijzer.*`) en stuurt niets weg. In het profiel, onder het tabblad App, staan de privacytekst, de knop "Wis mijn gegevens" en "Rondleiding opnieuw".

## Inloggen en pakketten aanzetten

De code is klaar, maar staat uit: zolang `ACCOUNT` in `js/account.js` leeg is, ziet niemand iets van accounts. Inloggen kan aan zonder pakketten; Stripe komt pas als jullie iets willen verkopen.

### Alleen inloggen (en het weekmenu in de agenda)

1. **Supabase-project.** Maak op supabase.com een project in de regio Frankfurt (eu-central-1).
2. **Database en functies.** Koppel in Supabase, onder Project Settings → Integrations, deze GitHub-repository: werkmap `.`, productiebranch `main`, en zet "Deploy to production" aan. Bij de volgende merge naar `main` zet Supabase de bestanden uit `supabase/migrations` en de functies uit `supabase/config.toml` klaar. Zonder koppeling: draai de bestanden uit `supabase/migrations` op volgorde in de SQL-editor en zet de functies online met de Supabase CLI (`supabase functions deploy`).
3. **Google.** Maak in Google Cloud (Google Auth Platform) een OAuth-client van het type Web. JavaScript-origin: `https://jero24112026.github.io`. Redirect-URL: `<supabase-adres>/auth/v1/callback`. Zet de app onder Audience op "External" en op "In production". Vul client-ID en geheim in bij Supabase → Authentication → Providers → Google.
4. **Terug naar de app.** Zet in Supabase onder Authentication → URL Configuration de site-URL en de redirect-URL op het adres van de app.
5. **Privacy.** Vul de privacyverklaring in (concept in `docs/privacyverklaring.md`) met wie jullie zijn en een contactadres, zet hem online en sluit de verwerkersovereenkomst (DPA) van Supabase.
6. **App.** Vul in `js/account.js` het Supabase-adres en de publieke sleutel in ("publishable", begint met `sb_publishable_`), en zet het Supabase-adres achter `connect-src` in de Content Security Policy in `index.html`.

Je gebruikers (e-mail, aanmelddatum, laatst ingelogd, instellingen) staan in Supabase → Table Editor → view `gebruikers`. Een gratis project gaat op pauze na een week zonder gebruik. Apple komt later: dat vraagt een Apple Developer-lidmaatschap (circa € 99 per jaar).

### Pakketten erbij

1. **Voorwaarden.** Een KvK-nummer en contactgegevens op de site (Stripe eist dat voor iDEAL) en de verwerkersovereenkomst van Stripe.
2. **Stripe.** Zet iDEAL \| Wero, kaart, Apple Pay en Google Pay aan bij de betaalmethoden. Maak onder Productcatalogus → Features de functies (de eerste die de app kent is `lijst_sync`), maak een product per pakket met een maandprijs en hang de functies eraan. Zet het klantportaal aan (opzeggen en van pakket wisselen toestaan).
3. **Webhook.** In Stripe → Developers → Webhooks: het adres `<supabase-adres>/functions/v1/stripe-webhook`, met de gebeurtenissen `entitlements.active_entitlement_summary.updated` en `customer.deleted`.
4. **Geheimen.** Zet in Supabase onder Edge Functions → Secrets `STRIPE_SECRET_KEY` en `STRIPE_WEBHOOK_SECRET` (het ondertekeningsgeheim van de webhook). `APP_URL` is alleen nodig als de app op een ander adres komt.

Daarna bepaal je alles in Stripe: welke pakketten er zijn, wat ze kosten en welke functies erin zitten. De app toont de pakketten zoals ze in Stripe staan, en een functie is aan zodra Stripe hem doorgeeft. Een nieuwe betaalde functie in de app is één controle in de code: `heeft("naam_van_de_functie")`.

## Let op

- Acties komen alleen van de eigen websites en apps van de winkels. Vergelijkingssites zoals supermarktscanner.nl verbieden het overnemen van hun data.
- Filialen komen uit OpenStreetMap (© OpenStreetMap-bijdragers, ODbL) zodra **Filialen bijwerken** heeft gedraaid; tot die tijd, en voor winkels die daar ontbreken, zijn het schattingen per woonplaats. Parkeertarieven zijn altijd schattingen.
- Bedoeld voor eigen gebruik.
