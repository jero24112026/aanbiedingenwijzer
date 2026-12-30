// Eén dag van het weekmenu: een gerecht kiezen (soort, met of zonder pakje, eerder gegeten) of zelf samenstellen.
// De gerechten staan in js/gerechten.js, de week in js/weekplan.js.
"use strict";
const KEUKENS = { "": "Alles", nl: "Hollands", stamppot: "Stamppot", it: "Italiaans", az: "Aziatisch", me: "Mexicaans", fr: "Frans", soep: "Soep", vega: "Vegetarisch" };
let DK = null; // de open dag: { i, wijze, keuken, zoek, maak, soorten, keuze, uitklap, laatWeg, aantal }

// --- Acties bij producten ---
// De beste actie van nu voor een product, bij een winkel waar je plan mee rekent.
function besteActie(t) {
  const N = planWinkels(),
    dag = planDag();
  return zoekActies("eten" + Object.keys(N).sort().join(), dag, t, () => OFF.filter(o => geldtOp(o, dag) && o.ch in N)).reduce(
    (a, o) => (!a || o.e.sav > a.e.sav ? o : a),
    null,
  );
}
// Het goedkoopste product zonder actie bij die winkels, vaak het huismerk. Per kilo of stuk als we dat weten.
function besteGewoon(t) {
  if (!SCHAPP) return null;
  // Onthouden zolang de dag openstaat: elke tik tekent alle producten opnieuw.
  const al = DK && (DK.gewoon = DK.gewoon || new Map());
  if (al && al.has(t)) return al.get(t);
  const l = Object.keys(planWinkels())
      .map(c => schapProduct(t, c))
      .filter(p => p && dieetTekst(p.n))
      .map(p => ({ p, m: inhoudVan(p, t) })),
    tel = u => l.filter(x => x.m && x.m.u === u).length,
    u = ["g", "ml", "st"].sort((a, b) => tel(b) - tel(a))[0],
    goed = l.filter(x => x.m && x.m.u === u),
    prijs = x => (goed.length ? perPrijs(x.p.p, x.m) : x.p.p);
  const uit = ((goed.length ? goed : l).sort((a, b) => prijs(a) - prijs(b))[0] || { p: null }).p;
  if (al) al.set(t, uit);
  return uit;
}
// Wat er boven een gewone prijs naast een actie staat, of "" als de actie voordeliger is.
// "Goedkoper" alleen als we van allebei weten hoeveel erin zit: een zak en een los stuk zijn niet te vergelijken.
function gewoonKop(t, a, p) {
  const ap = a.e.p || a.e.va;
  if (!ap) return "Zonder actie";
  const x = a.e.p && !a.v ? hoeveel(`${a.n} ${a.f}`, a.d, norm(bedoeld(t).t)) : null,
    y = inhoudVan(p, t);
  if (!x || !y || x.u !== y.u) return p.p < ap ? "Zonder actie" : "";
  if (perPrijs(p.p, y) >= perPrijs(ap, x)) return "";
  return p.p < ap ? "Goedkoper zonder actie" : `Per ${perNaam(x.u, t)} goedkoper, zonder actie`;
}
function actieDeel(M) {
  if (!ING) return null;
  const p = ingredientenNaarProducten(M.ingredienten).filter(x => x.zeker && !x.voorraad);
  return p.length ? { n: p.filter(x => besteActie(x.t)).length, van: p.length } : null;
}

