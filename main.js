/* The Wedding of Mohammed & Ishrat
   Plain ES module. GSAP 3 + ScrollTrigger are loaded from vendor/ before this file. */
import { CONFIG } from "./config.js";

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

// Start at the top on reload. ScrollTrigger remembers the restoration mode and re-applies it on
// every refresh, so set it through ScrollTrigger rather than only on history.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
ScrollTrigger.clearScrollMemory("manual");
window.scrollTo(0, 0);

const params = new URLSearchParams(location.search);
const DEBUG = params.has("debug");
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches || (DEBUG && params.has("rm"));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const rand = (a, b) => a + Math.random() * (b - a);

const root = document.documentElement;
const strip = $("#strip");
const stage = $("#stage");
const pages = $("#pages");

/* ---------- Layout data (single source of truth, also used for the HTML boxes) ---------- */
const L = await fetch("assets/layout.json").then((r) => r.json());
const GATE_W = L.gate.size[0];
const GATE_H = L.gate.size[1];

/* Gate opening, measured from the frame's transparent area, in gate units. */
const OPENING = { left: 48, right: 891, top: 78, bottom: 1466 };
const ZOOM_AT = [L.gate.seam, 1000]; // centre of the opening the camera moves into

/* ---------- Geometry ----------
   us: px per strip unit (pages 3-9).
   uc: px per unit of the intro "cover" box, a 1080x1920 box cover-scaled to the column.
   Page 2 lives in the cover box, which is page 3's box scaled up from its top centre on tall phones. */
let G = {};
function measure() {
  const W = strip.getBoundingClientRect().width;
  const H = stage && stage.isConnected ? stage.getBoundingClientRect().height : window.innerHeight;
  const us = W / 1080;
  const uc = Math.max(W / 1080, H / 1920);
  const bw = 1080 * uc;
  const bh = 1920 * uc;
  G = { W, H, us, uc, bw, bh, ox: (W - bw) / 2, oy: (H - bh) / 2 };
  return G;
}
function layoutStage() {
  if (!stage.isConnected) return;
  measure();
  for (const el of $$(".cover", stage)) {
    el.style.left = `${G.ox}px`;
    el.style.top = `${G.oy}px`;
    el.style.width = `${G.bw}px`;
    el.style.height = `${G.bh}px`;
  }
}
const us = () => strip.getBoundingClientRect().width / 1080;

/* ---------- Swaying details: where they are in the artwork (used by buildSway below) ---------- */
const SWAY = {
  gate: [
    { box: [58, 330, 64, 235], pivot: [88, 335], amp: 1.4, dur: 3.5 },               // left hanging vine
    { box: [700, 190, 185, 340], pivot: [795, 200], amp: 1.1, dur: 3.9 },            // right hanging vine
  ],
  p6: [
    { box: [0, 1060, 225, 345], pivot: [10, 1230], amp: 1.1, dur: 4.2 },             // flowering vine
    { box: [160, 1665, 420, 255], pivot: [360, 1920], amp: 0.9, dur: 3.8 },          // flowers by the lantern
  ],
  p7: [
    { box: [165, 150, 130, 480], pivot: [230, 150], body: [178, 395, 102, 230], amp: 0.45, dur: 3.4, light: [230, 505, 230] },
    { box: [272, 235, 78, 175], pivot: [310, 235], body: [281, 312, 58, 92], amp: 0.7, dur: 2.9, light: [310, 362, 130] },
    { box: [880, 0, 105, 262], pivot: [930, 0], body: [888, 112, 84, 142], amp: 0.6, dur: 3.7, light: [930, 190, 150] },
    { box: [468, 55, 112, 245], pivot: [520, 60], amp: 1.3, dur: 3.8 },              // vine from the arch
    { box: [22, 340, 180, 650], pivot: [100, 340], amp: 0.7, dur: 4.4 },             // garland down the pillar
    { box: [0, 1250, 330, 240], pivot: [150, 1490], amp: 0.9, dur: 3.9 },            // flowers above the cushion
    { box: [330, 1420, 140, 270], pivot: [400, 1690], amp: 1.0, dur: 3.6 },          // flowers beside the cushion
    { box: [740, 1480, 165, 170], pivot: [820, 1650], amp: 1.0, dur: 4.1 },          // flowers by the table
    { box: [870, 1710, 210, 210], pivot: [980, 1920], amp: 0.9, dur: 3.7 },          // corner flowers
  ],
  p8: [
    { box: [125, 190, 125, 405], pivot: [186, 190], body: [135, 355, 105, 232], amp: 0.45, dur: 3.5, light: [187, 470, 230] },
    { box: [255, 50, 90, 390], pivot: [300, 50], body: [262, 262, 78, 175], amp: 0.55, dur: 3.1, light: [300, 350, 170] },
    { box: [62, 440, 92, 330], pivot: [120, 445], amp: 1.1, dur: 3.7 },              // hanging vine
    { box: [468, 95, 82, 115], pivot: [495, 100], amp: 1.3, dur: 3.3 },              // vine from the arch
    { box: [480, 1280, 132, 160], pivot: [546, 1282], body: [487, 1305, 120, 130], amp: 0.4, dur: 4.2, light: [546, 1385, 190] }, // chandelier
    { box: [55, 1590, 200, 280], pivot: [100, 1870], amp: 0.8, dur: 4.1 },           // flowers, left
    { box: [840, 1510, 185, 360], pivot: [950, 1870], amp: 0.8, dur: 3.9 },          // flowers, right
  ],
  p9: [
    { box: [0, 0, 200, 850], pivot: [60, 0], amp: 0.35, dur: 4.8 },                  // vine over the arch
    { box: [120, 850, 250, 260], pivot: [150, 880], amp: 1.1, dur: 3.6 },            // vine tip
    { box: [130, 1630, 410, 290], pivot: [300, 1920], amp: 0.8, dur: 3.9 },          // flowers by the lantern
  ],
};
/* Candle light that breathes and flickers: [x, y, size] in page units. */
const FLAMES = {
  p6: [[78, 1655, 230]],
  p7: [[150, 300, 150]],
  p8: [[73, 1487, 120], [316, 1480, 120], [767, 1480, 120], [1009, 1487, 120], [197, 1533, 90], [891, 1533, 90], [25, 1830, 150], [1055, 1830, 150]],
  p9: [[70, 1640, 230]],
};
const SWAY_DEBUG = DEBUG && params.has("sway");


