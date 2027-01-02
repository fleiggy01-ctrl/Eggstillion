// Pixel art drawn with rectangles: the rooster, hens, coops, farmhouse and farm backgrounds.
import { W, H, HOUSE_BOX, DOOR, LANE1, LANE2, GAPS, FEATHERS, themeDef, itemOf, breedInfo } from './data.js';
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
  const f = FEATHERS.find((x) => x.id === look.feather) || itemOf('feather', look.feather) || FEATHERS[0];   // (County Show feathers are not in FEATHERS)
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
  const cos = itemOf('costume', look.costume), cosKind = (cos && cos.kind) || look.costume;
  if (cosKind === 'robe') { R(c, 2, 13 + bob, 7, 13, '#5a2a8a'); R(c, 1, 22 + bob, 3, 4, '#5a2a8a'); R(c, 1, 25 + bob, 3, 1, '#f4f0e6'); R(c, 3, 14 + bob, 2, 10, '#3e1a62'); }
  if (cosKind === 'herosuit') { R(c, 2, 13 + bob, 7, 13, '#d02828'); R(c, 1, 22 + bob, 3, 4, '#d02828'); R(c, 3, 14 + bob, 2, 10, '#a01818'); }   // superhero cape
  if (cosKind === 'cape') { const m = (cos && cos.tint && cos.tint.a) || '#c0392b'; R(c, 2, 13 + bob, 7, 13, m); R(c, 1, 22 + bob, 3, 4, m); R(c, 3, 14 + bob, 2, 10, shade(m, -28)); }

  // tail
  R(c, 3, 6 + bob, 2, 3, acc); R(c, 1, 8 + bob, 3, 3, acc); R(c, 0, 11 + bob, 3, 5, tail); R(c, 2, 15 + bob, 3, 4, tail); R(c, 4, 17 + bob, 2, 2, dark);
  R(c, 2, 9 + bob, 1, 2, tail);

  // body
  R(c, 7, 14 + bob, 8, 1, main); R(c, 5, 15 + bob, 12, 1, main); R(c, 4, 16 + bob, 14, 6, main);
  R(c, 5, 22 + bob, 12, 1, main); R(c, 7, 23 + bob, 8, 1, dark);
  R(c, 8, 20 + bob, 9, 2, light);
  // wing
  R(c, 6, 17 + bob, 7, 4, dark); R(c, 7, 17 + bob, 5, 1, main); R(c, 7, 19 + bob, 5, 1, main);

  drawCostume(c, cosKind, bob, cos && cos.tint);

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

  const comb = itemOf('comb', look.comb), acc2 = itemOf('acc', look.acc), hat = itemOf('hat', look.hat);
  drawComb(c, (comb && comb.kind) || look.comb, bob + hy, comb && comb.tint);
  drawAcc(c, (acc2 && acc2.kind) || look.acc, bob + hy, acc2 && acc2.tint);
  drawHat(c, (hat && hat.kind) || look.hat, bob + hy, hat && hat.tint);

  c.restore();
}

// Every cosmetic can carry a tint { a, b }: the main and the trim colour. Without one the original colours are used.
const T = (v, k, d) => (v && v[k]) || d;

function drawComb(c, kind, y, v) {
  const red = T(v, 'a', '#d0301f'), dk = shade(red, -35);
  if (kind === 'rose') { R(c, 14, 2 + y, 7, 3, red); R(c, 15, 1 + y, 5, 1, red); R(c, 16, 3 + y, 1, 1, dk); R(c, 18, 2 + y, 1, 1, dk); }
  else if (kind === 'spiky') { [[14, 1], [16, 0], [18, 1], [20, 2]].forEach(([x, t]) => R(c, x, t + y, 1, 4 - t, red)); R(c, 14, 3 + y, 7, 2, red); R(c, 15, 4 + y, 5, 1, dk); }
  else { R(c, 14, 3 + y, 7, 2, red); R(c, 14, 1 + y, 2, 3, red); R(c, 16, 0 + y, 2, 4, red); R(c, 18, 1 + y, 2, 3, red); R(c, 14, 4 + y, 7, 1, dk); }
}

function drawCostume(c, kind, b, v) {
  switch (kind) {
    case 'overalls': { const m = T(v, 'a', '#3b6fb5'), d = shade(m, -30); R(c, 10, 17 + b, 8, 6, m); R(c, 13, 13 + b, 2, 5, m); R(c, 15, 19 + b, 1, 1, '#ffd84a'); R(c, 6, 22 + b, 11, 1, d); R(c, 11, 20 + b, 3, 2, d); break; }
    case 'sweater': { const m = T(v, 'a', '#2e8b57'), l = shade(m, 60); R(c, 5, 16 + b, 12, 7, m); R(c, 5, 19 + b, 12, 1, l); R(c, 5, 21 + b, 12, 1, l); R(c, 13, 14 + b, 5, 3, m); R(c, 14, 15 + b, 4, 1, l); break; }
    case 'hoodie': { const m = T(v, 'a', '#4a6fa5'), d = shade(m, -25); R(c, 4, 15 + b, 14, 8, m); R(c, 12, 12 + b, 6, 4, d); R(c, 8, 20 + b, 7, 2, d); R(c, 15, 16 + b, 1, 3, '#fff'); break; }
    case 'labcoat': { const m = T(v, 'a', '#f2f2f2'), d = shade(m, -26); R(c, 5, 15 + b, 12, 9, m); R(c, 13, 13 + b, 5, 3, m); R(c, 8, 20 + b, 3, 2, d); R(c, 9, 19 + b, 1, 1, '#3a8ad0'); R(c, 15, 16 + b, 1, 7, d); break; }
    case 'tuxedo': { const m = T(v, 'a', '#222'); R(c, 5, 15 + b, 12, 8, m); R(c, 12, 15 + b, 5, 8, '#fff'); R(c, 11, 15 + b, 1, 8, shade(m, -20)); R(c, 13, 13 + b, 5, 2, m); R(c, 14, 12 + b, 3, 2, '#d0301f'); R(c, 15, 12 + b, 1, 2, '#8a1a10'); break; }
    case 'cape': R(c, 11, 13 + b, 5, 2, '#ffd84a'); break;
    case 'pirate': R(c, 5, 15 + b, 12, 8, '#7a1f1f'); R(c, 5, 21 + b, 12, 1, '#222'); R(c, 14, 16 + b, 1, 1, '#ffd84a'); R(c, 14, 18 + b, 1, 1, '#ffd84a'); R(c, 12, 15 + b, 5, 1, '#e8d8a8'); break;
    case 'armor': R(c, 5, 15 + b, 12, 8, '#9aa4b0'); R(c, 5, 18 + b, 12, 1, '#6c7480'); R(c, 5, 21 + b, 12, 1, '#6c7480'); R(c, 13, 13 + b, 5, 3, '#9aa4b0'); R(c, 7, 16 + b, 3, 1, '#d8e0e8'); R(c, 12, 15 + b, 1, 8, '#6c7480'); break;
    case 'sash': { R(c, 5, 15 + b, 12, 8, '#2a4a8a'); R(c, 5, 22 + b, 12, 1, '#1a2a5a'); for (let i = 0; i < 8; i++) R(c, 6 + i, 15 + b + i, 2, 1, '#ffd84a'); R(c, 13, 13 + b, 5, 2, '#2a4a8a'); R(c, 14, 13 + b, 2, 1, '#ffd84a'); break; }
    // full costumes (Store)
    case 'spacesuit': R(c, 3, 15 + b, 2, 6, '#b8c4d0'); R(c, 5, 15 + b, 12, 8, '#eef2f6'); R(c, 5, 21 + b, 12, 1, '#b8c4d0'); R(c, 11, 17 + b, 4, 3, '#3a70b0'); R(c, 11, 17 + b, 1, 1, '#e04a3a'); R(c, 14, 17 + b, 1, 1, '#ffd84a'); R(c, 13, 13 + b, 5, 3, '#dfe6ee'); break;
    case 'herosuit': R(c, 5, 15 + b, 12, 8, '#2a5ad0'); R(c, 5, 21 + b, 12, 1, '#ffd84a'); R(c, 12, 16 + b, 3, 3, '#ffd84a'); R(c, 13, 17 + b, 1, 1, '#d02828'); R(c, 13, 13 + b, 5, 2, '#2a5ad0'); R(c, 6, 17 + b, 5, 3, '#1a3a9a'); break;
    case 'firecoat': R(c, 5, 15 + b, 12, 8, '#d8a020'); R(c, 5, 18 + b, 12, 1, '#e8e8e8'); R(c, 5, 21 + b, 12, 1, '#e8e8e8'); R(c, 11, 15 + b, 1, 8, '#2a2a2a'); R(c, 13, 13 + b, 5, 2, '#a87818'); break;
    case 'burlap':
      R(c, 5, 15 + b, 12, 8, '#c8a050'); R(c, 7, 16 + b, 3, 2, '#c83a3a'); R(c, 13, 19 + b, 2, 2, '#5a8a3a'); R(c, 5, 20 + b, 12, 1, '#8a6a3a');
      R(c, 8, 16 + b, 1, 1, '#6a4a2a'); R(c, 4, 22 + b, 1, 2, '#f0d070'); R(c, 16, 22 + b, 1, 2, '#f0d070'); R(c, 13, 13 + b, 5, 2, '#c8a050'); break;
    case 'robe': { R(c, 5, 14 + b, 12, 9, '#5a2a8a'); R(c, 5, 14 + b, 12, 2, '#f4f0e6'); R(c, 5, 22 + b, 12, 1, '#f4f0e6'); [[7, 14], [11, 15], [15, 14], [9, 22], [14, 22]].forEach(([x, yy]) => R(c, x, yy + b, 1, 1, '#222')); R(c, 13, 12 + b, 5, 2, '#f4f0e6'); R(c, 10, 17 + b, 1, 5, '#ffd84a'); break; }
    default: break;
  }
}

