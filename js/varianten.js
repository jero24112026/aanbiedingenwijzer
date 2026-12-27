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
  SV = null; // de open pop-up: { rijen: [{ i: tekst op het lijstje, g, l, e }], klaar }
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
// Vraagt per product welke soort het is. teksten = regels van het lijstje; ook = ook al gekozen soorten tonen.
function soortVragen(teksten, ook) {
  const rijen = [];
  for (const i of new Set(teksten)) {
    const v = variantLezen(i);
    if (!v.g || (!ook && !onduidelijk(i))) continue;
    const c = KEUZES[v.g.k];
    rijen.push({ i, g: v.g, l: v.o ? v.o.l : c ? c.l : null, e: [...v.e, ...dieetMist(v)] });
  }
  if (!rijen.length || !$("soortDlg").showModal) return false;
  SV = { rijen };
  soortTeken();
  if (!$("soortDlg").open) $("soortDlg").showModal();
  $("soortDlg").scrollTop = 0;
  return true;
}
function soortTeken() {
  const een = SV.rijen.length === 1,
    knop = (r, id, n, aan) => `<button type="button" class="chip" data-sv="${r}|${id}" aria-pressed="${aan}">${esc(n)}</button>`;
  const rij = (r, i) => {
    const kop = r.g.v || `Welke ${r.g.k}?`,
      ex = (r.g.e || []).map(extraVan);
    return (
      `<section class="svrij">${een ? "" : `<h3>${esc(kop)}</h3>`}<div class="fl" role="group" aria-label="${esc(kop)}">` +
      r.g.o.map((o, j) => knop(i, "o" + j, o.n, r.l === o.l)).join("") +
      knop(i, "a", "Maakt niet uit", r.l === "") +
      `</div>${ex.length ? `<p class="svx">Moet het ook zijn:</p><div class="fl" role="group" aria-label="Extra wensen voor ${esc(r.g.k)}">${ex.map(x => knop(i, "e" + x.i, x.n, r.e.includes(x.i))).join("")}</div>` : ""}</section>`
    );
  };
  const etiket = SV.rijen.some(r => (r.g.e || []).some(x => OPETIKET.test(x)));
  $("soortInhoud").innerHTML =
    `<h2>${een ? esc(SV.rijen[0].g.v || `Welke ${SV.rijen[0].g.k}?`) : "Welke bedoel je?"}</h2><p class="hint">Dan laten we alleen acties zien die kloppen. We onthouden je keuze; aanpassen kan op je lijstje.</p>` +
    SV.rijen.map(rij).join("") +
    (etiket ? '<p class="hint">Een wens zoals glutenvrij of lactosevrij telt alleen als de folder het zegt. Lees bij een allergie altijd zelf het etiket.</p>' : "") +
    '<button type="button" class="start svklaar" data-sv="klaar">Klaar</button>';
}
function soortKlaar() {
  if (!SV) return;
  const { rijen } = SV;
  SV = null;
  if ($("soortDlg").open) $("soortDlg").close();
  const door = [];
  for (const r of rijen) {
    if (r.l == null && !r.e.length) continue; // niets gekozen: het woord blijft staan
    if (r.l != null) {
      const n = dieetExtra(r.g).filter(x => !r.e.includes(x));
      KEUZES = { ...KEUZES, [r.g.k]: { l: r.l, e: r.e, ...(n.length ? { n } : {}) } };
    }
    const nieuw = variantTekst(r.l || r.g.k, r.e);
    lijstTekst(r.i, nieuw);
    // "Saus" -> "Ketchup" -> welke ketchup? Dezelfde vraag komt nooit twee keer.
    if (r.l && VARGROEP.get(norm(r.l)) && VARGROEP.get(norm(r.l)) !== r.g) door.push(nieuw);
  }
  bewaar("keuzes", KEUZES);
  ZOEK = { van: null, m: new Map() }; // het plan opnieuw laten zoeken
  save();
  all();
  if (door.length) soortNaToevoegen(door);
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
  if (d.sv === "klaar") return soortKlaar();
  if (!SV) return;
  const [i, id] = d.sv.split("|"),
    r = SV.rijen[+i];
  if (id === "a") r.l = r.l === "" ? null : "";
  else if (id[0] === "o") r.l = r.l === r.g.o[+id.slice(1)].l ? null : r.g.o[+id.slice(1)].l;
  else r.e = r.e.includes(id.slice(1)) ? r.e.filter(x => x !== id.slice(1)) : [...r.e, id.slice(1)];
  // Eén product zonder extra wensen: na één tik klaar.
  if (SV.rijen.length === 1 && r.l != null && !(r.g.e || []).length) return soortKlaar();
  const y = $("soortDlg").scrollTop;
  soortTeken();
  $("soortDlg").scrollTop = y;
  const f = $("soortInhoud").querySelector(`[data-sv="${d.sv}"]`);
  if (f) f.focus({ preventScroll: true });
});
