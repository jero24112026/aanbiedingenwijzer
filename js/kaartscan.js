// Streepjescodes (EAN-13 en Code 128) uit een beeld lezen: een foto, een schermafdruk of de camera.
// Alles gebeurt op het toestel zelf; er gaat geen beeld naar buiten. De tabellen staan in js/klantenkaart.js.
"use strict";

// Eén beeldlijn (grijswaarden) wordt een reeks breedtes, om en om licht en donker, beginnend met licht.
// Een rand ligt halverwege tussen een lichte en een donkere piek; dat verdraagt onscherpte en schaduw.
function lijnBreedtes(g) {
  let lo = 255,
    hi = 0;
  for (const v of g) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const drempel = Math.max(16, (hi - lo) * 0.2);
  const pieken = []; // [plaats, waarde], om en om licht en donker
  let donker = false,
    p = 0;
  for (let i = 1; i < g.length; i++) {
    if (donker ? g[i] < g[p] : g[i] > g[p]) p = i;
    else if (Math.abs(g[i] - g[p]) > drempel) {
      pieken.push([p, g[p]]);
      donker = !donker;
      p = i;
    }
  }
  pieken.push([p, g[p]]);
  const uit = [];
  let vorige = 0;
  for (let k = 1; k < pieken.length; k++) {
    const [a, va] = pieken[k - 1],
      [b, vb] = pieken[k],
      m = (va + vb) / 2;
    let i = a;
    while (i < b && (va > vb ? g[i + 1] > m : g[i + 1] < m)) i++;
    const x = i + (g[i] - m) / (g[i] - g[i + 1] || 1);
    uit.push(x - vorige);
    vorige = x;
  }
  uit.push(g.length - 1 - vorige);
  return uit;
}

// Welk patroon past het best bij de breedtes vanaf i? Geeft het nummer, of -1 als niets goed past.
function besteMatch(b, i, patronen, modules) {
  const n = patronen[0].length;
  let som = 0;
  for (let j = 0; j < n; j++) som += b[i + j];
  let best = -1,
    fout = modules * 0.2;
  patronen.forEach((p, k) => {
    let f = 0;
    for (let j = 0; j < n; j++) f += Math.abs((b[i + j] * modules) / som - p[j]);
    if (f < fout) {
      fout = f;
      best = k;
    }
  });
  return best;
}

function leesEan(b, i) {
  if (i + 59 >= b.length) return null;
  let som = 0;
  for (let j = 0; j < 59; j++) som += b[i + j];
  const m = som / 95;
  if (b[i - 1] < 5 * m || b[i + 59] < 5 * m) return null; // witte rand
  for (const j of [0, 1, 2, 27, 28, 29, 30, 31, 56, 57, 58]) if (b[i + j] < 0.4 * m || b[i + j] > 1.7 * m) return null;
  let cijfers = "",
    kant = "";
  for (let k = 0; k < 12; k++) {
    const links = k < 6,
      v = besteMatch(b, i + 3 + k * 4 + (links ? 0 : 5), links ? [...EAN_L, ...EAN_G] : EAN_L, 7);
    if (v < 0) return null;
    cijfers += v % 10;
    if (links) kant += v < 10 ? "L" : "G";
  }
  const eerste = EAN_KANT.indexOf(kant),
    nr = eerste + cijfers;
  return eerste >= 0 && eanGeldig(nr) ? { nr, soort: "ean" } : null;
}

function leesCode128(b, i) {
  const maat = j => b[j] + b[j + 1] + b[j + 2] + b[j + 3] + b[j + 4] + b[j + 5];
  if (i + 25 >= b.length) return null;
  const eerste = maat(i);
  if (b[i - 1] < (eerste / 11) * 5) return null; // witte rand
  const w = [];
  for (let j = i; ; j += 6) {
    if (j + 6 >= b.length || Math.abs(maat(j) / eerste - 1) > 0.3) return null;
    const v = besteMatch(b, j, C128_LEES, 11);
    if (v < 0) return null;
    if (v === 106) break;
    w.push(v);
    if (w.length === 1 && v < 103) return null;
  }
  const controle = w.pop();
  if (w.length < 2 || w.reduce((a, v, k) => a + v * (k || 1), 0) % 103 !== controle) return null;
  let set = "ABC"[w[0] - 103],
    even = null,
    nr = "";
  for (const v of w.slice(1)) {
    const s = even || set;
    even = null;
    if (s === "C" && v < 100) nr += String(v).padStart(2, "0");
    else if (v < 96) {
      if (s === "A" && v > 63) return null; // stuurteken
      nr += String.fromCharCode(v + 32);
    } else if (v === 98 && s !== "C") even = s === "A" ? "B" : "A";
    else if (v === 99 && s !== "C") set = "C";
    else if (v === 100 && s !== "B") set = "B";
    else if (v === 101 && s !== "A") set = "A";
    else return null; // speciale tekens die we niet kunnen natekenen
  }
  return { nr, soort: "128" };
}

