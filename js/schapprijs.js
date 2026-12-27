// De gewone prijs van een product op je lijstje, als het bij die winkel niet in de actie is.
// Bronnen: data/producten.json (AH en Jumbo, elke dag) en data/schapprijzen.json (negen winkels, elke week).
// Weten we het niet zeker, dan staat er geen prijs. Prijzen uit het schap krijgen altijd "≈": het merk kan verschillen.
"use strict";
let schapprijsGevraagd = false;
let PRIJSTXT = new Map(); // per product de prijs in woorden, voor de melding na het toevoegen

async function schapprijsLaden() {
  if (SCHAPP || schapprijsGevraagd) return;
  schapprijsGevraagd = true;
  try {
    const r = await fetch("data/schapprijzen.json");
    if (!r.ok) throw 0;
    const d = await r.json();
    SCHAPP = SCHAPP || d;
    renderPlan();
  } catch (e) {
    schapprijsGevraagd = false; // geen bereik: bij de volgende keer opnieuw
  }
}

const PAKKET = /wereldgerecht|maaltijdpakket|kookpakket/; // "Wereldgerechten kipfilet" is geen kipfilet
const schapVorm = (ch, n, f, p) => ({ n, f, p, ch, w: CHM[ch] ? CHM[ch].n : ch, c: cls(n), k: norm(n + " " + f) });
// De gewone boodschap in de webwinkel van AH of Jumbo.
function webProduct(t, c) {
  const w = PROD && PROD.woorden && PROD.woorden[c];
  if (!w) return null;
  const b = bedoeld(t),
    k = norm(b.t),
    p = w[norm(t)] || w[k] || w[k.split(" ").map(stem).join(" ")];
  if (!p || !(p[3] > 0)) return null;
  const o = schapVorm(c, p[1], p[2] || "", p[3]);
  return !b.ok || b.ok(o) ? o : null;
}
const inhoudVan = (o, t) => hoeveel(`${o.n} ${norm(o.n).endsWith(norm(o.f)) ? "" : o.f}`, "", norm(bedoeld(t).t));
// Wat je bij winkel c gewoon betaalt voor één verpakking -> { n, f, p, ch } of null.
function schapProduct(t, c) {
  const web = webProduct(t, c);
  if (web) return web;
  const b = bedoeld(t),
    w = vergWoord(norm(t)) || vergWoord(b.t),
    l = ((w && SCHAPP.woorden[w][c]) || []).map(([n, f, p]) => schapVorm(c, n, f, p)).filter(o => !PAKKET.test(o.k) && (!b.ok || b.ok(o)));
  if (l.length < 2) return l[0] || null;
  // De lijst begint met de laagste kiloprijs, vaak een grote verpakking. Neem de maat die het dichtst bij de gewone ligt.
  const web2 = webProduct(t, "albert heijn") || webProduct(t, "jumbo"),
    m = web2 && inhoudVan(web2, t);
  if (!m) return l[0];
  const ver = o => {
    const x = inhoudVan(o, t);
    return x && x.u === m.u ? Math.round(Math.abs(Math.log(x.v / m.v)) * 4) : 99;
  };
  return l.map(o => ({ o, v: ver(o) })).sort((x, y) => x.v - y.v)[0].o;
}
// Van Lidl en een paar andere winkels zijn er geen gewone prijzen: dan de prijs van AH of Jumbo, met de naam erbij.
const richtProduct = (t, c) => schapProduct(t, c) || webProduct(t, "albert heijn") || webProduct(t, "jumbo");

// Is de actie echt voordeliger dan het gewone product? Per kilo, liter of stuk als we dat weten.
function actieLager(t, o, p) {
  if (!o.e.p || o.v) return false;
  const a = hoeveel(`${o.n} ${o.f}`, o.d, norm(bedoeld(t).t)),
    b = inhoudVan(p, t);
  return a && b && a.u === b.u ? perPrijs(o.e.p, a) < perPrijs(p.p, b) : o.e.p < p.p;
}
// De beste actie bij een andere winkel in de buurt, voor een product zonder actie in je plan.
function actieElders(x, c, p) {
  return Object.values(x.by)
    .filter(o => o.ch !== c && CHM[o.ch] && (p ? actieLager(x.it.t, o, p) : o.e.p))
    .sort((a, b) => kort(b, x.it.q) - kort(a, x.it.q))[0];
}
function gewoonHtml(it, c) {
  const p = richtProduct(it.t, c);
  return p ? `<b>≈ ${eur(r2(p.p * it.q))}</b>${p.ch !== c ? `<small>bij ${esc(CHM[p.ch].n)}</small>` : ""}` : "";
}
// Het prijsvak op het lijstje: de actieprijs, of de gewone prijs met een actie bij een andere winkel eronder.
function lijstPrijs(x, o, c) {
  const { t, q } = x.it;
  if (o) {
    const heeft = o.e.p || o.e.va != null || o.e.per,
      som = kost(o, q),
      bij = `in de aanbieding bij ${CHM[c].n}`;
    PRIJSTXT.set(norm(t), som.som != null ? `${bij} voor ${eur(som.som)}${som.pak > q ? ` (pak er ${som.pak})` : ""}` : `${bij}: ${o.d}`);
    return heeft ? priceHtml(o, q) : `<span class="stk">${esc(o.d)}</span>`;
  }
  const p = richtProduct(t, c),
    e = actieElders(x, c, p),
    k = e && kost(e, q);
  const woord = [p && `ongeveer ${eur(r2(p.p * q))} bij ${CHM[p.ch].n}`, e && `in de aanbieding bij ${CHM[e.ch].n} voor ${eur(k.som)}${k.pak > q ? ` (pak er ${k.pak})` : ""}`].filter(Boolean);
  if (woord.length) PRIJSTXT.set(norm(t), woord.join(", "));
  return gewoonHtml(x.it, c) + (e ? `<small>actie ${eur(k.som)}</small><small>bij ${esc(CHM[e.ch].n)}</small>${k.pak > q ? `<small>pak er ${k.pak}</small>` : ""}` : "");
}
