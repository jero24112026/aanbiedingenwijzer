// Het scherm tekenen: lijstje, plan en aanbiedingen.
"use strict";
const ICP = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const ICK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/></svg>';
const komma = (...d) => d.filter(Boolean).join(", ");
const aantal = n => n + (n === 1 ? " product" : " producten");
const OPEN = new Set(); // opengeklapte producten op het lijstje

// Eén product op het lijstje: de beste actie, en uitgeklapt het aantal, wachten, favoriet en verwijderen.
function itemHtml(it, i, R) {
  const o = R && R.best.pick[i],
    w = R && R.waits.find(w => w.x.it === it);
  const sub = o
    ? komma(esc(CHM[o.ch].n), esc(o.n))
    : R
      ? `${esc(CHM[R.best.basis].n)}, nu geen actie`
      : "";
  return `<li><details data-it="${esc(norm(it.t))}"${OPEN.has(norm(it.t)) ? " open" : ""}><summary><span class="tx"><b>${esc(it.t)}${it.q > 1 ? " × " + it.q : ""}</b><small>${sub}</small>${w ? `<small class="later">Vanaf ${esc(fdate(w.s.a))} goedkoper bij ${esc(CHM[w.s.ch].n)}</small>` : ""}</span><span class="pr price">${o ? priceHtml(o, it.q) : R ? "Normale prijs" : ""}</span></summary><div class="meer"><div class="qty"><button data-d="${i}" aria-label="Minder">−</button><span>${it.q}</span><button data-u="${i}" aria-label="Meer">+</button></div><button class="cp" data-fav="${esc(it.t)}" aria-pressed="${isFav(it.t)}">${isFav(it.t) ? "★ Favoriet" : "☆ Favoriet"}</button><button class="cp" data-x="${i}">Verwijder</button><label class="vink"><input type="checkbox" data-w="${i}" ${it.w ? "checked" : ""}> Mag wachten op een betere actie</label></div></details></li>`;
}
function renderList() {
  const R = OFF.length && S.list.length && TWM.has(norm(S.town)) ? plan() : null;
  $("cnt").textContent = S.list.length ? aantal(S.list.length) : "Je lijstje is leeg";
  $("items").innerHTML = S.list.length
    ? S.list.map((it, i) => itemHtml(it, i, R)).join("")
    : '<li class="leeg">Typ hierboven wat je nodig hebt, of plak hieronder een heel lijstje.</li>';
  $("clear").hidden = !S.list.length;
  renderFav();
  renderPlan(R);
}
const COPY = [];
let WM = null; // de winkel in winkelmodus
let WK = null; // de winkel die op het scherm Winkels open staat
let ALT = [];
function planLeeg(tekst) {
  $("besp").hidden = true;
  $("planTitel").textContent = "Winkels";
  $("planSub").textContent = "Waar haal je wat";
  $("planTabs").innerHTML = "";
  $("plan").innerHTML = `<p class="leeg">${tekst}</p>`;
}
// Laat één winkel zien; de andere staan verborgen klaar.
function winkelKies(c) {
  WK = c;
  for (const el of document.querySelectorAll("#plan .store")) el.hidden = el.dataset.c !== c;
  for (const el of document.querySelectorAll("#planTabs [data-wkies]")) el.setAttribute("aria-pressed", el.dataset.wkies === c);
}
function rijHtml({ x, o }, R) {
  const key = norm(x.it.t),
    af = (S.done || {})[key],
    al = alts(x, o, R.nowP),
    ai = ALT.length;
  ALT.push(al);
  const huis = a => HUIS.test(norm(a.n));
  const info = o
    ? `<small>${komma(esc(o.n), esc(o.f), "t/m " + esc(fdate(o.b)), huis(o) && "huismerk", prijsInfo(o))}</small><span class="lab">${esc(o.d)}</span>`
    : "<small>Geen actie</small>";
  const alt = al.length
    ? `<details class="alt"><summary>${al.length} ${al.length === 1 ? "alternatief" : "alternatieven"}${al.some(huis) ? ", ook huismerk" : ""}</summary>${al.map((a, k) => `<div><span><b>${esc(CHM[a.ch].n)}</b>, ${esc(a.n)} ${esc(a.f)}${huis(a) ? " <em>huismerk</em>" : ""}<br><span class="lab">${esc(a.d)}</span> ${a.e.p ? eur(a.e.p) + " p.st." : ""}</span><button class="cp" data-use="${ai}-${k}">Kies</button></div>`).join("")}</details>`
    : "";
  return `<div class="row ${af ? "dn" : ""}"><label class="ck"><input type="checkbox" data-k="${esc(key)}" ${af ? "checked" : ""}><span class="tx"><b>${esc(x.it.t)}${x.it.q > 1 ? " × " + x.it.q : ""}</b>${info}</span></label><div class="pr price">${o ? priceHtml(o, x.it.q) : "Normale prijs"}</div>${alt}</div>`;
}
function winkelHtml(c, rows, R) {
  const nb = R.N[c],
    ch = CHM[c],
    ix = COPY.length;
  const kop = i => i === 0 || rows[i - 1].a !== rows[i].a;
  COPY.push(
    ch.n +
      (nb ? " (" + km1(nb.d) + ")" : "") +
      "\n" +
      rows
        .map(
          (r, i) =>
            (kop(i) ? "\n" + AIS[r.a] + "\n" : "") +
            "- " +
            r.x.it.t +
            " × " +
            r.x.it.q +
            (r.o ? ": " + r.o.n + " " + r.o.f + " [" + r.o.d + "]" : ""),
        )
        .join("\n"),
  );
  const reis = nb ? komma(km1(nb.d), mins(nb.d), car() && pkTxt(nb.b.pk)) : "Geen filiaal gevonden in de buurt";
  return `<div class="store${WM === c ? " wm-actief" : ""}" data-c="${c}"${WK === c ? "" : " hidden"}><div class="winkelkop"><h2>${esc(ch.n)}</h2>${S.vast.includes(c) ? "<small>vaste winkel</small>" : ""}</div><p class="hint">${esc(reis)}</p><div class="kaart">${rows.map((r, i) => (kop(i) ? `<div class="aisle">${AIS[r.a]}</div>` : "") + rijHtml(r, R)).join("")}</div><div class="knoppen"><button class="go" data-wm="${c}">Start met winkelen</button><button class="cp" data-copy="${ix}">Kopieer lijst</button></div></div>`;
}
function renderPlan(R) {
  COPY.length = 0;
  ALT = [];
  if (!OFF.length) return planLeeg("Er zijn nog geen aanbiedingen geladen. Controleer je internetverbinding en open de app opnieuw.");
  if (!TWM.has(norm(S.town))) return planLeeg("Kies eerst je woonplaats bij Instellingen.");
  if (!S.list.length) return planLeeg("Zet producten op je lijstje. Hier zie je dan per winkel wat je waar haalt.");
  R = R || plan();
  const B = R.best;
  let sv = 0,
    known = 0,
    unk = 0,
    nod = 0,
    apx = false;
  R.its.forEach((x, j) => {
    const o = B.pick[j];
    if (o) {
      sv += o.e.sav * x.it.q;
      if (o.e.p) known += o.e.p * x.it.q;
      else unk++;
      if (o.e.approx) apx = true;
    } else nod++;
  });
  const used = B.mem.filter(c => R.its.some((x, j) => (B.pick[j] ? B.pick[j].ch : B.basis) === c));
  const pkT = car() ? r2(used.reduce((a, c) => a + (R.N[c] ? pkCost(R.N[c].b.pk) : 0), 0)) : 0;
  const wsave = r2(R.waits.reduce((a, w) => a + w.save, 0));
  const bedrag = (apx ? "≈ " : "") + eur(r2(sv)),
    namen = used.map(c => CHM[c].n).join(" + ");
  $("besp").hidden = false;
  $("bespTitel").textContent = sv > 0 ? `Je bespaart ${bedrag}` : "Bekijk waar je wat haalt";
  $("bespSub").textContent = "Bij " + namen;
  $("planTitel").textContent = sv > 0 ? `${bedrag} voordeel` : "Winkels";
  $("planSub").textContent = `${aantal(R.its.length)} bij ${used.length} ${used.length === 1 ? "winkel" : "winkels"}`;
  if (!used.includes(WK)) WK = used[0];
  $("planTabs").innerHTML = used
    .map(c => `<button class="chip" data-wkies="${c}" aria-pressed="${c === WK}">${esc(CHM[c].n)}</button>`)
    .join("");

  const RT = route();
  let h = "";
  for (const c of used) {
    const rows = R.its
      .map((x, j) => {
        const o = B.pick[j];
        return (o ? o.ch : B.basis) === c ? { x, o, a: aisle(x, o) } : null;
      })
      .filter(Boolean)
      .sort((p, q) => RT.indexOf(p.a) - RT.indexOf(q.a));
    h += winkelHtml(c, rows, R);
  }
  h += "<div><h2>Slim wachten</h2>";
  h += R.waits.length
    ? R.waits
        .map(
          w =>
            `<div class="meld wait">${ICK}<div><b>Wacht met ${esc(w.x.it.t)}, scheelt ${w.s.e.approx ? "≈ " : ""}${eur(w.save)}</b><p>Vanaf ${esc(fdate(w.s.a))} bij ${esc(CHM[w.s.ch].n)}: ${komma(esc(w.s.n), esc(w.s.f), esc(w.s.d))}${w.s.e.p ? " (" + eur(w.s.e.p) + " p.st.)" : ""}</p></div></div>`,
        )
        .join("")
    : `<p class="hint">${OFF.some(isSoon) ? "Geen van je producten wordt binnenkort goedkoper. Gewoon nu halen." : "De folders voor volgende week zijn nog niet binnen. Die verschijnen meestal zondag of maandag."}</p>`;
  const feit = (a, b) => `<div><dt>${a}</dt><dd class="price">${b}</dd></div>`;
  h += `</div><div><h2>Overzicht</h2><dl class="kaart feiten">${feit("Voordeel met acties", bedrag)}${known ? feit("Actieprijzen samen", eur(r2(known))) : ""}${wsave > 0 ? feit("Extra als je wacht", (apx ? "≈ " : "") + eur(wsave)) : ""}${car() ? feit("Parkeren", pkT ? "ca. " + eur(pkT) : "Gratis") : ""}</dl>`;
  h += `<p class="hint">${[
    nod && `${nod} ${nod === 1 ? "product heeft" : "producten hebben"} nu geen actie in de buurt: die haal je bij ${esc(CHM[B.basis].n)}.`,
    unk && `Van ${aantal(unk)} is de actieprijs niet bekend.`,
    apx && "≈ Bij acties zonder vermelde normale prijs, zoals 1+1 gratis, is de besparing geschat.",
  ]
    .filter(Boolean)
    .join(" ")}</p></div>`;
  if (R.per.length) {
    const mx = Math.max(...R.per.map(p => p.sv), 0.01);
    h += `<div><h2>Wie heeft de meeste acties voor jou</h2><div class="kaart bars">${R.per
      .slice(0, 8)
      .map(
        p =>
          `<div><span>${esc(CHM[p.c].n)}</span><i style="width:${Math.max(4, (p.sv / mx) * 100)}%"></i><span class="price">${eur(p.sv)} <small>${p.n} van ${R.its.length}</small></span></div>`,
      )
      .join("")}</div></div>`;
  }
  h += `<div>${routeHtml()}<button class="lbtn" data-reset="1">Alle vinkjes weghalen</button></div>`;
  $("plan").innerHTML = h;
  tipsNaPlan();
}