function leesLijn(g) {
  const heen = lijnBreedtes(g);
  // Ook achterstevoren, voor een kaart die op zijn kop ligt. Donkere strepen staan op oneven plaatsen.
  const terug = heen.slice().reverse();
  for (const b of [heen, terug])
    for (let i = b === terug ? b.length % 2 : 1; i < b.length; i += 2) {
      const r = i > 0 && (leesEan(b, i) || leesCode128(b, i));
      if (r && kaartNrGoed(r.nr)) return r;
    }
  return null;
}

// Een heel beeld (RGBA, zoals van een canvas): lijnen liggend en staand. Een code telt pas als drie lijnen hem lezen.
function leesBeeld(d, w, h) {
  const stemmen = new Map();
  for (const staand of [false, true]) {
    const lang = staand ? h : w,
      breed = staand ? w : h,
      stap = Math.max(2, breed / 150);
    for (let y = 1; y < breed - 1; y += stap) {
      const g = new Float32Array(lang),
        r = Math.floor(y);
      for (let x = 0; x < lang; x++) {
        // Gemiddelde van drie naast elkaar liggende lijnen, tegen ruis.
        let s = 0;
        for (let q = -1; q < 2; q++) {
          const o = 4 * (staand ? x * w + r + q : (r + q) * w + x);
          s += d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11;
        }
        g[x] = s / 3;
      }
      const k = leesLijn(g);
      if (!k) continue;
      const sleutel = k.soort + k.nr,
        st = stemmen.get(sleutel) || { k, n: 0 };
      st.n++;
      stemmen.set(sleutel, st);
    }
  }
  const best = [...stemmen.values()].sort((a, b) => b.n - a.n)[0];
  return best && best.n >= 3 ? best.k : null;
}

// Tekent een foto of videobeeld op een canvas van hooguit `max` pixels en geeft dat terug.
function naarCanvas(bron, w, h, max) {
  const f = Math.min(1, max / Math.max(w, h)),
    v = document.createElement("canvas");
  v.width = Math.round(w * f);
  v.height = Math.round(h * f);
  const g = v.getContext("2d", { willReadFrequently: true });
  g.fillStyle = "#fff";
  g.fillRect(0, 0, v.width, v.height);
  g.drawImage(bron, 0, 0, v.width, v.height);
  return v;
}
function leesCanvas(v) {
  return leesBeeld(v.getContext("2d").getImageData(0, 0, v.width, v.height).data, v.width, v.height);
}
// Kleiner maken haalt ruis weg, groter houdt dunne strepen heel: probeer drie maten.
function leesAfbeelding(b) {
  for (const max of [1600, 2800, 900]) {
    const k = leesCanvas(naarCanvas(b, b.width, b.height, max));
    if (k) return k;
  }
  return null;
}

// --- Camera ---
let camera = null, // de lopende stream
  cameraBeurt = 0; // telt op bij starten en stoppen, zodat een late toestemming niets meer aanzet
function cameraUit() {
  cameraBeurt++;
  if (camera) camera.getTracks().forEach(t => t.stop());
  camera = null;
}
// Toont de camera in `video` en roept `klaar` aan met de gelezen code. Geeft een fout als de camera niet mag of er niet is.
async function cameraAan(video, klaar) {
  cameraUit();
  const beurt = cameraBeurt;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
  });
  if (beurt !== cameraBeurt) return stream.getTracks().forEach(t => t.stop());
  camera = stream;
  video.srcObject = stream;
  await video.play();
  let vorige = "";
  const kijk = () => {
    if (beurt !== cameraBeurt) return;
    if (video.videoWidth) {
      const k = leesCanvas(naarCanvas(video, video.videoWidth, video.videoHeight, 1280));
      // Twee keer achter elkaar hetzelfde, dan klopt het.
      if (k && k.nr === vorige) {
        cameraUit();
        return klaar(k);
      }
      if (k) vorige = k.nr;
    }
    setTimeout(kijk, 120);
  };
  kijk();
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && camera) $("kaartDlg").close();
});
