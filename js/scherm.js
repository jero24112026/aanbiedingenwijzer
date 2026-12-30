// Het scherm tekenen: lijstje, plan en aanbiedingen.
"use strict";
// Geldt de actie op de dag van het lijstje dat openstaat?
const opLijst = o => (openLijst() ? geldtOp(o, planDag()) : isNow(o));
let LOPEN = ""; // het product waarvan de extra keuzes openstaan
function renderList() {
  $("cnt").textContent = S.list.length;
  $("bonKop").textContent = `${S.list.length} ${S.list.length === 1 ? "product" : "producten"}, ${fdate(openLijst() ? planDag() : TODAY)}`;
  const N = planWinkels(),
    nowP = OFF.filter(o => opLijst(o) && o.ch in N);
  $("items").innerHTML = S.list.length
    ? soortMelding() + S.list
        .map((it, i) => {
          const n = matches(it.t, nowP).length;
          const open = norm(it.t) === LOPEN;
          return `<li><div><div class="nm"><button data-lopen="${esc(norm(it.t))}" aria-expanded="${open}">${esc(it.t)}<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/></svg></button><span data-ai="${i}"></span></div><small data-wi="${i}">${n ? n + (n === 1 ? " actie" : " acties") + " gevonden" : "Nu geen actie gevonden"}</small>${soortHtml(it.t, open)}</div><div class="prs price" data-pi="${i}"></div><div class="qty"><button data-d="${i}" aria-label="${it.q > 1 ? "Minder" : "Verwijder"} ${esc(it.t)}">−</button><span>${it.q}</span><button data-u="${i}" aria-label="Meer ${esc(it.t)}">+</button></div><button class="x" data-x="${i}" aria-label="Haal ${esc(it.t)} van de bon">×</button>${open ? `<form class="regel naamvorm" data-naamvorm="${i}"><input name="naam" value="${esc(it.t)}" autocomplete="off" enterkeyhint="done" aria-label="Naam van ${esc(it.t)} aanpassen"><button class="cp">Bewaar</button></form><div class="regel"><label class="wt"><input type="checkbox" data-w="${i}" ${it.w ? "checked" : ""}> Mag wachten op een betere actie</label><button class="lbtn" data-fav="${esc(it.t)}" aria-pressed="${isFav(it.t)}">${isFav(it.t) ? "★ Favoriet" : "☆ Favoriet"}</button>${herstelHtml(it.t)}</div>` : ""}</li>`;
        })
        .join("")
    : '<li class="empty">Je lijstje is nog leeg. Een algemeen woord zoals ‘kaas’ vindt alle kaasacties.</li>';
  $("bestelKnop").hidden = $("naarWinkels").hidden = $("clear").hidden = !S.list.length;
  renderFav();
  laterTekenen();
  meeTekenen();
  renderPlan();
}
const COPY = [];
let WM = null; // de winkel in winkelmodus
let ALT = [];
let WTAB = null; // de winkel waarvan de lijst openstaat op de tab Winkels
// Zet bij elk product op het lijstje de winkel en de prijs uit het plan. Welke actie het is, zie je als je het product aantikt.
function lijstWinkels(R) {
  const prijzen = R.its.map((x, j) => (CHM[R.best.waar[j]] ? lijstPrijs(x, R.best.pick[j], R.best.waar[j]) : ""));
  for (const el of document.querySelectorAll("#items [data-wi]")) {
    const j = +el.dataset.wi,
      o = R.best.pick[j],
      c = R.best.waar[j],
      eigen = !!o && R.its[j].eigen === o,
      ak = document.querySelector(`#items [data-ai="${j}"]`);
    if (ak) ak.innerHTML = actieKnop(R.its[j]);
    if (!c || !CHM[c]) continue;
    el.innerHTML = `<span class="wchip" style="${wstijl(c)}">${esc(CHM[c].n)}</span>${o ? "" : " normale prijs"}${maatHtml(R.its[j].it, o, c)}${o && soortTwijfel(R.its[j].it.t, o) ? '<span class="wat">De folder noemt jouw soort niet. Kijk even op het schap.</span>' : ""}${o && (eigen || norm(R.its[j].it.t) === LOPEN) ? `<span class="wat">${eigen ? "Zelf gekozen: " : ""}${esc(actieNaam(o))}</span>` : ""}${o && norm(R.its[j].it.t) === LOPEN ? kloptKnop(R.its[j].it.t, o) : ""}`;
    const p = document.querySelector(`#items [data-pi="${j}"]`);
    if (p) p.innerHTML = prijzen[j];
  }
}
function renderPlan() {
  const el = $("plan");
  COPY.length = 0;
  ALT = [];
  KEUS = [];
  PRIJSTXT = new Map();
  spaarZet(null);
  kostenZet(null);
  if (vakantiePlan(el)) return;
  if (!OFF.length) {
    el.innerHTML = '<h2>Waar haal je wat</h2><p class="empty">Nog geen aanbiedingen geladen.</p>';
    return;
  }
  if (!TWM.has(norm(S.town))) {
    el.innerHTML = '<h2>Waar haal je wat</h2><p class="empty">Kies eerst je woonplaats bij Profiel.</p>';
    return;
  }
  if (!S.list.length) {
    el.innerHTML =
      '<h2>Waar haal je wat</h2><p class="empty">Zet producten op je lijstje om je route te zien.</p>';
    return;
  }
  const R = plan(),
    B = R.best,
    dn = S.done || {};
  wegToepassen(R);
  let sv = 0,
    nod = 0,
    apx = false;
  const svPer = {};
  R.its.forEach((x, j) => {
    const o = B.pick[j];
    if (o) {
      const k = kort(o, x.it.q);
      sv += k;
      svPer[o.ch] = (svPer[o.ch] || 0) + k;
      if (o.e.approx) apx = true;
    } else if (!B.weg[j]) nod++;
  });
  spaarZet(sv, apx, svPer);
  lijstWinkels(R);
  const kosten = winkelKosten(R);
  kostenZet(kosten);
  const used = B.mem.filter(c => B.waar.includes(c)),
    opRoute = R.nowP.filter(a => used.includes(a.ch)); // voor een alternatief hoef je niet naar een extra winkel
  const pkT = car() && S.park !== "maakt" ? r2(used.reduce((a, c) => a + (R.N[c] ? pkCost(R.N[c].b.pk) : 0), 0)) : 0;
  const wsave = r2(R.waits.reduce((a, w) => a + w.save, 0));
  // De keuzes en de dagtip rekenen het plan een paar keer door; dat hoeft alleen als je ernaar kijkt.
  let h = S.tab === "winkels" && !WM ? planBoven(R, apx) : "";
  h += `<h2>Waar haal je wat</h2>${kostenHtml(kosten)}<button class="start naar" data-bood="1">Boodschappen doen</button>`;
  const samen = `<div class="planmeer">${car() && S.park !== "maakt" ? `<p>${pkT ? `Parkeren kost ongeveer ${eur(pkT)}.` : "Je parkeert gratis."}</p>` : ""}${nod ? `<p>${nod} ${nod === 1 ? "product heeft" : "producten hebben"} ${R.dag === TODAY ? "nu" : "dan"} geen actie ${lijstMee().length ? "bij de winkels van dit lijstje" : alleenVast() ? "bij je vaste winkels" : "in de buurt"}: die haal je bij ${esc(laterEn([...new Set(B.waar.filter((c, j) => c && !B.pick[j] && !B.weg[j]))].map(c => CHM[c].n)))}.</p>` : ""}${wsave > 0 && !(openLijst() || {}).dag ? `<p>Wacht je met ${R.waits.length} ${R.waits.length === 1 ? "product" : "producten"} tot de volgende folder, dan bespaar je nog ${apx ? "ongeveer " : ""}${eur(wsave)} extra.</p>` : ""}</div>`;
  const RT = route(),
    open = B.mem.filter(c => B.waar.includes(c));
  if (WM) WTAB = WM;
  if (!open.includes(WTAB)) WTAB = open[0];
  if (open.length)
    h += `<div class="wtabs" role="group" aria-label="Kies een winkel">${open.map(c => `<button data-wtab="${esc(c)}" aria-pressed="${c === WTAB}" style="${wstijl(c)}">${esc(CHM[c].n)}</button>`).join("")}</div>`;
  for (const c of B.mem) {
    let rows = R.its
      .map((x, j) => {
        const o = B.pick[j];
        return B.waar[j] === c ? { x, o, a: aisle(x, o || B.was[j]), w: B.weg[j], was: B.was[j] } : null;
      })
      .filter(Boolean);
    if (!rows.length) continue;
    rows = gangSorteer(rows, c, RT);
    const kaart = plattegrondHtml(rows, c, RT);
    if (WM === c) {
      h += winkelLijst(c, rows, R, kosten, kaart); // in de winkel: alleen de rustige afvinklijst
      continue;
    }
    let nr = 0; // het nummer van de stop op de plattegrond
    const nb = R.N[c],
      ix = COPY.length,
      ch = CHM[c];
    COPY.push(
      ch.n +
        (nb ? " (" + km1(nb.d) + ")" : "") +
        "\n" +
        rows
          .map(
            (r, i) =>
              (i === 0 || rows[i - 1].kop !== r.kop ? "\n" + r.kop + "\n" : "") +
              "- " +
              r.x.it.t +
              " × " +
              r.x.it.q +
              (r.w && r.w.k === "open" ? " (niet aanwezig)" : "") +
              (r.o ? ": " + r.o.n + " " + r.o.f + " [" + r.o.d + "]" : ""),
          )
          .join("\n"),
    );
    h +=
      `<div class="store${c === WTAB ? "" : " dicht"}" data-c="${c}"><h3>${esc(ch.n)}${svPer[c] ? ` <span class="vdl price">${apx ? "≈ " : ""}${eur(r2(svPer[c]))} voordeel</span>` : ""}</h3><div class="pk"><span>${nb ? km1(nb.d) + ", " + mins(nb.d) + ". " + (car() ? esc(pkTxt(nb.b.pk)) : S.mode === "fiets" ? "Gratis stallen" : "Geen parkeerkosten") : "Geen filiaal gevonden in de buurt"}${S.vast.includes(c) ? ". Vaste winkel" : ""}</span><span class="knoppen">${kaartKnop(c)}<button class="cp" data-copy="${ix}">Kopieer lijst</button></span></div>${filiaalHtml(c)}${kaart}` +
      rows
        .map(({ x, o, a, w, was, kop }, ri) => {
          const key = norm(x.it.t);
          const hd =
            ri === 0 || rows[ri - 1].kop !== kop
              ? `<div class="aisle">${kaart ? `<span class="pgnr">${++nr}</span>` : ""}${esc(kop)}</div>`
              : "";
          const open = w && w.k === "open";
          const al = w ? [] : alts(x, o, opRoute);
          const ai = ALT.length;
          ALT.push(al);
          return (
            hd +
            `<div class="row ${dn[key] ? "dn" : ""}" data-actie="${o ? esc(actieKey(o)) : ""}"><label class="ck"><input type="checkbox" data-k="${esc(key)}" ${dn[key] ? "checked" : ""} ${open ? "disabled" : ""}>${teken(x.it.t, o)}<span><b>${esc(x.it.t)} × ${x.it.q}</b>${maatHtml(x.it, o, c)}${o ? `<small>${esc(actieNaam(o))}${o.f ? " · " + esc(o.f) : ""} · ${o.a > TODAY ? "vanaf " + esc(fdate(o.a)) + " " : ""}t/m ${esc(fdate(o.b))}${HUIS.test(norm(o.n)) ? " · huismerk" : ""}${prijsInfo(o)}${voedingHtml(o)}</small>` : `<small>${open ? "Niet aanwezig bij " + esc(ch.n) : "Geen actie: normale prijs"}</small>`}${w && w.k === "neem" ? "<small>Alternatief, want je product was er niet</small>" : w && w.k === "elders" ? "<small>Niet aanwezig in de vorige winkel</small>" : ""}</span></label><div class="price">${o ? `<span class="stk">${esc(o.d)}</span><br>${priceHtml(o, x.it.q)}` : w ? "" : gewoonHtml(x.it, c)}</div>${al.length ? `<details class="alt"><summary>${al.length} ${al.length === 1 ? "alternatief" : "alternatieven"}${al.some(a => HUIS.test(norm(a.n))) ? ", ook huismerk" : ""}</summary>${al.map((a, k) => `<div><span><b>${esc(CHM[a.ch].n)}</b> · ${esc(actieNaam(a))} ${esc(a.f)}${HUIS.test(norm(a.n)) ? " · <em>huismerk</em>" : ""}<br><span class="stk">${esc(a.d)}</span> ${esc(stukTekst(a))}</span><button class="cp" data-use="${ai}-${k}">Kies</button></div>`).join("")}</details>` : ""}${w ? wegHtml(x, was, c, w, R) : ""}<div class="rijk">${w ? "" : wegKnop(key) + kloptKnop(x.it.t, o)}${gangKnop(key, a, c)}</div></div>`
          );
        })
        .join("") +
      `<button class="start naar" data-wm="${c}">Start met winkelen</button></div>`;
  }
  const vast = !!(openLijst() || {}).dag; // bij een lijstje voor een vaste dag valt er niets te wachten
  h +=
    samen +
    wegOverHtml(R) +
    routeHtml() +
    `<button class="lbtn" data-reset="1">Alle vinkjes weghalen</button>`;
  if (!vast) h += '<div class="sec"><h3>Slim wachten</h3>' + (R.waits.length
    ? "<p>Voor deze producten start binnenkort een betere actie.</p>" +
      R.waits
        .map(
          w =>
            `<div class="wait"><div><b>${esc(w.x.it.t)}</b> × ${w.x.it.q}</div><div class="s price">${w.s.e.approx ? "≈ " : ""}−${eur(w.save)}</div><small>${esc(w.s.n)} ${esc(w.s.f)} bij ${esc(CHM[w.s.ch].n)}: ${esc(w.s.d)}${w.s.e.p || w.s.e.va != null ? " (" + esc(stukTekst(w.s)) + ")" : ""}, vanaf ${esc(fdate(w.s.a))}</small></div>`,
        )
        .join("")
    : `<p>${OFF.some(isSoon) ? "Geen van je producten wordt binnenkort goedkoper. Gewoon nu halen." : "De folders voor volgende week zijn nog niet binnen. Die verschijnen meestal zondag of maandag."}</p>`) + "</div>";
  if (R.per.length) {
    const mx = Math.max(...R.per.map(p => p.sv), 0.01);
    h +=
      `<div class="sec"><h3>Wie heeft de meeste acties voor jou</h3><p>Producten van je lijstje in de aanbieding, en de geschatte besparing.</p><div class="bars">` +
      R.per
        .slice(0, 8)
        .map(
          p =>
            `<div><span>${esc(CHM[p.c].n)}</span><i style="${wstijl(p.c)};width:${Math.max(4, (p.sv / mx) * 100)}%"></i><span class="price">${eur(p.sv)} <small>${p.n} van ${R.its.length}</small></span></div>`,
        )
        .join("") +
      "</div></div>";
  }
  if (apx)
    h +=
      '<p class="hint">≈ Verschilt de prijs per product, of noemt de winkel geen normale prijs, dan rekenen we met het laagste voordeel of een voorzichtige schatting.</p>';
  el.innerHTML = h;
  tipsNaPlan();
}

