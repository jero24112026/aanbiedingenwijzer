// Receptregels omzetten naar winkelproducten: "1 el kaneel" wordt een potje kaneelpoeder, "2 bosui" een bosje.
// Alles gebeurt op het toestel. De woordenlijst (data/ingredienten.json) laadt pas als hij nodig is.
// Ook andere onderdelen gebruiken dit: await ingLaden(), daarna ingredientenNaarProducten(regels).
"use strict";
let ING = null; // { producten, op: Map van zoeknaam naar product }

const ingSchoon = s =>
  String(s)
    .replace(/[’'`]s\b/g, "s")
    .replace(/half[\s-]*om[\s-]*half[\s-]*/gi, "halfomhalf ");
// Enkelvoud en verkleinwoord: "aardappeltjes" en "aardappelen" worden allebei "aardappel".
const ingKlein = w => stem(w.length > 5 ? w.replace(/(tjes|tje|jes|je)$/, "") : w);
const ingSleutel = (woorden, f) => woorden.map(f).join(" ");

function ingZet(data) {
  const op = new Map(),
    namen = data.producten.flatMap(p => [p.t, ...(p.s || [])].map(n => [norm(ingSchoon(n)).split(" "), p]));
  // Eerst de exacte namen, dan pas de verkleinwoorden, zodat "broodjes" geen "brood" wordt.
  for (const f of [w => w, stem, ingKlein])
    for (const [n, p] of namen) {
      const k = ingSleutel(n, f);
      if (!op.has(k)) op.set(k, p);
    }
  ING = { producten: data.producten, op };
  return ING;
}
let ingBezig = null;
function ingLaden() {
  if (ING) return Promise.resolve(ING);
  ingBezig =
    ingBezig ||
    fetch("data/ingredienten.json")
      .then(r => (r.ok ? r.json() : Promise.reject(new Error("ingredienten"))))
      .then(ingZet)
      .finally(() => (ingBezig = null));
  return ingBezig;
}

// --- Hoeveelheden ---
const ING_GETAL = { een: 1, "één": 1, halve: 0.5, half: 0.5, anderhalve: 1.5, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, twaalf: 12, paar: 2, enkele: 2 };
const ING_BREUK = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };
// Eenheden: [soort, factor]. m = gram of milliliter, st = losse stuks (teentjes, takjes), pak = hele verpakking.
const ING_EENHEID = {};
for (const [soort, factor, namen] of [
  ["m", 1, "g gr gram ml milliliter"],
  ["m", 10, "cl"],
  ["m", 100, "dl ons"],
  ["m", 500, "pond"],
  ["m", 1000, "kg kilo kilogram l liter ltr"],
  ["m", 15, "el eetl eetlepel eetlepels scheut scheutje scheutjes"],
  ["m", 5, "tl theel theelepel theelepels"],
  ["m", 1, "snuf snufje snufjes mespunt mespuntje mespuntjes druppel druppels druppeltje"],
  ["m", 10, "klont klontje klontjes"],
  ["m", 15, "hand handje handjes handvol handjevol"],
  ["m", 150, "kop kopje kopjes"],
  ["m", 200, "glas glazen cup cups"],
  ["st", 1, "stuk stuks teen teentje teentjes tenen takje takjes tak takken blad blaadje blaadjes bladeren stengel stengels stengeltje stelen steel plak plakje plakjes plakken schijf schijfje schijfjes schijven blokje blokjes stokje stokjes korrel korrels reep repen sneetje sneetjes vel vellen stronk stronken stronkje stronkjes"],
  ["pak", 1, "pak pakje pakjes pakken blik blikje blikjes blikken pot potje potjes potten zak zakje zakjes zakken fles flesje flesjes flessen bos bosje bosjes bossen bakje bakjes doos doosje doosjes krop kroppen net netje netjes bol bollen rol rollen tube tubes tubetje kuipje kuipjes beker bekers bekertje tros trossen struik struikje krat kratje sixpack"],
])
  for (const n of namen.split(" ")) ING_EENHEID[n] = [soort, factor, n];
// Afkortingen die alleen achter een getal een eenheid zijn.
const ING_KORT = /^(g|gr|ml|cl|dl|kg|l|ltr)$/;

// Woorden die niets zeggen over wat je koopt.
const ING_LOS = new Set(
  "grote groot kleine klein middelgrote middelgroot flinke flink verse vers dikke dik dunne dun rijpe rijp fijne fijn grove grof gesneden fijngesneden gesnipperd gesnipperde fijngesnipperd fijngesnipperde fijngehakt fijngehakte gehakte geplet geplette geperst geperste geschild geschilde gewassen geraspte geraspt gekookte gekookt gebakken gedroogde ontdooide gepelde gepeld ontpitte uitgelekt uitgelekte gesmolten afgestreken volle goede lekkere vierge extra milde de het een der van voor per naar smaak ongeveer circa ca plm evt eventueel eventuele optioneel beetje wat half halve royale snel stuk stukje stukjes blokjes reepjes ringen ringetjes plakjes ongekookte ongekookt".split(" "),
);

// Een regel in woorden, met per woord de oorspronkelijke schrijfwijze.
function ingWoorden(tekst) {
  return ingSchoon(tekst)
    .replace(/(\d)\s*[½¼¾⅓⅔]/g, m => String(+m[0] + ING_BREUK[m[m.length - 1]]))
    .replace(/[½¼¾⅓⅔]/g, c => ` ${ING_BREUK[c]} `)
    .replace(/(\d+)\s+(\d)\s*[/⁄]\s*(\d)(?!\d)/g, (m, a, b, c) => (+c ? +a + b / c : m))
    .replace(/(\d+)\s*[/⁄]\s*(\d+)/g, (m, b, c) => (+c ? b / c : m))
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/(\d+(?:\.\d+)?)\s*(?:-|–|à|a|tot|of)\s*(\d+(?:\.\d+)?)/gi, "$2") // 2-3 uien: neem de hoogste
    .replace(/(\d)\s*[x×](?=\s)/gi, "$1 ")
    .replace(/(\d)([a-z])/gi, "$1 $2")
    .split(/[^\p{L}\p{N}.+&]+/u)
    .map(w => w.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean)
    .map(o => ({ o, n: norm(o), v: /^\d+(\.\d+)?$/.test(o) ? +o : null }))
    .filter(w => w.n)
    // "gehakte peterselie" is geen gehakt, maar "gehakte tomaten" staan wel in de woordenlijst.
    .filter((w, i, l) => !(w.n === "gehakte" && l[i + 1] && !/^tomat/.test(l[i + 1].n)));
}

