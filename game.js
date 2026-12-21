"use strict";
/* Sky Rush 60 — a 60-second booth reflex game.
   Original game, original artwork (all drawn in code), synthesized sound.
   No third-party assets, logos, or music. */

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const $ = (id) => document.getElementById(id);
const screens = { start: $("screen-start"), count: $("screen-count"), end: $("screen-end"), pause: $("screen-pause") };
const hud = $("hud"), hudScore = $("hud-score"), hudTime = $("hud-time"), hudCombo = $("hud-combo");
const timebarWrap = $("timebar-wrap"), timebar = $("timebar");

let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener("resize", resize); resize();

/* ---------- audio (synthesized, no files) ---------- */
let audioCtx = null, muted = false;
function beep(freq, dur, type, gain) {
  if (muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.12, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch (e) { /* sound is optional */ }
}
$("mute").addEventListener("click", (e) => {
  muted = !muted;
  e.currentTarget.textContent = muted ? "SOUND OFF" : "SOUND ON";
});

/* ---------- state ---------- */
const GAME_SECONDS = 60;
let state = "start"; // start | count | play | pause | end
let orbs = [], particles = [], floaters = [], stars = [];
let score, combo, bestCombo, hits, shots, goldCaught, timeLeft, elapsed, spawnTimer, lastTs, shake;
let best = Number(localStorage.getItem("skyrush60_best") || 0);

for (let i = 0; i < 130; i++) stars.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + 0.4, tw: Math.random() * 6.28 });

function show(name) {
  for (const k in screens) screens[k].hidden = k !== name;
  const playing = name === null;
  hud.hidden = !playing; timebarWrap.hidden = !playing;
}
function bestText() { return best > 0 ? "BOOTH BEST: " + best.toLocaleString("en-US") : ""; }
$("best-start").textContent = bestText();

/* Difficulty ramps every 15 seconds: faster spawns, shorter orb life, more glitches. */
function phase() { return Math.min(3, Math.floor(elapsed / 15)); }
function spawnInterval() { return [0.62, 0.52, 0.44, 0.36][phase()]; }
function orbLife() { return [1.9, 1.6, 1.35, 1.1][phase()]; }
function glitchChance() { return [0.10, 0.15, 0.20, 0.26][phase()]; }
function maxOrbs() { return [4, 5, 6, 7][phase()]; }

function spawnOrb() {
  const roll = Math.random();
  const type = roll < 0.07 ? "gold" : roll < 0.07 + glitchChance() ? "glitch" : "sky";
  const baseR = Math.max(30, Math.min(W, H) * 0.055);
  const r = type === "gold" ? baseR * 0.72 : baseR * (0.85 + Math.random() * 0.35);
  const margin = r + 16, top = 158;
  orbs.push({
    type, r,
    x: margin + Math.random() * Math.max(1, W - margin * 2),
    y: top + Math.random() * Math.max(1, H - top - margin),
    born: elapsed, life: type === "gold" ? 0.95 : orbLife() * (0.85 + Math.random() * 0.4),
    wobble: Math.random() * 6.28
  });
}

function reset() {
  orbs = []; particles = []; floaters = [];
  score = 0; combo = 0; bestCombo = 1; hits = 0; shots = 0; goldCaught = 0;
  timeLeft = GAME_SECONDS; elapsed = 0; spawnTimer = 0; shake = 0;
  updateHud();
}
function multiplier() { return Math.min(5, 1 + Math.floor(combo / 6)); }
function updateHud() {
  hudScore.textContent = score.toLocaleString("en-US");
  hudTime.textContent = Math.max(0, timeLeft).toFixed(1);
  hudCombo.textContent = "×" + multiplier();
  hudTime.parentElement.classList.toggle("danger", timeLeft <= 10 && state === "play");
  timebar.style.width = Math.max(0, Math.min(100, timeLeft / GAME_SECONDS * 100)) + "%";
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = 60 + Math.random() * 260;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0.55, age: 0, color, r: 2 + Math.random() * 4 });
  }
}
function floater(x, y, text, color) { floaters.push({ x, y, text, color, age: 0 }); }

