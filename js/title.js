// Animated title screen: sky, sun, drifting clouds, hills, the farmhouse, a chicken coop, the player's
// rooster and a small flock of hens and sheep wandering the meadow.
// Drawn at a chunky pixel scale (120 game pixels across) behind the logo and Play button.
import { themeDef, HOUSE_BOX } from './data.js';
import { drawHouse, drawCoop, drawRooster, drawHen, drawSheep, drawEgg, shade } from './sprites.js';
import { G } from './state.js';
import { rng } from './util.js';

let SW = 120;
let canvas = null, ctx = null, SH = 260, running = false, last = 0, time = 0;
let herd = [], clouds = [], birds = [], nextBird = 3, grass = null, layoutKey = '', crowT = 0, nextCrow = 2.5;

const rect = (col, x, y, w, h) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
const horizon = () => Math.round(SH * (SH <= 210 ? 0.54 : 0.4));   // short (landscape) scenes sit lower so the sign clears the buildings
const cx = () => Math.round((SW - 120) / 2);   // the farm group stays centred when the screen is wide
const band = () => ({ x0: cx() + 40, x1: cx() + 102, y0: horizon() + 58, y1: Math.min(SH - 4, Math.max(Math.round(SH * 0.8), horizon() + 70)) });
const SPEED = { hen: 9, sheep: 5 };

function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  if (r.width < 10 || r.height < 10) return;
  const asp = r.width / r.height;
  // Portrait: 120 pixels across. Wider screens keep a 200 pixel height and gain width instead.
  const sw = asp < 0.75 ? 120 : Math.max(120, Math.round(200 * asp));
  const sh = asp < 0.75 ? Math.max(180, Math.round((120 * r.height) / r.width)) : 200;
  if (sh === SH && sw === SW && canvas.width === SW) return;
  SW = sw; SH = sh;
  canvas.width = SW; canvas.height = SH;
  ctx.imageSmoothingEnabled = false;
  grass = null;
  placeHerd();
}

function placeHerd() {
  const r = rng('egg-title-' + Date.now());
  const b = band();
  herd = [];
  const add = (kind, n) => { for (let i = 0; i < n; i++) herd.push({ kind, hen: Math.floor(r() * 4), x: b.x0 + r() * (b.x1 - b.x0), y: b.y0 + r() * (b.y1 - b.y0), tx: 0, ty: 0, mode: 'idle', t: r() * 3, face: r() < 0.5 ? 1 : -1 }); };
  add('hen', 5);
  add('sheep', 1 + Math.floor(r() * 2));
  clouds = [0, 1, 2].map((i) => ({ x: r() * SW, y: 8 + i * 14 + r() * 8, w: 16 + Math.floor(r() * 14), v: 1.5 + r() * 2 }));
}

function renderGrass(th) {
  const cv = document.createElement('canvas');
  cv.width = SW; cv.height = SH;
  const c = cv.getContext('2d');
  const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const hz = horizon(), r = rng('egg-title-grass');
  c.globalAlpha = 0.6; // far hills fade into the sky
  for (let x = 0; x < SW; x++) { const far = hz - 10 - Math.round(5 * Math.sin(x / 17 + 1) + 3 * Math.sin(x / 6.5)); R(th.tree, x, far, 1, hz - far + 1); }
  c.globalAlpha = 1;
  for (let x = 0; x < SW; x++) { const near = hz - 3 - Math.round(3 * Math.sin(x / 11 + 3)); R(th.g2, x, near, 1, hz - near + 1); }
  R(th.g1, 0, hz, SW, SH - hz);
  for (let i = 0; i < (SW * (SH - hz)) / 40; i++) R(th.g2, Math.floor(r() * SW), hz + Math.floor(r() * (SH - hz)), 2, 1);
  for (let i = 0; i < 14; i++) { const x = Math.floor(r() * SW), y = hz + 6 + Math.floor(r() * (SH - hz - 6)); R(th.flower, x, y, 2, 2); R(th.g2, x, y + 2, 1, 2); }
  const fy = hz + 18; // a fence along the back of the meadow
  for (let x = 2; x < SW; x += 8) R(th.fence, x, fy - 5, 2, 8);
  R(th.fence, 0, fy - 3, SW, 1); R(th.fence, 0, fy, SW, 1);
  // a dirt path from the farmhouse door down the meadow
  const px = cx() + 86;
  for (let y = hz + 40; y < SH; y++) R(th.path, px - Math.floor((y - hz - 40) / 14), y, 10 + Math.floor((y - hz - 40) / 7), 1);
  return cv;
}

function drawSky(th) {
  const hz = horizon();
  const bands = [th.sky[0], shade(th.sky[0], 8), shade(th.sky[0], 16), th.sky[1], shade(th.sky[1], 6)];
  for (let i = 0; i < bands.length; i++) rect(bands[i], 0, Math.floor((hz * i) / bands.length), SW, Math.ceil(hz / bands.length) + 1);
  const sx = 22, sy = 20, sr = 8;
  for (let dy = -sr; dy <= sr; dy++) { const w = Math.round(Math.sqrt(sr * sr - dy * dy)); rect(shade(th.sun, -10), sx - w, sy + dy, w * 2, 1); }
  for (let dy = -sr + 2; dy <= sr - 2; dy++) { const w = Math.round(Math.sqrt((sr - 2) ** 2 - dy * dy)); rect(th.sun, sx - w, sy + dy, w * 2, 1); }
  for (const cl of clouds) {
    const x = Math.round(cl.x), y = Math.round(cl.y), w = cl.w;
    rect('#ffffff', x, y + 3, w, 4); rect('#ffffff', x + 3, y, Math.round(w * 0.45), 4); rect('#ffffff', x + Math.round(w * 0.45), y + 1, Math.round(w * 0.35), 3);
    rect('#dfeef8', x, y + 6, w, 1);
  }
}

