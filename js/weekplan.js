// Weekplanner: zeven dagen gerechten voorstellen op wens, tijd en budget, en de week op het lijstje zetten.
// De gerechten komen uit js/gerechten.js, de vraag "wat heb je al in huis" uit de boodschappen-pop-up.
"use strict";
const WP_TIJD = { weinig: "Weinig tijd", genoeg: "Genoeg tijd", niet: "Niet koken" };
const WP_BIJZONDER = { weinig: "Snel klaar", genoeg: "Uitgebreid, met soep vooraf", niet: "Niet koken" };
const WP_SNEL = 30, // minuten zelf bezig bij "weinig tijd"
  WP_SNEL_TOTAAL = 45, // inclusief garen: een stoofpot met weinig werk is niet snel klaar
  WP_SPELING = 1.15, // het budget is "ongeveer"
  WP_FEEST = 1.3; // op zondag en feestdagen; met de speling erbij is dat tot de helft meer
const WP_HOOFD = ["vlees", "kip", "vis", "vega"],
  WP_BASIS = ["aardappel", "pasta", "rijst", "noedels", "brood", "soep"];

// --- Datums, als tekst "jjjj-mm-dd" ---
const wpDatum = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
function wpPlus(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return wpDatum(y, m - 1, d + n);
}
const wpWeekdag = iso => new Date(iso + "T00:00:00Z").getUTCDay();
function wpFeestdag(iso) {
  const y = +iso.slice(0, 4);
  // Eerste paasdag, volgens de Gregoriaanse kalender.
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    h = (19 * a + b - (b >> 2) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30,
    l = (32 + 2 * (b % 4) + 2 * (c >> 2) - h - (c % 4)) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    s = h + l - 7 * m + 114;
  const pasen = wpDatum(y, Math.floor(s / 31) - 1, (s % 31) + 1);
  const koning = wpWeekdag(`${y}-04-27`) ? `${y}-04-27` : `${y}-04-26`;
  return (
    {
      [`${y}-01-01`]: "Nieuwjaarsdag",
      [`${y}-05-05`]: "Bevrijdingsdag",
      [wpPlus(pasen, 39)]: "Hemelvaartsdag",
      [pasen]: "Eerste paasdag",
      [wpPlus(pasen, 1)]: "Tweede paasdag",
      [wpPlus(pasen, 49)]: "Eerste pinksterdag",
      [wpPlus(pasen, 50)]: "Tweede pinksterdag",
      [koning]: "Koningsdag",
      [`${y}-12-25`]: "Eerste kerstdag",
      [`${y}-12-26`]: "Tweede kerstdag",
    }[iso] || ""
  );
}
// "", "zondag" of "feest", zoals gerechtenZoeken het verwacht.
const wpSoortDag = iso => (wpFeestdag(iso) ? "feest" : wpWeekdag(iso) === 0 ? "zondag" : "");

// Zeven lege dagen vanaf een datum. Dagen die al in het plan stonden, blijven zoals ze waren.
function wpDagen(vanaf, oud = []) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = wpPlus(vanaf, i);
    const wd = wpWeekdag(d);
    return oud.find(x => x.d === d) || { d, tijd: wd === 0 || wd === 6 || wpFeestdag(d) ? "genoeg" : "weinig" };
  });
}

// "2x vis, pasta en iets met aardappelen" wordt ["vis", "vis", "pasta", "iets met aardappelen"].
// Zonder komma's blijft "zalm en spinazie" één wens.
function wpWensen(tekst) {
  const uit = [];
  let delen = String(tekst || "").split(/[,;\n]+/);
  if (delen.length > 1) delen = delen.flatMap(d => d.split(/\s+en\s+/i));
  for (const deel of delen) {
    const m = deel.trim().match(/^(?:(\d)\s*(?:x|×|keer)\s+)?(?:en\s+)?(.*)$/i);
    if (m[2]) for (let i = 0; i < Math.max(1, +m[1] || 1); i++) uit.push(m[2].trim());
  }
  return uit;
}

