// Pixel art drawn with rectangles: the rooster, hens, coops, farmhouse and farm backgrounds.
import { W, H, HOUSE_BOX, DOOR, LANE1, LANE2, GAPS, slot, FEATHERS, themeDef } from './data.js';
import { rng } from './util.js';

const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, v + amt));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}

// ---------- the rooster ----------
// Local box 24 wide x 30 tall, facing right. o: { t (time), walk, crow (0..1), facing (1|-1), carry }
export const ROOSTER_BOX = { w: 24, h: 30 };

export function drawRooster(c, look, px, py, o = {}) {
  const f = FEATHERS.find((x) => x.id === look.feather) || FEATHERS[0];
  const main = f.c, dark = shade(main, -38), light = shade(main, 28), tail = shade(main, -55), acc = f.acc;
  const t = o.t || 0;
  const step = o.walk ? Math.floor(t * 8) % 2 : 0;
  const bob = o.walk ? step : 0;
  const crow = o.crow > 0 ? 1 : 0;
  const hy = crow ? -1 : 0;            // head lifts when crowing
  c.save();
  c.translate(Math.round(px), Math.round(py));
  if (o.facing === -1) { c.translate(ROOSTER_BOX.w, 0); c.scale(-1, 1); }

  // legs
  const leg = '#e8a020';
  R(c, 9, 24 + bob, 1, 5 - bob, leg); R(c, 8, 28, 3, 1, leg);
  R(c, 13, 24 + (o.walk ? 1 - step : 0), 1, 5 - (o.walk ? 1 - step : 0), leg); R(c, 12, 28, 3, 1, leg);

  // cape sits behind the body
  if (look.costume === 'cape') { R(c, 2, 13 + bob, 7, 13, '#c0392b'); R(c, 1, 22 + bob, 3, 4, '#c0392b'); R(c, 3, 14 + bob, 2, 10, '#a02a20'); }

  // tail
  R(c, 3, 6 + bob, 2, 3, acc); R(c, 1, 8 + bob, 3, 3, acc); R(c, 0, 11 + bob, 3, 5, tail); R(c, 2, 15 + bob, 3, 4, tail); R(c, 4, 17 + bob, 2, 2, dark);
  R(c, 2, 9 + bob, 1, 2, tail);

  // body
  R(c, 7, 14 + bob, 8, 1, main); R(c, 5, 15 + bob, 12, 1, main); R(c, 4, 16 + bob, 14, 6, main);
  R(c, 5, 22 + bob, 12, 1, main); R(c, 7, 23 + bob, 8, 1, dark);
  R(c, 8, 20 + bob, 9, 2, light);
  // wing
  R(c, 6, 17 + bob, 7, 4, dark); R(c, 7, 17 + bob, 5, 1, main); R(c, 7, 19 + bob, 5, 1, main);

  drawCostume(c, look.costume, bob);

  // neck + head
  R(c, 13, 11 + bob + hy, 5, 5, main);
  R(c, 14, 4 + bob + hy, 7, 8, main);
  R(c, 14, 4 + bob + hy, 7, 1, light);
  // beak, wattle, eye
  const by = 7 + bob + hy;
  if (crow) { R(c, 21, by - 1, 3, 1, '#f0a020'); R(c, 21, by + 2, 3, 1, '#e08a10'); R(c, 21, by, 2, 2, '#7a1f1f'); }
  else { R(c, 21, by, 3, 2, '#f0a020'); R(c, 21, by + 2, 2, 1, '#e08a10'); }
  R(c, 19, 11 + bob + hy, 2, 3, '#d0301f');
  R(c, 17, 6 + bob + hy, 3, 3, '#ffffff'); R(c, 18, 7 + bob + hy, 2, 2, '#111');

  drawComb(c, look.comb, bob + hy);
  drawAcc(c, look.acc, bob + hy);
  drawHat(c, look.hat, bob + hy);

  c.restore();
}