// --- Openen en tekenen ---
async function dagOpen(i) {
  const d = WP.dagen[i];
  if (!d) return;
  try {
    await gerechtenLaden();
    await schapprijsLaden(); // voor het huismerk naast de actie
    await ingLaden().catch(() => {}); // alleen voor het aantal acties
  } catch (e) {
    return toast("De gerechten konden niet worden geladen");
  }
  const eigen = eigenLees(d.id);
  DK = {
    i,
    wijze: eigen ? "zelf" : "kies",
    keuken: "",
    zoek: "",
    maak: (d.ant || {}).pk === "pakje" || (eigen && eigen.maak === "pakje") ? "pakje" : d.id ? "zelf" : pakjeMag() && S.maak === "pakje" ? "pakje" : "zelf",
    soorten: eigen ? eigen.delen.map(x => x[0]) : samenSoorten().filter(s => ["aardappel", "vlees", "groente"].includes(s)),
    keuze: eigen ? Object.fromEntries(eigen.delen) : {},
    uitklap: "",
    laatWeg: !!(eigen && !eigen.bij),
    aantal: 8,
  };
  dagTekenen();
  if (!$("dagDlg").open) $("dagDlg").showModal();
}
const dkKnop = (actie, t, aan, klas = "chip") => `<button type="button" class="${klas}" data-dk="${esc(actie)}" aria-pressed="${!!aan}">${esc(t)}</button>`;
const dkAnt = g => ({ ...gerechtBegin(g.id, gerVerbeter(DK.zoek)), ...(DK.maak === "pakje" && g.bron.pk && pakjeMag() ? { pk: "pakje" } : {}) });
const wekenGeleden = d => {
  const n = Math.round((datumVan(TODAY) - datumVan(d)) / 6048e5);
  return n < 1 ? "deze week" : n === 1 ? "1 week geleden" : n + " weken geleden";
};
// Wat je eerder koos en nu niet in de week staat, langst geleden eerst.
function eerderGegeten() {
  const inWeek = new Set(WP.dagen.map(d => d.id));
  return gerechtHistorie()
    .filter(h => h.k && !inWeek.has(h.id) && h.d <= dagPlus(TODAY, -7) && dieetOk(GERECHT(h.id)) && gerechtKeuken(GERECHT(h.id), DK.keuken))
    .sort((a, b) => (a.d < b.d ? -1 : 1))
    .slice(0, 8);
}
function dkZoeken(aantal) {
  // Wie zelf zoekt, ziet alles: ook wat al in de week staat of eerder gegeten is.
  const wens = gerVerbeter(DK.zoek),
    niet = wens.trim() ? [] : [...WP.dagen.map(d => d.id), ...eerderGegeten().map(h => h.id)].filter(Boolean),
    vraag = { wens, keuken: DK.keuken, dag: wpSoortDag(WP.dagen[DK.i].d), niet, aantal, zaad: WP.dagen[DK.i].d };
  let L = gerechtenZoeken(vraag);
  // Niets met alles erin: dan wat het meeste ervan heeft.
  if (!L.length && wens.trim()) L = gerechtenZoeken({ ...vraag, deels: true });
  // Met een pakje: gerechten waar een pakje voor is eerst.
  return DK.maak === "pakje" ? L.sort((a, b) => !!b.bron.pk - !!a.bron.pk) : L;
}
const dkMist = g => gerWensen(gerVerbeter(DK.zoek)).wel.filter(t => !gerWoord(g, t));
function dkKies() {
  return (
    `<div class="dkmaak">${pakjeMag() ? dkKnop("maak|zelf", "Alles zelf maken", DK.maak === "zelf") + dkKnop("maak|pakje", "Met een pakje", DK.maak === "pakje") : ""}</div>` +
    `<input type="search" id="dkZoek" class="gerwens" value="${esc(DK.zoek)}" placeholder="Bijv. aardappel, rookworst, andijvie" autocomplete="off" enterkeyhint="search" aria-label="Zoek op gerecht of ingrediënt">` +
    `<div class="fl dkrij">${Object.entries(KEUKENS).map(([k, n]) => dkKnop("keuken|" + k, n, DK.keuken === k)).join("")}</div><div id="dkUit">${dkUit()}</div>`
  );
}
// Alles onder de zoekbalk; tijdens het typen verandert alleen dit deel.
function dkUit() {
  const kaart = (id, ant, extra) => {
    const M = gerechtMet(id, ant, WP.personen),
      a = actieDeel(M);
    return { M, act: a && a.n ? `<em>${a.n} van ${a.van} in de actie</em>` : "", extra };
  };
  const zoekt = !!gerVerbeter(DK.zoek).trim(),
    eerder = zoekt ? [] : eerderGegeten(),
    L = dkZoeken(DK.aantal),
    deels = zoekt && L.length && L.every(g => dkMist(g).length);
  return (
    (zoekt ? "" : `<div class="dkidee"><div class="dkkop"><span><b>Geen inspiratie?</b>${eerder.length ? "Dit aten jullie al even niet." : DK.keuken ? "Wij kiezen uit deze soort: " + KEUKENS[DK.keuken] + "." : "Wij kiezen iets wat bij je week past."}</span>${dkKnop("verras", "Kies voor mij", false, "start")}</div>` +
    (eerder.length
      ? `<div class="dkeerder">${eerder
          .map(h => {
            const { M, act } = kaart(h.id, h.a);
            return `<button type="button" data-dk="eerder|${esc(h.id)}">${gerechtTeken(M.naam)}<b>${esc(M.naam)}</b><small>${wekenGeleden(h.d)}${act ? "<br>" + act : ""}</small></button>`;
          })
          .join("")}</div>`
      : "") +
    "</div>") +
    `<h3 role="status">${deels ? "Geen gerecht met alles erin. Dit komt het dichtst in de buurt" : zoekt && L.length ? "Gevonden gerechten" : eerder.length ? "Andere gerechten" : "Gerechten"}</h3>` +
    (L.length
      ? `<ul class="dklijst">${L.map(g => {
          const { M, act } = kaart(g.id, dkAnt(g)),
            mist = deels ? dkMist(g) : [];
          return `<li><button type="button" data-dk="gerecht|${esc(g.id)}">${gerechtTeken(M.naam)}<span><b>${esc(M.naam)}</b><small>${gerTijd(M.totaal)}, ± ${eur(M.prijs)} p.p.${M.pakje ? ", met pakje" : ""}${mist.length ? `<br>Zonder ${esc(mist.join(" en "))}` : ""}</small>${act}</span></button></li>`;
        }).join("")}</ul>${L.length >= DK.aantal ? '<button type="button" class="more" data-dk="meer">Meer gerechten</button>' : ""}`
      : zoekt
        ? `<p class="empty">Niets gevonden${DK.keuken ? " bij " + KEUKENS[DK.keuken] + ". Kies Alles, of" : "."} ${DK.keuken ? "zoek" : "Zoek"} op een ander ingrediënt.</p>`
        : '<p class="empty">Hier hebben we nog geen gerecht voor dat bij jullie past. Kies een andere soort.</p>')
  );
}

