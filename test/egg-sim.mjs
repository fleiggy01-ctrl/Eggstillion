// Plays Egg Drop with bots to find a casual player's usual score. MINIS.egg.casual in data.js is set from the "casual" line;
// MINIS.egg.greatScore (half of 1.5x casual) gives 1.5x XP and a perfect game (no lives lost) 2x. Usage: node test/egg-sim.mjs [games per bot]
import { MINIS } from '../js/data.js';
import { newGame, step, moveTo, CATCH_Y } from '../js/eggdrop.js';
import { rng } from '../js/util.js';

// react: seconds to notice a new egg; speed: how fast the finger drags (px/s); aim: the finger is within +-aim px of the egg;
// care: chance of stepping aside for a rotten egg; lapse: chance, each second, of looking away for a moment
export const BOTS = {
  casual: { react: 0.4, speed: 240, aim: 9, care: 0.85, lapse: 0.07 },
  good: { react: 0.3, speed: 320, aim: 7, care: 0.93, lapse: 0.04 },
  expert: { react: 0.2, speed: 420, aim: 4, care: 0.99, lapse: 0.01 },
};
export function playBot(bot, seed) {
  const r = rng('egg' + seed), g = newGame(r), dt = 1 / 60;
  let finger = g.basket, busy = 0, want = g.basket;
  const seen = new Map(), offs = new Map(), dodges = new Map();
  while (!g.over) {
    step(g, dt);
    if (r() < bot.lapse * dt) busy = Math.max(busy, g.t + 0.5 + r() * 0.6);
    if (g.t >= busy) {
      for (const e of g.eggs) if (e.state === 'fall' && !seen.has(e.id)) { seen.set(e.id, g.t + bot.react * (0.7 + 0.6 * r())); offs.set(e.id, (r() * 2 - 1) * bot.aim); dodges.set(e.id, r() < bot.care); }
      const known = g.eggs.filter((e) => e.state === 'fall' && seen.get(e.id) <= g.t);
      const eta = (e) => (CATCH_Y - e.y) / e.speed;
      const good = known.filter((e) => e.kind !== 'rotten').sort((a, b) => eta(a) - eta(b))[0];
      const rot = known.filter((e) => e.kind === 'rotten' && dodges.get(e.id));
      if (good) {
        want = good.x + offs.get(good.id);
        // a rotten egg lands on that spot before the good one: wait to one side until it has passed
        const bad = rot.find((e) => eta(e) < eta(good) + 0.05 && Math.abs(e.x - want) < 24 && eta(e) > -0.05);
        if (bad) want = bad.x + (bad.x > 108 ? -34 : 34);
      } else {
        const bad = rot.find((e) => Math.abs(e.x - finger) < 26 && eta(e) < 0.6);
        if (bad) want = bad.x + (bad.x > 108 ? -34 : 34);
      }
    }
    if (g.t >= busy || true) { const d = want - finger, mv = bot.speed * dt; finger = Math.abs(d) <= mv ? want : finger + Math.sign(d) * mv; moveTo(g, finger); }
  }
  return g;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const n = +(process.argv[2] || 300), P = MINIS.egg;
  const res = {};
  for (const [name, bot] of Object.entries(BOTS)) {
    const games = Array.from({ length: n }, (_, i) => playBot(bot, name + i));
    const mean = games.reduce((a, g) => a + g.score, 0) / n;
    res[name] = mean;
    const rate = (f) => (games.filter(f).length / n * 100).toFixed(0);
    console.log(`${name.padEnd(7)} score ${mean.toFixed(0).padStart(5)}  caught ${(games.reduce((a, g) => a + g.caught, 0) / n).toFixed(1)}  missed ${(games.reduce((a, g) => a + g.missed, 0) / n).toFixed(1)}  rotten caught ${(games.reduce((a, g) => a + g.bad, 0) / n).toFixed(1)}  x1.5 (${P.greatScore} points) ${rate((g) => g.result === 'great' || g.result === 'perfect')}%  x2 ${rate((g) => g.result === 'perfect')}%  failed ${rate((g) => g.result === 'fail')}%`);
  }
  console.log(`casual score: ${Math.round(res.casual)} (MINIS.egg.casual is ${P.casual}; greatScore should be ${Math.round(res.casual * 0.75)})`);
}