function drawComb(c, kind, y) {
  const red = '#d0301f', dk = '#a02218';
  if (kind === 'rose') { R(c, 14, 2 + y, 7, 3, red); R(c, 15, 1 + y, 5, 1, red); R(c, 16, 3 + y, 1, 1, dk); R(c, 18, 2 + y, 1, 1, dk); }
  else if (kind === 'spiky') { [[14, 1], [16, 0], [18, 1], [20, 2]].forEach(([x, t]) => R(c, x, t + y, 1, 4 - t, red)); R(c, 14, 3 + y, 7, 2, red); R(c, 15, 4 + y, 5, 1, dk); }
  else { R(c, 14, 3 + y, 7, 2, red); R(c, 14, 1 + y, 2, 3, red); R(c, 16, 0 + y, 2, 4, red); R(c, 18, 1 + y, 2, 3, red); R(c, 14, 4 + y, 7, 1, dk); }
}

function drawCostume(c, kind, b) {
  switch (kind) {
    case 'overalls': R(c, 10, 17 + b, 8, 6, '#3b6fb5'); R(c, 13, 13 + b, 2, 5, '#3b6fb5'); R(c, 15, 19 + b, 1, 1, '#ffd84a'); R(c, 6, 22 + b, 11, 1, '#2a4f85'); R(c, 11, 20 + b, 3, 2, '#2a4f85'); break;
    case 'sweater': R(c, 5, 16 + b, 12, 7, '#2e8b57'); R(c, 5, 19 + b, 12, 1, '#7fd0a0'); R(c, 5, 21 + b, 12, 1, '#7fd0a0'); R(c, 13, 14 + b, 5, 3, '#2e8b57'); R(c, 14, 15 + b, 4, 1, '#7fd0a0'); break;
    case 'hoodie': R(c, 4, 15 + b, 14, 8, '#4a6fa5'); R(c, 12, 12 + b, 6, 4, '#3a5a8a'); R(c, 8, 20 + b, 7, 2, '#3a5a8a'); R(c, 15, 16 + b, 1, 3, '#fff'); break;
    case 'labcoat': R(c, 5, 15 + b, 12, 9, '#f2f2f2'); R(c, 13, 13 + b, 5, 3, '#f2f2f2'); R(c, 8, 20 + b, 3, 2, '#d8d8d8'); R(c, 9, 19 + b, 1, 1, '#3a8ad0'); R(c, 15, 16 + b, 1, 7, '#d8d8d8'); break;
    case 'tuxedo': R(c, 5, 15 + b, 12, 8, '#222'); R(c, 12, 15 + b, 5, 8, '#fff'); R(c, 11, 15 + b, 1, 8, '#111'); R(c, 13, 13 + b, 5, 2, '#222'); R(c, 14, 12 + b, 3, 2, '#d0301f'); R(c, 15, 12 + b, 1, 2, '#8a1a10'); break;
    case 'cape': R(c, 11, 13 + b, 5, 2, '#ffd84a'); break;
    case 'pirate': R(c, 5, 15 + b, 12, 8, '#7a1f1f'); R(c, 5, 21 + b, 12, 1, '#222'); R(c, 14, 16 + b, 1, 1, '#ffd84a'); R(c, 14, 18 + b, 1, 1, '#ffd84a'); R(c, 12, 15 + b, 5, 1, '#e8d8a8'); break;
    case 'armor': R(c, 5, 15 + b, 12, 8, '#9aa4b0'); R(c, 5, 18 + b, 12, 1, '#6c7480'); R(c, 5, 21 + b, 12, 1, '#6c7480'); R(c, 13, 13 + b, 5, 3, '#9aa4b0'); R(c, 7, 16 + b, 3, 1, '#d8e0e8'); R(c, 12, 15 + b, 1, 8, '#6c7480'); break;
    default: break;
  }
}

