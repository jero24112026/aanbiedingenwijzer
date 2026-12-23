# Samenwerken aan Mazzelkar

`main` is altijd de geldende versie. Wat in `main` staat, staat binnen een paar minuten live op GitHub Pages. GitHub wordt alleen vanuit Claude bijgewerkt; elke Claude-thread haalt bij de start de nieuwste `main` op.

## Zo loopt een wijziging

1. Martijn of Jelle vraagt in een thread om een wijziging, het liefst bij een kaart op het takenbord.
2. Claude start vanaf de nieuwste `main`, werkt op een eigen branch en opent een pull request.
3. Martijn of Jelle bekijkt de wijziging en zegt "goed" of geeft feedback.
4. Claude haalt vlak voor het mergen de nieuwste `main` binnen, lost conflicten op en merget zelf.
5. GitHub Pages zet de nieuwe versie live; de branch mag weg.

## Afspraken

- Wat de ander heeft gewijzigd staat in het [logboek](https://jero24112026.github.io/aanbiedingenwijzer/logboek.html) en in [OVERZICHT.md](OVERZICHT.md). Die werken zichzelf bij; de tekst komt uit de regel **In het kort** in elke pull request.
- Een pull request blijft niet liggen: mergen zodra er "goed" is gezegd, of sluiten.
- Eén thread per onderwerp. Twee threads werken niet tegelijk aan hetzelfde deel van `index.html`.
- Werk gaat altijd als pull request naar GitHub, nooit als losse patch of kopie in de projectmap.
- Niet force-pushen naar `main` en `main` niet verwijderen.
- `offers.json` wordt elke ochtend door de GitHub Action **Acties bijwerken** bijgewerkt. Voeg handmatige acties toe in hetzelfde formaat (één actie per regel), dan blijven ze staan tot ze verlopen.