// Het langste bekende product in een rij woorden: { p, i, n } (begin en aantal woorden).
function ingVind(w, van = 0, tot = w.length) {
  let best = null;
  for (let i = van; i < tot; i++)
    for (let n = Math.min(5, tot - i); n > (best ? best.n : 0); n--) {
      const k = w.slice(i, i + n).map(x => x.n);
      const p = [x => x, stem, ingKlein].reduce((r, f) => r || ING.op.get(ingSleutel(k, f)), null);
      if (p) {
        best = { p, i, n };
        break;
      }
    }
  return best;
}
const ingLos = w => w.filter(x => !ING_LOS.has(x.n) && (x.n.length > 1 || x.v != null));
// Eerst met alle woorden ("geraspte kaas"), dan zonder de bijzaken ("geraspte wortel" wordt "wortel").
function ingZoek(w) {
  const a = ingVind(w),
    los = ingLos(w),
    b = ingVind(los);
  if (b && (!a || b.n > a.n)) return { ...b, w: los };
  return a && { ...a, w };
}

// De soort uit data/varianten.json die in de regel staat, zonder de hoeveelheid ervoor; anders null.
function ingSoort(tekst) {
  if (typeof variantLezen !== "function" || !VAR.producten.length) return null;
  const w = ingWoorden(tekst.replace(/\([^)]*\)?/g, " ").replace(/\s*[x×]\s*\d{1,2}\s*$/i, ""));
  for (let i = 0; i < Math.min(4, w.length); i++) {
    const t = w.slice(i).map(x => x.o).join(" ").toLowerCase(),
      v = variantLezen(t);
    if (v.o || (v.g && v.e.length)) return t;
  }
  return null;
}

