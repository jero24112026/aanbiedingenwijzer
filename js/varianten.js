// "Welke bedoel je?": veel boodschappen zijn er in soorten (boter: roomboter, margarine, gezouten ...).
// De soorten staan in data/varianten.json; het formaat staat in README.md. De app vraagt het in een pop-up en zet
// het antwoord als duidelijke tekst op het lijstje ("roomboter ongezouten lactosevrij").
// Het antwoord blijft op het toestel, zodat de vraag maar één keer komt:
//   aanbiedingenwijzer.keuzes = { boter: { l: "roomboter ongezouten", e: ["lactosevrij"], n: ["vegan"] } }
//   (l leeg = maakt niet uit, n = wel in je dieet, maar hier niet nodig)
// Het dieet komt uit de vragenlijst (aanbiedingenwijzer.dieet) en staat in de pop-up alvast aan.
"use strict";
let VAR = { extra: [], producten: [] },
  VARGROEP = new Map(), // woord op het lijstje -> product met soorten
  VARSOORT = new Map(), // tekst van een soort -> { g: product, o: soort }
  VARGEZIEN = new Map(),
  KEUZES = lees("keuzes", {}),
  // De open pop-up, één vraag tegelijk: nu = welke vraag, tips = suggesties bij wat je typt,
  // rijen = [{ i: tekst op het lijstje, g, l, e, vrij: zelf getypt, van: de vraag waar deze uit volgt }]
  SV = null;
const DIEETEXTRA = { gluten: "glutenvrij", vega: "vegetarisch" };
// Hierbij gaat het om gezondheid of geloof: dan hoort de verwijzing naar het etiket erbij.
const OPETIKET = /^(lactosevrij|glutenvrij|vegetarisch|vegan|halal|suikervrij|cafeinevrij|parfumvrij)$/;
// Deze woorden begrijpt de app bij elk product, ook als er geen soorten van in de lijst staan.
const ALTIJD = /^(biologisch|lactosevrij|glutenvrij|vegetarisch|vegan|halal|suikervrij)$/;

function variantenZetten(d) {
  VAR = d || { extra: [], producten: [] };
  VARGROEP = new Map();
  VARSOORT = new Map();
  VARGEZIEN = new Map();
  for (const x of VAR.extra) {
    x.wre = new RegExp(`(^| )(?:${x.w})(?= |$)`);
    x.rre = new RegExp(x.r);
  }
  for (const g of VAR.producten) {
    for (const w of [g.k, ...(g.w || [])]) VARGROEP.set(norm(w), g);
    for (const o of g.o) if (o.t || o.ja || o.nee || o.min || o.max) for (const w of [o.l, ...(o.w || [])]) VARSOORT.set(norm(w), { g, o });
  }
}
// Wat de folder zegt, zonder wat er juist niet bij hoort ("m.u.v. 0.0%").
const folderTekst = a => norm((a.n + " " + (a.f || "")).replace(/m\.?u\.?v\b.*|behalve .*|uitgezonderd .*/gi, " ") + " " + (a.wat || ""));
const extraVan = id => VAR.extra.find(x => x.i === id);

// Leest een regel van het lijstje: { g: product, o: soort, e: extra's, t: wat overblijft }.
function variantLezen(t) {
  const k = norm(t);
  if (VARGEZIEN.has(k)) return VARGEZIEN.get(k);
  const ken = (s, e) => {
    const v = VARSOORT.get(s);
    if (v) return { ...v, e, t: s };
    return VARGROEP.has(s) ? { g: VARGROEP.get(s), o: null, e, t: s } : null;
  };
  const kaal = l => l.reduce((s, x) => s.replace(x.wre, " ").replace(/ +/g, " ").trim(), k);
  let uit = ken(k, []);
  if (!uit) {
    // Eerst zo weinig mogelijk woorden weghalen: "roomboter ongezouten lactosevrij" -> "roomboter ongezouten".
    const l = VAR.extra.filter(x => x.wre.test(k)).slice(0, 5);
    const groepen = [...Array(1 << l.length).keys()].map(b => l.filter((x, i) => b & (1 << i))).sort((a, b) => a.length - b.length);
    for (const s of groepen) if (s.length && (uit = ken(kaal(s), s.map(x => x.i)))) break;
    if (!uit) {
      const s = l.filter(x => ALTIJD.test(x.i)),
        rest = kaal(s);
      uit = { g: null, o: null, e: rest ? s.map(x => x.i) : [], t: rest || k };
    }
  }
  VARGEZIEN.set(k, uit);
  return uit;
}

