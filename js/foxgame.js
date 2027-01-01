// Fox Watch: the pet mini game. Foxes slip onto the farm and run along the paths between the coops; tap one
// to shoo it away. A fox that reaches a coop and sniffs there too long runs off with a hen. No DOM here:
// petui.js draws it and test/fox-sim.mjs plays it with bots to find a casual player's usual score (MINIS.fox.casual).
import { MINI, MINIS, W, LANE1, LANE2, slot } from './data.js';

export const HIT_R = 13;        // how close a tap has to be to a fox (game pixels)
export const SNEAK = 0.35;      // seconds a fox sniffs at a coop before it grabs a hen
const lerp = (a, b, f) => a + (b - a) * f;
// The path a fox takes to coop i: in from a side on one of the two paths, along to the gap beside the coop,
// then up or down to the coop's pen.
export function foxPath(i, fromLeft, lane) {
  const s = slot(i), y = lane ? LANE2 : LANE1, px = s.pen.x + s.pen.w / 2, py = s.pen.y + s.pen.h / 2;
  return [{ x: fromLeft ? -10 : W + 10, y }, { x: s.gap, y }, { x: s.gap, y: py }, { x: px, y: py }];
}
const segLen = (pts) => pts.slice(1).reduce((a, p, k) => a + Math.hypot(p.x - pts[k].x, p.y - pts[k].y), 0);
// where a fox is after travelling d pixels along its path, and which way it faces
export function along(pts, d) {
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], L = Math.hypot(b.x - a.x, b.y - a.y);
    if (d <= L || k === pts.length - 1) { const f = L ? Math.min(1, d / L) : 1; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, face: b.x > a.x ? 1 : b.x < a.x ? -1 : 0 }; }
    d -= L;
  }
  return { ...pts[pts.length - 1], face: 0 };
}
// coops: the coops the player owns (their index); rnd: a random number function (tests pass a seeded one)
export function newGame(coops = [0], rnd = Math.random) {
  return { t: 0, rnd, coops: coops.length ? coops : [0], foxes: [], next: 0.6, score: 0, hits: 0, misses: 0, escaped: 0, combo: 0, best: 0, lives: MINIS.fox.lives, over: false, result: null, seq: 0 };
}
export function pace(t) {
  const f = Math.min(1, t / MINI.secs);
  return { every: lerp(0.8, 0.4, f), speed: lerp(97.5, 150, f), most: Math.round(lerp(3, 6, f)) };
}
export const activeFoxes = (g) => g.foxes.filter((x) => !x.hit && !x.gone);
// a fox's position at the game's current time
export function foxAt(g, x) {
  const d = (g.t - x.born) * x.speed;
  return along(x.pts, Math.min(d, x.len));
}
export function step(g, dt) {
  const out = { escaped: [] };
  if (g.over) return out;
  g.t += dt;
  const p = pace(g.t);
  g.next -= dt;
  if (g.next <= 0 && g.t < MINI.secs - 1.5) {
    g.next = p.every * (0.7 + 0.6 * g.rnd());
    if (activeFoxes(g).length < p.most) {
      const coop = g.coops[Math.floor(g.rnd() * g.coops.length)], fast = g.rnd() < 0.06;
      const pts = foxPath(coop, g.rnd() < 0.5, g.rnd() < 0.5 ? 1 : 0), len = segLen(pts), speed = p.speed * (fast ? 1.5 : 1) * (0.9 + 0.2 * g.rnd());
      g.foxes.push({ id: ++g.seq, coop, pts, len, speed, born: g.t, life: len / speed + SNEAK, gold: fast, hit: false, gone: false, hitAt: 0 });
    }
  }
  for (const x of g.foxes) {
    if (x.hit || x.gone) continue;
    if (g.t - x.born >= x.life) { x.gone = true; x.goneAt = g.t; g.escaped++; g.combo = 0; g.lives--; out.escaped.push(x); }
  }
  g.foxes = g.foxes.filter((x) => !((x.hit || x.gone) && g.t - (x.hit ? x.hitAt : x.goneAt) > 0.8));
  if (g.lives <= 0) { g.lives = 0; g.over = true; g.result = 'fail'; }
  else if (g.t >= MINI.secs) { g.over = true; g.result = g.escaped === 0 ? 'perfect' : g.score >= MINIS.fox.greatScore ? 'great' : 'done'; }
  return out;
}
export function tapAt(g, x, y) {
  if (g.over) return { miss: true };
  let best = null, bd = HIT_R * HIT_R;
  for (const f of activeFoxes(g)) {
    const at = foxAt(g, f), d = (at.x - x) ** 2 + (at.y - 3 - y) ** 2;
    if (d <= bd) { bd = d; best = f; }
  }
  if (!best) { g.misses++; g.combo = 0; return { miss: true }; }
  best.hit = true; best.hitAt = g.t; best.hitPos = foxAt(g, best);
  const quick = 1 - Math.min(1, (g.t - best.born) / best.life);
  const points = Math.round((10 + 10 * quick) * (1 + Math.min(g.combo, 20) * 0.05) * (best.gold ? 3 : 1));
  g.combo++; g.best = Math.max(g.best, g.combo); g.hits++; g.score += points;
  return { hit: best, points };
}
export const timeLeft = (g) => Math.max(0, MINI.secs - g.t);