/* ---------- Scroll lock (intro only) ---------- */
let locked = true;
const blockScroll = (e) => { if (locked && e.cancelable) e.preventDefault(); };
addEventListener("wheel", blockScroll, { passive: false });
addEventListener("touchmove", blockScroll, { passive: false });
addEventListener("keydown", (e) => {
  if (!locked) return;
  const keys = ["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " ", "Spacebar"];
  const onButton = e.target instanceof Element && e.target.closest("button");
  if (keys.includes(e.key) && !(onButton && (e.key === " " || e.key === "Spacebar"))) e.preventDefault();
});
function unlockScroll() {
  locked = false;
  root.classList.remove("locked");
  window.scrollTo(0, 0);
}

/* ---------- Music ---------- */
const audio = $("#music");
const muteBtn = $("#mute");
audio.volume = clamp(Number(CONFIG.musicVolume) || 0.7, 0, 1);
let musicWanted = false;
let muted = false;
let pausedByHide = false;
let retryArmed = false;

function playMusic() {
  if (!musicWanted || muted || document.hidden) return;
  const p = audio.play();
  if (p && p.catch) p.catch(armRetry);
}
// If the browser refuses, try again on the next tap or key press. No error is shown.
function armRetry() {
  if (retryArmed) return;
  retryArmed = true;
  const evs = ["click", "touchend", "keydown"];
  const retry = () => {
    evs.forEach((t) => removeEventListener(t, retry, true));
    retryArmed = false;
    if (audio.paused) playMusic();
  };
  evs.forEach((t) => addEventListener(t, retry, true));
}
muteBtn.addEventListener("click", () => {
  muted = !muted;
  muteBtn.setAttribute("aria-pressed", String(muted));
  if (muted) audio.pause();
  else playMusic();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (!audio.paused) { audio.pause(); pausedByHide = true; }
  } else if (pausedByHide) {
    pausedByHide = false;
    playMusic();
  }
});
function showMute() {
  muteBtn.hidden = false;
  gsap.to(muteBtn, { opacity: 1, duration: 0.8, ease: "sine.out" });
}

/* ---------- Lazy images: decode before they reach the viewport ---------- */
let storyReady = false;
let refreshTimer = 0;
function refreshSoon() {
  if (!storyReady) return;
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 350);
}
function decodeImg(img) {
  if (img.decode) return img.decode().catch(() => {});
  return new Promise((res) => {
    if (img.complete) return res();
    img.addEventListener("load", res, { once: true });
    img.addEventListener("error", res, { once: true });
  });
}
function loadLazy(img) {
  if (img._loading) return img._loading;
  const src = img.dataset.src;
  if (!src) return Promise.resolve();
  img._loading = new Promise((res) => {
    img.addEventListener("load", () => {
      decodeImg(img).then(() => { img.classList.add("ready"); res(); refreshSoon(); });
    }, { once: true });
    img.addEventListener("error", () => res(), { once: true });
  });
  img.removeAttribute("data-src");
  img.src = src;
  return img._loading;
}
const lazyImgs = $$("img.lazy");
const io = "IntersectionObserver" in window
  ? new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { loadLazy(e.target); io.unobserve(e.target); }
    }, { rootMargin: "250% 0px 250% 0px" })
  : null;
if (io) lazyImgs.forEach((img) => io.observe(img));
async function trickleLoad() {
  for (const img of lazyImgs) await loadLazy(img);
}

/* ---------- Elements ---------- */
const gate = $("#gate");
const gateZoom = $("#gateZoom");
const gateView = $("#gateView");
const doorL = $("#doorL");
const doorR = $("#doorR");
const shades = $$(".door .shade");
const patches = $$(".door .patch");
const spill = $("#spill");
const seam = $("#seam");
const sealGlow = $("#sealGlow");
const sealBtn = $("#sealBtn");
const sealHint = $("#sealHint");
const p2hole = $("#p2hole");
const p2box = $("#p2box");
const lanternLayer = $("#lanternLayer");
const lanternFly = $("#lanternFly");
const lfGlow = $(".lantern-glow", lanternFly);
const lfP2 = $(".lf-p2", lanternFly);
const lfSun = $(".lf-sun", lanternFly);
const bloom = $("#bloom");
const lanternBtn = $("#lanternBtn");
const lanternHint = $("#lanternHint");
const p3 = $("#p3");
const p3plate = $("#p3plate");
const p3kicker = $("#p3kicker");
const p3names = $("#p3names");
const p3glint = $(".glint", p3);

let gateTl = null;
let lanternTl = null;
let p6Tl = null;
const idle = [];
const killIdle = () => { idle.forEach((t) => t.kill()); idle.length = 0; };

/* ---------- Start-up ---------- */
const critical = [...$$("img", stage), p3plate, p3kicker, p3names];
const fontsReady = document.fonts
  ? Promise.all([
      document.fonts.load('italic 500 1em "Cormorant Garamond"'),
      document.fonts.load('500 1em "Cormorant Garamond"'),
    ]).catch(() => {})
  : Promise.resolve();
