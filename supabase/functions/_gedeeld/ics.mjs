// Maakt van een weekmenu een agendabestand (iCalendar, RFC 5545). Los van de server, zodat het te testen is.
const tekst = s =>
  String(s)
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/[\\;,]/g, "\\$&");

// Regels langer dan 75 bytes gaan verder op de volgende regel, na een spatie.
function vouw(regel) {
  const uit = [];
  let deel = "",
    n = 0;
  for (const teken of regel) {
    const b = new TextEncoder().encode(teken).length;
    if (n + b > 75) {
      uit.push(deel);
      deel = " ";
      n = 1;
    }
    deel += teken;
    n += b;
  }
  return [...uit, deel].join("\r\n");
}

const ZONE = `BEGIN:VTIMEZONE
TZID:Europe/Amsterdam
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`.split("\n");

// rij: { tijd: "18:00", dagen: [{ d: "2026-12-23", n: "Stamppot" }], bijgewerkt } of null.
// Zonder rij (ontkoppeld) komt er een lege agenda uit: dan verdwijnen de gerechten ook uit de agenda-app.
export function weekmenuIcs(rij) {
  const stempel = (rij ? new Date(rij.bijgewerkt) : new Date()).toISOString().replace(/[-:]|\.\d+/g, "");
  const dagen = (rij && Array.isArray(rij.dagen) ? rij.dagen : []).filter(x => x && /^\d{4}-\d\d-\d\d$/.test(x.d) && x.n).slice(0, 14);
  const regels = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Pakkel//Weekmenu//NL",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Weekmenu",
    "X-WR-TIMEZONE:Europe/Amsterdam",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
    ...ZONE,
    ...dagen.flatMap(x => [
      "BEGIN:VEVENT",
      `UID:${x.d}@weekmenu.pakkel`, // per dag hetzelfde, zodat een ander gerecht het oude vervangt
      `DTSTAMP:${stempel}`,
      `LAST-MODIFIED:${stempel}`,
      `DTSTART;TZID=Europe/Amsterdam:${x.d.replace(/-/g, "")}T${rij.tijd.replace(":", "")}00`,
      "DURATION:PT1H",
      `SUMMARY:${tekst(String(x.n).slice(0, 200))}`,
      "TRANSP:TRANSPARENT", // je agenda blijft vrij
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return regels.map(vouw).join("\r\n") + "\r\n";
}

// Het geheim uit het adres .../agenda/<64 tekens>.ics, of "" als het niet klopt.
export const tokenUit = pad => (pad.match(/\/([0-9a-f]{64})\.ics$/) || ["", ""])[1];