let shown = 48;
function renderAanb() {
  const nN = OFF.filter(isNow).length,
    nS = OFF.filter(isSoon).length;
  $("weeks").innerHTML = [
    ["nu", "Nu geldig"],
    ["straks", `Binnenkort (${nS})`],
  ]
    .map(([w, t]) => `<button data-wk="${w}" aria-pressed="${S.when === w}">${t}</button>`)
    .join("");
  $("cats").innerHTML = [["alle", "Alles"], ...CAT]
    .map(
      ([id, n]) =>
        `<button class="chip" data-cat="${id}" aria-pressed="${S.cat === id}">${esc(n)}</button>`,
    )
    .join("");
  const N = near(false),
    q = S.q.trim();
  let L = OFF.filter(
    o =>
      (S.when === "nu" ? isNow(o) : isSoon(o)) &&
      (S.cat === "alle" || o.c === S.cat) &&
      (!S.chain || o.ch === S.chain) &&
      (!S.reach || o.ch in N),
  );
  if (q) L = matches(q, L);
  L.sort((a, b) => (b.e.pct || 0) - (a.e.pct || 0));
  $("meta").textContent =
    `${L.length.toLocaleString("nl-NL")} aanbiedingen${S.reach ? " binnen " + S.km + " km van " + S.town : ""}, hoogste korting eerst`;
  $("grid").innerHTML =
    L.slice(0, shown)
      .map(
        o =>
          `<div class="off"><div class="tx"><b>${esc(o.n)}</b><small>${komma(esc(CHM[o.ch].n), N[o.ch] && km1(N[o.ch].d), (isSoon(o) ? "vanaf " + esc(fdate(o.a)) + " " : "") + "t/m " + esc(fdate(o.b)))}</small>${o.f || HUIS.test(norm(o.n)) ? `<small>${komma(esc(o.f), HUIS.test(norm(o.n)) && "huismerk")}</small>` : ""}${prijsInfo(o) ? `<small>${prijsInfo(o)}</small>` : ""}<span class="lab">${esc(o.d)}</span></div><div class="pr price">${priceHtml(o, 1)}</div><button data-add="${o.id}" aria-label="${esc(o.n)} op mijn lijstje">${ICP}</button></div>`,
      )
      .join("") ||
    `<p class="leeg">${S.when === "straks" && !nS ? "De folders voor volgende week zijn nog niet binnen. Die verschijnen meestal in het weekend." : "Geen aanbiedingen gevonden met deze filters."}</p>`;
  $("more").hidden = L.length <= shown;
}

const TABS = { lijst: "tabLijst", winkels: "tabWinkels", aanb: "tabAanb", inst: "tabInst" };
function tab(t) {
  if (!TABS[t]) t = "lijst";
  const anders = S.tab !== t;
  S.tab = t;
  for (const [id, knop] of Object.entries(TABS)) {
    $(id).hidden = id !== t;
    $(knop).setAttribute("aria-selected", id === t);
  }
  if (t === "aanb") renderAanb();
  if (t === "winkels") tipsNaPlan();
  if (anders) scrollTo(0, 0);
  save();
}
function all() {
  instSamenvatting();
  $("kmV").textContent = S.km + " km";
  renderList();
  if (S.tab === "aanb") renderAanb();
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
function addT(t) {
  t = t.trim();
  if (!t) return;
  const e = S.list.find(i => norm(i.t) === norm(t));
  if (e) e.q++;
  else S.list.push({ t, q: 1, w: true });
  save();
  toast(t + " staat op je lijstje");
  all();
}
