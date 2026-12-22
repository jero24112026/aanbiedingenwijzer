// Het scherm tekenen: lijstje, plan en aanbiedingen.
"use strict";
function renderList() {
  $("cnt").textContent = S.list.length;
  const nowP = OFF.filter(isNow);
  $("items").innerHTML = S.list.length
    ? S.list
        .map((it, i) => {
          const n = matches(it.t, nowP).length;
          return `<li><div><div class="nm"><button class="fav" data-fav="${esc(it.t)}" aria-pressed="${isFav(it.t)}" aria-label="Favoriet">${isFav(it.t) ? "★" : "☆"}</button>${esc(it.t)}</div><small>${n ? n + (n === 1 ? " actie" : " acties") + " gevonden" : "Nu geen actie gevonden"}</small><label class="wt"><input type="checkbox" data-w="${i}" ${it.w ? "checked" : ""}> Mag wachten op een betere actie</label></div><div class="qty"><button data-d="${i}" aria-label="Minder">−</button><span>${it.q}</span><button data-u="${i}" aria-label="Meer">+</button></div><button class="x" data-x="${i}" aria-label="Verwijder">×</button></li>`;
        })
        .join("")
    : '<li class="empty">Je lijstje is leeg. Typ hierboven wat je nodig hebt, of plak een heel lijstje.</li>';
  $("bestelKnop").hidden = !S.list.length;
  renderFav();
  renderPlan();
}
const COPY = [];
let WM = null; // de winkel in winkelmodus
let ALT = [];
function renderPlan() {
  const el = $("plan");
  COPY.length = 0;
  ALT = [];
  KEUS = [];
  spaarZet(null);
  if (vakantiePlan(el)) return;
  if (!OFF.length) {
    el.innerHTML = '<h2>Waar haal je wat</h2><p class="empty">Nog geen aanbiedingen geladen.</p>';
    return;
  }
  if (!TWM.has(norm(S.town))) {
    el.innerHTML = '<h2>Waar haal je wat</h2><p class="empty">Kies eerst je woonplaats bovenaan.</p>';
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
    known = 0,
    unk = 0,
    nod = 0,
    apx = false;
  R.its.forEach((x, j) => {
    const o = B.pick[j];
    if (o) {
      sv += o.e.sav * x.it.q;
      if (o.e.p) known += o.e.p * stuks(o, x.it.q);
      else unk++;
      if (o.e.approx) apx = true;
    } else if (!B.weg[j]) nod++;
  });
  spaarZet(sv, apx);
  const used = B.mem.filter(c => B.waar.includes(c));
  const pkT = car() ? r2(used.reduce((a, c) => a + (R.N[c] ? pkCost(R.N[c].b.pk) : 0), 0)) : 0;
  const wsave = r2(R.waits.reduce((a, w) => a + w.save, 0));
  let h = `<h2>Waar haal je wat</h2><div class="best"><div class="big price">${apx ? "≈ " : ""}${eur(r2(sv))}</div><p>besparing met acties bij <b>${esc(used.map(c => CHM[c].n).join(" + ") || "—")}</b>${known ? ` · actieprijzen samen ${eur(r2(known))}${unk ? ` (plus ${unk} ${unk === 1 ? "product" : "producten"} zonder bekende prijs)` : ""}` : ""}${car() ? (pkT ? ` · parkeren ca. ${eur(pkT)}` : " · gratis parkeren") : ""}</p>${nod ? `<p>${nod} ${nod === 1 ? "product heeft" : "producten hebben"} nu geen actie in de buurt: die haal je bij ${esc(CHM[B.basis].n)}.</p>` : ""}${wsave > 0 ? `<div class="w">Wacht je met ${R.waits.length} ${R.waits.length === 1 ? "product" : "producten"} tot de volgende folder, dan bespaar je nog ${apx ? "ongeveer " : ""}${eur(wsave)} extra.</div>` : ""}</div>`;
  const RT = route();
  for (const c of B.mem) {
    const rows = R.its
      .map((x, j) => {
        const o = B.pick[j];
        return B.waar[j] === c ? { x, o, a: aisle(x, o || B.was[j]), w: B.weg[j], was: B.was[j] } : null;
      })
      .filter(Boolean);
    if (!rows.length) continue;
    rows.sort((p, q) => RT.indexOf(p.a) - RT.indexOf(q.a));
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
              (i === 0 || rows[i - 1].a !== r.a ? "\n" + AIS[r.a] + "\n" : "") +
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
      `<div class="store${WM === c ? " wm-actief" : ""}" data-c="${c}"><h3>${esc(ch.n)}${S.vast.includes(c) ? " <small>vaste winkel</small>" : ""} <small>${nb ? km1(nb.d) + " · " + mins(nb.d) + " · " : ""}${rows.length} ${rows.length === 1 ? "product" : "producten"}</small></h3><div class="pk ${car() ? "" : "off2"}">${nb ? (car() ? esc(pkTxt(nb.b.pk)) : S.mode === "fiets" ? "Fiets: gratis stallen" : "Te voet: geen parkeerkosten") : "Geen filiaal gevonden in de buurt"}<span class="knoppen">${kaartKnop(c)}<button class="cp" data-wm="${c}">Winkelmodus</button><button class="cp" data-copy="${ix}">Kopieer lijst</button></span></div>` +
      rows
        .map(({ x, o, a, w, was }, ri) => {
          const key = norm(x.it.t);
          const hd =
            ri === 0 || rows[ri - 1].a !== a
              ? `<div class="aisle">${ri + 1 > 0 ? "" : ""}${AIS[a]}</div>`
              : "";
          const open = w && w.k === "open";
          const al = w ? [] : alts(x, o, R.nowP);
          const ai = ALT.length;
          ALT.push(al);
          return (
            hd +
            `<div class="row ${dn[key] ? "dn" : ""}" data-actie="${o ? esc(actieKey(o)) : ""}"><label class="ck"><input type="checkbox" data-k="${esc(key)}" ${dn[key] ? "checked" : ""} ${open ? "disabled" : ""}><span><b>${esc(x.it.t)} × ${x.it.q}</b>${o ? `<small>${esc(o.n)} · ${esc(o.f)} · t/m ${esc(fdate(o.b))}${HUIS.test(norm(o.n)) ? " · huismerk" : ""}${prijsInfo(o)}${o.gh ? " · " + esc(o.gh.txt) : ""}</small>` : `<small>${open ? "Niet aanwezig bij " + esc(ch.n) : "Geen actie: normale prijs"}</small>`}${w && w.k === "neem" ? "<small>Alternatief, want je product was er niet</small>" : w && w.k === "elders" ? "<small>Niet aanwezig in de vorige winkel</small>" : ""}</span></label><div class="price">${o ? `<span class="stk">${esc(o.d)}</span><br>${priceHtml(o, x.it.q)}` : ""}</div>${al.length ? `<details class="alt"><summary>${al.length} ${al.length === 1 ? "alternatief" : "alternatieven"}${al.some(a => HUIS.test(norm(a.n))) ? ", ook huismerk" : ""}</summary>${al.map((a, k) => `<div><span><b>${esc(CHM[a.ch].n)}</b> · ${esc(a.n)} ${esc(a.f)}${HUIS.test(norm(a.n)) ? " · <em>huismerk</em>" : ""}<br><span class="stk">${esc(a.d)}</span> ${a.e.p ? eur(a.e.p) + " p.st." : ""}</span><button class="cp" data-use="${ai}-${k}">Kies</button></div>`).join("")}</details>` : ""}${w ? wegHtml(x, was, c, w, R) : wegKnop(key)}</div>`
          );
        })
        .join("") +
      "</div>";
  }
  h +=
    wegOverHtml(R) +
    routeHtml() +
    `<button class="lbtn" data-reset="1">Alle vinkjes weghalen</button><div class="sec"><h3>Slim wachten</h3>`;
  h += R.waits.length
    ? "<p>Voor deze producten start binnenkort een betere actie binnen je reisafstand.</p>" +
      R.waits
        .map(
          w =>
            `<div class="wait"><div><b>${esc(w.x.it.t)}</b> × ${w.x.it.q}</div><div class="s price">${w.s.e.approx ? "≈ " : ""}−${eur(w.save)}</div><small>${esc(w.s.n)} ${esc(w.s.f)} bij ${esc(CHM[w.s.ch].n)}: ${esc(w.s.d)}${w.s.e.p ? " (" + eur(w.s.e.p) + " p.st.)" : ""}, vanaf ${esc(fdate(w.s.a))}</small></div>`,
        )
        .join("")
    : `<p>${OFF.some(isSoon) ? "Geen van je producten wordt binnenkort goedkoper. Gewoon nu halen." : "De folders voor volgende week zijn nog niet binnen. Die verschijnen meestal zondag of maandag."}</p>`;
  h += "</div>";
  if (R.per.length) {
    const mx = Math.max(...R.per.map(p => p.sv), 0.01);
    h +=
      `<div class="sec"><h3>Wie heeft de meeste acties voor jou</h3><p>Producten van je lijstje in de aanbieding, en de geschatte besparing.</p><div class="bars">` +
      R.per
        .slice(0, 8)
        .map(
          p =>
            `<div><span>${esc(CHM[p.c].n)}</span><i style="width:${Math.max(4, (p.sv / mx) * 100)}%"></i><span class="price">${eur(p.sv)} <small>${p.n} van ${R.its.length}</small></span></div>`,
        )
        .join("") +
      "</div></div>";
  }
  if (apx)
    h +=
      '<p class="hint">≈ Bij acties zonder vermelde normale prijs, zoals 1+1 gratis, is de besparing geschat.</p>';
  el.innerHTML = h;
  tipsNaPlan();
}

let shown = 48;
function renderAanb() {
  const nN = OFF.filter(isNow).length,
    nS = OFF.filter(isSoon).length;
  $("weeks").innerHTML = [
    ["nu", `Nu geldig (${nN})`],
    ["straks", `Binnenkort (${nS})`],
  ]
    .map(([w, t]) => `<button class="chip" data-wk="${w}" aria-pressed="${S.when === w}">${t}</button>`)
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
    `${L.length} aanbiedingen${S.reach ? " binnen " + S.km + " km van " + S.town : ""}, hoogste korting eerst.`;
  $("grid").innerHTML =
    L.slice(0, shown)
      .map(
        o =>
          `<div class="off"><div class="ch"><span style="--h:${tint(o.ch)}">${esc(CHM[o.ch].n)}${N[o.ch] ? " · " + km1(N[o.ch].d) : ""}</span><span>${esc(CATN[o.c])}</span></div><h4>${esc(o.n)}</h4><div class="sz">${esc(o.f)}</div><div><span class="stk">${esc(o.d)}</span></div>${o.e.p ? `<div class="pr price">${eur(o.e.p)}${exBtw(o)}</div>` : `<div class="np">Prijs verschilt per product${o.e.sav ? `<br><b class="price">≈ ${eur(o.e.sav)} voordeel p.st.</b>` : ""}</div>`}${o.e.o ? `<s class="price">${/elders/.test(o.d) ? "elders" : "normaal"} ${eur(o.e.o)}</s>` : ""}${prijsInfo(o) ? `<div class="pv">${prijsInfo(o).slice(3)}</div>` : ""}${HUIS.test(norm(o.n)) ? '<div class="vd">Huismerk</div>' : ""}<div class="vd">${isSoon(o) ? "vanaf " + esc(fdate(o.a)) + " " : ""}t/m ${esc(fdate(o.b))}</div><button data-add="${o.id}">+ Op mijn lijstje</button></div>`,
      )
      .join("") ||
    `<p class="empty">${S.when === "straks" && !nS ? "De folders voor volgende week zijn nog niet binnen. Die verschijnen meestal in het weekend." : "Geen aanbiedingen gevonden met deze filters."}</p>`;
  $("more").hidden = L.length <= shown;
}

function tab(t) {
  S.tab = t;
  $("lijst").hidden = t !== "lijst";
  for (const [id, nm] of [["lijst", "Lijst"], ["aanb", "Aanb"], ["winkels", "Winkels"], ["profiel", "Profiel"]]) {
    $(id).hidden = t !== id;
    $("tab" + nm).setAttribute("aria-selected", t === id);
  }
  if (t === "aanb") renderAanb();
  if (t === "winkels") renderWinkels();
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