function drawAcc(c, kind, y) {
  switch (kind) {
    case 'glasses': R(c, 16, 5 + y, 5, 1, '#222'); R(c, 16, 9 + y, 5, 1, '#222'); R(c, 16, 5 + y, 1, 5, '#222'); R(c, 20, 5 + y, 1, 5, '#222'); R(c, 14, 6 + y, 2, 1, '#222'); break;
    case 'shades': R(c, 16, 6 + y, 5, 3, '#111'); R(c, 14, 6 + y, 2, 1, '#111'); R(c, 17, 6 + y, 1, 1, '#556'); break;
    case 'monocle': R(c, 16, 5 + y, 5, 1, '#e0b030'); R(c, 16, 9 + y, 5, 1, '#e0b030'); R(c, 16, 5 + y, 1, 5, '#e0b030'); R(c, 20, 5 + y, 1, 5, '#e0b030'); R(c, 20, 10 + y, 1, 5, '#e0b030'); break;
    case 'scarf': R(c, 12, 12 + y, 7, 2, '#c0392b'); R(c, 12, 13 + y, 7, 1, '#fff'); R(c, 11, 14 + y, 3, 6, '#c0392b'); R(c, 11, 16 + y, 3, 1, '#fff'); R(c, 11, 18 + y, 3, 1, '#fff'); break;
    case 'bandana': R(c, 12, 12 + y, 7, 2, '#d0301f'); R(c, 13, 14 + y, 5, 1, '#d0301f'); R(c, 14, 15 + y, 3, 1, '#d0301f'); R(c, 14, 12 + y, 1, 1, '#fff'); R(c, 17, 13 + y, 1, 1, '#fff'); break;
    case 'phones': R(c, 14, 3 + y, 7, 1, '#333'); R(c, 13, 5 + y, 2, 5, '#333'); R(c, 13, 6 + y, 1, 3, '#d0301f'); R(c, 20, 3 + y, 1, 2, '#333'); break;
    case 'medal': R(c, 14, 14 + y, 2, 3, '#3a6ea5'); R(c, 13, 17 + y, 4, 4, '#ffd84a'); R(c, 14, 18 + y, 2, 2, '#e8a020'); break;
    default: break;
  }
}

function drawHat(c, kind, y) {
  switch (kind) {
    case 'straw': R(c, 11, 3 + y, 13, 2, '#e0c070'); R(c, 14, 0 + y, 7, 3, '#e0c070'); R(c, 14, 2 + y, 7, 1, '#c0392b'); R(c, 12, 4 + y, 11, 1, '#b8984a'); break;
    case 'cap': R(c, 14, 1 + y, 7, 4, '#3b6fb5'); R(c, 20, 4 + y, 5, 1, '#2a4f85'); R(c, 17, 0 + y, 3, 1, '#3b6fb5'); R(c, 17, 2 + y, 1, 1, '#ffd84a'); break;
    case 'beanie': R(c, 14, 1 + y, 7, 4, '#c0392b'); R(c, 14, 4 + y, 7, 1, '#fff'); R(c, 16, 0 + y, 3, 1, '#ffd84a'); R(c, 15, 2 + y, 5, 1, '#e8604a'); break;
    case 'cowboy': R(c, 10, 3 + y, 15, 2, '#8a5a34'); R(c, 10, 2 + y, 2, 1, '#8a5a34'); R(c, 23, 2 + y, 2, 1, '#8a5a34'); R(c, 14, 0 + y, 7, 3, '#8a5a34'); R(c, 14, 2 + y, 7, 1, '#222'); R(c, 17, 0 + y, 1, 1, '#6a4020'); break;
    case 'chef': R(c, 14, 3 + y, 7, 2, '#fff'); R(c, 13, 0 + y, 9, 3, '#fff'); R(c, 15, 0 + y, 1, 1, '#e0e0e0'); R(c, 19, 0 + y, 1, 1, '#e0e0e0'); R(c, 14, 4 + y, 7, 1, '#d8d8d8'); break;
    case 'pirate': R(c, 11, 2 + y, 13, 3, '#222'); R(c, 14, 0 + y, 7, 2, '#222'); R(c, 16, 2 + y, 3, 1, '#fff'); R(c, 17, 3 + y, 1, 1, '#fff'); R(c, 11, 4 + y, 2, 1, '#444'); break;
    case 'party': R(c, 17, 0 + y, 2, 1, '#ffd84a'); R(c, 16, 1 + y, 4, 1, '#ff6aa8'); R(c, 15, 2 + y, 6, 1, '#3aa0e0'); R(c, 14, 3 + y, 8, 2, '#ff6aa8'); R(c, 16, 3 + y, 1, 1, '#ffd84a'); R(c, 19, 3 + y, 1, 1, '#ffd84a'); break;
    case 'tophat': R(c, 14, 0 + y, 7, 4, '#222'); R(c, 12, 4 + y, 11, 1, '#222'); R(c, 14, 3 + y, 7, 1, '#c0392b'); R(c, 15, 1 + y, 1, 2, '#444'); break;
    case 'wizard': R(c, 17, 0 + y, 2, 1, '#7b4fb0'); R(c, 16, 1 + y, 4, 1, '#7b4fb0'); R(c, 15, 2 + y, 6, 1, '#7b4fb0'); R(c, 12, 3 + y, 11, 2, '#5a3a90'); R(c, 17, 1 + y, 1, 1, '#ffd84a'); R(c, 15, 3 + y, 1, 1, '#ffd84a'); R(c, 20, 3 + y, 1, 1, '#ffd84a'); break;
    case 'viking': R(c, 14, 1 + y, 7, 4, '#9aa4b0'); R(c, 14, 3 + y, 7, 1, '#6c7480'); R(c, 12, 1 + y, 2, 2, '#f2e8c8'); R(c, 11, 0 + y, 1, 2, '#f2e8c8'); R(c, 21, 1 + y, 2, 2, '#f2e8c8'); R(c, 23, 0 + y, 1, 2, '#f2e8c8'); break;
    case 'crown': R(c, 14, 2 + y, 7, 3, '#ffd84a'); R(c, 14, 0 + y, 1, 2, '#ffd84a'); R(c, 17, 0 + y, 1, 2, '#ffd84a'); R(c, 20, 0 + y, 1, 2, '#ffd84a'); R(c, 16, 3 + y, 1, 1, '#d0301f'); R(c, 18, 3 + y, 1, 1, '#3aa0e0'); R(c, 14, 4 + y, 7, 1, '#e0a010'); break;
    default: break;
  }
}