// Eén stukje van een regel: { p, naam, soort, maat } of null. Zonder hoeveelheid is soort "".
function ingStuk(tekst) {
  const haakjes = (tekst.match(/\(([^)]*)\)?/) || [])[1] || "";
  let w = ingWoorden(tekst.replace(/\([^)]*\)?/g, " ")),
    maat = null,
    eenheid = null;
  const staart = tekst.match(/\S\s*[x×]\s*(\d{1,2})\s*$/i);
  if (staart) {
    maat = +staart[1];
    w = ingWoorden(tekst.replace(/\s*[x×]\s*\d{1,2}\s*$/i, ""));
  }
  const getal = x => (x ? (x.v != null ? x.v : ING_GETAL[x.o.toLowerCase()] ?? null) : null);
  while (w.length && (ING_LOS.has(w[0].n) || w[0].n.length === 1) && getal(w[0]) == null && !(ING_EENHEID[w[0].n] && w.length > 1)) {
    if (ingVind(w, 0, 3)?.i === 0) break;
    w = w.slice(1);
  }
  if (getal(w[0]) != null) {
    maat = getal(w[0]);
    w = w.slice(1);
    if (getal(w[0]) != null && w[0].v == null) {
      maat *= getal(w[0]) < 1 ? getal(w[0]) : 1; // "een halve ui", "een paar"
      if (w[0].n === "paar") maat = 2;
      w = w.slice(1);
    }
  }
  // "flinke eetlepel", "afgestreken theelepel"
  let j = 0;
  while (j < w.length - 1 && ING_LOS.has(w[j].n) && !ING_EENHEID[w[j].n]) j++;
  const e = w[j] && ING_EENHEID[w[j].n],
    direct = ingVind(w, j, j + 3);
  if (e && !(direct && direct.i === j && direct.n > 1) && (maat != null || !ING_KORT.test(w[j].n)) && (w.length > j + 1 || maat != null)) {
    eenheid = e;
    if (maat == null) maat = 1;
    w = w.slice(j + 1);
  }
  // Hoeveelheid achteraan: "spaghetti 500 g" of "spaghetti (500 g)".
  if (maat == null && !eenheid) {
    const los = w.length > 1 ? w : [],
      l = los.length,
      eind = l > 2 && los[l - 2].v != null && ING_EENHEID[los[l - 1].n];
    if (eind) {
      maat = los[l - 2].v;
      eenheid = eind;
      w = w.slice(0, -2);
    } else if (l > 1 && los[l - 1].v != null) {
      maat = los[l - 1].v;
      w = w.slice(0, -1);
    } else {
      const h = ingWoorden(haakjes);
      if (h.length > 1 && h[0].v != null && ING_EENHEID[h[1].n]) {
        maat = h[0].v;
        eenheid = ING_EENHEID[h[1].n];
      }
    }
  }
  const z = ingZoek(w),
    schoon = ingLos(w),
    leeg = !schoon.some(x => /[a-z]{2}/.test(x.n));
  if (leeg && !z) return maat != null ? { leeg: true, maat, eenheid } : null;
  let naam;
  if (z) {
    // Zegt de regel meer dan de woordenlijst ("volkoren spaghetti"), dan houden we dat vast.
    const ervoor = ingLos(z.w.slice(0, z.i)).filter(x => x.v == null && x.n.length > 2);
    naam = ervoor.length && ervoor.length < 3 ? [...ervoor, ...z.w.slice(z.i, z.i + z.n)].map(x => x.o).join(" ").toLowerCase() : z.p.t;
  } else naam = schoon.map(x => x.o).join(" ");
  // Een regel van een lijstje die al een soort noemt, houdt die: "geraspte jonge kaas 48+" wordt niet "geraspte kaas".
  if (!eenheid || eenheid[0] === "pak") naam = ingSoort(tekst) || naam;
  return { p: z ? z.p : null, naam: naam.replace(/halfomhalf ?/i, "half om half "), maat, eenheid };
}

