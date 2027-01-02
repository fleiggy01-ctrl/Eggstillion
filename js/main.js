// Boot, game loop, canvas rendering and input.
import { techShown, techName, GAME, BUILD, WHATS_NEW, VISITOR, eventNow, houseParts, W, H, LANE1, HOUSE_BOX, DOOR, HOME, MAX_COOPS, slot, route, themeDef, itemOf, coopTier, houseTier, farmName, FARM_ADJ, FARM_NOUN, TAP_COINS_PER_DAY, TAP_COIN_CASH_MIN } from './data.js';
import { t, pickLang, setNames, setMapWords, startTranslating, collectKeys, currentLang } from './i18n.js';
import { gameNames } from './names.js';
import {
  G, on, load, save, tick, tapHouse, tapCoop, nextOpenCoop, coopFull, ownedCount,
  keepPets, isMythical, ensureDaily, today, applyOffline, markAway, canBuyAnything, nextFarmCost, allFarmsOwned, creditVisitor, calReady, adsLeftToday, OFFLINE_CAP_SEC,
} from './state.js';
import { BREED_IDS, breedInfo, HOUSE_UPG, MILESTONES, milestoneCoins } from './data.js';
import { renderBg, drawRooster, drawHen, drawEgg, drawCoin, drawCoop, drawHouse, drawSheep, drawPetAt, ico } from './sprites.js';
import { initTabs, updateHud, toast, modal, askBuyCoop, openSettings, openStore, toggleMute, updateMuteButton, buildIntro, closeSheet, backPressed, releaseModals, openTab, applyContrast, applyTextSize, openTabName, choice, techOf, techLvlOf } from './ui.js';
import { initCloud, uploadNow } from './cloud.js';
import { scheduleReminders, cancelReminders } from './notify.js';
import { tickTutorial, onTutorialDone, tutorialActive, setFarmPoint } from './tutorial.js';
import { celebrate, trophy, countUp } from './fx.js';
import { sfx, ambient, unlockAudio, suspendAudio, resumeAudio } from './audio.js';
import { submitScore } from './leaderboard.js';
import { initShop, initAds, adsEnabled, watchAd } from './shop.js';
import { logoCanvas, signCanvas, buttonCanvas, creditCanvas } from './pixelfont.js';
import { startTitle, stopTitle } from './title.js';
import { isNative, isIOS, initNative, buzz, askForReview } from './native.js';
import { fmt, fmtTime, clamp, dayKey } from './util.js';
import { dayPhase, houseLights, drawDayNight } from './daynight.js';

const $ = (id) => document.getElementById(id);
import { initCollective, coTick, endVisit, coPanelOpen, toggle as toggleCo } from './coui.js';
import { initPets, miniActive, quitMini, stepMini, tapMini, dragMini, releaseMini, drawMini, petPanelOpen, togglePets } from './petui.js';
import { myName } from './collective.js';
import { initShow, showTick, showPanelOpen, toggleShow } from './showui.js';
const canvas = $('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

// ---------- visual state (not saved) ----------
const walkers = [];           // chickens walking from the farmhouse to a coop
const floaters = [];
const pops = [];              // little eggs and coins that jump
const fx = Array.from({ length: 40 }, (_, i) => ({ x: (i * 37) % 360, y: (i * 53) % 330, s: 0.4 + ((i * 7) % 10) / 10, p: i }));
let bg = null, bgTheme = '';
const view = { w: W, h: H, ox: 0, oy: 0 };   // canvas is wider than the 192px game area on wide screens; the extra is scenery

// Wild chickens and sheep wander the grassy edges. Purely for atmosphere; tap one for a sound.
const zones = () => ({
  yard: { x: 156, y: 56, w: Math.max(30, W + view.ox - 12 - 156), h: 30 },     // right of the farmhouse
  south: { x: 12 - view.ox + 4, y: H - 28, w: W + 2 * view.ox - 40, h: 16 },     // below the coops, full width
});
const critters = [
  { type: 'sheep', zone: 'yard', x: 150, y: 66 }, { type: 'sheep', zone: 'south', x: 40, y: 280 },
  { type: 'hen', zone: 'yard', x: 168, y: 74, kind: 1 }, { type: 'hen', zone: 'south', x: 110, y: 282, kind: 3 },
  { type: 'hen', zone: 'south', x: 150, y: 284, kind: 1 }, { type: 'hen', zone: 'south', x: 80, y: 281, kind: 2 },
].map((c, i) => ({ ...c, tx: c.x, ty: c.y, wait: 0.5 + i * 0.7, facing: i % 2 ? -1 : 1, graze: false, id: i }));
const critterBox = (c) => (c.type === 'sheep' ? { w: 16, h: 11 } : { w: 10, h: 10 });
function updateCritters(dt) {
  for (const c of critters) {
    const z = zones()[c.zone], bx = critterBox(c);
    if (c.wait > 0) { c.wait -= dt; if (c.wait <= 0) { c.graze = false; c.tx = z.x + Math.random() * (z.w - bx.w); c.ty = z.y + Math.random() * (z.h - bx.h); } continue; }
    const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), sp = (c.type === 'sheep' ? 7 : 13) * dt;
    if (d <= sp) { c.x = c.tx; c.y = c.ty; c.wait = 1.5 + Math.random() * 4; c.graze = true; }
    else { c.x += (dx / d) * sp; c.y += (dy / d) * sp; if (Math.abs(dx) > 0.5) c.facing = dx > 0 ? 1 : -1; }
  }
}
function drawCritters() {
  for (const c of [...critters].sort((a, b) => a.y - b.y)) {
    const moving = c.wait <= 0;
    if (c.type === 'sheep') drawSheep(ctx, c.x, c.y, { t: time, walk: moving, graze: c.graze, facing: c.facing });
    else drawHen(ctx, c.x, c.y, { kind: c.kind, t: time + c.id, walk: moving, facing: c.facing, peck: c.graze && Math.sin(time * 4 + c.id) > 0.3 });
  }
}
// The pet wanders the open path below the farmhouse, stops to sniff around,
// and hops when tapped. While a pet game runs, petui.js draws it on the farm instead.
const PET_ZONES = () => ({ lane: { x0: 10, x1: W - 10, y0: LANE1 - 4, y1: LANE1 + 6 } });
const pw = { zone: 'lane', x: 60, y: LANE1 + 2, tx: 60, ty: LANE1 + 2, face: 1, wait: 1, walk: false, hop: 0 };
function updatePet(dt) {
  pw.hop = Math.max(0, pw.hop - dt);
  if (!pw.walk) {
    pw.wait -= dt;
    if (pw.wait > 0) return;
    const z = PET_ZONES()[pw.zone];
    pw.tx = Math.min(z.x1, Math.max(z.x0, pw.x + (Math.random() - 0.5) * 100)); pw.ty = z.y0 + Math.random() * (z.y1 - z.y0); pw.walk = true;
    return;
  }
  const dx = pw.tx - pw.x, dy = pw.ty - pw.y, d = Math.hypot(dx, dy), step = 16 * dt;
  if (d <= step) { pw.x = pw.tx; pw.y = pw.ty; pw.walk = false; pw.wait = 1.5 + Math.random() * 4; }
  else { pw.x += (dx / d) * step; pw.y += (dy / d) * step; if (Math.abs(dx) > 0.5) pw.face = dx > 0 ? 1 : -1; }
}
function drawWanderingPet() {
  if (!G.s.look.pet || G.s.look.pet === 'none' || (miniActive() && !G.visit)) return;
  const hop = pw.hop > 0 ? Math.max(0, Math.round(Math.sin((0.5 - pw.hop) * Math.PI * 2) * 3)) : 0;
  drawPetAt(ctx, G.s.look.pet, pw.x, pw.y - hop, time * 1.6, pw.face, !pw.walk, isMythical(G.s.look.pet));
}
let time = 0, crowT = 0, ambientT = 5;