const jaRe = o => (o.ja ? (o.jre = o.jre || new RegExp(o.ja)) : null);
const neeRe = o => (o.nee ? (o.nre = o.nre || new RegExp(o.nee)) : null);
const relevant = (t, a) => actieDelen(a).filter(d => d.ws.some(w => wq(stem(t.split(" ").pop()), [w]) >= 1));
// 2 = deze soort, 1 = de folder zegt niet welke soort ("Lay's chips"), 0 = een andere soort.
function soortPast(g, o, a) {
  const k = folderTekst(a),
    n = o.min || o.max ? eiAantal(a) : 0;
  if (o.min && !(n >= o.min || (!n && isTray(a)))) return 0;
  if (o.max && (n > o.max || isTray(a))) return 0;
  if (o.nee && neeRe(o).test(k)) {
    // Staan er meer producten in de actie, dan is één goede genoeg.
    const d = relevant(o.t || g.k, a);
    if (d.length < 2 || d.every(x => neeRe(o).test(x.k))) return 0;
  }
  if (!o.ja || jaRe(o).test(k)) return 2;
  if (!g.z || o.x || jaRe(o).test(norm(a.n + " " + (a.f || ""))) || (o.t && o.t !== g.k)) return 0;
  return g.o.some(x => x !== o && (x.ja ? jaRe(x).test(k) : x.t && x.t !== g.k && matches(x.t, [a], true).length)) ? 0 : 1;
}
// Voor het lijstje: noemt de folder jouw soort niet, dan zeggen we dat erbij.
function soortTwijfel(t, a) {
  const v = VAR.producten.length ? variantLezen(t) : {};
  return !!v.o && norm(t) !== norm(a.n) && soortPast(v.g, v.o, a) === 1;
}
bedoeld = t => {
  if (!VAR.producten.length) return { t, ok: null };
  const v = variantLezen(t),
    r = v.e.map(i => extraVan(i).rre),
    o = v.o;
  if (!o && !r.length) return { t: v.g ? v.g.k : t, ok: null };
  return {
    t: o ? o.t || v.g.k : v.g ? v.g.k : v.t,
    mag: o ? o.mag : undefined,
    vega: v.e.includes("vegetarisch") || v.e.includes("vegan"),
    ok: a => {
      const k = folderTekst(a);
      return r.every(re => re.test(k)) && (!o || soortPast(v.g, o, a));
    },
  };
};

// --- De vraag ---
const onduidelijk = t => {
  const v = variantLezen(t),
    c = v.g && KEUZES[v.g.k];
  if (!v.g) return null;
  // "Spaghetti" is duidelijk, maar met een glutenvrij dieet vragen we toch even welke.
  if (dieetMist(v).length) return v.g;
  return v.o || (c && !c.l) ? null : v.g;
};
// Wensen uit het dieet die niet op het lijstje staan en die je bij dit product ook niet hebt uitgezet.
function dieetMist(v) {
  const n = (KEUZES[v.g.k] || {}).n || [];
  return dieetExtra(v.g).filter(x => !v.e.includes(x) && !n.includes(x));
}
const variantTekst = (l, e) => [l, ...e.map(i => extraVan(i).t || i)].join(" ");
function dieetExtra(g) {
  const d = lees("dieet", []);
  return (Array.isArray(d) ? d : []).map(x => DIEETEXTRA[x] || x).filter(x => (g.e || []).includes(x));
}
// Maakt van "boter" de soort van de vorige keer. Onbekend: dan blijft het woord staan en komt de vraag.
function metKeuze(t) {
  const v = variantLezen(t);
  if (!v.g || v.o) return t;
  const c = KEUZES[v.g.k];
  if (!c) return t;
  const e = [...new Set([...v.e, ...(c.e || [])])];
  return c.l || e.length ? variantTekst(c.l || v.g.k, e) : t;
}
// Past de tekst op het lijstje aan. Staat die soort er al, dan worden de aantallen opgeteld.
function lijstTekst(oud, nieuw) {
  const it = S.list.find(i => norm(i.t) === norm(oud));
  if (!it || norm(oud) === norm(nieuw)) return;
  const al = S.list.find(i => norm(i.t) === norm(nieuw));
  if (al) {
    al.q += it.q;
    S.list.splice(S.list.indexOf(it), 1);
  } else it.t = nieuw;
}
function soortRij(i) {
  const v = variantLezen(i),
    c = KEUZES[v.g.k];
  return { i, g: v.g, l: v.o ? v.o.l : c ? c.l : null, e: [...v.e, ...dieetMist(v)] };
}
// Vraagt per product welke soort het is. teksten = regels van het lijstje; ook = ook al gekozen soorten tonen.
function soortVragen(teksten, ook) {
  const rijen = [...new Set(teksten)].filter(i => variantLezen(i).g && (ook || onduidelijk(i))).map(soortRij);
  if (!rijen.length || !$("soortDlg").showModal) return false;
  SV = { rijen, nu: 0, tips: [] };
  soortTeken();
  if (!$("soortDlg").open) $("soortDlg").showModal();
  $("soortDlg").scrollTop = 0;
  return true;
}