// --- Zelf samenstellen ---
const samenSoorten = () => Object.keys(GERD.samen).filter(s => samenOpties(s).length);
const samenOpties = s => GERD.samen[s].o.filter(o => dieetRegel(o.x, s));
// Wat je koos, of anders het product met de beste actie.
function samenKeuze(s) {
  const l = samenOpties(s);
  return l.find(o => o.t === DK.keuze[s]) || l.reduce((a, o) => (((besteActie(o.t) || { e: { sav: 0 } }).e.sav > (besteActie(a.t) || { e: { sav: 0 } }).e.sav ? o : a)), l[0]);
}
const samenBij = () => GERD.erbij.find(b => b.bij.some(x => x.split("+").every(s => DK.soorten.includes(s))));
function samenId() {
  const bij = samenBij(),
    delen = samenSoorten().filter(s => DK.soorten.includes(s)).map(s => s + ":" + samenKeuze(s).t);
  return delen.length ? ["eigen", delen.join("+"), bij && !DK.laatWeg ? bij.i : "", DK.maak].join("|") : "";
}
function dkRegel(o) {
  const a = besteActie(o.t),
    p = besteGewoon(o.t),
    kop = a && p ? gewoonKop(o.t, a, p) : "",
    winkel = c => `<span class="wchip" style="${wstijl(c)}">${esc(CHM[c].n)}</span>`,
    gewoon = q => `<small>${esc(q.n)}${q.f && !norm(q.n).endsWith(norm(q.f)) ? ", " + esc(q.f) : ""}${HUIS.test(norm(q.n)) ? " (huismerk)" : ""}</small>`;
  // Geen actie: de voordeligste gewone prijs. Wel een actie: die prijs erbij als hij lager is, of als de actieprijs onbekend is.
  const rij = `${teken(o.t, a)}<span><b>${esc(o.t[0].toUpperCase() + o.t.slice(1))}</b>${a ? `${winkel(a.ch)} <span class="stk">${esc(a.d)}</span><small>${esc(actieNaam(a))}</small>` : p ? `${winkel(p.ch)} <small>Geen actie</small>${gewoon(p)}` : "<small>Nu geen actie</small>"}</span><span class="dkprijs price">${a && (a.e.p || a.e.va != null) ? priceHtml(a, 1) : !a && p ? `<b>≈ ${eur(p.p)}</b>` : ""}</span>`;
  return rij + (kop ? `<span class="dkgewoon"><span><b>${kop}</b>${winkel(p.ch)}${gewoon(p)}</span><span class="dkprijs price"><b>≈ ${eur(p.p)}</b></span></span>` : "");
}
function dkZelf() {
  const soorten = samenSoorten(),
    gekozen = soorten.filter(s => DK.soorten.includes(s)),
    bij = samenBij(),
    g = GERECHT(samenId());
  return (
    `<p class="hint">Wat wil je eten? Kies er een of meer.</p><div class="fl">${soorten.map(s => dkKnop("soort|" + s, GERD.samen[s].n, gekozen.includes(s))).join("")}</div>` +
    gekozen
      .map(s => {
        const nu = samenKeuze(s),
          open = DK.uitklap === s,
          rest = samenOpties(s).filter(o => o !== nu);
        return `<div class="dkdeel"><div class="dkkop"><b>${esc(GERD.samen[s].n)}</b>${rest.length ? `<button type="button" class="lbtn" data-dk="uitklap|${s}" aria-expanded="${open}">${open ? "Sluiten" : "Iets anders"}</button>` : ""}</div><div class="dkregel">${dkRegel(nu)}</div>${open ? rest.map(o => `<button type="button" class="dkregel" data-dk="product|${s}:${esc(o.t)}">${dkRegel(o)}</button>`).join("") : ""}</div>`;
      })
      .join("") +
    (bij
      ? `<div class="dkidee dkbij">${pakjeMag() ? `<div class="dkmaak">${dkKnop("maak|zelf", "Zelf maken", DK.maak === "zelf")}${dkKnop("maak|pakje", "Met een pakje", DK.maak === "pakje")}</div>` : ""}<div class="dkkop"><span${DK.laatWeg ? ' class="uit"' : ""}><b>${esc(bij.n)}</b>${esc(eigenBij(bij, DK.maak).join(", "))}</span><button type="button" class="lbtn" data-dk="weg">${DK.laatWeg ? "Toch erbij" : "Heb ik al"}</button></div></div>`
      : "") +
    (g ? `<div class="dkvoet"><button type="button" class="start" data-dk="zet">Zet op mijn lijstje</button><button type="button" class="lbtn" data-dk="alleen">Alleen in mijn weekmenu</button></div>` : "")
  );
}
function dagTekenen() {
  if (!DK) return;
  const d = WP.dagen[DK.i],
    voorbij = d.d < TODAY,
    feest = wpFeestdag(d.d),
    hoog = $("dagDlg").scrollTop;
  $("dagTitel").textContent = (d.id ? "" : "Gerecht voor ") + fdate(d.d) + (feest ? ", " + feest : "");
  $("dagInhoud").innerHTML =
    `<ul class="wpdagen">${wpDagHtml(d, DK.i)}</ul>${d.id && d.tijd !== "niet" ? '<button type="button" class="lbtn" data-dk="recept">Bekijk het recept</button><button type="button" class="lbtn" data-dk="leeg">Haal van deze dag af</button>' : ""}` +
    (voorbij || d.tijd === "niet"
      ? ""
      : `${d.id ? "<h3>Toch iets anders?</h3>" : ""}<div class="dktabs">${dkKnop("wijze|kies", "Kies een gerecht", DK.wijze === "kies")}${dkKnop("wijze|zelf", "Zelf samenstellen", DK.wijze === "zelf")}</div>${DK.wijze === "zelf" ? dkZelf() : dkKies()}`);
  $("dagDlg").scrollTop = hoog;
}

