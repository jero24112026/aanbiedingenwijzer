// Knoppen en invoer, en het laden van de acties. Wordt als laatste geladen.
"use strict";
function lijstWeg(i) {
  const it = S.list.splice(i, 1)[0];
  save();
  renderList();
  toast(it.t + " verwijderd", () => {
    S.list.splice(i, 0, it);
    save();
    renderList();
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest("button,input");
  if (!b) return;
  const d = b.dataset;
  if (d.t) tab(d.t);
  else if (d.u) {
    S.list[+d.u].q++;
    save();
    renderList();
  } else if (d.d) {
    const it = S.list[+d.d];
    if (it.q > 1) {
      it.q--;
      save();
      renderList();
    } else lijstWeg(+d.d);
  } else if (d.lopen != null) {
    LOPEN = LOPEN === d.lopen ? "" : d.lopen;
    renderList();
    const terug = [...document.querySelectorAll("[data-lopen]")].find(x => x.dataset.lopen === d.lopen);
    if (terug) terug.focus({ preventScroll: true });
  } else if (d.x) lijstWeg(+d.x);
  else if (d.w) {
    S.list[+d.w].w = b.checked;
    save();
    renderPlan();
  } else if (d.k) {
    S.done = S.done || {};
    S.done[d.k] = b.checked;
    save();
    b.closest(".row").classList.toggle("dn", b.checked);
  } else if (d.copy) {
    navigator.clipboard.writeText(COPY[+d.copy]).then(
      () => toast("Lijst gekopieerd"),
      () => toast("Kopiëren lukt hier niet"),
    );
  } else if (d.reset) {
    S.done = {};
    save();
    renderPlan();
  } else if (d.mv) {
    const [i, dir] = d.mv.split(":").map(Number);
    const r = route();
    const j = i + dir;
    if (j >= 0 && j < r.length) {
      [r[i], r[j]] = [r[j], r[i]];
      S.route = r;
      save();
      renderPlan();
      const det = document.querySelector(".route");
      if (det) det.open = true;
      const bt =
        document.querySelector(`[data-mv="${j}:${dir}"]`) ||
        document.querySelector(`[data-mv="${j}:${-dir}"]`);
      if (bt) bt.focus();
    }
  } else if (d.rr) {
    S.route = null;
    save();
    renderPlan();
    const det = document.querySelector(".route");
    if (det) det.open = true;
  } else if (d.wk) {
    S.when = d.wk;
    shown = 48;
    save();
    renderAanb();
  } else if (d.cat) {
    S.cat = d.cat;
    shown = 48;
    save();
    renderAanb();
  } else if (d.add) {
    addT(OFF[+d.add].n);
  } else if (d.use) {
    const [i, k] = d.use.split("-").map(Number);
    const a = ALT[i][k];
    const row = b.closest(".row");
    const key = row.querySelector("[data-k]").dataset.k;
    const it = S.list.find(x => norm(x.t) === key);
    if (it) {
      const old = it.t;
      it.t = a.n;
      save();
      renderList();
      toast("Vervangen door " + a.n, () => {
        it.t = old;
        save();
        renderList();
      });
    }
  } else if (d.s != null) {
    addT(sug[+d.s]);
    $("addIn").value = "";
    $("sug").hidden = true;
    $("addIn").focus();
  }
});
document.addEventListener("submit", e => {
  const i = e.target.dataset.naamvorm;
  if (i == null) return;
  e.preventDefault();
  naamWijzig(+i, e.target.elements.naam.value);
  const terug = document.querySelectorAll("#items [data-lopen]")[+i];
  if (terug && !$("soortDlg").open) terug.focus({ preventScroll: true });
});
$("clear").onclick = () => {
  const old = S.list,
    mee = S.mee;
  S.list = [];
  S.mee = []; // de winkelkeuze hoorde bij dit lijstje
  save();
  renderList();
  toast("Lijst leeggemaakt", () => {
    S.list = old;
    S.mee = mee;
    save();
    renderList();
  });
};
$("more").onclick = () => {
  shown += 48;
  renderAanb();
};
let sug = [],
  si = 0;
function showSug() {
  const v = $("addIn").value.trim(),
    box = $("sug");
  if (!v) {
    box.hidden = true;
    sug = [];
    return;
  }
  const tk = norm(v).split(" ").filter(Boolean),
    sc = o => {
      const n = norm(o.n);
      let s = mq(tk, o) * 3;
      for (const t of tk) if (n.startsWith(t)) s += 3;
      return s + (isNow(o) ? 1 : 0) - n.length / 60;
    };
  const N = planWinkels();
  const ms = matches(
    v,
    OFF.filter(o => (isNow(o) || isSoon(o)) && o.ch in N),
  ).sort((a, b) => sc(b) - sc(a));
  const seen = new Set(),
    best = [];
  for (const o of ms) {
    const k = norm(o.n);
    if (!seen.has(k) && k !== norm(v)) {
      seen.add(k);
      best.push(o);
    }
    if (best.length > 5) break;
  }
  // Wat je typt staat bovenaan, zodat Enter jouw woord toevoegt en niet een actie die er op lijkt.
  const vraag = onduidelijk(v);
  sug = [v, ...best.map(o => o.n)];
  si = 0;
  box.innerHTML = sug
    .map((s, i) => {
      const o = best[i - 1];
      return `<button data-s="${i}" class="${i === si ? "on" : ""}"><span>${o ? esc(actieNaam(o)) : "“" + esc(s) + "”"}</span><small>${!o && vraag ? "kies daarna welke soort" : o ? esc(CHM[o.ch].n) + (maat(o) ? " · " + esc(maat(o)) : "") + " · " + esc(o.d) + (o.e.p ? " · " + esc(eur(o.e.p)) + (o.e.n > 1 ? " p.st." : "") : "") : "alle acties met dit woord"}</small></button>`;
    })
    .join("");
  box.hidden = false;
}
$("addIn").addEventListener("input", showSug);
$("addIn").addEventListener("keydown", e => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (!sug.length) return;
    e.preventDefault();
    si = (si + (e.key === "ArrowDown" ? 1 : sug.length - 1)) % sug.length;
    [...$("sug").querySelectorAll("[data-s]")].forEach((b, i) => b.classList.toggle("on", i === si));
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (sug.length) addT(sug[si]);
    else addT($("addIn").value);
    $("addIn").value = "";
    $("sug").hidden = true;
  } else if (e.key === "Escape") $("sug").hidden = true;
});
document.addEventListener("pointerdown", e => {
  if (!e.target.closest(".add")) $("sug").hidden = true;
});
$("town").addEventListener("change", () => {
  const t = TWM.get(norm($("town").value));
  if (t) {
    S.town = t.n;
    $("town").value = t.n;
    $("townErr").textContent = "";
    save();
    all();
  } else $("townErr").textContent = "Kies een plaats uit de lijst";
});
$("km").addEventListener("input", () => {
  S.km = +$("km").value;
  save();
  all();
});
for (const k of ["mode", "max", "stop", "park", "doel", "ook"])
  $(k).onchange = () => {
    S[k] = $(k).value;
    instellingenTonen();
    save();
    all();
  };
