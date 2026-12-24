// Kleine animaties: een karretje dat naar je lijstje rijdt en confetti bij afstrepen.
// Alleen DOM en CSS. Bij "minder beweging" gebeurt er niets.
"use strict";
const rustig = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const KARRETJE = '<svg viewBox="0 25 182 168" width="28" height="28" aria-hidden="true" class="logo"><use href="#mkKar"/></svg>'; // de M-kar uit index.html
const KONF = ["#ffd21e", "#8b5cf6", "#4b22b8", "#ff6f91"];
function midden(el) {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
}
function karretjeRijdt(van) {
  const naar = $("tabLijst");
  const [x, y] = midden(van);
  const [x2, y2] = midden(naar);
  const t = document.createElement("div");
  t.className = "karretje";
  t.innerHTML = KARRETJE;
  t.style.left = x - 14 + "px";
  t.style.top = y - 14 + "px";
  document.body.append(t);
  requestAnimationFrame(() => {
    t.style.transform = `translate(${x2 - x}px,${y2 - y}px) scale(.5)`;
    t.style.opacity = ".3";
  });
  setTimeout(() => {
    t.remove();
    naar.classList.add("pakt");
    setTimeout(() => naar.classList.remove("pakt"), 500);
  }, 650);
}
function confetti(bij) {
  const [x, y] = midden(bij);
  for (let i = 0; i < 14; i++) {
    const s = document.createElement("i");
    const hoek = (i / 14) * 2 * Math.PI + Math.random() * 0.4;
    const af = 30 + Math.random() * 40;
    s.className = "konf";
    s.style.cssText = `left:${x}px;top:${y}px;background:${KONF[i % 4]};--dx:${Math.cos(hoek) * af}px;--dy:${Math.sin(hoek) * af - 20}px;--r:${Math.round(Math.random() * 360)}deg`;
    document.body.append(s);
    setTimeout(() => s.remove(), 900);
  }
}
document.addEventListener(
  "click",
  e => {
    if (rustig()) return;
    const add = e.target.closest("[data-add]");
    if (add) karretjeRijdt(add);
    else if (e.target.matches(".ck input") && e.target.checked) confetti(e.target);
  },
  true,
);