await Promise.race([
  Promise.all([...critical.map(decodeImg), fontsReady]),
  wait(15000),
]);

layoutStage();
window.scrollTo(0, 0);
addEventListener("resize", () => {
  if (stage.isConnected && !(gateTl && gateTl.isActive()) && !(lanternTl && lanternTl.isActive())) layoutStage();
});

// Initial states for everything that is revealed later.
gsap.set([p2box, lanternLayer], { scale: 0.94, transformOrigin: "50% 0%" });
gsap.set(sealHint, { opacity: 0 });
gsap.set([p3kicker, "#p3wm"], { opacity: 0 });
if (RM) gsap.set(p3names, { opacity: 0 });
else p3names.classList.add("writing");
gsap.set($$(".rv"), { opacity: 0 });
$$(".lw-wrap .lw.lazy").forEach((img) => { if (!RM) img.classList.add("writing"); });

const loader = $("#loader");
loader.classList.add("gone");
setTimeout(() => loader.remove(), 900);

const gateSway = RM ? [] : buildSway(gateZoom, "assets/p1-gate-frame.webp", [GATE_W, GATE_H], "--gu", SWAY.gate);
if (gateSway.length) $(".frame", gateZoom).after(...$$(".sway", gateZoom));
gateIdle();
sealBtn.disabled = false;
sealBtn.addEventListener("click", openGates);
lanternBtn.addEventListener("click", releaseLantern);

// Start loading the rest quietly, in page order.
wait(400).then(trickleLoad);

/* ==========================================================================
   1. Gates
   ========================================================================== */
function gateIdle() {
  idle.push(gsap.to(sealHint, { opacity: 1, duration: 1.2, delay: 0.5, ease: "sine.out" }));
  if (RM) { gsap.set(sealGlow, { opacity: 0.55 }); return; }
  idle.push(gsap.fromTo(sealGlow, { opacity: 0.3, scale: 0.92 }, { opacity: 0.85, scale: 1.08, duration: 1.9, ease: "sine.inOut", yoyo: true, repeat: -1 }));
  idle.push(gsap.to(sealHint.firstElementChild, { scale: 1.035, duration: 1.8, delay: 1.7, ease: "sine.inOut", yoyo: true, repeat: -1 }));
  for (const f of $$(".flicker")) {
    idle.push(gsap.to(f, { opacity: "random(0.45, 0.75)", duration: "random(0.1, 0.24)", ease: "none", repeat: -1, repeatRefresh: true }));
  }
}

function makeFlecks() {
  const box = $("#flecks");
  const gu = G.uc * (1080 / GATE_W); // px per gate unit
  const out = [];
  for (let i = 0; i < 14; i++) {
    const spark = i % 2 === 0;
    const size = spark ? rand(4, 7) : rand(5, 10);
    const el = document.createElement("i");
    el.style.width = el.style.height = `${size * gu}px`;
    el.style.marginLeft = el.style.marginTop = `${(-size / 2) * gu}px`;
    el.style.background = spark
      ? "radial-gradient(circle, #fff6d8 0%, #ffd27a 40%, rgba(217,164,65,0) 72%)"
      : "radial-gradient(circle, #f3e6cf 0%, #e6d2b0 55%, rgba(230,210,176,0) 75%)";
    box.appendChild(el);
    const a = rand(0, Math.PI * 2);
    const d = rand(50, 170) * gu;
    out.push({
      el,
      x: Math.cos(a) * d,
      y: Math.sin(a) * d + (spark ? -rand(40, 120) * gu : rand(30, 110) * gu),
      r: rand(-160, 160),
      dur: rand(1.0, 1.7),
    });
  }
  return out;
}

/* Page 2 must always cover what is visible through the opening.
   Returns the smallest page-2 scale (origin top centre) that does, for a gate zoom of g. */
function page2ScaleNeeded(g) {
  const kx = 1080 / GATE_W, ky = 1920 / GATE_H;
  const ox = ZOOM_AT[0] * kx, oy = ZOOM_AT[1] * ky;
  const left = ox + (OPENING.left * kx - ox) * g;
  const right = ox + (OPENING.right * kx - ox) * g;
  const bottom = oy + (OPENING.bottom * ky - oy) * g;
  // visible part of the cover box (box units)
  const vx0 = -G.ox / G.uc, vx1 = (G.W - G.ox) / G.uc, vy1 = (G.H - G.oy) / G.uc;
  const vl = Math.max(left, vx0), vr = Math.min(right, vx1), vb = Math.min(bottom, vy1);
  return Math.max((540 - vl) / 540, (vr - 540) / 540, vb / 1920) + 0.004;
}