let shown = 48;
// Eén actie als rij; de hoogste korting staat bovenaan in een groot vlak in de kleur van de winkel.
function actieHtml(o, nb, top) {
  const prijs = stukHtml(o),
    label = esc(o.d.replace(/ \(elders.*\)/, "")), // die prijs staat al doorgestreept
    waar = esc(CHM[o.ch].n),
    wanneer = `${o.a > TODAY ? "vanaf " + esc(fdate(o.a)) + " " : ""}t/m ${esc(fdate(o.b))}`,
    extra = `${HUIS.test(norm(o.n)) ? ". Huismerk" : ""}${prijsInfo(o) ? `<br>${prijsInfo(o).slice(3)}` : ""}`,
    voeding = voedingHtml(o),
    knop = `<button class="plus" data-add="${o.id}" aria-label="${esc(actieNaam(o))} op mijn lijstje"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`;
  return top
    ? `<div class="actie top" style="${wstijl(o.ch)}"><b>${waar}${nb ? ", " + km1(nb.d) : ""}</b><span class="stk">${label}</span>${teken(o.n, o)}<h4>${esc(actieNaam(o))}</h4><small>${esc(o.f)}</small><div class="ap">${prijs}</div><small>${wanneer}${voeding}</small>${knop}</div>`
    : `<div class="actie">${teken(o.n, o)}<div><h4>${esc(actieNaam(o))}</h4><span class="wchip" style="${wstijl(o.ch)}">${waar}</span> <span class="stk">${label}</span><br>${esc(o.f)}${o.f ? ", " : ""}${wanneer}${extra}${voeding}</div><div class="ap">${prijs}</div>${knop}</div>`;
}
function renderAanb() {
  // Alleen acties van winkels in de buurt, bij een lijstje voor een andere plaats in de buurt daarvan.
  const N = near(false),
    hier = OFF.filter(o => o.ch in N),
    ids = new Set(hier.map(o => o.ch)),
    chain = ids.has(S.chain) ? S.chain : "",
    nN = hier.filter(isNow).length,
    nS = hier.filter(isSoon).length;
  $("chainSel").innerHTML =
    '<option value="">Alle winkels</option>' + CH.filter(c => ids.has(c.id)).map(c => `<option value="${c.id}">${esc(c.n)}</option>`).join("");
  $("chainSel").value = chain;
  $("weeks").innerHTML = [
    ["nu", `Nu geldig (${nN})`],
    ["straks", `Binnenkort (${nS})`],
  ]
    .map(([w, t]) => `<button class="chip" data-wk="${w}" aria-pressed="${S.when === w}">${t}</button>`)
    .join("");
  $("cats").innerHTML = [["alle", "Alle soorten"], ...CAT]
    .map(
      ([id, n]) =>
        `<button class="chip" data-cat="${id}" aria-pressed="${S.cat === id}">${esc(n)}</button>`,
    )
    .join("");
  $("catKnop").textContent = CATN[S.cat] || "Alle soorten";
  const q = S.q.trim();
  let L = hier.filter(
    o =>
      (S.when === "nu" ? isNow(o) : isSoon(o)) &&
      (S.cat === "alle" || o.c === S.cat) &&
      (!chain || o.ch === chain),
  );
  if (q) L = matches(q, L, true);
  L.sort((a, b) => (b.e.pct || 0) - (a.e.pct || 0));
  $("meta").textContent =
    `${L.length} aanbiedingen binnen ${S.km} km van ${plaats()}, hoogste korting eerst.`;
  $("grid").innerHTML =
    L.slice(0, shown)
      .map(
        (o, i) =>
          actieHtml(o, N[o.ch], i === 0 && S.when === "nu" && !q),
      )
      .join("") ||
    `<p class="empty">${S.when === "straks" && !nS ? "De folders voor volgende week zijn nog niet binnen. Die verschijnen meestal in het weekend." : "Geen aanbiedingen gevonden met deze filters."}</p>`;
  $("more").hidden = L.length <= shown;
}

