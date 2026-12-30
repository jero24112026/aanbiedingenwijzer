// Lijstjes voor later: een lijstje bewaren met een datum en een plaats, bijvoorbeeld voor een weekendje weg.
// Open je er een, dan werkt de hele app met dat lijstje, die datum en die plaats, tot je teruggaat naar je gewone lijstje.
// S.lijsten = [{ id, naam, dag, town, list, done, kies, weg, land, mee }]; dag "" = nog geen datum, town "" = je eigen plaats.
// S.open = id van het geopende lijstje; S.gewoon = je gewone lijstje zolang er een ander openstaat. Alles alleen op dit toestel.
// openLijst() en plaats() staan in js/status.js, de datum van het plan in planDag() in js/plan.js.
"use strict";
const LATERLEEG = () => ({ list: [], done: {}, kies: {}, weg: {}, land: "", mee: [] });
const laterKopie = l => l.map(i => ({ ...i }));
const laterAantal = n => n + (n === 1 ? " product" : " producten");
const laterEn = l => (l.length > 1 ? l.slice(0, -1).join(", ") + " en " + l[l.length - 1] : l.join(""));
let LT = null; // het lijstje dat je wijzigt; null = een nieuw lijstje

const laterPak = () => {
  const leeg = LATERLEEG();
  return Object.fromEntries(Object.keys(leeg).map(k => [k, S[k] ?? leeg[k]]));
};
// Zet een ander lijstje in S. Zonder id: terug naar je gewone lijstje.
function laterWissel(id) {
  const nu = openLijst();
  if (nu) Object.assign(nu, laterPak());
  else S.gewoon = laterPak();
  const l = (S.lijsten || []).find(x => x.id === id) || null,
    bron = l || S.gewoon || {},
    leeg = LATERLEEG();
  for (const k of Object.keys(leeg)) S[k] = bron[k] ?? leeg[k];
  S.open = l ? l.id : "";
  if (!l) delete S.gewoon;
  PDAG = "";
  WTAB = null;
  LOPEN = "";
  $("land").value = S.land;
  save();
  all();
}
function laterOpen(id) {
  laterWissel(id);
  tab("lijst");
  scrollTo(0, 0);
}

// --- Welke folders kennen we al voor die dag? ---
// Een paar langlopende acties zijn nog geen folder: een winkel telt pas mee met een kwart van het aantal acties van vandaag.
function laterFolders(dag, town, mee = S.mee) {
  const N = town === S.town || lijstMee(mee).length ? planWinkels(town, mee) : near(false, town),
    nu = {},
    dan = {};
  for (const o of OFF) {
    if (!(o.ch in N)) continue;
    nu[o.ch] = (nu[o.ch] || 0) + (o.a <= TODAY && TODAY <= o.b ? 1 : 0);
    dan[o.ch] = (dan[o.ch] || 0) + (o.a <= dag && dag <= o.b ? 1 : 0);
  }
  const l = Object.keys(dan).sort((a, b) => N[a].d - N[b].d),
    wel = l.filter(c => dan[c] && dan[c] >= nu[c] / 4);
  return { wel, niet: l.filter(c => !wel.includes(c)) };
}
// De meeste folders staan het weekend ervoor online: de zondag voor de week van die dag.
const laterZondag = dag => dagPlus(dag, -((datumVan(dag).getDay() + 6) % 7) - 1);
function laterStatus(l) {
  if (!l.dag) return "Kies een datum als je weet wanneer je gaat";
  if (l.dag < TODAY) return "Deze datum is geweest. Kies een nieuwe om het weer te gebruiken";
  const F = laterFolders(l.dag, l.town || S.town, l === openLijst() ? S.mee : l.mee || []),
    n = F.wel.length + F.niet.length;
  if (!n) return "Geen acties van winkels binnen je reisafstand";
  if (!F.wel.length) return `Acties nog niet bekend, meestal vanaf ${fdate(laterZondag(l.dag))}`;
  return F.niet.length ? `Acties bekend van ${F.wel.length} van de ${n} winkels` : "Alle acties zijn bekend";
}
const laterWanneer = l =>
  [l.dag && fdate(l.dag), "in " + (l.town || S.town)].filter(Boolean).join(" ");

// Bovenaan het plan: voor welke dag en plaats het geldt, welke winkels daar zitten en welke acties er al zijn.
function laterPlanHtml(l) {
  const town = l.town || S.town,
    namen = c => c.map(x => esc(CHM[x].n)),
    dag = planDag(),
    F = laterFolders(dag, town),
    thuis = near(false, S.town),
    extra = l.town ? Object.keys(near(false, town)).filter(c => !(c in thuis) && CHM[c].k === "super") : [],
    zo = laterZondag(dag);
  let h = `<p class="plandag">Plan voor <b>${esc(dagLang(dag))}</b> in <b>${esc(town)}</b> <button class="lbtn" data-later-wijzig="${esc(l.id)}">Wijzig</button></p>`;
  if (extra.length) h += `<p>In de buurt van ${esc(town)} zit ook ${laterEn(namen(extra))}. Die heb je thuis niet binnen je reisafstand.</p>`;
  if (!F.wel.length && !F.niet.length)
    h += `<p class="latermeld">We kennen geen acties van winkels binnen ${S.km} km van ${esc(town)}. Bij Profiel zet je je reisafstand hoger.</p>`;
  else if (F.niet.length && dag > TODAY)
    h += `<p class="latermeld">${F.wel.length ? `De acties voor die dag zijn bekend van ${laterEn(namen(F.wel))}. Van ${laterEn(namen(F.niet))} nog niet.` : "De acties voor die dag zijn nog niet bekend, dus je ziet nu gewone prijzen."}${zo > TODAY ? ` De meeste folders staan er vanaf ${esc(dagLang(zo))} in. Je plan rekent dan vanzelf opnieuw.` : ""}</p>`;
  return h;
}

