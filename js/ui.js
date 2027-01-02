// DOM side: HUD, coop selector, tabs, store, rooster customiser, modals.
import {
  MAX_COOPS, MAX_FARMS, BUYABLE_FARMS, FARM_REWARDS, COIN_PACKS, COSTUME_SETS, SEASON_PACKS, seasonOnSale, seasonWindow, ADS, COOP_UPG, HOUSE_UPG, SLOTS, ITEMS, THEMES, BRANCHES, SKILLS, ACHIEVEMENTS, STAT_TEXT, FARM_BONUS, GEN, GEN_PERKS, GEN_HEIRLOOM, GEN_FARMHANDS, REBUILD, FIRST_GOALS, JOURNEY_STEPS, GEN_ITEMS, GEN_LOOKS, genMult, genFeathers,
  farmName, farmStartCash, capAt, BUILD, HOUSE_PAIRS, HOUSE_SINGLES, HOUSE_BOX, housePartFarm, houseOpen, houseParts, houseTier, goldenValue, themeDef, itemOf, eggValue, COOP_TECH, TECH_ACH, techGoals, COIN_BOOSTS, PRO, PRODUCTS, dailyTheme, dailyItems, dailyEnds, techLevel, techName, techShown, coopTier, priceText, GAME, BOOST, STARTER, JAR, CALENDAR, eventNow, FARM_REWARDS as REWARDS,
} from './data.js';
import {
  G, BUY_MODES, bulkCost, buyCoop, nextCoopCost, buyCoopUpgrade, buyHouseUpgrade, selectCoop, nextOpenCoop, coopFull, ownedCount,
  buyFarm, canBuyFarm, nextFarmCost, allFarmsOwned, farmCostAt, farmCoinsAt, equip, owns, claimDaily, dailyReward, resetSave, save, totalChickens,
  coopUpgradeCost, houseUpgradeCost, buySkill, skillState, skillLevels, statValue, achProgress, adsLeftToday,
  autosaves, exportCode, readCode, replaceSave, saveSummary, recalc,
  boostLeft, canBoost, jarCap, jarReady, ownsStarter, claimCal, calReady, calIndex,
  coinBoost, buyCoinBoost, useCoinBoost, canUseCoinBoost, rushLeft, ownsPro,
  genReady, startGeneration, genPerk, genPerkState, buyGenPerk, nextGenFeathers, farmStart, journeyLine,
} from './state.js';
import { fmt, fmtTime, setNumberStyle } from './util.js';
import { drawRooster, drawHouse, drawCoop, drawPetAt, drawHen, ico } from './sprites.js';
import { loadBoard } from './leaderboard.js';
import { sfx, applyVolumes, unlockAudio } from './audio.js';
import { shop, onShopChange, priceOf, packOffer, adsEnabled, watchAd, buy as buyProduct, restorePurchases, supportId, adPrivacyOptions, storeOnlyInApp, adsOnlyInApp, storeFootNote } from './shop.js';
import { buzz, isNative, isIOS, applySystemBars } from './native.js';
import { coinDisplay, setCoinRefresh, setTrophyGate } from './fx.js';
import { LANGS, t, currentLang } from './i18n.js';
import { cloud, signInCloud, uploadNow, onCloudChange } from './cloud.js';
import { notifyAvailable, askPermission, cancelReminders } from './notify.js';
import { deleteAccount, frenzyLeft } from './collective.js';
import { onCoFarm, mainFarms } from './state.js';
import { ORDERS, ORDER_WHO, MILESTONE_FARMS, MILESTONES, milestoneCoins } from './data.js';
import { seenNow, ordersSync, claimOrder, orderDone, orderLeft, ordersReady, takeOrdersGone, ordersPaused, ordersOn, hasMilestone, milesCount } from './state.js';
import { PET_IDS, CO, LEGEND_PETS, treatsPerSeason, SHOW, SHOW_ITEMS, seasonOf, showSetOf, BREEDS, BREED_IDS, BREED_SET_IDS, BREED_TABLE, breedInfo } from './data.js';
import { ownsPass, breedOwned, breedsOwned, breedsOn } from './state.js';
import { setName } from './state.js';
import { NAME_MAX, NAME_WHY } from './namecheck.js';
// The Collective menu (coui.js) loads after this file and fills these in
export const coHooks = { close: () => {}, isOpen: () => false };
// ...and so does the pets screen (petui.js)
export const petHooks = { open: () => {}, close: () => {}, isOpen: () => false };
// ...and the County Show panel (showui.js)
export const showHooks = { open: () => {}, close: () => {}, isOpen: () => false };

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

// the achievement trophy waits until no panel, popup or message is showing
// also waits while the team menu is open or a member's farm is being visited
setTrophyGate(() => !current && !modalOpen && !inMiniGame() && !$('toasts').children.length && !document.querySelector('#copanel.open, #petpanel.open, #showpanel.open') && !$('app').classList.contains('visiting'));
// Skill coins fly to the counter, which then rolls up (fx.js)
setCoinRefresh(() => { const e = $('coins'); if (e) statText(e, fmt(coinDisplay(G.s.coins))); });
let buyMode = 1;
let current = null;   // { tab, panel }
let tickHandle = 0;

// ---------- toasts / modal ----------
// Messages at the top of the farm. Every one can be closed with its X (or a tap), and each stays up
// just long enough to read: 1.5 s plus 45 ms per character, between 2 and 5.5 s.
export const readTime = (msg) => Math.min(5500, Math.max(2000, 1500 + 45 * String(msg).length));
// A message already on screen is never shown twice, so repeated taps don't stack copies.
const shownToasts = new Set();
// While a panel is open, messages the player didn't just cause (a coop filling up, a golden egg from
// the collector, new challenges) wait until it closes, so they never cover the panel or its close
// button. Answers to a tap still show at once. Waiting messages older than a minute are dropped.
let lastInput = 0;
document.addEventListener('pointerdown', () => { lastInput = performance.now(); }, true);
document.addEventListener('keydown', () => { lastInput = performance.now(); }, true);
const heldToasts = [];
function releaseToasts() {
  const now = Date.now(), list = heldToasts.splice(0).filter((h) => now - h.at < 60e3);
  list.forEach((h, i) => setTimeout(() => toast(h.msg, h.icon, h.opts), 300 + i * 200));
}
// The pet games (petui.js) hold every message and popup until the game ends
const inMiniGame = () => document.body.classList.contains('minigame');
export const inMiniGameNow = () => inMiniGame();
export function holdForMiniGame(on) { modalsHeld = on; if (!on) { releaseToasts(); showNextModal(); } }
export function toast(msg, icon, opts = {}) {
  if (inMiniGame() || (current && performance.now() - lastInput > 800)) {
    if (!heldToasts.some((h) => h.msg === msg)) heldToasts.push({ msg, icon, opts, at: Date.now() });
    if (heldToasts.length > 3) heldToasts.shift();
    return;
  }
  if (shownToasts.has(msg)) return;
  shownToasts.add(msg);
  const t = el('div', 'toast' + (opts.tip ? ' tip' : ''));
  t._msg = msg;
  if (icon) t.innerHTML = ico(icon);
  t.appendChild(el('span', 'msg')).textContent = msg;
  const x = el('button', 'tclose', ico('close'));
  x.type = 'button';
  x.setAttribute('aria-label', 'Close message');
  t.appendChild(x);
  const close = () => { shownToasts.delete(msg); t.classList.add('gone'); setTimeout(() => t.remove(), 150); };
  t.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); close(); });
  $('toasts').appendChild(t);
  while ($('toasts').children.length > 3) { const old = $('toasts').firstChild; if (old._msg) shownToasts.delete(old._msg); old.remove(); }
  const life = readTime(msg);
  t.style.animationDuration = life + 'ms';
  setTimeout(close, life);
}

// Popups are queued: one shows at a time, and none show before the player presses Play.
// Every popup has a fixed header with its title and an X; only the inside scrolls.
const modalQueue = [];
let modalOpen = false, modalsHeld = true, modalOpenedAt = 0;
let modalBack = null; // what the Android back button does for the open popup
let modalX = null;    // what the popup's X does
// A popup can open on the finger-down of a tap; the click that follows must not press its button.
document.addEventListener('click', (e) => {
  if (modalOpen && performance.now() - modalOpenedAt < 400 && e.target.closest && e.target.closest('#modal')) { e.stopPropagation(); e.preventDefault(); }
}, true);
function modalFrame() {
  const frame = $('modalcard');
  let inner = $('modalinner');
  if (!inner) {
    frame.innerHTML = '';
    const x = el('button', 'modalx', ico('close'));
    x.id = 'modalx'; x.type = 'button'; x.setAttribute('aria-label', 'Close');
    x.onclick = () => { if (modalOpen && performance.now() - modalOpenedAt > 300) (modalX || closeModal)(); };
    const head = el('div', '');
    head.id = 'modalhead';
    head.appendChild(x);
    inner = el('div', '');
    inner.id = 'modalinner';
    frame.append(head, inner);
  }
  return inner;
}
function liftTitle(inner) {
  const head = $('modalhead');
  head.querySelectorAll('h3').forEach((h) => h.remove());
  const h = inner.firstElementChild;
  if (h && h.tagName === 'H3') head.insertBefore(h, head.firstChild);
}
function showNextModal() {
  if (modalOpen || modalsHeld || !modalQueue.length) return;
  modalOpen = true;
  modalOpenedAt = performance.now();
  const card = modalFrame();
  card.innerHTML = '';
  card.scrollTop = 0;
  modalBack = null; modalX = null;
  $('modalx').hidden = false;
  // a popup that fails to build must not block every popup after it
  try { modalQueue.shift()(card, closeModal); } catch (e) { console.error(e); modalOpen = false; card.innerHTML = ''; setTimeout(showNextModal, 0); return; }
  liftTitle(card);
  // default back and X: a popup with one main button presses it (OK, Great); otherwise it just closes
  const one = () => { const bs = card.querySelectorAll('.big'); if (bs.length === 1) bs[0].click(); else closeModal(); };
  if (!modalBack) modalBack = one;
  if (!modalX) modalX = one;
  $('modal').hidden = false;
}
function closeModal() {
  $('modal').hidden = true;
  modalOpen = false;
  modalBack = null;
  showNextModal();
}
export const popupOpen = () => modalOpen;
export function releaseModals() { modalsHeld = false; showNextModal(); }
// Android back button: close the top-most popup or panel. Returns true if something closed.
export function backPressed() {
  if (modalOpen) { if (performance.now() - modalOpenedAt > 300 && modalBack) modalBack(); return true; }
  if (current) { closeSheet(); return true; }
  return false;
}
export function modal(html, buttonText = 'OK', onClose) {
  modalQueue.push((card, close) => {
    card.innerHTML = html;
    const b = el('button', 'big', buttonText);
    b.onclick = () => { close(); if (onClose) onClose(); };
    card.appendChild(b);
  });
  showNextModal();
}
// A popup with several answers. buttons: [{ text, onClick, alt, danger, cancel }]. The X presses the
// cancel button (or just closes); the back button does the same.
export function choice(html, buttons, opts = {}) {
  modalQueue[opts.first ? 'unshift' : 'push']((card, close) => {
    card.innerHTML = html;
    if (opts.noX) $('modalx').hidden = true;
    for (const bt of buttons) {
      const b = el('button', `big wide${bt.alt ? ' alt' : ''}${bt.danger ? ' danger' : ''}`, bt.text);
      b.onclick = () => { if (bt.hold) modalsHeld = true; close(); bt.onClick(); };   // hold: keep other popups queued (pet game replay)
      card.appendChild(b);
      if (bt.cancel) modalX = () => b.click();
    }
    if (!modalX) modalX = close;
    modalBack = modalX;
  });
  showNextModal();
}
// The older yes/cancel popup, kept for its callers.
export const confirmBox = (html, okText, onOk) => choice(html, [{ text: okText, onClick: onOk }, { text: 'Cancel', alt: true, cancel: true, onClick: () => {} }]);
// A popup built by code (Settings, Save backup): build(card, close) fills it in.
export function customModal(build) { modalQueue.push(build); showNextModal(); }
// A popup to type a name (the rooster's or a pet's). save(name) returns { r: 'ok' } or { r: 'bad', why }
// (why is a key of NAME_WHY), or { r: 'points' } when renaming costs a pet skill point the pet doesn't have.
export function nameDialog({ title, value = '', note = '', save: onSave }) {
  customModal((card, close) => {
    card.appendChild(el('h3', '', title));
    if (note) card.appendChild(el('p', 'note', note));
    const inp = el('input');
    inp.type = 'text'; inp.maxLength = NAME_MAX; inp.value = value; inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.setAttribute('data-noi18n', '');
    card.appendChild(inp);
    const err = card.appendChild(el('p', 'note bad', ''));
    err.hidden = true;
    const ok = el('button', 'big wide', 'Save');
    ok.onclick = () => {
      const r = onSave(inp.value);
      if (r && r.r === 'ok') { close(); return; }
      err.hidden = false;
      err.textContent = r && r.r === 'bad' ? NAME_WHY[r.why] : r && r.r === 'points' ? 'Changing a name costs 1 pet skill point. Level your pet up in the pet games to get one.' : 'That name did not change.';
      sfx.full(); buzz('light');
    };
    const no = el('button', 'big wide alt', 'Cancel');
    no.onclick = close;
    card.append(ok, no);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok.click(); });
    setTimeout(() => inp.focus(), 50);
  });
}