// Hoeveel verpakkingen is dit? Mag een deel zijn; afronden gebeurt pas na het optellen.
function ingPakken({ p, maat, eenheid }) {
  if (maat == null) return 0;
  if (!eenheid) return p && p.st ? maat / p.st : maat;
  const [soort, factor, naam] = eenheid;
  const perStuk = soort === "st" || (p && (p.e || []).some(x => naam.startsWith(x)));
  if (perStuk) return p && p.st ? maat / p.st : 0.1 * maat;
  if (soort === "pak") return maat;
  return p && p.g ? (maat * factor) / p.g : 0;
}
const ingMaatTekst = ({ maat, eenheid }) => {
  if (maat == null) return "";
  const n = maat.toLocaleString("nl-NL", { maximumFractionDigits: 2, useGrouping: false });
  return eenheid ? n + " " + eenheid[2] : n;
};

// --- Regels splitsen ---
// Alles na deze woorden zegt hoe of waarbij, niet wat je koopt: "tonijn in olie", "boter om in te bakken".
const ING_NA = /\s(?:in|uit|met|om|voor|bij|zonder|naar|als|per)\s.*$/i;
function ingRegel(regel) {
  const uit = [];
  const delen = regel
    .replace(/\b(?:het |de )?(?:sap|rasp|schil|zeste?) (?:en (?:sap|rasp|schil|zeste?) )?van\s+/i, "")
    .replace(/\([^)]*,[^)]*\)?/g, " ")
    .split(/,(?!\d)|;|\s\+\s/)
    .map(s => s.trim())
    .filter(Boolean);
  const eerste = delen.length ? ingStuk(delen[0]) : null;
  delen.forEach((deel, nr) => {
    const kort = ingSchoon(deel).replace(ING_NA, "") || deel;
    // "boter of olie": neem de eerste.
    const keus = kort.split(/\sof\s(?!\d)/i),
      stukken = keus[0].split(/\s(?:en|&)\s/i);
    let r = stukken.map(ingStuk);
    // "1 rode en 1 gele paprika": het eerste deel leent het laatste woord.
    if (r.length > 1 && r[0] && !r[0].p) {
      const leen = ingStuk(stukken[0] + " " + stukken[1].split(" ").pop());
      if (leen && leen.p) r[0] = leen;
    }
    if (r.length > 1 && !r.every(x => x && x.p)) r = [ingStuk(keus[0])];
    // "Tonijn in water" is een eigen soort; dan hoort het stuk na "in" er wel bij.
    if (r.length === 1 && !keus[1] && kort !== ingSchoon(deel) && r[0] && (!r[0].eenheid || r[0].eenheid[0] === "pak")) r[0].naam = ingSoort(deel) || r[0].naam;
    for (let x of r) {
      if (x && !x.p && !x.leeg && keus[1]) {
        // "zonnebloem- of olijfolie": het eerste woord is maar half.
        const ander = ingStuk(keus[1]);
        if (ander && ander.p) x = { ...ander, maat: x.maat, eenheid: x.eenheid };
      }
      if (!x || x.leeg) continue;
      // Na een komma staat vaak hoe je het snijdt: alleen meenemen als het echt een product is.
      if (nr && eerste && eerste.maat != null && (!x.p || /^(fijn |grof |klein )?gehakt/i.test(deel))) continue;
      uit.push(x);
    }
  });
  return uit;
}

