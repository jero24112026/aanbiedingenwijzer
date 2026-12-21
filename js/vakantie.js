// Vakantiestand: je lijstje met de naam in het land waar je bent, wat erop lijkt of hoe je het zelf maakt.
// De woordenlijst (data/vakantie.json) laadt pas als je een land kiest. Er gaat niets naar een server.
"use strict";
let VAK = null, // de woordenlijst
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
    return { nl, hoeveel, hoe, naam: n ? n.tekst : nl };
  });

function vakLaden() {
  vakFout = false;
  return fetch("data/vakantie.json")
    .then(r => (r.ok ? r.json() : Promise.reject()))
    .then(d => (VAK = d))
    .catch(() => (vakFout = true))
    .then(() => renderPlan());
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
    ? vakVink(key, esc(n.tekst) + aantal, nl + (n.lijkt ? " · <em>lijkt erop</em>" : "") + (tip ? "<br>" + esc(tip) : ""), dn)
    : `<div class="row"><div><b>${nl}${aantal}</b><small class="vaksub">Niet kant-en-klaar te vinden. Dit heb je nodig om het zelf te maken.</small></div></div>`;
  if (delen.length)
    h += `<details class="vakzelf"${n ? "" : " open"}><summary>Zelf maken, voor ${esc(p.v)}${it.q > 1 ? " (je hebt er " + it.q + " nodig)" : ""}</summary>${delen
      .map(d => vakVink(key + "/" + norm(d.nl), esc(d.naam), `${esc(d.nl)}, ${esc(d.hoeveel)}${d.hoe ? " · " + esc(d.hoe) : ""}`, dn))
      .join("")}</details>`;
  return h;
}

// Tekent het lijstje voor het gekozen land. Geeft false als de app gewoon in Nederland staat.
function vakantiePlan(el) {
  document.body.classList.toggle("vak", !!S.land);
  if (!S.land) return false;
  if (!VAK) {
    el.innerHTML = `<h2>Vakantielijstje</h2><p class="empty">${vakFout ? "De woordenlijst kon niet worden geladen. Kies het land opnieuw als je internet hebt." : "Woordenlijst laden…"}</p>`;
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
    `<div class="sec"><h3>Waar is het meestal goedkoop</h3><p>${esc(L.uitleg)}</p><ul class="vakwinkels">${L.winkels.map(([n, t]) => `<li><b>${esc(n)}</b><span>${esc(t)}</span></li>`).join("")}</ul><p class="hint">Bron: ${esc(L.bron)}. Dit is een algemeen beeld; de acties van deze week kennen we hier nog niet. De tabbladen Acties en Winkels gaan over Nederland.</p></div>`;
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
