// Pop-up "Wat heb je al in huis?": toont producten, laat aanvinken wat er al is en zet de rest op het lijstje.
// Voor elk onderdeel dat ingrediënten toevoegt: await inHuisVragen(["500 g gehakt", "1 el olie"], { titel }).
"use strict";
let IH = null; // de open vraag: { p: producten, klaar, af }

const ihOpLijst = p => S.list.find(i => norm(i.t) === norm(p.t));
function ihRij(p, i) {
  const sub = [p.nodig && "Nodig: " + p.nodig, ihOpLijst(p) && "staat al op je lijstje"].filter(Boolean).join(" · ");
  if (!p.mee)
    return `<li><span><b>${esc(p.t)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span><button class="cp" data-ih-mee="${i}">Toevoegen</button></li>`;
  return `<li class="${p.huis ? "ih-huis" : ""}"><label class="ck"><input type="checkbox" data-ih="${i}" ${p.huis ? "checked" : ""}><span><b>${esc(p.t)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span></label><div class="qty"><button data-ih-q="${i}:-1" aria-label="Minder ${esc(p.t)}">−</button><span>${p.q}</span><button data-ih-q="${i}:1" aria-label="Meer ${esc(p.t)}">+</button></div></li>`;
}
function ihTeken() {
  const rijen = IH.p.map((p, i) => ({ p, i })),
    groep = (kop, uitleg, l) =>
      l.length ? `<h3>${kop}</h3>${uitleg ? `<p class="hint">${uitleg}</p>` : ""}<ul class="best-l">${l.map(r => ihRij(r.p, r.i)).join("")}</ul>` : "",
    mee = rijen.filter(r => r.p.mee),
    n = mee.filter(r => !r.p.huis).length;
  $("huisInhoud").innerHTML =
    `<h2>Wat heb je al in huis?</h2>${IH.titel ? `<p><b>${esc(IH.titel)}</b></p>` : ""}<p class="hint">Vink aan wat je nog hebt. De rest komt op je lijstje.</p>` +
    groep("Boodschappen", "", mee.filter(r => !r.p.voorraad)) +
    groep("Voorraadkast", "Kijk even of er nog genoeg is.", mee.filter(r => r.p.voorraad)) +
    groep("Niet zeker", "Deze regels herkent de app niet. Voeg alleen toe wat je echt nodig hebt.", rijen.filter(r => !r.p.mee)) +
    `<button class="start ih-klaar" data-ih-klaar="1">${n ? `Zet ${n} ${n === 1 ? "product" : "producten"} op mijn lijstje` : "Klaar, ik hoef niets te kopen"}</button>`;
}
function ihSluit(uitkomst) {
  const v = IH;
  if (!v) return;
  IH = null;
  if ($("huisDlg").open) $("huisDlg").close();
  if (uitkomst && v.klaar) v.klaar(uitkomst);
  v.af(uitkomst);
}
// Zet de producten op het lijstje. Wat uit de voorraadkast komt en er al op staat, tellen we niet dubbel.
function ihToevoegen(producten) {
  const oud = S.list.map(i => ({ ...i }));
  for (const p of producten) {
    const e = ihOpLijst(p);
    if (!e || !p.voorraad) vinkWeg(e ? e.t : p.t);
    if (!e) S.list.push({ t: p.t, q: p.q, w: true });
    else if (!p.voorraad) e.q += p.q;
  }
  save();
  all();
  if (producten.length)
    toast(`${producten.length} ${producten.length === 1 ? "product staat" : "producten staan"} op je lijstje`, () => {
      S.list = oud;
      save();
      all();
    });
  soortNaToevoegen(producten.map(p => p.t));
}
// Producten in de vorm van ingredientenNaarProducten(). Geeft de toegevoegde producten, of false bij annuleren.
function inHuisTonen(producten, { titel, klaar } = {}) {
  ihSluit(false);
  if (!producten.length) {
    toast("Geen boodschappen gevonden");
    return Promise.resolve(false);
  }
  return new Promise(af => {
    IH = { titel, klaar, af, p: producten.map(p => ({ ...p, huis: false, mee: p.zeker })) };
    ihTeken();
    $("huisDlg").showModal();
    $("huisDlg").scrollTop = 0;
  });
}
async function inHuisVragen(regels, opties = {}) {
  try {
    await ingLaden();
  } catch (e) {
    toast("De woordenlijst kon niet worden geladen");
    return false;
  }
  return inHuisTonen(ingredientenNaarProducten(regels).map(p => ({ ...p, zeker: true })), opties);
}

$("huisSluit").onclick = () => ihSluit(false);
$("huisDlg").addEventListener("close", () => ihSluit(false));
$("huisInhoud").addEventListener("change", e => {
  const i = e.target.dataset.ih;
  if (i == null || !IH) return;
  IH.p[+i].huis = e.target.checked;
  ihTeken();
  $("huisInhoud").querySelector(`[data-ih="${i}"]`).focus({ preventScroll: true });
});
$("huisInhoud").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b || !IH) return;
  const d = b.dataset;
  if (d.ihKlaar) {
    const l = IH.p.filter(p => p.mee && !p.huis).map(({ huis, mee, ...p }) => p);
    ihToevoegen(l);
    ihSluit(l);
  } else if (d.ihMee) {
    IH.p[+d.ihMee].mee = true;
    ihTeken();
  } else if (d.ihQ) {
    const [i, r] = d.ihQ.split(":").map(Number);
    IH.p[i].q = Math.min(20, Math.max(1, IH.p[i].q + r));
    ihTeken();
    $("huisInhoud").querySelector(`[data-ih-q="${d.ihQ}"]`).focus({ preventScroll: true });
  }
});
