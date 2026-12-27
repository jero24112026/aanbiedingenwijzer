// Account en pakketten: inloggen met Google (Supabase) en betaalde functies (Stripe).
// Staat uit zolang ACCOUNT hieronder leeg is. De app werkt dan volledig zonder account.
// Aanzetten: zie README, "Inloggen en pakketten aanzetten".
"use strict";
const ACCOUNT = {
  supabase: "", // het adres van het Supabase-project, eindigend op .supabase.co
  sleutel: "", // de publieke "anon" sleutel van dat project (geen geheim)
};
const accountAan = () => !!(ACCOUNT.supabase && ACCOUNT.sleutel);

let SESSIE = lees("sessie", null);
let FUNCTIES = new Set(lees("functies", []));
// Heeft deze gebruiker deze functie in zijn pakket? Functies stel je samen in Stripe.
const heeft = f => accountAan() && !!SESSIE && FUNCTIES.has(f);

const b64url = buf =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const terugAdres = () => location.origin + location.pathname;

async function api(pad, { methode = "GET", body, sessie = true, kop = {} } = {}) {
  const h = { apikey: ACCOUNT.sleutel, "Content-Type": "application/json", ...kop };
  if (sessie && SESSIE) h.Authorization = "Bearer " + SESSIE.access_token;
  const r = await fetch(ACCOUNT.supabase + pad, { method: methode, headers: h, body: body && JSON.stringify(body) });
  const tekst = await r.text();
  const data = tekst ? JSON.parse(tekst) : null;
  if (!r.ok) throw new Error((data && (data.error_description || data.msg || data.message || data.error)) || "Er ging iets mis");
  return data;
}

// Inloggen: doorsturen naar Google via Supabase, met PKCE (geen geheim in de app).
async function inloggen(provider) {
  if (!accountAan()) return;
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  bewaar("pkce", verifier);
  const q = new URLSearchParams({
    provider,
    redirect_to: terugAdres(),
    code_challenge: challenge,
    code_challenge_method: "s256",
  });
  location.href = ACCOUNT.supabase + "/auth/v1/authorize?" + q;
}

function sessieZetten(d) {
  SESSIE = d ? { access_token: d.access_token, refresh_token: d.refresh_token, verloopt: Date.now() + d.expires_in * 1000, id: d.user.id, email: d.user.email } : null;
  bewaar("sessie", SESSIE);
}

async function sessieVernieuwen() {
  if (!SESSIE || Date.now() < SESSIE.verloopt - 60000) return;
  try {
    sessieZetten(await api("/auth/v1/token?grant_type=refresh_token", { methode: "POST", body: { refresh_token: SESSIE.refresh_token }, sessie: false }));
  } catch (e) {
    sessieZetten(null);
  }
}

async function functiesLaden() {
  if (!SESSIE) return;
  const rijen = await api("/rest/v1/functies?select=functie");
  FUNCTIES = new Set(rijen.map(r => r.functie));
  bewaar("functies", [...FUNCTIES]);
}

async function accountStart() {
  $("accountKnop").hidden = $("privAccount").hidden = !accountAan();
  if (!accountAan()) return;
  const q = new URLSearchParams(location.search);
  try {
    if (q.get("code")) {
      sessieZetten(await api("/auth/v1/token?grant_type=pkce", { methode: "POST", body: { auth_code: q.get("code"), code_verifier: lees("pkce", "") }, sessie: false }));
      localStorage.removeItem(OPSLAG + "pkce");
      toast("Je bent ingelogd");
    } else if (q.get("error_description")) toast("Inloggen is niet gelukt: " + q.get("error_description"));
    if (q.has("code") || q.has("error") || q.has("betaald")) history.replaceState(null, "", terugAdres());
    await sessieVernieuwen();
    await functiesLaden();
    // Na betalen kan het even duren voordat Stripe de functies doorgeeft.
    if (q.has("betaald")) for (let i = 0; i < 5 && !FUNCTIES.size; i++) await new Promise(r => setTimeout(r, 2000)).then(functiesLaden);
    if (q.has("betaald") && FUNCTIES.size) toast("Bedankt! Je pakket staat klaar");
    await instellingenOphalen();
    await syncOphalen();
    await agendaStart();
  } catch (e) {
    toast(e.message);
  }
  accountKnop();
}

