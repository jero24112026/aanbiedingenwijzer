// Het weekmenu in je agenda, via een geheime link die Google, Apple of Outlook zelf ophaalt.
// Alleen met een account en pas na een tik op "Koppel mijn agenda". Naar de server gaan alleen
// de namen van je gerechten en je etenstijd (tabel "agenda", functie "agenda" in supabase/).
"use strict";
const AGENDAS = { google: "Google Agenda", apple: "Apple Agenda", outlook: "Outlook" };
const AG_TIJD = { van: 16 * 60, tot: 21 * 60 + 30, stap: 30 };
// { app, tijd, token, op }: token staat er zodra er gekoppeld is, op is wat er het laatst is verstuurd.
let AG = Object.assign({ app: "google", tijd: "18:00" }, lees("agenda", {}));
let agKlok = null,
  agBezig = false;
const agBewaar = () => bewaar("agenda", AG);
const agendaAan = () => accountAan() && !!AG.token;

function agTijd(tijd, stappen) {
  const [u, m] = tijd.split(":").map(Number),
    t = Math.min(AG_TIJD.tot, Math.max(AG_TIJD.van, u * 60 + m + stappen * AG_TIJD.stap));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
// Wat er in de agenda komt: per dag de datum en de naam van het gerecht, verder niets.
const agDagen = () =>
  WP.dagen
    .map(d => ({ d: d.d, n: wpGerechten(d).map(g => g.naam).join(", daarna ") }))
    .filter(x => x.n);
const agLink = () => `${ACCOUNT.supabase}/functions/v1/agenda/${AG.token}.ics`;
// De pagina van de agenda-app die vraagt of je deze agenda wilt toevoegen.
function agOpenen(app, link) {
  const webcal = link.replace(/^https:/, "webcal:");
  if (app === "google") return "https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(webcal);
  if (app === "outlook") return `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(link)}&name=Weekmenu`;
  return webcal;
}

// --- Versturen ---
async function agendaVersturen() {
  if (!agendaAan() || !SESSIE) return;
  try {
    await gerechtenLaden();
    const wat = { tijd: AG.tijd, dagen: agDagen() },
      op = JSON.stringify(wat);
    if (op === AG.op) return;
    await sessieVernieuwen();
    if (!SESSIE) return;
    const r = await api("/rest/v1/agenda?select=token&user_id=eq." + SESSIE.id, { methode: "PATCH", body: { ...wat, bijgewerkt: new Date().toISOString() }, kop: { Prefer: "return=representation" } });
    if (!agendaAan()) return; // ondertussen ontkoppeld
    if (r.length) AG = { ...AG, token: r[0].token, op };
    else agendaVergeet(); // op een ander toestel ontkoppeld
    agBewaar();
  } catch (e) {} // geen internet: bij de volgende wijziging of de volgende keer openen opnieuw
}
naWeek = () => {
  if (!agendaAan()) return;
  clearTimeout(agKlok);
  agKlok = setTimeout(agendaVersturen, 1500);
};
function agendaVergeet() {
  clearTimeout(agKlok);
  delete AG.token;
  delete AG.op;
  agBewaar();
}

async function agendaKoppel() {
  const wat = { tijd: AG.tijd, dagen: agDagen() };
  await sessieVernieuwen();
  if (!SESSIE) throw new Error("Log eerst opnieuw in");
  const r = await api("/rest/v1/agenda?select=token&on_conflict=user_id", {
    methode: "POST",
    body: { user_id: SESSIE.id, ...wat, bijgewerkt: new Date().toISOString() },
    kop: { Prefer: "resolution=merge-duplicates,return=representation" },
  });
  AG = { ...AG, token: r[0].token, op: JSON.stringify(wat) };
  agBewaar();
}
async function agendaOntkoppel() {
  await sessieVernieuwen();
  if (!SESSIE) throw new Error("Log eerst opnieuw in");
  await api("/rest/v1/agenda?user_id=eq." + SESSIE.id, { methode: "DELETE" });
  agendaVergeet();
}

// Na het inloggen: terug naar waar je was, en wijzigingen van tussendoor alsnog versturen.
async function agendaStart() {
  if (!SESSIE) return;
  if (lees("agendaNaLogin", 0)) {
    localStorage.removeItem(OPSLAG + "agendaNaLogin");
    const terug = () => {
      tab("eten");
      agendaOpen();
    };
    // Wie voor het eerst inlogt, vult eerst het profiel in.
    if ($("profielDlg").open) $("profielDlg").addEventListener("close", terug, { once: true });
    else terug();
  }
  agendaVersturen();
}

// --- Scherm ---
const AG_ICOON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5V7M15.5 3.5V7"/></svg>';
function agendaKaart() {
  if (!accountAan() || !(wpKlaar() || AG.token)) return "";
  const [kop, sub] = !AG.token
    ? ["Zet in mijn agenda", "Dan ziet iedereen thuis wat we eten"]
    : ["Weekmenu in je agenda", SESSIE ? "Wijzigingen gaan vanzelf mee" : "Log in om wijzigingen mee te sturen"];
  return `<button class="agkaart" data-wpa="agenda">${AG_ICOON}<span><b>${kop}</b><small>${sub}</small></span></button>`;
}
function agendaTekenen() {
  const dagen = agDagen(),
    vast = !!AG.token,
    link = vast ? agLink() : "";
  $("agendaInhoud").innerHTML =
    `<p class="hint">Koppel één keer. Verander je daarna een dag, dan past je agenda zich vanzelf aan, meestal nog dezelfde dag.</p>` +
    `<div class="agapps">${Object.entries(AGENDAS).map(([k, n]) => `<button type="button" class="chip" data-ag="app|${k}" aria-pressed="${AG.app === k}">${n}</button>`).join("")}</div>` +
    `<div class="agtijd"><b>Etenstijd</b><span><button type="button" class="cp" data-ag="tijd|-1" aria-label="Een half uur eerder">−</button><b aria-live="polite">${esc(AG.tijd)}</b><button type="button" class="cp" data-ag="tijd|1" aria-label="Een half uur later">+</button></span></div>` +
    (dagen.length
      ? `<h3>Zo staat het in je agenda</h3><ul class="agdagen">${dagen.slice(0, 3).map(x => `<li><b>${esc(fdate(x.d))}, ${esc(AG.tijd)}</b><span>${esc(x.n)}</span></li>`).join("")}</ul>`
      : "") +
    '<p class="hint">Alleen de namen van je gerechten en de tijd gaan naar onze server in Frankfurt en via een geheime link naar je agenda. Deel de link alleen met wie je weekmenu mag zien.</p>' +
    (!SESSIE
      ? '<button class="start" data-ag="login">Inloggen en koppelen</button>'
      : !vast
        ? `<button class="start" data-ag="koppel"${agBezig ? " disabled" : ""}>Koppel mijn agenda</button>`
        : `<p><b>Nog één stap:</b> voeg het weekmenu toe in ${AGENDAS[AG.app]}. Heb je dat al gedaan, dan ben je klaar.</p>` +
          (AG.app === "google" ? '<p class="hint">Google laat dit alleen toe in een browser op een computer. Daarna zie je het ook op je telefoon. Open Mazzelkar op je computer, of stuur de link naar jezelf.</p>' : "") +
          `<a class="start aglink" href="${esc(agOpenen(AG.app, link))}" target="_blank" rel="noopener noreferrer">Open ${AGENDAS[AG.app]}</a>` +
          '<p class="knoppen"><button class="cp" data-ag="kopie">Kopieer de geheime link</button><button class="cp" data-ag="los">Ontkoppelen</button></p>');
}
async function agendaOpen() {
  try {
    await gerechtenLaden();
  } catch (e) {
    return toast("De gerechten konden niet worden geladen");
  }
  agendaTekenen();
  if (!$("agendaDlg").open) $("agendaDlg").showModal();
}
async function agendaKnop(actie, arg) {
  if (actie === "app") AG.app = arg;
  else if (actie === "tijd") {
    AG.tijd = agTijd(AG.tijd, +arg);
    naWeek();
  } else if (actie === "login") {
    bewaar("agendaNaLogin", 1);
    return inloggen("google");
  } else if (actie === "kopie") {
    return navigator.clipboard.writeText(agLink()).then(
      () => toast("De geheime link is gekopieerd"),
      () => toast("Kopiëren lukt niet in deze browser"),
    );
  } else if (actie === "koppel" || actie === "los") {
    if (agBezig) return;
    agBezig = true;
    try {
      await (actie === "koppel" ? agendaKoppel() : agendaOntkoppel());
      toast(actie === "koppel" ? "Je link staat klaar" : "Ontkoppeld. Je weekmenu verdwijnt vanzelf uit je agenda");
    } catch (e) {
      toast(e.message);
    }
    agBezig = false;
  }
  agBewaar();
  agendaTekenen();
  wpTekenen();
}
$("agendaInhoud").addEventListener("click", async e => {
  const b = e.target.closest("[data-ag]");
  if (!b) return;
  const s = b.dataset.ag,
    [actie, arg] = s.split("|");
  await agendaKnop(actie, arg);
  const zelfde = [...$("agendaInhoud").querySelectorAll("[data-ag]")].find(x => x.dataset.ag === s);
  if (zelfde) zelfde.focus({ preventScroll: true });
});
$("agendaSluit").onclick = () => $("agendaDlg").close();