// --- Gerechten kiezen. `zoek` is gerechtenZoeken; als argument, zodat het los te testen is. ---
function wpKandidaten(zoek, W, dag, wens, niet, zaad) {
  const pp = W.budget > 0 ? (W.budget / W.personen) * WP_SPELING : 0,
    snel = dag.tijd === "weinig",
    bijz = snel ? "" : wpSoortDag(dag.d);
  const vraag = { wens, dag: bijz, soort: "", niet, aantal: 60, zaad };
  if (snel) vraag.maxMin = WP_SNEL;
  const goed = g => !niet.includes(g.id) && (!snel || (g.totaal || g.min) <= WP_SNEL_TOTAAL);
  if (!pp) return { lijst: zoek(vraag).filter(goed), duur: false };
  const lijst = zoek({ ...vraag, maxPrijs: r2(bijz ? pp * WP_FEEST : pp) }).filter(goed);
  if (lijst.length) return { lijst, duur: false };
  // Past er niets binnen het budget, dan het goedkoopste, met een melding erbij.
  return { lijst: zoek(vraag).filter(goed).sort((a, b) => a.prijs - b.prijs).slice(0, 5), duur: true };
}

// Het beste gerecht dat ook afwisselt met de dagen ernaast en de rest van de week.
function wpAfwisselend(lijst, i, gekozen) {
  const heeftTag = (g, t) => (g.tags || []).includes(t);
  const straf = g => {
    let s = 0;
    for (const t of [...WP_HOOFD, ...WP_BASIS]) {
      if (!heeftTag(g, t)) continue;
      for (const j of [i - 1, i + 1]) if (gekozen[j] && heeftTag(gekozen[j], t)) s += 5;
      const n = gekozen.filter((x, j) => x && j !== i && heeftTag(x, t)).length;
      if (n >= 2) s += 8 * (n - 1);
      if (t === "soep" && n) s += 15; // één keer soep als maaltijd, tenzij erom gevraagd is
    }
    // Niet twee keer dezelfde hoofdmoot of groente in de week (de delen van een samengesteld gerecht).
    const delen = g.bron ? g.bron.delen : [];
    gekozen.forEach((x, j) => {
      if (x && x.bron && j !== i) delen.forEach((deel, n) => (s += deel === x.bron.delen[n] ? 6 : 0));
    });
    return s;
  };
  let best = null,
    min = Infinity;
  lijst.forEach((g, k) => {
    const s = k + straf(g);
    if (s < min) [best, min] = [g, s];
  });
  return best;
}

