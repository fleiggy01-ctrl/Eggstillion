// Rooster Chorus: the third pet game, a memory game. Coops light up and cluck in a sequence, and the player taps them back in the
// same order. Each round adds one more coop. A correct round scores more for a longer sequence and for a quick answer. A mistake
// costs a life and the round starts again at the same length (the same sequence is shown again). The game ends at 40 seconds or
// when the lives run out. No DOM here: petui.js draws it and test/chorus-sim.mjs plays it with bots (MINIS.chorus.casual).
import { MINI, MINIS } from './data.js';

const P = MINIS.chorus;
const lerp = (a, b, f) => a + (b - a) * f;
export const LEAD = 0.7;                 // seconds of quiet before a sequence is shown
export const PADS = P.pads.length;

export function newGame(rnd = Math.random) {
  const g = { t: 0, rnd, seq: [], phase: 'lead', clock: LEAD, shown: 0, lit: -1, idx: 0, inputT: 0, round: 0, score: 0, rounds: 0, best: 0, mistakes: 0, lives: P.lives, lost: 0, over: false, result: null, flash: { pad: -1, ok: true, at: -9 } };
  for (let k = 0; k < P.start; k++) g.seq.push(Math.floor(rnd() * PADS));
  g.round = g.seq.length;
  return g;
}
// how long a coop stays lit, and the dark gap after it, for a sequence of this length (shorter as the game goes on)
export function tempo(len) {
  const f = Math.min(1, Math.max(0, (len - P.start) / 8));
  return { on: lerp(P.on[0], P.on[1], f), gap: lerp(P.gap[0], P.gap[1], f) };
}
export const timeLeft = (g) => Math.max(0, MINI.secs - g.t);
// points for a round: the length of the sequence, and how fast it was tapped back (quick: 0..1)
export const roundPoints = (len, quick) => Math.round(P.pts * len * (1 + 0.5 * quick));
// the time a sequence of this length is given to be tapped back: a quick answer is worth up to +50%
export const allowed = (len) => 0.35 * len + 0.6;

export function step(g, dt) {
  const out = { show: [], right: [], wrong: null, round: null };
  if (g.over) return out;
  g.t += dt;
  if (g.phase === 'lead') {
    g.clock -= dt;
    if (g.clock <= 0) { g.phase = 'show'; g.shown = 0; g.lit = g.seq[0]; g.clock = tempo(g.seq.length).on; out.show.push(g.lit); }
  } else if (g.phase === 'show') {
    g.clock -= dt;
    if (g.clock <= 0) {
      const tp = tempo(g.seq.length);
      if (g.lit >= 0) { g.lit = -1; g.clock = tp.gap; if (g.shown + 1 >= g.seq.length) { g.phase = 'input'; g.idx = 0; g.inputT = 0; g.lit = -1; } }
      else { g.shown++; g.lit = g.seq[g.shown]; g.clock = tp.on; out.show.push(g.lit); }
    }
  } else if (g.phase === 'input') g.inputT += dt;
  if (g.t >= MINI.secs) { g.over = true; g.result = g.lost === 0 ? 'perfect' : g.score >= P.greatScore ? 'great' : 'done'; }
  return out;
}
// The player taps a coop (its index in PADS, 0..PADS-1). Only counts while the player's turn is on.
export function tapPad(g, pad) {
  if (g.over || g.phase !== 'input') return { ignored: true };
  g.flash = { pad, ok: pad === g.seq[g.idx], at: g.t };
  if (pad !== g.seq[g.idx]) {
    g.mistakes++; g.lost++; g.lives--;
    if (g.lives <= 0) { g.lives = 0; g.over = true; g.result = 'fail'; return { wrong: true, expected: g.seq[g.idx] }; }
    g.phase = 'lead'; g.clock = LEAD; g.lit = -1;    // the same sequence again
    return { wrong: true, expected: g.seq[g.idx] };
  }
  g.idx++;
  if (g.idx < g.seq.length) return { right: true };
  // the whole sequence: points, then one more coop
  const quick = Math.max(0, Math.min(1, 1 - g.inputT / allowed(g.seq.length)));
  const points = roundPoints(g.seq.length, quick);
  g.score += points; g.rounds++; g.best = Math.max(g.best, g.seq.length);
  g.seq.push(Math.floor(g.rnd() * PADS));
  g.round = g.seq.length;
  g.phase = 'lead'; g.clock = LEAD; g.lit = -1;
  return { right: true, done: true, points, quick };
}