// --- De tab Lijstje: de balk boven een geopend lijstje en de bewaarde lijstjes eronder ---
function laterTekenen() {
  const nu = openLijst();
  $("lijstKop").textContent = nu ? nu.naam : "Mijn lijstje";
  $("spaarWeek").textContent = nu ? "bespaar je" : "bespaar je deze week";
  $("laterNu").hidden = !nu;
  $("laterNu").innerHTML = nu
    ? `<p><b>${esc(laterWanneer(nu))}</b><br>${esc(laterStatus(nu))}</p><div><button class="cp" data-later-open="">Terug naar mijn gewone lijstje</button><button class="cp" data-later-wijzig="${esc(nu.id)}">Wijzig</button></div>`
    : "";
  const l = (S.lijsten || []).filter(x => x !== nu).sort((a, b) => (a.dag || "9") < (b.dag || "9") ? -1 : 1);
  $("laterVak").hidden = !l.length;
  $("laterLijst").innerHTML = l
    .map(
      x =>
        `<li><button class="laterk" data-later-open="${esc(x.id)}"><b>${esc(x.naam)}</b><small>${esc(laterWanneer(x))}, ${laterAantal(x.list.length)}</small><small>${esc(laterStatus(x))}</small></button><button class="cp" data-later-wijzig="${esc(x.id)}" aria-label="Wijzig ${esc(x.naam)}">Wijzig</button></li>`,
    )
    .join("");
  wensTekenen();
}

// --- Het venster: naam, dag en plaats ---
function laterPlaatsTonen() {
  $("laterTownVeld").hidden = !$("laterElders").checked;
}
function laterVenster(id) {
  LT = (S.lijsten || []).find(l => l.id === id) || null;
  const n = S.list.length;
  $("laterTitel").textContent = LT ? "Lijstje wijzigen" : "Lijstje voor later";
  $("laterNaam").value = LT ? LT.naam : "";
  $("laterDag").value = LT ? LT.dag : "";
  $("laterDag").min = TODAY;
  $("laterThuisNaam").textContent = S.town;
  $("laterElders").checked = !!(LT && LT.town);
  $("laterThuis").checked = !$("laterElders").checked;
  $("laterTown").value = LT ? LT.town : "";
  $("laterMeeVeld").hidden = !!LT || !n;
  $("laterMee").checked = true;
  $("laterMeeTekst").textContent = `Begin met wat er nu op je lijstje staat (${laterAantal(n)})`;
  $("laterWeg").hidden = !LT;
  $("laterFout").textContent = "";
  laterPlaatsTonen();
  $("laterDlg").showModal();
}
function laterBewaar() {
  const dag = $("laterDag").value,
    elders = $("laterElders").checked,
    t = elders ? TWM.get(norm($("laterTown").value)) : null;
  if (dag && dag < TODAY && !(LT && LT.dag === dag)) return void ($("laterFout").textContent = "Kies een dag vanaf vandaag");
  if (elders && !t) return void ($("laterFout").textContent = "Kies een plaats uit de lijst");
  const town = t && t.n !== S.town ? t.n : "",
    naam = $("laterNaam").value.trim() || (t ? t.n : dag ? "Lijstje " + fdate(dag) : "Bewaard lijstje");
  $("laterDlg").close();
  if (LT) {
    // Een nieuwe datum is een nieuwe keer boodschappen doen: de vinkjes gaan eraf.
    if (LT.dag !== dag) (LT === openLijst() ? S : LT).done = {};
    Object.assign(LT, { naam, dag, town });
    PDAG = "";
    save();
    all();
    toast(naam + " is aangepast");
    return;
  }
  const l = { ...LATERLEEG(), id: Date.now().toString(36), naam, dag, town, list: $("laterMee").checked ? laterKopie(S.list) : [] };
  S.lijsten = [...(S.lijsten || []), l];
  laterOpen(l.id);
  toast(naam + " is bewaard. Je gewone lijstje blijft staan");
}
function laterVerwijder() {
  const l = LT;
  $("laterDlg").close();
  if (l === openLijst()) laterWissel("");
  S.lijsten = S.lijsten.filter(x => x !== l);
  save();
  all();
  toast(l.naam + " verwijderd", () => {
    S.lijsten.push(l);
    save();
    all();
  });
}
$("laterKnop").onclick = () => laterVenster("");
$("laterSluit").onclick = () => $("laterDlg").close();
$("laterThuis").onchange = $("laterElders").onchange = laterPlaatsTonen;
$("laterKlaar").onclick = laterBewaar;
$("laterWeg").onclick = laterVerwijder;
document.addEventListener("click", e => {
  const b = e.target.closest("[data-later-open],[data-later-wijzig]"),
    d = b && b.dataset;
  if (!d) return;
  if (d.laterWijzig) laterVenster(d.laterWijzig);
  else if (d.laterOpen != null) laterOpen(d.laterOpen);
});