// ---------- hens, eggs, coins ----------
export const HEN_COLORS = [
  { b: '#f4f0e6', w: '#d8d0c0' }, { b: '#b0703a', w: '#8a5228' }, { b: '#f0c850', w: '#d0a030' }, { b: '#6a6a74', w: '#4a4a54' },
];
export function drawHen(c, x, y, o = {}) {
  const col = HEN_COLORS[(o.kind || 0) % HEN_COLORS.length];
  const step = o.walk ? Math.floor((o.t || 0) * 10) % 2 : 0;
  const peck = o.peck ? 1 : 0;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (o.facing === -1) { c.translate(10, 0); c.scale(-1, 1); }
  R(c, 3, 8 + (step ? 0 : 0), 1, 2 - step, '#e8a020'); R(c, 6, 8, 1, 1 + step, '#e8a020');
  R(c, 0, 3, 2, 3, col.w);
  R(c, 1, 3, 7, 5, col.b); R(c, 2, 4, 4, 3, col.w); R(c, 3, 4, 2, 1, col.b);
  R(c, 6, 1 + peck * 2, 3, 4, col.b);
  R(c, 9, 3 + peck * 2, 1, 1, '#f0a020');
  R(c, 7, 0 + peck * 2, 2, 1, '#d0301f'); R(c, 7, 5 + peck * 2, 1, 1, '#d0301f');
  R(c, 8, 2 + peck * 2, 1, 1, '#111');
  c.restore();
}
export function drawEgg(c, x, y, gold) {
  R(c, x + 1, y, 2, 1, gold ? '#ffe070' : '#fff8ec');
  R(c, x, y + 1, 4, 2, gold ? '#ffd030' : '#fff3dc');
  R(c, x + 1, y + 3, 2, 1, gold ? '#e8a810' : '#e8dcc0');
}
export function drawCoin(c, x, y) {
  R(c, x - 3, y - 2, 6, 5, '#b8860b'); R(c, x - 2, y - 3, 4, 7, '#b8860b');
  R(c, x - 2, y - 2, 4, 5, '#ffd84a'); R(c, x - 1, y - 1, 1, 3, '#fff3a0');
}