function drawAcc(c, kind, y, v) {
  switch (kind) {
    case 'glasses': { const k = T(v, 'a', '#222'); R(c, 16, 5 + y, 5, 1, k); R(c, 16, 9 + y, 5, 1, k); R(c, 16, 5 + y, 1, 5, k); R(c, 20, 5 + y, 1, 5, k); R(c, 14, 6 + y, 2, 1, k); break; }
    case 'shades': R(c, 16, 6 + y, 5, 3, '#111'); R(c, 14, 6 + y, 2, 1, '#111'); R(c, 17, 6 + y, 1, 1, '#556'); break;
    case 'monocle': R(c, 16, 5 + y, 5, 1, '#e0b030'); R(c, 16, 9 + y, 5, 1, '#e0b030'); R(c, 16, 5 + y, 1, 5, '#e0b030'); R(c, 20, 5 + y, 1, 5, '#e0b030'); R(c, 20, 10 + y, 1, 5, '#e0b030'); break;
    case 'scarf': { const m = T(v, 'a', '#c0392b'), st = T(v, 'b', '#fff'); R(c, 12, 12 + y, 7, 2, m); R(c, 12, 13 + y, 7, 1, st); R(c, 11, 14 + y, 3, 6, m); R(c, 11, 16 + y, 3, 1, st); R(c, 11, 18 + y, 3, 1, st); break; }
    case 'bandana': { const m = T(v, 'a', '#d0301f'); R(c, 12, 12 + y, 7, 2, m); R(c, 13, 14 + y, 5, 1, m); R(c, 14, 15 + y, 3, 1, m); R(c, 14, 12 + y, 1, 1, '#fff'); R(c, 17, 13 + y, 1, 1, '#fff'); break; }
    case 'phones': R(c, 14, 3 + y, 7, 1, '#333'); R(c, 13, 5 + y, 2, 5, '#333'); R(c, 13, 6 + y, 1, 3, '#d0301f'); R(c, 20, 3 + y, 1, 2, '#333'); break;
    case 'medal': R(c, 14, 14 + y, 2, 3, '#3a6ea5'); R(c, 13, 17 + y, 4, 4, '#ffd84a'); R(c, 14, 18 + y, 2, 2, '#e8a020'); break;
    case 'bowtie': { const m = T(v, 'a', '#d0301f'); R(c, 13, 14 + y, 3, 3, m); R(c, 17, 14 + y, 3, 3, m); R(c, 16, 15 + y, 1, 1, T(v, 'b', '#8a1a10')); break; }
    case 'eyepatch': R(c, 16, 5 + y, 5, 4, '#222'); R(c, 14, 4 + y, 3, 1, '#222'); R(c, 20, 4 + y, 1, 1, '#222'); R(c, 14, 3 + y, 7, 1, '#222'); break;
    case 'daisy': R(c, 14, 6 + y, 3, 3, '#fff'); R(c, 15, 5 + y, 1, 5, '#fff'); R(c, 13, 7 + y, 5, 1, '#fff'); R(c, 15, 7 + y, 1, 1, '#ffd84a'); break;
    case 'bell': R(c, 13, 12 + y, 6, 1, T(v, 'a', '#d0301f')); R(c, 15, 13 + y, 3, 3, '#ffd84a'); R(c, 16, 15 + y, 1, 1, '#a8841a'); break;
    case 'pearls': [[13, 13], [14, 14], [15, 15], [17, 15], [18, 14], [19, 13]].forEach(([x, yy]) => R(c, x, yy + y, 1, 1, '#fff8f0')); break;
    case 'goggles': R(c, 14, 4 + y, 8, 1, '#555'); R(c, 16, 5 + y, 5, 1, '#555'); R(c, 16, 9 + y, 5, 1, '#555'); R(c, 16, 5 + y, 1, 5, '#555'); R(c, 20, 5 + y, 1, 5, '#555'); R(c, 17, 6 + y, 3, 3, '#9ae0f8'); break;
    case 'rosette': R(c, 13, 15 + y, 4, 4, '#3a6ea5'); R(c, 14, 16 + y, 2, 2, '#ffd84a'); R(c, 13, 19 + y, 1, 3, '#3a6ea5'); R(c, 16, 19 + y, 1, 3, '#3a6ea5'); R(c, 12, 16 + y, 1, 2, '#2a4a8a'); R(c, 17, 16 + y, 1, 2, '#2a4a8a'); break;
    case 'heromask': R(c, 15, 5 + y, 7, 4, '#1a3a9a'); R(c, 13, 6 + y, 2, 1, '#1a3a9a'); R(c, 17, 6 + y, 3, 3, '#ffffff'); R(c, 18, 7 + y, 2, 2, '#111'); break;
    case 'strawtuft': R(c, 12, 12 + y, 2, 3, '#f0d070'); R(c, 19, 12 + y, 2, 2, '#f0d070'); R(c, 14, 13 + y, 1, 2, '#e0c050'); R(c, 11, 14 + y, 1, 2, '#e0c050'); break;
    case 'chain': R(c, 12, 13 + y, 8, 1, '#ffd84a'); R(c, 13, 14 + y, 1, 1, '#ffd84a'); R(c, 18, 14 + y, 1, 1, '#ffd84a'); R(c, 14, 15 + y, 1, 1, '#ffd84a'); R(c, 17, 15 + y, 1, 1, '#ffd84a'); R(c, 15, 16 + y, 2, 2, '#ffd84a'); R(c, 15, 16 + y, 1, 1, '#fff6c0'); R(c, 16, 17 + y, 1, 1, '#c08a10'); break;
    default: break;
  }
}