// --- Zelf typen, met suggesties ---
const woordBegint = (tk, tekst) => tk.every(t => tekst.split(" ").some(w => w.startsWith(t) || stem(w) === stem(t)));
// Bekende boodschappen die passen bij wat je typt: "geraspte" -> "geraspte jonge kaas".
function woordTips(tekst, max) {
  const tk = norm(tekst).split(" ").filter(Boolean),
    uit = new Set();
  if (norm(tekst).length < 2) return [];
  for (const g of VAR.producten) for (const l of [g.k, ...g.o.map(o => o.l)]) if (norm(l) !== norm(tekst) && woordBegint(tk, norm(l))) uit.add(l);
  return [...uit].sort((a, b) => norm(b).startsWith(tk[0]) - norm(a).startsWith(tk[0]) || a.length - b.length).slice(0, max);
}
// De acties van nu die het best passen bij wat je typt, elke naam één keer.
function actieTips(tekst, max) {
  const tk = norm(tekst).split(" ").filter(Boolean),
    N = planWinkels(),
    gezien = new Set([norm(tekst)]),
    sc = o => {
      const n = norm(o.n);
      return mq(tk, o) * 3 + tk.filter(t => n.startsWith(t)).length * 3 + (isNow(o) ? 1 : 0) - n.length / 60;
    };
  return matches(tekst, OFF.filter(o => (isNow(o) || isSoon(o)) && o.ch in N))
    .sort((a, b) => sc(b) - sc(a))
    .filter(o => !gezien.has(norm(o.n)) && gezien.add(norm(o.n)))
    .slice(0, max);
}
// Suggesties in de pop-up: eerst de soorten van dit product, dan andere boodschappen en acties, en altijd je eigen tekst.
function soortTips(g, tekst) {
  let k = norm(tekst);
  if (!k) return [];
  const e = [];
  for (const x of (g.e || []).map(extraVan))
    if (x.wre.test(k)) {
      e.push(x.i);
      k = k.replace(x.wre, " ").replace(/ +/g, " ").trim();
    }
  const eigen = norm(g.k).split(" ").map(stem),
    rest = k.split(" ").filter(w => w && !eigen.includes(stem(w))),
    uit = [],
    bij = (l, ex) => uit.push({ l, e: ex, n: variantTekst(l || g.k, ex) });
  if (rest.length) {
    // Een soort waar het hele woord in staat gaat voor: "jong" is eerst jong en dan pas jong belegen.
    const l = g.o.filter(o => woordBegint(rest, norm([o.n, o.l, ...(o.w || [])].join(" "))));
    for (const o of l.sort((a, b) => a.n.length - b.n.length)) bij(o.l, e);
    for (const x of (g.e || []).map(extraVan)) if (!e.includes(x.i) && woordBegint(rest, norm(x.n))) bij("", [...e, x.i]);
  } else if (e.length) bij("", e);
  const al = new Set([norm(tekst), ...uit.map(t => norm(t.n))]),
    nieuw = n => !al.has(norm(n)) && al.add(norm(n));
  for (const n of woordTips(tekst, 3)) if (nieuw(n)) uit.push({ vrij: n, n });
  for (const o of actieTips(tekst, 3)) if (nieuw(o.n)) uit.push({ vrij: o.n, n: actieNaam(o), bij: `${CHM[o.ch].n} · ${o.d}` });
  return [...uit.slice(0, 7), { vrij: tekst.trim(), n: `“${tekst.trim()}”`, bij: "zo op mijn lijstje" }];
}
function soortKies(r, t) {
  SV.rijen = SV.rijen.filter(x => x.van !== r); // een ander antwoord: de vervolgvraag vervalt
  const v = t.vrij ? variantLezen(t.vrij) : null;
  // Typ je "jonge kaas", dan is dat gewoon een soort van dit product.
  if (v && v.g === r.g) t = { l: v.o ? v.o.l : "", e: v.e };
  r.vrij = t.vrij || null;
  if (r.vrij) return;
  r.l = t.l || r.l || ""; // alleen een wens getypt: de gekozen soort blijft staan
  r.e = [...new Set([...r.e, ...t.e])];
}
function soortTipsTeken() {
  const tekst = $("svIn").value;
  SV.tips = soortTips(SV.rijen[SV.nu].g, tekst);
  $("svKeuzes").hidden = !!SV.tips.length;
  $("svTips").hidden = !SV.tips.length;
  svKnop();
  $("svTips").innerHTML = SV.tips.map((t, i) => `<button type="button" data-sv="tip|${i}"><span>${esc(t.n)}</span>${t.bij ? `<small>${esc(t.bij)}</small>` : ""}</button>`).join("");
}