// Gelijke producten samenvoegen en daarna pas naar hele verpakkingen omrekenen.
function ingSamen(stukken) {
  const m = new Map();
  for (const x of stukken) {
    if (x.p && x.p.x && x.eenheid && x.eenheid[0] !== "pak") continue; // kraanwater
    const k = norm(x.naam);
    if (!m.has(k)) m.set(k, { t: x.naam, som: 0, nodig: new Map(), p: x.p });
    const r = m.get(k);
    r.som += ingPakken(x);
    if (x.maat != null) {
      const e = x.eenheid ? x.eenheid[2] : "",
        oud = r.nodig.get(e);
      r.nodig.set(e, { maat: (oud ? oud.maat : 0) + x.maat, eenheid: x.eenheid });
    }
  }
  return [...m.values()].map(r => ({
    t: r.t,
    q: Math.min(20, Math.max(1, Math.ceil(r.som - 0.15))), // een klein beetje tekort telt niet als extra pak
    voorraad: !!(r.p && r.p.k),
    nodig: [...r.nodig.values()].map(ingMaatTekst).join(" + "),
    zeker: !!r.p,
  }));
}
// Losse receptregels, bijvoorbeeld ["500 g gehakt", "1 el olie"], naar producten:
// [{ t: naam, q: verpakkingen, voorraad: ligt vaak al in de kast, nodig: "1 el", zeker: herkend }]
const ingredientenNaarProducten = regels => ingSamen([].concat(regels).flatMap(ingRegel));

// --- Een hele tekst: lijstje, ingrediënten of bereidingswijze ---
const ING_KOP_BEREID = /^\W*(bereid\w*|werkwijze|instructies?|zo maak je\b.*|aan de slag|stappen)\W*$/i,
  ING_KOP = /^\W*(ingredi[eë]nt\w*|benodigdheden|boodschappen\w*|dit heb je nodig|wat heb je nodig|je hebt nodig|nodig)\b.{0,25}$/i,
  ING_RUIS = /^\W*(\d{1,2}[:.]\d{2}\b.*|\d+\s*%?|(voor )?\d+\s*(personen|pers|porties|minuten|min|uur|kcal)\b.*|.*\b(kcal|minuten bereiden|https?|www)\b.*|(stap|deel)\s*\d+|gereed|klaar|delen|opslaan|annuleer|bewaar|wijzig|notities?|vandaag|gisteren|zoek\w*|hoofdgerecht|bijgerecht|voorgerecht)\W*$/i,
  ING_WERK = /^\W*(?:stap\s*)?(?:\d+[.):]?\s*)?(snijd?|bak|kook|voeg|roer|verhit|laat|meng|schep|giet|verwarm|doe|breng|bestrooi|serveer|kneed|klop|hak|pel|rasp|fruit|smelt|strooi|leg|haal|zet|verdeel|was|maak|vul|rol|schil|blus|dep|marineer|besprenkel|garneer|bestrijk|stoof|braad|gril|rooster|spoel|kruid|neem|proef|pureer|mix)\s+\S+/i;

// Producten in lopende tekst, met de hoeveelheid die ervoor staat.
function ingProza(tekst) {
  const uit = [];
  for (const zin of ingSchoon(tekst).split(/[.!?](?=\s|$)|[,;:()]/)) {
    const w = ingWoorden(zin);
    let i = 0;
    while (i < w.length) {
      let z = null;
      for (let n = Math.min(5, w.length - i); n && !z; n--) {
        const v = ingVind(w, i, i + n);
        if (v && v.i === i && v.n === n) z = v;
      }
      if (!z) {
        i++;
        continue;
      }
      let j = i - 1,
        eenheid = null,
        maat = null;
      while (j >= 0 && ING_LOS.has(w[j].n) && ING_GETAL[w[j].n] == null && !ING_EENHEID[w[j].n]) j--;
      if (j >= 0 && ING_EENHEID[w[j].n] && !(ING_KORT.test(w[j].n) && !(j && w[j - 1].v != null))) {
        eenheid = ING_EENHEID[w[j].n];
        maat = 1;
        j--;
        while (j >= 0 && ING_LOS.has(w[j].n) && ING_GETAL[w[j].n] == null) j--;
      }
      if (j >= 0 && (w[j].v != null || ING_GETAL[w[j].n] != null)) maat = w[j].v ?? ING_GETAL[w[j].n];
      const gesneden = z.p.t === "gehakt" && i && /^(fijn|grof|klein|wordt|is|zijn)$/.test(w[i - 1].n);
      if (!z.p.x && !gesneden) uit.push({ p: z.p, naam: z.p.t, maat, eenheid, woorden: w.slice(i, i + z.n).map(x => x.n) });
      i += z.n;
    }
  }
  return uit;
}