function drawHat(c, kind, y, v) {
  switch (kind) {
    case 'straw': { const m = T(v, 'a', '#e0c070'); R(c, 11, 3 + y, 13, 2, m); R(c, 14, 0 + y, 7, 3, m); R(c, 14, 2 + y, 7, 1, T(v, 'b', '#c0392b')); R(c, 12, 4 + y, 11, 1, shade(m, -40)); break; }
    case 'cap': { const m = T(v, 'a', '#3b6fb5'); R(c, 14, 1 + y, 7, 4, m); R(c, 20, 4 + y, 5, 1, shade(m, -30)); R(c, 17, 0 + y, 3, 1, m); R(c, 17, 2 + y, 1, 1, T(v, 'b', '#ffd84a')); break; }
    case 'beanie': { const m = T(v, 'a', '#c0392b'); R(c, 14, 1 + y, 7, 4, m); R(c, 14, 4 + y, 7, 1, T(v, 'b', '#fff')); R(c, 16, 0 + y, 3, 1, '#ffd84a'); R(c, 15, 2 + y, 5, 1, shade(m, 30)); break; }
    case 'cowboy': { const m = T(v, 'a', '#8a5a34'); R(c, 10, 3 + y, 15, 2, m); R(c, 10, 2 + y, 2, 1, m); R(c, 23, 2 + y, 2, 1, m); R(c, 14, 0 + y, 7, 3, m); R(c, 14, 2 + y, 7, 1, T(v, 'b', '#222')); R(c, 17, 0 + y, 1, 1, shade(m, -20)); break; }
    case 'chef': R(c, 14, 3 + y, 7, 2, '#fff'); R(c, 13, 0 + y, 9, 3, '#fff'); R(c, 15, 0 + y, 1, 1, '#e0e0e0'); R(c, 19, 0 + y, 1, 1, '#e0e0e0'); R(c, 14, 4 + y, 7, 1, '#d8d8d8'); break;
    case 'pirate': R(c, 11, 2 + y, 13, 3, '#222'); R(c, 14, 0 + y, 7, 2, '#222'); R(c, 16, 2 + y, 3, 1, '#fff'); R(c, 17, 3 + y, 1, 1, '#fff'); R(c, 11, 4 + y, 2, 1, '#444'); break;
    case 'party': { const m = T(v, 'a', '#ff6aa8'), n = T(v, 'b', '#3aa0e0'); R(c, 17, 0 + y, 2, 1, '#ffd84a'); R(c, 16, 1 + y, 4, 1, m); R(c, 15, 2 + y, 6, 1, n); R(c, 14, 3 + y, 8, 2, m); R(c, 16, 3 + y, 1, 1, '#ffd84a'); R(c, 19, 3 + y, 1, 1, '#ffd84a'); break; }
    case 'tophat': { const m = T(v, 'a', '#222'); R(c, 14, 0 + y, 7, 4, m); R(c, 12, 4 + y, 11, 1, m); R(c, 14, 3 + y, 7, 1, T(v, 'b', '#c0392b')); R(c, 15, 1 + y, 1, 2, shade(m, 30)); break; }
    case 'wizard': { const m = T(v, 'a', '#7b4fb0'); R(c, 17, 0 + y, 2, 1, m); R(c, 16, 1 + y, 4, 1, m); R(c, 15, 2 + y, 6, 1, m); R(c, 12, 3 + y, 11, 2, shade(m, -26)); R(c, 17, 1 + y, 1, 1, '#ffd84a'); R(c, 15, 3 + y, 1, 1, '#ffd84a'); R(c, 20, 3 + y, 1, 1, '#ffd84a'); break; }
    case 'viking': R(c, 14, 1 + y, 7, 4, '#9aa4b0'); R(c, 14, 3 + y, 7, 1, '#6c7480'); R(c, 12, 1 + y, 2, 2, '#f2e8c8'); R(c, 11, 0 + y, 1, 2, '#f2e8c8'); R(c, 21, 1 + y, 2, 2, '#f2e8c8'); R(c, 23, 0 + y, 1, 2, '#f2e8c8'); break;
    case 'crown': R(c, 14, 2 + y, 7, 3, '#ffd84a'); R(c, 14, 0 + y, 1, 2, '#ffd84a'); R(c, 17, 0 + y, 1, 2, '#ffd84a'); R(c, 20, 0 + y, 1, 2, '#ffd84a'); R(c, 16, 3 + y, 1, 1, '#d0301f'); R(c, 18, 3 + y, 1, 1, '#3aa0e0'); R(c, 14, 4 + y, 7, 1, '#e0a010'); break;
    case 'flowers': R(c, 14, 3 + y, 7, 2, '#4a9a38'); [[14, 1, '#ff8ab0'], [17, 0, '#fff'], [20, 1, '#ffd84a']].forEach(([x, yy, col]) => { R(c, x, yy + y, 2, 3, col); R(c, x, yy + 1 + y, 2, 1, shade(col, -30)); }); break;
    case 'headband': { const m = T(v, 'a', '#d0301f'); R(c, 14, 3 + y, 7, 2, m); R(c, 13, 4 + y, 1, 3, m); R(c, 12, 6 + y, 1, 2, m); break; }
    case 'bucket': { const m = T(v, 'a', '#6a9a5a'); R(c, 12, 3 + y, 11, 2, m); R(c, 14, 0 + y, 7, 3, m); R(c, 14, 2 + y, 7, 1, T(v, 'b', '#3a5a2a')); break; }
    case 'sailor': R(c, 14, 1 + y, 7, 3, '#fff'); R(c, 13, 3 + y, 9, 2, '#fff'); R(c, 13, 4 + y, 9, 1, '#3b6fb5'); R(c, 17, 0 + y, 2, 1, '#d0301f'); break;
    case 'santa': R(c, 14, 1 + y, 7, 3, '#d0301f'); R(c, 13, 3 + y, 9, 2, '#fff'); R(c, 20, 0 + y, 2, 2, '#fff'); R(c, 21, 1 + y, 2, 3, '#d0301f'); R(c, 22, 3 + y, 2, 2, '#fff'); break;
    case 'bunny': { const m = T(v, 'a', '#f4f0e6'); R(c, 15, 0 + y, 2, 4, m); R(c, 18, 0 + y, 2, 4, m); R(c, 16, 1 + y, 1, 2, '#f8b0c0'); R(c, 19, 1 + y, 1, 2, '#f8b0c0'); R(c, 14, 4 + y, 7, 1, shade(m, -20)); break; }
    // full costumes (Store)
    case 'spacehelm':
      R(c, 12, 1 + y, 11, 12, 'rgba(150,205,255,0.30)'); R(c, 13, 0 + y, 9, 1, '#dfe6ee'); R(c, 12, 1 + y, 1, 11, '#dfe6ee'); R(c, 22, 1 + y, 1, 11, '#dfe6ee');
      R(c, 13, 12 + y, 9, 1, '#8a96a4'); R(c, 14, 2 + y, 2, 1, '#fff'); R(c, 13, 3 + y, 1, 2, '#fff'); break;
    case 'firehelm': R(c, 14, 1 + y, 7, 4, '#d02828'); R(c, 13, 4 + y, 10, 1, '#a01818'); R(c, 11, 4 + y, 3, 2, '#a01818'); R(c, 17, 1 + y, 2, 2, '#ffd84a'); R(c, 15, 1 + y, 1, 1, '#ff6a6a'); break;
    case 'strawfloppy':
      R(c, 14, 0 + y, 7, 3, '#d8b060'); R(c, 10, 3 + y, 15, 2, '#d8b060'); R(c, 10, 5 + y, 2, 1, '#d8b060'); R(c, 23, 5 + y, 2, 1, '#d8b060');
      R(c, 14, 2 + y, 7, 1, '#8a6a3a'); R(c, 12, 5 + y, 1, 2, '#f0d070'); R(c, 21, 5 + y, 1, 2, '#f0d070'); R(c, 15, 0 + y, 2, 1, '#e8c878'); break;
    // Collective outfits
    case 'laurel': { const g = '#3a8a2a', l = '#6ac04a'; R(c, 13, 4 + y, 2, 2, g); R(c, 12, 2 + y, 2, 2, l); R(c, 14, 1 + y, 2, 1, g); R(c, 16, 0 + y, 3, 1, l); R(c, 19, 1 + y, 2, 1, g); R(c, 21, 2 + y, 2, 2, l); R(c, 21, 4 + y, 2, 2, g); R(c, 17, 1 + y, 1, 1, '#ffd84a'); R(c, 13, 3 + y, 1, 1, '#ffd84a'); R(c, 22, 3 + y, 1, 1, '#ffd84a'); break; }
    case 'starcrown': { const s = '#d8e0e8'; R(c, 14, 2 + y, 7, 3, s); R(c, 14, 0 + y, 1, 2, s); R(c, 20, 0 + y, 1, 2, s); R(c, 14, 4 + y, 7, 1, '#9aa4b0'); R(c, 17, -1 + y, 1, 3, '#ffd84a'); R(c, 16, 0 + y, 3, 1, '#ffd84a'); R(c, 15, 3 + y, 1, 1, '#3a6ea5'); R(c, 19, 3 + y, 1, 1, '#d0301f'); R(c, 17, 3 + y, 1, 1, '#6ac04a'); break; }
    default: break;
  }
}