// Vult de dagen uit `welke` (nummers). Geeft de wensen terug die nergens pasten.
function wpVullen(W, welke, zoek, gerecht, zaad) {
  const gekozen = W.dagen.map((d, i) => (d.id && d.tijd !== "niet" && !welke.includes(i) ? gerecht(d.id) : null));
  const niet = () => W.dagen.flatMap(d => [d.id, d.soep]).filter(Boolean);
  const oud = [];
  for (const i of welke) {
    const d = W.dagen[i];
    if (d.id) oud.push(d.id); // een nieuw voorstel is echt iets anders
    for (const k of ["id", "ant", "soep", "soepAnt", "wens", "duur"]) delete d[k];
  }
  const open = welke.filter(i => W.dagen[i].tijd !== "niet");
  const zet = (i, g, wens, duur) => {
    Object.assign(W.dagen[i], { id: g.id, ant: {}, wens, duur });
    gekozen[i] = g;
    open.splice(open.indexOf(i), 1);
  };
  const zoekDag = (i, wens) => {
    const z = `${zaad}|${W.dagen[i].d}|${wens}`;
    const eerst = wpKandidaten(zoek, W, W.dagen[i], wens, [...niet(), ...oud], z);
    return eerst.lijst.length && !eerst.duur ? eerst : wpKandidaten(zoek, W, W.dagen[i], wens, niet(), z);
  };
  // Eerst de wensen die op de minste dagen passen. Wensen die al op een blijvende dag staan, tellen als vervuld.
  const over = wpWensen(W.wens);
  for (const d of W.dagen) {
    const k = d.wens && d.id && d.tijd !== "niet" ? over.indexOf(d.wens) : -1;
    if (k >= 0) over.splice(k, 1);
  }
  const gemist = [];
  while (over.length) {
    const opties = over.map(w => open.map(i => ({ i, ...zoekDag(i, w) })).filter(o => o.lijst.length));
    let k = 0;
    opties.forEach((o, j) => {
      const goed = x => x.filter(y => !y.duur).length;
      if (goed(o) < goed(opties[k])) k = j;
    });
    const wens = over.splice(k, 1)[0];
    let beste = null;
    for (const o of opties[k]) {
      const g = wpAfwisselend(o.lijst, o.i, gekozen);
      // Liever binnen budget, op een gewone dag, en niet naast een andere wens.
      const s =
        (o.duur ? 100 : 0) +
        (wpSoortDag(W.dagen[o.i].d) ? 2 : 0) +
        [o.i - 1, o.i + 1].filter(j => gekozen[j]).length +
        rnd(`${zaad}|${wens}|${o.i}`);
      if (!beste || s < beste.s) beste = { s, g, i: o.i, duur: o.duur };
    }
    if (beste) zet(beste.i, beste.g, wens, beste.duur);
    else gemist.push(wens);
  }
  for (const i of [...open]) {
    const r = zoekDag(i, "");
    const g = wpAfwisselend(r.lijst, i, gekozen);
    if (g) zet(i, g, "", r.duur);
  }
  // Zondag of feestdag met genoeg tijd: soep vooraf, behalve als het gerecht zelf al soep is.
  for (const i of welke) {
    const d = W.dagen[i];
    if (!d.id || d.tijd !== "genoeg" || !wpSoortDag(d.d) || (gekozen[i].tags || []).includes("soep")) continue;
    const s = zoek({ wens: "", dag: "", soort: "soep", niet: niet(), aantal: 10, zaad: `${zaad}|${d.d}|soep` })
      .find(g => !WP_BASIS.some(t => t !== "soep" && (g.tags || []).includes(t))); // geen ramen vooraf
    if (s) Object.assign(d, { soep: s.id, soepAnt: {} });
  }
  return gemist;
}

// --- Bewaren ---
const WP = Object.assign({ wens: "", personen: 2, budget: 12, dagen: [] }, lees("weekplan", {}));
let wpGemist = [],
  wpBezig = false;
if (!WP.dagen.length || WP.dagen[WP.dagen.length - 1].d < TODAY) WP.dagen = wpDagen(TODAY);
const wpBewaar = () => {
  bewaar("weekplan", WP);
  naWeek();
};
const wpKlaar = () => WP.dagen.some(d => d.id);
// De gerechten van een dag, met de gekozen antwoorden en voor het juiste aantal personen.
const wpGerechten = d =>
  d.tijd === "niet"
    ? []
    : [
        [d.soep, d.soepAnt, 0.5], // vooraf: een halve portie
        [d.id, d.ant, 1],
      ]
        .filter(x => GERECHT(x[0]))
        .map(([id, ant, deel]) => {
          const g = gerechtMet(id, ant || {}, WP.personen * deel);
          return { ...g, kosten: g.prijs * WP.personen * deel };
        });
const wpSleutel = d => JSON.stringify([d.id, d.ant, d.soep, d.soepAnt, WP.personen]);
// Dagen die nog gekookt worden en niet al zo op het lijstje staan.
const wpTeDoen = () => WP.dagen.filter(d => d.id && d.tijd !== "niet" && d.d >= TODAY && d.op !== wpSleutel(d));

