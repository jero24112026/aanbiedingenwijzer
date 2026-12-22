// "Niet aanwezig" in de boodschappenlijst: een alternatief in de winkel waar je staat, en een seintje als
// een andere winkel goedkoper is. De keuze geldt voor vandaag en staat in S.weg, alleen op dit toestel:
//   S.weg[product] = { d: datum, c: winkel, k: "open"|"neem"|"elders"|"over", o: gekozen actie, mis: acties die er niet waren, bij: winkels waar het er niet was }
"use strict";
// Soort product, van specifiek naar algemeen: de eerste die past telt. Zo is pindakaas geen alternatief voor kaas.
const SOORT = [
  ["spullen", /machine|apparaat|glazen\b|servies|\bpan\b|pannenset|kaars|speelgoed|decoratie/],
  ["kattensnack", /katten?snack|kattensnoep|catisfaction|dreamies/],
  ["kattenvoer", /kattenvoer|kattenbrok|whiskas|felix|sheba|gourmet gold/],
  ["hondensnack", /honden?snack|hondenkoek|kauwstaaf|dentastix/],
  ["hondenvoer", /hondenvoer|hondenbrok|pedigree|frolic/],
  ["babydoekjes", /babydoek|billendoek|waterwipes/],
  ["luiers", /luier|pampers|huggies/],
  ["babymelk", /opvolgmelk|zuigelingenvoeding|peutermelk/],
  ["wasverzachter", /^(?!.*wasmiddel).*(wasverzachter|wasparfum)/],
  ["afwasmiddel", /afwasmiddel|handafwas/],
  ["vaatwas", /vaatwas/],
  ["wasmiddel", /wasmiddel|waspoeder|wascapsule|waspods/],
  ["vochtig toiletpapier", /vochtig toiletpapier/],
  ["toiletpapier", /toiletpapier|wc papier/],
  ["keukenpapier", /keukenpapier|keukenrol/],
  ["shampoo", /shampoo/],
  ["conditioner", /conditioner|cremespoeling/],
  ["douchegel", /douchegel|douchecreme|showergel|douche/],
  ["deodorant", /\bdeo|odorex/],
  ["tandpasta", /tandpasta/],
  ["toetje", /mousse|dessert|toetje|pudding|tiramisu|cheesecake|creme brulee|viennetta/],
  ["ijs", /roomijs|schepijs|handijs|\bijs\b|ijsjes|ben & jerry/],
  ["soep", /soep|bouillon/],
  ["pizza", /pizza(?!rette)|pinsa/],
  ["aardappelgerecht", /gratin|hasselback|rosti|aardappelpuree/],
  ["friet", /friet|frites|patat/],
  ["salade", /salade|rauwkost/],
  ["gebak", /gebak(?!ken)|taart|vlaai|\bstol\b|feeststol|kerststol|\bcake|muffin|beignet|monkeybread|suikerbrood|kerststaaf|banket|kerstslof/],
  ["ontbijtkoek", /ontbijtkoek|peperkoek/],
  ["croissant", /croissant/],
  ["beschuit", /beschuit|crackers|knackebrod|\bwasa\b/],
  ["broodjes", /broodjes|\bbollen\b|bolletjes|pistolet|kaiserbrood/],
  ["stokbrood", /stokbrood|baguette|breekbrood|ciabatta/],
  ["brood", /brood(?!beleg)/],
  ["koffiemelk", /koffiemelk|koffiecreamer/],
  ["ijskoffie", /ijskoffie/],
  ["koffiecups", /koffiecup|koffiecapsule|nespresso/],
  ["koffiepads", /koffiepad|senseo/],
  ["koffiebonen", /koffiebonen/],
  ["oploskoffie", /oploskoffie/],
  ["koffie", /koffie/],
  ["thee", /\bthee(?!licht|doek)/],
  ["chocolademelk", /chocomel|chocolademelk/],
  ["plantaardige drink", /alpro|haverdrink|sojadrink|amandeldrink|kokosmelk|oatly/],
  ["karnemelk", /karnemelk/],
  ["drinkyoghurt", /drinkyoghurt|optimel|fristi|vifit|yoghurtdrink/],
  ["yoghurt", /yoghurt|skyr/],
  ["kwark", /kwark/],
  ["vla", /\bvla\b/],
  ["slagroom", /slagroom|kookroom/],
  ["pindakaas", /pindakaas/],
  ["kaaskoekjes", /kaas(zout|pretzel|stengel|vlinder|koek)|pretzel/],
  ["smeerkaas", /smeerkaas|heks ?nkaas|heks n ?kaas|roomkaas|kruidenkaas|philadelphia|boursin/],
  ["geraspte kaas", /geraspte/],
  ["kaas", /kaas(?!land)|kaasjes|\bbrie\b|mozzarella|camembert/],
  ["boter", /^(?!.*(koek|krakeling|deeg|zoutjes)).*(roomboter|\bboter\b|margarine|halvarine|becel)/],
  ["melk", /melk(?!unie|an\b|meisje|choco)/],
  ["eieren", /\bei\b|eieren/],
  ["gehakt", /gehakt(?!schnitzel|bal)/],
  ["hamburger", /hamburger|\bburgers?\b/],
  ["kipfilet", /kipfilet/],
  ["kip", /\bkip/],
  ["spek", /\bspek|bacon|ontbijtspek/],
  ["ham", /\bham\b|beenham|achterham|schouderham|yorkham/],
  ["worst", /worst|salami|kabanos/],
  ["zalm", /zalm/],
  ["garnalen", /garnalen/],
  ["tonijn", /tonijn/],
  ["pasta", /\bpasta(?!saus)|spaghetti|penne|macaroni|fusilli|lasagne/],
  ["pastasaus", /pastasaus|tomatensaus|pesto/],
  ["rijst", /\brijst(?!zout|wafel)/],
  ["mayonaise", /mayonaise/],
  ["ketchup", /ketchup/],
  ["olijfolie", /olijfolie/],
  ["hagelslag", /hagelslag|vlokken/],
  ["jam", /\bjam\b|confiture/],
  ["ontbijtgranen", /muesli|granola|cornflakes|cruesli|havermout/],
  ["chips", /^(?!.*chocoladechips).*(chips|doritos|\blays\b|croky|\blay s\b|bugles|pringles)/],
  ["noten", /\bnoten|pinda|cashew|amandel/],
  ["chocolade", /chocola|milka|toblerone|\breep\b/],
  ["koek", /koek|cookies|oreo|biscuit|stroopwafel/],
  ["snoep", /snoep(?!groente|tomat)|drop\b|winegum/],
  ["appels", /^(?!.*(stroop|sap\b)).*\bappels?\b/],
  ["bananen", /banaan|bananen/],
  ["mandarijnen", /mandarijn/],
  ["sinaasappels", /^(?!.*sap).*sinaas/],
  ["druiven", /druif|druiven/],
  ["aardappelen", /aardappel|krieltjes/],
  ["tomaten", /^(?!.*(conserven|producten|saus)).*(tomaat|tomaten|tomaatjes)/],
  ["champignons", /champignons?\b/],
  ["bier", /\bbier|pilsener|\bpils\b|heineken|grolsch|amstel|hertog jan|leffe|bavaria/],
  ["wijn", /wijn(?!azijn)|merlot|chardonnay|sauvignon/],
  ["bubbels", /prosecco|\bcava\b|champagne/],
  ["cola", /\bcola\b|pepsi/],
  ["sap", /\bsap\b|sinaasappelsap|appelsap/],
  ["frisdrank", /frisdrank|ijsthee|ice tea|fanta|sprite|sinas|dubbelfris|taksi|7up/],
  ["water", /\bwater\b|\bspa\b/],
];
const soort = t => {
  const k = norm(t);
  const s = SOORT.find(([, re]) => re.test(k));
  return s ? s[0] : null;
};
const VAAG = /^(alle|verse?|excellent|diverse|soorten|luxe|feestelijk|mini|groot|grote|klein|kleine|naturel|biologisch|jumbo|plus|hoogvliet|poiesz|heijn|albert|lidl|aldi|dirk|kies|stuk|stuks|gram|liter|varianten)$/;
// Staat dit in je lijstje, dan moet het alternatief het ook zijn.
const EISEN = [/\b0 0\b|alcoholvrij/, /glutenvrij/, /lactosevrij|lactose vrij/, /\bvega|plantaardig/, /suikervrij|zonder suiker|\bzero\b/, /cafeinevrij|decaf/];
const kern = t => [...new Set(norm(t).split(" ").filter(w => w.length >= 4 && !VAAG.test(w)))];
const actieKey = o => `${o.w}|${o.n}|${o.f}`;