// A hot-air balloon drifts across the farm every 8-15 minutes of play. Tap it for 2 minutes of earnings.
let balloon = null, balloonT = 0;
const nextBalloon = () => VISITOR.every[0] + Math.random() * (VISITOR.every[1] - VISITOR.every[0]);
function updateBalloon(dt, playing) {
  if (balloon) {
    balloon.x += balloon.vx * dt;
    balloon.y = balloon.y0 + Math.sin(time * 1.3) * 3;
    if (balloon.x < -30 || balloon.x > W + 30) balloon = null;
    return;
  }
  if (!playing || tutorialActive()) return;
  if (!balloonT) balloonT = nextBalloon();
  if (window.__egg && window.__egg.balloon) { window.__egg.balloon = 0; balloonT = 0.001; } // for testing: window.__egg.balloon = 1
  balloonT -= dt;
  if (balloonT <= 0) {
    balloonT = nextBalloon();
    const right = Math.random() < 0.5, dist = W + 50;
    balloon = { x: right ? -20 : W + 20, vx: (right ? 1 : -1) * dist / VISITOR.cross, y0: 82, y: 82 };
  }
}
function drawBalloon() {
  if (!balloon) return;
  const bx = Math.round(balloon.x), by = Math.round(balloon.y), R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(bx + x, by + y, w, h); };
  // envelope: a round balloon in red and yellow stripes with a dark outline
  for (let dy = -9; dy <= 3; dy++) {
    const hw = Math.round(6.5 * Math.sqrt(Math.max(0, 1 - ((dy + 3) / 6.8) ** 2)));
    if (!hw) continue;
    R(-hw - 1, dy, hw * 2 + 2, 1, '#2a1a10');
    for (let x = -hw; x < hw; x++) R(x, dy, 1, 1, ((x + 20) >> 1) % 2 ? '#ffd84a' : '#e0402a');
  }
  R(-2, -8, 2, 2, 'rgba(255,255,255,.7)');
  // ropes and the basket
  R(-3, 4, 1, 4, '#5a3a18'); R(2, 4, 1, 4, '#5a3a18');
  R(-4, 8, 8, 4, '#2a1a10'); R(-3, 8, 6, 3, '#b8862e'); R(-3, 8, 6, 1, '#deae4c');
}

// Saving up with nothing to buy for 3 minutes: say how long the next farm will take, once per farm.
// The playtest bots (test/playtest.mjs) show these waits on later farms.
const stuck = { farm: -1, idle: 0, check: 0, told: false };
function stuckCheck(dt) {
  const s = G.s;
  if (tutorialActive() || allFarmsOwned()) return;
  if (stuck.farm !== s.farms) { stuck.farm = s.farms; stuck.idle = 0; stuck.told = false; }
  stuck.check -= dt;
  if (stuck.check > 0 || stuck.told) return;
  stuck.check = 1;
  stuck.idle = canBuyAnything() ? 0 : stuck.idle + 1;
  if (stuck.idle < 180 || !(G.st.cashRate > 0)) return;
  stuck.told = true;
  const eta = Math.max(60, (nextFarmCost() - s.cash) / G.st.cashRate);
  toast(eta > 3600
    ? `Saving up? The next farm is about ${fmtTime(eta)} away. Your hens keep laying while you're away, so it's a good time for a break.`
    : `Saving up? The next farm is about ${fmtTime(eta)} away. Tap your coops for golden eggs: their skill coins make every farm faster.`, 'farm', { tip: true });
}

// Each hen keeps its colour for life: the one that walks out of the farmhouse is the one that joins the pen.
// flocks[i][k] is the colour (0..3) of the k-th hen in coop i. Hens already there from a saved game get a fixed colour.
const flocks = Array.from({ length: MAX_COOPS }, () => []);
const defaultKind = (i, k) => (k * 7 + i * 3) % 4;
function flockKind(i, k) {
  const f = flocks[i];
  while (f.length <= k) f.push(defaultKind(i, f.length));
  return f[k];
}

const walkersTo = (i) => walkers.reduce((a, w) => a + (w.coop === i ? 1 : 0), 0);

// Text drawn on the farm goes through the translator too (cached: labels are redrawn every frame).
const tcache = new Map();
const tt = (s) => { let v = tcache.get(s); if (v === undefined) { if (tcache.size > 400) tcache.clear(); v = t(s); tcache.set(s, v); } return v; };
// vis: belongs to the member's farm being visited (animal pats). Each farm only shows its own floating text,
// so your own farm's "+$" and crows stay off the farm you are visiting.
function floater(x, y, text, color = '#fff', life = 0.9, vis = false) { floaters.push({ x, y, text: tt(text), color, life, max: life, vis }); }
function popEggs(x, y, n, gold) {
  for (let i = 0; i < n; i++) pops.push({ x, y, vx: (Math.random() - 0.5) * 50, vy: -40 - Math.random() * 40, life: 0.7, kind: gold ? 'gold' : 'egg' });
}