// Haalt het gerecht van een dag. Geeft terug hoe je dat ongedaan maakt.
function wpDagLeeg(d) {
  const oud = { ...d };
  for (const k of ["id", "ant", "soep", "soepAnt", "op", "wens", "duur", "vast"]) delete d[k];
  return () => {
    Object.assign(d, oud);
    wpBewaar();
    wpTekenen();
  };
}
// Waar heb je zin in? Aantikken zet het woord bij de wensen voor de week, nog een keer haalt het eraf.
const WP_ZIN = ["Stamppot", "Italiaans", "Mexicaans", "Aziatisch", "Hollands", "Frans", "Soep", "Vis", "Vegetarisch"];
const wpZinAan = z => wpWensen(WP.wens).some(w => norm(w) === norm(z));
function wpZin(z) {
  const los = wpWensen(WP.wens);
  WP.wens = (wpZinAan(z) ? los.filter(w => norm(w) !== norm(z)) : [...los, z.toLowerCase()]).join(", ");
}
const wpZinHtml = () => `<div class="fl" role="group" aria-label="Waar heb je zin in?">${WP_ZIN.map((z, i) => `<button type="button" class="chip" data-wpa="zin|${i}" aria-pressed="${wpZinAan(z)}">${z}</button>`).join("")}</div>`;

// --- Tekenen ---
function wpVragen(i, id, ant, wat) {
  const g = GERECHT(id);
  return ((g && g.vragen) || [])
    .map(
      v =>
        `<label>${esc(v.vraag)}<select data-wpv="${i}|${wat}|${esc(v.id)}">${v.opties.map(o => `<option value="${esc(o.id)}"${(ant || {})[v.id] === o.id ? " selected" : ""}>${esc(o.naam)}</option>`).join("")}</select></label>`,
    )
    .join("");
}
const wpGekozen = d =>
  [
    [d.soep, d.soepAnt],
    [d.id, d.ant],
  ].flatMap(([id, ant]) =>
    ((GERECHT(id) || {}).vragen || []).map(v => (v.opties.find(o => o.id === (ant || {})[v.id]) || v.opties[0]).naam.toLowerCase()),
  );