// "Overslaan" zolang er niets gekozen of getypt is.
function svKnop() {
  const r = SV.rijen[SV.nu],
    laatste = SV.nu === SV.rijen.length - 1,
    leeg = !SV.tips.length && !soortTekst(r),
    b = $("svVerder");
  if (!b) return;
  b.textContent = laatste ? "Klaar" : leeg ? "Overslaan" : "Volgende";
  b.className = leeg && !laatste ? "cp" : "start";
}
const soortVraag = g => g.v || `Welke ${g.k}?`;
const soortTekst = r => r.vrij || (r.l == null && !r.e.length ? null : variantTekst(r.l || r.g.k, r.e));
function soortTeken() {
  const i = SV.nu,
    n = SV.rijen.length,
    r = SV.rijen[i],
    kop = soortVraag(r.g),
    ex = (r.g.e || []).map(extraVan),
    knop = (id, naam, aan) => `<button type="button" class="chip" data-sv="${i}|${id}" aria-pressed="${aan}">${esc(naam)}</button>`;
  SV.tips = [];
  $("soortInhoud").innerHTML =
    (n > 1 ? `<p class="svstap">Vraag ${i + 1} van ${n}</p><progress class="svbalk" max="${n}" value="${i + 1}" aria-hidden="true"></progress>` : "") +
    `<h2 id="svKop" tabindex="-1">${esc(kop)}</h2>` +
    `<label class="svtyp">Typ wat je zoekt, of kies hieronder<input id="svIn" autocomplete="off" enterkeyhint="done" maxlength="80" placeholder="Bijvoorbeeld een soort of merk"></label><div id="svTips" class="svtips" hidden></div>` +
    `<div id="svKeuzes">${r.vrij ? `<p class="svvrij">Je koos: <b>${esc(r.vrij)}</b></p>` : ""}` +
    `<div class="fl" role="group" aria-label="${esc(kop)}">${r.g.o.map((o, j) => knop("o" + j, o.n, !r.vrij && r.l === o.l)).join("")}${knop("a", "Maakt niet uit", !r.vrij && r.l === "")}</div>` +
    (ex.length ? `<p class="svx">Moet het ook zijn:</p><div class="fl" role="group" aria-label="Extra wensen voor ${esc(r.g.k)}">${ex.map(x => knop("e" + x.i, x.n, !r.vrij && r.e.includes(x.i))).join("")}</div>` : "") +
    (ex.some(x => OPETIKET.test(x.i)) ? '<p class="hint">Een wens zoals glutenvrij of lactosevrij telt alleen als de folder het zegt. Lees bij een allergie altijd zelf het etiket.</p>' : "") +
    `</div><div class="svnav">${i ? '<button type="button" class="cp" data-sv="terug">Vorige</button>' : ""}<button type="button" id="svVerder" data-sv="klaar"></button></div>`;
  svKnop();
}
function soortNaar(i) {
  SV.nu = i;
  soortTeken();
  $("soortDlg").scrollTop = 0;
  const k = $("svKop");
  if (k && k.focus) k.focus({ preventScroll: true });
}
// Naar de volgende vraag, of klaar. "Kaas" -> "Geraspt": dan komt meteen de vraag welke geraspte kaas.
function soortVerder() {
  const r = SV.rijen[SV.nu],
    nieuw = soortTekst(r);
  if (nieuw && !SV.rijen.some(x => x.van === r) && andereGroep(r, nieuw)) {
    const t = metKeuze(nieuw);
    if (onduidelijk(t) && !SV.rijen.some(x => x.i === t)) SV.rijen.splice(SV.nu + 1, 0, { ...soortRij(t), van: r });
  }
  if (SV.nu < SV.rijen.length - 1) soortNaar(SV.nu + 1);
  else soortKlaar();
}
const andereGroep = (r, t) => {
  const g = variantLezen(t).g;
  return !!g && g !== r.g;
};
// Zet alle antwoorden op het lijstje. Wat je niet hebt beantwoord, blijft staan zoals het was.
function soortKlaar() {
  if (!SV) return;
  const { rijen } = SV;
  SV = null;
  if ($("soortDlg").open) $("soortDlg").close();
  for (const r of rijen) {
    const nieuw = soortTekst(r);
    if (!nieuw) continue;
    // Eigen tekst onthouden we niet: anders zou "kaas" voortaan altijd dat ene merk worden.
    if (!r.vrij && r.l != null) {
      const n = dieetExtra(r.g).filter(x => !r.e.includes(x));
      KEUZES = { ...KEUZES, [r.g.k]: { l: r.l, e: r.e, ...(n.length ? { n } : {}) } };
    }
    lijstTekst(r.i, nieuw);
    if (andereGroep(r, nieuw)) lijstTekst(nieuw, metKeuze(nieuw));
  }
  bewaar("keuzes", KEUZES);
  ZOEK = { van: null, m: new Map() }; // het plan opnieuw laten zoeken
  save();
  all();
}
// Na het toevoegen van producten: vul de vorige keuze in en vraag de rest.
function soortNaToevoegen(teksten) {
  if (!VAR.producten.length) return;
  const na = teksten.map(t => {
    const n = metKeuze(t);
    lijstTekst(t, n);
    return n;
  });
  soortVragen(na);
}