// ---------- events from the rules layer ----------
on((type, d) => {
  if (type === 'savefail') { toast("The game could not save. Your phone's storage may be full: free up some space so your farm is kept."); return; }
  if (type === 'hatch') {
    crowT = 0.5;
    if (!G.visit) sfx.crow();
    const flock = flocks[d.coop], before = G.s.coops[d.coop].chickens - d.n;
    while (flock.length < before) flock.push(defaultKind(d.coop, flock.length));
    flock.length = before;   // anything beyond the hens already in the pen belongs to the new arrivals
    for (let k = 0; k < d.n; k++) {
      const kind = Math.floor(Math.random() * 4);
      flock.push(kind);
      const jx = (Math.random() - 0.5) * 14, jy = (Math.random() - 0.5) * 8;
      // a Heritage Breed walks out in its own colours (and then lives in the pen among the others, see drawBreedHens)
      walkers.push({ coop: d.coop, pts: route(d.coop, jx, jy), seg: 0, x: DOOR.x, y: DOOR.y, delay: k * 0.25, kind: (d.breeds && d.breeds[k]) || kind, facing: 1 });
    }
    floater(HOME.x + 8, HOME.y - 8, 'Cock-a-doodle-doo!', '#ffd84a', 1.3);
  } else if (type === 'breed') {
    if (G.visit) return;
    const b = breedInfo(d.id);
    sfx.golden(); save();
    toast(d.dup ? `A ${b.name} hatched again! +${d.coins} skill coins` : `A rare ${b.name} hatched! See it in Me > Breeds.`, 'hen');
  } else if (type === 'showtask') {
    toast(`Show task done: +${d.task.pts} Rosettes`, 'ribbon');
  } else if (type === 'coopfull') {
    if (!G.visit) sfx.full();
    // the bar under the farm shows "Coop N is full!" with a button, so no extra pop-up (no duplicate messages)
    updateHud(); shakeAlert();
  } else if (type === 'autoadvance') {
    toast(`Coop ${d.from + 1} is full. Moving on to Coop ${d.to + 1}.`);
  } else if (type === 'collect') {
    const s = slot(d.coop);
    floater(s.sx + 24, s.y + 14, `+$${fmt(d.cash)}`, '#8fe070', 1.2);
    popEggs(s.sx + 24, s.y + 24, Math.min(5, d.n), false);
    if (!d.auto && !G.visit) sfx.collect();
    if (d.golden) {
      shakeT = 0.22;
      for (let k = 0; k < 8; k++) pops.push({ x: s.sx + 24 + (Math.random() - 0.5) * 20, y: s.y + 14 + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 20, life: 0.6, kind: 'spark' });
      popEggs(s.sx + 24, s.y + 20, 1, true);
      floater(s.sx + 24, s.y - 2, `+${d.golden} coins`, '#ffd84a', 1.6);
      toast(`Golden egg! +${d.golden} coins for the Skill Tree`);
      if (!G.visit) sfx.golden(); save();
    } else if (d.goldenCash) {
      // today's golden-egg Skill Coins are all found: the egg pays cash instead (said once a day)
      shakeT = 0.22;
      for (let k = 0; k < 8; k++) pops.push({ x: s.sx + 24 + (Math.random() - 0.5) * 20, y: s.y + 14 + (Math.random() - 0.5) * 14, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 20, life: 0.6, kind: 'spark' });
      floater(s.sx + 24, s.y - 2, `+$${fmt(d.goldenCash)}`, '#ffd84a', 1.6);
      if (!G.s.tapCoins.told) { G.s.tapCoins.told = true; toast(`Golden egg! You found today's ${TAP_COINS_PER_DAY} golden-egg coins, so golden eggs pay ${TAP_COIN_CASH_MIN} minutes of earnings until tomorrow.`); }
      if (!G.visit) sfx.golden(); save();
    }
  } else if (type === 'newcoop') {
    sfx.unlock(); save();
    celebrate('small', 'New coop!');
    toast(`Coop ${d.coop + 1} built! Select it below to send chickens there.`);
  } else if (type === 'newfarm') {
    walkers.length = 0;
    flocks.forEach((f) => { f.length = 0; });
    sfx.unlock(); save();
    // confetti and a banner first, then the details
    const mile = d.mile && d.mile.first ? d.mile : null;   // a milestone farm reached for the first time: a bigger celebration and a trophy
    celebrate('big', mile ? `Milestone farm ${mile.farm}!` : 'New farm!');
    setTimeout(() => modal(`<h3>Welcome to ${farmName(d.farms)}!</h3><p>${d.coops > 1 ? `You bought farm #${d.farms + 1}. You start over with ${d.coops} coops already built.` : `You bought farm #${d.farms + 1}. You start over with one coop.`}</p>` +
      (d.auto && d.auto.length ? `<p>${d.auto.length > 1 ? `Your ${itemName('autohatch')} and ${itemName('autocollect')} came with you.` : `Your ${itemName(d.auto[0])} came with you.`}</p>` : '') +
      `<p>Every egg pays <b>x${G.st.farmMult.toFixed(2)}</b> now, and you earned <b>+${d.coins} coins</b>.</p>` +
      (mile ? `<p>${ico('ranks')} <b>Milestone farm ${mile.farm}!</b> You earned <b>+${mile.coins} coins</b> and <b>+${MILESTONES.value * 100}% egg value</b> for good.</p>` : '') +
      (d.reward ? `<p>New look unlocked: <b>${itemOf(d.reward.slot, d.reward.id).name}</b>. Find it in the Me tab.</p>` : '') +
      (d.feathers ? `<p>You also found ${ico('feather')} <b>${d.feathers}</b> Golden Feather${d.feathers === 1 ? '' : 's'}.</p>` : ''), 'Cluck yeah!',
      // a happy moment: reaching farm 3 or farm 10 may bring up Google Play's rating box (at most every 120 days)
      () => { if (d.farms === 2 || d.farms === 9) askForReview(); }), 1300);
    if (mile) trophy(`Milestone farm ${mile.farm}`, `+${mile.coins} coins · +${MILESTONES.value * 100}% egg value`, () => openTab('me', { view: 'ach' }));
  } else if (type === 'newgen') {
    walkers.length = 0;
    flocks.forEach((f) => { f.length = 0; });
    sfx.unlock(); save();
    celebrate('big', 'New generation!');
    setTimeout(() => modal(`<h3>Generation ${d.gen} begins!</h3><p>Your rooster hands the farms down to its chick. You start again from farm 1.</p>` +
      `<p>Every egg pays <b>x${d.mult.toFixed(2)}</b> now, and you earned ${ico('feather')} <b>${d.feathers}</b> Golden Feathers. Spend them in the Generation tree, in the Farms tab.</p>` +
      (d.looks.length ? `<p>New look${d.looks.length === 1 ? '' : 's'} unlocked: ${d.looks.map((l) => `<b>${itemOf(l.slot, l.id).name}</b>`).join(' and ')}. Find ${d.looks.length === 1 ? 'it' : 'them'} in the Me tab.</p>` : ''), 'Cluck yeah!'), 1300);
  } else if (type === 'achievement') {
    sfx.unlock(); save();
    // a gold trophy card slides down from the top; tap it to see the achievements
    const r = d.a.reward;
    if (r.slot === 'pet' && (G.s.petsKept || []).includes(r.id)) return;   // a pet the player already had (the kitten came with farm 2 before): no trophy for a pet they own
    if (r.slot === 'pet') petTold.add(r.id);   // the trophy says it, so the "New pet" message below is not shown as well
    const what = [r.coins ? `+${r.coins} coins` : '', r.slot === 'pet' ? `New pet: ${itemOf(r.slot, r.id).name}! Tap the paw button to meet it.` : r.slot ? `New look: ${itemOf(r.slot, r.id).name}` : '', r.tech ? `Coop tech: ${techName(techOf(r.tech), techLvlOf(d.a))}` : ''].filter(Boolean).join(' · ');
    trophy(d.a.name, what, () => openTab('me', { view: r.tech ? 'coops' : 'ach' }));
  } else if (type === 'orderready') {
    toast('A Bakery order is ready! Claim it in the Daily tab.', 'star');   // (held while a panel is open, and never shown twice)
  } else if (type === 'daily') {
    if (!tutorialActive() && G.s.hatched > 0) toast('New daily challenges are ready!'); // not on a brand-new farm
  }
});

const petTold = new Set();   // pets an achievement trophy has announced (keepPets would announce them again)
const itemName = (id) => HOUSE_UPG.find((u) => u.id === id).name;   // 'autohatch' -> Auto Hatchery