// Hoeveel lijkt deze actie op wat je zocht? 0 = geen alternatief.
function lijktOp(t, was, a) {
  const kt = norm(t);
  if (EISEN.some(re => re.test(kt) && !re.test(a.k))) return 0;
  const st = soort(t) || (was && soort(was.n));
  const w = kern(t + " " + (was ? was.n : ""));
  const ws = a.ws || (a.ws = a.k.split(" "));
  const n = w.filter(v => wq(v, ws) >= 2).length;
  if (st) return soort(a.n) === st ? 1 + n - (EISEN[0].test(a.k) && !EISEN[0].test(kt) ? 0.5 : 0) : 0;
  // Onbekende soort: dan moet een kernwoord van het lijstje zelf kloppen, op dezelfde afdeling.
  const eigen = kern(t);
  if (soort(a.n) === "spullen" || !(eigen.length ? eigen.some(v => wq(v, ws) >= 2) : matches(t, [a]).length)) return 0;
  return !was || aisle({ it: { t: a.n } }, a) === aisle({ it: { t } }, was) ? n || 1 : 0;
}

// Inhoud uit de folder ("Pak 250 gram"), alleen als er één duidelijke hoeveelheid staat.
function inhoud(o) {
  const f = (o.f || "").toLowerCase();
  if (/bijv|tray|krat|doos|\bset\b|\d\s*x\b|\bx\s*\d|pack\b/.test(f)) return null;
  // "3 flessen à 750 ml": alleen bij "3 voor ..." weten we zeker dat de prijs per fles is.
  const n = f.match(/^(\d+)\s+[a-z/]+\s+à/);
  if (n && +n[1] > 1 && !o.d.startsWith(n[1] + " voor")) return null;
  const m = [...f.matchAll(/(\d+(?:[.,]\d+)?)\s*(kilo|kg|gram|gr|g|liter|ml|cl|l)\b/g)];
  if (m.length !== 1 || /\d\s*(-|,|en|of|tot)\s*$/.test(f.slice(0, m[0].index))) return null;
  const [maat, u] = { kilo: [1000, "g"], kg: [1000, "g"], gram: [1, "g"], gr: [1, "g"], g: [1, "g"], liter: [1000, "ml"], l: [1000, "ml"], cl: [10, "ml"], ml: [1, "ml"] }[m[0][2]];
  const v = +m[0][1].replace(",", ".") * maat;
  return v ? { v, u } : null;
}
const GROOT = /tray|krat|\bset\b|pack|\d+\s*(x|blik|fles)/i;
// Wat scheelt b (elders) per stuk van a (hier)? Bij bekende inhoud omgerekend; null = niet te vergelijken.
function scheelt(a, b) {
  if (!a.e.p || !b.e.p) return null;
  const x = inhoud(a),
    y = inhoud(b);
  if (x && y) {
    const f = x.v / y.v;
    return x.u !== y.u || f > 4 || f < 0.25 ? null : { sav: r2(a.e.p - b.e.p * f), zeker: true };
  }
  if (GROOT.test(a.n + " " + a.f) || GROOT.test(b.n + " " + b.f)) return null;
  // Onbekende inhoud: een veel lagere prijs is dan meestal een kleinere verpakking, dus die melden we niet.
  return b.e.p < a.e.p * 0.5 ? null : { sav: r2(a.e.p - b.e.p), zeker: false };
}