// ---------- pets (16x14, facing right; 2 Jan: twice the pixels of the first 8x7 pets) ----------
// They wander the farm on their own (main.js); the same art as Spudillion's pets.
const PET_ART = {
  kitten: { g: ['................', '..........E...E.', '..........EE.EE.', '..........HHHHH.', '.........HHHHHHH', '.T.......HKGHKGH', 'TT.......HHHNHHH', 'T........HHMMHH.', 'T..BBBBBBBBBHH..', 'T.BBBBBBBBBBB...', '.TBBBBBBBBBBB...', '..BBWWWWBBBBB...', '..LL.LL...LL.LL.', '..PP.PP...PP.PP.'], pal: {E: '#9a9aa8', H: '#aaaab8', B: '#9a9aa8', W: '#e8e8f0', T: '#9a9aa8', K: '#2a7a3a', G: '#ffffff', N: '#ff9ab0', M: '#e8e8f0', L: '#9a9aa8', P: '#f0f0f0'} },
  puppy: { g: ['................', '................', '..........HHHH..', '.........HHHHHH.', '.........EEHKGHH', '.T......EEEHHHHN', 'TT......EEHHHHNN', 'T.......E.HHHMN.', 'T...BBBBBBBHH...', '.TBBBBBBBBBBB...', '..BBWWWBBBBBB...', '..BBBBBBBBBBB...', '..LL.LL...LL.LL.', '..PP.PP...PP.PP.'], pal: {E: '#6a4424', H: '#c08a50', B: '#b07a44', W: '#e8c890', T: '#b07a44', K: '#1a1a1a', G: '#ffffff', N: '#2a1a10', M: '#e87090', L: '#b07a44', P: '#6a4424'} },
  parrot: { g: ['................', '........YY......', '.......HHHH.....', '......HHHHHH....', '......HHGKHHNN..', '......HHKKHHNNN.', '......HHHHHHNN..', '.....BBBBBBH....', '....BBWWWBBB....', '...BBWWUUWBB....', '..TTBWWUUWB.....', '.TTT.BBBBB......', 'TTT....L.L......', 'TT.....LL.LL....'], pal: {Y: '#ffd84a', H: '#e83a3a', B: '#d82a2a', W: '#3a8ae0', U: '#2a6ac0', T: '#ffd84a', N: '#f0e0c0', K: '#1a1a1a', G: '#ffffff', L: '#6a6a6a'} },
  bunny: { g: ['................', '..........EE.EE.', '..........EI.EI.', '..........EI.EI.', '..........EE.EE.', '.........HHHHHH.', '.........HHHKGHH', '.........HHHHHHN', '...BBBBBBBHHHHH.', '.TTBBBBBBBBBHH..', 'TTTBBBBBBBBBB...', '.TTBBBBBBBBBB...', '...LL.....LLL...', '..LLL.....LL....'], pal: {E: '#f4f0f2', I: '#ffc0d0', H: '#ffffff', B: '#f4f0f2', T: '#ffffff', K: '#1a1a1a', G: '#8a6a7a', N: '#ff8aa8', L: '#e8e0e4'} },
  hedgehog: { g: ['................', '................', '................', '................', '....PQPQPQP.....', '...PQPQPQPQP....', '..PQPQPQPQPQFF..', '.PQPQPQPQPQFFFF.', '.QPQPQPQPQFFKGF.', '.PQPQPQPQPFFFFFN', '..PQPQPQPQFFFF..', '...PPPPPPPPFF...', '....LL....LL....', '....LL....LL....'], pal: {P: '#6a4a2a', Q: '#a8805a', F: '#f0d0a0', K: '#1a1a1a', G: '#ffffff', N: '#2a1a10', L: '#a8805a'} },
  tortoise: { g: ['................', '................', '................', '................', '................', '.....SSSSSS.....', '...SSPSSSSPSS...', '..SPPPSPPSPPPS..', '.SSPSSSPPSSSPSHH', '.SSSSPSSSSPSSHKH', '..SSSSSSSSSSSHHH', '..DDDDDDDDDDD...', '..LLL.....LLL...', '..LL.......LL...'], pal: {S: '#5a8a3a', P: '#8ab05a', D: '#3a6a2a', H: '#a8b870', K: '#1a1a1a', L: '#8a9a60'} },
  dragon: { g: ['..........E..E..', '..........EE.EE.', '.W.......HHHHHH.', 'WWW......HKGHHHH', 'WWWW.....HHHHHNN', 'WWWWW....HHHHHHH', '.WWWWW..HHHHHFF.', 'T.WWWBBBBBHHH...', 'TT.BBBBBBBBBB...', 'TTBBVVVVVVBBB...', '.TBBVVVVVVBBB...', '..BBBBBBBBBBB...', '..LL.LL...LL.LL.', '..CC.CC...CC.CC.'], pal: {E: '#ffd84a', H: '#e85a3a', B: '#d8402a', V: '#ffb040', W: '#ffb040', T: '#a82a1a', K: '#1a1a1a', G: '#ffffff', N: '#ffd84a', F: '#ff9a2a', L: '#a82a1a', C: '#ffffff'}, legend: true },
  phoenix: { g: ['.......Y..Y.....', '........YYY.....', '.......HHHH.....', '......HHHHHH....', '......HHGKHHNN..', '......HHKKHHNNN.', '.R....HHHHHH....', 'RRR..BBBBBBB....', 'RYRRBBWWWWBBB...', '.RYRRBWWWWWBB...', '.RRYRRWWWWWB....', 'RYYRRRRBBBB.....', 'RRY.RR..L.L.....', '.R.....LL.LL....'], pal: {Y: '#ffe060', H: '#ff7a1a', B: '#e84a1a', W: '#ffb020', R: '#ff5a1a', N: '#ffe080', K: '#1a1a1a', G: '#ffffff', L: '#a83a10'}, legend: true },
  pegasus: { g: ['...........E....', '..........MEE...', '.WW......MHHHH..', 'WWWW.....MHKGHH.', 'WWWWW...MMHHHHHN', '.WWWWW..MHHH.HH.', '..WWWW.MHHH.....', '.T.WWWMBBBB.....', 'TT.BBBBBBBB.....', 'T.BBBBBBBBB.....', 'T.BBBBBBBBB.....', '..BBBBBBBBB.....', '..L.L....L.L....', '..F.F....F.F....'], pal: {E: '#d0d8f0', M: '#a8c8ff', H: '#ffffff', B: '#f4f4ff', W: '#c8e4ff', T: '#a8c8ff', K: '#2a2a4a', G: '#ffffff', N: '#e0c0d0', L: '#e8e8f8', F: '#a8b0c8'}, legend: true },
  unicorn: { g: ['.............Y..', '...........EY...', '..........MEE...', '.........RHHHH..', '.........MHKGHH.', '........RMHHHHHN', '........MHHH.HH.', '.T.....RHHH.....', 'TR....MBBBB.....', 'R..BBBBBBBB.....', 'T.BBBBBBBBB.....', '..BBBBBBBBB.....', '..L.L....L.L....', '..Y.Y....Y.Y....'], pal: {Y: '#ffd84a', E: '#ffe0f0', M: '#ff8ad0', R: '#b08aff', H: '#ffffff', B: '#fff4fa', T: '#ff8ad0', K: '#2a1a3a', G: '#ffffff', N: '#ffc0d8', L: '#f8e8f4'}, legend: true },
};
// x, y: top-left of the 16x14 pet; it hops a little unless still.
function drawPet(c, id, x, y, t, still = false, myth) {
  const art = PET_ART[id];
  if (!art) return;
  if (myth === undefined) myth = !!art.legend;   // the four pets that start mythical
  const hop = still ? 0 : Math.round(Math.max(0, Math.sin(t * 5)) * 2), on = (xx, yy) => yy >= 0 && yy < 14 && xx >= 0 && xx < 16 && art.g[yy][xx] !== '.';
  R(c, x + 2, y + 14, 12, 1, 'rgba(0,0,0,.22)');
  for (let yy = -1; yy <= 14; yy++) for (let xx = -1; xx <= 16; xx++) if (!on(xx, yy) && (on(xx - 1, yy) || on(xx + 1, yy) || on(xx, yy - 1) || on(xx, yy + 1))) R(c, x + xx, y + yy - hop, 1, 1, myth ? (((xx + yy) & 1) ? '#7a3ab8' : '#e8b830') : '#2a1a10');   // a mythical pet has a purple and gold outline
  art.g.forEach((row, yy) => [...row].forEach((ch, xx) => { if (ch !== '.') R(c, x + xx, y + yy - hop, 1, 1, art.pal[ch] || '#000'); }));
  if (myth) {
    const k = Math.floor(t * 3) % 4, sx = x + [1, 14, 5, 16][k], sy = y - 2 - hop + [0, 3, -1, 7][k];
    R(c, sx, sy, 1, 1, '#fff6b0');
    if (Math.floor(t * 6) % 2) { R(c, sx - 1, sy, 1, 1, 'rgba(255,246,176,.6)'); R(c, sx + 1, sy, 1, 1, 'rgba(255,246,176,.6)'); R(c, sx, sy - 1, 1, 1, 'rgba(255,246,176,.6)'); R(c, sx, sy + 1, 1, 1, 'rgba(255,246,176,.6)'); }
  }
}
// A pet on its own (the farm, the Pets menu, Fox Watch). x, y: the middle of its feet; facing 1 right, -1 left.
// myth: draw the purple and gold mythical look (an upgraded pet); left out, only the pets that start mythical have it
export function drawPetAt(c, id, x, y, t = 0, facing = 1, still = false, myth) {
  if (!PET_ART[id]) return;
  c.save();
  c.translate(Math.round(x) - 8, Math.round(y) - 14);
  if (facing < 0) { c.translate(16, 0); c.scale(-1, 1); }
  drawPet(c, id, 0, 0, t, still, myth);
  c.restore();
}
// ---------- Fox Watch: a fox running along the paths (14x9, facing right) ----------
const FOX = ['..E.E.........', '.EEOEO......TT', 'OOOKOOO...TTTW', 'NOOOOOOOOOTTW.', '..WWOOOOOOOT..', '...OOOOOOO....', '...L.L..L.L...'];
const FOX_PAL = { O: '#e8782a', E: '#2a1a10', K: '#1a1a1a', N: '#1a1a1a', W: '#fff4e8', T: '#e8782a', L: '#2a1a10' };
const FOX_FAST = { O: '#e8eef4', E: '#8a9aaa', K: '#1a1a1a', N: '#1a1a1a', W: '#ffffff', T: '#e8eef4', L: '#6a7a8a' };   // a quick arctic fox
// x, y: the fox's feet; face 1 right, -1 left; dazed: just shooed (eyes closed, running off)
export function drawFox(c, x, y, { face = 1, t = 0, gold = false, dazed = false } = {}) {
  const pal = gold ? FOX_FAST : FOX_PAL, step = Math.floor(t * 12) % 2;
  c.save();
  c.translate(Math.round(x) - 7, Math.round(y) - 8);
  if (face > 0) { c.translate(14, 0); c.scale(-1, 1); }   // drawn facing left
  const on = (xx, yy) => yy >= 0 && yy < 7 && xx >= 0 && xx < 14 && FOX[yy][xx] !== '.';
  R(c, 2, 7, 10, 1, 'rgba(0,0,0,.22)');
  for (let yy = -1; yy <= 7; yy++) for (let xx = -1; xx <= 14; xx++) if (!on(xx, yy) && (on(xx - 1, yy) || on(xx + 1, yy) || on(xx, yy - 1) || on(xx, yy + 1))) R(c, xx, yy, 1, 1, '#2a1a10');
  FOX.forEach((row, yy) => [...row].forEach((ch, xx) => {
    if (ch === '.') return;
    if (ch === 'L' && (xx % 2) === step) return;   // legs take turns: running
    R(c, xx, yy, 1, 1, dazed && ch === 'K' ? '#fff4e8' : pal[ch]);
  }));
  if (dazed) for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; R(c, 7 + Math.cos(a) * 6, -3 + Math.sin(a) * 1.5, 1, 1, '#ffe07a'); }
  c.restore();
}

