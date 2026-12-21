// Producten zoeken in de acties en het voordeel van een actie schatten.
"use strict";
const isNow = o => o.a <= TODAY && TODAY <= o.b,
  isSoon = o => o.a > TODAY;
const stem = t => (t.length > 4 ? t.replace(/(en|s|e)$/, "") : t);
const BRANDW = /^(melkunie|melkan|kaasland)/;
function wq(t, ws) {
  let b = 0;
  for (const w of ws) {
    if (w === t || w === stem(t) || stem(w) === t) return 3;
    if (w.endsWith(t) && t.length >= 3) b = Math.max(b, 2);
    else if (w.startsWith(t) && !BRANDW.test(w)) b = Math.max(b, 1);
  }
  return b;
}
function mq(tk, o) {
  o.ws = o.ws || o.k.split(" ");
  let q = 3;
  for (const t of tk) {
    const v = wq(t, o.ws);
    if (!v) return 0;
    q = Math.min(q, v);
  }
  return q;
}
function matches(txt, pool) {
  const tk = norm(txt).split(" ").filter(Boolean);
  if (!tk.length) return [];
  const r = [];
  let best = 0;
  for (const o of pool) {
    const q = mq(tk, o);
    if (q) {
      r.push([o, q]);
      best = Math.max(best, q);
    }
  }
  return r.filter(x => x[1] === best || x[1] >= 2).map(x => x[0]);
}

const HUIS = /^(ah|jumbo|plus|1 de beste|hoogvliet|g woon|deka|poiesz|kruidvat|etos|da|lidl|aldi)\b/;
function est(o) {
  let p = o.p,
    old = o.o,
    pct = null,
    m,
    eurOff = 0;
  const d = o.d.toLowerCase();
  if (!(p && old && old > p)) {
    if ((m = d.match(/(\d+)\s*\+\s*(\d+)/))) pct = +m[2] / (+m[1] + +m[2]);
    else if (/2e\s*gratis/.test(d)) pct = 0.5;
    else if (/2e\s*halve/.test(d)) pct = 0.25;
    else if ((m = d.match(/€\s*(\d+)(?:[,.](\d{2}))?\s*korting/))) {
      eurOff = +m[1] + (m[2] ? +("0." + m[2]) : 0);
      if (o.o) pct = eurOff / o.o;
    } else if ((m = d.match(/(\d+)\s*%/))) pct = +m[1] / 100;
    if (!p && (m = d.match(/(\d+)\s*voor\s*(\d+)(?:[,.](\d{1,2}))?/)))
      p = (+m[2] + (m[3] ? +("0." + m[3].padEnd(2, "0")) : 0)) / +m[1];
    else if (!p && (m = d.match(/(?:^|\s)voor\s*(\d+)[,.](\d{2})/))) p = +(m[1] + "." + m[2]);
    if (p && pct && !old) old = r2(p / (1 - pct));
  }
  if (p && old && old > p) pct = 1 - p / old;
  const sav = p && old ? old - p : eurOff ? eurOff : pct ? pct * 2.5 : 0;
  return { p: p ? r2(p) : null, o: old ? r2(old) : null, pct, sav: r2(sav), approx: !(p && old), eurOff };
}
// Zonder prijs (vaak acties op een hele reeks, "Alle Axe") schatten we het voordeel per stuk met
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
    if (!o.e.p && o.e.pct && !o.e.eurOff) {
      const b = (by[o.c] || []).length >= 30 ? q1(by[o.c]) : fb;
      o.e.base = r2(b);
      o.e.sav = r2(o.e.pct * b);
    }
}
