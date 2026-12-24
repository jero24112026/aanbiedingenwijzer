// Vakantiestand: je lijstje met de naam in het land waar je bent, wat erop lijkt of hoe je het zelf maakt.
// De woordenlijst (data/vakantie.json) en de acties (data/acties-<land>.json) laden pas als je een land kiest.
// Er gaat niets naar een server.
"use strict";
let VAK = null, // de woordenlijst
  VAKACT = {}, // per land: de acties van buitenlandse winkels, bijvoorbeeld { fr: [...] }
  vakFout = false;
const vakGelijk = (a, b) => a === b || stem(a) === b || a === stem(b) || stem(a) === stem(b);

// Zoekt het product bij een regel op het lijstje. Alle woorden van een synoniem moeten in de regel staan.
// Het langste synoniem wint; losse groente en fruit tellen lichter, want die staan vaak als smaak in een naam.
function vakZoek(tekst, producten) {
  const w = norm(tekst).split(" ").filter(Boolean);
  let best = null,
    score = 0;
  for (const p of producten)
    for (const s of p.s) {
      const k = norm(s);
      if (!k.split(" ").every(t => w.some(x => vakGelijk(x, t)))) continue;
      const v = k.length + (p.g === "agf" && !p.d ? 0 : 20);
      if (v > score) {
        best = p;
        score = v;
      }
    }
  return best;
}

// De naam in de winkel. "~" ervoor betekent: niet hetzelfde, maar het lijkt erop.
function vakNaam(p, land) {
  const n = p.n || {};
  // Een mengsel of gerecht zonder naam in dit land is er niet kant-en-klaar.
  const ruw = n[land] || (land === "be" && !p.d ? p.s[0] : "");
  if (!ruw) return null;
  let tekst = ruw.replace(/^~/, "");
  const frans = land === "be" && (n.bf || n.fr);
  if (frans) tekst += " · Frans: " + frans.replace(/^~/, "");
  return { tekst, lijkt: ruw[0] === "~" };
}
const vakTip = (p, land) => (p.t ? [p.t[land], p.t["*"]].filter(Boolean).join(" ") : "");
// De losse onderdelen om het zelf te maken of te snijden, met hun naam in het land.
const vakDelen = (p, land, producten) =>
  (p.d || []).map(([nl, hoeveel, hoe]) => {
    const q = vakZoek(nl, producten),
      n = q && vakNaam(q, land);
    return { nl, hoeveel, hoe, q, naam: n ? n.tekst : nl };
  });

// --- Acties van buitenlandse winkels koppelen aan de woordenlijst ---
const VAKSTOP = new Set("de des du d la le les l a au aux en et of".split(" "));
const vakKern = w => (w.length > 3 ? w.replace(/[sx]$/, "") : w); // enkelvoud, voor het Frans
const vakWoorden = t => norm(t.replace(/œ/gi, "oe").replace(/\([^)]*\)/g, " ")).split(" ").filter(w => w && !VAKSTOP.has(w)).map(vakKern);

// Zoekt bij welk product een actie hoort. Het eerste woord moet gelijk zijn ("Pommes" is geen
// "Cake aux pommes") en de langste naam wint ("Pommes de terre" is geen "Pommes").
function vakActieProduct(o, land) {
  const w = vakWoorden(o.n).filter(x => !/^\d+$/.test(x)),
    zin = w.join(" ");
  if ((VAK.landen[land].niet || []).some(t => zin.startsWith(vakWoorden(t).join(" ")))) return null;
  let best = null,
    lengte = 0;
  for (const p of VAK.producten)
    for (const naam of [...((p.n || {})[land] || "").replace(/^~/, "").split(" of "), ...((p.z || {})[land] || [])]) {
      const k = vakWoorden(naam),
        l = k.join("").length;
      if (l > lengte && k[0] === w[0] && k.every(x => w.includes(x))) {
        best = p;
        lengte = l;
      }
    }
  return best;
}
function vakActies(p, land) {
  return (VAKACT[land] || [])
    .filter(o => o.vp === p && o.b >= TODAY)
    .sort((a, b) => (a.a > TODAY) - (b.a > TODAY) || (a.p || 0) - (b.p || 0))
    .slice(0, 2);
}
const vakActieHtml = (p, land) =>
  vakActies(p, land)
    .map(o => `<br><span class="vakactie"><b>${esc(o.w)}</b>: ${esc(o.n)}${o.f ? ", " + esc(o.f) : ""} · ${esc(o.d)}${o.p ? " " + eur(o.p) : ""}${o.o ? ` <s>${eur(o.o)}</s>` : ""} · ${o.a > TODAY ? "vanaf " + esc(fdate(o.a)) + " " : ""}t/m ${esc(fdate(o.b))}</span>`)
    .join("");

