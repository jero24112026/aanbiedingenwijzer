# Leesprogramma voor schermafdrukken

Met toestemming van de eigenaar (december 2026) de enige bibliotheek in de app. Laadt pas als iemand een schermafdruk of foto kiest (circa 7 MB, daarna uit de cache) en draait helemaal op het toestel. `js/recept.js` stuurt hem aan en geeft alle paden mee, zodat er niets van een andere website komt.

| Bestand | Bron |
|---|---|
| `tesseract.min.js`, `worker.min.js` | npm `tesseract.js` 7.0.0, map `dist` |
| `tesseract-core-simd-lstm.wasm.js`, `tesseract-core-lstm.wasm.js` | npm `tesseract.js-core` 7.0.0; de tweede is voor oudere toestellen |
| `nld.traineddata.gz` | npm `@tesseract.js-data/nld` 1.0.0, map `4.0.0_best_int` |

Ongewijzigd overgenomen. Licentie: Apache 2.0 (`LICENSE.md`).