// Alternatieven in winkel c, en de beste andere winkel als die goedkoper is (of als er hier niets is).
function alternatieven(x, was, c, w, R) {
  const kand = R.nowP
    .filter(a => !w.mis.includes(actieKey(a)) && (a.ch === c || !METPAS.includes(a.ch)))
    .map(a => ({ a, s: lijktOp(x.it.t, was, a) }))
    .filter(k => k.s);
  const prijs = k => (k.a.e.p ? k.a.e.p : 1e9);
  const hier = kand
    .filter(k => k.a.ch === c)
    .sort((p, q) => q.s - p.s || prijs(p) - prijs(q))
    .slice(0, 3)
    .map(k => k.a);
  const route = new Set(R.best.waar.filter(Boolean));
  let elders = null;
  for (const { a, s } of kand) {
    if (a.ch === c || w.bij.includes(a.ch) || !R.N[a.ch]) continue;
    const opRoute = route.has(a.ch);
    // Een extra winkel moet de drempel uit je instellingen en het parkeren waard zijn.
    const extra = opRoute ? 0 : +S.stop + (car() ? pkCost(R.N[a.ch].b.pk) : 0);
    let v = null,
      score;
    if (hier.length && hier[0].e.p) {
      const alle = hier.map(h => scheelt(h, a));
      v = alle[0];
      if (!v || alle.some(z => z && z.sav <= 0)) continue;
      const netto = v.sav * x.it.q - extra;
      if (netto < 0 || v.sav < 0.05) continue;
      score = [v.zeker ? 1 : 0, netto];
    } else score = [opRoute ? 1 : 0, s, -prijs({ a })];
    const i = elders ? score.findIndex((z, j) => z !== elders.score[j]) : 0;
    if (i >= 0 && (!elders || score[i] > elders.score[i])) elders = { a, v, opRoute, score };
  }
  return { hier, elders };
}

