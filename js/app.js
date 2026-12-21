// Knoppen en invoer, en het laden van de acties. Wordt als laatste geladen.
"use strict";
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
    }
  } else if (d.x) {
    const i = +d.x,
      it = S.list.splice(i, 1)[0];
    save();
    renderList();
    toast(it.t + " verwijderd", () => {
      S.list.splice(i, 0, it);
      save();
      renderList();
    });
  } else if (d.w) {
    S.list[+d.w].w = b.checked;
    save();
    renderList();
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
  } else if (d.bulk) {
    const v = $("bulkIn").value;
    let n = 0;
    for (let line of v.split(/\n|;|,(?!\d)/)) {
      line = line.replace(/^[\s•*\-–]+|\s+$/g, "");
      if (!line) continue;
      let q = 1,
        m;
      if ((m = line.match(/^(\d+)\s*(?:x|×|stuks?)?\s+(.+)$/i))) {
        q = +m[1];
        line = m[2];
      } else if ((m = line.match(/^(.+?)\s*(?:x|×)\s*(\d+)$/i))) {
        line = m[1];
        q = +m[2];
      }
      const e = S.list.find(i => norm(i.t) === norm(line));
      if (e) e.q += q;
      else S.list.push({ t: line, q, w: true });
      n++;
    }
    save();
    $("bulkIn").value = "";
    $("bulk").open = false;
    all();
    toast(n + " producten toegevoegd");
  } else if (d.s != null) {
    addT(sug[+d.s]);
    $("addIn").value = "";
    $("sug").hidden = true;
    $("addIn").focus();
  }
});
// Onthoud welke producten zijn opengeklapt, want het lijstje wordt vaak opnieuw getekend.
document.addEventListener(
  "toggle",
  e => {
    const k = e.target.dataset && e.target.dataset.it;
    if (k) OPEN[e.target.open ? "add" : "delete"](k);
  },
  true,
);
$("clear").onclick = () => {
  const old = S.list;
  S.list = [];
  save();
  renderList();
  toast("Lijst leeggemaakt", () => {
    S.list = old;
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
  const ms = matches(
    v,
    OFF.filter(o => isNow(o) || isSoon(o)),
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
  sug = [...best.map(o => o.n), v];
  si = 0;
  box.innerHTML = sug
    .map((s, i) => {
      const o = best[i];
      return `<button data-s="${i}" class="${i === si ? "on" : ""}"><span>${o ? esc(s) : "“" + esc(s) + "”"}${i === 0 && o ? " <em>beste match</em>" : ""}</span><small>${o ? esc(CHM[o.ch].n) + ": " + esc(o.d) : "alle acties met dit woord"}</small></button>`;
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
for (const k of ["mode", "max", "stop"])
  $(k).onchange = () => {
    S[k] = $(k).value;
    save();
    all();
  };
$("reach").onchange = () => {
  S.reach = $("reach").checked;
  shown = 48;
  save();
  renderAanb();
};
$("chainSel").onchange = () => {
  S.chain = $("chainSel").value;
  shown = 48;
  save();
  renderAanb();
};
$("q").addEventListener("input", () => {
  S.q = $("q").value;
  shown = 48;
  save();
  renderAanb();
});

$("towns").innerHTML = TW.map(t => `<option value="${esc(t.n)}">`).join("");
$("town").value = S.town;
$("km").value = S.km;
$("mode").value = S.mode;
$("max").value = S.max;
$("stop").value = S.stop;
$("reach").checked = S.reach;
$("q").value = S.q;
function start(data) {
  META = data || {};
  OFF = (META.offers || [])
    .filter(o => o && o.w && o.n && o.a && o.b)
    .map((o, i) => ({
      w: String(o.w),
      n: String(o.n),
      f: String(o.f || ""),
      o: +o.o || null,
      p: +o.p || null,
      d: String(o.d || "Actie"),
      a: String(o.a),
      b: String(o.b),
      c: CATN[o.c] ? o.c : cls(o.n),
      id: i,
      ch: norm(o.w),
      k: norm(o.w + " " + o.n + " " + (o.f || "")),
    }))
    .filter(o => o.b >= TODAY);
  OFF.forEach(o => (o.e = est(o)));
  fillBase(OFF);
  build();
  $("chainSel").innerHTML =
    '<option value="">Alle winkels</option>' +
    CH.filter(c => OFF.some(o => o.ch === c.id))
      .map(c => `<option value="${c.id}">${esc(c.n)}</option>`)
      .join("");
  instellingenTonen();
  const nc = new Set(OFF.map(o => o.ch)).size;
  $("src").textContent = OFF.length
    ? `${OFF.length} echte folderacties van ${nc} winkels, bijgewerkt ${META.updated ? new Date(META.updated).toLocaleString("nl-NL", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "onbekend"}${META.bron ? " (bron: " + META.bron + ")" : ""}. ${echteFilialen() ? "Filialen uit OpenStreetMap (© OpenStreetMap-bijdragers); parkeertarieven zijn schattingen." : "Filiaallocaties en parkeertarieven zijn schattingen."}`
    : "Er zijn op dit moment geen geldige acties geladen. De volgende update haalt de nieuwe folders op.";
  $("aanbSub").textContent = OFF.length
    ? `${OFF.length.toLocaleString("nl-NL")} acties van ${nc} winkels${META.updated ? ", bijgewerkt " + fdate(META.updated.slice(0, 10)) : ""}`
    : "Er zijn nu geen acties geladen";
  tab(S.tab);
  all();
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

// Eerste bezoek: welkomstscherm, dan de rondleiding. Daarna alleen nog de melding over favorieten.
function naStart() {
  accountStart();
  const verder = () => (RL.klaar ? favMelding() : rondleiding(0));
  if (!lees("welkom", 0)) welkomTonen(verder);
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
]).then(([data, fil]) => {
  FIL = fil;
  start(data);
  naStart();
});

// Installeerbare app en offline gebruik.
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
