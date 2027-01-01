// Rooster Chorus's rules (js/chorus.js): the sequence, rounds and points, mistakes and lives, the perfect result, the speed-up and the
// end at 40 seconds. Usage: node test/chorus-test.mjs   (prints "chorus OK")
import assert from 'node:assert/strict';
import { MINI, MINIS } from '../js/data.js';
import * as C from '../js/chorus.js';
import { playBot, BOTS } from './chorus-sim.mjs';
import { padAt } from '../js/minidraw.js';
import { rng } from '../js/util.js';

const P = MINIS.chorus;
const toInput = (g) => { let k = 0; while (g.phase !== 'input' && !g.over && k++ < 5000) C.step(g, 1 / 60); return g; };
const echo = (g) => { let last; for (const pad of g.seq.slice()) last = C.tapPad(g, pad); return last; };

// it starts with a short sequence, shows it (every coop in order), then waits for the player
{
  const g = C.newGame(rng('c1'));
  assert.equal(g.seq.length, P.start); assert.equal(g.phase, 'lead'); assert.equal(g.lives, P.lives);
  assert.ok(g.seq.every((p) => p >= 0 && p < C.PADS));
  assert.deepEqual(C.tapPad(g, 0), { ignored: true }, 'taps before the show ends do nothing');
  const shown = []; let k = 0;
  while (g.phase !== 'input' && k++ < 5000) { const o = C.step(g, 1 / 60); shown.push(...o.show); }
  assert.deepEqual(shown, g.seq, 'the coops light up in the sequence order'); assert.equal(g.idx, 0);
}
// a correct round: points for its length and speed, then one more coop
{
  const g = toInput(C.newGame(rng('c2')));
  const len = g.seq.length, first = g.seq.slice();
  const r = echo(g);
  assert.ok(r.done); assert.equal(g.rounds, 1); assert.equal(g.score, r.points); assert.equal(g.seq.length, len + 1, 'each round adds one coop'); assert.deepEqual(g.seq.slice(0, len), first, 'the old ones stay');
  assert.equal(g.phase, 'lead'); assert.equal(g.lost, 0); assert.equal(g.best, len);
  assert.ok(C.roundPoints(5, 0) > C.roundPoints(3, 0), 'longer is worth more'); assert.ok(C.roundPoints(3, 1) > C.roundPoints(3, 0), 'quicker is worth more');
  assert.equal(C.roundPoints(4, 0), P.pts * 4); assert.equal(C.roundPoints(4, 1), Math.round(P.pts * 4 * 1.5));
}
// a quick answer scores more than a slow one
{
  const a = toInput(C.newGame(rng('c3'))), b = toInput(C.newGame(rng('c3')));
  for (let k = 0; k < 10; k++) C.step(a, 0.1);   // a waits a second
  assert.ok(echo(b).points > echo(a).points);
}
// a mistake costs a life, and the same sequence comes round again
{
  const g = toInput(C.newGame(rng('c4')));
  const seq = g.seq.slice(), wrong = (seq[0] + 1) % C.PADS;
  const r = C.tapPad(g, wrong);
  assert.ok(r.wrong); assert.equal(g.lives, P.lives - 1); assert.equal(g.lost, 1); assert.equal(g.mistakes, 1); assert.equal(g.score, 0);
  assert.equal(g.phase, 'lead'); assert.deepEqual(g.seq, seq, 'the same coops, the same length');
  toInput(g); assert.equal(g.idx, 0, 'the player starts again from the first coop');
  assert.ok(echo(g).done, 'and can get it right this time');
  // a mistake part of the way through a longer sequence
  toInput(g); C.tapPad(g, g.seq[0]); assert.ok(C.tapPad(g, (g.seq[1] + 1) % C.PADS).wrong); assert.equal(g.lives, P.lives - 2);
}
// no lives left: the game ends early, a fail
{
  const g = C.newGame(rng('c5'));
  for (let k = 0; k < P.lives; k++) { toInput(g); assert.ok(!g.over); C.tapPad(g, (g.seq[0] + 1) % C.PADS); }
  assert.ok(g.over); assert.equal(g.result, 'fail'); assert.equal(g.lives, 0); assert.ok(g.t < MINI.secs);
  assert.deepEqual(C.tapPad(g, 0), { ignored: true }); assert.ok(P.lives > 2, 'more lives than the other games need, since memory slips');
}
// it gets faster: each coop is lit for less time as the sequence grows
{
  const a = C.tempo(P.start), b = C.tempo(P.start + 4), c = C.tempo(P.start + 8), d = C.tempo(P.start + 30);
  assert.ok(a.on > b.on && b.on > c.on); assert.ok(a.gap > b.gap && b.gap > c.gap); assert.equal(c.on, d.on, 'it stops at the fastest'); assert.equal(c.on, P.on[1]); assert.equal(a.gap, P.gap[0]);
}
// a perfect player: never a mistake, ends at 40 seconds with x2
{
  const g = C.newGame(rng('c6'));
  while (!g.over) { C.step(g, 1 / 60); if (g.phase === 'input') echo(g); }
  assert.equal(g.result, 'perfect'); assert.equal(g.lost, 0); assert.equal(g.lives, P.lives); assert.ok(g.t >= MINI.secs && g.t < MINI.secs + 0.05, 'ends at 40 seconds');
  assert.ok(g.rounds >= 4 && g.score > P.greatScore, `a perfect game scores high (${g.score})`);
  assert.deepEqual(C.tapPad(g, 0), { ignored: true }, 'no taps after the end');
}
// great and done
{
  const mk = (score, lost) => { const g = toInput(C.newGame(rng('c7'))); g.t = MINI.secs - 0.01; g.score = score; g.lost = lost; C.step(g, 0.02); return g; };
  assert.equal(mk(P.greatScore, 1).result, 'great'); assert.equal(mk(P.greatScore - 1, 1).result, 'done'); assert.equal(mk(0, 0).result, 'perfect');
}
// the tap targets: whole cells of the farm's coop grid, and nothing at the farmhouse
{
  assert.equal(P.pads.length, C.PADS);
  P.pads.forEach((slotIdx, pad) => { const col = slotIdx % 3, row = Math.floor(slotIdx / 3); assert.equal(padAt(col * 70 + 38, row ? 260 : 150), pad); });
  assert.equal(padAt(108, 150), -1, 'the middle column is not a coop in the chorus'); assert.equal(padAt(30, 40), -1, 'the farmhouse is not a target');
  assert.equal(padAt(5, 205), P.pads.indexOf(3)); assert.equal(padAt(210, 330), P.pads.indexOf(5));
}
// the bots: a casual player fails rarely and a good one often plays a perfect game
{
  const n = 80, res = (bot) => Array.from({ length: n }, (_, i) => playBot(bot, 'test' + i));
  const cas = res(BOTS.casual), good = res(BOTS.good);
  assert.ok(cas.filter((g) => g.result === 'fail').length / n <= 0.12, 'casual players rarely fail');
  assert.ok(cas.filter((g) => g.result === 'great' || g.result === 'perfect').length / n >= 0.7, 'casual players mostly get x1.5');
  assert.ok(good.filter((g) => g.result === 'perfect').length / n >= 0.3, 'good players often get x2');
}
console.log('chorus OK');
