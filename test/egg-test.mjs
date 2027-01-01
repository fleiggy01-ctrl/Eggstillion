// Egg Drop's rules (js/eggdrop.js): catching, points and combo, golden and rotten eggs, lives, a perfect game, the speed-up and the
// end at 40 seconds. Usage: node test/egg-test.mjs   (prints "egg OK")
import assert from 'node:assert/strict';
import { MINI, MINIS, W } from '../js/data.js';
import * as E from '../js/eggdrop.js';
import { playBot, BOTS } from './egg-sim.mjs';
import { rng } from '../js/util.js';

const P = MINIS.egg;
// a game with no hens laying, and one egg about to reach the basket
const still = () => { const g = E.newGame(() => 0.5); g.next = 1e9; g.basket = g.target = 100; return g; };
const drop = (g, kind, x) => { g.eggs.push({ id: ++g.seq, x, y: E.CATCH_Y - 0.5, hen: 0, kind, speed: 100, state: 'fall', at: 0 }); E.step(g, 0.02); return g.eggs[g.eggs.length - 1]; };

// a caught egg scores, and the combo grows the points
{
  const g = still();
  const a = drop(g, 'egg', 100); assert.equal(a.state, 'caught'); assert.equal(g.score, P.pts); assert.equal(g.combo, 1);
  const b = drop(g, 'egg', 104); assert.equal(b.points, Math.round(P.pts * 1.05), 'the combo adds 5% each'); assert.equal(g.caught, 2);
  const c = drop(g, 'gold', 100); assert.equal(c.points, Math.round(P.pts * 1.1 * 3), 'a golden egg is x3'); assert.equal(g.best, 3);
  assert.equal(g.lives, P.lives); assert.equal(g.lost, 0);
}
// a missed egg costs a life and the combo
{
  const g = still();
  drop(g, 'egg', 100);
  const m = drop(g, 'egg', 100 + P.basketW); assert.equal(m.state, 'splat'); assert.equal(g.lives, P.lives - 1); assert.equal(g.missed, 1); assert.equal(g.combo, 0);
  const n = drop(g, 'gold', 20); assert.equal(g.lives, P.lives - 2, 'a missed golden egg costs a life too');
}
// a rotten egg: catching it costs a life, letting it fall costs nothing
{
  const g = still();
  const r = drop(g, 'rotten', 100); assert.equal(r.state, 'bad'); assert.equal(g.lives, P.lives - 1); assert.equal(g.bad, 1); assert.equal(g.score, 0); assert.equal(g.combo, 0);
  const s = drop(g, 'rotten', 20); assert.equal(s.state, 'splat'); assert.equal(g.lives, P.lives - 1, 'a rotten egg that falls is fine'); assert.equal(g.lost, 1);
}
// the basket slides to where the finger is, at a set speed, and stays on the screen
{
  const g = still();
  E.moveTo(g, 200); E.step(g, 0.1);
  assert.ok(Math.abs(g.basket - (100 + P.basketSpeed * 0.1)) < 1e-9, 'it slides, it does not jump'); assert.ok(g.basket < 200);
  for (let k = 0; k < 60; k++) E.step(g, 0.05);
  assert.ok(g.basket <= W - P.basketW / 2 && g.basket > W - P.basketW / 2 - 1);
  E.moveTo(g, -50); assert.equal(g.target, P.basketW / 2);
}
// running out of lives ends the game early: a fail
{
  const g = E.newGame(rng('egg-fail'));
  while (!g.over) E.step(g, 1 / 60);
  assert.equal(g.result, 'fail'); assert.equal(g.lives, 0); assert.ok(g.t < MINI.secs, 'lives ran out before 40 seconds'); assert.equal(g.lost, P.lives);
}
// it gets faster: hens lay sooner, eggs fall faster
{
  const a = E.pace(0), b = E.pace(MINI.secs / 2), c = E.pace(MINI.secs);
  assert.ok(a.every > b.every && b.every > c.every, 'hens lay faster'); assert.ok(a.speed < b.speed && b.speed < c.speed, 'eggs fall faster');
  assert.equal(E.pace(MINI.secs * 2).speed, c.speed, 'it stops speeding up at the end');
}
// an expert finger: a perfect game is possible (no lives lost), it ends at 40 seconds, and is x2
{
  const g = playBot({ react: 0, speed: 1e4, aim: 0, care: 1, lapse: 0 }, 'perfect');
  assert.ok(g.over); assert.equal(g.result, 'perfect'); assert.equal(g.lost, 0); assert.equal(g.lives, P.lives); assert.ok(g.t >= MINI.secs && g.t < MINI.secs + 0.05, 'ends at 40 seconds');
  assert.ok(g.caught > 30 && g.score > P.greatScore, `a perfect game scores high (${g.score})`);
  assert.ok(g.eggs.length < 6);
}
// great (score of greatScore or more, some lives lost) and done (less)
{
  const g = still(); g.t = MINI.secs - 0.01; g.score = P.greatScore; g.lost = 1; E.step(g, 0.02); assert.equal(g.result, 'great');
  const h = still(); h.t = MINI.secs - 0.01; h.score = P.greatScore - 1; h.lost = 1; E.step(h, 0.02); assert.equal(h.result, 'done');
  E.step(h, 1); assert.equal(h.t < MINI.secs + 0.1, true, 'no more time after the end');
}
// fair: the next egg can always be reached (never further than the basket can go, with time to spare)
for (let seed = 0; seed < 20; seed++) {
  const g = E.newGame(rng('fair' + seed)); let prev = null;
  while (!g.over) {
    const n = g.seq; E.step(g, 1 / 60);
    if (g.seq !== n) {
      const e = g.eggs[g.eggs.length - 1];
      if (e.kind !== 'rotten') {
        const land = g.t + (E.CATCH_Y - E.LAY_Y) / e.speed;
        if (prev) assert.ok(Math.abs(e.x - prev.x) / Math.max(0.05, land - prev.t) <= P.basketSpeed * 0.75, 'eggs stay reachable');
        prev = { x: e.x, t: land };
      }
    }
  }
}
// the bots: a casual player fails rarely and a good one often plays a perfect game
{
  const n = 60, res = (bot) => Array.from({ length: n }, (_, i) => playBot(bot, 'test' + i));
  const cas = res(BOTS.casual), good = res(BOTS.good);
  assert.ok(cas.filter((g) => g.result === 'fail').length / n <= 0.1, 'casual players rarely fail');
  assert.ok(cas.filter((g) => g.result === 'great' || g.result === 'perfect').length / n >= 0.7, 'casual players mostly get x1.5');
  assert.ok(good.filter((g) => g.result === 'perfect').length / n >= 0.3, 'good players often get x2');
}
console.log('egg OK');