// De zoekbalk scrolt mee. Wie halverwege de lijst iets anders zoekt, begint weer bij de eerste actie.
function naarResultaat() {
  const d = $("meta").getBoundingClientRect().top - $("zoekvast").getBoundingClientRect().bottom;
  if (d < 0) scrollBy(0, d);
}
$("chainSel").onchange = () => {
  S.chain = $("chainSel").value;
  shown = 48;
  save();
  renderAanb();
  naarResultaat();
};
$("q").addEventListener("input", () => {
  S.q = $("q").value;
  shown = 48;
  save();
  renderAanb();
  naarResultaat();
});

$("towns").innerHTML = TW.map(t => `<option value="${esc(t.n)}">`).join("");
$("town").value = S.town;
$("km").value = S.km;
$("mode").value = S.mode;
$("max").value = S.max;
$("stop").value = S.stop;
$("q").value = S.q;
function start(data) {
  META = data || {};
  OFF = (META.offers || [])
    .filter(o => o && o.w && o.n && o.a && o.b)
    .filter(o => String(o.b) >= TODAY) // eerst verlopen acties eruit: het id is de plek in OFF
    .map((o, i) => ({
      w: String(o.w),
      n: String(o.n),
      f: String(o.f || ""),
      wat: String(o.s || ""), // wat het is, als de folder dat niet zegt (scripts/aanbiedingen/herken.py)
      o: +o.o || null,
      p: +o.p || null,
      r: Array.isArray(o.r) && +o.r[0] > 0 && +o.r[1] >= +o.r[0] ? [+o.r[0], +o.r[1]] : null, // normale prijs verschilt per product
      v: String(o.v || ""), // de prijs hoort alleen bij dit voorbeeld
      d: String(o.d || "Actie"),
      a: String(o.a),
      b: String(o.b),
      c: CATN[o.c] ? o.c : cls(o.n),
      id: i,
      ch: norm(o.w),
      k: norm(o.w + " " + o.n + " " + (o.f || "") + " " + (o.s || "")),
    }));
  OFF.forEach(o => (o.e = est(o)));
  fillBase(OFF);
  build();
  instellingenTonen();
  welkeWinkels();
  const nc = new Set(OFF.map(o => o.ch)).size;
  $("src").textContent = OFF.length
    ? `${OFF.length} echte folderacties van ${nc} winkels, bijgewerkt ${META.updated ? new Date(META.updated).toLocaleString("nl-NL", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "onbekend"}${META.bron ? " (bron: " + META.bron + ")" : ""}. ${echteFilialen() ? "Filialen uit OpenStreetMap (© OpenStreetMap-bijdragers); parkeertarieven zijn schattingen." : "Filiaallocaties en parkeertarieven zijn schattingen."}`
    : "Er zijn op dit moment geen geldige acties geladen. De volgende update haalt de nieuwe folders op.";
  tab(S.tab);
  all();
  schapprijsLaden();
  schapLaden(); // voor de gewone verpakking bij producten zonder actie
}
$("wipe").addEventListener("click", e => {
  const b = e.currentTarget;
  if (!b.dataset.ok) {
    b.dataset.ok = "1";
    b.textContent = "Zeker weten? Klik nog een keer";
    return;
  }
  accountWis().finally(() => {
    wisAlles();
    location.reload();
  });
});