function tap(x, y) {
  if (state !== "play") return;
  shots++;
  // Topmost (newest) orb first.
  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i];
    if (Math.hypot(x - o.x, y - o.y) <= o.r * 1.15) {
      orbs.splice(i, 1);
      if (o.type === "glitch") {
        combo = 0; score = Math.max(0, score - 25); shake = 10;
        burst(o.x, o.y, "#ff5d6c", 22); floater(o.x, o.y, "GLITCH −25", "#ff8b96");
        beep(140, 0.22, "sawtooth", 0.14);
      } else {
        combo++; bestCombo = Math.max(bestCombo, multiplier()); hits++;
        const pts = (o.type === "gold" ? 50 : 10) * multiplier();
        score += pts;
        if (o.type === "gold") {
          goldCaught++; timeLeft = Math.min(GAME_SECONDS + 10, timeLeft + 2);
          burst(o.x, o.y, "#ffd75e", 34); floater(o.x, o.y, "+" + pts + "  +2s", "#ffd75e");
          beep(1180, 0.16, "triangle", 0.16); setTimeout(() => beep(1560, 0.2, "triangle", 0.14), 70);
        } else {
          burst(o.x, o.y, "#54c8ff", 18); floater(o.x, o.y, "+" + pts, "#bfe9ff");
          beep(520 + multiplier() * 90 + combo * 6, 0.1, "sine", 0.11);
        }
      }
      updateHud();
      return;
    }
  }
  // Missed tap: combo breaks — accuracy matters at the booth.
  if (combo >= 6) floater(x, y, "COMBO LOST", "#ffb3ba");
  combo = 0; burst(x, y, "rgba(160,200,230,0.7)", 6); beep(220, 0.08, "sine", 0.05);
  updateHud();
}
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); tap(e.clientX, e.clientY); });

/* ---------- flow ---------- */
function startCountdown() {
  reset(); state = "count"; show("count");
  let n = 3; $("count-num").textContent = n; beep(440, 0.15, "triangle", 0.12);
  const iv = setInterval(() => {
    n--;
    if (n > 0) { $("count-num").textContent = n; beep(440, 0.15, "triangle", 0.12); }
    else {
      clearInterval(iv);
      $("count-num").textContent = "GO!"; beep(880, 0.3, "triangle", 0.16);
      setTimeout(() => { state = "play"; show(null); spawnOrb(); spawnOrb(); spawnOrb(); updateHud(); }, 420);
    }
  }, 650);
}
function rankFor(s) {
  if (s >= 1400) return "SKY CHAMPION";
  if (s >= 1000) return "STORM ACE";
  if (s >= 700) return "CLOUD RACER";
  if (s >= 450) return "WIND RUNNER";
  if (s >= 250) return "BREEZE CHASER";
  return "SKY ROOKIE";
}
function endGame() {
  state = "end"; orbs = [];
  const isBest = score > best;
  if (isBest) { best = score; localStorage.setItem("skyrush60_best", String(best)); }
  $("end-rank").textContent = rankFor(score);
  $("end-score").textContent = score.toLocaleString("en-US");
  $("stat-hits").textContent = hits;
  $("stat-acc").textContent = (shots ? Math.round(hits / shots * 100) : 0) + "%";
  $("stat-combo").textContent = "×" + bestCombo;
  $("stat-gold").textContent = goldCaught;
  $("best-end").textContent = isBest ? "NEW BOOTH BEST!" : bestText();
  $("btn-share").textContent = "COPY MY SCORE";
  show("end");
  beep(660, 0.2, "triangle", 0.14);
  setTimeout(() => beep(880, 0.25, "triangle", 0.14), 160);
  setTimeout(() => beep(1320, 0.4, "triangle", 0.14), 340);
}
$("btn-start").addEventListener("click", startCountdown);
$("btn-again").addEventListener("click", startCountdown);
$("btn-resume").addEventListener("click", () => { state = "play"; show(null); });
$("btn-share").addEventListener("click", async (e) => {
  const text = "I scored " + score.toLocaleString("en-US") + " (" + rankFor(score) + ") in Sky Rush 60, the 60-second booth reflex game!";
  try { await navigator.clipboard.writeText(text); e.currentTarget.textContent = "COPIED!"; }
  catch (err) { e.currentTarget.textContent = text; }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "play") { state = "pause"; show("pause"); }
});
window.addEventListener("keydown", (e) => {
  if (e.code === "Space" || e.code === "Enter") {
    if (state === "start" || state === "end") { e.preventDefault(); startCountdown(); }
    else if (state === "pause") { state = "play"; show(null); }
  }
  if ((e.code === "KeyP" || e.code === "Escape") && state === "play") { state = "pause"; show("pause"); }
});

