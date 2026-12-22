# Handgeschreven briefjes lezen

Een klein programma bij Cloudflare (Workers AI, model Gemma 4) dat een foto van een briefje omzet in tekst. Het bewaart en logt niets. Goedgekeurd door de eigenaar op 22 december 2026, alleen voor handschrift: schermafdrukken leest de app op het toestel zelf.

## Aanzetten

1. Ga in Cloudflare naar Workers & Pages → Create application → Import a repository en kies `aanbiedingenwijzer`.
2. Naam: `handschrift`. Pad (Advanced settings → Path): `cloudflare/handschrift`. Deploy command: `npx wrangler deploy`. Kies Deploy.
3. Je krijgt een adres als `https://handschrift.<naam>.workers.dev`. Zet dat in `HANDSCHRIFT` in `js/handschrift.js` en achter `connect-src` in `index.html`. De knop verschijnt dan vanzelf.

## Kosten en limiet

Blijf op het gratis abonnement van Workers: daar zitten 10.000 "neurons" per dag in, en daarboven geeft Cloudflare een fout in plaats van een rekening.