let wpVorm = false; // staan de wensen open?
let wpOpen = new Set(); // dagen waarvan de keuzes openstaan
function wpDagHtml(d, i) {
  const feest = wpFeestdag(d.d),
    bijz = wpSoortDag(d.d),
    keuzes = bijz ? WP_BIJZONDER : WP_TIJD,
    gs = wpGerechten(d),
    voorbij = d.d < TODAY;
  const naam = fdate(d.d);
  let h = `<li class="wpdag${d.d === TODAY && gs.length ? " nu" : ""}" id="wpdag${i}"><div class="wpkop"><b>${esc(naam)}${feest ? ` <span class="stk">${esc(feest)}</span>` : ""}</b><select data-wpt="${i}" aria-label="Tijd om te koken op ${esc(naam)}">${Object.entries(keuzes).map(([k, t]) => `<option value="${k}"${d.tijd === k ? " selected" : ""}>${t}</option>`).join("")}</select></div>`;
  if (gs.length) {
    const prijs = gs.reduce((s, g) => s + g.kosten, 0);
    h += gs
      .map((g, k) => {
        const soep = gs.length > 1 && k === 0;
        return `<div class="wpger">${gerechtTeken(g.naam)}<div>${soep ? "<small>Vooraf</small>" : ""}<b>${esc(g.naam)}</b><small>${g.min} min bezig${g.totaal > g.min ? `, na ${g.totaal} min klaar` : ""}</small></div></div>`;
      })
      .join("");
    // De keuzes staan ingeklapt, met wat er nu gekozen is: anders wordt de week heel lang op een telefoon.
    const vragen = (d.soep ? wpVragen(i, d.soep, d.soepAnt, "soepAnt") : "") + wpVragen(i, d.id, d.ant, "ant");
    if (vragen) h += `<details data-wpo="${d.d}"${wpOpen.has(d.d) ? " open" : ""}><summary>Keuzes: ${esc(wpGekozen(d).join(", "))}</summary>${vragen}</details>`;
    h += `<p class="hint">Ongeveer ${eur(r2(prijs))} samen${d.duur ? ". Binnen je budget paste niets, dit is het goedkoopste" : ""}${d.wens ? `. Voor je wens: ${esc(d.wens)}` : ""}.</p>`;
    if (!voorbij)
      h += `<div class="knoppen"><button class="cp" data-wpa="ander|${i}">Ander gerecht</button>${gs.length > 1 ? `<button class="cp" data-wpa="soepweg|${i}">Zonder soep</button>` : ""}<button class="cp" data-wpa="vast|${i}" aria-pressed="${!!d.vast}">${d.vast ? "✓ Blijft staan" : "Houden"}</button></div>`;
  } else if (wpKlaar() && d.tijd !== "niet" && !voorbij)
    h += `<p class="hint">Geen passend gerecht gevonden.</p><button class="cp" data-wpa="ander|${i}">Opnieuw zoeken</button>`;
  return h + "</li>";
}
// Eén dag als rij; tikken opent de dag (js/dagkeuze.js).
function wpRijHtml(d, i) {
  const [dag, nr] = [fdate(d.d).slice(0, 2), +d.d.slice(8)],
    gs = wpGerechten(d),
    g = gs[gs.length - 1],
    klas = d.d < TODAY ? "voorbij" : g ? "" : "leeg";
  const tekst = g
    ? `<b>${esc(g.naam)}</b><small>${gs.length > 1 ? "Met soep vooraf, " : ""}${gerTijd(g.totaal)}, ${g.pakje ? "met pakje" : "zelf gemaakt"}, ${eur(g.prijs)} p.p.</small>`
    : `<b>${d.tijd === "niet" ? "Niet koken" : "Kies een gerecht"}</b>`;
  return `<li><button data-wpa="toon|${i}" class="${klas}"><i>${dag}<br>${nr}</i><span>${tekst}</span>${g ? gerechtTeken(g.naam) : '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'}</button>${g && d.d >= TODAY ? `<button class="wis" data-wpa="dagleeg|${i}" aria-label="Haal ${esc(g.naam)} van ${esc(fdate(d.d))}">×</button>` : ""}</li>`;
}
function wpTekenen() {
  const el = $("weekplan");
  if (!el) return;
  const vorm = el.querySelector(".wpinst");
  wpVorm = !!(vorm && vorm.open);
  wpOpen = new Set([...$("dagInhoud").querySelectorAll("details[data-wpo][open]")].map(x => x.dataset.wpo));
  const maandag = wpPlus(TODAY, (8 - wpWeekdag(TODAY)) % 7 || 7),
    begin = WP.dagen[0].d;
  const starts = [...new Set([begin, TODAY, wpPlus(TODAY, 1), maandag])].sort();
  const koken = WP.dagen.filter(d => wpGerechten(d).length),
    som = koken.reduce((s, d) => s + wpGerechten(d).reduce((t, g) => t + g.kosten, 0), 0),
    nieuw = wpTeDoen().length;
  el.innerHTML =
    `<h2>Wat eten we?</h2><p class="wpsub"><span>Voor ${WP.personen} ${WP.personen === 1 ? "persoon" : "personen"}</span>${wpKlaar() ? '<button class="lbtn" data-wpa="maak">Nieuw voorstel</button>' : ""}</p>` +
    (wpKlaar() ? "" : '<p class="wpzin"><b>Waar heb je zin in?</b> Kies wat je deze week wilt eten, of laat het aan ons over.</p>' + wpZinHtml() + '<button class="start" data-wpa="maak">Stel mijn week voor</button>') +
    (wpGemist.length ? `<p class="kaartmeld" role="status">Dit paste niet in je week: ${esc(wpGemist.join(", "))}. Kies op een dag meer tijd, of verhoog je budget.</p>` : "") +
    agendaKaart() +
    `<ul class="wprijen">${WP.dagen.map(wpRijHtml).join("")}</ul>` +
    (koken.length
      ? (nieuw
          ? `<div class="naarvak"><button class="start naar" data-wpa="lijst">Zet ${nieuw === koken.length ? "de week" : nieuw === 1 ? "1 nieuwe dag" : nieuw + " nieuwe dagen"} op mijn lijstje</button></div>`
          : '<p class="kaartmeld">Deze week staat op je lijstje.</p><button class="lbtn" data-wpa="weer">Nog een keer op mijn lijstje zetten</button>') +
        `<p><b>${koken.length} ${koken.length === 1 ? "dag" : "dagen"} koken, ongeveer ${eur(r2(som))}</b><br><small>Gemiddeld ${eur(r2(som / koken.length))} per dag. Prijzen zijn schattingen, zonder aanbiedingen.</small></p>` +
        '<p><button class="lbtn" data-wpa="wis">Week leegmaken</button></p>'
      : "") +
    `<details class="wpinst"${wpVorm ? " open" : ""}><summary>Wensen, personen en budget</summary><div class="wpform"><label class="breed">Wat wil je deze week eten?<input id="wpWens" value="${esc(WP.wens)}" placeholder="bijv. 2x vis, pasta, iets met aardappelen" autocomplete="off"></label><label>Personen<select id="wpPers">${$("gerPers").innerHTML}</select></label><label>Budget per dag, ongeveer (€)<input id="wpBud" type="number" inputmode="decimal" min="0" max="200" step="1" value="${WP.budget || ""}" placeholder="geen"></label><label>Vanaf<select id="wpVan">${starts.map(s => `<option value="${s}"${s === begin ? " selected" : ""}>${s === TODAY ? "vandaag" : esc(fdate(s))}</option>`).join("")}</select></label></div>` +
    (wpKlaar() ? wpZinHtml() : "") +
    `<p class="hint">Zet een komma tussen je wensen; de overige dagen vult de app gevarieerd aan. Het budget geldt voor iedereen samen. Op zondag en feestdagen mag het hoofdgerecht tot de helft duurder zijn.</p></details>`;
  el.querySelector("#wpPers").value = WP.personen;
  dagTekenen(); // staat er een dag open, dan verandert die mee
}

