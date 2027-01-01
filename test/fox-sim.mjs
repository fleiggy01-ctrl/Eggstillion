// Plays Fox Watch with bots to find a casual player's usual score. MINIS.fox.casual in data.js is set from the
// "casual" line; MINIS.fox.greatScore (half of 1.5x casual) gives 1.5x XP and a perfect game 2x. Usage: node test/fox-sim.mjs [games per bot]
import { MINIS } from '../js/data.js';
import { newGame, step, tapAt, activeFoxes, foxAt } from '../js/foxgame.js';
import { rng } from '../js/util.js';

// react: seconds to notice a fox; move: seconds to get a finger there; aim: share of taps that land;
// lapse: chance, each second, of looking away for a moment
export const BOTS = {
  casual: { react: 0.5, move: 0.32, aim: 0.85, lapse: 0.08 },
  good: { react: 0.36, move: 0.25, aim: 0.92, lapse: 0.04 },
  expert: { react: 0.26, move: 0.18, aim: 0.96, lapse: 0.02 },
};
export function playBot(bot, seed, coops = [0, 1, 2, 3, 4, 5]) {
  const r = rng('fox' + seed), g = newGame(coops, r), dt = 1 / 60;
  let busy = 0;
  const seen = new Map();
  while (!g.over) {
    step(g, dt);
    if (r() < bot.lapse * dt) busy = Math.max(busy, g.t + 0.6 + r() * 0.6);
    if (g.t < busy) continue;
    // foxes come in from off screen: they can be seen once they're on the farm
    for (const f of activeFoxes(g)) { const p = foxAt(g, f); if (!seen.has(f.id) && p.x > 0 && p.x < 216) seen.set(f.id, g.t + Math.max(0.12, bot.react * (0.7 + 0.6 * r()))); }
    const f = activeFoxes(g).filter((x) => seen.has(x.id) && seen.get(x.id) <= g.t).sort((a, b) => (a.born + a.life) - (b.born + b.life))[0];
    if (!f) continue;
    const move = bot.move * (0.7 + 0.6 * r());
    busy = g.t + move;
    let left = move;
    while (left > 0 && !g.over) { step(g, Math.min(dt, left)); left -= dt; }
    if (g.over) break;
    if (f.hit || f.gone) continue;
    // the finger aims where the fox is now (it moved while the finger travelled), so a slow hand lags behind
    const p = foxAt(g, f), lag = move * f.speed * 0.15, off = r() < bot.aim ? 4 : 20;
    tapAt(g, p.x - lag * Math.sign(p.face || 0) + (r() - 0.5) * off, p.y - 3 + (r() - 0.5) * off);
  }
  return g;
}
const n = +(process.argv[2] || 300);
if (import.meta.url === `file://${process.argv[1]}`) {
  const res = {};
  for (const [name, bot] of Object.entries(BOTS)) {
    const games = Array.from({ length: n }, (_, i) => playBot(bot, name + i));
    const mean = games.reduce((a, g) => a + g.score, 0) / n;
    const fails = games.filter((g) => g.result === 'fail').length / n;
    res[name] = mean;
    console.log(`${name.padEnd(7)} score ${mean.toFixed(0).padStart(5)}  hits ${(games.reduce((a, g) => a + g.hits, 0) / n).toFixed(1)}  escaped ${(games.reduce((a, g) => a + g.escaped, 0) / n).toFixed(1)}  failed ${(fails * 100).toFixed(0)}%`);
  }
  const great = MINIS.fox.greatScore;
  for (const name of Object.keys(BOTS)) {
    const games = Array.from({ length: n }, (_, i) => playBot(BOTS[name], 'g' + name + i));
    console.log(`${name.padEnd(7)} x1.5 XP (${great} points) in ${(games.filter((g) => g.result === 'great' || g.result === 'perfect').length / n * 100).toFixed(0)}% of games, x2 XP (perfect) in ${(games.filter((g) => g.result === 'perfect').length / n * 100).toFixed(0)}%, failed ${(games.filter((g) => g.result === 'fail').length / n * 100).toFixed(0)}%`);
  }
  // with one coop, foxes all go the same way: a little easier
  const one = Array.from({ length: n }, (_, i) => playBot(BOTS.casual, 'one' + i, [0]));
  console.log(`casual, one coop: score ${(one.reduce((a, g) => a + g.score, 0) / n).toFixed(0)}, failed ${(one.filter((g) => g.result === 'fail').length / n * 100).toFixed(0)}%`);
  console.log(`casual score: ${Math.round(res.casual)} (MINIS.fox.casual is ${MINIS.fox.casual})`);
}