function openGates() {
  if (gateTl || sealBtn.disabled) return; // ignore double taps
  sealBtn.disabled = true;
  const keyboard = document.activeElement === sealBtn;
  musicWanted = true;
  playMusic(); // inside the tap handler, so the browser allows it
  killIdle();
  layoutStage();

  gateTl = gsap.timeline({ onComplete: () => gatesDone(keyboard) });

  if (RM) {
    gsap.set([p2box, lanternLayer], { scale: 1 });
    gateTl
      .to(sealHint, { opacity: 0, duration: 0.3 }, 0)
      .to(gate, { opacity: 0, duration: 1.4, ease: "sine.inOut" }, 0.1);
    return;
  }

  const flecks = makeFlecks();
  const zoomStart = 0.5 + 1.2; // halfway through the 2.4s swing
  const zoomDur = 2.2;
  const p2 = { s: 0.94 };

  gateTl
    // 1. press, hint out, seam of light, wax flecks and sparks
    .to(sealHint, { opacity: 0, duration: 0.35, ease: "sine.out" }, 0)
    .to(patches, { opacity: 1, scale: 0.96, duration: 0.26, ease: "power2.out" }, 0)
    .to(sealGlow, { opacity: 1, scale: 1.18, duration: 0.3, ease: "sine.out" }, 0)
    .to(sealGlow, { opacity: 0, duration: 0.9, ease: "sine.in" }, 0.35)
    .to(seam, { opacity: 1, duration: 0.12, ease: "none" }, 0.12)
    .to(seam, { scaleY: 1, duration: 0.5, ease: "power1.inOut" }, 0.12)
    .to(seam, { opacity: 0, duration: 0.6, ease: "sine.in" }, 0.75);
  flecks.forEach((f, i) => {
    gateTl
      .fromTo(f.el, { x: 0, y: 0, opacity: 0, rotation: 0 }, { x: f.x, y: f.y, rotation: f.r, duration: f.dur, ease: "power2.out" }, 0.28 + i * 0.015)
      .to(f.el, { opacity: 1, duration: 0.12, ease: "none" }, 0.28 + i * 0.015)
      .to(f.el, { opacity: 0, duration: f.dur * 0.6, ease: "sine.in" }, 0.28 + i * 0.015 + f.dur * 0.4);
  });

  gateTl
    // 2. doors swing away on their outer hinges, darkening as they turn
    .to(patches, { scale: 1, opacity: 0, duration: 0.5, ease: "sine.inOut" }, 0.5)
    .to(doorL, { rotationY: 100, duration: 2.4, ease: "power2.inOut" }, 0.5)
    .to(doorR, { rotationY: -100, duration: 2.4, ease: "power2.inOut" }, 0.5)
    .to(shades, { opacity: 0.6, duration: 2.4, ease: "power1.in" }, 0.5)
    .to(spill, { opacity: 0.9, duration: 0.8, ease: "sine.out" }, 0.55)
    .to(spill, { opacity: 0, duration: 1.4, ease: "sine.inOut" }, 1.6)
    // 3. the dusk view fades during the first 40% of the swing
    .to(gateView, { opacity: 0, duration: 0.96, ease: "sine.inOut" }, 0.5)
    // 4. camera moves in; page 2 settles more slowly behind, always covering the opening
    .to(gateZoom, {
      scale: 2.4,
      duration: zoomDur,
      ease: "power2.in",
      onUpdate() {
        const g = gsap.getProperty(gateZoom, "scale");
        const slow = 0.94 + 0.06 * smooth(clamp(this.progress() * 1.25, 0, 1));
        const s = Math.min(1, Math.max(slow, page2ScaleNeeded(g)));
        if (s !== p2.s) { p2.s = s; gsap.set([p2box, lanternLayer], { scale: s }); }
      },
    }, zoomStart)
    .to(gate, { opacity: 0, duration: 0.35, ease: "none" }, zoomStart + zoomDur - 0.35);
}

function gatesDone(keyboard) {
  gateSway.forEach((t) => t.kill());
  gate.remove(); // 5. gate layers leave the page
  gsap.set([p2box, lanternLayer], { scale: 1 });
  showMute();
  lanternIdle();
  lanternBtn.disabled = false;
  lanternBtn.style.visibility = "visible";
  if (keyboard) lanternBtn.focus({ preventScroll: true });
}

/* ==========================================================================
   2 to 3. The lantern
   ========================================================================== */
function lanternIdle() {
  idle.push(gsap.to(lanternHint, { opacity: 1, duration: 1.1, ease: "sine.out" }));
  if (RM) return;
  idle.push(gsap.to(lanternHint.firstElementChild, { scale: 1.035, duration: 1.8, delay: 1.1, ease: "sine.inOut", yoyo: true, repeat: -1 }));
  idle.push(gsap.to(lanternFly, { scale: 1.03, y: -3 * G.uc, duration: 2.1, ease: "sine.inOut", yoyo: true, repeat: -1 }));
  idle.push(gsap.to(lfGlow, { opacity: 0.85, scale: 1.08, duration: 2.1, ease: "sine.inOut", yoyo: true, repeat: -1 }));
}

function holeMask(x, y, r, f) {
  // transparent (hole) inside r, opaque outside r + f, smoothstep in between
  const stops = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    stops.push(`rgba(0,0,0,${smooth(t).toFixed(3)}) ${(r + f * t).toFixed(1)}px`);
  }
  return `radial-gradient(circle at ${x}px ${y}px, ${stops.join(", ")})`;
}
function setMask(el, v) {
  el.style.webkitMaskImage = v;
  el.style.maskImage = v;
}