/* ---------- render ---------- */
function drawBackground(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0a2c4d"); g.addColorStop(0.55, "#071c33"); g.addColorStop(1, "#04101f");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const s of stars) {
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.6 + s.tw);
    ctx.fillStyle = "#cfeeff";
    ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Soft drifting cloud bands (drawn, no image assets).
  ctx.fillStyle = "rgba(90,170,230,0.07)";
  for (let i = 0; i < 4; i++) {
    const y = H * (0.18 + i * 0.22), x = ((t * (12 + i * 7) + i * 340) % (W + 520)) - 260;
    ctx.beginPath(); ctx.ellipse(x, y, 260, 34, 0, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 150, y + 14, 190, 26, 0, 0, 6.29); ctx.fill();
  }
}
function drawOrb(o, t) {
  const age = elapsed - o.born, frac = age / o.life;
  const pop = Math.min(1, age / 0.14), scale = 0.4 + 0.6 * (1 - Math.pow(1 - pop, 3));
  const fade = frac > 0.78 ? Math.max(0, 1 - (frac - 0.78) / 0.22) : 1;
  const r = o.r * scale, bob = Math.sin(t * 3 + o.wobble) * 4;
  const colors = {
    sky: ["#d8f4ff", "#1fb6ff", "rgba(31,182,255,0.55)"],
    gold: ["#fff6c8", "#ffb400", "rgba(255,180,0,0.6)"],
    glitch: ["#ffd3d9", "#ff3355", "rgba(255,51,85,0.55)"]
  }[o.type];
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(o.x, o.y + bob);
  if (o.type === "glitch") ctx.rotate(Math.sin(t * 14 + o.wobble) * 0.12);
  ctx.shadowColor = colors[2]; ctx.shadowBlur = 30;
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, colors[0]); g.addColorStop(1, colors[1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  if (o.type === "glitch") { // jagged square-ish glitch shard
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * 6.283, rr = r * (i % 2 ? 0.78 : 1.05);
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  } else ctx.arc(0, 0, r, 0, 6.29);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Inner mark: ring for sky, star for gold, X for glitch — readable at a glance.
  ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineWidth = Math.max(3, r * 0.1); ctx.lineCap = "round";
  ctx.beginPath();
  if (o.type === "sky") ctx.arc(0, 0, r * 0.42, 0, 6.29);
  else if (o.type === "glitch") {
    ctx.moveTo(-r * 0.34, -r * 0.34); ctx.lineTo(r * 0.34, r * 0.34);
    ctx.moveTo(r * 0.34, -r * 0.34); ctx.lineTo(-r * 0.34, r * 0.34);
  } else {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.22 : r * 0.48;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  ctx.stroke();
  // Shrinking life ring warns the player before the orb expires.
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, r + 7, -Math.PI / 2, -Math.PI / 2 + (1 - frac) * 6.283); ctx.stroke();
  ctx.restore();
}
function frame(ts) {
  requestAnimationFrame(frame);
  const t = ts / 1000;
  const dt = Math.min(0.05, lastTs ? t - lastTs : 0.016);
  lastTs = t;
  ctx.save();
  if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.82; if (shake < 0.4) shake = 0; }
  drawBackground(t);

  if (state === "play") {
    elapsed += dt; timeLeft -= dt;
    spawnTimer -= dt;
    if (spawnTimer <= 0 && orbs.length < maxOrbs()) { spawnOrb(); spawnTimer = spawnInterval() * (0.75 + Math.random() * 0.5); }
    orbs = orbs.filter((o) => elapsed - o.born < o.life);
    if (timeLeft <= 0) { timeLeft = 0; updateHud(); ctx.restore(); endGame(); return; }
    updateHud();
  }
  // Ambient orbs behind the start/end screens keep the booth screen alive.
  if (state === "start" || state === "end") {
    if (orbs.length < 5 && Math.random() < dt * 1.4) { elapsed += 0; spawnAmbient(); }
    orbs = orbs.filter((o) => t - o.bornAt < o.life);
    for (const o of orbs) { o.born = elapsed - (t - o.bornAt); drawOrb(o, t); }
  } else {
    for (const o of orbs) drawOrb(o, t);
  }
  particles = particles.filter((p) => (p.age += dt) < p.life);
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
    ctx.globalAlpha = 1 - p.age / p.life; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  floaters = floaters.filter((f) => (f.age += dt) < 0.9);
  ctx.textAlign = "center"; ctx.font = "900 30px 'Segoe UI', system-ui, sans-serif";
  for (const f of floaters) {
    ctx.globalAlpha = 1 - f.age / 0.9; ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - 46 - f.age * 56);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
function spawnAmbient() {
  const before = orbs.length;
  spawnOrb();
  if (orbs.length > before) { const o = orbs[orbs.length - 1]; o.bornAt = performance.now() / 1000; o.life = 2.6; if (o.type === "glitch") o.type = "sky"; }
}
reset(); state = "start"; show("start");
requestAnimationFrame(frame);

/* Demo mode (?demo=1): an auto-player taps sky/gold orbs so booth staff and
   judges can preview gameplay hands-free. Not used in normal play. */
if (new URLSearchParams(location.search).has("demo")) {
  muted = true; $("mute").textContent = "SOUND OFF";
  setTimeout(startCountdown, 600);
  setInterval(() => {
    if (state !== "play") return;
    const target = orbs.filter((o) => o.type !== "glitch")
      .sort((a, b) => (b.type === "gold") - (a.type === "gold"))[0];
    if (target && Math.random() < 0.88) tap(target.x, target.y);
  }, 360);
}
