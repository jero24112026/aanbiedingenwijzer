# Privacyverklaring Mazzelkar (concept)

*Concept voor als inloggen en pakketten aan gaan. Vul de punten tussen [haken] in en laat de tekst nakijken voordat hij online gaat.*

**Wie zijn wij.** Mazzelkar is een dienst van [bedrijfsnaam], KvK [nummer], [adres]. Vragen over privacy: [e-mailadres].

## Zonder account

Gebruik je de app zonder account, dan blijven je lijstje, woonplaats en instellingen op je eigen toestel, in de opslag van je browser. Wij ontvangen niets. Klantenkaarten die je toevoegt blijven altijd alleen op je toestel, ook met een account. Vraag je via de app een klantenkaart aan, dan opent de website van die winkel en gelden de privacyregels van die winkel; wij zien niet wat je daar invult. Schermafdrukken en foto's van een lijstje of recept leest de app op je toestel zelf. Alleen als je kiest voor een handgeschreven briefje en op Versturen tikt, gaat die foto naar Cloudflare (Workers AI), waar een AI-model de tekst leest. Cloudflare bewaart de foto en de tekst daarna niet en traint er geen AI mee, maar verwerkt wel je IP-adres. Dit kan buiten de EU gebeuren. Je bent zelf verantwoordelijk voor wat er op je foto staat. Laat je de app het lijstje openen van de winkel waar je bent, dan wordt je locatie alleen op je toestel gebruikt en niet bewaard. De app gebruikt geen cookies, geen tracking en geen analytics, en laadt niets van andere websites. De app staat op GitHub Pages; GitHub bewaart voor de beveiliging tijdelijk de IP-adressen van bezoekers.

## Met een account

| Gegeven | Waarvoor | Waar | Hoe lang |
|---|---|---|---|
| E-mailadres en een gebruikers-ID (van Apple of Google) | Inloggen | Supabase, datacentrum Frankfurt | Tot je je account verwijdert |
| Hoe je inlogde (Google of Apple), aanmelddatum en laatste inlogmoment | Beheer van de dienst | Supabase, datacentrum Frankfurt | Tot je je account verwijdert |
| Je instellingen (woonplaats, afstand, vervoer, vaste winkel, winkelkeuze) | Je instellingen op al je toestellen | Supabase, datacentrum Frankfurt | Tot je je account verwijdert |
| Welk pakket en welke functies je hebt | Functies vrijgeven | Supabase en Stripe | Tot je je account verwijdert |
| Betaalgegevens en facturen | Betalen | Stripe; wij zien geen bank- of kaartnummers | Zolang de wet dat eist (fiscale bewaarplicht, 7 jaar) |
| Je lijstje, favorieten en looproute | Alleen als je "Mijn lijstje bewaren op al mijn toestellen" aanzet | Supabase, datacentrum Frankfurt | Tot je het uitzet, je pakket stopt of je je account verwijdert |
| De namen van je gerechten van deze week en je etenstijd | Alleen als je je agenda koppelt. Je agenda-app (Google, Apple of Microsoft) haalt ze op via een geheime link | Supabase, datacentrum Frankfurt, en bij de aanbieder van je agenda | Tot je ontkoppelt of je account verwijdert |

**Grondslag.** Uitvoering van de overeenkomst (je account en je pakket) en een wettelijke plicht (de administratie van betalingen).

**Verwerkers.** Supabase (opslag en inloggen), Stripe (betalen) en Cloudflare (handgeschreven briefjes lezen). Met alle drie is een verwerkersovereenkomst gesloten. Stripe kan gegevens buiten de EU verwerken onder het EU-VS Data Privacy Framework en standaardcontractbepalingen. Inloggen met Apple of Google valt onder de privacyvoorwaarden van Apple of Google.

**Jouw rechten.** Je kunt je gegevens inzien, laten verbeteren of verwijderen. Je account en alles op de server verwijder je zelf via Mijn account → Account verwijderen. Voor inzage of andere vragen: [e-mailadres]. Je kunt ook een klacht indienen bij de Autoriteit Persoonsgegevens.

**Beveiliging.** Verbindingen zijn versleuteld. In de database ziet elke gebruiker alleen zijn eigen gegevens. Wachtwoorden bestaan niet: je logt in via Apple of Google.

*Laatst bijgewerkt: [datum]*