function releaseLantern() {
  if (lanternTl || lanternBtn.disabled) return; // ignore double taps
  lanternBtn.disabled = true;
  const keyboard = document.activeElement === lanternBtn;
  if (audio.paused) playMusic();
  killIdle();
  measure();

  const { us: s3, uc, ox, oy, W, H } = G;
  // Lantern centre in the cover box, and its targets converted from page-3 (strip) pixels.
  const held = L.page2.lanternHeld;
  const c0 = { x: (held[0] + held[2] / 2) * uc, y: (held[1] + held[3] / 2) * uc };
  const rest = L.page3.lanternRest;
  const peak = { x: 548 * s3 - ox - c0.x, y: 0.46 * H - oy - c0.y };
  const end = { x: rest.centre[0] * s3 - ox - c0.x, y: rest.centre[1] * s3 - oy - c0.y };
  const endScale = (rest.width * s3) / (held[2] * uc);

  lanternTl = gsap.timeline({ onComplete: () => lanternDone(keyboard) });

  if (RM) {
    lanternTl
      .to(lanternHint, { opacity: 0, duration: 0.3 }, 0)
      .to(lanternFly, { opacity: 0, duration: 0.5, ease: "sine.inOut" }, 0)
      .add(() => restLantern(0), 0.5)
      .to(stage, { opacity: 0, duration: 1.2, ease: "sine.inOut" }, 0.4)
      .to(lanternFly, { opacity: 1, duration: 0.8, ease: "sine.inOut" }, 1.3)
      .to(p3kicker, { opacity: 1, duration: 0.8, ease: "sine.inOut" }, 1.5)
      .to("#p3wm", { opacity: 0.85, duration: 0.8, ease: "sine.inOut" }, 1.5)
      .to(p3names, { opacity: 1, duration: 1, ease: "sine.inOut" }, 1.8);
    return;
  }

  // Bloom: warm light from the hands. Hides the moment the artwork changes.
  const bx = ox + L.page2.handsCentre[0] * uc;
  const by = oy + L.page2.handsCentre[1] * uc;
  const br = 820 * uc;
  bloom.style.background = `radial-gradient(circle ${br}px at ${bx}px ${by}px, rgba(255,215,150,1) 0%, rgba(255,215,150,0.96) 38%, rgba(255,213,148,0.84) 60%, rgba(255,210,145,0.48) 80%, rgba(255,208,140,0.14) 93%, rgba(255,208,140,0) 100%)`;

  // Page 3 revealed through a soft radial hole in page 2, centred near (535, 1400).
  const hx = 535 * s3, hy = 1400 * s3, feather = 600 * s3;
  const far = Math.max(Math.hypot(hx, hy), Math.hypot(W - hx, hy), Math.hypot(hx, H - hy), Math.hypot(W - hx, H - hy));
  const hole = { r: -feather };
  const drawHole = () => setMask(p2hole, holeMask(hx, hy, hole.r, feather));

  const p3o = L.page3.handsCentre, p2o = L.page2.handsCentre;
  gsap.set(p3plate, { scale: 1.3, transformOrigin: `${(p3o[0] / 1080) * 100}% ${(p3o[1] / 1920) * 100}%` });
  gsap.set(p2box, { transformOrigin: `${(p2o[0] / 1080) * 100}% ${(p2o[1] / 1920) * 100}%` });
  gsap.set([lanternFly, p2box, p3plate, p2hole, bloom], { willChange: "transform, opacity" });

  lanternTl
    .to(lanternHint, { opacity: 0, duration: 0.45, ease: "sine.out" }, 0)
    // 1. brighten, lift slowly out of the hands, sway, grow toward the viewer
    .to(lfGlow, { opacity: 1, scale: 1.35, duration: 0.9, ease: "sine.out" }, 0)
    .to(lanternFly, { x: peak.x, y: peak.y, scale: 1.38, duration: 2.2, ease: "sine.inOut" }, 0.1)
    .to(lanternFly, { rotation: -4, duration: 1.0, ease: "sine.inOut" }, 0.2)
    .to(lanternFly, { rotation: 3, duration: 1.1, ease: "sine.inOut" }, 1.2)
    // 2. bloom from the hands
    .to(bloom, { opacity: 0.95, duration: 1.0, ease: "sine.inOut" }, 0.5)
    // 3. page 2 pushes in, page 3 opens through the hole and settles
    .to(p2box, { scale: 1.14, duration: 2.2, ease: "power1.in" }, 0.1)
    .to(hole, { r: far, duration: 1.05, ease: "power1.inOut", onStart: drawHole, onUpdate: drawHole }, 1.05)
    .to(p3plate, { scale: 1, duration: 3.1, ease: "power2.out" }, 1.1)
    // 4. under the bloom, the held lantern becomes the sun lantern
    .to(lfP2, { opacity: 0, duration: 0.35, ease: "none" }, 1.55)
    .to(lfSun, { opacity: 1, duration: 0.35, ease: "none" }, 1.55)
    // 5. from its peak it drifts to its page-3 place and keeps hovering
    .to(lanternFly, { x: end.x, y: end.y, scale: endScale, rotation: rest.rotation, duration: 1.9, ease: "sine.inOut" }, 2.3)
    .to(lfGlow, { opacity: 0.6, scale: 1, duration: 1.9, ease: "sine.inOut" }, 2.3)
    // 6. bloom clears, then the words arrive
    .to(bloom, { opacity: 0, duration: 1.3, ease: "sine.inOut" }, 2.35)
    .fromTo(p3kicker, { opacity: 0, y: 14 * s3 }, { opacity: 1, y: 0, duration: 1.0, ease: "power2.out" }, 3.3)
    .to("#p3wm", { opacity: 0.85, duration: 1.0, ease: "sine.out" }, 3.3);
  writeWithLight(lanternTl, p3names, p3glint, 3.7);
}

/* Gold names "written by light": a soft mask sweeps left to right, then one slow glint. */
function writeWithLight(tl, img, glint, at, dur = 1.4) {
  tl.set(img, { opacity: 1, "--mp": 100 }, at)
    .to(img, { "--mp": 0, duration: dur, ease: "sine.inOut" }, at)
    .add(() => img.classList.remove("writing"), at + dur);
  if (glint) {
    const band = glint.firstElementChild;
    tl.set(glint, { visibility: "visible" }, at + dur * 0.55)
      .fromTo(band, { xPercent: -120 }, { xPercent: 400, duration: 1.2, ease: "power1.inOut" }, at + dur * 0.55)
      .set(glint, { visibility: "hidden" }, at + dur * 0.55 + 1.2);
  }
  return tl;
}