function accountKnop() {
  $("accountKnop").textContent = SESSIE ? "Mijn account" : "Inloggen";
}

async function uitloggen() {
  try {
    if (SESSIE) await api("/auth/v1/logout", { methode: "POST" });
  } catch (e) {}
  sessieZetten(null);
  FUNCTIES = new Set();
  bewaar("functies", []);
  agendaVergeet();
  S.ingesteld = false; // de volgende die inlogt op dit toestel doorloopt de wizard
  delete S.instTijd;
  bewaar("v2", S);
  accountKnop();
}

// Voor "Wis mijn gegevens": uitloggen op dit toestel. Het account zelf blijft, tenzij je het verwijdert.
const accountWis = () => (accountAan() ? uitloggen() : Promise.resolve());

// --- Het accountvenster ---
async function accountVenster() {
  const D = $("accountDlg"),
    el = $("accountInhoud");
  if (!D.open) D.showModal();
  if (!SESSIE) {
    el.innerHTML = `<h2>Inloggen</h2><p>Met een account heb je je instellingen op al je toestellen en zet je je weekmenu in je agenda. Zonder account werkt de app gewoon, alleen op dit toestel.</p>
      <button class="sso sso-google" data-login="google"><img src="icons/google.svg" alt=""> Doorgaan met Google</button>
      <p class="hint">We bewaren je e-mailadres en je instellingen. Lees de privacytekst bij Profiel, onder App.</p>`;
    return;
  }
  el.innerHTML = `<h2>Mijn account</h2><p>Ingelogd als <b>${esc(SESSIE.email || "")}</b>.</p>${profielHtml()}<div id="pakketten"><p class="hint">Pakketten laden…</p></div>
    <label class="sync" ${heeft("lijst_sync") ? "" : "hidden"}><input type="checkbox" id="syncAan" ${S.sync ? "checked" : ""}> Mijn lijstje bewaren op al mijn toestellen</label>
    <p class="knoppen"><button class="cp" data-portaal="1" ${FUNCTIES.size ? "" : "hidden"}>Abonnement beheren</button><button class="cp" data-uit="1">Uitloggen</button></p>
    <details><summary>Account verwijderen</summary><p>Dit zegt je abonnement op en wist je account en alles wat op de server staat. Wat op dit toestel staat, blijft.</p><button class="cp gevaar" data-weg="1">Account definitief verwijderen</button></details>`;
  try {
    const lijst = await api("/functions/v1/pakketten", { sessie: false });
    $("pakketten").innerHTML = lijst.length
      ? lijst
          .map(
            p =>
              `<div class="pakket"><h3>${esc(p.naam)} <span class="price">${eur(p.bedrag / 100)} per ${p.interval === "year" ? "jaar" : "maand"}</span></h3><ul>${p.functies.map(f => `<li>${esc(f)}</li>`).join("")}</ul><button class="cp" data-pakket="${esc(p.prijs)}">Kies ${esc(p.naam)}</button></div>`,
          )
          .join("")
      : '<p class="hint">Er zijn nog geen pakketten.</p>';
  } catch (e) {
    $("pakketten").innerHTML = `<p class="hint">${esc(e.message)}</p>`;
  }
}

async function naarStripe(pad, body) {
  try {
    await sessieVernieuwen();
    const r = await api(pad, { methode: "POST", body: { ...body, terug: terugAdres() } });
    location.href = r.url;
  } catch (e) {
    toast(e.message);
  }
}