// ---------- buying feel (from Spudillion) ----------
// A Buy button the player can't afford yet fills up as the money comes in, and gives a little pop
// when it turns green. blocked: maxed or locked (greyed, no fill).
function afford(btn, have, cost, blocked = false) {
  const no = blocked || !(have >= cost);
  btn.classList.toggle('no', no);
  const fill = no && !blocked && cost > 0 && isFinite(cost) ? (Math.floor(Math.min(1, Math.max(0, have / cost)) * 40) / 40).toFixed(3) : '';
  if (btn._fill !== fill) { btn._fill = fill; btn.classList.toggle('filling', !!fill); btn.style.setProperty('--fill', fill || '0'); }
  if (btn._wasShort && !no) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
  btn._wasShort = no && !blocked;
}
document.addEventListener('animationend', (e) => { if (e.animationName === 'pop') e.target.classList.remove('pop'); });
// Feedback when a purchase can't happen, so a tap never looks ignored.
let lastDenied = 0;
function denied(btn, msg = 'Not enough cash yet') {
  btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope');
  sfx.cluck(); buzz('denied');
  if (msg && Date.now() - lastDenied > 1200) { lastDenied = Date.now(); toast(msg); }
}
// Hold a Buy or Learn button to keep buying, faster the longer it's held. act(repeat) buys once and
// returns true; on a repeat a failed buy just stops (no message).
let lastBuyFx = 0;
function bought() {
  const now = performance.now();
  if (now - lastBuyFx < 90) return; // fast repeats: not every purchase needs a sound
  lastBuyFx = now; sfx.buy(); buzz('medium');
}
function holdToBuy(btn, act) {
  let timer = 0, n = 0, x0 = 0, y0 = 0;
  const stop = () => { clearTimeout(timer); timer = 0; };
  const step = () => {
    if (!btn.isConnected || !act(true)) { stop(); return; }
    n++;
    timer = setTimeout(step, Math.max(45, 220 * Math.pow(0.85, n)));
  };
  btn.addEventListener('pointerdown', (e) => {
    n = 0; x0 = e.clientX; y0 = e.clientY; stop();
    try { btn.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
    timer = setTimeout(step, 420);
  });
  btn.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) stop(); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, stop);
  btn.onclick = () => { if (n > 0) { n = 0; return; } act(false); };
}
// Hold an upgrade or skill (not its button) to see exactly what the next purchase changes.
function longPress(target, fn) {
  let timer = 0, x0 = 0, y0 = 0;
  const stop = () => { clearTimeout(timer); timer = 0; };
  target.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    x0 = e.clientX; y0 = e.clientY; stop();
    timer = setTimeout(() => { timer = 0; buzz('tick'); fn(); }, 450);
  });
  target.addEventListener('pointermove', (e) => { if (timer && Math.hypot(e.clientX - x0, e.clientY - y0) > 8) stop(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) target.addEventListener(ev, stop);
  target.addEventListener('contextmenu', (e) => e.preventDefault());
}
// What changing the save (change() returns an undo) does to the numbers, as "before → after" rows.
// coop: also show that coop's own numbers.
function whatIf(change, coop = -1) {
  const snap = () => {
    const st = G.st, o = { batch: st.batch, hatchTime: st.hatchTime, valueMult: st.valueMult, collectEvery: st.collectEvery, gold: st.goldenChance, tap: st.tapBonus, cashRate: st.cashRate, autoHatch: st.autoHatch, autoCollect: st.autoCollect };
    if (coop >= 0) { const q = st.coop[coop]; Object.assign(o, { cap: q.cap, eggCap: q.eggCap, interval: q.interval, value: q.value }); }
    return o;
  };
  const before = snap();
  const undo = change();
  recalc();
  const after = snap();
  undo();
  recalc();
  const LINES = [
    ['cap', 'Chicken space', (v) => fmt(v)], ['eggCap', 'Eggs the nests hold', (v) => fmt(v)], ['interval', 'Seconds per egg, per hen', (v) => v.toFixed(2)],
    ['value', 'Cash per egg here', (v) => fmt(v)], ['batch', 'Chickens per hatch', (v) => fmt(v)], ['hatchTime', 'Seconds between hatches', (v) => v.toFixed(2)],
    ['valueMult', 'Egg cash multiplier', (v) => `x${v.toFixed(2)}`], ['collectEvery', 'Seconds between collections', (v) => v.toFixed(1)],
    ['gold', 'Golden egg chance', (v) => `${(v * 100).toFixed(2)}%`], ['tap', 'Cash when you tap a coop', (v) => `x${v.toFixed(2)}`], ['cashRate', 'Cash per second', (v) => fmt(v)],
  ];
  const rows = [];
  for (const [k, label, f] of LINES) {
    if (before[k] === undefined) continue;
    const a = f(before[k]), b = f(after[k]);
    if (a !== b) rows.push(`<div class="whatif"><span>${label}</span><b>${a}<i aria-label="to"></i>${b}</b></div>`);
  }
  for (const [k, label] of [['autoHatch', 'Auto Hatchery'], ['autoCollect', 'Egg Collector']]) if (!before[k] && after[k]) rows.push(`<div class="whatif"><span>${label}</span><b><span>Off</span><i aria-label="to"></i><span>On</span></b></div>`);
  return rows.join('');
}
// change one level map (a coop, G.s.hu, G.s.skills) by n for a what-if, and put it back after
const plusLevels = (obj, id, n) => () => { const old = obj[id]; obj[id] = (old || 0) + n; return () => { if (old === undefined) delete obj[id]; else obj[id] = old; }; };
function details(title, desc, rowsHtml, costLine) {
  modal(`<h3>${title}</h3><p class="note">${desc}</p>${rowsHtml ? `<div class="whatifs"><small>Next purchase</small>${rowsHtml}</div>` : '<p class="note">This changes how things work rather than a number.</p>'}${costLine ? `<p class="note">${costLine}</p>` : ''}`, 'Close');
}
// How holding works: a note at the top of Coops, House and Skills, the first 3 times they open
function holdTip(root) {
  const n = Number(G.s.holdTip) || 0;
  if (n >= 3 || G.s.tut < 99) return; // after the guided start
  G.s.holdTip = n + 1; save();
  root.appendChild(el('div', 'note tipnote', 'Tip: hold a Buy button to keep buying. Hold a name to see what the next one changes.'));
}

// ---------- coops: ask before building ----------
export function askBuyCoop() {
  const n = ownedCount();
  if (n >= MAX_COOPS) { toast('All six coops are built!'); return; }
  const cost = nextCoopCost();
  confirmBox(`<h3>${ico('coop')} Build Coop ${n + 1}?</h3><p>Costs ${ico('cash')} <b>${fmt(cost)}</b>. Its eggs pay x${eggValue(n)} as much as Coop 1's.</p>`,
    G.s.cash >= cost ? 'Build it' : `Need ${ico('cash')} ${fmt(cost)}`, () => {
      if (buyCoop()) sfx.buy(); else toast('Not enough cash yet');
    });
}

// ---------- rooster preview ----------
// A pet on its own, the size of a rooster thumbnail (Store rows, achievements)
export function petThumb(id, scale = 2) {
  const cv = el('canvas');
  cv.width = 24 * scale; cv.height = 30 * scale;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false; c.scale(scale, scale);
  drawPetAt(c, id, 12, 24, 0, 1, true);
  return cv;
}
export function roosterCanvas(look, scale, bgColor, w = 24, h = 30, o = {}) {
  const cv = el('canvas');
  cv.width = w * scale; cv.height = h * scale;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  if (bgColor) { c.fillStyle = bgColor; c.fillRect(0, 0, cv.width, cv.height); }
  c.scale(scale, scale);
  drawRooster(c, look, (w - 24) / 2 + (o.dx || 0), (h - 30) / 2 + (o.dy || 0), { t: 0, facing: 1 });
  return cv;
}

// ---------- HUD, coop selector and alert ----------
// Late-game numbers like "10.00Qa" don't fit the top bar at full size on narrow phones: shrink them a little.
function statText(e, txt) {
  if (e._txt === txt) return;
  e._txt = txt; e.textContent = txt;
  e.classList.toggle('long', txt.length === 5 || txt.length === 6);
  e.classList.toggle('xlong', txt.length >= 7);
}
let lastHud = '', lastBar = '';
export function updateHud() {
  const s = G.s, st = G.st;
  const cost = nextFarmCost();
  const pct = allFarmsOwned() ? 100 : Math.min(100, (s.cash / cost) * 100);
  const onCo = onCoFarm(), key = [Math.floor(s.cash), s.coins, Math.floor(s.total), s.farms, pct.toFixed(1), onCo, s.gen].join('|');
  if (key !== lastHud) {
    lastHud = key;
    statText($('cash'), fmt(s.cash));
    statText($('coins'), fmt(coinDisplay(s.coins)));
    statText($('total'), fmt(Math.floor(s.total)));
    $('app').classList.toggle('cofarm', onCo);
    const gb = $('genbadge'), gen = onCo ? 1 : s.gen;
    gb.hidden = gen < 2;
    $('farmbar').classList.toggle('gen', gen >= 2);
    if (gen >= 2) gb.textContent = `Gen ${gen}`;
    $('farmname').textContent = onCo ? `Collective farm (${s.farms + 1}/${MAX_FARMS})` : farmName(s.farms) + (s.farms ? ` (${s.farms + 1}/${MAX_FARMS})` : '');
    $('farmfill').style.width = pct + '%';
    $('farmpct').innerHTML = allFarmsOwned() ? (onCo ? 'Top level!' : 'All 100 farms owned!') : `${onCo ? 'Next level' : 'Next farm'} ${ico('cash')} ${fmt(cost)}`;
  }
  // cash boost: a small chip with the time left (tap it for the Store)
  const bl = boostLeft(), rl = rushLeft(), fl = onCoFarm() ? frenzyLeft() : 0, chip = $('boostchip'), bkey = `${bl > 0 ? Math.ceil(bl / 60) : 0}|${rl > 0 ? Math.ceil(rl / 60) : 0}|${fl > 0 ? Math.ceil(fl / 60) : 0}`;
  if (chip._k !== bkey) {
    chip._k = bkey; chip.hidden = !bl && !rl && !fl;
    const m = (bl ? BOOST.mult : 1) * (rl ? COIN_BOOSTS[0].mult : 1), left = Math.min(...[bl, rl].filter((x) => x > 0), Infinity);
    chip.innerHTML = (bl || rl ? `x${m} ${ico('cash')} <span>${fmtTime(left)}</span>` : '') + (fl ? ` x2 ${ico('egg')} <span>${fmtTime(fl)}</span>` : '');
  }
  // coop chips and the alert banner
  const n = ownedCount();
  const nests = s.coops.map((c, i) => (c.own ? `${c.chickens}/${st.coop[i].cap}/${Math.floor(c.eggs) >= st.coop[i].eggCap ? 1 : 0}` : '')).join(',');
  // the next goal shows from the start; during the tutorial its bubble gives the instructions, so the bar doesn't repeat them
  const goal = nextGoal(), tutDone = s.tut >= 99;
  const bk = [tutDone ? 1 : 0, s.sel, n, nests, s.cash >= nextCoopCost() ? 1 : 0, st.autoCollect ? 1 : 0, goal ? `${goal.a.id}:${Math.floor(goal.v)}` : ''].join('|');
  if (bk === lastBar) return;
  lastBar = bk;
  const bar = $('coopbar');
  bar.innerHTML = '';
  s.coops.forEach((c, i) => {
    const b = el('button', '');
    if (c.own) {
      const full = coopFull(i);
      b.className = (s.sel === i ? 'sel ' : '') + (full ? 'full' : '');
      b.innerHTML = `${i + 1}<small>${full ? 'FULL' : `${c.chickens}/${st.coop[i].cap}`}</small>`;
      b.onclick = () => { unlockAudio(); selectCoop(i); sfx.cluck(); lastBar = ''; };
    } else if (i === n) {
      b.className = 'next';
      b.innerHTML = `+<small>${ico('cash')}${fmt(nextCoopCost())}</small>`;
      b.onclick = () => { unlockAudio(); askBuyCoop(); };
    } else {
      b.className = 'locked';
      b.innerHTML = `–<small>&nbsp;</small>`;
      b.onclick = () => toast(`Build Coop ${n + 1} first.`);
    }
    b.setAttribute('aria-label', c.own ? `Send chickens to coop ${i + 1}` : `Coop ${i + 1}`);
    bar.appendChild(b);
  });
  const a = $('alert'), txt = $('alerttext');
  a.querySelectorAll('button').forEach((x) => x.remove());
  const sel = s.sel;
  if (coopFull(sel)) {
    const nx = nextOpenCoop(sel);
    a.className = 'warn';
    if (nx >= 0) {
      txt.textContent = `Coop ${sel + 1} is full! Send chickens to Coop ${nx + 1}?`;
      const b = el('button', '', `Send to ${nx + 1}`);
      b.onclick = () => { unlockAudio(); selectCoop(nx); sfx.cluck(); lastBar = ''; };
      a.appendChild(b);
    } else {
      txt.textContent = `All your coops are full! Upgrade space${n < MAX_COOPS ? ' or build the next coop' : ''}.`;
      const b = el('button', '', n < MAX_COOPS ? 'Build' : 'Upgrade');
      b.onclick = () => { if (n < MAX_COOPS) askBuyCoop(); else openTab('coops'); };
      a.appendChild(b);
    }
  } else {
    const full = s.coops.findIndex((c, i) => c.own && Math.floor(c.eggs) >= st.coop[i].eggCap);
    if (full >= 0 && !st.autoCollect) { a.className = 'warn'; txt.textContent = `Nests in Coop ${full + 1} are full. Tap it to collect eggs!`; }
    else if (goal) {
      // nothing urgent: show the nearest achievement to work towards
      a.className = 'goal';
      // separate pieces, so the achievement's own (already translated) text is reused
      txt.innerHTML = `Next goal: <span>${achText(goal.a)}</span> (${fmt(Math.floor(goal.v))}/${fmt(goal.a.goal)})`
        + (goal.a.reward.slot === 'pet' && !PET_IDS.some((p) => owns('pet', p)) ? '<div class="reward">Reward: your first pet!</div>' : '');   // a reward preview for the first pet
      if (tutDone) {
        const b = el('button', '', 'Goals');
        b.onclick = () => openTab('me', { view: 'ach' });
        a.appendChild(b);
      }
    } else { a.className = ''; txt.textContent = `Tap the house to hatch chickens. Tap a coop to collect eggs.`; }
  }
}

// ---------- panels ----------
const TITLES = { coops: 'Coops', house: 'Farmhouse', skills: 'Skill Tree', farms: 'Farms for Sale', daily: 'Daily Challenges', ranks: 'Top 100 Farmers', me: 'My Rooster', store: 'Store' };
const TAB_ICONS = { coops: 'coop', house: 'house', skills: 'skills', farms: 'farm', daily: 'daily', ranks: 'ranks', me: 'me' };

export function initTabs() {
  $('boostchip').onclick = () => openStore('coins');
  document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => openTab(b.dataset.tab); b.querySelector('span').innerHTML = ico(TAB_ICONS[b.dataset.tab]); });
  document.querySelectorAll('[data-ico]').forEach((e) => { e.innerHTML = ico(e.dataset.ico); });
  $('sheetclose').onclick = closeSheet;
}
export function closeSheet() {
  rememberScroll();
  $('sheet').hidden = true;
  current = null;
  clearInterval(tickHandle);
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.remove('on'));
  releaseToasts();
}
// Panels reopen where the player left them (until the game closes), unless opened to show something.
const scrollMemo = {};
const memoKey = (tab) => `${tab}:${tab === 'me' ? meView : tab === 'store' ? storeSlot : ''}`;
function rememberScroll() { if (current) scrollMemo[memoKey(current.tab)] = $('sheetbody').scrollTop; }
export const openTabName = () => (current ? current.tab : null);
export function openTab(tab, opts = {}) {
  if (inMiniGame()) return;   // a pet game is running
  coHooks.close(); petHooks.close(); showHooks.close();
  if (current && current.tab === tab && !opts.view) { closeSheet(); return; }
  buzz('tick');
  rememberScroll();
  const builders = { coops: panelCoops, house: panelHouse, skills: panelSkills, farms: panelFarms, daily: panelDaily, ranks: panelRanks, me: panelMe, store: panelStore };
  const panel = builders[tab](opts);
  current = { tab, panel };
  $('sheettitle').textContent = TITLES[tab];
  const body = $('sheetbody');
  body.innerHTML = '';
  body.appendChild(panel.el);
  body.scrollTop = 0;
  $('sheet').hidden = false;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  clearInterval(tickHandle);
  if (panel.update) { panel.update(); tickHandle = setInterval(panel.update, 250); }
  if (!opts.view && !storeFocus) body.scrollTop = scrollMemo[memoKey(tab)] || 0;
  if (tab === 'store') focusStoreItem();
}
// a new sub-page (Me's Wardrobe/Achievements, a Store page) fades in
export function fadeIn(node) { if (node && !reducedMotion()) node.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function buyModeBar(onChange) {
  const bar = el('div', 'seg');
  const btns = BUY_MODES.map((m) => {
    const b = el('button', m === buyMode ? 'on' : '', m === 'max' ? 'Max' : 'x' + m);
    b.onclick = () => { if (buyMode !== m) buzz('tick'); buyMode = m; btns.forEach((x, i) => x.classList.toggle('on', BUY_MODES[i] === m)); onChange(); };
    bar.appendChild(b);
    return b;
  });
  return bar;
}

function panelCoops() {
  const root = el('div');
  const rows = [];
  root.appendChild(buyModeBar(() => update()));
  holdTip(root);
  root.appendChild(el('div', 'note', 'Each coop you build costs more than the last, and so do its upgrades. Later coops lay more valuable eggs. Pick where new chickens walk with the numbers under the farm.'));
  for (let i = 0; i < MAX_COOPS; i++) {
    const row = el('div', 'row coop');
    row.dataset.coop = i;
    row.innerHTML = `<div class="ic">${ico('coop')}</div><div class="info"><b class="t"></b><small class="a"></small><small class="b"></small></div>`;
    const sendBtn = el('button', 'buy alt', '');
    const btns = el('div', 'btns');
    const bs = COOP_UPG.map((u) => {
      const b = el('button', 'buy', '');
      b.dataset.upg = u.id;
      holdToBuy(b, (repeat) => {
        if (buyCoopUpgrade(i, u.id, buyMode)) { bought(); update(); return true; }
        if (!repeat && G.s.coops[i][u.id] < u.max) denied(b);
        return false;
      });
      btns.appendChild(b);
      return b;
    });
    const buyNew = el('button', 'buy', '');
    buyNew.onclick = () => { if (i === ownedCount()) askBuyCoop(); };
    row.append(sendBtn, btns, buyNew);
    longPress(row.querySelector('.info'), () => {
      const c = G.s.coops[i];
      if (!c.own) return;
      const html = COOP_UPG.map((u) => (c[u.id] >= u.max ? '' : `<small>${u.name}: ${ico('cash')} ${fmt(bulkCost((l) => coopUpgradeCost(u.id, i, l), c[u.id], u.max, G.s.cash, buyMode).total)}</small>` + whatIf(plusLevels(c, u.id, Math.max(1, bulkCost((l) => coopUpgradeCost(u.id, i, l), c[u.id], u.max, G.s.cash, buyMode).n)), i))).join('');
      details(`Coop ${i + 1}`, i ? `Its eggs pay x${eggValue(i)} as much as Coop 1's.` : 'Your first coop. Later coops lay more valuable eggs.', html, `You have ${ico('cash')} ${fmt(G.s.cash)}.`);
    });
    sendBtn.onclick = () => { if (selectCoop(i)) { sfx.cluck(); toast(`New chickens go to Coop ${i + 1}`); update(); } };
    rows.push(() => {
      const c = G.s.coops[i], q = G.st.coop[i], n = ownedCount();
      row.classList.toggle('locked', !c.own && i !== n);
      row.querySelector('.t').textContent = `Coop ${i + 1}`;
      sendBtn.hidden = !c.own; btns.hidden = !c.own; buyNew.hidden = c.own || i !== n;
      if (!c.own) {
        row.querySelector('.a').textContent = i === n ? `Its eggs pay x${eggValue(i)} as much as Coop 1's.` : 'Build the coop before this one first.';
        row.querySelector('.b').textContent = '';
        buyNew.innerHTML = `Build<small>${ico('cash')} ${fmt(nextCoopCost())}</small>`;
        afford(buyNew, G.s.cash, nextCoopCost());
        return;
      }
      row.querySelector('.a').innerHTML = `${ico('hen')} ${c.chickens}/${q.cap} chickens · ${ico('egg')} ${Math.floor(c.eggs)}/${q.eggCap} in nests`;
      row.querySelector('.b').innerHTML = `${q.eggRate.toFixed(2)} eggs/s · ${ico('cash')} ${fmt(q.value)} each · ${fmt(q.cashRate)}/s`;
      sendBtn.textContent = G.s.sel === i ? 'Chickens go here' : 'Send chickens here';
      sendBtn.classList.toggle('no', G.s.sel === i);
      COOP_UPG.forEach((u, k) => {
        const owned = c[u.id];
        const b = bulkCost((l) => coopUpgradeCost(u.id, i, l), owned, u.max, G.s.cash, buyMode);
        const maxed = owned >= u.max;
        bs[k].innerHTML = maxed ? `${u.name}<small>MAX</small>` : `${u.name} Lv ${owned}${b.n > 1 ? ' x' + b.n : ''}<small>${u.id === 'cap' ? `+${fmt(capAt(owned + Math.max(1, b.n)) - capAt(owned))} chickens` : u.desc} · ${ico('cash')} ${fmt(b.total)}</small>`;
        afford(bs[k], G.s.cash, b.total, maxed);
      });
    });
    root.appendChild(row);
  }
  const update = () => rows.forEach((f) => f());
  return { el: root, update };
}

function panelHouse() {
  const root = el('div');
  const rows = [];
  const effect = (id) => {
    const st = G.st, s = G.s;
    switch (id) {
      case 'batch': return `${st.batch} chicken${st.batch > 1 ? 's' : ''} per hatch`;
      case 'hatch': return `One hatch every ${st.hatchTime.toFixed(2)}s`;
      case 'market': return `x${st.valueMult.toFixed(2)} cash per egg`;
      case 'autohatch': return s.hu.autohatch ? 'Active' : 'Not built';
      case 'autocollect': return s.hu.autocollect ? 'Active' : 'Not built';
      case 'collector': return s.hu.autocollect ? `Collects every ${st.collectEvery.toFixed(1)}s` : 'Needs the Egg Collector';
      default: return '';
    }
  };
  const icons = { batch: ico('hen'), hatch: ico('egg'), market: ico('cash'), autohatch: ico('coop'), autocollect: ico('egg'), collector: ico('daily') };
  root.appendChild(buyModeBar(() => update()));
  holdTip(root);
  const mk = (u) => {
    const row = el('div', 'row');
    row.dataset.hu = u.id;
    row.innerHTML = `<div class="ic">${icons[u.id]}</div><div class="info"><b>${u.name}<span class="lvl"></span></b><small>${u.desc}</small><small class="eff"></small></div>`;
    const btn = el('button', 'buy', '');
    row.appendChild(btn);
    holdToBuy(btn, (repeat) => {
      if (buyHouseUpgrade(u.id, buyMode)) { bought(); update(); return true; }
      if (!repeat && (G.s.hu[u.id] || 0) < u.max) denied(btn);
      return false;
    });
    longPress(row, () => {
      const owned = G.s.hu[u.id] || 0;
      if (owned >= u.max) { details(u.name, u.desc, '', u.max === 1 ? 'Built.' : 'Fully upgraded.'); return; }
      const b = bulkCost((l) => houseUpgradeCost(u, l), owned, u.max, G.s.cash, buyMode);
      details(u.name, u.desc, whatIf(plusLevels(G.s.hu, u.id, Math.max(1, b.n))), `Buy${b.n > 1 ? ' x' + b.n : ''}: ${ico('cash')} ${fmt(b.total)}. You have ${ico('cash')} ${fmt(G.s.cash)}.`);
    });
    rows.push(() => {
      const owned = G.s.hu[u.id] || 0, maxed = owned >= u.max;
      row.querySelector('.lvl').textContent = u.max === 1 ? '' : ` Lv ${owned}`;
      row.querySelector('.eff').textContent = effect(u.id);
      const b = bulkCost((l) => houseUpgradeCost(u, l), owned, u.max, G.s.cash, buyMode);
      btn.innerHTML = maxed ? (u.max === 1 ? `${ico('check')} Built` : 'MAX') : `Buy${b.n > 1 ? ' x' + b.n : ''}<small>${ico('cash')} ${fmt(b.total)}</small>`;
      afford(btn, G.s.cash, b.total, maxed);
    });
    return row;
  };
  root.appendChild(el('div', 'branch', 'Hatching'));
  HOUSE_UPG.filter((u) => u.kind === 'hatch').forEach((u) => root.appendChild(mk(u)));
  root.appendChild(el('div', 'branch', 'Selling'));
  HOUSE_UPG.filter((u) => u.kind === 'market').forEach((u) => root.appendChild(mk(u)));
  root.appendChild(el('div', 'branch', 'Automation'));
  HOUSE_UPG.filter((u) => u.kind === 'auto').forEach((u) => root.appendChild(mk(u)));
  const update = () => rows.forEach((f) => f());
  return { el: root, update };
}

function farmThumb(k) {
  const th = THEMES[k % THEMES.length];
  const cv = el('canvas', 'pv');
  cv.width = 24; cv.height = 26;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.fillStyle = th.sky[0]; c.fillRect(0, 0, 24, 8);
  c.fillStyle = th.g1; c.fillRect(0, 8, 24, 18);
  c.fillStyle = th.path; c.fillRect(10, 16, 4, 10);
  c.fillStyle = th.wall; c.fillRect(5, 11, 14, 8);
  c.fillStyle = th.roof; c.fillRect(3, 8, 18, 3); c.fillRect(6, 6, 12, 2);
  c.fillStyle = '#4a2a18'; c.fillRect(10, 14, 4, 5);
  c.fillStyle = th.tree; c.fillRect(0, 14, 3, 5); c.fillRect(21, 14, 3, 5);
  return cv;
}
const FARM_ROWS = 12;   // how many upcoming farms are listed at once
function panelFarms() {
  if (onCoFarm()) return panelCoLevels();
  const root = el('div');
  const card = el('div', 'farmcard');
  card.append(el('h3'), el('div', 'cur'), el('div', 'bar', '<i></i><em></em>'));
  const info = el('div', 'note');
  const list = el('div');
  const genCard = el('div', 'farmcard gencard'), genBtn = el('button', 'big', '');
  genBtn.onclick = () => askGeneration();
  genCard.append(el('h3'), el('div', 'cur'), el('div', 'genfacts'), genBtn);
  const treeRoot = el('div'), treeHead = el('div', 'note');
  root.append(card, genCard, treeRoot, info, el('div', 'branch', 'Farms for sale'), list);
  const tree = buildGenTree(treeRoot, treeHead);
  let built = -1;
  const ask = (j) => {
    const n = G.s.farms + j;
    if (j > 0) { toast('Buy the farm before this one first.'); return; }
    if (!canBuyFarm()) { toast('You need more cash for a new farm.'); return; }
    const keep = farmStart({ coops: ownedCount(), hu: G.s.hu }, n + 1);   // what comes along to the new farm
    confirmBox(`<h3>Buy ${farmName(n + 1)}?</h3><p>You start over on a fresh farm with ${keep.coops > 1 ? `${keep.coops} coops already built` : 'one coop'}. Your skills, coins, cosmetics and daily streak stay.</p>` +
      (keep.auto.length ? `<p>${keep.auto.length > 1 ? 'Your Auto Hatchery and Egg Collector come with you.' : `Your ${keep.auto[0] === 'autohatch' ? 'Auto Hatchery' : 'Egg Collector'} comes with you.`}</p>` : '') +
      `<p>Eggs will pay <b>x${(1 + FARM_BONUS).toFixed(2)}</b> more for each farm you own, you get ${ico('coin')} <b>${farmCoinsAt(n)}</b>, and you unlock <b>${itemOf(FARM_REWARDS[n].slot, FARM_REWARDS[n].id).name}</b>.</p>`,
      `Buy for ${ico('cash')} ${fmt(farmCostAt(n))}`, () => { buyFarm(); closeSheet(); });
  };
  const rebuild = () => {
    built = G.s.farms;
    list.innerHTML = '';
    if (allFarmsOwned()) { list.appendChild(el('div', 'note', 'You own all 100 farms and every farm reward. Start a new generation to play them again with lasting bonuses.')); return; }
    const last = Math.min(BUYABLE_FARMS, G.s.farms + FARM_ROWS);
    for (let n = G.s.farms, j = 0; n < last; n++, j++) {
      const row = el('div', 'row' + (j ? ' locked' : ''));
      const rw = FARM_REWARDS[n], item = itemOf(rw.slot, rw.id);
      if (rw.slot === 'theme') { const sw = el('div', 'swatch'); sw.style.background = `linear-gradient(${item.sky[0]} 0 28%, ${item.g1} 28% 70%, ${item.path} 70%)`; row.appendChild(sw); }
      else { row.appendChild(roosterCanvas({ ...G.s.look, [rw.slot]: rw.id }, 2, null, 24, 30)); row.lastChild.className = 'pv'; }
      row.appendChild(el('div', 'info', `<b>${farmName(n + 1)}</b><small>Farm ${n + 2} of ${MAX_FARMS} · eggs pay x${Math.pow(1 + FARM_BONUS, n + 1).toFixed(2)} in total</small><small>Unlocks <b>${item.name}</b> · ${farmCoinsAt(n)} ${ico('coin')} coins</small>`));
      const b = el('button', 'buy', `${j ? 'Locked' : 'Buy'}<small>${ico('cash')} ${fmt(farmCostAt(n))}</small>`);
      b.dataset.j = j;
      b.onclick = () => ask(j);
      row.appendChild(b);
      list.appendChild(row);
    }
    if (last < BUYABLE_FARMS) list.appendChild(el('div', 'note', `${BUYABLE_FARMS - last} more farms ahead, up to farm ${MAX_FARMS}.`));
  };
  const update = () => {
    const s = G.s, cost = nextFarmCost();
    if (built !== s.farms) rebuild();
    card.querySelector('h3').textContent = farmName(s.farms);
    card.querySelector('.cur').textContent = s.farms ? `Your farm ${s.farms + 1} of ${MAX_FARMS}. Eggs pay x${G.st.farmMult.toFixed(2)}.` : `Your first farm. There are ${MAX_FARMS} in all, and each one you buy unlocks a new look for your rooster.`;
    card.querySelector('.bar i').style.width = (allFarmsOwned() ? 100 : Math.min(100, (s.cash / cost) * 100)) + '%';
    card.querySelector('.bar em').innerHTML = allFarmsOwned() ? 'Complete' : `${ico('cash')} ${fmt(s.cash)} / ${fmt(cost)}`;
    const first = list.querySelector('button[data-j="0"]');
    if (first) afford(first, G.s.cash, nextFarmCost(), allFarmsOwned());
    list.querySelectorAll('button:not([data-j="0"])').forEach((b) => b.classList.add('no'));
    info.textContent = `Buying a farm resets your cash, coops and farmhouse upgrades, but the Auto Hatchery and Egg Collector stay, and from farm ${REBUILD.fromFarm} your coops come back already built. Skills, coins, achievements and outfits stay, and every farm multiplies your egg cash.`;
    // all 100 farms owned: the New Generation card
    genCard.hidden = !genReady();
    if (genReady()) {
      const g = s.gen + 1;
      genCard.querySelector('h3').textContent = `Generation ${g} is ready`;
      genCard.querySelector('.cur').textContent = 'Your rooster can hand the farms down to its chick and start again from farm 1.';
      genCard.querySelector('.genfacts').innerHTML = genFacts(g).map((f) => `<div class="gf">${f}</div>`).join('');
      genBtn.textContent = `Start generation ${g}`;
    }
    tree.update();
  };
  return { el: root, update };
}
// What the next generation brings, one line each (the card and the confirm popup)
function genFacts(g) {
  const looks = GEN_LOOKS.find((l) => l.gen === g);
  return [
    `Eggs pay <b>x${genMult(g).toFixed(2)}</b> on every farm, up from <b>x${genMult(g - 1).toFixed(2)}</b>.`,
    `You get ${ico('feather')} <b>${genFeathers(g - 1)}</b> Golden Feathers for the Generation tree.`,
    looks ? `A new look: <b>${itemOf('feather', looks.feather).name}</b> and <b>${itemOf('comb', looks.comb).name}</b>.` : '',
    `Farms pay ${Math.round(GEN.coinShare * 100)}% of their skill coins, and every ${GEN.repeatEvery}th farm also gives ${ico('feather')} <b>${GEN.repeatFeathers}</b>.`,
  ].filter(Boolean);
}
// The confirm popup: what starts over and what stays. The player always decides; nothing starts by itself.
function askGeneration() {
  if (!genReady()) { toast(onCoFarm() ? 'Go back to your own farm first.' : 'Buy all 100 farms first.'); return; }
  const g = G.s.gen + 1;
  confirmBox(`<h3>Start generation ${g}?</h3><p>Your rooster hands the farms down to its chick, and you start again from farm 1.</p>`
    + genFacts(g).map((f) => `<p>${f}</p>`).join('')
    + '<p><b>Starts over:</b> cash, coops, farmhouse upgrades and your farms.</p>'
    + '<p><b>You keep:</b> skills and coins, the Egg Jar, every look, Store purchases and Pro Farmer, achievements, pets, Heritage Breeds, the County Show, your Collective, daily progress, your name and settings.</p>',
    `Start generation ${g}`, () => { if (startGeneration()) closeSheet(); });
}
// "Now: ..." for a Generation tree perk at level l
function perkNow(p, l) {
  if (!l) return '';
  if (p.id === 'hatchery') return `Now: Warm Incubator and Faster Collector at level ${l * GEN_HEIRLOOM.perLevel}`;
  if (p.id === 'coops') return `Now: Coop Space and Laying Speed +${l * GEN_FARMHANDS.perLevel}`;
  if (p.id === 'gild') return 'Unlocked';
  const v = Object.values(p.fx)[0] * l;
  return `Now: ${p.id === 'land' ? '-' : '+'}${Math.round(v * 100)}%`;
}
// The Generation tree (Farms tab): Golden Feathers buy lasting perks, shown once the player has reached farm 100
function buildGenTree(root, head) {
  const rows = [];
  root.append(el('div', 'branch', `Generation tree<span class="bdesc"> · Golden Feathers buy lasting perks</span>`), head);
  for (const p of GEN_PERKS) {
    const row = el('div', 'row skill');
    row.innerHTML = '<div class="info"><b class="nm"></b><small class="ds"></small><small class="ef"></small></div>';
    const btn = el('button', 'buy coin', '');
    row.appendChild(btn);
    btn.onclick = () => {
      if (buyGenPerk(p.id)) { bought(); save(); tree.update(); return; }
      const st = genPerkState(p.id);
      if (!st.maxed) denied(btn, 'Not enough Golden Feathers yet');
    };
    rows.push(() => {
      const st = genPerkState(p.id);
      row.querySelector('.nm').innerHTML = `${p.name}<span class="lvl"> ${st.l}/${p.max}</span>`;
      row.querySelector('.ds').textContent = p.desc;
      row.querySelector('.ef').textContent = perkNow(p, st.l);
      btn.innerHTML = st.maxed ? 'MAX' : `Learn<small>${ico('feather')} ${fmt(st.cost)}</small>`;
      afford(btn, G.s.feathers, st.cost, st.maxed);
    });
    root.appendChild(row);
  }
  const tree = {
    update: () => {
      const s = G.s, show = s.gen > 1 || s.feathers > 0 || Math.max(s.bestFarms || 0, s.farms) >= BUYABLE_FARMS;
      root.hidden = !show;
      if (!show) return;
      head.innerHTML = `You have <b>${fmt(s.feathers)}</b> ${ico('feather')} Golden Feathers. You get more with every new generation. The perks stay for good.`;
      rows.forEach((f) => f());
    },
  };
  return tree;
}

// ---------- the Farms tab on the Collective farm ----------
function panelCoLevels(el2 = el) {
  const root = el2('div');
  const card = el2('div', 'farmcard');
  card.append(el2('h3'), el2('div', 'cur'), el2('div', 'bar', '<i></i><em></em>'));
  const b = el2('button', 'big', '');
  b.onclick = () => {
    if (!canBuyFarm()) { toast('You need more cash for the next level.'); return; }
    confirmBox(`<h3>Go to level ${G.s.farms + 2}?</h3><p>The Collective farm starts over with one coop, and its eggs pay x${(1 + FARM_BONUS).toFixed(2)} more. Collective levels don't give skill coins or looks.</p>`,
      `Buy for ${ico('cash')} ${fmt(farmCostAt(G.s.farms))}`, () => { buyFarm(); closeSheet(); });
  };
  const home = el2('div', 'note', 'Your own farm has all 100 farms. Go back to it to start a new generation.');
  root.append(card, b, home, el2('div', 'note', 'This is your Collective farm for the week. Every egg you collect here counts for the group. It starts over at level 1 each Monday. Your own farm waits for you, and keeps earning while you are away.'));
  const update = () => {
    const s = G.s, cost = nextFarmCost();
    card.querySelector('h3').textContent = `Collective farm · level ${s.farms + 1} of ${CO.maxLevel + 1}`;
    card.querySelector('.cur').textContent = `Eggs pay x${G.st.farmMult.toFixed(2)}.`;
    card.querySelector('.bar i').style.width = (allFarmsOwned() ? 100 : Math.min(100, (s.cash / cost) * 100)) + '%';
    card.querySelector('.bar em').innerHTML = allFarmsOwned() ? 'Top level!' : `${ico('cash')} ${fmt(s.cash)} / ${fmt(cost)}`;
    b.innerHTML = allFarmsOwned() ? 'Top level reached' : `Next level ${ico('cash')} ${fmt(cost)}`;
    b.classList.toggle('no', !canBuyFarm());
    home.hidden = mainFarms() < BUYABLE_FARMS;
  };
  return { el: root, update };
}

// ---------- skill tree ----------
const effectText = (k, l) => {
  const parts = [];
  for (const [key, v] of Object.entries(k.add || {})) parts.push([key, v * l]);
  return parts.length ? 'Now: ' + parts.map(([key, v]) => {
    if (['value', 'tap', 'start', 'offline', 'daily'].includes(key)) return `+${Math.round(v * 100)}%`;
    if (key === 'nest') return `+${Math.round(v * 100)}% storage`;
    if (['gold', 'jackpot'].includes(key)) return `+${(v * 100).toFixed(1)}%`;
    if (['twin', 'crow'].includes(key)) return `+${Math.round(v * 100)}%`;
    if (['discount', 'coopdisc', 'farmdisc'].includes(key)) return `-${Math.round(v * 100)}%`;
    if (key === 'farmb') return `+${Math.round(v * 100)}% per farm`;
    if (key === 'away') return `${8 + v} hours away`;
    return `+${v}`;
  }).join(', ') : Object.values(k.mul)[0] > 1 ? `Now: x${fmt(Math.pow(Object.values(k.mul)[0], l))}` : `Now: -${Math.round((1 - Math.pow(Object.values(k.mul)[0], l)) * 100)}%`;
};
function panelSkills() {
  const root = el('div');
  const head = el('div', 'note');
  root.appendChild(head);
  const rows = [];
  BRANCHES.forEach((br) => {
    root.appendChild(el('div', 'branch', `${br.name}<span class="bdesc"> · ${br.desc}</span>`));
    SKILLS.filter((k) => k.b === br.id).forEach((k) => {
      const row = el('div', 'row skill');
      row.innerHTML = `<div class="info"><b class="nm"></b><small class="ds"></small><small class="ef"></small><small class="rq"></small></div>`;
      const btn = el('button', 'buy coin', '');
      row.appendChild(btn);
      holdToBuy(btn, (repeat) => {
        if (buySkill(k.id)) { bought(); save(); update(); return true; }
        if (repeat) return false;
        const st = skillState(k.id);
        denied(btn, st.gate ? 'Opens after buying 50 farms' : !st.unlocked ? `Needs ${SKILLS.find((x) => x.id === st.need.id).name} level ${st.need.lvl}` : st.maxed ? null : 'Not enough skill coins yet');
        return false;
      });
      longPress(row, () => {
        const st = skillState(k.id);
        details(k.name, k.desc, st.maxed ? '' : whatIf(plusLevels(G.s.skills, k.id, 1)), st.maxed ? 'Fully learned.' : `Learn: ${ico('coin')} ${fmt(st.cost)}. You have ${ico('coin')} ${fmt(G.s.coins)}.`);
      });
      rows.push(() => {
        const st = skillState(k.id);
        row.classList.toggle('locked', !st.unlocked);
        row.classList.toggle('sub', !!st.need);
        row.querySelector('.nm').innerHTML = `${k.name}<span class="lvl"> ${k.max === Infinity ? `Lv ${st.l}` : `${st.l}/${k.max}`}</span>`;
        row.querySelector('.ds').textContent = k.desc;
        row.querySelector('.ef').textContent = st.l ? effectText(k, st.l) : '';
        row.querySelector('.rq').textContent = st.unlocked ? '' : st.gate ? 'Opens after buying 50 farms' : `Needs ${SKILLS.find((x) => x.id === st.need.id).name} level ${st.need.lvl}`;
        btn.innerHTML = st.maxed ? 'MAX' : `Learn<small>${ico('coin')} ${fmt(st.cost)}</small>`;
        afford(btn, G.s.coins, st.cost, st.maxed || !st.unlocked);
      });
      root.appendChild(row);
    });
  });
  const update = () => {
    head.innerHTML = `You have <b>${fmt(G.s.coins)}</b> ${ico('coin')}. Skills stay when you buy a new farm. Earn coins from golden eggs, daily challenges, achievements and new farms. ${skillLevels()} levels learned.`;
    rows.forEach((f) => f());
  };
  return { el: root, update };
}

// ---------- store (in-app purchases for cosmetics) ----------
let storeSlot = 'coins';
let storeFocus = null;
function focusStoreItem() {
  if (!storeFocus) return;
  const row = document.querySelector(`#sheetbody [data-item="${storeFocus}"]`);
  storeFocus = null;
  if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('flash'); }
}
// The Store opens from the green plus next to the coins, or when you tap a purchasable item you do not own yet.
export function openStore(slotId, itemId) {
  if (inMiniGame()) return;   // a pet game is running
  storeSlot = slotId || 'coins';
  storeFocus = itemId ? `${slotId}:${itemId}` : null;
  if (current) closeSheet();
  openTab('store');
}
const ownsSet = (set) => set.grants.every(([sl, id]) => owns(sl, id));
// A full costume in the Store: the rooster wearing every piece, and one purchase for all of them.
// Seasonal packs on sale now (Store > Today and Costumes). Bought ones stay in the list so they can be worn.
function seasonRows(list, sets, draw) {
  const on = SEASON_PACKS.filter((p) => seasonOnSale(p) || ownsSet(p));
  if (!on.length) return;
  list.appendChild(el('div', 'branch', 'Seasonal packs'));
  list.appendChild(el('div', 'note', 'A farm theme, an outfit and a mythical pet, only around the holiday.'));
  on.forEach((set) => { const r = setRow(set, () => { draw(); }); sets.push({ set, ...r }); list.appendChild(r.row); });
}
function setRow(set, refresh) {
  const row = el('div', 'row');
  const look = { ...G.s.look }; for (const [sl, id] of set.grants) look[sl] = id;
  row.appendChild(roosterCanvas(look, 2, null, 24, 30)); row.lastChild.className = 'pv';
  const pack = !!set.season;
  row.appendChild(el('div', 'info', `<b>${pack ? `${set.name} pack <span class="bonus">Limited time</span>` : `${set.name} costume`}</b><small class="st"></small>${pack ? '<small class="when"></small>' : ''}`));
  const btn = el('button', 'buy', '');
  row.appendChild(btn);
  const wear = () => { for (const [sl, id] of set.grants) equip(sl, id); };
  btn.onclick = async () => {
    if (ownsSet(set)) { wear(); sfx.cluck(); save(); refresh(); return; }
    if (!shop.available) { toast(storeOnlyInApp()); return; }
    const r = await buyProduct(set);
    if (r.ok) { wear(); sfx.unlock(); toast(pack ? 'Your seasonal pack is ready: the theme, the outfit and a mythical pet!' : 'Your new costume is ready to wear!'); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  return { row, btn, st: row.querySelector('.st') };
}
function storeRow(slotId, it, refresh) {
  const row = el('div', 'row');
  row.dataset.item = `${slotId}:${it.id}`;
  if (slotId === 'theme') {
    const sw = el('div', 'swatch');
    sw.style.background = `linear-gradient(${it.sky[0]} 0 28%, ${it.g1} 28% 70%, ${it.path} 70%)`;
    row.appendChild(sw);
  } else {
    row.appendChild(slotId === 'pet' ? petThumb(it.id) : roosterCanvas({ ...G.s.look, [slotId]: it.id }, 2, null, 24, 30));
    row.lastChild.className = 'pv';
  }
  row.appendChild(el('div', 'info', `<b>${it.name}</b><small class="st"></small>`));
  const btn = el('button', 'buy', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    if (owns(slotId, it.id)) { equip(slotId, it.id); sfx.cluck(); save(); refresh(); return; }
    if (!shop.available) { toast(storeOnlyInApp()); return; }
    const r = await buyProduct(it);
    if (r.ok) { equip(slotId, it.id); sfx.unlock(); toast(`${it.name} is yours!`); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  return { row, btn, st: row.querySelector('.st') };
}
function packRow(pack, refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('coin')));
  const info = el('div', 'info', `<b>${pack.coins} skill coins${pack.bonus ? ` <span class="bonus">+${pack.bonus}% bonus</span>` : ''}</b><small class="offer"></small>`);
  row.appendChild(info);
  const btn = el('button', 'buy coin', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    if (!shop.available) { toast(storeOnlyInApp()); return; }
    const offer = packOffer(pack);
    const r = await buyProduct({ id: offer.id });
    if (r.ok) { sfx.unlock(); toast(`+${pack.coins} skill coins!`); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  return { row, btn, offer: info.querySelector('.offer') };
}
function adRow(refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('coin')));
  const info = el('div', 'info', `<b>Watch an ad for ${ADS.coins} skill coins</b><small class="adnote"></small>`);
  row.appendChild(info);
  const btn = el('button', 'buy coin', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    const r = await watchAd();
    if (r.ok) { sfx.golden(); toast(`+${r.coins} skill coins!`); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  const update = () => {
    const left = adsLeftToday();
    info.querySelector('.adnote').textContent = adNote(left, `Only plays when you tap. ${left} left today.`);
    btn.className = 'buy coin' + (!adsEnabled() || left <= 0 || shop.adBusy ? ' no' : '');
    btn.innerHTML = `${adWord()}<small>+${ADS.coins} ${ico('coin')}</small>`;
  };
  return { row, update };
}
// Store > Coins: an ad for a cash boost
function boostRow(refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('cash')));
  const info = el('div', 'info', `<b>Watch an ad: egg cash x${BOOST.mult} for ${BOOST.hours} hours</b><small class="adnote"></small>`);
  row.appendChild(info);
  const btn = el('button', 'buy', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    if (!canBoost()) { toast(`The boost already has ${BOOST.maxHours} hours on it.`); return; }
    const r = await watchAd('boost');
    if (r.ok) { sfx.golden(); toast(`Egg cash x${BOOST.mult} for ${fmtTime(boostLeft())}!`, 'cash'); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  const update = () => {
    const left = adsLeftToday(), on = boostLeft();
    info.querySelector('.adnote').textContent = !adsEnabled() || left <= 0 || ownsPro() ? adNote(left, '')
      : on > 0 ? `On now: ${fmtTime(on)} left. Another ad adds ${BOOST.hours} hours, up to ${BOOST.maxHours}.` : `Stacks up to ${BOOST.maxHours} hours. ${left} ads left today.`;
    btn.className = 'buy' + (!adsEnabled() || left <= 0 || shop.adBusy || !canBoost() ? ' no' : '');
    btn.innerHTML = `${adWord()}<small>x${BOOST.mult} ${ico('cash')}</small>`;
  };
  return { row, update };
}
// Store > Coins: an ad for a few hours of earnings straight away
function skipRow(refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('daily')));
  const info = el('div', 'info', `<b>Watch an ad: ${ADS.skipHours} hours of earnings now</b><small class="adnote"></small>`);
  row.appendChild(info);
  const btn = el('button', 'buy', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    const r = await watchAd('skip');
    if (r.ok) { sfx.golden(); toast(`+${fmt(r.got)} cash!`, 'cash'); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  const update = () => {
    const left = adsLeftToday();
    info.querySelector('.adnote').textContent = adNote(left, `That's about ${fmt(G.st.cashRate * 3600 * ADS.skipHours)} cash at your farm's pace. ${left} ads left today.`);
    btn.className = 'buy' + (!adsEnabled() || left <= 0 || shop.adBusy ? ' no' : '');
    btn.innerHTML = `${adWord()}<small>${ADS.skipHours}h ${ico('cash')}</small>`;
  };
  return { row, update };
}
// Store > Coins: boosts bought with skill coins, kept until you use them
function coinBoostRow(id, refresh) {
  const b = coinBoost(id), row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico(id === 'rush' ? 'cash' : 'daily')));
  const title = id === 'rush' ? `Cash Rush: egg cash x${b.mult} for ${b.mins} minutes` : `Time Warp: ${b.hours} hours of earnings now`;
  const info = el('div', 'info', `<b>${title}</b><small class="bnote"></small>`);
  row.appendChild(info);
  const btns = el('div', 'btns');
  const buy = el('button', 'buy coin', ''), use = el('button', 'buy', '');
  btns.append(use, buy);
  row.appendChild(btns);
  buy.onclick = () => {
    if (!buyCoinBoost(id)) { buzz('denied'); toast(`You need ${b.coins} skill coins.`, 'coin'); return; }
    sfx.unlock(); save(); refresh();
  };
  use.onclick = () => {
    if (!(G.s.boostInv[id] > 0)) { buzz('denied'); return; }
    if (!canUseCoinBoost(id)) { toast(`Cash Rush already has ${b.maxMins / 60} hours on it.`); return; }
    const got = useCoinBoost(id);
    if (!got) return;
    sfx.golden();
    toast(id === 'rush' ? `Egg cash x${b.mult} for ${fmtTime(rushLeft())}!` : `+${fmt(got)} cash!`, 'cash');
    save(); refresh();
  };
  const update = () => {
    const have = G.s.boostInv[id] || 0, on = id === 'rush' ? rushLeft() : 0;
    info.querySelector('.bnote').textContent = id === 'rush'
      ? (on > 0 ? `On now: ${fmtTime(on)} left. Works on top of the ad boost. You have ${have}.` : `Keep it for when you like. Works on top of the ad boost. You have ${have}.`)
      : `About ${fmt(G.st.cashRate * 3600 * b.hours)} cash at your farm's pace. You have ${have}.`;
    buy.className = 'buy coin' + (G.s.coins < b.coins ? ' no' : '');
    buy.innerHTML = `Buy<small>${b.coins} ${ico('coin')}</small>`;
    use.className = 'buy' + (!have || !canUseCoinBoost(id) ? ' no' : '');
    use.innerHTML = `Use<small>x${have}</small>`;
  };
  return { row, update };
}
// Store > Coins: Pro Farmer (one purchase)
function proRow(refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('ranks')));
  row.appendChild(el('div', 'info', `<b>Pro Farmer</b><small>Ad rewards straight away, without watching the ad (still ${ADS.perDay} a day), and time away earns double. One-time purchase.</small>`));
  const btn = el('button', 'buy coin', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    if (ownsPro()) return;
    if (!shop.available) { toast(storeOnlyInApp()); return; }
    const r = await buyProduct({ id: PRO.id });
    if (r.ok) { sfx.unlock(); toast('Pro Farmer: ad rewards without the ads, and double earnings while you are away!', 'star'); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  const update = () => {
    const own = ownsPro();
    btn.className = 'buy' + (own ? ' owned' : ' coin') + (!own && !shop.available ? ' no' : '');
    btn.innerHTML = own ? `${ico('check')} Owned` : `Buy<small>${priceOf({ id: PRO.id, price: PRO.price })}</small>`;
  };
  return { row, update };
}
// the ad rows say "Get" (no ad) for Pro Farmer owners
const adWord = () => (ownsPro() ? 'Get' : 'Watch');
const adNote = (left, normal) => (!adsEnabled() ? adsOnlyInApp() : left <= 0 ? 'That is all the ad rewards for today.' : ownsPro() ? `Pro Farmer: no ad needed. ${left} left today.` : normal);
// Store > Coins: the Starter Pack and the Egg Jar
function starterRow(refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('star')));
  row.appendChild(el('div', 'info', '<b>Starter Pack</b><small>Egg cash x2 forever, plus the Golden Straw Hat (only in this pack).</small>'));
  const btn = el('button', 'buy coin', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    if (ownsStarter()) return;
    if (!shop.available) { toast(storeOnlyInApp()); return; }
    const r = await buyProduct({ id: STARTER.id });
    if (r.ok) { sfx.unlock(); toast('Starter Pack: egg cash x2, and the Golden Straw Hat is in your wardrobe!', 'star'); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  const update = () => {
    const own = ownsStarter();
    btn.className = 'buy' + (own ? ' owned' : ' coin') + (!own && !shop.available ? ' no' : '');
    btn.innerHTML = own ? `${ico('check')} Owned` : `Buy<small>${priceOf({ id: STARTER.id, price: STARTER.price })}</small>`;
  };
  return { row, update };
}
// Store > Coins: the Show Pass (this season's paid County Show track). Optional: the free track is complete without it.
function passRow(refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('ribbon')));
  const info = el('div', 'info', '<b>Show Pass</b><small></small>');
  row.appendChild(info);
  const btn = el('button', 'buy coin', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    if (ownsPass()) return;
    if (!shop.available) { toast(storeOnlyInApp()); return; }
    const r = await buyProduct({ id: SHOW.passId });
    if (r.ok) { sfx.unlock(); toast('Show Pass: the paid track of this season is open!', 'ribbon'); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  const update = () => {
    const own = ownsPass();
    info.querySelector('small').textContent = `The paid track of this season's County Show: extra skill coins on every tier, 3 looks only this season brings and ${treatsPerSeason()} Mysterious Pet Treats. It lasts one 4-week season, and the free track is complete without it.`;
    btn.className = 'buy' + (own ? ' owned' : ' coin') + (!own && !shop.available ? ' no' : '');
    btn.innerHTML = own ? `${ico('check')} Owned` : `Buy<small>${priceOf({ id: SHOW.passId, price: SHOW.passPrice })}</small>`;
  };
  return { row, update };
}
function jarRow(refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('egg')));
  const info = el('div', 'info', '<b>Egg Jar</b><small class="jarnote"></small><div class="bar"><i></i><em></em></div>');
  row.appendChild(info);
  const btn = el('button', 'buy coin', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    if (!shop.available) { toast(storeOnlyInApp()); return; }
    const r = await buyProduct({ id: JAR.id });
    if (r.ok) { sfx.unlock(); toast(`+${fmt(r.jarCoins || 0)} skill coins from the Egg Jar!`, 'coin'); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  const update = () => {
    const jar = Math.floor(G.s.jar || 0), cap = jarCap();
    info.querySelector('.jarnote').textContent = `It saves 1 skill coin for every skill coin you earn while playing. Open it to get them all. It opens at ${JAR.min}.`;
    info.querySelector('i').style.width = Math.min(100, (jar / cap) * 100) + '%';
    info.querySelector('em').textContent = `${fmt(jar)} / ${fmt(cap)}`;
    btn.className = 'buy coin' + (!shop.available || !jarReady() ? ' no' : '');
    btn.innerHTML = `Open<small>${priceOf({ id: JAR.id, price: JAR.price })}</small>`;
  };
  return { row, update };
}
function panelStore() {
  const root = el('div');
  const intro = el('div', 'note');
  const tabs = el('div', 'opts');
  const list = el('div');
  const foot = el('div', 'note');
  root.append(intro, tabs, list, foot);
  const restore = el('button', 'chip', 'Restore purchases');
  restore.onclick = async () => { const r = await restorePurchases(); if (r.message) toast(r.message); draw(); };
  root.appendChild(restore);
  if (isNative) {
    const privacy = el('button', 'chip', `${ico('gear')} Ad privacy choices`);
    privacy.onclick = async () => { if (!(await adPrivacyOptions())) toast('No ad privacy choices are needed where you are.'); };
    root.appendChild(privacy);
  }
  let rows = [], packs = [], sets = [], adUpdate = null, extra = [];
  const draw = () => {
    list.innerHTML = ''; tabs.innerHTML = ''; rows = []; packs = []; sets = []; adUpdate = null; extra = [];
    [{ id: 'coins', label: 'Coins' }, { id: 'today', label: 'Today' }, ...SLOTS].forEach((sl) => {
      const b = el('button', 'chip' + (sl.id === storeSlot ? ' on' : ''), sl.label);
      b.onclick = () => { if (storeSlot !== sl.id) buzz('tick'); storeSlot = sl.id; draw(); fadeIn(list); };
      tabs.appendChild(b);
    });
    if (storeSlot === 'coins') {
      list.appendChild(el('div', 'branch', 'Free rewards'));
      const ad = adRow(draw); adUpdate = ad.update; list.appendChild(ad.row);
      const bo = boostRow(draw); extra.push(bo.update); list.appendChild(bo.row);
      const sk = skipRow(draw); extra.push(sk.update); list.appendChild(sk.row);
      list.appendChild(el('div', 'branch', 'Boosts'));
      for (const id of ['rush', 'warp']) { const r = coinBoostRow(id, draw); extra.push(r.update); list.appendChild(r.row); }
      list.appendChild(el('div', 'branch', 'Specials'));
      const pr = proRow(draw); extra.push(pr.update); list.appendChild(pr.row);
      const sp = starterRow(draw); extra.push(sp.update); list.appendChild(sp.row);
      const jr = jarRow(draw); extra.push(jr.update); list.appendChild(jr.row);
      if (seasonOf(Date.now()) >= 1) { const pp = passRow(draw); extra.push(pp.update); list.appendChild(pp.row); }
      list.appendChild(el('div', 'branch', 'Skill coin packs'));
      COIN_PACKS.forEach((p) => { const r = packRow(p, draw); packs.push({ p, ...r }); list.appendChild(r.row); });
    } else if (storeSlot === 'today') {
      // the daily shop: one theme and three looks, new every day at midnight AEST; owned ones are never offered
      const ownsP = (pid) => { const q = PRODUCTS.find((x) => x.id === pid); return !!q && owns(q.slot, q.item); };
      const timer = el('div', 'note');
      list.appendChild(timer);
      extra.push(() => { timer.textContent = `New looks arrive in ${fmtTime((dailyEnds() - Date.now()) / 1000)} (midnight AEST). Looks you own are never offered again.`; });
      seasonRows(list, sets, draw);
      const today = [dailyTheme(Date.now(), ownsP), ...dailyItems(Date.now(), ownsP)].filter(Boolean);
      if (!today.length) list.appendChild(el('div', 'note', 'You own every daily look. Well done!'));
      today.forEach((p) => {
        const it = itemOf(p.slot, p.item), r = storeRow(p.slot, it, () => { draw(); });
        r.row.querySelector('b').insertAdjacentHTML('beforeend', ' <span class="bonus">Today only</span>');
        rows.push({ it, slot: p.slot, ...r });
        list.appendChild(r.row);
      });
    } else {
      if (storeSlot === 'costume') {
        seasonRows(list, sets, draw);
        // full costumes: every piece in one purchase
        list.appendChild(el('div', 'branch', 'Full costumes'));
        COSTUME_SETS.forEach((set) => { const r = setRow(set, () => { draw(); }); sets.push({ set, ...r }); list.appendChild(r.row); });
        list.appendChild(el('div', 'branch', 'Single pieces'));
      }
      ITEMS[storeSlot].filter((it) => it.src === 'iap').forEach((it) => {
        const r = storeRow(storeSlot, it, () => { draw(); });
        rows.push({ it, ...r });
        list.appendChild(r.row);
      });
    }
    update();
  };
  const update = () => {
    intro.innerHTML = storeSlot === 'today' ? 'Limited-time looks, only on sale today. Like everything in the Store, they only change looks.' : storeSlot === 'coins'
      ? `You have <b>${fmt(G.s.coins)}</b> ${ico('coin')}. Skill coins buy permanent skills in the Skills tab. You can also earn them for free from golden eggs, daily challenges, achievements and new farms.`
      : 'Outfits and farm themes for your rooster. They only change looks and never change how the game plays. Many more can be earned for free with achievements (Me tab).';
    foot.textContent = storeFootNote();
    if (adUpdate) adUpdate();
    extra.forEach((f) => f());
    packs.forEach(({ p, btn, offer }) => {
      const o = packOffer(p);
      btn.className = 'buy coin' + (!shop.available ? ' no' : '');
      btn.innerHTML = `Buy<small>${priceOf({ id: o.id, price: o.price })}</small>`;
      offer.textContent = o.discounted ? `First purchase 10% off (normally ${priceOf({ id: p.id, price: p.price })})` : 'Spend them in the Skills tab';
    });
    sets.forEach(({ set, row, btn, st }) => {
      const own = ownsSet(set), on = set.grants.every(([sl, id]) => G.s.look[sl] === id);
      const when = row.querySelector('.when'), w = set.season && seasonWindow(set.season);
      if (when && set.season && (own || !seasonOnSale(set))) when.textContent = own ? 'Owned' : '';   // no countdown unless it is on sale and not bought
      else if (when && w) { const sec = Math.max(0, (w.end - Date.now()) / 1000), d = Math.floor(sec / 86400); when.textContent = `Leaves the Store in ${d ? `${d}d ${Math.floor((sec % 86400) / 3600)}h` : fmtTime(sec)}`; }
      row.classList.toggle('equipped', on);
      st.textContent = set.grants.map(([sl, id]) => t(itemOf(sl, id).name)).join(' · ');
      btn.className = 'buy' + (on ? ' on' : own ? ' owned' : ' coin') + (!own && !shop.available ? ' no' : '');
      btn.innerHTML = on ? 'Wearing' : own ? 'Wear all' : `Buy<small>${priceOf(set)}</small>`;
    });
    rows.forEach(({ it, slot, row, btn, st }) => {
      const sl = slot || storeSlot, own = owns(sl, it.id), on = G.s.look[sl] === it.id;
      row.classList.toggle('equipped', on);
      st.textContent = own ? (on ? 'Equipped' : 'Owned') : 'In-app purchase';
      btn.className = 'buy' + (on ? ' on' : own ? ' owned' : ' coin') + (!own && !shop.available ? ' no' : '');
      btn.innerHTML = on ? 'Wearing' : own ? 'Equip' : `Buy<small>${priceOf(it)}</small>`;
    });
  };
  onShopChange(update);
  draw();
  return { el: root, update };
}

// ---------- daily / ranks ----------
const giftText = (g) => (g.coins ? `${g.coins} skill coins` : g.cash ? `${g.cash} minutes of earnings` : `egg cash x${BOOST.mult} for ${g.boost} hours`);
// Daily tab: the day's gift and challenges, and the Bakery orders (P3-1)
const DAILY_VIEWS = [['today', 'Daily'], ['orders', 'Bakery orders']];
let dailyView = 'today';
function panelDaily(opts = {}) {
  if (opts.view) dailyView = opts.view;
  if (!DAILY_VIEWS.some(([id]) => id === dailyView) || (dailyView === 'orders' && !ordersOn())) dailyView = 'today';
  const root = el('div');
  const seg = el('div', 'seg');
  const body = el('div');
  root.append(seg, body);
  let sub = null, dotKey = '';
  const show = (v) => {
    dailyView = v; dotKey = '';
    seg.innerHTML = '';
    DAILY_VIEWS.forEach(([id, name]) => {
      if (id === 'orders' && !ordersOn()) return;
      const b = el('button', id === v ? 'on' : '', name);
      b.dataset.view = id;
      b.onclick = () => { if (dailyView !== id) buzz('tick'); show(id); $('sheetbody').scrollTop = 0; };
      seg.appendChild(b);
    });
    body.innerHTML = '';
    sub = v === 'orders' ? panelOrders() : panelDailyToday();
    body.appendChild(sub.el);
    fadeIn(sub.el);
    if (sub.update) sub.update();
  };
  show(dailyView);
  const update = () => {
    if (sub && sub.update) sub.update();
    const n = ordersReady(), b = seg.querySelector('[data-view="orders"]');
    if (b && dotKey !== String(n)) { dotKey = String(n); b.classList.toggle('dot', n > 0); }
  };
  return { el: root, update };
}
// Daily > Bakery orders: up to 3 deliveries of eggs, each with a reward. Rules in state.js, numbers in data.js ORDERS.
const ORDER_ICON = { bakery: 'store', cafe: 'egg', fair: 'ribbon' };
const orderRewardHtml = (tpl) => (tpl.coins ? `${ico('coin')} ${tpl.coins}` : tpl.cash ? `${ico('cash')} ${tpl.cash} min` : `${ico('star')} x${BOOST.mult} ${tpl.boost} min`);
function panelOrders() {
  const root = el('div');
  root.appendChild(el('div', 'note', `Optional deliveries: eggs for the bakery, the café and the county fair. Every egg you collect on your own farm counts once an order has arrived. An order runs out after ${ORDERS.expireHours} hours, and ignoring orders costs nothing.`));
  const gone = root.appendChild(el('div', 'note bad'));
  gone.hidden = true;
  const list = root.appendChild(el('div'));
  const next = root.appendChild(el('div', 'note'));
  root.appendChild(el('div', 'note', `A delivery pays cash, a boost or a few coins (up to ${ORDERS.coinsPerDay} coins a day from orders) and gives ${ORDERS.showPts} Rosettes for the County Show (on the first ${ORDERS.showPerDay} deliveries of each day).`));
  let sig = '', lost = 0;
  const done = (r) => {
    sfx.golden(); buzz('medium');
    toast(r.boost ? `Order delivered! Egg cash x${BOOST.mult} for ${r.mins} min` : r.coins && r.cash ? `Order delivered! +${r.coins} coins and +$${fmt(r.cash)}` : r.coins ? `Order delivered! +${r.coins} coins` : r.capped ? `Order delivered! You found today's order coins already, so it paid +$${fmt(r.cash)} instead.` : `Order delivered! +$${fmt(r.cash)}`, 'star');
    save(); updateHud();
  };
  const build = () => {
    const o = G.s.orders;
    list.innerHTML = '';
    o.list.forEach((x) => {
      const tpl = ORDERS.list[x.k], who = ORDER_WHO[tpl.who];
      const row = el('div', 'row task order');
      row.dataset.order = x.id;
      row.innerHTML = `<div class="ic">${ico(ORDER_ICON[tpl.who])}</div><div class="info"><b></b><small class="ds"></small><div class="bar"><i></i><em></em></div><small class="left"></small></div>`;
      row.querySelector('b').textContent = who.name;
      row.querySelector('.ds').textContent = who.line;
      const btn = el('button', 'buy coin', '');
      btn.onclick = () => { const r = claimOrder(x.id); if (r) { done(r); update(); } };
      row.appendChild(btn);
      list.appendChild(row);
      row._f = () => {
        const fin = orderDone(x);
        row.classList.toggle('ready', fin);
        row.querySelector('i').style.width = (x.prog / x.goal) * 100 + '%';
        row.querySelector('em').textContent = `${fmt(Math.floor(x.prog))} / ${fmt(x.goal)} eggs`;
        row.querySelector('.left').textContent = fin ? 'Ready! Claim it any time.' : `Runs out in ${fmtTime(orderLeft(x) / 1000)}`;
        btn.innerHTML = `Claim<small>${orderRewardHtml(tpl)}</small>`;
        btn.classList.toggle('no', !fin || ordersPaused());
      };
    });
  };
  const update = () => {
    const o = G.s.orders;
    ordersSync();
    lost += takeOrdersGone();
    const k = o.list.map((x) => x.id).join(',');
    if (k !== sig) { sig = k; build(); }
    list.querySelectorAll('.row').forEach((r) => r._f());
    gone.hidden = !lost;
    if (lost) gone.textContent = lost === 1 ? 'An order ran out of time. No problem, a new one will come.' : `${lost} orders ran out of time. No problem, new ones will come.`;
    next.textContent = ordersPaused() ? 'Orders wait for your own farm. Go back to it to collect eggs for them.'
      : o.list.length >= ORDERS.max ? `All ${ORDERS.max} places are taken. Finish one to make room for the next.` : `Next order in ${fmtTime(Math.max(0, o.next - seenNow()) / 1000)}.`;
  };
  return { el: root, update };
}
function panelDailyToday() {
  const root = el('div');
  // daily gift calendar
  root.appendChild(el('div', 'branch', `${ico('daily')} Daily gift`));
  const giftHead = root.appendChild(el('div', 'note'));
  const cal = root.appendChild(el('div', 'cal'));
  const giftBtn = root.appendChild(el('button', 'big wide', ''));
  giftBtn.onclick = () => { const g = claimCal(); if (g) { sfx.golden(); buzz('medium'); toast(`Gift: ${giftText(g)}!`, 'star'); save(); update(); } };
  let calKey = '';
  const giftRows = () => {
    const at = calIndex(), ready = calReady(), key = `${at}|${ready}`;
    if (key === calKey) return;
    calKey = key;
    giftHead.textContent = ready ? 'A gift is waiting! Come back every day you play for the next one. Missing a day never resets your calendar.' : 'Come back tomorrow for your next gift. Missing a day never resets your calendar.';
    cal.innerHTML = CALENDAR.map((g, i) => `<div class="calday${i < at || (i === at && !ready) ? ' got' : ''}${i === at && ready ? ' now' : ''}"><small>Day ${i + 1}</small>${ico(g.coins ? 'coin' : g.cash ? 'cash' : 'star')}<b>${g.coins ? g.coins : g.cash ? `${g.cash} min` : `x${BOOST.mult}`}</b></div>`).join('');
    giftBtn.innerHTML = ready ? `Open today's gift: ${giftText(CALENDAR[at])}` : `${ico('check')} Collected today`;
    giftBtn.classList.toggle('no', !ready);
  };
  // this weekend's free event
  const ev = root.appendChild(el('div', 'note event'));
  root.appendChild(el('div', 'branch', `${ico('ranks')} Daily challenges`));
  const head = el('div', 'note');
  root.appendChild(head);
  const rows = G.s.daily.tasks.map((t, i) => {
    const row = el('div', 'row task');
    row.innerHTML = `<div class="ic">${ico('daily')}</div><div class="info"><b></b><div class="bar"><i></i><em></em></div></div>`;
    const btn = el('button', 'buy coin', '');
    row.appendChild(btn);
    btn.onclick = () => { const r = claimDaily(i); if (r) { sfx.golden(); toast(`+${r} coins`); save(); update(); } };
    root.appendChild(row);
    return () => {
      const tk = G.s.daily.tasks[i];
      row.querySelector('b').textContent = tk.text;
      row.querySelector('i').style.width = (tk.prog / tk.target) * 100 + '%';
      row.querySelector('em').textContent = `${fmt(Math.floor(tk.prog))} / ${fmt(tk.target)}`;
      const done = tk.prog >= tk.target;
      btn.innerHTML = tk.claimed ? `${ico('check')} Done` : `Claim<small>${ico('coin')} ${dailyReward(tk)}</small>`;
      btn.classList.toggle('no', tk.claimed || !done);
    };
  });
  const update = () => {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    head.textContent = `New challenges in ${fmtTime((end - now) / 1000)}. Streak: ${G.s.daily.streak} day${G.s.daily.streak === 1 ? '' : 's'} (bonus coins on every claim).`;
    rows.forEach((f) => f());
    giftRows();
    const e = eventNow();
    ev.hidden = !e;
    if (e) ev.innerHTML = `${ico('star')} <b>${e.name}</b>: ${e.desc} Ends in ${fmtTime((e.ends - Date.now()) / 1000)}.`;
  };
  return { el: root, update };
}

function panelRanks() {
  const root = el('div', '', '<div class="note">Loading…</div>');
  loadBoard(G.s, Date.now()).then((b) => {
    root.innerHTML = '';
    root.appendChild(el('div', 'note', `You are ranked #${b.rank} with ${fmt(Math.floor(G.s.total))} eggs collected.`));
    if (b.simulated) root.appendChild(el('div', 'note practice', `${ico('flag')} Practice rivals: computer farmers on your phone`));   // (P4-1) the other 99 are run by the game until real boards exist
    const mkRow = (r) => el('div', 'rank' + (r.me ? ' me' : ''), `<span class="n">#${r.rank}</span><span class="nm" data-noi18n></span><b>${fmt(r.total)}</b>`);
    b.top.forEach((r) => { const row = mkRow(r); row.querySelector('.nm').textContent = r.name; root.appendChild(row); });
    if (b.rank > 100) { const row = mkRow({ ...b.me, rank: b.rank }); row.querySelector('.nm').textContent = b.me.name; root.appendChild(row); }
  });
  return { el: root };
}

// ---------- rooster customiser (Me tab) ----------
// only: the slots to show (Me tab sub-pages); the first-run screen shows the name and feathers.
// every look of a slot, plus the County Show looks the player has earned (others are never listed)
const wardrobeList = (slotId) => [...ITEMS[slotId], ...(SHOW_ITEMS[slotId] || []).filter((it) => owns(slotId, it.id)), ...(GEN_ITEMS[slotId] || []).filter((it) => owns(slotId, it.id))];
export function buildCustomiser({ first = false, onDone, doneText, only = null } = {}) {
  const root = el('div', 'creator');
  const prevWrap = el('div');
  prevWrap.style.alignSelf = 'center';
  root.appendChild(prevWrap);
  const redraw = () => {
    prevWrap.innerHTML = '';
    const th = themeDef(G.s.look.theme);
    // 28 x 32 with the rooster centred: wide hats (cowboy) and tall ones stay inside the frame
    const cv = roosterCanvas(G.s.look, 5, th.g1, 28, 32);
    cv.className = 'preview';
    prevWrap.appendChild(cv);
  };
  if (first || !only || only.includes('feather')) {
    root.appendChild(el('label', '', 'Name'));
    const name = el('input');
    name.type = 'text'; name.maxLength = NAME_MAX; name.value = G.s.name; name.setAttribute('data-noi18n', '');
    // other players can see it (Collective, Top 100), so it goes through the name filter when typing stops
    const nameErr = el('div', 'note bad', '');
    nameErr.hidden = true;
    const keepName = () => {
      const v = name.value.trim();
      if (!v) { G.s.name = 'Rooster'; nameErr.hidden = true; save(); return; }
      const r = setName(v);
      nameErr.hidden = r.r === 'ok';
      if (r.r === 'ok') { if (name.value !== r.name) name.value = r.name; save(); } else nameErr.textContent = NAME_WHY[r.why];
    };
    name.onchange = keepName; name.onblur = keepName;
    root.append(name, nameErr);
  }
  const slots = first ? SLOTS.filter((s) => s.id === 'feather') : only ? SLOTS.filter((s) => only.includes(s.id)) : SLOTS;
  slots.forEach((sl) => {
    const all = wardrobeList(sl.id), have = all.filter((it) => owns(sl.id, it.id));
    root.appendChild(el('label', '', `${sl.label} (${have.length} of ${all.length} owned)`));
    const wrap = el('div', 'opts');
    const lockedWrap = el('div', 'opts');
    lockedWrap.hidden = true;
    const btns = [];
    let lockedCount = 0;
    all.forEach((it) => {
      const own = owns(sl.id, it.id);
      if (!own && first) return;
      const legend = sl.id === 'pet' && LEGEND_PETS.some((lp) => lp.id === it.id);
      const how = legend ? 'Mythical pet' : it.src === 'season' ? 'Seasonal pack' : it.src === 'co' ? `${it.wins} Collective wins` : it.src === 'set' ? 'Full costume' : it.src === 'iap' ? priceText(it.price) : it.src === 'daily' ? 'Daily shop' : it.src === 'farm' ? `Farm ${it.farm + 1}` : it.src === 'starter' ? 'Starter Pack' : 'Achievement';
      const b = el('button', 'chip' + (own ? '' : ' locked'), own ? it.name : `${it.name}<small>${how}</small>`);
      if (own) {
        b.onclick = () => { equip(sl.id, it.id); btns.forEach((x) => x.b.classList.toggle('on', G.s.look[sl.id] === x.it.id)); redraw(); save(); };
        b.classList.toggle('on', G.s.look[sl.id] === it.id);
        btns.push({ b, it });
      } else if (legend) b.onclick = () => petHooks.open();   // the Pets screen says how to earn it, and has the Store button
      else if (it.src === 'iap') b.onclick = () => openStore(sl.id, it.id);
      else if (it.src === 'set') b.onclick = () => openStore('costume');
      else if (it.src === 'season') b.onclick = () => (SEASON_PACKS.some((p) => p.id === it.set && seasonOnSale(p)) ? openStore('today') : toast('This look comes in a seasonal pack, on sale in the Store around its holiday.'));
      else if (it.src === 'daily') b.onclick = () => openStore('today');
      else if (it.src === 'starter') b.onclick = () => openStore('coins');
      else if (it.src === 'farm') b.onclick = () => toast(`Buy farm ${it.farm + 1} (the ${farmName(it.farm)}) to unlock ${it.name}.`);
      else if (it.src === 'co') b.onclick = () => toast(`Win ${it.wins} weeks with your Collective to unlock ${it.name}.`);
      else b.onclick = () => { const a = ACHIEVEMENTS.find((x) => x.id === it.ach); toast(`Achievement: ${a.name}. ${achText(a)}.`); };
      if (own) wrap.appendChild(b); else { lockedWrap.appendChild(b); lockedCount++; }
    });
    root.appendChild(wrap);
    if (lockedCount) {
      const more = el('button', 'chip more', `Show ${lockedCount} locked`);
      more.onclick = () => { lockedWrap.hidden = !lockedWrap.hidden; more.textContent = lockedWrap.hidden ? `Show ${lockedCount} locked` : 'Hide locked'; };
      root.append(more, lockedWrap);
    }
  });
  if (first) root.appendChild(el('div', 'note', 'Win more outfits with achievements, or find them in the Store (the green plus at the top).'));
  else root.appendChild(el('div', 'note', 'Faded items are not yours yet. Tap one to see how to get it.'));
  if (onDone) {
    const d = el('button', 'big', doneText || 'Done');
    d.style.marginTop = '12px';
    d.onclick = () => { save(); onDone(); };
    root.appendChild(d);
  }
  redraw();
  return root;
}

// First run: the rooster creator in a card over the title screen's animated farm (like Spudillion's farmer creator).
export function buildIntro(onDone) {
  const scr = el('div', 'fullscreen overscene'), card = el('div', 'creatorcard');
  card.appendChild(el('h2', '', 'Meet your rooster'));
  card.appendChild(buildCustomiser({ first: true, doneText: 'Start farming!', onDone: () => { scr.remove(); $('title').classList.remove('creating'); onDone(); } }));
  scr.appendChild(card);
  $('app').appendChild(scr);
  $('title').classList.add('creating');
}

// ---------- settings ----------
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
export const fullscreenSupported = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
export function toggleFullscreen() {
  const d = document, e = d.documentElement;
  if (!fullscreenSupported()) {
    toast('This browser has no fullscreen mode. On iPhone, use Share → Add to Home Screen for fullscreen play.');
    return;
  }
  try {
    const r = fsEl() ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' });
    if (r && r.catch) r.catch(() => toast('Fullscreen was blocked by the browser.'));
  } catch (err) { toast('Fullscreen was blocked by the browser.'); }
}
export function updateMuteButton() {
  const b = $('mute');
  if (b) b.innerHTML = ico(G.s.settings.muted ? 'muted' : 'sound');
}
export function toggleMute() {
  unlockAudio();
  G.s.settings.muted = !G.s.settings.muted;
  applyVolumes(); updateMuteButton(); save();
}
let settingsQueued = false;
// Settings > Send feedback: an email to the studio with the version, phone and language filled in.
// Nothing is sent unless the player presses Send in their email app.
const SUPPORT = 'support@bustedpluggerstudios.com';
function phoneModel() {
  const ua = navigator.userAgent || '';
  const m = ua.match(/Android ([\d.]+);\s*([^;)]+)/);
  if (m) return `Android ${m[1]}, ${m[2].replace(/ Build\/.*$/, '').trim()}`;
  const i = ua.match(/(iPhone|iPad)[^)]*OS ([\d_]+)/);   // iOS: "iPhone, iOS 17.2" (the browser hides the exact model)
  return i ? `${i[1]}, iOS ${i[2].replace(/_/g, '.')}` : ua.slice(0, 80);
}
function feedbackLink() {
  const a = el('a', 'chip feedback', `${ico('hen')} Send feedback`);
  const refresh = () => {
    const body = [t('Write your message here:'), '', '', '', '---', `${GAME.name} v${GAME.version} (build ${BUILD})`, `${t('Phone')}: ${phoneModel()}`, `${t('Language')}: ${currentLang()}`, journeyLine()].join('\n');
    a.href = `mailto:${SUPPORT}?subject=${encodeURIComponent(`${GAME.name} feedback`)}&body=${encodeURIComponent(body)}`;
  };
  refresh();
  a.addEventListener('pointerdown', refresh);
  a.target = '_blank'; a.rel = 'noopener';
  return a;
}