document.addEventListener("click", e => {
  const b = e.target.closest("[data-wtab]");
  if (!b || !b.dataset.wtab) return;
  WTAB = b.dataset.wtab;
  for (const x of document.querySelectorAll("[data-wtab]")) x.setAttribute("aria-pressed", x === b);
  for (const x of document.querySelectorAll("#plan .store")) x.classList.toggle("dicht", x.dataset.c !== WTAB);
});

function tab(t) {
  S.tab = t;
  $("lijst").hidden = t !== "lijst";
  for (const [id, nm] of [["lijst", "Lijst"], ["eten", "Eten"], ["aanb", "Aanb"], ["winkels", "Winkels"]]) {
    $(id).hidden = t !== id;
    $("tab" + nm).setAttribute("aria-selected", t === id);
  }
  $("profiel").hidden = t !== "profiel";
  if (t === "aanb") renderAanb();
  if (t === "winkels") {
    renderPlan();
    tipsNaPlan();
  }
  if (t === "eten") etenOpen();
  if (t === "profiel") profielTab();
  else voetTonen();
  save();
}
function all() {
  $("kmV").textContent = S.km + " km";
  renderList();
  if (S.tab === "aanb") renderAanb();
  if (S.tab === "profiel" && PFTAB === "winkels") renderWinkels();
}
let tt;
function toast(msg, undo) {
  const T = $("toast");
  T.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button id="undo">Ongedaan maken</button>' : ""}`;
  T.hidden = false;
  clearTimeout(tt);
  tt = setTimeout(() => (T.hidden = true), 4500);
  if (undo)
    $("undo").onclick = () => {
      undo();
      T.hidden = true;
    };
}
// Wat je opnieuw op het lijstje zet, moet je weer halen: het oude vinkje gaat eraf.
function vinkWeg(t) {
  if (S.done) delete S.done[norm(t)];
}
function addT(t) {
  t = metKeuze(t.trim());
  if (!t) return;
  vinkWeg(t);
  const e = S.list.find(i => norm(i.t) === norm(t));
  if (e) e.q++;
  else S.list.push({ t, q: 1, w: true });
  vaakTel(t);
  save();
  all();
  const prijs = PRIJSTXT.get(norm(t));
  toast(t + " staat op je lijstje" + (prijs ? ": " + prijs : ""));
  soortNaToevoegen([t]);
}
// De naam van een product op het lijstje aanpassen; aantal en "mag wachten" blijven staan.
// Wat iemand hier typt, blijft precies zo staan: anders maakt metKeuze() van "boter" meteen weer "roomboter".
function naamWijzig(i, nieuw) {
  const it = S.list[i];
  nieuw = nieuw.trim();
  LOPEN = "";
  if (!it || !nieuw || nieuw === it.t) return renderList();
  const oud = S.list.map(x => ({ ...x })),
    van = it.t,
    vinkjes = { ...S.done };
  if (norm(nieuw) === norm(van)) it.t = nieuw;
  else {
    vinkWeg(nieuw);
    lijstTekst(van, nieuw);
  }
  save();
  all();
  toast(`${van} is nu ${nieuw}`, () => {
    S.list = oud;
    S.done = vinkjes;
    save();
    all();
  });
  soortVragen([nieuw]);
}
