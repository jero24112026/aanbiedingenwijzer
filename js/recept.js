// Een lijstje of recept inlezen: geplakte tekst, of een schermafdruk of foto.
// Het leesprogramma (map ocr/) laadt pas bij de eerste foto en draait op het toestel; de foto gaat nergens heen.
"use strict";
const OCR = "ocr/";
let ocrLezer = null, // belofte van de gestarte lezer
  ocrStap = () => {};

// Kan deze browser de snelle versie aan? Dit is het kleinste programma met een SIMD-instructie.
const ocrSnel = () =>
  WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
function ocrScript() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((goed, fout) => {
    const s = document.createElement("script");
    s.src = OCR + "tesseract.min.js";
    s.onload = goed;
    s.onerror = () => fout(new Error("leesprogramma"));
    document.head.append(s);
  });
}
// Alle paden wijzen naar deze site zelf, en er komt niets in IndexedDB.
const ocrOpties = () => {
  const map = new URL(OCR, location.href).href;
  return {
    workerPath: map + "worker.min.js",
    corePath: map + (ocrSnel() ? "tesseract-core-simd-lstm.wasm.js" : "tesseract-core-lstm.wasm.js"),
    langPath: map.replace(/\/$/, ""),
    workerBlobURL: false,
    cacheMethod: "none",
    gzip: true,
    logger: m => ocrStap(m),
    errorHandler: () => {},
  };
};
function ocrStart() {
  ocrLezer =
    ocrLezer ||
    ocrScript()
      .then(() => Tesseract.createWorker("nld", 1, ocrOpties()))
      .then(async l => {
        // Eén blok tekst: houdt "500 g" en "gehakt" uit twee kolommen op dezelfde regel.
        await l.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "0" });
        return l;
      })
      .catch(e => {
        ocrLezer = null;
        throw e;
      });
  return ocrLezer;
}
function ocrStop() {
  if (ocrLezer) ocrLezer.then(l => l.terminate()).catch(() => {});
  ocrLezer = null;
}

// Grijs maken, een donker thema omkeren, en een handige maat kiezen. Past d (RGBA) zelf aan.
function ocrGrijs(d) {
  let som = 0;
  for (let i = 0; i < d.length; i += 4) som += d[i] = d[i + 1] = d[i + 2] = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  if (som / (d.length / 4) < 110) for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 255 - d[i];
  return d;
}
function ocrMaat(w, h) {
  const f = Math.min(w < 1000 ? 2 : 1, 2400 / Math.min(w, h), Math.sqrt(12e6 / (w * h)));
  return [Math.round(w * f), Math.round(h * f)];
}
async function ocrBeeld(bestand) {
  const img = await createImageBitmap(bestand).catch(() => {
    throw new Error("beeld");
  });
  const [w, h] = ocrMaat(img.width, img.height),
    v = document.createElement("canvas");
  v.width = w;
  v.height = h;
  const g = v.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff";
  g.fillRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  img.close();
  const px = g.getImageData(0, 0, w, h);
  ocrGrijs(px.data);
  g.putImageData(px, 0, 0);
  return v;
}
// Alleen regels die goed leesbaar waren; plaatjes en knoppen geven vooral onzin met een lage score.
const ocrRegels = blokken =>
  (blokken || [])
    .flatMap(b => b.paragraphs.flatMap(p => p.lines))
    .filter(l => l.confidence >= 55)
    .map(l => l.text.trim())
    .filter(Boolean);
async function leesFotos(bestanden, meld) {
  const uit = [];
  for (let i = 0; i < bestanden.length; i++) {
    const nr = bestanden.length > 1 ? ` ${i + 1} van ${bestanden.length}` : "";
    ocrStap = m => meld(m.status === "recognizing text" ? `Foto${nr} lezen: ${Math.round(m.progress * 100)}%` : "Leesprogramma laden (alleen de eerste keer langer)…");
    const beeld = await ocrBeeld(bestanden[i]),
      lezer = await ocrStart(),
      { data } = await lezer.recognize(beeld, {}, { text: false, blocks: true });
    uit.push(...ocrRegels(data.blocks));
  }
  return uit.join("\n");
}

// --- Knoppen ---
const receptMeld = t => {
  $("receptMeld").textContent = t;
  $("receptMeld").hidden = !t;
};
async function receptLezen() {
  const tekst = $("bulkIn").value;
  if (!tekst.trim()) return receptMeld("Plak eerst een lijstje of recept, of kies een schermafdruk.");
  try {
    await ingLaden();
  } catch (e) {
    return receptMeld("De woordenlijst kon niet worden geladen. Probeer het opnieuw als je internet hebt.");
  }
  const producten = leesRecept(tekst);
  if (!producten.length) return receptMeld("Geen boodschappen gevonden in deze tekst.");
  receptMeld("");
  if (await inHuisTonen(producten)) {
    $("bulkIn").value = "";
    receptVak(false);
  }
}
async function receptFoto(bestanden) {
  if (!bestanden.length) return;
  $("receptFoto").disabled = $("cameraFoto").disabled = $("receptLees").disabled = true;
  receptMeld("Foto openen…");
  let tekst = null;
  try {
    tekst = await leesFotos(bestanden, receptMeld);
  } catch (e) {
    receptMeld(
      e && e.message === "beeld"
        ? "Deze foto kan niet worden geopend. Kies een schermafdruk of een jpg- of png-foto."
        : "Het lezen is niet gelukt. Controleer je internet en probeer het opnieuw, of plak de tekst zelf.",
    );
  }
  ocrStop(); // geeft het geheugen vrij
  $("receptFoto").disabled = $("cameraFoto").disabled = $("receptLees").disabled = false;
  if (tekst == null) return;
  if (!tekst) return receptMeld("Er is geen leesbare tekst gevonden. Een schermafdruk werkt beter dan een foto van papier.");
  // De tekst blijft in het vak staan, zodat je een leesfout kunt verbeteren.
  $("bulkIn").value = tekst;
  receptVak(true);
  await receptLezen();
}
function receptVak(open) {
  $("bulk").open = open;
  $("plakKnop").setAttribute("aria-expanded", open);
}
$("plakKnop").onclick = () => {
  receptVak(!$("bulk").open);
  if ($("bulk").open) $("bulkIn").focus();
};
// Staat het lezen van handschrift aan, dan gaat een foto van papier daarheen, na de melding. Anders leest het toestel hem zelf.
$("cameraFoto").onchange = e => {
  const f = e.target.files[0];
  e.target.value = "";
  if (f) HANDSCHRIFT ? handKies(f) : receptFoto([f]);
};
$("receptLees").onclick = receptLezen;
$("receptFoto").onchange = e => {
  const l = [...e.target.files];
  e.target.value = "";
  receptFoto(l);
};
