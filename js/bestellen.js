// Online bestellen: het lijstje als gevuld winkelmandje bij AH of Jumbo, met een geschat totaal.
// De app stuurt zelf niets. Pas als de gebruiker op de link tikt, opent de webwinkel met de productnummers.
"use strict";
// kosten: laagste en hoogste bezorgkosten (Jumbo noemt geen bedrag: null); min: minimale bestelling.
const WEBWINKELS = {
  "albert heijn": {
    kosten: [1.95, 7.95],
    min: 50,
    minTxt: "ongeveer € 50",
    link: r => "https://www.ah.nl/mijnlijst/add-multiple?" + r.map(x => `p=${x.id}:${x.q}`).join("&"),
    zoek: t => "https://www.ah.nl/zoeken?query=" + encodeURIComponent(t),
  },
  jumbo: {
    kosten: null,
    min: 50,
    minTxt: "€ 50 of € 70, afhankelijk van je postcode",
    link: r =>
      "https://www.jumbo.com/mandje/?add=" +
      encodeURIComponent(JSON.stringify(r.map(x => ({ sku: x.id, quantity: x.q })))),
    zoek: t => "https://www.jumbo.com/producten/?searchTerms=" + encodeURIComponent(t),
  },
};
let PROD = null; // data/producten.json, pas geladen bij het openen
let BW = ""; // de gekozen webwinkel
const BUIT = new Set(); // uitgevinkte regels (genormaliseerde tekst)

// Wat je betaalt voor q stuks: de actie telt pas als je er genoeg koopt.
function betaal(q, normaal, o) {
  const vol = normaal * q;
  if (!o) return vol;
  const d = o.d.toLowerCase(),
    getal = s => +s.replace(",", ".");
  let m;
  if ((m = d.match(/(\d+)\s*\+\s*(\d+)\s*gratis/))) {
    const koop = +m[1],
      set = koop + +m[2];
    return normaal * (Math.floor(q / set) * koop + Math.min(q % set, koop));
  }
  if (/2e\s*gratis/.test(d)) return normaal * Math.ceil(q / 2);
  if (/2e\s*halve/.test(d)) return vol - Math.floor(q / 2) * normaal * 0.5;
  if ((m = d.match(/2e\s*(\d+)\s*%/))) return vol - (Math.floor(q / 2) * normaal * +m[1]) / 100;
  if ((m = d.match(/(\d+)\s*voor\s*€?\s*(\d+(?:[.,]\d+)?)/))) {
    const n = +m[1];
    return Math.min(vol, Math.floor(q / n) * getal(m[2]) + (q % n) * normaal);
  }
  if ((m = d.match(/^voor\s*€?\s*(\d+(?:[.,]\d+)?)/))) return Math.min(vol, getal(m[1]) * q);
  if ((m = d.match(/^(\d+)\s*%\s*korting/))) return vol * (1 - +m[1] / 100);
  if ((m = d.match(/^€\s*(\d+(?:[.,]\d+)?)\s*korting/))) return Math.max(0, vol - getal(m[1]) * q);
  if (o.p && /^actieprijs/.test(d)) return Math.min(vol, o.p * q);
  return vol; // onbekende actie: liever te hoog geschat dan te laag
}

// Het product bij een regel van het lijstje: eerst een passende actie, dan de gewone boodschap.
function bestelProduct(it, winkel, acties) {
  const b = bedoeld(it.t),
    t = norm(b.t),
    tk = t.split(" ").filter(Boolean);
  const actie = o => PROD.acties[`${o.w}|${o.n}|${o.f}`.toLowerCase()];
  const maak = (p, o) => ({ id: p[0], n: p[1], f: p[2], prijs: p[3], o });
  // Precies deze actie gekozen (uit de suggesties of met "+ Op mijn lijstje").
  const zelf = acties.find(o => norm(o.n) === norm(it.t) && actie(o));
  if (zelf) return maak(actie(zelf), zelf);
  const w = PROD.woorden[winkel] || {};
  const schap = w[norm(it.t)] || w[t] || w[tk.map(stem).join(" ")],
    gewoon = schap && (!b.ok || b.ok({ n: schap[1], f: schap[2] || "" })) ? schap : null;
  if (gewoon) {
    // Hoort de gewone boodschap bij een actie, dan telt die mee in de prijs.
    const o = acties.find(x => (actie(x) || [])[0] === gewoon[0]);
    return maak(gewoon, o);
  }
  const passend = acties
    .filter(o => actie(o) && tk.length && mq(tk, o) === 3 && hoortBij(it.t, o))
    .sort((a, b) => b.e.sav - a.e.sav)[0];
  if (passend) return maak(actie(passend), passend);
  // "Biologische halfvolle melk" -> "halfvolle melk": de langste bekende boodschap aan het eind.
  for (let i = 1; i < tk.length; i++) {
    const p = w[tk.slice(i).join(" ")];
    if (p && (!b.ok || b.ok({ n: p[1], f: p[2] || "" }))) return maak(p);
  }
  return null;
}