// --- Knoppen ---
const wpZaad = () => String(Date.now());
function wpVoorstel(welke) {
  wpGemist = wpVullen(WP, welke, gerechtenZoeken, GERECHT, wpZaad());
  // "Mager gehakt" in de wens beantwoordt de vraag al.
  for (const i of welke) if (WP.dagen[i].wens && WP.dagen[i].id) WP.dagen[i].ant = gerechtBegin(WP.dagen[i].id, WP.dagen[i].wens);
  if (S.maak === "pakje" && pakjeMag())
    for (const i of welke) {
      const g = GERECHT(WP.dagen[i].id);
      if (g && g.bron.pk) WP.dagen[i].ant = { ...WP.dagen[i].ant, pk: "pakje" };
    }
  wpBewaar();
  wpTekenen();
}
// Na een ander dieet: wat niet meer past en nog niet op het lijstje staat, krijgt een ander gerecht.
const dieetWeek = () =>
  gerechtenLaden()
    .then(() => {
      const weg = wpVrij().filter(i => WP.dagen[i].id && !WP.dagen[i].op && !dieetOk(GERECHT(WP.dagen[i].id)));
      if (weg.length) wpVoorstel(weg);
    })
    .catch(() => {});
const wpVrij = () => WP.dagen.map((d, i) => i).filter(i => !WP.dagen[i].vast && WP.dagen[i].d >= TODAY);
function wpOpLijst() {
  const dagen = wpTeDoen();
  // Brood bij de soep vooraf hoeft niet als het hoofdgerecht die dag ook brood heeft.
  const brood = r => /stokbrood/.test(r);
  const regels = dagen.flatMap(d => {
    const [een, twee] = wpGerechten(d).map(g => g.ingredienten);
    return !twee ? een : [...(twee.some(brood) ? een.filter(r => !brood(r)) : een), ...twee];
  });
  inHuisVragen(
    regels,
    {
      titel: "Boodschappen voor je week",
      klaar: () => {
        for (const d of dagen) {
          d.op = wpSleutel(d);
          if (d.soep) gerechtOnthoud(d.soep, d.soepAnt || {}, true);
          gerechtOnthoud(d.id, d.ant || {}, true);
        }
        wpBewaar();
        wpTekenen();
      },
    },
  );
}
function wpKnop(actie, i) {
  const d = WP.dagen[i];
  if (actie === "maak") return wpVoorstel(wpVrij());
  if (actie === "ander") {
    delete d.vast;
    return wpVoorstel([i]);
  }
  if (actie === "toon") return dagOpen(i);
  if (actie === "agenda") return agendaOpen();
  if (actie === "lijst") return wpOpLijst();
  if (actie === "weer") {
    // Bijvoorbeeld na het leegmaken van het lijstje.
    for (const x of WP.dagen) delete x.op;
    wpBewaar();
    wpTekenen();
    return wpOpLijst();
  }
  if (actie === "zin") wpZin(WP_ZIN[i]);
  if (actie === "dagleeg") {
    const naam = GERECHT(d.id).naam,
      op = d.op;
    toast(naam + " is uit je week gehaald" + (op ? ". De boodschappen staan nog op je lijstje" : ""), wpDagLeeg(d));
  }
  if (actie === "vast") d.vast = !d.vast;
  if (actie === "soepweg") {
    delete d.soep;
    delete d.soepAnt;
  }
  if (actie === "wis") {
    const oud = WP.dagen;
    WP.dagen = wpDagen(oud[0].d < TODAY ? TODAY : oud[0].d);
    wpGemist = [];
    toast("Week leeggemaakt", () => {
      WP.dagen = oud;
      wpBewaar();
      wpTekenen();
    });
  }
  wpBewaar();
  wpTekenen();
}
function wpWijzig(el) {
  if (el.id === "wpWens") WP.wens = el.value.trim();
  else if (el.id === "wpPers") {
    WP.personen = GERO.personen = +el.value; // hetzelfde aantal als bij "Wat eten we?"
    $("gerPers").value = el.value;
    gerBewaar();
    if (GERD) renderEten();
  } else if (el.id === "wpBud") WP.budget = Math.min(200, Math.max(0, +el.value || 0));
  else if (el.id === "wpVan") WP.dagen = wpDagen(el.value, WP.dagen);
  else if (el.dataset.wpt) {
    const i = +el.dataset.wpt;
    WP.dagen[i].tijd = el.value;
    // Is de week al voorgesteld, dan past alleen deze dag zich aan.
    if (wpKlaar() && el.value !== "niet") {
      delete WP.dagen[i].vast;
      return wpVoorstel([i]);
    }
  } else if (el.dataset.wpv) {
    const [i, wat, vraag] = el.dataset.wpv.split("|");
    const d = WP.dagen[+i];
    d[wat] = { ...d[wat], [vraag]: el.value };
  } else return;
  wpBewaar();
  // De wens tekent niet opnieuw: anders verdwijnt de knop onder de vinger van wie er meteen op tikt.
  if (el.id === "wpWens") return;
  const { id } = el,
    { wpv } = el.dataset;
  wpTekenen();
  // Opnieuw getekend: zet de focus terug op hetzelfde veld.
  const terug = $(DK ? "dagInhoud" : "weekplan").querySelector(id ? "#" + id : `[data-wpv="${wpv}"]`);
  if (terug) terug.focus({ preventScroll: true });
}
async function weekplanStart() {
  const el = $("weekplan");
  if (!el || wpBezig) return;
  wpBezig = true;
  try {
    await gerechtenLaden();
  } catch (e) {
    wpBezig = false;
    el.innerHTML = '<h2>Weekplanner</h2><p class="empty">De gerechten konden niet worden geladen. Open dit tabblad straks nog een keer.</p>';
    return;
  }
  el.addEventListener("click", e => {
    const b = e.target.closest("[data-wpa]");
    if (!b) return;
    const [actie, i] = b.dataset.wpa.split("|");
    wpKnop(actie, +i);
    // Opnieuw getekend: zet de focus terug, zodat je verder kunt kiezen.
    const zelfde = actie === "zin" ? b.dataset.wpa : actie === "dagleeg" ? "toon|" + i : "",
      terug = zelfde && el.querySelector(`[data-wpa="${zelfde}"]`);
    if (terug) terug.focus({ preventScroll: true });
  });
  el.addEventListener("change", e => wpWijzig(e.target));
  WP.personen = GERO.personen;
  $("gerPers").addEventListener("change", () => {
    WP.personen = +$("gerPers").value;
    wpBewaar();
    wpTekenen();
  });
  wpTekenen();
}