// --- Keuzes van vandaag verwerken in het plan ---
const wegVan = key => {
  const w = (S.weg || {})[key];
  return w && w.d === TODAY ? w : null;
};
function wegToepassen(R) {
  const B = R.best,
    basis = B.basis;
  B.was = B.pick.slice();
  B.waar = B.pick.map(o => (o ? o.ch : basis));
  B.weg = R.its.map((x, j) => {
    const w = wegVan(norm(x.it.t));
    if (!w || !CHM[w.c]) return null;
    B.pick[j] = (w.o && R.nowP.find(o => actieKey(o) === w.o)) || null;
    B.waar[j] = w.k === "over" ? null : w.c;
    return w;
  });
  for (const c of B.waar) if (c && !B.mem.includes(c)) B.mem.push(c);
  // Oude keuzes en keuzes van producten die niet meer op het lijstje staan, opruimen.
  const op = new Set(S.list.map(i => norm(i.t)));
  for (const k of Object.keys(S.weg || {})) if (!op.has(k) || !wegVan(k)) delete S.weg[k];
}

// --- Tekenen ---
let KEUS = [];
const keusKnop = (k, tekst) => `<button class="cp" data-keus="${KEUS.push(k) - 1}">${tekst}</button>`;
const actieRegel = a =>
  `${esc(a.n)} ${esc(a.f)}<br><span class="stk">${esc(a.d)}</span> ${a.e.p ? eur(a.e.p) + " p.st." : "prijs verschilt per product"}`;
