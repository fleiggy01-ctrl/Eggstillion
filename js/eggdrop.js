// Egg Drop: the second pet game. Hens sit on a perch at the top and lay eggs that fall. Drag the basket left and right to
// catch them (a tap moves it too). A missed egg costs a life; golden eggs give x3; a rotten (grey-green) egg must be let fall:
// catching one costs a life. Hens lay faster and eggs fall faster as the 40 seconds go. No DOM here: petui.js draws it and
// test/egg-sim.mjs plays it with bots to find a casual player's usual score (MINIS.egg.casual).
import { MINI, MINIS, W } from './data.js';

const P = MINIS.egg;
export const PERCH_Y = 72;                                  // the perch the hens sit on
export const LAY_Y = PERCH_Y + 7;                           // eggs start here, just under it
export const CATCH_Y = 296;                                 // the rim of the basket
export const HENS = [22, 65, 108, 151, 194];                // where the hens sit (x)
const lerp = (a, b, f) => a + (b - a) * f;
const clampX = (x) => Math.max(P.basketW / 2, Math.min(W - P.basketW / 2, x));

export function newGame(rnd = Math.random) {
  return { t: 0, rnd, eggs: [], next: 0.7, seq: 0, basket: W / 2, target: W / 2, score: 0, caught: 0, missed: 0, bad: 0, combo: 0, best: 0, lives: P.lives, lost: 0, over: false, result: null, land: null, laid: HENS.map(() => 0) };
}
// how fast things are at time t: seconds between eggs, and pixels a second
export function pace(t) {
  const f = Math.min(1, t / MINI.secs);
  return { every: lerp(P.lay[0], P.lay[1], f), speed: lerp(P.fall[0], P.fall[1], f) };
}
// Where the basket should go (a drag or a tap). It slides there at MINIS.egg.basketSpeed.
export const moveTo = (g, x) => { if (!g.over) g.target = clampX(x); };
export const timeLeft = (g) => Math.max(0, MINI.secs - g.t);
const lose = (g) => { g.lives--; g.lost++; g.combo = 0; };

// Which hen lays next: a random one, but not one whose egg would land where the basket cannot be in time after the egg
// before it (so a perfect game is always possible).
function pickHen(g, speed) {
  const land = g.t + (CATCH_Y - LAY_Y) / speed;
  let best = -1, bestNeed = 1e9;
  for (let k = 0; k < 8; k++) {
    const h = Math.floor(g.rnd() * HENS.length);
    const need = g.land ? Math.abs(HENS[h] - g.land.x) / Math.max(0.05, land - g.land.t) : 0;
    if (need <= P.basketSpeed * 0.55) return h;
    if (need < bestNeed) { bestNeed = need; best = h; }
  }
  return best;
}
export function step(g, dt) {
  const out = { caught: [], missed: [], bad: [] };
  if (g.over) return out;
  g.t += dt;
  const p = pace(g.t);
  // the basket slides toward where the finger is
  const d = g.target - g.basket, mv = P.basketSpeed * dt;
  g.basket = Math.abs(d) <= mv ? g.target : g.basket + Math.sign(d) * mv;
  g.next -= dt;
  if (g.next <= 0 && g.t < MINI.secs - 1.2) {
    g.next = p.every * (0.75 + 0.5 * g.rnd());
    const r = g.rnd(), kind = r < P.rotten ? 'rotten' : r < P.rotten + P.gold ? 'gold' : 'egg';
    const hen = pickHen(g, p.speed);
    g.eggs.push({ id: ++g.seq, x: HENS[hen], y: LAY_Y, hen, kind, speed: p.speed * (0.95 + 0.1 * g.rnd()), state: 'fall', at: 0 });
    g.laid[hen] = g.t;
    if (kind !== 'rotten') g.land = { x: HENS[hen], t: g.t + (CATCH_Y - LAY_Y) / p.speed };
  }
  for (const e of g.eggs) {
    if (e.state !== 'fall') continue;
    const y0 = e.y;
    e.y += e.speed * dt;
    if (y0 < CATCH_Y && e.y >= CATCH_Y) {
      const inBasket = Math.abs(e.x - g.basket) <= P.basketW / 2 + 2;
      if (inBasket && e.kind === 'rotten') { e.state = 'bad'; e.at = g.t; g.bad++; lose(g); out.bad.push(e); }
      else if (inBasket) {
        const pts = Math.round(P.pts * (1 + Math.min(g.combo, 20) * 0.05) * (e.kind === 'gold' ? 3 : 1));
        e.state = 'caught'; e.at = g.t; e.points = pts;
        g.combo++; g.best = Math.max(g.best, g.combo); g.caught++; g.score += pts; out.caught.push(e);
      } else if (e.kind === 'rotten') { e.state = 'splat'; e.at = g.t; }   // a rotten egg falls: good
      else { e.state = 'splat'; e.at = g.t; g.missed++; lose(g); out.missed.push(e); }
    }
  }
  g.eggs = g.eggs.filter((e) => e.state === 'fall' || g.t - e.at < 0.7);
  if (g.lives <= 0) { g.lives = 0; g.over = true; g.result = 'fail'; }
  else if (g.t >= MINI.secs) { g.over = true; g.result = g.lost === 0 ? 'perfect' : g.score >= P.greatScore ? 'great' : 'done'; }
  return out;
}