/* Move the lantern into page 3 itself, at exactly the same pixels, so there is no swap. */
function restLantern(opacity) {
  const r = L.page3.lanternRest;
  const w = r.width;
  const h = (w * L.page2.lanternHeld[3]) / L.page2.lanternHeld[2];
  lfP2.remove();
  p3.appendChild(lanternFly);
  Object.assign(lanternFly.style, {
    left: `calc(var(--u) * ${r.centre[0] - w / 2})`,
    top: `calc(var(--u) * ${r.centre[1] - h / 2})`,
    width: `calc(var(--u) * ${w})`,
    height: `calc(var(--u) * ${h})`,
    willChange: "auto",
  });
  gsap.set(lanternFly, { x: 0, y: 0, scale: 1, rotation: r.rotation, opacity });
  gsap.set(lfSun, { opacity: 1 });
}

function lanternDone(keyboard) {
  if (lanternFly.parentElement !== p3) restLantern(1);
  stage.remove();
  gsap.set(p3plate, { clearProps: "transform,willChange" });
  p3names.classList.remove("writing");
  pages.inert = false;
  unlockScroll();

  // keep hovering on page 3 while it is on screen
  if (!RM) {
    const hover = gsap.to(lanternFly, { yPercent: -7, rotation: L.page3.lanternRest.rotation - 2, duration: 2.8, ease: "sine.inOut", yoyo: true, repeat: -1 });
    const glow = gsap.to(lfGlow, { opacity: 0.85, duration: 2.8, ease: "sine.inOut", yoyo: true, repeat: -1 });
    whileVisible(p3, [hover, glow]);
  }
  if (keyboard) { p3.tabIndex = -1; p3.focus({ preventScroll: true }); }

  showScrollCue();
  setupStory();
  startSky();
}

/* ==========================================================================
   Scroll story: pages 4 to 9
   ========================================================================== */
function whileVisible(trigger, tweens) {
  ScrollTrigger.create({
    trigger, start: "top bottom", end: "bottom top",
    onToggle: (self) => tweens.forEach((t) => (self.isActive ? t.resume() : t.pause())),
  });
}

function showScrollCue() {
  const cue = $("#scrollCue");
  cue.hidden = false;
  gsap.to(cue, { opacity: 1, duration: 1, delay: 0.4, ease: "sine.out" });
  const hide = () => {
    if (window.scrollY < 2) return;
    removeEventListener("scroll", hide);
    gsap.to(cue, { opacity: 0, duration: 0.5, onComplete: () => cue.remove() });
  };
  addEventListener("scroll", hide, { passive: true });
}

function revealPage(section) {
  const els = $$(".rv", section);
  const rise = 24 * us();
  const tl = gsap.timeline();
  let at = 0;
  els.forEach((el, i) => {
    const lw = el.hasAttribute("data-lw");
    if (lw && !RM) {
      const img = $(".lw", el);
      tl.set(el, { opacity: 1 }, at);
      writeWithLight(tl, img, $(".glint", el), at, 1.5);
      at += 0.75;
    } else {
      tl.fromTo(el, { opacity: 0, y: RM ? 0 : rise }, { opacity: 1, y: 0, duration: 1.2, ease: "power2.out" }, at);
      at += 0.3;
    }
    // The bismillah appears first and alone.
    if (i === 0 && section.id === "p4") at += 0.9;
  });
  return tl;
}

function setupStory() {
  storyReady = true;
  for (const id of ["p4", "p5", "p7", "p8", "p9"]) {
    const sec = $(`#${id}`);
    const first = $(".rv", sec);
    ScrollTrigger.create({ trigger: first, start: "top 86%", once: true, onEnter: () => revealPage(sec) });
  }
  ["p6", "p7", "p8", "p9"].forEach(livingPage);
  setupDates();
  setupLocations();
  startCountdown();
  ScrollTrigger.refresh();
  if (document.readyState !== "complete") addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
}

/* ---------- 6. The dates ---------- */
function setupDates() {
  const sec = $("#p6");
  const lantern = $("#p6Lantern");
  const glow = $(".lantern-glow", lantern);
  const btn = $("#p6Btn");
  const hint = $("#p6Hint");
  const dates = $("#dates");
  const datesGlow = $("#datesGlow");
  gsap.set(lantern, { transformOrigin: "48.98% 49%" });

  const loops = [];
  if (!RM) {
    loops.push(gsap.to(lantern, { yPercent: -2.2, rotation: 1.5, duration: 2.6, ease: "sine.inOut", yoyo: true, repeat: -1 }));
    loops.push(gsap.to(glow, { opacity: 0.95, duration: 2.2, ease: "sine.inOut", yoyo: true, repeat: -1 }));
    loops.push(gsap.to(hint.firstElementChild, { scale: 1.035, duration: 1.8, ease: "sine.inOut", yoyo: true, repeat: -1 }));
    whileVisible(sec, loops);
  }

  btn.addEventListener("click", () => {
    if (p6Tl || btn.disabled) return; // ignore double taps
    btn.disabled = true;
    const keyboard = document.activeElement === btn;
    loops.forEach((t) => t.kill());
    loadLazy(dates);
    const u = us();
    const finish = () => {
      dates.classList.remove("revealing");
      dates.removeAttribute("aria-hidden");
      btn.remove();
      hint.remove();
      lantern.remove();
      datesGlow.remove();
      if (keyboard) dates.focus({ preventScroll: true });
    };
    p6Tl = gsap.timeline({ onComplete: finish });
    if (RM) {
      p6Tl.to([hint, lantern], { opacity: 0, duration: 0.8, ease: "sine.inOut" }, 0)
        .to(dates, { opacity: 1, duration: 1.2, ease: "sine.inOut" }, 0.4);
      return;
    }
    dates.classList.add("revealing");
    gsap.set(dates, { opacity: 1, "--mpy": 0 });
    p6Tl
      .to(hint, { opacity: 0, duration: 0.4, ease: "sine.out" }, 0)
      .to(glow, { opacity: 1, scale: 1.15, duration: 0.5, ease: "sine.out" }, 0)
      // dip, then float up and away past the top of the page
      .to(lantern, { yPercent: 0, y: 18 * u, rotation: 0, duration: 0.35, ease: "power1.out" }, 0)
      .to(lantern, { y: -1060 * u, duration: 3.15, ease: "power1.in" }, 0.35)
      .to(lantern, { scale: 0.3, duration: 3.15, ease: "sine.in" }, 0.35)
      .to(lantern, { x: 40 * u, duration: 3.15, ease: "sine.inOut" }, 0.35)
      .to(lantern, { rotation: -5, duration: 0.9, ease: "sine.inOut" }, 0.35)
      .to(lantern, { rotation: 4, duration: 1.1, ease: "sine.inOut" }, 1.25)
      .to(lantern, { rotation: -2, duration: 1.15, ease: "sine.inOut" }, 2.35)
      .to(lantern, { opacity: 0, duration: 1.0, ease: "sine.in" }, 2.5)
      // as its light passes, the dates appear from the bottom up with a brief warm glow
      .to(dates, { "--mpy": 100, duration: 2.0, ease: "sine.inOut" }, 0.55)
      .to(datesGlow, { opacity: 0.9, duration: 0.7, ease: "sine.out" }, 0.6)
      .to(datesGlow, { opacity: 0, duration: 1.6, ease: "sine.inOut" }, 1.4);
  });
}

