// De status van de gebruiker (lijstje en instellingen), bewaard in localStorage.
"use strict";
let S = {
  town: "Utrecht",
  km: 5,
  mode: "fiets",
  vast: "albert heijn",
  max: "1",
  stop: "1",
  tab: "lijst",
  cat: "alle",
  when: "nu",
  reach: true,
  chain: "",
  q: "",
  done: {},
  list: [
    { t: "melk", q: 1, w: true },
    { t: "kaas", q: 1, w: true },
    { t: "koffie", q: 1, w: true },
    { t: "wasmiddel", q: 1, w: true },
    { t: "shampoo", q: 1, w: true },
    { t: "kattensnoepjes", q: 2, w: true },
  ],
};
try {
  const o = JSON.parse(localStorage.getItem("aanbiedingenwijzer.v1") || "null");
  if (o) {
    for (const k of ["town", "km", "mode", "stop"]) if (k in o) S[k] = o[k];
  }
} catch (e) {}
try {
  const s = JSON.parse(localStorage.getItem("aanbiedingenwijzer.v2") || "null");
  if (s) S = Object.assign(S, s);
} catch (e) {}
if (!TWM.has(norm(S.town))) S.town = "Utrecht";
const save = () => {
  try {
    localStorage.setItem("aanbiedingenwijzer.v2", JSON.stringify(S));
  } catch (e) {}
};
const SPEED = { lopen: 5, fiets: 15, auto: 30 },
  VERB = { lopen: "lopen", fiets: "fietsen", auto: "rijden" };
const mins = k => Math.max(1, Math.round((k / SPEED[S.mode]) * 60)) + " min " + VERB[S.mode];
const car = () => S.mode === "auto";

function near(all) {
  const t = TWM.get(norm(S.town));
  const m = {};
  if (!t) return m;
  for (const b of BR) {
    const d = dist(t.la, t.lo, b.la, b.lo);
    if ((all || d <= S.km) && (!(b.c in m) || d < m[b.c].d)) m[b.c] = { d, b };
  }
  return m;
}