// ---------- coop ----------
// 48 x 40 box. tier 0..3 changes the look: plain wood, painted, lamp, gold roof.
export function drawCoop(c, x, y, tier, theme, o = {}) {
  const wall = theme.cwall;
  let roof = theme.croof;
  if (tier >= 3) roof = '#d8a820';
  const wd = shade(wall, -30), rd = shade(roof, -30), rl = shade(roof, 20);
  // roof (stepped trapezoid)
  for (let i = 0; i < 9; i++) R(c, x + 4 + i * 2 - 0, y + 3 + i, 40 - i * 4 + 0, 1, i % 2 ? rd : roof);
  for (let i = 0; i < 9; i++) { R(c, x + 4 + i * 2, y + 3 + i, 2, 1, rl); }
  R(c, x + 2, y + 12, 44, 2, rd);
  // walls
  R(c, x + 5, y + 14, 38, 22, wall);
  for (let k = 0; k < 6; k++) R(c, x + 5 + k * 7, y + 14, 1, 22, wd);
  R(c, x + 5, y + 36, 38, 2, wd);
  // door hole + ramp
  R(c, x + 19, y + 22, 10, 14, '#3a2418'); R(c, x + 20, y + 23, 8, 13, '#5a3a24');
  R(c, x + 17, y + 36, 14, 3, shade(wall, -45));
  for (let k = 0; k < 3; k++) R(c, x + 18 + k * 5, y + 37, 1, 2, shade(wall, -70));
  // nest window with eggs
  R(c, x + 8, y + 22, 8, 8, '#3a2418'); R(c, x + 9, y + 23, 6, 6, '#7a5a38');
  const n = Math.min(3, o.eggs || 0);
  for (let k = 0; k < n; k++) drawEgg(c, x + 9 + k * 2, y + 25 + (k % 2), false);
  // window / lamp
  R(c, x + 32, y + 22, 8, 7, '#3a2418'); R(c, x + 33, y + 23, 6, 5, tier >= 2 ? '#ffe9a0' : '#9ac8e8');
  R(c, x + 35, y + 23, 1, 5, '#3a2418');
  if (tier >= 2) { R(c, x + 23, y + 14, 2, 3, '#555'); R(c, x + 22, y + 17, 4, 2, '#ffe070'); }
  if (tier >= 1) { R(c, x + 5, y + 14, 38, 1, shade(wall, 40)); R(c, x + 5, y + 35, 38, 1, shade(wall, 40)); }
  // chimney on high tiers
  if (tier >= 3) { R(c, x + 34, y + 2, 5, 6, '#8a4a3a'); R(c, x + 33, y + 1, 7, 2, '#6a3a2a'); }
}

// ---------- farmhouse ----------
export function drawHouse(c, theme, tier, t, ready, prog) {
  const { x, y, w } = HOUSE_BOX;
  const wall = theme.wall, roof = tier >= 3 ? '#d8a820' : theme.roof, rd = shade(roof, -28), wd = shade(wall, -28);
  // roof
  for (let i = 0; i < 12; i++) R(c, x + 6 + i * 2, y + 4 + i, w - 12 - i * 4 + 4, 1, i % 2 ? rd : roof);
  R(c, x + 2, y + 16, w - 4, 2, rd);
  // chimney with smoke
  R(c, x + 50, y + 2, 6, 10, '#8a5a4a'); R(c, x + 49, y + 1, 8, 2, '#6a4034');
  for (let k = 0; k < 3; k++) { const a = ((t * 0.5 + k / 3) % 1); R(c, x + 52 + Math.sin(a * 6 + k) * 3, y - a * 14, 3, 3, `rgba(240,240,240,${0.7 - a * 0.7})`); }
  // walls
  R(c, x + 4, y + 18, w - 8, 36, wall);
  for (let k = 0; k < 8; k++) R(c, x + 4 + k * 8, y + 18, 1, 36, wd);
  R(c, x + 4, y + 52, w - 8, 3, wd);
  // door
  R(c, x + 26, y + 32, 14, 22, '#4a2a18'); R(c, x + 27, y + 33, 12, 21, '#7a4a2a'); R(c, x + 38, y + 44, 1, 2, '#ffd84a');
  R(c, x + 25, y + 29, 16, 3, wd);
  // windows
  const win = (wx) => { R(c, wx, y + 26, 12, 11, '#4a2a18'); R(c, wx + 1, y + 27, 10, 9, '#a8d8f0'); R(c, wx + 5, y + 27, 1, 9, '#4a2a18'); R(c, wx + 1, y + 31, 10, 1, '#4a2a18'); };
  win(x + 9); if (tier >= 1) win(x + 47);
  if (tier >= 2) { R(c, x + 8, y + 37, 14, 2, '#6a3a22'); [0, 3, 6, 9].forEach((k, j) => R(c, x + 9 + k, y + 36, 2, 1, j % 2 ? theme.flower : '#ff7a9a')); }
  // hatch sign above the door with an egg
  R(c, x + 24, y + 19, 18, 8, '#e8d8a8'); R(c, x + 24, y + 19, 18, 1, '#8a6a30'); R(c, x + 24, y + 26, 18, 1, '#8a6a30');
  drawEgg(c, x + 31, y + 20, ready);
  // incubator glow lamp
  R(c, x + 44, y + 28, 2, 2, ready ? '#7fe070' : '#c0a050');
  // hatch progress bar under the house
  R(c, x + 4, y + 57, w - 8, 4, 'rgba(0,0,0,.45)');
  R(c, x + 5, y + 58, Math.round((w - 10) * prog), 2, ready ? '#7fe070' : '#ffd84a');
  // ready bounce arrow
  if (ready) { const b = Math.round(Math.sin(t * 6) * 2); R(c, x + 31, y + 8 + b - 8, 4, 2, '#fff'); R(c, x + 32, y + 10 + b - 8, 2, 2, '#fff'); }
  void DOOR;
}