$("accountKnop").onclick = accountVenster;
$("accountDlg").addEventListener("click", async e => {
  const b = e.target.closest("button,input");
  if (!b) {
    if (e.target === $("accountDlg")) $("accountDlg").close();
    return;
  }
  const d = b.dataset;
  if (d.login) inloggen(d.login);
  else if (d.pakket) naarStripe("/functions/v1/betaalpagina", { prijs: d.pakket });
  else if (d.portaal) naarStripe("/functions/v1/klantportaal", {});
  else if (d.uit) {
    await uitloggen();
    $("accountDlg").close();
    toast("Je bent uitgelogd");
  } else if (d.weg) {
    if (!b.dataset.ok) {
      b.dataset.ok = "1";
      b.textContent = "Zeker weten? Klik nog een keer";
      return;
    }
    try {
      await api("/functions/v1/account-verwijderen", { methode: "POST" });
      sessieZetten(null);
      FUNCTIES = new Set();
      bewaar("functies", []);
      S.sync = false;
      agendaVergeet();
      save();
      accountKnop();
      $("accountDlg").close();
      toast("Je account is verwijderd");
    } catch (err) {
      toast(err.message);
    }
  } else if (b.id === "syncAan") {
    S.sync = b.checked;
    save();
    if (S.sync) syncOphalen();
  } else if (b.id === "accountSluit") $("accountDlg").close();
});

// --- Betaalde functie "lijst_sync": het lijstje op al je toestellen ---
const SYNC_VELDEN = ["list", "fav", "route", "done"];
let syncKlok = null;
// Staat er een lijstje voor later open, dan gaat je gewone lijstje mee; de andere blijven op dit toestel.
const syncBron = k => (openLijst() && S.gewoon && k in S.gewoon ? S.gewoon : S);
async function syncOphalen() {
  if (!S.sync || !heeft("lijst_sync")) return;
  const r = await api("/rest/v1/lijstjes?select=data,bijgewerkt");
  if (r.length && (!S.syncTijd || r[0].bijgewerkt > S.syncTijd)) {
    for (const k of SYNC_VELDEN) if (k in r[0].data) syncBron(k)[k] = r[0].data[k];
    S.syncTijd = r[0].bijgewerkt;
    bewaar("v2", S);
    all();
  } else syncVersturen();
}
function syncVersturen() {
  clearTimeout(syncKlok);
  syncKlok = setTimeout(async () => {
    if (!S.sync || !heeft("lijst_sync")) return;
    const bijgewerkt = new Date().toISOString(),
      data = Object.fromEntries(SYNC_VELDEN.map(k => [k, syncBron(k)[k]]));
    try {
      await sessieVernieuwen();
      await api("/rest/v1/lijstjes", { methode: "POST", body: { user_id: SESSIE.id, data, bijgewerkt }, kop: { Prefer: "resolution=merge-duplicates" } });
      S.syncTijd = bijgewerkt;
      bewaar("v2", S);
    } catch (e) {}
  }, 1500);
}
// --- Instellingen per gebruiker: voor iedereen met een account, op al je toestellen ---
const INST_VELDEN = ["ingesteld", "town", "km", "mode", "park", "vast", "doel", "dagen", "max", "stop", "chain", "reach"];
let instKlok = null;
async function instellingenOphalen() {
  if (!SESSIE) return;
  const r = await api("/rest/v1/instellingen?select=data,bijgewerkt");
  if (r.length && (!S.instTijd || r[0].bijgewerkt > S.instTijd)) {
    for (const k of INST_VELDEN) if (k in r[0].data) S[k] = r[0].data[k];
    S.instTijd = r[0].bijgewerkt;
    instellingenTonen();
    bewaar("v2", S);
    all();
  } else if (r.length || S.ingesteld) instellingenVersturen();
  // Nieuwe gebruiker: nog geen standaardwaarden, de wizard vraagt ze en bewaart ze in het profiel.
  if (!S.ingesteld) profielWizard();
}
function instellingenVersturen() {
  clearTimeout(instKlok);
  instKlok = setTimeout(async () => {
    if (!SESSIE) return;
    const bijgewerkt = new Date().toISOString(),
      data = Object.fromEntries(INST_VELDEN.map(k => [k, S[k]]));
    try {
      await sessieVernieuwen();
      await api("/rest/v1/instellingen", { methode: "POST", body: { user_id: SESSIE.id, data, bijgewerkt }, kop: { Prefer: "resolution=merge-duplicates" } });
      S.instTijd = bijgewerkt;
      bewaar("v2", S);
    } catch (e) {}
  }, 1500);
}
naOpslaan = () => {
  syncVersturen();
  instellingenVersturen();
};
