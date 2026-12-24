// Wat een actie kost en oplevert: de actietekst lezen (dealLezen), prijs en voordeel per stuk (est),
// en wat je echt betaalt en bespaart voor het aantal op je lijstje (kost, kort).
// Regel: liever geen of te weinig voordeel tonen dan te veel.
"use strict";
const bedrag = s => +String(s).replace(",", ".");

// n = zoveel stuks moet je pakken; pct = korting per stuk; af = euro korting; stuk = prijs per stuk;
// tweede = prijs van het tweede stuk; per = prijs per gewicht (geen prijs per stuk).
function dealLezen(tekst) {
  const d = tekst.toLowerCase();
  let m;
  if ((m = d.match(/^€?\s*(\d+[.,]\d{2})\s*per (?:1 )?(?:kilo|kg|liter)\b/))) return { n: 1, stuk: bedrag(m[1]) };
  if ((m = d.match(/^€?\s*(\d+[.,]\d{2})\s*(per (?:\d+ )?(?:gram|gr|g))\b/))) return { n: 1, per: [bedrag(m[1]), m[2]] };
  if ((m = d.match(/^(\d+\s*(?:gram|gr|g|kilo|kg|liter))\s+voor\s*€?\s*(\d+(?:[.,]\d+)?)/))) return { n: 1, per: [bedrag(m[2]), "per " + m[1]] };
  if ((m = d.match(/(\d+)\s*\+\s*(\d+)/))) return { n: +m[1] + +m[2], pct: +m[2] / (+m[1] + +m[2]) };
  if (/2e\s*gratis/.test(d)) return { n: 2, pct: 0.5 };
  if (/2e\s*halve/.test(d)) return { n: 2, pct: 0.25 };
  if ((m = d.match(/2e\s*(\d+)\s*%/))) return { n: 2, pct: +m[1] / 200 };
  if ((m = d.match(/2e\s*voor\s*€?\s*(\d+(?:[.,]\d+)?)/))) return { n: 2, tweede: bedrag(m[1]) };
  if ((m = d.match(/(\d+)\s*voor\s*€?\s*(\d+(?:[.,]\d+)?)/))) return { n: +m[1], stuk: bedrag(m[2]) / +m[1] };
  const n = +(d.match(/\b(?:per|bij|vanaf)\s*(\d+)\s*stuks/) || [0, 1])[1];
  if (/\btot\b.*%/.test(d)) return { n }; // "tot 25%": voor welk product die korting geldt, weten we niet
  if ((m = d.match(/(\d+)\s*%/))) return { n, pct: +m[1] / 100 };
  if ((m = d.match(/(\d+(?:[.,]\d{1,2})?)\s*(?:euro\s*)?korting/))) return { n, af: bedrag(m[1]) };
  if ((m = d.match(/(?:^|\s)voor\s*€?\s*(\d+(?:[.,]\d+)?)/))) return { n, stuk: bedrag(m[1]) };
  return { n };
}

// Alles wat de app over de prijs van een actie weet, per stuk:
// p actieprijs · o normale prijs · va laagste actieprijs als de producten verschillen · sav voordeel · n aantal voor de actie.
function est(o) {
  const g = dealLezen(o.d),
    naar = x => (g.pct ? x * (1 - g.pct) : g.af ? Math.max(0, x - g.af) : g.tweede != null ? Math.min(x, (x + g.tweede) / 2) : null),
    laag = o.r ? o.r[0] : null,
    p0 = g.stuk || o.p || null;
  if (g.per) return { p: null, o: null, va: null, pct: null, sav: 0, approx: false, eurOff: 0, n: 1, per: g.per };
  let p = p0,
    old = o.o || null,
    va = null,
    pct = g.pct || null,
    sav = 0;
  // De prijs van de winkel gaat voor; zelf rekenen we alleen precies na wat daar is afgerond.
  if (old && naar(old) != null && !g.stuk) p = o.p && Math.abs(o.p - naar(old)) > 0.0051 ? o.p : naar(old);
  if (p && !old && !laag && g.pct) old = p / (1 - g.pct);
  if (p && old && old <= p + 0.004) old = null;
  if (p && old) {
    sav = old - p;
    pct = sav / old;
  } else if (p) {
    sav = laag ? Math.max(0, laag - p) : 0;
    pct = laag ? sav / laag || null : null;
  } else if (laag && naar(laag) != null) {
    va = naar(laag);
    sav = laag - va;
    if (!pct) pct = sav / o.r[1]; // bij een vast bedrag korting telt het duurste product voor de volgorde
  } else sav = g.af || (g.pct ? g.pct * 2.5 : 0);
  return {
    p: p ? r2(p) : null,
    o: old ? r2(old) : null,
    va: va == null ? null : r2(va),
    pct,
    sav: r2(sav),
    approx: !(p && old) || !!o.v,
    eurOff: g.af || 0,
    n: g.n || 1,
    stuk: p,
  };
}
// Zonder prijs (een reeks waarvan de winkel geen prijzen geeft) schatten we het voordeel per stuk met
// het onderste kwartiel van de normale prijzen uit de folders in dezelfde categorie: liever te laag dan te hoog.
function fillBase(L) {
  const q1 = a => {
    a = [...a].sort((x, y) => x - y);
    return a[Math.floor((a.length - 1) / 4)];
  };
  const by = {},
    all = [];
  for (const o of L)
    if (o.o) {
      (by[o.c] = by[o.c] || []).push(o.o);
      all.push(o.o);
    }
  const fb = all.length >= 10 ? q1(all) : 2.5;
  for (const o of L)
    if (!o.e.p && o.e.va == null && o.e.pct && !o.e.eurOff) {
      const b = (by[o.c] || []).length >= 30 ? q1(by[o.c]) : fb;
      o.e.base = r2(b);
      o.e.sav = r2(o.e.pct * b);
    }
}

