// Logboek voor Jelle en Martijn (logboek.html). Staat los van de app en deelt er geen code mee.
// Gegevens: data/logboek.json (door scripts/overzicht.py) en data/ontwerpen.json (met de hand).
"use strict";
const SLEUTEL = "aanbiedingenwijzer.logboek";
const NAMEN = ["Jelle", "Martijn"];
const EERST = 6; // zoveel wijzigingen meteen in beeld, de rest achter een knop
const veilig = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const dagVan = d => new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", weekday: "long", day: "numeric", month: "long" }).format(new Date(d));

// Wat er te zien is van één persoon. `sinds` is de laatste upload van de lezer.
function werkVan(wie, sinds, log, ontwerpen) {
  const van = l => l.filter(x => x.wie === wie);
  const live = van(log.live).map(x => ({ ...x, nieuw: !!sinds && x.op > sinds }));
  return { wie, live, nieuw: live.filter(x => x.nieuw).length, open: van(log.open), ontwerpen: van(ontwerpen) };
}

function dingHtml(x) {
  return `<li><details class="ding"><summary>${x.nieuw ? '<span class="nieuw">Nieuw</span>' : ""}<span>${veilig(x.titel)}</span></summary>
<div>${x.tekst !== x.titel ? `<p>${veilig(x.tekst)}</p>` : ""}<a href="${veilig(x.link)}" target="_blank" rel="noopener">Bekijk op GitHub</a></div></details></li>`;
}

function dagenHtml(live) {
  const dagen = [];
  for (const x of live) {
    const dag = dagVan(x.op);
    if (!dagen.length || dagen.at(-1).dag !== dag) dagen.push({ dag, l: [] });
    dagen.at(-1).l.push(x);
  }
  return dagen.map(d => `<h3>${veilig(d.dag)}</h3><ul>${d.l.map(dingHtml).join("")}</ul>`).join("");
}

function ontwerpHtml(o) {
  const beelden = (o.beelden || []).map(
    b => `<li><a href="${veilig(b.bestand)}" target="_blank" rel="noopener"><img src="${veilig(b.bestand)}" alt="Ontwerp ${veilig(b.naam)}" loading="lazy" width="900" height="${+b.hoogte || 476}">${veilig(b.naam)}</a></li>`,
  );
  return `<li class="ontwerp"><b>${veilig(o.titel)}</b><p><span class="status">${veilig(o.status)}</span>, ${veilig(dagVan(o.op + "T12:00:00Z"))}</p><p>${veilig(o.tekst)}</p>${beelden.length ? `<ul class="beelden">${beelden.join("")}</ul>` : ""}</li>`;
}

function werkHtml(w, alles) {
  const toon = alles ? w.live : w.live.slice(0, EERST);
  const rest = w.live.length - toon.length;
  return `<h2>Live gezet</h2>${w.live.length ? dagenHtml(toon) : '<p class="leeg">Nog niets.</p>'}
${rest ? `<button class="meer" type="button" data-meer>Toon nog ${rest} eerdere wijzigingen</button>` : ""}
<h2>Nog niet live</h2>${w.open.length ? `<ul>${w.open.map(dingHtml).join("")}</ul>` : '<p class="leeg">Er staat niets klaar.</p>'}
<h2>Ontwerpen</h2>${w.ontwerpen.length ? `<ul>${w.ontwerpen.map(ontwerpHtml).join("")}</ul>` : `<p class="leeg">Nog geen ontwerpen van ${veilig(w.wie)}.</p>`}`;
}

function logboekHtml(ik, log, ontwerpen, alles) {
  if (!NAMEN.includes(ik)) return '<p class="kort">Kies hierboven wie je bent. Dan zie je wat de ander heeft gedaan.</p>';
  const ander = NAMEN.find(n => n !== ik);
  const sinds = log.laatste[ik];
  const w = werkVan(ander, sinds, log, ontwerpen);
  const eigen = werkVan(ik, "", log, ontwerpen);
  const kort = w.nieuw
    ? `${ander} heeft ${w.nieuw} ${w.nieuw === 1 ? "ding" : "dingen"} live gezet sinds jouw laatste upload op ${dagVan(sinds)}.`
    : `Niets nieuws van ${ander} sinds jouw laatste upload op ${dagVan(sinds)}.`;
  return `<p class="kort">${veilig(kort)}</p>${werkHtml(w, alles)}
<details class="zelf"><summary>Wat jij zelf hebt gedaan</summary>${werkHtml(eigen, true)}</details>`;
}

async function start() {
  const vak = document.getElementById("inhoud");
  let ik = null;
  try {
    ik = localStorage.getItem(SLEUTEL);
  } catch (e) {}
  let log, ontwerpen;
  try {
    [log, ontwerpen] = await Promise.all(
      ["data/logboek.json", "data/ontwerpen.json"].map(async f => {
        const r = await fetch(f, { cache: "no-cache" });
        if (!r.ok) throw new Error(f);
        return r.json();
      }),
    );
  } catch (e) {
    vak.innerHTML = '<p class="kort">Het logboek laden lukt niet. Controleer je internet en open de pagina opnieuw.</p>';
    return;
  }
  const teken = alles => (vak.innerHTML = logboekHtml(ik, log, ontwerpen, alles));
  for (const r of document.querySelectorAll('input[name="ik"]')) {
    r.checked = r.value === ik;
    r.addEventListener("change", () => {
      ik = r.value;
      try {
        localStorage.setItem(SLEUTEL, ik);
      } catch (e) {}
      teken(false);
    });
  }
  vak.addEventListener("click", e => {
    if (e.target.closest("[data-meer]")) teken(true);
  });
  teken(false);
}
if (typeof document !== "undefined") start();