/* ---------- 7 and 8. Map links ---------- */
function setupLocations() {
  $("#nikahLoc").href = CONFIG.nikahMap;
  $("#walimaLoc").href = CONFIG.walimaMap;
}

/* ---------- 9. Countdown ---------- */
let nikahTime = Date.parse(CONFIG.nikahAt);
let cdTimer = 0;
function startCountdown() {
  const cd = $("#countdown");
  const head = $("#cdHead");
  const nums = Object.fromEntries($$(".cd-num", cd).map((el) => [el.dataset.k, el]));
  const set = (k, v) => {
    const el = nums[k];
    const txt = String(v).padStart(2, "0");
    if (el.textContent === txt) return;
    el.textContent = txt;
    if (!RM) gsap.fromTo(el, { opacity: 0.2 }, { opacity: 1, duration: 0.45, ease: "sine.out", overwrite: true });
  };
  const tick = () => {
    clearTimeout(cdTimer);
    if (Number.isNaN(nikahTime)) { cd.hidden = true; return; }
    const ms = nikahTime - Date.now();
    if (ms <= 0) {
      cd.classList.add("begun");
      head.textContent = "The Nikah has begun";
      return;
    }
    cd.classList.remove("begun");
    head.textContent = "Until the Nikah";
    const s = Math.floor(ms / 1000);
    set("d", Math.floor(s / 86400));
    set("h", Math.floor((s % 86400) / 3600));
    set("m", Math.floor((s % 3600) / 60));
    set("s", s % 60);
    cdTimer = setTimeout(tick, 1000 - (Date.now() % 1000) + 15);
  };
  tick();
  startCountdown.tick = tick;
}

/* ==========================================================================
   Living details: chandeliers, hanging lanterns, vines and flowers sway gently.
   Each one is a soft-edged copy of that part of the artwork, turned a degree or so
   around the point it hangs from (or grows from). The artwork itself is untouched.
   Boxes are [x, y, w, h] in the art's own units; pivot is [x, y]; body is a lantern's box.
   ========================================================================== */