// Leest een geplakte of gescande tekst en geeft dezelfde vorm terug als ingredientenNaarProducten.
function leesRecept(tekst) {
  const regels = [],
    proza = [];
  let bereiding = false,
    vorige = "", // "proza" als de vorige regel doorloopt
    rest = "";
  for (let r of String(tekst).split(/\r?\n/)) {
    // Vinkjes, bolletjes en wat een scan daarvan maakt.
    r = r.replace(/^[^\p{L}\p{N}½¼¾⅓⅔]+/u, "").replace(/^(?:[OoCQG0©]|\(?[JjLl]\)?)\s+(?=\p{L}{2}|\d)/u, "").trim();
    // Bekende leesfouten van een scan: "Teetlepel" is "1 eetlepel" en "1% el" is "1½ el".
    r = r.replace(/^[TIl|](?=(?:eetl|theel|el\b|tl\b))/, "1 ").replace(/(\d)%(?=\s*(?:el|tl|kg|l|dl|eetl\w*|theel\w*)\b)/i, "$1½");
    if (!r) {
      vorige = "";
      continue;
    }
    if (ING_KOP_BEREID.test(r)) {
      bereiding = true;
      continue;
    }
    if (ING_KOP.test(r)) {
      bereiding = false;
      if (!regels.some(x => /\d/.test(x))) regels.length = 0; // de titel van het gerecht
      continue;
    }
    if (ING_RUIS.test(r) || /:$/.test(r)) continue;
    const woorden = r.split(/\s+/).length;
    if (bereiding || (ING_WERK.test(r) && woorden > 3) || (vorige === "proza" && /^\p{Ll}/u.test(r)) || (woorden > 10 && !/^[\d½¼¾]/.test(r) && !/,.*,/.test(r))) {
      proza.push(r);
      vorige = /[.!?]$/.test(r) ? "" : "proza";
      continue;
    }
    vorige = "";
    // Alleen "500 g" op een regel: hoort bij de volgende.
    const s = ingStuk(r);
    if (s && s.leeg && !rest) {
      rest = r;
      continue;
    }
    regels.push(rest ? rest + " " + r : r);
    rest = "";
  }
  // Zonder kopje "Ingrediënten": een eerste regel als "Pasta met spinazie" boven hoeveelheden is de titel.
  if (/\smet\s/i.test(regels[0]) && !/\d/.test(regels[0]) && (proza.length || regels.filter(x => /^\W*\d/.test(x)).length > 1)) regels.shift();
  const lijst = ingredientenNaarProducten(regels);
  // De bereiding noemt de ingrediënten nog eens, vaak korter ("de kaas"). Alleen wat echt nieuw is, komt erbij.
  const bekend = norm(regels.join(" ") + " " + lijst.map(x => x.t).join(" ")).split(" ").flatMap(w => [w, ingKlein(w)]);
  const nieuw = ingSamen(
    ingProza(proza.join(" ")).filter(x => !x.woorden.some(w => (w.length > 2 ? bekend.some(b => b.includes(ingKlein(w))) : bekend.includes(w)))),
  );
  // In een recept zijn onbekende regels zonder hoeveelheid meestal titels; op een gewoon lijstje juist boodschappen.
  const recept = proza.length > 0 || lijst.filter(x => /[a-z]/i.test(x.nodig)).length > 2;
  return [...lijst.map(x => ({ ...x, zeker: x.zeker || !!x.nodig || (!recept && x.t.split(" ").length < 5) })), ...nieuw];
}