// Zoveel van de q stuks vallen onder de actie: bij 1+1 en 3 stuks zijn dat er 2.
const inActie = (o, q) => (o.e.n > 1 && q > o.e.n ? Math.floor(q / o.e.n) * o.e.n : q);
// Wat je bespaart op de q stuks die je nodig hebt.
const kort = (o, q) => r2(o.e.sav * inActie(o, q));
// Wat je bij de kassa betaalt. Heb je er minder nodig dan de actie vraagt, dan pak je er toch n: anders geldt hij niet.
// Wat boven een vol setje uitkomt, kost de normale prijs. Zonder actieprijs is er geen bedrag (null).
function kost(o, q) {
  const e = o.e,
    pak = Math.max(q, e.n || 1),
    vol = inActie(o, pak),
    rest = pak - vol,
    los = e.o || (o.r && o.r[1]) || null;
  if (!e.p) return { pak, som: null, normaal: null };
  return { pak, som: r2((e.stuk || e.p) * vol + (los || e.p) * rest), normaal: e.o ? r2(e.o * pak) : null, geschat: !!(rest && !e.o) };
}

// --- Tonen ---
const vanTot = r => `${eur(r[0])} tot ${eur(r[1])}`;
const bijvTekst = o => (o.v ? `<small>bijv. ${esc(o.v)}</small>` : "");
// Op je lijstje en in het plan: het bedrag voor het aantal dat je pakt.
function priceHtml(o, q) {
  const e = o.e,
    k = kost(o, q),
    pak = k.pak > q ? `<small class="pak">pak er ${k.pak}</small>` : "";
  if (k.som != null) return `${k.normaal ? `<s>${eur(k.normaal)}</s>` : ""}<b>${k.geschat ? "≈ " : ""}${eur(k.som)}</b>${pak}${bijvTekst(o)}`;
  if (e.per) return `<b>${eur(e.per[0])}</b><small>${esc(e.per[1])}</small>`;
  if (e.va != null) return `<small>vanaf</small> <b>${eur(r2(e.va * k.pak))}</b>${pak}`;
  return `<small>prijs verschilt per product</small>${pak}`;
}
// Bij de acties: de prijs van één stuk.
function stukHtml(o) {
  const e = o.e,
    bij = e.n > 1 ? `<small>per stuk bij ${e.n}</small>` : "",
    normaal = o.r ? `<small>normaal ${vanTot(o.r)}</small>` : "";
  if (e.p) return `<b class="price">${eur(e.p)}</b>${e.o ? `<s class="price">${/elders/.test(o.d) ? "elders " : ""}${eur(e.o)}</s>` : ""}${bij}${normaal}${bijvTekst(o)}`;
  if (e.per) return `<b class="price">${eur(e.per[0])}</b><small>${esc(e.per[1])}</small>`;
  if (e.va != null) return `<small>vanaf</small><b class="price">${eur(e.va)}</b>${bij}${normaal}`;
  return "Prijs verschilt per product";
}
// In lopende tekst.
const stukTekst = o =>
  o.e.p ? `${eur(o.e.p)} p.st.${o.v ? " (bijv. " + o.v + ")" : ""}` : o.e.per ? `${eur(o.e.per[0])} ${o.e.per[1]}` : o.e.va != null ? `vanaf ${eur(o.e.va)} p.st.` : "prijs verschilt per product";
