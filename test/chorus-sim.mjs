// Plays Rooster Chorus with bots to find a casual player's usual score. MINIS.chorus.casual in data.js is set from the "casual"
// line; MINIS.chorus.greatScore (half of 1.5x casual) gives 1.5x XP and a perfect game (no mistakes) 2x. Usage: node test/chorus-sim.mjs [games per bot]
import { MINIS } from '../js/data.js';
import { newGame, step, tapPad, PADS } from '../js/chorus.js';
import { rng } from '../js/util.js';

// slip: the chance of a wrong tap in a sequence of 2 coops; it grows by `grow` for each extra coop (memory fades);
// tap: seconds between taps (people tap back at their own pace)
export const BOTS = {
  casual: { slip: 0.025, grow: 0.03, tap: 0.55 },
  good: { slip: 0.008, grow: 0.014, tap: 0.4 },
  expert: { slip: 0.002, grow: 0.006, tap: 0.3 },
};
export function playBot(bot, seed) {
  const r = rng('chorus' + seed), g = newGame(r), dt = 1 / 60;
  let wait = 0;
  while (!g.over) {
    step(g, dt);
    if (g.phase !== 'input') { wait = bot.tap * 1.3; continue; }
    wait -= dt;
    if (wait > 0) continue;
    wait = bot.tap * (0.7 + 0.6 * r());
    const slip = Math.min(0.9, bot.slip + bot.grow * (g.seq.length - MINIS.chorus.start)) / g.seq.length * 1.6;
    const want = g.seq[g.idx];
    tapPad(g, r() < slip ? (want + 1 + Math.floor(r() * (PADS - 1))) % PADS : want);
  }
  return g;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv[2] || 300), P = MINIS.chorus;
  const res = {};
  for (const [name, bot] of Object.entries(BOTS)) {
    const games = Array.from({ length: n }, (_, i) => playBot(bot, name + i));
    const mean = games.reduce((a, g) => a + g.score, 0) / n;
    res[name] = mean;
    const rate = (f) => (games.filter(f).length / n * 100).toFixed(0);
    console.log(`${name.padEnd(7)} score ${mean.toFixed(0).padStart(5)}  rounds ${(games.reduce((a, g) => a + g.rounds, 0) / n).toFixed(1)}  mistakes ${(games.reduce((a, g) => a + g.mistakes, 0) / n).toFixed(1)}  x1.5 (${P.greatScore} points) ${rate((g) => g.result === 'great' || g.result === 'perfect')}%  x2 ${rate((g) => g.result === 'perfect')}%  failed ${rate((g) => g.result === 'fail')}%`);
  }
  console.log(`casual score: ${Math.round(res.casual)} (MINIS.chorus.casual is ${P.casual}; greatScore should be ${Math.round(res.casual * 0.75)})`);
}