const wegKnop = key => `<button class="lbtn weg" data-weg="${esc(key)}">Niet aanwezig</button>`;
function wegHtml(x, was, c, w, R) {
  const key = norm(x.it.t);
  const terug = keusKnop({ key, k: null }, "Toch gevonden");
  if (w.k === "neem") return `<div class="wegvak kort">${wegKnop(key)}${terug}</div>`;
  if (w.k === "elders") return `<div class="wegvak kort">${wegKnop(key)}${keusKnop({ key, k: null }, "Terugzetten")}</div>`;
  const { hier, elders } = alternatieven(x, was, c, w, R);
  const winkel = esc(CHM[c].n);
  let h = hier.length
    ? `<p><b>${hier.length === 1 ? "Alternatief" : "Alternatieven"} bij ${winkel}</b></p>` +
      hier.map(a => `<div><span>${actieRegel(a)}</span>${keusKnop({ key, k: "neem", c, o: actieKey(a) }, "Neem dit")}</div>`).join("")
    : `<p>Geen vergelijkbare actie gevonden bij ${winkel}. Kijk in het schap of er een ander merk of huismerk staat; gewone schapprijzen kent de app niet.</p>`;
  if (elders) {
    const { a, v, opRoute } = elders,
      n = R.N[a.ch];
    const kop = v ? (v.zeker ? `Goedkoper bij ${esc(CHM[a.ch].n)}: scheelt ${eur(r2(v.sav * x.it.q))}` : `Misschien goedkoper bij ${esc(CHM[a.ch].n)}`) : `In de actie bij ${esc(CHM[a.ch].n)}`;
    h += `<div class="elders"><span><b>${kop}</b><br>${actieRegel(a)}<br><small>${opRoute ? "Staat al op je route" : "Extra winkel"} · ${km1(n.d)}${!opRoute && car() ? " · " + esc(pkTxt(n.b.pk)) : ""}${v ? (v.zeker ? " · omgerekend naar dezelfde inhoud" : " · let op: de inhoud kan verschillen") : ""}</small></span>${keusKnop({ key, k: "elders", c: a.ch, o: actieKey(a) }, "Haal daar")}</div>`;
  }
  return `<div class="wegvak" tabindex="-1">${h}<p class="knoppen">${terug}${keusKnop({ key, k: "over", c }, "Overslaan")}</p></div>`;
}
function wegOverHtml(R) {
  const l = R.its.filter((x, j) => R.best.weg[j] && R.best.weg[j].k === "over");
  return l.length
    ? `<div class="sec"><h3>Vandaag overgeslagen</h3><div class="wegvak">${l.map(x => `<div><span>${esc(x.it.t)} × ${x.it.q}</span>${keusKnop({ key: norm(x.it.t), k: null }, "Terugzetten")}</div>`).join("")}</div></div>`
    : "";
}

// --- Knoppen ---
function wegZet(key, w) {
  const oud = (S.weg || {})[key],
    vink = (S.done || {})[key];
  S.weg = S.weg || {};
  if (w) S.weg[key] = w;
  else delete S.weg[key];
  if (S.done) delete S.done[key];
  save();
  renderPlan();
  return () => {
    if (oud) S.weg[key] = oud;
    else delete S.weg[key];
    if (vink) S.done[key] = vink;
    save();
    renderPlan();
  };
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-weg],[data-keus]");
  if (!b) return;
  if (b.dataset.weg != null) {
    const key = b.dataset.weg,
      c = b.closest(".store").dataset.c,
      oud = wegVan(key) || { mis: [], bij: [] },
      o = b.closest(".row").dataset.actie;
    wegZet(key, { d: TODAY, c, k: "open", mis: o ? [...oud.mis, o] : oud.mis, bij: [...oud.bij, c] });
    const vak = document.querySelector(".store .wegvak[tabindex]");
    if (vak) vak.focus({ preventScroll: true });
    return;
  }
  const k = KEUS[+b.dataset.keus],
    st = b.closest(".store"),
    oud = wegVan(k.key);
  if (!oud) return;
  const undo = wegZet(k.key, k.k ? { ...oud, k: k.k, c: k.c, o: k.o } : null);
  if (k.k === "elders") toast("Verplaatst naar " + CHM[k.c].n, undo);
  if (k.k === "over") toast("Overgeslagen voor vandaag", undo);
  if (!st || (k.k !== "elders" && k.k !== "over")) return;
  // Was dit het laatste open product van deze winkel, dan ben je hier klaar, net als bij het laatste vinkje.
  const vakjes = [...document.querySelectorAll(".store [data-k]")].filter(v => v.closest(".store").dataset.c === st.dataset.c);
  if (!vakjes.length && WM === st.dataset.c) winkelmodus(null);
  else if (vakjes.length && vakjes.every(v => v.checked)) vakjes[0].dispatchEvent(new Event("change", { bubbles: true }));
});