// Cloud save status and buttons (Android app with Play Games set up).
function cloudSection() {
  const box = el('div', 'cloudbox');
  const note = el('div', 'note');
  const btn = el('button', 'chip', '');
  box.append(note, btn);
  // one unit only ("5m ago", "2h ago"), so the sentence has one number to translate around
  const ago = (at) => { const s = Math.round((Date.now() - at) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)}m ago` : `${Math.floor(s / 3600)}h ago`; };
  const draw = () => {
    if (!box.isConnected && box._drawn) return;
    box._drawn = true;
    if (!cloud.signedIn) {
      note.textContent = 'Cloud save: off. Sign in to Google Play Games to keep your farm safe and carry it to a new phone.';
      btn.innerHTML = `${ico('check')} Sign in to Google Play Games`;
      btn.onclick = async () => { btn.disabled = true; const ok = await signInCloud(); btn.disabled = false; if (!ok) toast('Google Play Games sign-in did not finish.', 'close'); draw(); };
    } else {
      note.textContent = cloud.pending ? 'Cloud save: waiting for you to pick which save to keep.'
        : cloud.busy ? 'Cloud save: saving...'
        : cloud.error ? `Cloud save: ${cloud.error}`
        : cloud.lastUpload ? `Cloud save: on. Last saved ${ago(cloud.lastUpload)}.`
        : 'Cloud save: on. Saves every few minutes and when you leave the game.';
      btn.innerHTML = `${ico('check')} Save to cloud now`;
      btn.disabled = cloud.busy || cloud.pending;
      btn.onclick = async () => { btn.disabled = true; const ok = await uploadNow(true); toast(ok ? 'Saved to Google Play Games.' : 'Could not save to the cloud. Try again later.', ok ? 'check' : 'close'); draw(); };
    }
  };
  draw();
  onCloudChange(draw);
  return box;
}

// Me > My stats
function myStats() {
  const s = G.s;
  const days = Math.max(1, Math.ceil((Date.now() - (s.created || Date.now())) / 864e5));
  const rows = [
    ['hen', 'Time played', fmtTime(s.playTime || 0)],
    ['daily', 'Days farming', fmt(days)],
    ['egg', 'Eggs collected', fmt(Math.floor(s.total))],
    ['hen', 'Chickens hatched', fmt(s.hatched)],
    ['coop', 'Chickens now', fmt(totalChickens())],
    ['coop', 'Coop taps', fmt(s.taps)],
    ['house', 'Farmhouse taps', fmt(s.crows)],
    ['star', 'Golden eggs', fmt(s.goldens)],
    ['farm', 'Farms bought', `${fmt(s.farms)}/${fmt(BUYABLE_FARMS)}`],
    ['skills', 'Skill levels', fmt(skillLevels())],
    ['daily', 'Daily challenges claimed', fmt(s.claims)],
    ['ranks', 'Achievements earned', `${Object.keys(s.ach).length}/${ACHIEVEMENTS.length}`],
  ];
  // Your farming story: the play time at each first (this phone only)
  const j = s.journey, when = (v) => (v === undefined ? '–' : v < 0 ? 'Earlier' : fmtTime(v));
  const story = [...JOURNEY_STEPS.map((st) => [st.icon, st.text, when(j.at[st.id])]), ['daily', 'Times you came back', fmt(j.returns)], ['cash', 'Offline earnings collected', fmt(j.offline)]];
  const grid = (list) => `<div class="statgrid">${list.map(([ic, label, v]) => `<div class="statrow">${ico(ic)}<span>${label}</span><b>${v}</b></div>`).join('')}</div>`;
  modal(`<h3>${ico('ranks')} My stats</h3><p class="note">Playing on ${farmName(s.farms)}</p>${grid(rows)}<div class="branch">Your farming story</div><p class="note">Time played at each first. It stays on this phone.</p>${grid(story)}`, 'Close');
}

// Text size (Settings): panels, popups and messages grow; the farm and top bar stay the same
export function applyTextSize() { document.documentElement.style.setProperty('--text', String(G.s.settings.textSize || 1)); }
// High contrast (Settings): stronger outlines and solid backgrounds
export function applyContrast() { document.documentElement.classList.toggle('hc', !!G.s.settings.contrast); }

export function openSettings() {
  if (inMiniGame()) return;
  if (settingsQueued) return;
  settingsQueued = true;
  customModal((card, close) => buildSettings(card, () => { settingsQueued = false; save(); close(); }));
}
function buildSettings(card, done) {
  card.innerHTML = '<h3>Settings</h3>';
  const st = G.s.settings;
  // grouped under small headings: Sound, Display, Your data
  const head = (label) => card.appendChild(el('div', 'setgroup', label));
  head('Sound');
  const slider = (label, key) => {
    const row = el('div', 'setting', `<span>${label}</span>`);
    const inp = el('input');
    inp.type = 'range'; inp.min = 0; inp.max = 100; inp.value = Math.round(st[key] * 100);
    inp.setAttribute('aria-label', label);
    const out = el('output', '', inp.value + '%');
    inp.oninput = () => { unlockAudio(); st[key] = inp.value / 100; out.textContent = inp.value + '%'; applyVolumes(); };
    inp.onchange = save;
    row.append(inp, out);
    card.appendChild(row);
  };
  slider('Master', 'master'); slider('Music', 'music'); slider('Effects', 'sfx');
  const mute = el('button', 'chip', '');
  const label = () => { mute.innerHTML = `${ico(st.muted ? 'muted' : 'sound')} ${st.muted ? 'Sound is muted (tap to unmute)' : 'Mute all sound'}`; };
  mute.onclick = () => { toggleMute(); label(); };
  label();
  const vib = el('button', 'chip', '');
  const vibLabel = () => { vib.textContent = `Vibration: ${st.haptics ? 'on' : 'off'}`; };
  vib.onclick = () => { st.haptics = !st.haptics; vibLabel(); buzz('medium'); save(); };
  vibLabel();
  card.append(mute, vib);
  // reminders (Android app): off until the player turns them on
  if (notifyAvailable()) {
    const nt = el('button', 'chip', '');
    const ntLabel = () => { nt.textContent = st.notify ? 'Reminders: on' : 'Reminders: off'; };
    nt.onclick = async () => {
      if (st.notify) { st.notify = false; cancelReminders(); }
      else if (await askPermission()) { st.notify = true; toast('Reminders on: when your farm is full, and for your daily gift. Never at night.', 'check'); }
      else toast(isIOS() ? 'Notifications are turned off for this app. You can allow them in your iPhone\'s Settings.' : 'Android did not allow notifications. You can allow them in your phone\'s settings.');
      ntLabel(); buzz('tick'); save();
    };
    ntLabel();
    card.appendChild(nt);
  }
  head('Display');
  let fs;
  if (isNative) {
    // in the app, "fullscreen" hides Android's status and navigation bars
    fs = el('button', 'chip', '');
    const lbl = () => { fs.textContent = `Fullscreen: ${st.immersive ? 'on' : 'off'}`; };
    fs.onclick = () => { st.immersive = !st.immersive; applySystemBars(); lbl(); save(); };
    lbl();
  } else {
    fs = el('button', 'chip', fsEl() ? 'Exit fullscreen' : 'Fullscreen mode');
    fs.onclick = () => { toggleFullscreen(); setTimeout(() => { fs.textContent = fsEl() ? 'Exit fullscreen' : 'Fullscreen mode'; }, 300); };
  }
  card.appendChild(fs);
  // battery saver: draws the farm at 30 frames a second instead of the screen's full rate
  const bat = el('button', 'chip', '');
  const batLabel = () => { bat.textContent = st.battery ? 'Battery saver: on (30 fps)' : 'Battery saver: off'; };
  bat.onclick = () => { st.battery = !st.battery; batLabel(); buzz('tick'); save(); };
  batLabel();
  card.appendChild(bat);
  const ts = el('button', 'chip', '');
  const TS = [[1, 'Text size: normal'], [1.15, 'Text size: large'], [1.3, 'Text size: larger']];
  const tsLabel = () => { ts.textContent = (TS.find((x) => x[0] === st.textSize) || TS[0])[1]; };
  ts.onclick = () => { const i = TS.findIndex((x) => x[0] === st.textSize); st.textSize = TS[(i + 1) % TS.length][0]; applyTextSize(); tsLabel(); buzz('tick'); save(); };
  tsLabel();
  card.appendChild(ts);
  const dn = el('button', 'chip', '');
  const dnLabel = () => { dn.textContent = st.daynight !== false ? 'Day and night: on' : 'Day and night: off'; };
  dn.onclick = () => { st.daynight = st.daynight === false; dnLabel(); buzz('tick'); save(); };
  dnLabel();
  const hc = el('button', 'chip', '');
  const hcLabel = () => { hc.textContent = st.contrast ? 'High contrast: on' : 'High contrast: off'; };
  hc.onclick = () => { st.contrast = !st.contrast; applyContrast(); hcLabel(); buzz('tick'); save(); };
  hcLabel();
  const nums = el('button', 'chip', '');
  const numsLabel = () => { nums.innerHTML = st.numbers === 'sci' ? 'Numbers: scientific<small data-noi18n>1.50e15</small>' : 'Numbers: letters<small data-noi18n>1.50Qa</small>'; };
  nums.onclick = () => { st.numbers = st.numbers === 'sci' ? 'letters' : 'sci'; setNumberStyle(st.numbers); numsLabel(); buzz('tick'); save(); updateHud(); };
  numsLabel();
  card.append(dn, hc, nums);
  if (!isNative && !fullscreenSupported()) card.appendChild(el('div', 'note', 'On iPhone, fullscreen works by adding the game to your home screen (Share → Add to Home Screen).'));
  head('Game');
  // language: Automatic follows the phone; changing it restarts the game in that language
  const lrow = el('div', 'setting langrow', '<span>Language</span>');
  const sel = el('select', 'langsel');
  sel.setAttribute('data-noi18n', '');
  sel.setAttribute('aria-label', t('Language'));
  for (const [code, name] of [['auto', t('Automatic')], ...LANGS]) { const o = el('option', '', name); o.value = code; sel.appendChild(o); }
  sel.value = st.lang || 'auto';
  sel.onchange = () => { st.lang = sel.value; save(); location.reload(); };
  lrow.appendChild(sel);
  card.appendChild(lrow);
  head('Your data');
  const backup = el('button', 'chip', `${ico('check')} Save backup`);
  backup.id = 'savebackup';
  backup.onclick = () => { done(); saveBackup(); };
  card.appendChild(backup);
  if (isNative && cloud.available) card.appendChild(cloudSection());
  // Help & questions: the studio website's answers page (opens in the browser)
  const help = el('a', 'chip', `${ico('star')} Help & questions`);
  help.href = GAME.helpUrl; help.target = '_blank'; help.rel = 'noopener';
  card.append(help, feedbackLink());
  if (isNative) {
    const sid = el('div', 'note about');
    card.appendChild(sid);
    supportId().then((id) => { if (!id) return; sid.textContent = 'Purchase support ID (include it if you email us):'; const v = el('span', '', ` ${id}`); v.setAttribute('data-noi18n', ''); sid.appendChild(v); });
  }
  card.appendChild(el('div', 'note about', `${GAME.name} v${GAME.version} · &copy; ${GAME.year} ${GAME.studio}<br><a href="${GAME.privacyUrl}" target="_blank" rel="noopener">Privacy policy</a>`));
  // reset: only here in Settings, so it can't be tapped by accident
  const danger = el('div', 'danger');
  const rb = el('button', 'chip', 'Reset all progress');
  rb.id = 'resetall';
  rb.onclick = () => {
    done();
    choice('<h3>Reset all progress?</h3><p>This starts your farm over. It can\'t be undone.</p>'
      + '<p><b>You keep:</b> things bought in the Store (looks, full costumes, seasonal packs, the Starter Pack, Pro Farmer), your Egg Jar and its level, achievements and their rewards, your pets (levels, skill points, names and rarities), your Mysterious Pet Treats and best pet game scores, your Collective, DNA Boosts and Collective wins, your County Show progress, Show Pass and season looks, your rooster\'s name and your settings.<br><b>You lose:</b> cash, coins, coops, upgrades, skills, farms, generations, Golden Feathers, Heritage Breeds and the looks those farms and generations unlocked.</p>' + (cloud.signedIn ? '<p>Your cloud save is replaced too.</p>' : ''),
    [{ text: 'Keep my farm', cancel: true, onClick: () => {} }, { text: 'Delete and start over', danger: true, onClick: () => {
      // the fresh farm also replaces the cloud save, so the old farm does not come back at the next start
      resetSave(); G.s.resetAt = Date.now(); save();
      Promise.race([uploadNow(true), new Promise((r) => setTimeout(r, 4000))]).finally(() => location.reload());
    } }]);
  };
  // Leaves the Collective (no online account exists yet in Stage 1, so nothing is deleted online)
  const da = el('button', 'chip', 'Leave my Collective');
  da.id = 'deleteaccount';
  da.onclick = () => {
    done();
    choice('<h3>Leave this Collective?</h3><p>This removes you from your Collective on this phone. Collectives are not stored online yet, so there is nothing to delete. It can\'t be undone.</p>'
      + '<p><b>You keep:</b> your farms, DNA Boosts, Collective wins and outfits on this phone. You can join a new Collective later.</p>',
    [{ text: 'Stay', cancel: true, onClick: () => {} }, { text: 'Leave', danger: true, onClick: () => { deleteAccount(); save(); updateHud(); toast('You left your Collective.'); } }]);
  };
  danger.append(el('div', 'note', 'Danger zone'), rb, da);
  card.appendChild(danger);
  const close = el('button', 'big', 'Close');
  close.onclick = done;
  card.appendChild(close);
}

// Settings > Save backup: a save code to copy somewhere safe, loading one, and the autosaves.
function saveBackup() {
  customModal((card, close) => {
    const back = () => { close(); openSettings(); };
    card.innerHTML = '<h3>Save backup</h3><p class="note">Copy this code and keep it somewhere safe, like a note or an email to yourself. Paste it here later to get this farm back, on this phone or another one.</p>';
    const out = el('textarea', 'savecode');
    out.readOnly = true; out.rows = 3; out.value = exportCode(); out.setAttribute('aria-label', 'Your save code');
    out.onfocus = () => out.select();
    const copy = el('button', 'big wide', 'Copy code');
    copy.onclick = async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(out.value); ok = true; } catch (e) { out.select(); try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } }
      toast(ok ? 'Save code copied.' : 'Select the code and copy it.', ok ? 'check' : null);
    };
    card.append(out, copy);
    card.appendChild(el('label', '', 'Load a save code'));
    const inp = el('textarea', 'savecode');
    inp.rows = 3; inp.placeholder = 'Paste a save code here'; inp.setAttribute('aria-label', 'Paste a save code here');
    const load = el('button', 'big wide alt', 'Load this code');
    load.id = 'loadcode';
    load.onclick = () => {
      const p = readCode(inp.value);
      if (!p) { toast('That is not an Eggstillion save code. Check it was copied in full.'); return; }
      close(); confirmReplace(p);
    };
    card.append(inp, load);
    const list = autosaves();
    if (list.length) {
      card.appendChild(el('label', '', 'Autosaves on this phone'));
      card.appendChild(el('div', 'note', 'The game keeps a copy of your farm every 10 minutes. Go back to one if something went wrong.'));
      for (const a of list.slice().reverse()) {
        let p = null;
        try { p = JSON.parse(a.s); } catch (e) { p = null; }
        if (!p) continue;
        const sum = saveSummary(p);
        const b = el('button', 'chip autosave', `<span>Autosave</span><small data-noi18n>${new Date(a.t).toLocaleString(currentLang(), { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${ico('egg')}${fmt(sum.total)} · ${ico('farm')}${sum.farm}</small>`);
        b.onclick = () => { close(); confirmReplace(p); };
        card.appendChild(b);
      }
    }
    const cl = el('button', 'big', 'Close');
    cl.onclick = back;
    card.appendChild(cl);
    // the X and the back button also go back to Settings
    modalX = back; modalBack = back;
  });
}
function confirmReplace(p) {
  const sum = saveSummary(p);
  choice(`<h3>Load this farm?</h3><p>It replaces the farm on this phone. The farm you have now is kept as an autosave, so you can come back to it.</p><p>${ico('egg')} <b>${fmt(sum.total)}</b> eggs collected · farm <b>${sum.farm}</b></p>`,
    [{ text: 'Load it', onClick: () => { if (replaceSave(p)) location.reload(); else toast('Could not load that save. The phone may be out of storage.'); } },
      { text: 'Keep my farm', alt: true, cancel: true, onClick: () => saveBackup() }]);
}

// The achievement closest to done (by share of its goal), for the "Next goal" line.
function nextGoal() {
  // the first goals come in order (see FIRST_GOALS): the first pet is the second one a new player sees
  for (const id of FIRST_GOALS) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (a && !G.s.ach[id]) return { a, v: Math.min(a.goal, statValue(a.stat)), f: achProgress(a) };
  }
  let best = null;
  for (const a of ACHIEVEMENTS) {
    if (G.s.ach[a.id]) continue;
    const v = Math.min(a.goal, statValue(a.stat)), f = achProgress(a);
    if (!best || f > best.f) best = { a, v, f };
  }
  return best;
}
export const achText = (a) => STAT_TEXT[a.stat].replace('{n}', fmt(a.goal)).replace('{s}', a.goal === 1 ? '' : 's');
// the gadget level an achievement gives (1 = first time, 2 = Mk II)
export const techLvlOf = (a) => TECH_ACH.filter((x) => x.reward.tech === a.reward.tech && x.goal <= a.goal).length;
export const techOf = (id) => COOP_TECH.find((t) => t.id === id);
const rewardText = (r, a) => [r.coins ? `${r.coins} skill coins` : '', r.slot ? itemOf(r.slot, r.id).name : '', r.tech ? `Coop tech: ${techName(techOf(r.tech), techLvlOf(a))}` : ''].filter(Boolean).join(' + ');
function panelAchievements() {
  const root = el('div');
  const head = el('div', 'note');
  root.appendChild(head);
  const rows = [];
  ACHIEVEMENTS.forEach((a) => {
    const row = el('div', 'row task');
    if (a.reward.slot) {
      row.appendChild(a.reward.slot === 'theme' ? el('div', 'swatch') : (a.reward.slot === 'pet' ? petThumb(a.reward.id) : roosterCanvas({ ...G.s.look, [a.reward.slot]: a.reward.id }, 2, null, 24, 30)));
      if (a.reward.slot !== 'theme') row.lastChild.className = 'pv';
      else { const t = itemOf('theme', a.reward.id); row.lastChild.style.background = `linear-gradient(${t.sky[0]} 0 28%, ${t.g1} 28% 70%, ${t.path} 70%)`; }
    } else if (a.reward.tech) { row.appendChild(coopCanvas({ [a.reward.tech]: techLvlOf(a) }, 0)); row.lastChild.className = 'pv coop'; }
    else row.appendChild(el('div', 'ic', ico('coin')));
    row.appendChild(el('div', 'info', `<b></b><small class="ds"></small><div class="bar"><i></i><em></em></div>`));
    row.querySelector('b').textContent = a.name;
    row.querySelector('.ds').textContent = `${achText(a)}. Reward: ${rewardText(a.reward, a)}`;
    const tag = el('div', 'tag', '');
    row.appendChild(tag);
    rows.push(() => {
      const v = Math.min(a.goal, statValue(a.stat)), done = !!G.s.ach[a.id];
      row.classList.toggle('done', done);
      row.querySelector('i').style.width = achProgress(a) * 100 + '%';
      row.querySelector('em').textContent = `${fmt(Math.floor(v))} / ${fmt(a.goal)}`;
      tag.innerHTML = done ? `${ico('check')} Done` : '';
    });
    root.appendChild(row);
  });
  // milestone farms (P3-3): one trophy each for farms 10, 20 ... 100, earned once
  root.appendChild(el('div', 'branch', `${ico('ribbon')} Milestone farms`));
  const mnote = root.appendChild(el('div', 'note'));
  const mrows = MILESTONE_FARMS.map((f) => {
    const row = el('div', 'row task mile');
    row.innerHTML = `<div class="ic">${ico('ranks')}</div><div class="info"><b></b><small class="ds"></small></div>`;
    row.querySelector('b').textContent = `Milestone farm ${f}`;
    row.querySelector('.ds').textContent = `Reward: ${milestoneCoins(f)} coins and +${MILESTONES.value * 100}% egg value for good`;
    const tag = el('div', 'tag', '');
    row.appendChild(tag);
    root.appendChild(row);
    return () => { const got = hasMilestone(f); row.classList.toggle('done', got); tag.innerHTML = got ? `${ico('check')} Done` : ''; };
  });
  const update = () => {
    head.textContent = `${Object.keys(G.s.ach).length} of ${ACHIEVEMENTS.length} achievements earned. Rewards unlock by themselves.`; rows.forEach((f) => f());
    mnote.textContent = `${milesCount()} of ${MILESTONE_FARMS.length} milestone farms reached: +${+(milesCount() * MILESTONES.value * 100).toFixed(0)}% egg value on your own farm. Each one pays once, so a New Generation does not pay them again.`;
    mrows.forEach((f) => f());
  };
  return { el: root, update };
}
// Me tab: sub-pages for the rooster, clothes, farm themes and the farmhouse, like Spudillion's
const ME_VIEWS = [['rooster', 'Rooster'], ['clothes', 'Clothes'], ['themes', 'Themes'], ['house', 'House'], ['coops', 'Coops'], ['book', 'Collection'], ['breeds', 'Breeds'], ['ach', 'Achievements']];
let meView = 'rooster';
function panelMe(opts = {}) {
  if (opts.view) meView = opts.view;
  if (!ME_VIEWS.some(([id]) => id === meView)) meView = 'rooster';
  const root = el('div');
  const seg = el('div', 'seg metabs seven');
  const body = el('div');
  root.append(seg, body);
  let sub = null;
  const show = (v) => {
    meView = v;
    seg.innerHTML = '';
    ME_VIEWS.forEach(([id, name]) => {
      const b = el('button', id === v ? 'on' : '', name);
      b.onclick = () => { if (meView !== id) buzz('tick'); rememberScroll(); show(id); $('sheetbody').scrollTop = scrollMemo[memoKey('me')] || 0; };
      seg.appendChild(b);
    });
    body.innerHTML = '';
    sub = v === 'ach' ? panelAchievements() : v === 'book' ? panelCollection() : v === 'breeds' ? panelBreeds() : v === 'house' ? panelHouseLook() : v === 'coops' ? panelCoopTech() : panelWardrobe(v);
    body.appendChild(sub.el);
    fadeIn(sub.el);
    if (sub.update) sub.update();
  };
  show(meView);
  return { el: root, update: () => { if (sub && sub.update) sub.update(); } };
}
// Me > Collection: every look in the game, how many you have, and how to get the next ones
function panelCollection() {
  const root = el('div');
  const all = SLOTS.flatMap((sl) => wardrobeList(sl.id).map((it) => [sl.id, it]));
  const have = all.filter(([sl, it]) => owns(sl, it.id)).length;
  root.appendChild(el('div', 'note', `You have ${have} of ${all.length} looks. Farms, achievements and the Store unlock the rest.`));
  const how = (sl, it) => (it.src === 'season' ? 'Seasonal pack' : it.src === 'co' ? `Win ${it.wins} Collective weeks` : it.src === 'set' ? 'Full costume in the Store' : it.src === 'farm' ? `Buy farm ${it.farm + 1}` : it.src === 'iap' ? 'In the Store' : it.src === 'daily' ? 'Daily shop' : it.src === 'starter' ? 'Starter Pack' : `Achievement: ${(ACHIEVEMENTS.find((a) => a.id === it.ach) || {}).name || ''}`);
  for (const sl of SLOTS) {
    const list = wardrobeList(sl.id), n = list.filter((it) => owns(sl.id, it.id)).length;
    const box = el('div', 'row book');
    box.innerHTML = `<div class="info"><b>${sl.label}</b><div class="bar"><i style="width:${(n / list.length) * 100}%"></i><em>${n} / ${list.length}</em></div><small class="next"></small></div>`;
    // the next looks to get: the nearest farm rewards first, then achievements and the Store
    const next = list.filter((it) => !owns(sl.id, it.id)).sort((a, b) => (a.src === 'farm' ? a.farm : 1e3) - (b.src === 'farm' ? b.farm : 1e3)).slice(0, 2);
    // one span per look, so each "name (how)" is translated on its own
    box.querySelector('.next').innerHTML = next.length ? next.map((it) => `<span>${it.name} (${how(sl.id, it)})</span>`).join(' · ') : 'All collected!';
    root.appendChild(box);
  }
  return { el: root };
}
// Me > Breeds: the 24 Heritage Breeds in 6 sets, what each gives and what a whole set gives
const pctText = (x) => `${+(x * 100).toFixed(1)}%`;
function henCanvas(id, owned, scale = 4) {
  const cv = el('canvas', 'breedhen');
  cv.width = 14 * scale; cv.height = 14 * scale;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false; c.scale(scale, scale);
  drawHen(c, 2, 3, { kind: id, t: 0 });
  if (!owned) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#2a1a10'; c.fillRect(0, 0, 14, 14); }
  return cv;
}
function panelBreeds() {
  const root = el('div');
  const head = root.appendChild(el('div', 'note'));
  const intro = root.appendChild(el('div', 'note'));
  let sig = '';
  const draw = () => {
    while (root.children.length > 2) root.removeChild(root.lastChild);
    BREEDS.sets.forEach((set, si) => {
      const ids = BREED_SET_IDS[si], have = ids.filter(breedOwned).length, full = have === ids.length;
      const box = el('div', 'breedset' + (full ? ' full' : ''));
      const h = el('div', 'branch', `${ico('hen')} ${set.name} (${have}/${ids.length})`);
      box.appendChild(h);
      // one piece per line, so each sentence has its own translation
      const fxline = (lead, v) => { const d = el('div', 'note'); d.append(el('b', '', lead), document.createTextNode(' ')); d.append(el('span', '', set.text.replace('{0}', pctText(v)))); return d; };
      if (si === BREEDS.starterSet) box.appendChild(el('div', 'note starter', `Starter set: found from farm ${BREEDS.starterFarms + 1}`));
      box.append(fxline('Each breed:', set.per), fxline('Whole set:', set.bonus));
      if (full) box.appendChild(el('div', 'note', 'Set complete!'));
      const grid = el('div', 'breedgrid');
      for (const id of ids) {
        const own = breedOwned(id), cell = el('div', 'breedcell' + (own ? ' got' : ''));
        cell.appendChild(henCanvas(id, own));
        const nm = el('b', '', own ? BREED_TABLE[id].name : '???');
        cell.appendChild(nm);
        if (own && G.s.breeds[id] > 1) cell.appendChild(el('small', '', `Found ${G.s.breeds[id]} times`));
        grid.appendChild(cell);
      }
      box.appendChild(grid);
      root.appendChild(box);
    });
  };
  const update = () => {
    const n = breedsOwned().length, k = `${n}|${breedsOn()}|${JSON.stringify(G.s.breeds)}`;
    if (k === sig) return;
    sig = k;
    head.innerHTML = `<b>${n} of ${BREED_IDS.length} breeds found</b>`;
    intro.textContent = breedsOn() || n > 0
      ? `Rare hens sometimes hatch on your own farm: the starter set from farm ${BREEDS.starterFarms + 1}, all the others from farm ${BREEDS.startFarms + 1}. Each breed adds a small bonus that stays with you on every farm, and a whole set adds a bigger one. A breed you find again gives ${BREEDS.dupCoins} skill coins.`
      : `Rare hens start to hatch on your own farm: the starter set from farm ${BREEDS.starterFarms + 1}, all the others from farm ${BREEDS.startFarms + 1}. Each breed adds a small bonus that stays with you on every farm, and a whole set adds a bigger one.`;
    draw();
  };
  return { el: root, update };
}
// (pets are picked in the Pets menu, the paw button)
const WARDROBE = { rooster: ['feather', 'comb'], clothes: ['hat', 'costume', 'acc'], themes: ['theme'] };
function panelWardrobe(view = 'rooster') {
  const root = el('div');
  root.appendChild(buildCustomiser({ only: WARDROBE[view] || WARDROBE.rooster }));
  if (view === 'themes') root.appendChild(el('div', 'note', 'Farm themes change the colours of your whole farm.'));
  if (view === 'rooster') {
    const stats = el('button', 'chip', `${ico('ranks')} My stats`);
    stats.onclick = myStats;
    root.appendChild(stats);
    const set = el('button', 'chip', 'Settings: sound, vibration, save backup');
    set.onclick = openSettings;
    root.appendChild(set);
  }
  return { el: root };
}

// A coop drawn with the given gadgets ({ id: level }), for Me > Coops and the achievement list.
function coopCanvas(tech, tier) {
  const cv = el('canvas', 'preview coop');
  cv.width = 56; cv.height = 46;
  const g = cv.getContext('2d'), th = themeDef(G.s.look.theme);
  g.imageSmoothingEnabled = false;
  g.fillStyle = th.sky[1]; g.fillRect(0, 0, 56, 18);
  g.fillStyle = th.g1; g.fillRect(0, 18, 56, 28);
  drawCoop(g, 4, 5, tier, th, { eggs: 2, tech });
  return cv;
}
const techEffect = (t, l) => {
  const n = t.v * Math.max(1, l), p = Math.round(n * 100);
  switch (t.fx) {
    case 'lay': return `Hens lay ${p}% faster`;
    case 'value': return `Eggs are worth ${p}% more`;
    case 'nest': return `Nests hold ${p}% more eggs`;
    case 'disc': return `Coop upgrades cost ${p}% less`;
    case 'cap': return n === 1 ? 'New coops start with a free Coop Space level' : `New coops start with ${n} free Coop Space levels`;
    case 'speed': return n === 1 ? 'New coops start with a free Laying Speed level' : `New coops start with ${n} free Laying Speed levels`;
    default: return n === 1 ? 'New coops start with a free Coop Space and Laying Speed level' : `New coops start with ${n} free Coop Space and Laying Speed levels`;
  }
};
// Me > Coops: gadgets unlocked every 5 farms. They go on every coop by themselves; hiding one keeps its bonus.
function panelCoopTech() {
  const s = G.s, root = el('div', 'creator');
  const tier = () => coopTier(s.coops[0]);
  const prevBox = el('div');
  prevBox.style.alignSelf = 'center';
  root.appendChild(prevBox);
  root.appendChild(el('div', 'note', 'Every 5 farms you buy unlocks a gadget for all your coops, with a bonus that stays even after a farm reset. Gadgets go on by themselves. Hiding one only changes the look: its bonus keeps working.'));
  const all = el('div', 'opts');
  const showAll = el('button', 'chip', 'Show all'), hideAll = el('button', 'chip', 'Hide all');
  showAll.onclick = () => { s.techHide = []; buzz('tick'); save(); refresh(); };
  hideAll.onclick = () => { s.techHide = COOP_TECH.map((t) => t.id); buzz('tick'); save(); refresh(); };
  all.append(showAll, hideAll);
  root.appendChild(all);
  const rows = COOP_TECH.map((t) => {
    const row = el('div', 'row techrow');
    row.innerHTML = '<div class="info"><b></b><small class="fx"></small><small class="when"></small></div>';
    const btn = el('button', 'buy', '');
    btn.onclick = () => {
      if (!techLevel(s.ach, t.id)) { buzz('denied'); toast(`Buy ${techGoals(t.id)[0]} farms to unlock this.`, 'lock'); return; }
      s.techHide = s.techHide.includes(t.id) ? s.techHide.filter((x) => x !== t.id) : [...s.techHide, t.id];
      buzz('tick'); save(); refresh();
    };
    row.appendChild(btn);
    root.appendChild(row);
    return () => {
      const l = techLevel(s.ach, t.id), goals = techGoals(t.id), hidden = s.techHide.includes(t.id);
      row.querySelector('b').textContent = techName(t, l);
      row.querySelector('.fx').textContent = techEffect(t, l);
      row.querySelector('.when').textContent = l === 0 ? `Unlocks after buying ${goals[0]} farms.` : l === 1 ? `Mk II after buying ${goals[1]} farms: twice the bonus and a golden finish.` : 'Fully upgraded.';
      row.classList.toggle('locked', !l);
      btn.classList.toggle('no', !l);
      btn.classList.toggle('on', !!l && !hidden);
      btn.innerHTML = !l ? `${ico('lock')} Locked` : hidden ? 'Hidden<small>Tap to show</small>' : `${ico('check')} Shown<small>Tap to hide</small>`;
    };
  });
  const refresh = () => {
    prevBox.innerHTML = '';
    prevBox.appendChild(coopCanvas(techShown(s.ach, s.techHide), tier()));
    const any = COOP_TECH.some((t) => techLevel(s.ach, t.id));
    all.hidden = !any;
    rows.forEach((f) => f());
  };
  refresh();
  return { el: root };
}

// Me > House: pick the farmhouse's windows, flower boxes, lanterns, shutters and more, or leave it automatic
function panelHouseLook() {
  const s = G.s, root = el('div', 'creator');
  const prev = el('canvas', 'preview house');
  prev.width = 76; prev.height = 66;
  root.appendChild(prev);
  const tier = () => houseTier(s.hu.batch || 0, s.hu.hatch || 0, s.farms);
  const parts = () => houseParts(s, tier());
  const reached = (p) => houseOpen(p, s.farms, tier());
  const redraw = () => {
    const g = prev.getContext('2d'), th = themeDef(s.look.theme);
    g.imageSmoothingEnabled = false;
    g.fillStyle = th.sky[1]; g.fillRect(0, 0, 76, 66);
    g.fillStyle = th.g1; g.fillRect(0, 52, 76, 14);
    g.save(); g.translate(-HOUSE_BOX.x + 4, -HOUSE_BOX.y + 8);
    drawHouse(g, th, tier(), 0, false, 1, true, parts());
    g.restore();
  };
  const toggle = (p) => {
    if (!reached(p)) { buzz('denied'); toast(`Reach farm ${housePartFarm(p)} to unlock this.`, 'lock'); return; }
    const cur = parts();
    s.house = cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p];
    buzz('tick'); save(); refresh();
  };
  const auto = el('button', 'chip', '');
  auto.onclick = () => { s.house = null; buzz('tick'); save(); refresh(); };
  root.appendChild(auto);
  const btns = [];
  const pairs = el('div', 'housepairs');
  for (const h of HOUSE_PAIRS) {
    const row = el('div', 'pairrow');
    row.appendChild(el('span', 'pairname', h.name));
    for (const [sd, label] of [['L', 'Left'], ['R', 'Right']]) {
      const b = el('button', 'chip', '');
      const p = h.id + sd;
      b.onclick = () => toggle(p);
      row.appendChild(b);
      btns.push([b, p, label]);
    }
    pairs.appendChild(row);
  }
  root.appendChild(pairs);
  const singles = el('div', 'opts');
  for (const h of HOUSE_SINGLES) { const b = el('button', 'chip', ''); b.onclick = () => toggle(h.id); singles.appendChild(b); btns.push([b, h.id, h.name]); }
  root.appendChild(singles);
  const note = root.appendChild(el('div', 'note'));
  const refresh = () => {
    const on = parts();
    auto.innerHTML = `${ico('check')} Automatic`;
    auto.classList.toggle('on', !Array.isArray(s.house));
    for (const [b, p, label] of btns) {
      const ok = reached(p);
      b.classList.toggle('locked', !ok);
      b.classList.toggle('on', ok && on.includes(p));
      b.innerHTML = ok ? label : `${ico('lock')} ${label}<small>Farm ${housePartFarm(p)}</small>`;
    }
    note.textContent = Array.isArray(s.house)
      ? 'Your farmhouse looks like this on every farm. Tap Left or Right to put windows, flower boxes, lanterns and shutters on either side or both, or tap Automatic to go back.'
      : 'Automatic: your farmhouse gets nicer as you upgrade it and buy new farms. Tap any part to switch it on or off and make the farmhouse your own.';
    redraw();
  };
  refresh();
  return { el: root };
}