// ---------- background ----------
export function renderBg(themeId) {
  const th = themeDef(themeId);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  const r = rng('egg-bg-' + th.id);
  // sky
  R(c, 0, 0, W, 10, th.sky[0]); R(c, 0, 10, W, 8, th.sky[1]);
  if (th.fx === 'stars') for (let i = 0; i < 24; i++) R(c, Math.floor(r() * W), Math.floor(r() * 16), 1, 1, '#fff');
  else for (let i = 0; i < 3; i++) { const cx = 20 + i * 70 + Math.floor(r() * 20), cy = 2 + Math.floor(r() * 6); R(c, cx, cy + 2, 18, 4, 'rgba(255,255,255,.8)'); R(c, cx + 4, cy, 10, 3, 'rgba(255,255,255,.8)'); }
  R(c, 160, 3, 8, 8, th.sun); R(c, 159, 4, 10, 6, th.sun); R(c, 161, 2, 6, 10, th.sun);
  // grass
  R(c, 0, 18, W, H - 18, th.g1);
  for (let i = 0; i < 520; i++) { const x = Math.floor(r() * W), y = 18 + Math.floor(r() * (H - 18)); R(c, x, y, 2, 1, th.g2); }
  // paths
  const P = (x, y, w, h) => { R(c, x, y, w, h, th.path); for (let i = 0; i < w * h / 10; i++) R(c, x + Math.floor(r() * w), y + Math.floor(r() * h), 1, 1, th.path2); };
  P(DOOR.x - 5, DOOR.y, 10, LANE1 - DOOR.y + 5);
  P(DOOR.x - 5, LANE1 - 5, GAPS[1] - DOOR.x + 10, 10);
  GAPS.forEach((g) => P(g - 4, LANE1 - 5, 8, LANE2 - LANE1 + 100));
  P(GAPS[0] - 4, LANE2 - 4, GAPS[1] - GAPS[0] + 80, 8);
  // fence along the bottom and sides
  for (let x = 4; x < W - 4; x += 8) { R(c, x, 282, 2, 10, th.fence); }
  R(c, 2, 285, W - 4, 2, th.fence); R(c, 2, 289, W - 4, 2, shade(th.fence, -20));
  // flowers and tufts
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(r() * (W - 6)) + 2, y = 20 + Math.floor(r() * 258);
    if (inPath(x, y)) continue;
    R(c, x, y + 1, 1, 2, th.g2); R(c, x - 1, y, 3, 1, i % 3 ? th.flower : '#ffffff'); R(c, x, y - 1, 1, 3, i % 3 ? th.flower : '#ffffff');
  }
  return cv;
}
function inPath(x, y) {
  if (x > DOOR.x - 8 && x < DOOR.x + 8 && y < LANE1 + 6) return true;
  if (y > LANE1 - 8 && y < LANE1 + 8) return true;
  if (y > LANE2 - 8 && y < LANE2 + 8) return true;
  return GAPS.some((g) => Math.abs(x - g) < 7);
}
export const slotInfo = slot;
