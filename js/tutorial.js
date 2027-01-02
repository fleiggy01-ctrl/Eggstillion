// Guided first few minutes (ported from Spudillion): a bouncing arrow and a short tip for each step.
// Steps advance on their own when the player does the thing. G.s.tut: 0..5, then 99 when done.
import { G, save, coopUpgradeCost, houseUpgradeCost, coopFull } from './state.js';
import { HOUSE_BOX, HOUSE_UPG, slot } from './data.js';
import { fmt } from './util.js';

const $ = (id) => document.getElementById(id);
// Where a point of the farm is on screen (set by main.js, which knows the canvas scale).
let farmPoint = null;
export function setFarmPoint(fn) { farmPoint = fn; }
const house = () => ({ farm: [HOUSE_BOX.x + HOUSE_BOX.w / 2, HOUSE_BOX.y + 10] });
const coop1 = () => ({ farm: [slot(0).sx + 24, slot(0).y + 8] });
const capCost = () => coopUpgradeCost('cap', 0, 0);
const batchCost = () => houseUpgradeCost(HOUSE_UPG.find((u) => u.id === 'batch'), 0);
// Not enough cash yet: hatch and collect (pointing at whichever has something to do), then come back to the tab.
function short(s, open, cost, tab, enough, need) {
  if (s.cash >= cost) return open === tab ? null : { text: enough, target: `#tabs [data-tab="${tab}"]` };
  const text = need(fmt(cost));
  if (open) return { text, target: '#sheetclose' };
  return { text, target: s.coops[0].eggs >= 1 || coopFull(0) ? coop1 : house };
}
// target: CSS selector or { farm: [x, y] } in game pixels. done(s, open): has the player done it?
// wait(s, open): while the step can't be done yet (not enough cash), a different tip and target.
const STEPS = [
  { text: 'Tap the farmhouse to hatch chickens!', target: house, done: (s) => s.hatched >= 2 },
  { text: 'Your hens lay eggs in the coop. Tap the coop to collect them!', target: coop1, done: (s) => s.taps >= 1,
    wait: (s, open) => (open ? { text: 'Close this panel to see your farm.', target: '#sheetclose' } : s.coops[0].eggs >= 1 ? null : { text: 'Your hens are laying. Hatch more chickens while you wait.', target: house }) },
  { text: 'You earned cash! Open Coops.', target: '#tabs [data-tab="coops"]', done: (s, open) => open === 'coops' || s.coops[0].cap > 0 },
  { text: 'Buy Coop Space so Coop 1 holds more chickens.', target: '[data-coop="0"] [data-upg="cap"]', done: (s) => s.coops[0].cap > 0,
    // the first eggs are often a few coins short: say how much is needed, and point back at the coop
    wait: (s, open) => short(s, open, capCost(), 'coops', 'You have enough! Open Coops and buy Coop Space.', (c) => `Hatch chickens and collect eggs until you have ${c} cash, then buy Coop Space.`) },
  { text: 'Now open House.', target: '#tabs [data-tab="house"]', done: (s, open) => open === 'house' || (s.hu.batch || 0) > 0 },
  { text: 'Buy Bigger Clutch to hatch more chickens with every tap.', target: '[data-hu="batch"] .buy', done: (s) => (s.hu.batch || 0) > 0,
    wait: (s, open) => short(s, open, batchCost(), 'house', 'You have enough! Open House and buy Bigger Clutch.', (c) => `Hatch chickens and collect eggs until you have ${c} cash, then buy Bigger Clutch.`) },
];
export const tutorialActive = () => G.s.tut < STEPS.length;
let el = null, finished = null;
export function onTutorialDone(fn) { finished = fn; }
function skip() { G.s.tut = 99; save(); if (el) el.remove(); el = null; }

// openTab: the tab whose panel is open (or null). Call a few times a second.
export function tickTutorial(openTab) {
  if (!tutorialActive()) {
    if (G.s.tut < 99) { G.s.tut = 99; if (!('tut' in G.s.journey.at)) G.s.journey.at.tut = -1; save(); }   // (finished before the farming story existed: no time to record)   // finished by playing (or saved that way by an older build): 99 is what the rest of the game checks
    if (el) { el.remove(); el = null; }
    return;
  }
  const step = STEPS[G.s.tut];
  if (step.done(G.s, openTab)) {
    G.s.tut++;
    if (!tutorialActive()) G.s.tut = 99;
    save();
    if (!tutorialActive()) { if (el) el.remove(); el = null; if (finished) finished(); return; }
    return tickTutorial(openTab);
  }
  // hidden behind the title, the rooster screen and popups
  if (!$('title').classList.contains('hide') || !$('modal').hidden || document.querySelector('.fullscreen') || $('petpanel').classList.contains('open') || $('copanel').classList.contains('open') || $('showpanel').classList.contains('open')) { if (el) el.hidden = true; return; }   // and the Pets and Collective panels
  const now = (step.wait && step.wait(G.s, openTab)) || step;
  let target = typeof now.target === 'function' ? now.target() : now.target;
  // a point on the farm while a panel covers it: point at the panel's close button instead
  if (target.farm && openTab) target = '#sheetclose';
  let r;
  if (target.farm) {
    if (!farmPoint) return;
    const p = farmPoint(target.farm[0], target.farm[1]);
    r = { left: p.x - 10, top: p.y, width: 20, height: 10, bottom: p.y + 10 };
  } else {
    const t = document.querySelector(target);
    // a target inside a closed panel, or scrolled out of sight: point at nothing until it's visible
    if (!t || !t.offsetParent) { if (el) el.hidden = true; return; }
    r = t.getBoundingClientRect();
    if (!t.closest('#tabs') && !t.closest('#sheet header')) {
      const body = $('sheetbody').getBoundingClientRect();
      if (r.bottom < body.top + 4 || r.top > body.bottom - 4) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'tut';
    el.innerHTML = '<div class="tutbubble"><span></span><button type="button" class="tutskip">Skip</button></div><div class="tutarrow"></div>';
    el.querySelector('.tutskip').onclick = skip;
    $('app').appendChild(el);
  }
  el.hidden = false;
  el.querySelector('span').textContent = now.text;
  const app = $('app').getBoundingClientRect();
  const cx = r.left + r.width / 2 - app.left, top = r.top - app.top;
  const arrow = el.querySelector('.tutarrow'), bubble = el.querySelector('.tutbubble');
  // the arrow points down at the target; the tip sits above it, or below if there's no room
  const above = top > 150;
  arrow.style.left = `${Math.round(cx - 12)}px`;
  arrow.classList.toggle('up', !above);
  if (above) {
    arrow.style.top = `${Math.round(top - 30)}px`;
    bubble.style.top = `${Math.round(top - 30 - bubble.offsetHeight - 6)}px`;
  } else {
    arrow.style.top = `${Math.round(r.bottom - app.top + 4)}px`;
    bubble.style.top = `${Math.round(r.bottom - app.top + 34)}px`;
  }
}