function update(dt) {
  time += dt;
  crowT = Math.max(0, crowT - dt);
  nextCrow -= dt;
  if (nextCrow <= 0) { crowT = 0.6; nextCrow = 5 + Math.random() * 4; }
  for (const cl of clouds) { cl.x += cl.v * dt; if (cl.x > SW + 4) cl.x = -cl.w - 4; }
  const b = band();
  for (const a of herd) {
    a.t -= dt;
    if (a.mode === 'walk') {
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), step = SPEED[a.kind] * dt;
      if (d <= step) { a.x = a.tx; a.y = a.ty; a.mode = Math.random() < 0.6 ? 'graze' : 'idle'; a.t = 2 + Math.random() * 4; }
      else { a.x += (dx / d) * step; a.y += (dy / d) * step; a.face = dx >= 0 ? 1 : -1; }
    } else if (a.t <= 0) {
      if (Math.random() < 0.55) {
        a.tx = Math.min(b.x1, Math.max(b.x0, a.x + (Math.random() - 0.5) * 50));
        a.ty = Math.min(b.y1, Math.max(b.y0, a.y + (Math.random() - 0.5) * 14));
        a.mode = 'walk';
      } else { a.mode = Math.random() < 0.5 ? 'graze' : 'idle'; a.t = 2 + Math.random() * 3; }
    }
  }
  nextBird -= dt;
  if (nextBird <= 0) {
    nextBird = 7 + Math.random() * 10;
    const ltr = Math.random() < 0.5, y = 10 + Math.random() * (horizon() * 0.5);
    birds.push({ x: ltr ? -8 : SW + 8, y, v: (ltr ? 1 : -1) * (22 + Math.random() * 6), f: Math.random() });
  }
  for (const bd of birds) bd.x += bd.v * dt;
  birds = birds.filter((bd) => bd.x > -30 && bd.x < SW + 30);
}

function draw() {
  const th = themeDef(G.s.look.theme), hz = horizon();
  if (!grass || layoutKey !== `${th.id}|${SH}`) { layoutKey = `${th.id}|${SH}`; grass = renderGrass(th); }
  drawSky(th);
  ctx.drawImage(grass, 0, 0);
  ctx.fillStyle = '#3a3e52';
  for (const bd of birds) {
    const up = Math.floor((time + bd.f) * 7) % 2 === 0, x = Math.round(bd.x), y = Math.round(bd.y);
    if (up) { ctx.fillRect(x - 3, y - 1, 1, 1); ctx.fillRect(x + 3, y - 1, 1, 1); ctx.fillRect(x - 2, y, 1, 1); ctx.fillRect(x + 2, y, 1, 1); ctx.fillRect(x - 1, y + 1, 3, 1); }
    else { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x - 2, y + 1, 1, 1); ctx.fillRect(x + 2, y + 1, 1, 1); ctx.fillRect(x - 3, y + 2, 1, 1); ctx.fillRect(x + 3, y + 2, 1, 1); }
  }
  const base = hz + 40;
  // the farmhouse on the right and the chicken coop beside it
  ctx.save();
  ctx.translate(cx() + 40 - (HOUSE_BOX.x - 8), base - 70 - (HOUSE_BOX.y - 14));
  drawHouse(ctx, th, 2 + Math.min(1, G.s.farms), time, false, 1, true);
  ctx.restore();
  drawCoop(ctx, cx() + 2, base - 42, 2, th, { eggs: 2 });
  // a few eggs in the grass
  [[60, base + 12], [66, base + 15], [44, base + 17]].map(([x, y]) => [x + cx(), y]).forEach(([x, y]) => drawEgg(ctx, x, y, false));
  // the player's rooster by the coop, with the flock sorted back to front
  const items = herd.map((a) => ({ y: a.y, a }));
  items.push({ y: base + 30, rooster: true });
  for (const it of items.sort((p, q) => p.y - q.y)) {
    if (it.rooster) {
      const bob = Math.round(Math.sin(time * 3) * 0.6);
      rect('rgba(0,0,0,.18)', cx() + 14, base + 28, 18, 2);
      drawRooster(ctx, G.s.look, cx() + 10, base + bob, { t: time, crow: crowT, facing: 1 });
      continue;
    }
    const a = it.a, x = Math.round(a.x), moving = a.mode === 'walk';
    const h = a.kind === 'sheep' ? 11 : 10, y = Math.round(a.y - h);
    rect('rgba(0,0,0,.18)', x + 2, y + h - 1, (a.kind === 'sheep' ? 12 : 6), 2);
    if (a.kind === 'sheep') drawSheep(ctx, x, y, { t: time, walk: moving, graze: a.mode === 'graze', facing: a.face });
    else drawHen(ctx, x, y, { kind: a.hen, t: time + a.hen, walk: moving, facing: a.face, peck: a.mode === 'graze' && Math.sin(time * 4 + a.hen) > 0.2 });
  }
}

function frame(ts) {
  if (!running) return;
  const dt = Math.min(0.1, (ts - last) / 1000 || 0);
  last = ts;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

export function startTitle(el) {
  canvas = el;
  ctx = canvas.getContext('2d');
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();
  if (!herd.length) placeHerd();
  running = true;
  requestAnimationFrame(frame);
}
export function stopTitle() { running = false; }