// --- Op het lijstje ---
function soortHtml(t, open) {
  const v = variantLezen(t);
  if (!v.g || (!open && !onduidelijk(t))) return "";
  return `<button class="lbtn soort" data-soort="${esc(t)}">${v.o || !onduidelijk(t) ? "Andere soort kiezen" : "Kies welke soort"}</button>`;
}
function soortMelding() {
  const n = S.list.filter(i => onduidelijk(i.t)).length;
  return n > 1 ? `<li class="svmeld"><button class="cp" data-soort="">Kies bij ${n} producten welke soort je bedoelt</button></li>` : "";
}

$("soortSluit").onclick = () => $("soortDlg").close();
$("soortDlg").onclose = soortKlaar; // ook wie op het kruisje tikt, houdt zijn keuze
document.addEventListener("click", e => {
  const b = e.target.closest("[data-soort],[data-sv]"),
    d = b && b.dataset;
  if (!d) return;
  if (d.soort != null) return void soortVragen(d.soort ? [d.soort] : S.list.map(i => i.t), !!d.soort);
  if (!SV) return;
  if (d.sv === "klaar") return soortEnter();
  if (d.sv === "terug") return soortNaar(SV.nu - 1);
  const [i, id] = d.sv.split("|");
  if (i === "tip") return soortTip(SV.tips[+id]);
  const r = SV.rijen[+i],
    uit = r.vrij; // een knop vervangt wat je zelf typte
  SV.rijen = SV.rijen.filter(x => x.van !== r);
  r.vrij = null;
  if (id === "a") r.l = r.l === "" && !uit ? null : "";
  else if (id[0] === "o") {
    const l = r.g.o[+id.slice(1)].l;
    r.l = r.l === l && !uit ? null : l;
  } else r.e = r.e.includes(id.slice(1)) ? r.e.filter(x => x !== id.slice(1)) : [...r.e, id.slice(1)];
  // Geen extra wensen bij dit product: na één tik door naar de volgende vraag.
  if (r.l != null && !(r.g.e || []).length) return soortVerder();
  const y = $("soortDlg").scrollTop;
  soortTeken();
  $("soortDlg").scrollTop = y;
  const f = $("soortInhoud").querySelector(`[data-sv="${d.sv}"]`);
  if (f) f.focus({ preventScroll: true });
});
function soortTip(t) {
  const r = SV.rijen[SV.nu];
  soortKies(r, t);
  // Je eigen tekst is het hele antwoord; bij een soort kun je nog een wens aantikken.
  if (r.vrij || !(r.g.e || []).length) return soortVerder();
  soortNaar(SV.nu);
}
// Enter of Volgende terwijl er nog tekst staat: neem de bovenste suggestie van dit product, anders je eigen tekst.
function soortEnter() {
  const l = SV.tips;
  if (l.length) soortKies(SV.rijen[SV.nu], l[0].vrij ? l[l.length - 1] : l[0]);
  soortVerder();
}
document.addEventListener("input", e => {
  if (SV && e.target.id === "svIn") soortTipsTeken();
});
document.addEventListener("keydown", e => {
  if (!SV || e.target.id !== "svIn" || e.key !== "Enter") return;
  e.preventDefault();
  if (SV.tips.length) soortEnter();
});