function pct(v) { return `${+v.toFixed(3)}%`; }
function swayMask(r) {
  const [x, y, w, h] = r.box;
  if (!r.body) return "radial-gradient(closest-side, #000 58%, rgba(0,0,0,0) 100%)";
  // a lantern: its body plus the chain it hangs from, both with soft edges
  const [bx, by, bw, bh] = r.body;
  const cx = ((bx + bw / 2 - x) / w) * 100, cy = ((by + bh / 2 - y) / h) * 100;
  const rx = ((bw * 0.62) / w) * 100, ry = ((bh * 0.6) / h) * 100;
  const px = ((r.pivot[0] - x) / w) * 100, half = (16 / w) * 100;
  return `radial-gradient(ellipse ${pct(rx)} ${pct(ry)} at ${pct(cx)} ${pct(cy)}, #000 72%, rgba(0,0,0,0) 100%), ` +
    `linear-gradient(to right, rgba(0,0,0,0) ${pct(px - half)}, #000 ${pct(px - half / 3)}, #000 ${pct(px + half / 3)}, rgba(0,0,0,0) ${pct(px + half)})`;
}
function buildSway(host, src, art, unit, list) {
  const tweens = [];
  const [AW, AH] = art;
  const u = (n) => `calc(var(${unit}) * ${+n.toFixed(2)})`;
  for (const r of list) {
    const [x, y, w, h] = r.box;
    const el = document.createElement("div");
    el.className = "sway";
    const mask = swayMask(r);
    const size = r.body ? `100% 100%, 100% ${pct(((r.body[1] - y) / h) * 100 + 4)}` : "100% 100%";
    Object.assign(el.style, {
      left: u(x), top: u(y), width: u(w), height: u(h),
      backgroundImage: `url(${src})`,
      backgroundSize: `${u(AW)} ${u(AH)}`,
      backgroundPosition: `${u(-x)} ${u(-y)}`,
      transformOrigin: `${pct(((r.pivot[0] - x) / w) * 100)} ${pct(((r.pivot[1] - y) / h) * 100)}`,
      webkitMaskImage: mask, maskImage: mask,
      webkitMaskSize: size, maskSize: size,
      webkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat",
    });
    if (SWAY_DEBUG) el.style.outline = "1px solid cyan";
    host.appendChild(el);
    if (r.light) tweens.push(...addFlames(el, unit, [[r.light[0] - x, r.light[1] - y, r.light[2]]]));
    const amp = r.amp * (SWAY_DEBUG ? 4 : 1);
    const t = gsap.fromTo(el, { rotation: -amp }, { rotation: amp, duration: r.dur, ease: "sine.inOut", yoyo: true, repeat: -1 });
    t.seek(Math.random() * r.dur * 2);
    tweens.push(t);
  }
  return tweens;
}
function addFlames(host, unit, list) {
  const u = (n) => `calc(var(${unit}) * ${+n.toFixed(2)})`;
  const out = [];
  for (const [x, y, size] of list) {
    const f = document.createElement("div");
    f.className = "flame";
    Object.assign(f.style, { left: u(x - size / 2), top: u(y - size / 2), width: u(size), height: u(size) });
    host.appendChild(f);
    out.push(gsap.to(f, { opacity: "random(0.25, 0.6)", duration: "random(0.12, 0.3)", ease: "sine.inOut", repeat: -1, repeatRefresh: true }));
  }
  return out;
}
function livingPage(id) {
  if (RM || !SWAY[id]) return;
  const sec = $(`#${id}`);
  const host = $(".plate", sec);
  const img = $(".plate-img", sec);
  const ready = img.classList.contains("lazy") ? loadLazy(img) : decodeImg(img);
  ready.then(() => {
    const src = img.getAttribute("src");
    const tweens = buildSway(host, src, [1080, 1920], "--u", SWAY[id]);
    if (FLAMES[id]) tweens.push(...addFlames(host, "--u", FLAMES[id]));
    tweens.forEach((t) => t.pause());
    whileVisible(sec, tweens);
  });
}

/* ==========================================================================
   One continuous sky: a few small lanterns and sparse gold dust in the margins
   ========================================================================== */
function startSky() {
  if (RM) return;
  const fx = $("#fx");
  const canvas = $("#dust");
  const ctx = canvas.getContext("2d");
  fx.classList.add("on");
  gsap.fromTo(fx, { opacity: 0 }, { opacity: 1, duration: 2, ease: "sine.inOut" });

  const lanterns = [];
  const N = 10;
  for (let i = 0; i < N; i++) {
    const img = new Image();
    img.src = i % 3 === 1 ? "assets/lantern-flower.webp" : "assets/lantern-sun.webp";
    img.alt = "";
    img.decoding = "async";
    fx.appendChild(img);
    const left = i % 2 === 0;
    const size = rand(24, 50); // strip units; smaller ones read as farther away
    const near = (size - 24) / 26;
    lanterns.push({
      img,
      xf: left ? rand(0.025, 0.16) : rand(0.84, 0.975),
      size,
      aspect: img.src.includes("flower") ? 500 / 440 : 440 / 400,
      y0: (i + rand(0, 0.8)) / N,
      speed: rand(9, 15) + near * 6, // units per second
      depth: 0.03 + near * 0.08,
      op: 0.28 + near * 0.2,
      sway: rand(2, 5),
      ph: rand(0, Math.PI * 2),
    });
  }
  const dust = Array.from({ length: 34 }, () => ({
    xf: Math.random() < 0.5 ? rand(0, 0.22) : rand(0.78, 1),
    yf: Math.random(),
    r: rand(0.5, 1.4),
    a: rand(0.25, 0.7),
    tw: rand(0.6, 1.8),
    ph: rand(0, Math.PI * 2),
    v: rand(3, 8),
    depth: rand(0.02, 0.07),
  }));

  let w = 0, h = 0, dpr = 1, u = 1;
  const size = () => {
    w = fx.clientWidth; h = fx.clientHeight; u = w / 1080;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    for (const l of lanterns) {
      l.img.style.width = `${l.size * u}px`;
      l.img.style.height = `${l.size * u * l.aspect}px`;
      l.img.style.opacity = l.op.toFixed(2);
    }
  };
  size();
  addEventListener("resize", size);

  const t0 = performance.now();
  const frame = (now) => {
    const t = (now - t0) / 1000;
    const sy = window.scrollY;
    for (const l of lanterns) {
      const lh = l.size * u * l.aspect;
      const span = h + lh * 2;
      let y = (l.y0 * span - t * l.speed * u - sy * l.depth) % span;
      if (y < 0) y += span;
      y -= lh;
      const x = l.xf * w + Math.sin(t * 0.18 + l.ph) * 10 * u - (l.size * u) / 2;
      l.img.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(Math.sin(t * 0.35 + l.ph) * l.sway).toFixed(2)}deg)`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const d of dust) {
      let y = (d.yf * h - t * d.v * u - sy * d.depth) % h;
      if (y < 0) y += h;
      const a = d.a * (0.55 + 0.45 * Math.sin(t * d.tw + d.ph));
      ctx.fillStyle = `rgba(255, 214, 140, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.xf * w, y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/* ---------- Debug hooks (only with ?debug in the URL) ---------- */
if (DEBUG) {
  window.__invite = {
    get gateTl() { return gateTl; },
    get lanternTl() { return lanternTl; },
    get p6Tl() { return p6Tl; },
    geometry: () => measure(),
    setNikah(iso) { nikahTime = Date.parse(iso); startCountdown.tick && startCountdown.tick(); },
  };
}