// Eerste bezoek: welkomstscherm, dan de vragenlijst. Daarna alleen nog de melding over favorieten.
function naStart() {
  accountStart();
  const verder = () => {
    if (!RL.klaar) return rondleiding(0);
    favMelding();
    bijAuto();
  };
  if (!lees("welkom", 0)) welkomTonen(() => vragenTonen(true, verder));
  else verder();
}

const json = (url, opt) =>
  fetch(url, opt).then(r => {
    if (!r.ok) throw 0;
    return r.json();
  });
Promise.all([
  json("data/offers.json", { cache: "no-store" }).catch(() => {
    $("src").textContent = "De aanbiedingen konden niet worden geladen.";
    return { offers: [] };
  }),
  json("data/filialen.json").catch(() => null),
  prijzenLaden(),
  json("data/varianten.json").then(variantenZetten).catch(() => null),
  json("data/voeding.json").then(voedingZetten).catch(() => null),
]).then(([data, fil]) => {
  FIL = fil;
  try {
    start(data);
  } finally {
    // Pas daarna het welkomstscherm of de rondleiding, anders lopen ze door het openingsscherm heen.
    openingKlaar().then(naStart);
  }
});

// Een geïnstalleerde app blijft soms dagen openstaan. Is het een nieuwe dag, dan laden we de acties van vandaag.
// Is intussen een winkel dichtgegaan, dan rekent het lijstje meteen met de acties van morgen.
let DICHTWAS = ""; // welke winkels dicht waren toen je de app weglegde
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && isoDag(new Date()) !== TODAY && !WM && !document.querySelector("dialog[open]")) location.reload();
  else if (document.visibilityState === "hidden") DICHTWAS = dichtNu();
  else if (!WM && DICHTWAS !== dichtNu()) all();
});

// Installeerbare app en offline gebruik. Staat er een nieuwe versie klaar, dan laadt de app zichzelf één keer opnieuw:
// meteen als je hem net opent, anders pas als je hem weglegt.
function verversen() {
  const sw = navigator.serviceWorker;
  let had = !!sw.controller; // bij het allereerste bezoek is er niets te verversen
  const bezig = () => performance.now() > 10000 || WM || document.querySelector("dialog[open]") || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  sw.addEventListener("controllerchange", () => {
    if (!had) return (had = true);
    if (!bezig()) return location.reload();
    document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && !WM && location.reload());
  });
  sw.register("sw.js", { updateViaCache: "none" })
    .then(r => document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && r.update().catch(() => {})))
    .catch(() => {});
}
if ("serviceWorker" in navigator && location.protocol === "https:") verversen();