// Alle regels, het geschatte totaal en de link voor één webwinkel.
function bestelling(winkel) {
  const W = WEBWINKELS[winkel],
    acties = OFF.filter(o => isNow(o) && o.ch === winkel);
  const regels = S.list.map(it => {
    const p = bestelProduct(it, winkel, acties),
      q = Math.min(it.q, 99);
    return { t: it.t, q, uit: BUIT.has(norm(it.t)), ...p, som: p ? r2(betaal(q, p.prijs, p.o)) : 0 };
  });
  // Twee regels met hetzelfde product worden één regel in het mandje.
  const mand = new Map();
  for (const r of regels)
    if (r.id && !r.uit) mand.set(r.id, { id: r.id, q: (mand.has(r.id) ? mand.get(r.id).q : 0) + r.q });
  const som = r2(regels.reduce((a, r) => a + (r.uit ? 0 : r.som), 0));
  return {
    regels,
    som,
    aantal: mand.size,
    mist: regels.filter(r => !r.id).length,
    totaal: W.kosten && W.kosten.map(k => r2(som + k)),
    teWeinig: som < W.min,
    link: mand.size ? W.link([...mand.values()]) : "",
  };
}

function renderBestel() {
  const W = WEBWINKELS[BW],
    B = bestelling(BW),
    naam = esc(CHM[BW].n),
    uit = 'target="_blank" rel="noopener noreferrer"';
  const kies = Object.keys(WEBWINKELS)
    .map(w => `<button class="chip" data-bw="${w}" aria-pressed="${w === BW}">${esc(CHM[w].n)}</button>`)
    .join("");
  const regels = B.regels
    .map((r, i) =>
      r.id
        ? `<li><label class="ck"><input type="checkbox" data-bi="${i}" ${r.uit ? "" : "checked"}><span><b>${esc(r.t)} × ${r.q}</b><small>${esc(r.n)}${r.f && !r.n.includes(r.f) ? " · " + esc(r.f) : ""}${r.o ? ` · <span class="stk">${esc(r.o.d)}</span>` : ""}</small></span></label><span class="price">${eur(r.som)}</span></li>`
        : `<li class="mist"><span><b>${esc(r.t)} × ${r.q}</b><small>Geen product gevonden, telt niet mee</small></span><a href="${esc(W.zoek(r.t))}" ${uit}>Zoek zelf</a></li>`,
    )
    .join("");
  const totaal = B.totaal
    ? `<div><dt>Bezorgen</dt><dd>${eur(W.kosten[0])} tot ${eur(W.kosten[1])}</dd></div><div class="tot"><dt>Geschat totaal</dt><dd>${eur(B.totaal[0])} tot ${eur(B.totaal[1])}</dd></div>`
    : `<div><dt>Bezorgen</dt><dd>verschilt per moment</dd></div><div class="tot"><dt>Geschat totaal</dt><dd>${eur(B.som)} + bezorgkosten</dd></div>`;
  $("bestelInhoud").innerHTML =
    `<h2>Online bestellen</h2><div class="fl">${kies}</div><ul class="best-l">${regels}</ul>` +
    `<dl class="best-t"><div><dt>Producten</dt><dd>≈ ${eur(B.som)}</dd></div>${totaal}</dl>` +
    (B.mist ? `<p class="hint">${B.mist} ${B.mist === 1 ? "product telt" : "producten tellen"} niet mee in deze schatting.</p>` : "") +
    (B.teWeinig ? `<p class="best-min">Minimale bestelling bij ${naam}: ${W.minTxt}. Je zit daar waarschijnlijk nog onder.</p>` : "") +
    (B.link
      ? `<a class="start best-go" href="${esc(B.link)}" ${uit}>Zet ${B.aantal} ${B.aantal === 1 ? "product" : "producten"} in mijn mandje</a>`
      : "") +
    `<p class="hint">Je gaat naar de website van ${naam}. Die krijgt alleen de productnummers en aantallen. Controleer daar je mandje, kies een bezorgmoment en betaal. Acties en prijzen kunnen op je bezorgdag anders zijn.</p>`;
}

async function bestelOpen() {
  if (!PROD) {
    mandjeStart("Producten ophalen…");
    try {
      const r = await fetch("data/producten.json");
      if (!r.ok) throw 0;
      PROD = await r.json();
      mandjeWeg();
    } catch (e) {
      mandjeWeg();
      toast("De producten konden niet worden geladen");
      return;
    }
  }
  BUIT.clear();
  if (!WEBWINKELS[BW]) BW = S.vast.find(c => WEBWINKELS[c]) || Object.keys(WEBWINKELS)[0];
  renderBestel();
  $("bestelDlg").showModal();
}
$("bestelKnop").onclick = bestelOpen;
$("bestelSluit").onclick = () => $("bestelDlg").close();
$("bestelInhoud").addEventListener("click", e => {
  const b = e.target.closest("[data-bw]");
  if (!b) return;
  BW = b.dataset.bw;
  renderBestel();
});
$("bestelInhoud").addEventListener("change", e => {
  const i = e.target.dataset.bi;
  if (i == null) return;
  const t = norm(S.list[+i].t);
  if (e.target.checked) BUIT.delete(t);
  else BUIT.add(t);
  renderBestel();
  $("bestelInhoud").querySelector(`[data-bi="${i}"]`).focus();
});