const vakJson = url => fetch(url).then(r => (r.ok ? r.json() : Promise.reject()));
let vakBezig = false;
function vakLaden() {
  if (vakBezig) return;
  vakBezig = true;
  vakFout = false;
  const land = S.land;
  return (VAK ? Promise.resolve() : vakJson("data/vakantie.json").then(d => (VAK = d)))
    .then(() => {
      if (!VAK.landen[land] || !VAK.landen[land].acties) return;
      // Zonder acties werkt de vertaling gewoon door.
      return vakJson(`data/acties-${land}.json`)
        .catch(() => ({ offers: [] }))
        .then(d => (VAKACT[land] = d.offers.filter(o => !WUIT.has(norm(o.w + " " + VAK.landen[land].naam))).map(o => ({ ...o, vp: vakActieProduct(o, land) }))));
    })
    .catch(() => (vakFout = true))
    .then(() => {
      vakBezig = false;
      renderPlan();
    });
}

const vakVink = (key, titel, sub, dn) =>
  `<div class="row${dn[key] ? " dn" : ""}"><label class="ck"><input type="checkbox" data-k="${esc(key)}"${dn[key] ? " checked" : ""}><span><b>${titel}</b>${sub ? `<small>${sub}</small>` : ""}</span></label></div>`;

function vakRegel(it, p, land, dn) {
  const key = norm(it.t),
    aantal = it.q > 1 ? " × " + it.q : "";
  if (!p) return vakVink(key, esc(it.t) + aantal, "Nog geen vertaling bekend. Laat de verpakking of een foto zien in de winkel.", dn);
  const n = vakNaam(p, land),
    tip = vakTip(p, land),
    delen = vakDelen(p, land, VAK.producten);
  const nl = esc(it.t) + (norm(p.s[0]) !== key && !p.s.some(s => norm(s) === key) ? ` (gelezen als ${esc(p.s[0].toLowerCase())})` : "");
  let h = n
    ? vakVink(key, esc(n.tekst) + aantal, nl + (n.lijkt ? " · <em>lijkt erop</em>" : "") + (tip ? "<br>" + esc(tip) : "") + vakActieHtml(p, land), dn)
    : `<div class="row"><div><b>${nl}${aantal}</b><small class="vaksub">Niet kant-en-klaar te vinden. Dit heb je nodig om het zelf te maken.</small></div></div>`;
  if (delen.length)
    h += `<details class="vakzelf"${n ? "" : " open"}><summary>Zelf maken, voor ${esc(p.v)}${it.q > 1 ? " (je hebt er " + it.q + " nodig)" : ""}</summary>${delen
      .map(d => vakVink(key + "/" + norm(d.nl), esc(d.naam), `${esc(d.nl)}, ${esc(d.hoeveel)}${d.hoe ? " · " + esc(d.hoe) : ""}` + (d.q ? vakActieHtml(d.q, land) : ""), dn))
      .join("")}</details>`;
  return h;
}