// --- Knoppen ---
// Zet een gerecht op de dag. Het blijft staan als je daarna de rest van de week laat vullen.
function dagZet(id, ant) {
  const d = WP.dagen[DK.i],
    oud = { ...d };
  for (const k of ["soep", "soepAnt", "op", "wens", "duur"]) delete d[k];
  Object.assign(d, { id, ant, vast: true });
  dagSluit();
  wpBewaar();
  wpTekenen();
  return () => {
    for (const k of Object.keys(d)) delete d[k];
    Object.assign(d, oud);
    wpBewaar();
    wpTekenen();
  };
}
function dagSluit() {
  DK = null;
  if ($("dagDlg").open) $("dagDlg").close();
}
function dagKnop(actie, arg = "") {
  const d = WP.dagen[DK.i];
  if (actie === "wijze" || actie === "keuken" || actie === "maak") {
    DK[actie] = arg;
    DK.aantal = 8;
  } else if (actie === "meer") DK.aantal += 8;
  else if (actie === "gerecht") return void dagZet(arg, dkAnt(GERECHT(arg)));
  else if (actie === "eerder") return void dagZet(arg, { ...(gerechtHistorie().find(h => h.id === arg) || {}).a });
  else if (actie === "verras") {
    // Wat het langst geleden is en de meeste acties heeft; anders het voorstel met de meeste acties.
    const eerder = DK.zoek.trim() ? [] : eerderGegeten(),
      L = eerder.length ? eerder.map(h => [h.id, h.a]) : dkZoeken(8).map(g => [g.id, dkAnt(g)]),
      deel = ([id, a]) => {
        const x = actieDeel(gerechtMet(id, a, WP.personen));
        return x ? x.n / x.van : 0;
      };
    if (!L.length) return toast("Geen passend gerecht gevonden");
    const [id, a] = L.reduce((x, y) => (deel(y) > deel(x) ? y : x));
    const terug = dagZet(id, { ...a });
    return toast(GERECHT(id).naam + " staat in je week", terug);
  } else if (actie === "soort") {
    DK.soorten = DK.soorten.includes(arg) ? DK.soorten.filter(s => s !== arg) : [...DK.soorten, arg];
    DK.uitklap = "";
  } else if (actie === "uitklap") DK.uitklap = DK.uitklap === arg ? "" : arg;
  else if (actie === "product") {
    const [s, t] = arg.split(":");
    DK.keuze[s] = t;
    DK.uitklap = "";
  } else if (actie === "weg") DK.laatWeg = !DK.laatWeg;
  else if (actie === "zet" || actie === "alleen") {
    const id = samenId(),
      M = gerechtMet(id, {}, WP.personen);
    dagZet(id, {});
    if (actie === "alleen") return;
    if (!ING) return toast("De boodschappen konden niet worden geladen. Gebruik later de knop onder je week");
    ihToevoegen(ingredientenNaarProducten(M.ingredienten));
    d.op = wpSleutel(d);
    gerechtOnthoud(id, {}, true);
    wpBewaar();
    return wpTekenen();
  } else if (actie === "recept") {
    gerOpen = { id: d.id, a: { ...d.ant } };
    renderGerecht();
    return $("gerechtDlg").showModal();
  } else if (actie === "leeg") {
    wpDagLeeg(d);
    wpBewaar();
    wpTekenen();
  }
  dagTekenen();
}
$("dagInhoud").addEventListener("click", e => {
  const b = e.target.closest("[data-dk],[data-wpa]");
  if (!b || !DK) return;
  const s = b.dataset.dk || b.dataset.wpa,
    p = s.indexOf("|"),
    actie = p < 0 ? s : s.slice(0, p),
    arg = p < 0 ? "" : s.slice(p + 1);
  if (b.dataset.wpa) return wpKnop(actie, +arg);
  dagKnop(actie, arg);
  const zelfde = DK && [...$("dagInhoud").querySelectorAll("[data-dk]")].find(x => x.dataset.dk === s);
  if (zelfde) zelfde.focus({ preventScroll: true });
});
$("dagInhoud").addEventListener("input", e => {
  if (!DK || e.target.id !== "dkZoek") return;
  DK.zoek = e.target.value;
  DK.aantal = 8;
  $("dagInhoud").querySelector("#dkUit").innerHTML = dkUit();
});
$("dagInhoud").addEventListener("change", e => DK && wpWijzig(e.target));
$("dagSluit").onclick = dagSluit;
$("dagDlg").addEventListener("close", () => (DK = null));
