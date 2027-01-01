// Drawing for the two newer pet games, over the dimmed farm: Egg Drop (hens on a perch, falling eggs, the basket) and Rooster Chorus
// (the coops that light up). The game rules are in eggdrop.js and chorus.js; petui.js runs them and calls these each frame.
// label(text, x, y, colour, align, size): main.js's sharp text layer.
import { W, H, slot, themeDef, MINIS } from './data.js';
import { G } from './state.js';
import { drawHen, drawFallEgg, drawSplat, drawBasket, drawPerch, drawCoop, drawGlyph, PAD_LOOK } from './sprites.js';
import { HENS, PERCH_Y, CATCH_Y } from './eggdrop.js';
import { PADS, LEAD } from './chorus.js';

const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
const dim = (c, a) => R(c, -60, -60, W + 120, H + 140, `rgba(30,18,8,${a})`);

// ---------- Egg Drop ----------
export function drawEggDrop(c, g, time, label) {
  dim(c, 0.68);
  R(c, -60, CATCH_Y + 13, W + 120, H + 80 - CATCH_Y, 'rgba(22,40,14,.75)');   // the ground under the basket
  R(c, -60, CATCH_Y + 13, W + 120, 1, 'rgba(120,180,80,.5)');
  drawPerch(c, 4, PERCH_Y, W - 8);
  HENS.forEach((x, k) => {
    const ago = g.t - g.laid[k], laying = ago >= 0 && ago < 0.3;
    c.save();
    c.translate(x - 10, PERCH_Y - 21 - (laying ? 2 : 0));
    c.scale(2, 2);
    drawHen(c, 0, 0, { kind: k % 4, facing: k % 2 ? -1 : 1, peck: laying });
    c.restore();
  });
  let squash = 0, bad = false;
  for (const e of g.eggs) {
    if (e.state === 'fall') { drawFallEgg(c, e.x, e.y, e.kind, time + e.id); continue; }
    const age = g.t - e.at;
    if (e.state === 'splat') drawSplat(c, e.x, CATCH_Y + 15, e.kind, age);
    else if (e.state === 'caught' && age < 0.18) squash = Math.max(squash, 1 - age / 0.18);
    else if (e.state === 'bad' && age < 0.4) { bad = true; squash = 1; }
    if (e.state === 'caught' && age < 0.35) for (let k = 0; k < 4; k++) R(c, e.x + (k - 1.5) * 6 * (1 + age * 3), CATCH_Y - 4 - age * 30 - (k % 2) * 3, 1, 1, e.kind === 'gold' ? '#fff6a8' : '#ffffff');
  }
  drawBasket(c, g.basket, CATCH_Y, MINIS.egg.basketW, squash, bad);
}

// ---------- Rooster Chorus ----------
// which coop (0..PADS-1) a tap at game pixel (x, y) is on: the farm's coop cells, whole cells so the targets are big
export function padAt(x, y) {
  if (y < 92) return -1;
  const col = x < 73 ? 0 : x < 143 ? 1 : 2, row = y < 204 ? 0 : 1;
  return MINIS.chorus.pads.findIndex((s) => slot(s).col === col && slot(s).row === row);
}
export function drawChorus(c, g, time, label) {
  dim(c, 0.72);
  const th = themeDef(G.s.look.theme);
  const P = MINIS.chorus.pads;
  const wrongNow = g.flash.pad >= 0 && !g.flash.ok && g.t - g.flash.at < 0.5;
  for (let i = 0; i < PADS; i++) {
    const sl = slot(P[i]), look = PAD_LOOK[i % PAD_LOOK.length];
    const tapped = g.flash.pad === i && g.t - g.flash.at < 0.28;
    const lit = g.lit === i || (tapped && g.flash.ok), bad = tapped && !g.flash.ok;
    const shake = bad ? Math.round(Math.sin(time * 70) * 2) : 0;
    const px = sl.x - 2 + shake, py = sl.y + 2, pw = 64, ph = 92;
    if (lit) { R(c, px - 3, py - 3, pw + 6, ph + 6, look.lit + '66'); R(c, px - 1, py - 1, pw + 2, ph + 2, look.lit + 'aa'); }
    R(c, px, py, pw, ph, lit ? look.lit : bad ? '#7a1a1a' : 'rgba(16,10,6,.78)');
    R(c, px, py, pw, 3, lit ? '#ffffff' : look.base); R(c, px, py + ph - 3, pw, 3, lit ? '#ffffff' : look.base);
    R(c, px, py, 3, ph, lit ? '#ffffff' : look.base); R(c, px + pw - 3, py, 3, ph, lit ? '#ffffff' : look.base);
    if (!lit && !bad) R(c, px + 3, py + 3, pw - 6, ph - 6, look.base + '33');
    drawCoop(c, sl.sx + shake, py + 8, 1, th, {});
    drawGlyph(c, px + pw / 2 - 9, py + ph - 30, i, lit ? '#ffffff' : bad ? '#ff8a8a' : look.lit, 3);
    if (lit) { const w = Math.floor(time * 10) % 2; for (const k of [0, 1, 2]) R(c, px + 6 + k * 5 + w, py + 4 - k % 2, 2, 1, '#ffffff'); }   // a little cluck
  }
  // what to do now, and how far through the sequence
  const msg = g.phase === 'input' ? 'Your turn!' : wrongNow || (g.phase === 'lead' && !g.flash.ok && g.t - g.flash.at < LEAD + 0.5) ? 'Oops! Listen again.' : 'Watch the coops!';
  label(msg, W / 2, 84, g.phase === 'input' ? '#9affa0' : wrongNow ? '#ff9a8a' : '#ffe07a', 'center', 13);
  const n = g.seq.length, gap = Math.min(9, 190 / n), x0 = W / 2 - (n - 1) * gap / 2;
  const done = g.phase === 'input' ? g.idx : g.phase === 'show' ? g.shown + (g.lit >= 0 ? 1 : 0) : 0;
  for (let k = 0; k < n; k++) R(c, x0 + k * gap - 2, 93, 5, 5, k < done ? (g.phase === 'input' ? '#9affa0' : '#ffe07a') : 'rgba(255,255,255,.3)');
}