// ---------- hens, eggs, coins ----------
export const HEN_COLORS = [
  { b: '#f4f0e6', w: '#d8d0c0' }, { b: '#b0703a', w: '#8a5228' }, { b: '#f0c850', w: '#d0a030' }, { b: '#6a6a74', w: '#4a4a54' },
];
// o.kind: 0..3 (the four plain colours), or a Heritage Breed id (a string, see BREED_TABLE in data.js)
export function drawHen(c, x, y, o = {}) {
  if (typeof o.kind === 'string') { const br = breedInfo(o.kind); if (br) { drawBreed(c, x, y, br.look, o); return; } }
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
// A Heritage Breed: the same hen, recoloured and patterned, some with a crest, a beard, feathered feet or a fluffy coat (look: data.js BREED_LIST)
function drawBreed(c, x, y, L, o = {}) {
  const has = (f) => L.shape.includes(f), step = o.walk ? Math.floor((o.t || 0) * 10) % 2 : 0, pk = o.peck ? 2 : 0;
  const b = L.b, w = L.w, comb = L.k || '#d0301f', leg = L.leg || '#e8a020', pc = L.pc, cc = L.cc || b;
  const round = has('round'), tall = has('tall') ? 1 : 0, by = 3, bh = round ? 6 : 5;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (o.facing === -1) { c.translate(10, 0); c.scale(-1, 1); }
  // legs (feathered feet are drawn over them)
  const ly = round ? 9 : 8;
  R(c, 3, ly, 1, 2 - step - (round ? 1 : 0) + tall, leg); R(c, 6, ly, 1, 1 + step - (round ? 1 : 0) + tall, leg);
  // tail
  if (has('tailup')) { R(c, 0, 1, 2, 5, w); R(c, 1, 0, 1, 1, w); if (pc) R(c, 0, 3, 1, 1, pc); }
  else if (!has('rumpless')) { R(c, 0, 3, 2, 3, w); if (pc && (L.pat === 'collar' || L.pat === 'sheen')) R(c, 0, 3, 2, 3, pc); }
  // body and wing
  R(c, 1, by, 7, bh, b);
  if (has('fluff')) { R(c, 1, 2, 7, 1, b); R(c, 0, 4, 1, 3, b); R(c, 2, 2, 1, 1, shade(b, 22)); R(c, 5, 2, 1, 1, shade(b, 22)); R(c, 1, by + bh, 7, 1, b); R(c, 3, by + bh, 2, 1, shade(b, -14)); }
  if (round) { R(c, 0, 4, 1, 4, b); }
  R(c, 2, 4, 4, round ? 4 : 3, w); R(c, 3, 4, 2, 1, b);
  // patterns on the body
  if (L.pat === 'bar') { for (const px of [2, 4, 6]) R(c, px, by, 1, bh, pc); }
  else if (L.pat === 'spot') { for (const [px, py] of [[2, 3], [5, 3], [3, 5], [6, 5], [4, 7], [1, 6]]) R(c, px, py, 1, 1, pc); }
  else if (L.pat === 'lace') { R(c, 1, by, 7, 1, pc); R(c, 1, by + bh - 1, 7, 1, pc); R(c, 1, by, 1, bh, pc); R(c, 5, 5, 1, 1, pc); R(c, 3, 6, 1, 1, pc); }
  else if (L.pat === 'mille') { for (const [px, py] of [[2, 4], [4, 3], [6, 5], [3, 6], [5, 7], [7, 4], [1, 5]]) R(c, px, py, 1, 1, pc); }
  else if (L.pat === 'sheen') { R(c, 2, by, 5, 1, pc); R(c, 1, 5, 1, 1, pc); }
  // head, neck hackle, crest, comb, beard, beak, eye
  const head = L.pat === 'collar' ? pc : b;
  R(c, 6, 1 + pk, 3, 4, head);
  if (L.pat === 'collar') R(c, 5, 3, 2, 2, pc);
  if (has('crest')) { R(c, 6, -1 + pk, 4, 2, cc); R(c, 7, -2 + pk, 2, 1, cc); R(c, 6, 0 + pk, 1, 2, cc); }
  else if (has('bigcomb')) { R(c, 6, -1 + pk, 4, 2, comb); R(c, 7, -2 + pk, 2, 1, comb); }
  else R(c, 7, 0 + pk, 2, 1, comb);
  if (has('beard')) R(c, 6, 4 + pk, 3, 3, shade(L.b, L.b < '#888888' ? 34 : -20)); else R(c, 7, 5 + pk, 1, 1, comb);
  R(c, 9, 3 + pk, 1, 1, '#f0a020');
  R(c, 8, 2 + pk, 1, 1, '#111');
  if (has('feet')) { R(c, 2, 9, 3, 1, w); R(c, 5, 9, 3, 1, w); }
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

// ---------- pet games: Egg Drop and Rooster Chorus ----------
// A falling egg, 10 wide x 12 tall (bigger than the egg in the nest, so it reads on a phone). x, y: the middle of the egg.
// kind: 'egg' (cream), 'gold' (golden, twinkles) or 'rotten' (grey-green, spotted, with stink lines).
const EGG_ROWS = ['...oooo...', '..oBBBBo..', '.oBHHBBBo.', '.oBHBBBBo.', 'oBBBBBBBBo', 'oBBBBBBBSo', 'oBBBBBBSSo', 'oBBBBBBSSo', '.oBBBBSSo.', '.oBBBSSSo.', '..oBSSSo..', '...oooo...'];
const EGG_PAL = {
  egg: { o: '#5a3e22', B: '#fff3dc', H: '#ffffff', S: '#dcc89c' },
  gold: { o: '#6a4008', B: '#ffd030', H: '#fff6a8', S: '#d08a10' },
  rotten: { o: '#1e2a1a', B: '#8a9a7a', H: '#a8b898', S: '#5e6f52' },
};
export function drawFallEgg(c, x, y, kind = 'egg', t = 0) {
  const pal = EGG_PAL[kind] || EGG_PAL.egg, ox = Math.round(x) - 5, oy = Math.round(y) - 6;
  R(c, ox + 1, oy + 1, 8, 11, kind === 'gold' ? 'rgba(255,230,120,.35)' : 'rgba(255,255,255,.18)');   // a faint halo so it stands out on the farm
  EGG_ROWS.forEach((row, yy) => [...row].forEach((ch, xx) => { if (ch !== '.') R(c, ox + xx, oy + yy, 1, 1, pal[ch]); }));
  if (kind === 'rotten') {
    R(c, ox + 2, oy + 5, 2, 2, '#34402c'); R(c, ox + 6, oy + 7, 2, 1, '#34402c'); R(c, ox + 4, oy + 9, 1, 1, '#34402c'); R(c, ox + 6, oy + 3, 1, 1, '#4d5c44');
    const w = Math.floor(t * 6) % 2;   // wavy stink lines above it
    R(c, ox + 1 + w, oy - 3, 1, 2, '#b4d070'); R(c, ox + 4 - w, oy - 4, 1, 2, '#b4d070'); R(c, ox + 7 + w, oy - 3, 1, 2, '#b4d070');
  }
  if (kind === 'gold' && Math.floor(t * 6) % 2) { R(c, ox - 2, oy + 2, 1, 1, '#fff6a8'); R(c, ox + 11, oy + 7, 1, 1, '#fff6a8'); R(c, ox + 5, oy - 2, 1, 1, '#fff6a8'); R(c, ox - 1, oy + 1, 3, 1, 'rgba(255,246,168,.0)'); }
}
// A splat on the ground after a missed egg (age in seconds; fades out)
export function drawSplat(c, x, y, kind, age) {
  const a = Math.max(0, 1 - age / 0.7), col = kind === 'rotten' ? '#8a9a7a' : kind === 'gold' ? '#ffd030' : '#fff3dc', yolk = kind === 'rotten' ? '#66775a' : '#f0a020';
  c.save(); c.globalAlpha = a;
  R(c, x - 5, y, 10, 2, col); R(c, x - 3, y - 1, 6, 1, col); R(c, x - 1, y - 1, 3, 1, yolk);
  if (age < 0.25) { R(c, x - 7, y - 3, 1, 1, col); R(c, x + 6, y - 2, 1, 1, col); R(c, x - 4, y - 5, 1, 1, col); R(c, x + 3, y - 5, 1, 1, col); }
  c.restore();
}
// The basket: w wide, its rim at y. squash 0..1: a little dip when it catches an egg. bad: flash red after a rotten egg.
export function drawBasket(c, x, y, w = 32, squash = 0, bad = false) {
  const x0 = Math.round(x - w / 2), yy = Math.round(y) + Math.round(squash * 2);
  const rim = bad ? '#e05a4a' : '#d9a050', body = bad ? '#a8483a' : '#b07a34', dark = bad ? '#7a2e24' : '#7e5222', hi = bad ? '#ff9a8a' : '#f0c878';
  R(c, x0 - 1, yy - 1, w + 2, 1, dark);                                   // outline of the rim
  R(c, x0, yy, w, 3, rim); R(c, x0, yy, w, 1, hi);                       // rim
  R(c, x0 + 1, yy + 3, w - 2, 9, body);                                    // body narrows towards the bottom
  R(c, x0 + 2, yy + 12, w - 4, 1, dark);
  for (let k = 0; k < 9; k++) { const inset = k > 6 ? 1 : 0; R(c, x0 + 1 + inset, yy + 3 + k, w - 2 - inset * 2, 1, k % 2 ? body : shade(body, 16)); }   // woven rows
  for (let k = 2; k < w - 2; k += 4) R(c, x0 + k, yy + 3, 1, 9, dark);      // weave
  R(c, x0, yy + 3, 1, 9, dark); R(c, x0 + w - 1, yy + 3, 1, 9, dark);
  R(c, x0 + 1, yy + 12, w - 2, 1, dark);
}
// The perch the hens sit on, across the top of the farm (w wide); legs at both ends
export function drawPerch(c, x, y, w) {
  R(c, x, y + 1, w, 1, 'rgba(0,0,0,.3)');
  R(c, x, y - 2, w, 4, '#9a6a36'); R(c, x, y - 2, w, 1, '#c48e50'); R(c, x, y + 1, w, 1, '#6a4622');
  for (let k = 6; k < w - 4; k += 14) R(c, x + k, y - 1, 1, 2, '#6a4622');
  R(c, x + 2, y + 2, 3, 8, '#7a5028'); R(c, x + w - 5, y + 2, 3, 8, '#7a5028');
}
// Rooster Chorus pads: the colour, the bright colour when lit, and a shape for each coop (so colour is not the only clue)
export const PAD_LOOK = [
  { base: '#b03a2e', lit: '#ff6a5a', glyph: ['..##..', '.####.', '######', '######', '.####.', '..##..'] },        // red: diamond
  { base: '#2e64b0', lit: '#6aa8ff', glyph: ['.####.', '######', '######', '######', '######', '.####.'] },        // blue: circle
  { base: '#2e8a3e', lit: '#6aea7a', glyph: ['######', '######', '######', '######', '######', '######'] },        // green: square
  { base: '#b08a1e', lit: '#ffe05a', glyph: ['..##..', '..##..', '######', '######', '.####.', '##..##'] },        // yellow: star
  { base: '#7a3ab0', lit: '#c48aff', glyph: ['######', '.####.', '..##..', '..##..', '.####.', '######'] },        // purple: hourglass
  { base: '#b0601e', lit: '#ffa45a', glyph: ['#....#', '##..##', '######', '######', '##..##', '#....#'] },        // orange: bow tie
];
export function drawGlyph(c, x, y, id, col, scale = 2) {
  PAD_LOOK[id % PAD_LOOK.length].glyph.forEach((row, yy) => [...row].forEach((ch, xx) => { if (ch === '#') R(c, x + xx * scale, y + yy * scale, scale, scale, col); }));
}

// ---------- coop ----------
// 48 x 40 box. A raised hen house: stilts, sloping shed roof, pop-hole with a ramp, and a nest box on the side.
// tier 0..3: plain wood, painted trim, heat lamp, gold roof with a weather vane.
export function drawCoop(c, x, y, tier, theme, o = {}) {
  const wall = theme.cwall;
  const roof = tier >= 3 ? '#d8a820' : theme.croof;
  const wd = shade(wall, -32), rd = shade(roof, -30), rl = shade(roof, 22), post = shade(wall, -55);
  R(c, x + 4, y + 38, 42, 3, 'rgba(0,0,0,.16)');
  // stilts
  R(c, x + 9, y + 31, 3, 9, post); R(c, x + 33, y + 31, 3, 9, post);
  R(c, x + 8, y + 39, 5, 1, shade(post, -20)); R(c, x + 32, y + 39, 5, 1, shade(post, -20));
  // floor boards
  R(c, x + 6, y + 30, 36, 2, wd);
  // body
  R(c, x + 7, y + 12, 34, 18, wall);
  for (let k = 0; k < 5; k++) R(c, x + 7 + k * 7, y + 12, 1, 18, wd);
  if (tier >= 1) { R(c, x + 7, y + 28, 34, 2, shade(wall, 35)); R(c, x + 7, y + 12, 1, 18, shade(wall, 35)); R(c, x + 40, y + 12, 1, 18, shade(wall, 35)); }
  // pop-hole door and ramp
  R(c, x + 17, y + 18, 9, 12, '#2e1c12'); R(c, x + 18, y + 19, 7, 11, '#4a2e1e');
  R(c, x + 16, y + 17, 11, 1, wd);
  for (let k = 0; k < 10; k++) R(c, x + 17 + Math.floor(k * 0.3), y + 30 + k, 9, 1, k % 3 === 0 ? shade(wall, -60) : shade(wall, -42));
  // little round vent and a perch
  R(c, x + 10, y + 17, 4, 4, '#2e1c12'); R(c, x + 11, y + 18, 2, 2, tier >= 2 ? '#ffe9a0' : '#7a5a38');
  R(c, x + 3, y + 24, 5, 1, post); R(c, x + 3, y + 25, 1, 3, post);
  // nest box on the right with a hinged lid
  R(c, x + 41, y + 19, 7, 11, shade(wall, -12)); R(c, x + 41, y + 19, 1, 11, wd);
  R(c, x + 42, y + 23, 5, 6, '#2e1c12'); R(c, x + 43, y + 24, 3, 5, '#8a6a3a');
  const n = Math.min(2, o.eggs || 0);
  for (let k = 0; k < n; k++) drawEgg(c, x + 42 + k * 2, y + 25 + k, false);
  for (let k = 0; k < 7; k++) R(c, x + 41 + k, y + 17 - Math.floor(k * 0.25), 1, 3, k % 2 ? rd : roof);
  // shed roof sloping down to the right, with an overhang and shingle rows
  for (let k = 0; k < 40; k++) {
    const top = y + 4 + Math.floor(k * 0.16);
    R(c, x + 4 + k, top, 1, 8, roof);
    R(c, x + 4 + k, top + 7, 1, 2, rd);
    if (k % 6 === 2) R(c, x + 4 + k, top + 2, 1, 4, rl);
  }
  for (let k = 0; k < 40; k += 2) R(c, x + 4 + k, y + 4 + Math.floor(k * 0.16), 2, 1, rl);
  if (tier >= 2) { R(c, x + 23, y + 12, 1, 3, '#555'); R(c, x + 21, y + 15, 5, 3, '#ffe070'); R(c, x + 22, y + 18, 3, 1, 'rgba(255,224,112,.5)'); }
  if (tier >= 3) { R(c, x + 14, y - 1, 1, 6, '#444'); R(c, x + 12, y - 1, 5, 2, '#d0301f'); R(c, x + 11, y + 1, 1, 1, '#444'); }
  if (o.tech) drawCoopTech(c, x, y, o.tech);
}
// Coop gadgets (Me > Coops). tech: { id: level }; level 2 (Mk II) is gold. Each sits in its own spot on the 48 x 40 coop.
export function drawCoopTech(c, x, y, tech) {
  const metal = (l) => (l >= 2 ? ['#f0c838', '#b08818', '#fff3a0'] : ['#b4bcc4', '#6e7882', '#e4eaee']);
  const water = '#6ac4f0', spark = (sx, sy) => R(c, sx, sy, 1, 1, '#fff');
  let l;
  if ((l = tech.turbine)) {        // wind turbine on a pole at the left end
    const [m, d, h] = metal(l);
    R(c, x + 1, y + 3, 1, 31, d);
    R(c, x - 2, y + 1, 7, 1, h); R(c, x + 1, y - 2, 1, 7, h); R(c, x, y, 3, 3, m); R(c, x + 1, y + 1, 1, 1, d);
    if (l >= 2) spark(x + 4, y - 2);
  }
  if ((l = tech.trough)) {         // water trough on the ground, left of the stilts
    const [m, d] = metal(l);
    R(c, x, y + 34, 8, 1, m); R(c, x, y + 35, 8, 3, d); R(c, x + 1, y + 34, 6, 1, water);
    R(c, x + 1, y + 38, 1, 2, d); R(c, x + 6, y + 38, 1, 2, d);
    if (l >= 2) spark(x + 7, y + 35);
  }
  if ((l = tech.counter)) {        // egg counter on the left wall
    const [m] = metal(l);
    R(c, x + 8, y + 22, 7, 6, m); R(c, x + 9, y + 23, 5, 4, '#1c2420');
    for (const k of [0, 2, 4]) R(c, x + 9 + k, y + 24, 1, 2, '#6cf07a');
  }
  if ((l = tech.hopper)) {         // feed hopper on the wall, right of the door
    const [m, d, h] = metal(l);
    R(c, x + 28, y + 20, 5, 4, m); R(c, x + 28, y + 20, 5, 1, h); R(c, x + 29, y + 24, 3, 2, d); R(c, x + 30, y + 26, 1, 2, d);
    R(c, x + 28, y + 28, 5, 1, d); R(c, x + 29, y + 27, 3, 1, '#e8c870');
    if (l >= 2) spark(x + 32, y + 20);
  }
  if ((l = tech.radio)) {          // little radio high on the wall, with an aerial
    const [m] = metal(l);
    R(c, x + 34, y + 14, 6, 4, l >= 2 ? m : '#c0392b'); R(c, x + 35, y + 15, 2, 2, '#2a2a2a'); R(c, x + 38, y + 15, 1, 1, '#f4f4f4');
    R(c, x + 39, y + 11, 1, 3, '#3a3a3a');
  }
  if ((l = tech.solar)) {          // solar panel on the roof
    const [m] = metal(l);
    R(c, x + 18, y + 2, 10, 4, '#24427e'); R(c, x + 18, y + 3, 10, 1, '#4a6ab0'); R(c, x + 22, y + 2, 1, 4, '#7c9ad0');
    R(c, x + 18, y + 6, 10, 1, m); R(c, x + 19, y + 1, 8, 1, m);
    if (l >= 2) { R(c, x + 27, y + 2, 1, 4, '#4a6ab0'); spark(x + 20, y + 2); }
  }
  if ((l = tech.dish)) {           // satellite dish on the roof
    const [m, d, h] = metal(l);
    R(c, x + 32, y + 4, 1, 4, d);
    R(c, x + 29, y + 1, 1, 2, m); R(c, x + 30, y + 3, 5, 1, m); R(c, x + 35, y + 1, 1, 2, m); R(c, x + 30, y + 2, 5, 1, h);
    R(c, x + 32, y - 1, 1, 2, '#3a3a3a');
  }
  if ((l = tech.chute)) {          // egg chute from the nest box down to a basket
    const [m, d] = metal(l);
    for (let k = 0; k < 6; k++) { R(c, x + 43 + (k >> 1), y + 30 + k, 3, 1, m); R(c, x + 43 + (k >> 1), y + 31 + k, 3, 1, d); }
    R(c, x + 44, y + 36, 5, 4, '#a8722e'); R(c, x + 44, y + 36, 5, 1, '#c88e44'); R(c, x + 45, y + 35, 2, 2, '#fff4dc');
  }
  if ((l = tech.barrel)) {         // rain barrel by the right stilt
    const [, d] = metal(l);
    R(c, x + 37, y + 31, 5, 8, '#8a5a2a'); R(c, x + 38, y + 31, 3, 8, '#9e6a34');
    R(c, x + 37, y + 33, 5, 1, d); R(c, x + 37, y + 37, 5, 1, d); R(c, x + 38, y + 31, 3, 1, water);
  }
  if ((l = tech.robot)) {          // a tiny egg robot by the ramp
    const [m, d] = metal(l);
    R(c, x + 28, y + 35, 5, 4, m); R(c, x + 29, y + 32, 3, 3, m); R(c, x + 30, y + 33, 1, 1, l >= 2 ? '#40e0ff' : '#ff4a3a');
    R(c, x + 30, y + 31, 1, 1, d); R(c, x + 29, y + 36, 3, 2, d); R(c, x + 30, y + 36, 1, 1, '#fff4dc');
    R(c, x + 28, y + 39, 1, 1, '#2a2a2a'); R(c, x + 32, y + 39, 1, 1, '#2a2a2a');
  }
}


// ---------- farmhouse ----------
// parts: what the farmhouse has (see houseParts in data.js); without it, the automatic house for `tier`.
export function drawHouse(c, theme, tier, t, ready, prog, noBar = false, parts = null) {
  const { x, y, w } = HOUSE_BOX;
  const has = (p) => (parts ? parts.includes(p) : (p === 'winL' || (p === 'winR' && tier >= 1) || (p === 'boxL' && tier >= 2) || (p === 'gold' && tier >= 3)));
  const wall = theme.wall, roof = has('gold') ? '#d8a820' : theme.roof, rd = shade(roof, -28), wd = shade(wall, -28);
  // roof: narrow at the ridge, wide at the eaves
  for (let i = 0; i < 13; i++) { const rw = 18 + i * 4; R(c, x + w / 2 - rw / 2, y + 4 + i, rw, 1, i % 2 ? rd : roof); }
  R(c, x + 1, y + 17, w - 2, 2, rd);
  // chimney with smoke
  R(c, x + 48, y + 6, 6, 10, '#8a5a4a'); R(c, x + 47, y + 5, 8, 2, '#6a4034');
  for (let k = 0; k < 4; k++) {   // smoke: grey puffs with a darker rim, so they show against the sky
    const a = ((t * 0.4 + k / 4) % 1), px = x + 49 + Math.sin(a * 6 + k) * 3, py = y + 3 - a * 18, sz = 3 + Math.floor(a * 3), al = 0.95 - a * 0.85;
    R(c, px - 1, py - 1, sz + 2, sz + 2, `rgba(70,70,86,${al * 0.55})`); R(c, px, py, sz, sz, `rgba(214,218,226,${al})`);
  }
  // walls
  R(c, x + 4, y + 19, w - 8, 35, wall);
  for (let k = 0; k < 8; k++) R(c, x + 4 + k * 8, y + 19, 1, 35, wd);
  R(c, x + 4, y + 52, w - 8, 3, wd);
  // door
  R(c, x + 26, y + 32, 14, 22, '#4a2a18'); R(c, x + 27, y + 33, 12, 21, '#7a4a2a'); R(c, x + 38, y + 44, 1, 2, '#ffd84a');
  R(c, x + 25, y + 29, 16, 3, wd);
  // windows
  const win = (wx) => { R(c, wx, y + 26, 12, 11, '#4a2a18'); R(c, wx + 1, y + 27, 10, 9, '#a8d8f0'); R(c, wx + 5, y + 27, 1, 9, '#4a2a18'); R(c, wx + 1, y + 31, 10, 1, '#4a2a18'); };
  // a wall without a window gets a plain plank patch instead, so it never looks unfinished
  const plain = (wx) => { R(c, wx + 2, y + 28, 8, 7, wd); R(c, wx + 3, y + 29, 6, 5, shade(wall, -12)); };
  if (has('winL')) win(x + 9); else plain(x + 9);
  if (has('winR')) win(x + 47); else plain(x + 47);
  // shutters beside a window
  const shutters = (wx) => { const sc = shade(theme.roof, -10); for (const sx of [wx - 3, wx + 12]) { R(c, sx, y + 26, 3, 11, '#4a2a18'); R(c, sx, y + 27, 3, 9, sc); R(c, sx, y + 29, 3, 1, shade(sc, -25)); R(c, sx, y + 33, 3, 1, shade(sc, -25)); } };
  if (has('shutL')) shutters(x + 9);
  if (has('shutR')) shutters(x + 47);
  // flower boxes under the windows
  const box = (wx) => { R(c, wx - 1, y + 37, 14, 2, '#6a3a22'); [0, 3, 6, 9].forEach((k, j) => R(c, wx + k, y + 36, 2, 1, j % 2 ? theme.flower : '#ff7a9a')); };
  if (has('boxL')) box(x + 9);
  if (has('boxR')) box(x + 47);
  // lanterns either side of the door
  const lamp = (lx) => { R(c, lx + 1, y + 33, 1, 2, '#2a1a10'); R(c, lx, y + 35, 3, 4, '#2a1a10'); R(c, lx + 1, y + 36, 1, 2, '#ffd84a'); };
  if (has('lampL')) lamp(x + 22);
  if (has('lampR')) lamp(x + 41);
  // weathervane on the roof, with a little rooster on top
  if (has('vane')) { R(c, x + 27, y - 2, 1, 7, '#3a3a40'); R(c, x + 24, y, 7, 1, '#3a3a40'); R(c, x + 30, y - 1, 1, 3, '#3a3a40'); R(c, x + 26, y - 5, 3, 3, '#e8b030'); R(c, x + 28, y - 6, 1, 1, '#d0301f'); R(c, x + 29, y - 4, 1, 1, '#e8802a'); }
  // hatch sign above the door with an egg
  R(c, x + 24, y + 19, 18, 8, '#e8d8a8'); R(c, x + 24, y + 19, 18, 1, '#8a6a30'); R(c, x + 24, y + 26, 18, 1, '#8a6a30');
  drawEgg(c, x + 31, y + 20, ready);
  // incubator glow lamp
  R(c, x + 44, y + 28, 2, 2, ready ? '#7fe070' : '#c0a050');
  // hatch progress bar under the house
  if (!noBar) {
    R(c, x + 4, y + 57, w - 8, 4, 'rgba(0,0,0,.45)');
    R(c, x + 5, y + 58, Math.round((w - 10) * prog), 2, ready ? '#7fe070' : '#ffd84a');
  }
  // ready marker: a bright egg bubble that bobs above the sign (dark outline so it never disappears into the sky)
  if (ready) {
    const bb = Math.round(Math.sin(t * 5) * 2), bx = x + w / 2 - 8, by = y - 12 + bb;
    R(c, bx, by, 16, 12, '#2a1a10'); R(c, bx + 1, by + 1, 14, 10, '#ffe680'); R(c, bx + 2, by + 1, 12, 1, '#fffbe0');
    R(c, bx + 6, by + 12, 4, 2, '#2a1a10'); R(c, bx + 7, by + 11, 2, 2, '#ffe680');
    drawEgg(c, bx + 6, by + 3, false);
  }
  void DOOR;
}

// ---------- background ----------
// Draws the whole backdrop for a canvas of w x h. The farm (W x H) sits ox, oy from the top-left, so on a wide or tall
// screen the extra is sky, hills, grass and hedges, never empty bars.
export function renderBg(themeId, w = W, h = H, ox = 0, oy = 0) {
  const th = themeDef(themeId);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  const r = rng('egg-bg-' + th.id);
  const SKY = oy + 40;                                    // the sky is taller than before
  // sky in bands
  const bands = [th.sky[0], shade(th.sky[0], 10), th.sky[1], shade(th.sky[1], 8)];
  bands.forEach((col, i) => R(c, 0, Math.floor((SKY * i) / bands.length), w, Math.ceil(SKY / bands.length) + 1, col));
  if (th.fx === 'stars') for (let i = 0; i < w / 6; i++) R(c, Math.floor(r() * w), Math.floor(r() * SKY), 1, 1, '#fff');
  else for (let i = 0; i < Math.ceil(w / 70); i++) { const cx = 10 + i * 70 + Math.floor(r() * 24), cy = oy + 2 + Math.floor(r() * 10); R(c, cx, cy + 3, 22, 5, 'rgba(255,255,255,.85)'); R(c, cx + 5, cy, 12, 4, 'rgba(255,255,255,.85)'); R(c, cx, cy + 7, 22, 1, 'rgba(200,215,230,.6)'); }
  R(c, w - 44, oy + 4, 10, 10, th.sun); R(c, w - 45, oy + 5, 12, 8, th.sun); R(c, w - 43, oy + 3, 8, 12, th.sun);
  // far hills along the horizon
  c.globalAlpha = 0.55;
  for (let x = 0; x < w; x++) { const top = SKY - 8 - Math.round(5 * Math.sin(x / 19 + 1) + 3 * Math.sin(x / 7)); R(c, x, top, 1, SKY - top + 2, th.tree); }
  c.globalAlpha = 1;
  // grass
  R(c, 0, SKY, w, h - SKY, th.g1);
  for (let i = 0; i < (w * h) / 150; i++) { const x = Math.floor(r() * w), y = SKY + Math.floor(r() * (h - SKY)); R(c, x, y, 2, 1, th.g2); }
  // paths (game coordinates)
  c.save(); c.translate(ox, oy);
  const P = (x, y, pw, ph) => { R(c, x, y, pw, ph, th.path); for (let i = 0; i < pw * ph / 10; i++) R(c, x + Math.floor(r() * pw), y + Math.floor(r() * ph), 1, 1, th.path2); };
  P(DOOR.x - 5, DOOR.y, 10, LANE1 - DOOR.y + 5);
  P(GAPS[0] - 4, LANE1 - 5, GAPS[1] - GAPS[0] + 8, 10);
  GAPS.forEach((g) => P(g - 4, LANE1 - 5, 8, 106 + 106 + 60 - LANE1));
  P(GAPS[0] - 4, LANE2 - 4, GAPS[1] - GAPS[0] + 8, 8);
  c.restore();
  // greenery hugging the edges of the screen: hedges down both sides and along the bottom, trees up top
  const leaf = th.tree, leafD = shade(th.tree, -35), leafL = shade(th.tree, 30);
  const hedge = (x, y, hw, hh) => { R(c, x, y, hw, hh, leafD); for (let i = 0; i < hw * hh / 6; i++) R(c, x + Math.floor(r() * hw), y + Math.floor(r() * hh), 2, 2, i % 3 ? leaf : leafL); R(c, x, y, hw, 1, leafL); };
  hedge(0, SKY + 8, 5, h - SKY - 8); hedge(w - 5, SKY + 8, 5, h - SKY - 8);
  hedge(0, h - 4, w, 4);
  tree(c, 8, SKY - 6, th); tree(c, w - 30, SKY - 8, th);
  if (ox >= 20) { tree(c, 34, SKY - 4, th); tree(c, w - 56, SKY - 4, th); }
  [[8, h - 28], [w - 24, h - 28], [8, SKY + 70], [w - 24, SKY + 70]].forEach(([x, y]) => bush(c, x, y, leaf, leafD, leafL));
  // flowers and tufts
  for (let i = 0; i < w / 4; i++) {
    const x = Math.floor(r() * (w - 24)) + 12, y = SKY + 6 + Math.floor(r() * (h - SKY - 14));
    if (inPath(x - ox, y - oy)) continue;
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
function bush(c, x, y, leaf, leafD, leafL) {
  R(c, x + 1, y + 6, 12, 2, 'rgba(0,0,0,.18)');
  R(c, x, y + 3, 14, 4, leafD); R(c, x + 2, y + 1, 10, 6, leaf); R(c, x + 4, y, 6, 3, leaf);
  R(c, x + 3, y + 2, 2, 1, leafL); R(c, x + 8, y + 3, 2, 1, leafL);
}
function tree(c, x, y, th) {
  const leaf = th.tree, leafD = shade(th.tree, -35), leafL = shade(th.tree, 30);
  R(c, x + 2, y + 28, 16, 3, 'rgba(0,0,0,.18)');
  R(c, x + 8, y + 18, 4, 12, '#6b4423'); R(c, x + 8, y + 18, 1, 12, '#8a5a33');
  R(c, x, y + 8, 20, 10, leafD); R(c, x + 2, y + 3, 16, 14, leaf); R(c, x + 5, y, 10, 6, leaf);
  R(c, x + 5, y + 5, 3, 2, leafL); R(c, x + 12, y + 9, 3, 2, leafL); R(c, x + 4, y + 12, 3, 2, leafL);
}

// ---------- farm animals ----------
// Sheep, 16 x 11, facing right. graze lowers the head.
export function drawSheep(c, x, y, o = {}) {
  const t = o.t || 0, step = o.walk ? Math.floor(t * 4) % 2 : 0;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (o.facing === -1) { c.translate(16, 0); c.scale(-1, 1); }
  const wool = '#f6f4ee', wd = '#d6d2c6', face = '#3a3636';
  R(c, 3, 9, 1, 2 - step, '#2a2626'); R(c, 6, 9, 1, 1 + step, '#2a2626'); R(c, 9, 9, 1, 2 - step, '#2a2626'); R(c, 12, 9, 1, 1 + step, '#2a2626');
  R(c, 1, 3, 12, 6, wool); R(c, 2, 1, 4, 3, wool); R(c, 6, 0, 5, 3, wool); R(c, 10, 1, 3, 3, wool); R(c, 0, 4, 1, 3, wool);
  R(c, 2, 8, 10, 1, wd); R(c, 1, 6, 2, 2, wd); R(c, 8, 5, 3, 1, wd);
  const hy = o.graze ? 5 : 2;
  R(c, 12, hy, 4, 5, face); R(c, 11, hy - 1, 3, 2, wool); R(c, 14, hy + 1, 1, 1, '#fff'); R(c, 11, hy + 1, 2, 1, face);
  c.restore();
}

// ---------- pixel icons (no emoji fonts needed) ----------
const PAL = { S: '#8a8a8a', t: '#d8d8d8', q: '#6ab8f0', r: '#d0301f', R: '#a02218', o: '#f0a020', y: '#ffd84a', Y: '#d8a010', w: '#fff3dc', s: '#d8c8a8', k: '#2e1c12', b: '#8a5a34', B: '#6a4020', l: '#c89a5a', g: '#4a9a38', G: '#2e7a2c', n: '#3b6fb5', e: '#9aa4b0', E: '#6c7480', p: '#f08aa0', c: '#c0562e', C: '#8a3a1e', u: '#8a3ad0', U: '#d0a0ff' };
const ICONS = {
  sound: ['.....S......', '....SS...q..', 'SSSSSS.q..q.', 'SSSSSS..q.q.', 'SSSSSS..q.q.', 'SSSSSS.q..q.', '....SS...q..', '.....S......'],
  muted: ['.....S......', '....SS......', 'SSSSSS.r..r.', 'SSSSSS..rr..', 'SSSSSS..rr..', 'SSSSSS.r..r.', '....SS......', '.....S......'],
  gear: ['.....tt.....', '..t.tttt.t..', '..tttttttt..', '...ttSStt...', 'ttttS..Stttt', 'ttttS..Stttt', '...ttSStt...', '..tttttttt..', '..t.tttt.t..', '.....tt.....'],
  close: ['rr....rr', 'rrr..rrr', '.rrrrrr.', '..rrrr..', '..rrrr..', '.rrrrrr.', 'rrr..rrr', 'rr....rr'],
  check: ['.......g', '......gg', '.....gg.', 'g...gg..', 'gg.gg...', '.ggg....', '..g.....'],
  fullscreen: ['www..www', 'w......w', 'w......w', '........', '........', 'w......w', 'w......w', 'www..www'],
  plus: ['GGGGGGGGGG', 'GggggggggG', 'GgggwwgggG', 'GgggwwgggG', 'GgwwwwwwgG', 'GgwwwwwwgG', 'GgggwwgggG', 'GgggwwgggG', 'GggggggggG', 'GGGGGGGGGG'],
  skills: ['...gggg...', '..gggggg..', '.gggGgggg.', 'gggggggggg', '.gggGgggg.', '..gggggg..', '....bb....', '....bb....', '....bb....', '...bbbb...'],
  lock: ['..eeee..', '.e....e.', '.e....e.', 'yyyyyyyy', 'yyyBByyy', 'yyyBByyy', 'yyyyyyyy'],
  store: ['rwrwrwrwrw', 'rwrwrwrwrw', 'RRRRRRRRRR', '.l......l.', '.l.nnnn.l.', '.l.nnnn.l.', '.llllkkll.', '.llllkkll.', '.llllkkll.', 'bbbbbbbbbb'],
  egg: ['...ww...', '..wwww..', '.wwwwww.', '.wwwwww.', 'wwwwwwww', 'wwwwwwww', 'wwwwwwws', '.wwwwwss', '.swwwss.', '..ssss..'],
  star: ['....y....', '....y....', '...yyy...', 'yyyyyyyyy', '.yyyyyyy.', '..yyyyy..', '.yyy.yyy.', '.yy...yy.'],
  coin: ['..YYYY..', '.YyyyyY.', 'YyywyyyY', 'Yywyyyy Y'.replace(' ', 'y'), 'YyyyyyyY', 'YyyyyyyY', 'YyyyyyYY', '.YyyyyY.', '..YYYY..'],
  cash: ['GGGGGGGGGG', 'GggggggggG', 'GggyyyyggG', 'GgyyggyygG', 'GggyyyyggG', 'GgyyggyygG', 'GggyyyyggG', 'GggggggggG', 'GGGGGGGGGG'],
  coop: ['..rrrrrrrr', '.rrrrrrrrr', 'rrrrrrrrrC', '.llllllll.', '.llkkllll.', '.llkkllll.', '.llkkllll.', '.llBBllll.', 'B.lllllll.', 'B..bbb..B.'],
  house: ['....rr....', '...rrrr...', '..rrrrrr..', '.rrrrrrrr.', 'rrrrrrrrrr', '.llllllll.', '.lnnllnnl.', '.lnnlkkkl.', '.llllkkkl.', '.llllkkkl.'],
  farm: ['..rr..rr..', '.rrrrrrrr.', 'rrrrrrrrrr', 'rwrrrrrwrr', 'rrwrrrwrrr', 'rrrwwwrrrr', 'rrrwwwrrrr', 'rrwrrrwrrr', 'rwrrrrrwrr', 'rrrrrrrrrr'],
  daily: ['..e....e..', 'rrrrrrrrrr', 'rrrrrrrrrr', 'wwwwwwwwww', 'wkwwkkwwkw', 'wwwwwwwwww', 'wkkwwkwwkw', 'wwwwwwwwww', 'wkwwkkwkkw', 'wwwwwwwwww'],
  ranks: ['yyyyyyyyyy', 'yyyyyyyyyy', 'y.yyyyyy.y', 'y.yyyyyy.y', '..yyyyyy..', '...yyyy...', '....yy....', '....yy....', '...YYYY...', '..YYYYYY..'],
  me: ['...r.r....', '..rrrrr...', '..ccccc...', '.ccwkcc...', '.cccckcoo.', '.ccccccoo.', '.ccccccr..', '..cccccr..', '...ccc....', '....oo....'],
  flock: ['..rr....rr..', '.wwww..wwww.', '.wkwwowkwwoo', 'wwwww.wwwww.', 'wwwwwwwwwww.', 'wwwwwwwwwww.', '.wwwwwwwwww.', '..o.o..o.o..'],
  paw: ['.b..b..b.', '.b..b..b.', '.........', 'b..bbb..b', '..bbbbb..', '.bbbbbbb.', '.bbbbbbb.', '..bb.bb..'],
  ribbon: ['...rrrr...', '..rrrrrr..', '.rrrwwrrr.', '.rrwyywrr.', '.rrwyywrr.', '.rrrwwrrr.', '..rrrrrr..', '..rr..rr..', '..rr..rr..', '.rR....Rr.'],
  flag: ['S.........', 'Srrrrrr...', 'Srrrrrrr..', 'Srrrrrr...', 'Srrrrr....', 'S.........', 'S.........', 'S.........', 'S.........'],
  pencil: ['......rr', '.....ryr', '....yyy.', '...yyy..', '..yyy...', '.syy....', '.ks.....', 'k.......'],
  feather: ['.......yy', '......yyY', '.....yyyY', '....yyyyY', '...yyywYY', '..yyywYY.', '.yyywYY..', 'yyywYY...', 'yywYY....', 'ywYY.....', 'kk.......'],
  // Mysterious Pet Treat: a glowing purple and gold bone biscuit with a sparkle
  treat: ['.uu..y...uu.', 'uUUuyyy.uUUu', '.uUuuyuuuUu.', '..uUyyUUUu..', '.uuuuuuuuuu.', 'uUUu....uUUu', '.uu......uu.'],
  hen: ['...rr.....', '..wwwwr...', '..wkwwoo..', 'sswwwww...', 'swwwwwww..', 'swwwwwww..', '.wwwwww...', '..wwwws...', '...o.o....', '...o.o....'],
};
const iconCache = {};
// Every icon sits on a square canvas and gets a dark outline, the same as Spudillion's.
export function iconURL(id) {
  if (iconCache[id]) return iconCache[id];
  const rows = ICONS[id];
  const w0 = Math.max(...rows.map((r) => r.length)), h0 = rows.length, size = Math.max(14, w0 + 2, h0 + 2);
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const c = cv.getContext('2d');
  const ox = Math.floor((size - w0) / 2), oy = Math.floor((size - h0) / 2);
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (PAL[ch]) R(c, ox + x, oy + y, 1, 1, PAL[ch]); }));
  const img = c.getImageData(0, 0, size, size), d = img.data, solid = new Uint8Array(size * size);
  for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3] > 0 ? 1 : 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    if (solid[i]) continue;
    if ((x > 0 && solid[i - 1]) || (x < size - 1 && solid[i + 1]) || (y > 0 && solid[i - size]) || (y < size - 1 && solid[i + size])) { d[i * 4] = 42; d[i * 4 + 1] = 26; d[i * 4 + 2] = 18; d[i * 4 + 3] = 255; }
  }
  c.putImageData(img, 0, 0);
  return (iconCache[id] = cv.toDataURL());
}
export const ico = (id) => `<img class="pi" src="${iconURL(id)}" alt="">`;