// ---------- rendering ----------
// Visiting a Collective member: their farm is drawn instead (read-only), then the player's own comes back.
function render() {
  if (!G.visit) { renderFarm(); return; }
  const s0 = G.s, st0 = G.st, cd0 = G.hatchCd;
  G.s = G.visit.s; G.st = G.visit.st; G.hatchCd = 0;
  try { renderFarm(); } finally { G.s = s0; G.st = st0; G.hatchCd = cd0; }
}
function renderFarm() {
  const s = G.s, th = themeDef(s.look.theme);
  if (bgTheme !== th.id) { bg = renderBg(th.id, view.w, view.h, view.ox, view.oy); bgTheme = th.id; $('canvaswrap').style.background = th.g1; }
  // a golden egg gives the farm a short shake
  const sh = shakeT > 0 && !reducedMotion() ? Math.round((Math.random() - 0.5) * 4) : 0;
  ctx.drawImage(bg, sh, 0);
  ctx.save(); ctx.translate(view.ox + sh, view.oy);

  // farmhouse
  const ready = G.hatchCd <= 0 && !coopFull(s.sel);
  const prog = G.hatchCd > 0 ? 1 - G.hatchCd / G.st.hatchTime : 1;
  const htier = houseTier(G.s.hu.batch || 0, G.s.hu.hatch || 0, s.farms), hparts = houseParts(s, htier);
  drawHouse(ctx, th, htier, time, ready, prog, false, hparts);

  // coops
  const next = ownedCount() < MAX_COOPS ? ownedCount() : -1;
  for (let i = 0; i < MAX_COOPS; i++) drawSlot(i, i === next, th);

  drawCritters();
  drawWanderingPet();
  if (!G.visit && !miniActive()) drawBalloon();

  // rooster
  const bob = Math.round(Math.sin(time * 3) * 0.6);
  drawRooster(ctx, miniActive() && !G.visit ? { ...s.look, pet: 'none' } : s.look, HOME.x, HOME.y + bob - 8, { t: time, crow: crowT, facing: 1 });   // in the pet games the pet runs around instead

  // chickens walking to their coop
  for (const w of walkers) {
    if (w.delay > 0 || G.visit || miniActive()) continue;
    drawHen(ctx, w.x - 5, w.y - 9, { kind: w.kind, walk: true, t: time + w.kind, facing: w.facing });
  }
  // time of day by the phone's clock (Settings > Day and night)
  if (s.settings.daynight !== false) {
    const lk = hparts.join(',');
    if (lightsTier !== lk) { lightsTier = lk; lights = houseLights(hparts); }
    drawDayNight(ctx, time, dayPhase(), lights, { x0: -view.ox, x1: view.w - view.ox, y0: -view.oy, y1: view.h - view.oy }, th.fx === 'stars');
  }

  if (!G.visit) drawMini(ctx, time, label);   // the pet games, over the farm
  ctx.restore();
  drawFx(th);
  ctx.save(); ctx.translate(view.ox, view.oy);

  // effects
  for (const p of pops) {
    if (!!p.vis !== !!G.visit || (miniActive() && !G.visit)) continue;
    if (p.kind === 'spark') { ctx.fillStyle = Math.floor(p.life * 20) % 2 ? '#ffe46a' : '#ffffff'; const x = Math.round(p.x), y = Math.round(p.y); ctx.fillRect(x, y, 1, 1); ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
    else if (p.kind === 'gold') drawCoin(ctx, p.x, p.y);
    else drawEgg(ctx, Math.round(p.x), Math.round(p.y), false);
  }
  for (const f of floaters) {
    if (miniActive() && !G.visit) break;   // floating "+$1.2K" and the rooster's crow, on the sharp label layer too
    if (!!f.vis !== !!G.visit) continue;
    labelAlpha = clamp(f.life / (f.max * 0.5), 0, 1);
    label(f.text, f.x, f.y, f.color, 'center', 11);
  }
  labelAlpha = 1;
  ctx.restore();
  // a new farm fades in from dark
  if (s.farms !== fadeFarm) { if (fadeFarm >= 0) fadeT = FADE; fadeFarm = s.farms; }
  if (fadeT > 0) {
    fadeT = Math.max(0, fadeT - dtLast);
    ctx.fillStyle = `rgba(24,16,10,${(fadeT / FADE).toFixed(3)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  flushLabels(1 - fadeT / FADE);
}
let fadeFarm = -1, fadeT = 0, shakeT = 0, dtLast = 0.016;
let lightsTier = -1, lights = [];
const FADE = 0.45;

// Coop numbers and counters. The farm canvas is only a few hundred pixels wide and gets scaled up, so small text on it
// turns blurry. Labels are queued in farm coordinates and drawn after the farm on a second canvas at the screen's real
// resolution, in the game's pixel font with a dark outline. maxW (farm pixels) squeezes long numbers into their space.
const labelCv = $('labels'), labelCtx = labelCv.getContext('2d'), labelQ = [];
let labelAlpha = 1;
function label(text, x, y, color = '#fff', align = 'left', size = 10, maxW = 0) {
  const m = ctx.getTransform();
  labelQ.push([tt(text), m.a * x + m.e, m.d * y + m.f, color, align, size, maxW, labelAlpha]);
}
function flushLabels(fade = 1) {
  const r = labelCv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
  if (labelCv.width !== w || labelCv.height !== h) { labelCv.width = w; labelCv.height = h; }
  const c = labelCtx, k = w / canvas.width;   // screen pixels per farm pixel
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  c.lineJoin = 'round';
  for (const [t, x, y, col, align, size, maxW, a] of labelQ) {
    c.globalAlpha = a * fade;
    const px = Math.max(8, Math.round(size * k));
    c.font = `${px}px Pixel, "Noto Sans", sans-serif`;
    c.textAlign = align;
    c.lineWidth = Math.max(2, Math.round(px * 0.26));
    c.strokeStyle = 'rgba(30,18,8,.92)';
    if (maxW) { c.strokeText(t, x * k, y * k, maxW * k); c.fillStyle = col; c.fillText(t, x * k, y * k, maxW * k); }
    else { c.strokeText(t, x * k, y * k); c.fillStyle = col; c.fillText(t, x * k, y * k); }
  }
  c.globalAlpha = 1;
  labelQ.length = 0;
}

function drawSlot(i, isNext, th) {
  const s = G.s, sl = slot(i), c = s.coops[i], x = sl.sx, y = sl.y, cx = x + 24;
  if (!c.own) {
    // an empty building plot: tilled soil with corner posts. The next one shows a pulsing +.
    ctx.fillStyle = 'rgba(70,45,25,.26)'; ctx.fillRect(sl.x + 2, y + 20, 56, 58);
    ctx.fillStyle = 'rgba(70,45,25,.18)';
    for (let k = 0; k < 6; k++) ctx.fillRect(sl.x + 2, y + 26 + k * 9, 56, 1);
    ctx.fillStyle = th.fence;
    [[sl.x + 1, y + 18], [sl.x + 56, y + 18], [sl.x + 1, y + 74], [sl.x + 56, y + 74]].forEach(([px, py]) => ctx.fillRect(px, py, 3, 5));
    if (isNext) {
      const pulse = 0.5 + 0.4 * Math.sin(time * 3);
      ctx.fillStyle = `rgba(255,255,255,${pulse})`;
      ctx.fillRect(cx - 3, y + 46, 6, 2); ctx.fillRect(cx - 1, y + 44, 2, 6);
    }
    return;
  }
  const q = G.st.coop[i], full = coopFull(i);
  const eggs = Math.floor(c.eggs);
  const sel = s.sel === i;
  // Pet games: only the coops, the hens, the game and the pet show (no gadgets, numbers or effects)
  const mini = miniActive() && !G.visit;
  drawCoop(ctx, x, y, coopTier(c), th, { eggs, tech: mini ? {} : techShown(s.ach, s.techHide) });
  // pen: a roomy yard for the flock to wander in
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(sl.pen.x, sl.pen.y, sl.pen.w, sl.pen.h);
  ctx.fillStyle = th.fence;
  ctx.fillRect(sl.pen.x, sl.pen.y + sl.pen.h, sl.pen.w, 1);
  const shown = Math.min(14, Math.max(0, c.chickens - walkersTo(i)));
  for (let k = 0; k < shown; k++) {
    const a = time * 0.3 + k * 1.9 + i, b = time * 0.23 + k * 2.7;
    const hx = sl.pen.x + 2 + (sl.pen.w - 14) * (0.5 + 0.5 * Math.sin(a));
    const hy = sl.pen.y + 2 + (sl.pen.h - 12) * (0.5 + 0.5 * Math.sin(b));
    drawHen(ctx, hx, hy, { kind: flockKind(i, k), walk: Math.cos(a) !== 0 && (k + Math.floor(time)) % 3 !== 0, t: time + k, facing: Math.cos(a) >= 0 ? 1 : -1, peck: Math.sin(time * 2 + k * 3) > 0.85 });
  }
  drawBreedHens(i, sl, c);
  if (mini) return;
  const nestFull = eggs >= q.eggCap;
  // number badge
  ctx.fillStyle = sel ? '#ffd84a' : 'rgba(0,0,0,.62)'; ctx.fillRect(sl.x - 1, y + 1, 11, 12);
  if (sel) { ctx.fillStyle = '#a07818'; ctx.fillRect(sl.x - 1, y + 12, 11, 1); }
  label(String(i + 1), sl.x + 4.5, y + 11, sel ? '#ffffff' : '#fff', 'center', 11);
  if (sel) {
    const b = Math.round(Math.sin(time * 6) * 1.5);
    ctx.fillStyle = '#ffd84a';
    ctx.fillRect(cx - 2, y - 6 + b, 4, 2); ctx.fillRect(cx - 1, y - 4 + b, 2, 2);
    ctx.strokeStyle = '#ffd84a'; ctx.lineWidth = 1; ctx.strokeRect(sl.pen.x + 0.5, sl.pen.y + 0.5, sl.pen.w - 1, sl.pen.h - 1);
  }
  if (nestFull) { ctx.fillStyle = '#d0301f'; ctx.fillRect(x + 40, y + 1, 9, 12); label('!', x + 44.5, y + 11, '#fff', 'center', 11); }
  // status line: hens and eggs
  const ly = y + 95;
  drawHen(ctx, sl.x + 1, ly - 9, { kind: 0 });
  label(`${c.chickens}/${q.cap}`, sl.x + 12, ly, full ? '#ffb0a0' : '#fff', 'left', 10, 24);
  drawEgg(ctx, sl.x + 38, ly - 7, false);
  label(fmt(eggs), sl.x + 44, ly, nestFull ? '#ffb0a0' : '#fff', 'left', 10, 16);
}

// Heritage Breeds found so far live in the pens: each breed has a home coop (the owned coops in turn) and wanders there
// with the normal hens, as long as that coop has chickens.
function drawBreedHens(i, sl, c) {
  const own = G.s.breeds;
  if (!own || c.chickens < 1) return;
  const homes = []; G.s.coops.forEach((q, k) => { if (q.own && q.chickens > 0) homes.push(k); });
  BREED_IDS.forEach((id, idx) => {
    if (!(own[id] > 0) || homes[idx % homes.length] !== i) return;
    const a = time * 0.27 + idx * 2.3, b2 = time * 0.21 + idx * 1.7;
    const hx = sl.pen.x + 2 + (sl.pen.w - 14) * (0.5 + 0.5 * Math.sin(a)), hy = sl.pen.y + 2 + (sl.pen.h - 12) * (0.5 + 0.5 * Math.sin(b2));
    drawHen(ctx, hx, hy, { kind: id, walk: (idx + Math.floor(time)) % 3 !== 0, t: time + idx, facing: Math.cos(a) >= 0 ? 1 : -1, peck: Math.sin(time * 2 + idx * 3) > 0.85 });
  });
}

function drawFx(th) {
  if (th.fx === 'none') return;
  for (const p of fx) {
    if (th.fx === 'snow') { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
    else if (th.fx === 'petals') { ctx.fillStyle = p.p % 2 ? '#ffb0d0' : '#ffffff'; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 1); }
    else if (th.fx === 'leaves') { ctx.fillStyle = p.p % 2 ? '#e8802a' : '#c04a1a'; ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); }
    else if (th.fx === 'stars') {
      const a = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.5 + p.p));
      ctx.fillStyle = `rgba(255,240,150,${a})`; ctx.fillRect(Math.round(p.x), 40 + Math.round((p.y * 0.8) % 230), 1, 1);
    }
  }
}

// ---------- update ----------
function update(dt) {
  dtLast = dt;
  shakeT = Math.max(0, shakeT - dt);
  time += dt;
  crowT = Math.max(0, crowT - dt);
  tick(dt);
  stepMini(dt);
  updateCritters(dt);
  updatePet(dt);
  const playing = titleEl.classList.contains('hide') && !document.hidden;
  if (playing) G.s.playTime = (G.s.playTime || 0) + dt;   // Me > My stats
  if (playing) stuckCheck(dt);
  updateBalloon(dt, playing && !miniActive());
  // background life: birds by day, crickets at night
  ambientT -= dt;
  if (playing && ambientT <= 0) {
    const night = G.s.settings.daynight !== false && dayPhase().night > 0.5;
    ambientT = night ? 2.5 + Math.random() * 4 : 7 + Math.random() * 10;
    if (night) ambient.cricket(); else ambient.bird();
  }

  // walkers follow their route, then join the pen
  for (let i = walkers.length - 1; i >= 0; i--) {
    const w = walkers[i];
    if (w.delay > 0) { w.delay -= dt; continue; }
    let left = 58 * dt;
    while (left > 0 && w.seg < w.pts.length - 1) {
      const a = w.pts[w.seg + 1], dx = a.x - w.x, dy = a.y - w.y, d = Math.hypot(dx, dy);
      if (dx) w.facing = dx > 0 ? 1 : -1;
      if (d <= left) { w.x = a.x; w.y = a.y; w.seg++; left -= d; } else { w.x += (dx / d) * left; w.y += (dy / d) * left; left = 0; }
    }
    if (w.seg >= w.pts.length - 1) walkers.splice(i, 1);
  }
  for (const p of fx) {
    const th = themeDef(G.s.look.theme).fx;
    if (th === 'snow') { p.y += 14 * p.s * dt; p.x += Math.sin(time + p.p) * 6 * dt; }
    else if (th === 'petals' || th === 'leaves') { p.y += 10 * p.s * dt; p.x += (6 + Math.sin(time * 1.3 + p.p) * 8) * dt; }
    else if (th === 'stars') { p.x += Math.sin(time * 0.5 + p.p) * 4 * dt; p.y += Math.cos(time * 0.4 + p.p) * 4 * dt; }
    if (p.y > view.h) { p.y = 14; p.x = (p.x * 7) % view.w; }
    if (p.x > view.w) p.x = 0;
    if (p.x < 0) p.x = view.w;
  }
  for (const f of floaters) { f.life -= dt; f.y -= 14 * dt; }
  for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].life <= 0) floaters.splice(i, 1);
  for (const p of pops) { p.life -= dt; p.vy += 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  for (let i = pops.length - 1; i >= 0; i--) if (pops[i].life <= 0) pops.splice(i, 1);
}

// ---------- input ----------
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * view.w) / r.width - view.ox, y: ((e.clientY - r.top) * view.h) / r.height - view.oy };
}
const inBox = (p, b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  unlockAudio();
  const p = toGame(e);
  if (p.x < -view.ox || p.y < -view.oy || p.x > W + view.ox || p.y > H + view.oy) return;
  if (miniActive()) { tapMini(p); return; }   // a pet game: taps go to the game
  // the pet: a hop and a heart
  if (G.s.look.pet && G.s.look.pet !== 'none' && Math.abs(p.x - pw.x) <= 9 && p.y <= pw.y + 3 && p.y >= pw.y - 17) { pw.hop = 0.5; sfx.cluck(); floater(pw.x, pw.y - 18, '♥', '#ff6a9a', 1.1, !!G.visit); return; }
  for (const c of critters) {
    const bx = critterBox(c);
    if (inBox(p, { x: c.x - 3, y: c.y - 3, w: bx.w + 6, h: bx.h + 6 })) {
      if (c.type === 'sheep') { sfx.baa(); floater(c.x + 8, c.y - 4, 'Baa!', '#fff', 0.9, !!G.visit); } else { sfx.cluck(); floater(c.x + 5, c.y - 4, 'Bawk!', '#fff', 0.9, !!G.visit); }
      c.wait = 2; c.graze = false;
      return;
    }
  }
  if (G.visit) return;   // someone else's farm: pat the animals, nothing else
  // the hot-air balloon: tap it for a little cash (and sometimes skill coins)
  if (balloon && Math.abs(p.x - balloon.x) < 10 && p.y > balloon.y - 12 && p.y < balloon.y + 12) {
    const r = creditVisitor();
    sfx.golden(); buzz('medium');
    floater(balloon.x, balloon.y - 12, `+${fmt(r.cash)}`, '#ffe46a', 1.4);
    if (r.coins) { floater(balloon.x, balloon.y - 2, `+${r.coins} coins`, '#ffd84a', 1.6); toast(`The balloon dropped ${r.coins} skill coins!`, 'coin'); }
    for (let i = 0; i < 10; i++) pops.push({ kind: 'spark', x: balloon.x, y: balloon.y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, life: 0.6 });
    balloon = null; save();
    return;
  }
  // rooster: just for fun
  if (inBox(p, { x: HOME.x - 4, y: HOME.y - 12, w: 32, h: 40 })) { crowT = 0.5; sfx.crow(); floater(HOME.x + 8, HOME.y - 8, 'Cock-a-doodle-doo!', '#ffd84a', 1.1); return; }
  // farmhouse: hatch chickens
  if (inBox(p, { x: HOUSE_BOX.x, y: HOUSE_BOX.y - 6, w: HOUSE_BOX.w, h: HOUSE_BOX.h + 14 })) {
    const r = tapHouse();
    buzz(r.r === 'ok' ? 'light' : 'tick');
    // a tap while it warms up speeds it along: a little sparkle at the door
    if (r.r === 'cooling') { sfx.cluck(); for (let k = 0; k < 3; k++) pops.push({ kind: 'spark', x: DOOR.x + (Math.random() - 0.5) * 14, y: DOOR.y - 10 - Math.random() * 8, vx: (Math.random() - 0.5) * 30, vy: -25 - Math.random() * 20, life: 0.45 }); }
    // the bar under the farm already says the coop is full and offers the next one: shake it instead of a second message
    else if (r.r === 'full') { sfx.full(); updateHud(); shakeAlert(); }
    else if (r.r === 'ok') { floater(HOUSE_BOX.x + 34, HOUSE_BOX.y + 26, `+${r.n}`, '#fff'); }
    return;
  }
  for (let i = 0; i < MAX_COOPS; i++) {
    if (!inBox(p, slot(i))) continue;
    const c = G.s.coops[i];
    if (!c.own) {
      if (i === ownedCount()) askBuyCoop(); else toast(`Build Coop ${ownedCount() + 1} first.`);
      return;
    }
    const r = tapCoop(i);
    if (r.r === 'ok') buzz(r.golden ? 'heavy' : 'light');
    if (r.r === 'empty') { sfx.cluck(); floater(slot(i).sx + 24, slot(i).y + 20, c.chickens ? 'No eggs yet' : 'No hens here', '#fff', 0.8); }
    return;
  }
});
// Egg Drop: the basket follows a finger dragged across the farm
window.addEventListener('pointermove', (e) => { if (miniActive()) dragMini(toGame(e)); });
window.addEventListener('pointerup', releaseMini);
window.addEventListener('pointercancel', releaseMini);
function shakeAlert() { const a = $('alert'); a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake'); }

// ---------- layout ----------
// Match the canvas to the screen's shape so the grass and hedges reach the edges of the display.
function resize() {
  const r = canvas.getBoundingClientRect();
  if (!r.width || !r.height) return;
  // One game pixel is s screen pixels. The canvas covers the whole stage, so any extra width or height is scenery.
  const s = Math.min(r.width / W, r.height / H);
  const w = clamp(Math.round(r.width / s / 2) * 2, W, 900), h = clamp(Math.round(r.height / s / 2) * 2, H, 700);
  if (w === view.w && h === view.h) return;
  view.w = w; view.h = h; view.ox = (w - W) / 2; view.oy = (h - H) / 2;
  canvas.width = w; canvas.height = h;
  ctx.imageSmoothingEnabled = false;
  bgTheme = '';
  for (const c of critters) { const z = zones()[c.zone]; c.x = clamp(c.x, z.x, z.x + z.w - 16); c.y = clamp(c.y, z.y, z.y + z.h - 12); c.tx = c.x; c.ty = c.y; c.wait = 0.5; }
  // resizing wipes the canvas: draw the farm again straight away, so a blank frame never shows
  // (this happens when the bar under the farm switches between the next goal and an alert)
  if (G.s && $('title').classList.contains('hide')) render();
}
window.addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe($('canvaswrap'));

// ---------- title graphics ----------
const titleArt = {};
function drawTitleArt() {
  const set = (id, cv) => { $(id).src = cv.toDataURL(); titleArt[id] = cv; };
  set('logo-img', logoCanvas('Eggstillion'));
  set('tag-img', signCanvas([t('No thoughts.'), t('Just eggs.')]));
  set('play-img', buttonCanvas(t('Play')));
  set('legal-img', creditCanvas([`\u00a9 ${GAME.year} Busted Plugger Studios`, t('All rights reserved')]));
  const press = buttonCanvas(t('Play'), true).toDataURL(), rest = $('play-img').src;
  $('play').addEventListener('pointerdown', () => { $('play-img').src = press; });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) $('play').addEventListener(ev, () => { $('play-img').src = rest; });
  sizeTitleArt();
}
// One shared pixel size for all title art: the logo fills ~88% of the width (up to 4x).
function sizeTitleArt() {
  const logo = titleArt['logo-img'];
  if (!logo) return;
  const k = Math.min(4, (Math.min(window.innerWidth, 520) * 0.9) / logo.width, (window.innerHeight * (window.innerHeight < 520 ? 0.15 : 0.2)) / logo.height);
  for (const [id, cv] of Object.entries(titleArt)) {
    const kk = id === 'legal-img' ? Math.min(k * 0.75, (Math.min(window.innerWidth, 520) * 0.9) / cv.width) : k;
    $(id).style.width = Math.round(cv.width * kk) + 'px';
    $(id).style.height = Math.round(cv.height * kk) + 'px';
  }
}

// ---------- boot ----------
let last = 0;
let lastHud = 0;
const titleEl = $('title');
function frame(ts) {
  requestAnimationFrame(frame);
  // Battery saver: draw at most 30 times a second (animations are time-based, so they keep their speed)
  if (G.s.settings.battery && last && ts - last < 1000 / 30 - 3) return;
  const dt = Math.min(0.25, (ts - last) / 1000 || 0);
  last = ts;
  update(dt);
  if (!titleEl.classList.contains('hide') && !titleEl.classList.contains('fadeout')) { if (labelCv.width > 1) labelCtx.clearRect(0, 0, labelCv.width, labelCv.height); return; } // the title covers the farm
  render();
  // the top bar is text and bars: 15 updates a second is plenty
  if (ts - lastHud > 66) { lastHud = ts; updateHud(); }
}

const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function startGame() {
  const tt = $('title');
  // the title screen fades away over the farm (the farm starts drawing underneath straight away)
  if (!tt.classList.contains('hide') && !reducedMotion()) {
    tt.classList.add('fadeout');
    setTimeout(() => { tt.classList.add('hide'); tt.classList.remove('fadeout'); stopTitle(); }, 380);
  } else { tt.classList.add('hide'); stopTitle(); }
  releaseModals();
  if (G.restoredFrom) modal(`<h3>Farm restored</h3><p>Your save could not be read, so the game loaded your newest autosave, from:</p><p class="note" data-noi18n>${new Date(G.restoredFrom).toLocaleString(currentLang())}</p>`, 'OK');
  if (G.saveLost) modal(`<h3>New farm started</h3><p>${isIOS() ? 'Your save could not be read and there was no backup to go back to, so a new farm has started.' : 'Your save could not be read and there was no backup to go back to, so a new farm has started. If you use cloud saves, sign in to Google Play Games in Settings to get your farm back.'}</p>`, 'OK');
  whatsNew();
  // milestone farms the save had already passed when they were added: earned on load, told once
  if (G.milesLate && G.milesLate.length) {
    const n = G.milesLate.length, coins = G.milesLate.reduce((a, f) => a + milestoneCoins(f), 0);
    G.milesLate = []; save();
    modal(`<h3>${ico('ranks')} Milestone farms</h3><p>${n === 1 ? 'You had already reached a milestone farm.' : `You had already reached ${n} milestone farms.`} You earned <b>+${coins} coins</b> and <b>+${+(n * MILESTONES.value * 100).toFixed(0)}% egg value</b> for good. The trophies are in Me > Achievements.</p>`, 'Great!');
  }
  // daily gift: offer it once a day, but not during the guided start
  if (calReady() && !tutorialActive() && G.s.giftOffered !== today()) {
    G.s.giftOffered = today(); save();
    choice(`<h3>${ico('star')} Your daily gift is ready!</h3><p>Open it in the Daily tab. A new gift every day you play.</p>`,
      [{ text: 'Open it', onClick: () => openTab('daily') }, { text: 'Later', alt: true, cancel: true, onClick: () => {} }]);
  }
  if (G.s.taps === 0 && G.s.hatched === 0 && !tutorialActive()) setTimeout(() => toast('Tap the farmhouse to hatch chickens. They walk to your coop and start laying!'), 400);
}

// After an update: a short list of what's new (once). New players don't see it.
let hadFarm = false;
function whatsNew() {
  const s = G.s;
  const fresh = hadFarm ? WHATS_NEW.filter((w) => w.build > (s.seenBuild || 0) && w.build <= BUILD) : [];
  if (s.seenBuild !== BUILD) { s.seenBuild = BUILD; save(); }
  if (!fresh.length) return;
  const items = fresh.flatMap((w) => w.items).map(([icon, text]) => `<div class="newrow">${ico(icon)}<span>${text}</span></div>`).join('');
  modal(`<h3>${ico('star')} What's new</h3><div class="newlist">${items}</div>`, 'Got it');
}

function boot() {
  const had = load();
  hadFarm = had && G.s.hatched > 0 && !(G.s.seenBuild >= BUILD);
  // language: Settings > Language, or the phone's language
  pickLang(G.s.settings.lang);
  setNames(gameNames());
  setMapWords(FARM_ADJ, FARM_NOUN);
  // building translation tables: '#collect' on a local file records every English phrase shown
  if (location.protocol === 'file:' && location.hash === '#collect') window.__keys = collectKeys();
  startTranslating();
  applyContrast();
  applyTextSize();
  const off = had ? applyOffline() : null;
  if (off) queueBack(off);
  ensureDaily();
  initTabs();
  initCollective();
  initPets();
  initShow();
  // pets stay unlocked for good once unlocked; a newly earned legendary pet is announced
  setInterval(() => { for (const id of keepPets()) { if (!petTold.delete(id)) { toast(`New pet: ${itemOf('pet', id).name}! Tap the paw button to meet it.`); sfx.unlock(); } save(); } }, 1000);
  coTick();
  setInterval(() => { if (titleEl.classList.contains('hide')) { coTick(); showTick(); } }, 5000);
  initShop();
  initAds();
  save();
  resize();
  requestAnimationFrame(frame);
  cancelReminders();
  // Android app: cloud save through Google Play Games (does nothing until it is set up)
  initCloud(had, {
    notify: (m) => modal(`<h3>${ico('check')} Cloud save loaded</h3><p>${m}</p>`, 'Great!'),
    ask: (info, useCloud, keepDevice) => choice(
      '<h3>Which farm do you want?</h3><p>Google Play Games has a save that is further along than this phone.</p>'
      + `<div class="statgrid"><div class="statrow">${ico('egg')}<span>Cloud save</span><b>${fmt(info.cloudTotal)}</b></div>`
      + `<div class="statrow">${ico('egg')}<span>This phone</span><b>${fmt(info.deviceTotal)}</b></div></div><p class="note">Eggs collected on each.</p>`
      + (info.cloudAt ? `<p class="note">Cloud save date: <span data-noi18n>${new Date(info.cloudAt).toLocaleDateString(currentLang())}</span></p>` : '')
      + '<p class="note">The one you don\'t pick is replaced. Things bought in the Store are kept either way.</p>',
      [{ text: 'Use cloud save', onClick: useCloud }, { text: 'Keep this phone\'s save', alt: true, onClick: keepDevice }], { noX: true }),
  });
  // guided start: points at the farm through the canvas scale
  setFarmPoint((gx, gy) => { const r = canvas.getBoundingClientRect(), k = r.width / view.w; return { x: r.left + (gx + view.ox) * k, y: r.top + (gy + view.oy) * k }; });
  setInterval(() => tickTutorial(openTabName()), 200);
  onTutorialDone(() => toast("You're a real farmer now! Keep upgrading, and build more coops: later ones lay more valuable eggs.", 'star', { tip: true }));

  drawTitleArt();
  startTitle($('titlescene'));
  window.addEventListener('resize', sizeTitleArt);
  $('mute').onclick = toggleMute;
  $('store').onclick = () => { unlockAudio(); openStore(); };
  $('settings').onclick = () => { unlockAudio(); openSettings(); };
  updateMuteButton();
  $('play').onclick = () => {
    unlockAudio();
    if (!G.s.seenIntro) {
      buildIntro(() => { G.s.seenIntro = true; save(); $('title').classList.add('hide'); stopTitle(); startGame(); });
    } else {
      startGame();
    }
  };
}

// ---------- persistence ----------
setInterval(save, 10000);
setInterval(() => submitScore(String(G.s.seed), myName(), G.s.total), 60000);   // a picked name has passed the name filter
setInterval(ensureDaily, 30000);
// weekend event: say so once per weekend, after Play
setInterval(() => {
  const ev = eventNow();
  if (!ev || !titleEl.classList.contains('hide') || tutorialActive() || G.s.eventSeen === ev.ends) return;
  G.s.eventSeen = ev.ends; save();
  toast(`${ev.name}! ${ev.desc}`, 'star', { tip: true });
}, 3000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { save(); markAway(); return; }
  // back from the background without a reload: pay out the time away
  const back = applyOffline();
  if (back) queueBack(back);
});
// Android app: the back button closes the open popup, then the open panel, then leaves the game
// (it stays in the background); the game saves when the app goes to the background.
initNative({
  onBack: () => {
    if (document.querySelector('.fullscreen')) return true; // first-run rooster screen: stay put
    if (quitMini()) return true;   // pet games: back quits the game
    if (!$('modal').hidden) return backPressed();
    if (endVisit()) return true;
    if (coPanelOpen()) { toggleCo(false); return true; }
    if (petPanelOpen()) { togglePets(false); return true; }
    if (showPanelOpen()) { toggleShow(false); return true; }
    return backPressed();
  },
  onPause: () => { save(); markAway(); uploadNow(); suspendAudio(); remind(); },
  onResume: () => {
    cancelReminders();
    resumeAudio();
    const back = applyOffline();
    if (back) queueBack(back);
  },
});

// Reminders while the game is in the background (only if the player turned them on in Settings):
// when the farm has filled up, and tomorrow's daily gift.
function remind() {
  const s = G.s, st = G.st, now = Date.now();
  if (!s.settings.notify) return;
  const list = [];
  if (st.autoCollect) {
    const h = Math.round(st.awayCap / 3600);
    list.push({ at: now + st.awayCap * 1000, title: 'Your hens have been busy!', body: `Your farm has been earning for ${h} hours. Come back and spend it.` });
  } else {
    // the first coop whose nests fill up while you're away
    let soon = Infinity;
    s.coops.forEach((c, i) => { const q = st.coop[i]; if (c.own && q.eggRate > 0) soon = Math.min(soon, (q.eggCap - c.eggs) / (q.eggRate * st.offlineEff)); });
    if (isFinite(soon)) list.push({ at: now + Math.min(soon, st.awayCap) * 1000, title: 'Your nests are full', body: 'Your hens have stopped laying. Tap your coops to collect the eggs.' });
  }
  const d = new Date(); d.setHours(10, 0, 0, 0);
  if (!calReady() || d.getTime() < now) d.setDate(d.getDate() + 1);
  list.push({ at: d.getTime(), title: 'Your daily gift is ready', body: 'A new gift is waiting in the Daily tab.' });
  list.sort((a, b) => a.at - b.at);
  scheduleReminders(list);
}

// Back after a while away. The popup waits until the title screen, every panel and the pet games are closed, and two returns before it
// shows make one popup (their numbers add up).
let pendingBack = null;
function queueBack(off) {
  const p = pendingBack;
  pendingBack = p ? { ...off, elapsed: p.elapsed + off.elapsed, away: p.away + off.away, eggs: p.eggs + off.eggs, cash: p.cash + off.cash, reason: p.eggs + off.eggs >= 1 ? null : off.reason } : off;
  showBackWhenFree();
}
const panelOpen = () => !!openTabName() || petPanelOpen() || showPanelOpen() || coPanelOpen() || miniActive() || !!G.visit || !!document.querySelector('.fullscreen');
function showBackWhenFree() {
  if (!pendingBack || !titleEl.classList.contains('hide') || panelOpen()) return;
  const off = pendingBack;
  pendingBack = null;
  welcomeBack(off);
}
setInterval(showBackWhenFree, 500);

// What the hens did, with the numbers counting up. After a real absence it shows even when nothing was earned: then it says why.
function welcomeBack(off) {
  const earned = off.eggs >= 1;
  const why = off.reason === 'full' ? `Your coops were full. The ${itemName('autocollect')} collects while you're away.`
    : off.reason === 'empty' ? `Your coops were empty. Tap the farmhouse to hatch chickens: they lay eggs while you're away.` : '';
  const html = `<h3>Welcome back!</h3><p>You were away ${fmtTime(off.elapsed)}.</p>`
    + (earned ? `<p>Your hens laid <b class="wb-eggs">${fmt(Math.floor(off.eggs))}</b> eggs${off.collected ? ` and the Egg Collector earned <b class="wb-cash">${fmt(off.cash)}</b> cash` : '. They are waiting in the nests: tap a coop to collect'}.</p>` : why ? `<p>${why}</p>` : '');
  // an ad (only if the player taps it) doubles the cash earned while away
  if (earned && off.collected && off.cash > 0 && adsEnabled() && adsLeftToday() > 0) {
    choice(html, [
      { text: `Watch an ad: double it (+${fmt(off.cash)})`, onClick: async () => { const r = await watchAd('double', off); if (r.ok) { sfx.golden(); toast(`+${fmt(r.got)} cash!`, 'cash'); save(); } else if (r.message) toast(r.message); } },
      { text: 'Great', alt: true, cancel: true, onClick: () => {} },
    ]);
  } else modal(html, 'Great');
  if (!earned) return;
  setTimeout(() => {
    countUp(document.querySelector('#modalinner .wb-eggs'), Math.floor(off.eggs), (v) => fmt(Math.floor(v)));
    if (off.collected) countUp(document.querySelector('#modalinner .wb-cash'), off.cash, fmt);
  }, 60);
}

// ---------- safety net ----------
// If something in the code goes wrong, the farm is saved straight away. Only if the game can't carry
// on (an error while starting, or errors over and over) does it show a calm message with a Restart
// button. Errors from other scripts (browser extensions) are ignored.
let booted = false, crashShown = false;
const recentErrors = [];
function onError(err, file) {
  if (file && !/eggstillion|\/js\/|^file:|capacitor|localhost/i.test(file)) return;
  try { save(); } catch (e) { /* keep going */ }
  const now = Date.now();
  recentErrors.push(now);
  while (recentErrors.length && now - recentErrors[0] > 10e3) recentErrors.shift();
  if (crashShown || (booted && recentErrors.length < 5)) return;
  crashShown = true;
  const box = document.createElement('div');
  box.id = 'crash';
  box.innerHTML = '<div class="card"><h3>Something went wrong</h3><p>Your farm is saved. Restart the game to carry on. If this keeps happening, please email support@bustedpluggerstudios.com.</p><button class="big" type="button">Restart</button></div>';
  box.querySelector('button').onclick = () => location.reload();
  (document.getElementById('app') || document.body).appendChild(box);
  console.error(err);
}
window.addEventListener('error', (e) => onError(e.error || e.message, e.filename));
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  if (r && /ads|admob|purchase|billing|revenuecat|games|cloud|network|fetch/i.test(String(r.message || r))) return;
  onError(r, '');
});
window.addEventListener('pagehide', save);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { /* offline cache is optional */ });
}

boot();
booted = true;