// Tekent het lijstje voor het gekozen land. Geeft false als de app gewoon in Nederland staat.
function vakantiePlan(el) {
  document.body.classList.toggle("vak", !!S.land);
  if (!S.land) return false;
  const mist = VAK && VAK.landen[S.land] && VAK.landen[S.land].acties && !VAKACT[S.land];
  if (!VAK || mist) {
    el.innerHTML = `<h2>Vakantielijstje</h2>${vakFout ? '<p class="empty">De woordenlijst kon niet worden geladen. Kies het land opnieuw als je internet hebt.</p>' : mandjeHtml("Woordenlijst laden…")}`;
    if (!vakFout) vakLaden();
    return true;
  }
  const L = VAK.landen[S.land];
  if (!L) {
    S.land = "";
    return vakantiePlan(el);
  }
  const dn = S.done || {},
    RT = route();
  const rijen = S.list
    .map(it => {
      const p = vakZoek(it.t, VAK.producten);
      return { it, p, a: p ? p.g : aisle({ it }, null) };
    })
    .sort((x, y) => RT.indexOf(x.a) - RT.indexOf(y.a));
  const ix = COPY.length;
  COPY.push(
    rijen
      .map(({ it, p }) => {
        const n = p && vakNaam(p, S.land),
          delen = p && !n ? vakDelen(p, S.land, VAK.producten) : [];
        return `- ${n ? n.tekst + " (" + it.t + ")" : it.t}${it.q > 1 ? " × " + it.q : ""}` + delen.map(d => `\n  - ${d.naam} (${d.nl}), ${d.hoeveel}`).join("");
      })
      .join("\n"),
  );
  el.innerHTML =
    `<h2>Je lijstje in ${esc(L.naam)}</h2><p class="hint">Bovenaan staat wat je in de winkel zoekt, daaronder wat er op je lijstje staat. <button class="lbtn" data-nl>Terug naar Nederland</button></p>` +
    (rijen.length
      ? `<div class="store"><h3>${esc(L.taal)} <small>${rijen.length} ${rijen.length === 1 ? "product" : "producten"}</small></h3><div class="pk"><span></span><button class="cp" data-copy="${ix}">Kopieer lijst</button></div>${rijen
          .map(({ it, p, a }, i) => (i && rijen[i - 1].a === a ? "" : `<div class="aisle">${AIS[a]}</div>`) + vakRegel(it, p, S.land, dn))
          .join("")}</div><button class="lbtn" data-reset="1">Alle vinkjes weghalen</button><p class="hint">Allergie? Lees altijd het etiket: een vervanger kan andere ingrediënten hebben. De vertalingen zijn nog niet door een moedertaalspreker nagekeken.</p>`
      : '<p class="empty">Zet producten op je lijstje om ze te vertalen.</p>') +
    `<div class="sec"><h3>Waar is het meestal goedkoop</h3><p>${esc(L.uitleg)}</p><ul class="vakwinkels">${L.winkels.map(([n, t, url]) => `<li><div><b>${esc(n)}</b><small class="vaksub">${esc(t)}</small></div>${/^https:/.test(url || "") ? `<a class="cp" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Website van ${esc(n)}">${/^https:\/\/[^/]+\/$/.test(url) ? "Website" : "Acties"} ↗</a>` : ""}</li>`).join("")}</ul><p class="hint">Bron: ${esc(L.bron)}. ${L.acties ? "Acties van " + esc(L.acties) + " staan bij je producten; van de andere winkels kennen we de acties niet." : "Dit is een algemeen beeld; de acties van deze week kennen we hier nog niet."} De knoppen openen de website van de winkel, met hun eigen privacyregels. Het tabblad Acties gaat over Nederland.</p></div>`;
  el.querySelector("[data-nl]").onclick = () => landKiezen("");
  return true;
}

function landKiezen(land) {
  S.land = land;
  $("land").value = land;
  vakFout = false;
  save();
  renderPlan();
}
$("land").value = S.land || "";
$("land").onchange = () => landKiezen($("land").value);
