// Game state and all rules. No DOM access here so it can be tested in Node.
import {
  MAX_COOPS, COOP_UPG, HOUSE_UPG, DEFAULT_LOOK, DAILY_TEMPLATES, GOLDEN_CHANCE,
  coopCost, coopUpgCost, capAt, eggCapAt, intervalAt, eggValue, houseUpgCost, HATCH_BASE, COLLECT_BASE,
  farmCost, FARM_BONUS, farmCoins, farmStartCash, goldenValue, isFree, itemOf,
} from './data.js';
import { rng, dayKey } from './util.js';

export const SAVE_KEY = 'eggstillion_save_v1';
export const OFFLINE_CAP_SEC = 8 * 3600;

const blankCoop = (own = false) => ({ own, chickens: 0, eggs: 0, acc: 0, cap: 0, speed: 0 });
const freshCoops = () => Array.from({ length: MAX_COOPS }, (_, i) => blankCoop(i === 0));

export function newState() {
  return {
    v: 1,
    seed: Math.floor(Math.random() * 1e9),
    name: 'Rooster',
    created: Date.now(),
    lastSeen: Date.now(),
    cash: 0, coins: 0,
    total: 0,                 // lifetime eggs collected (leaderboard score)
    farms: 0,                 // new farms bought (prestige level)
    hatched: 0, taps: 0, crows: 0, goldens: 0,
    sel: 0,                   // coop that new chickens walk to
    coops: freshCoops(),
    hu: {},                   // farmhouse upgrade levels
    look: { ...DEFAULT_LOOK },
    owned: {},                // purchased cosmetics: { 'hat:crown': 1 }
    daily: { day: '', tasks: [], streak: 0, streakCounted: false },
    settings: { muted: false, master: 0.8, music: 0.5, sfx: 0.8 },
    seenIntro: false,
  };
}

export const G = {
  s: newState(),
  st: {},            // derived stats
  hatchCd: 0,        // seconds until the farmhouse can hatch again
  collectT: 0,
  alerted: -1,       // coop index we already warned about being full
  listeners: [],
};
export const on = (fn) => G.listeners.push(fn);
const emit = (type, data = {}) => { for (const fn of G.listeners) fn(type, data); };
const lvl = (o, id) => o[id] || 0;

// ---------- derived stats ----------
export function recalc() {
  const s = G.s, st = G.st, hu = (id) => lvl(s.hu, id);
  st.batch = 1 + hu('batch');
  st.hatchTime = Math.max(0.3, HATCH_BASE * Math.pow(0.9, hu('hatch')));
  st.autoHatch = hu('autohatch') > 0;
  st.autoCollect = hu('autocollect') > 0;
  st.collectEvery = Math.max(1, COLLECT_BASE * Math.pow(0.85, hu('collector')));
  st.valueMult = (1 + 0.25 * hu('market')) * (1 + FARM_BONUS * s.farms);
  st.coop = s.coops.map((c, i) => {
    const interval = intervalAt(c.speed), value = eggValue(i) * st.valueMult;
    const eggRate = c.own ? c.chickens / interval : 0;
    return { cap: capAt(c.cap), eggCap: eggCapAt(c.cap), interval, value, eggRate, cashRate: eggRate * value };
  });
  st.cashRate = st.coop.reduce((a, c) => a + c.cashRate, 0);
}
export const ownedCount = () => G.s.coops.filter((c) => c.own).length;
export const coopFull = (i) => G.s.coops[i].chickens >= G.st.coop[i].cap;
export const nextOpenCoop = (from = G.s.sel) => {
  for (let k = 1; k <= MAX_COOPS; k++) {
    const i = (from + k) % MAX_COOPS;
    if (G.s.coops[i].own && !coopFull(i)) return i;
  }
  return -1;
};
export const totalChickens = () => G.s.coops.reduce((a, c) => a + (c.own ? c.chickens : 0), 0);

// ---------- hatching ----------
// With the Auto Hatchery, a full coop hands over to the next coop with room by itself.
function autoAdvance() {
  if (!G.st.autoHatch || !coopFull(G.s.sel)) return false;
  const from = G.s.sel, to = nextOpenCoop(from);
  if (to < 0) return false;
  G.s.sel = to; G.alerted = -1;
  emit('autoadvance', { from, to });
  return true;
}
function hatch(manual) {
  const s = G.s, i = s.sel, c = s.coops[i];
  if (G.hatchCd > 0) return { r: 'cooling' };
  if (!c || !c.own) return { r: 'nocoop' };
  const room = G.st.coop[i].cap - c.chickens;
  if (room <= 0) return { r: 'full', coop: i };
  const n = Math.min(G.st.batch, room);
  c.chickens += n;
  s.hatched += n;
  G.hatchCd = G.st.hatchTime;
  dailyAdd('hatch', n);
  if (manual) { s.crows++; dailyAdd('crow', 1); }
  recalc();
  emit('hatch', { coop: i, n });
  if (coopFull(i) && !autoAdvance()) { G.alerted = i; emit('coopfull', { coop: i }); }
  return { r: 'ok', n, coop: i };
}
export const tapHouse = () => hatch(true);

export function selectCoop(i) {
  const c = G.s.coops[i];
  if (!c || !c.own) return false;
  G.s.sel = i;
  G.alerted = coopFull(i) ? i : -1;
  emit('select', { coop: i });
  return true;
}

// ---------- eggs ----------
function collect(i) {
  const c = G.s.coops[i];
  const n = Math.floor(c.eggs + 1e-9);
  if (n < 1) return null;
  const cash = n * G.st.coop[i].value;
  c.eggs -= n;
  G.s.cash += cash;
  G.s.total += n;
  dailyAdd('eggs', n);
  return { n, cash };
}
export function tapCoop(i) {
  const c = G.s.coops[i];
  if (!c || !c.own) return { r: 'locked' };
  const got = collect(i);
  if (!got) return { r: 'empty' };
  G.s.taps++;
  dailyAdd('taps', 1);
  let golden = 0;
  if (Math.random() < GOLDEN_CHANCE) {
    golden = goldenValue(G.s.farms);
    G.s.coins += golden;
    G.s.goldens++;
    dailyAdd('golden', 1);
  }
  emit('collect', { coop: i, ...got, golden });
  return { r: 'ok', ...got, golden };
}
function collectAll() {
  let n = 0, cash = 0;
  G.s.coops.forEach((c, i) => { if (c.own) { const g = collect(i); if (g) { n += g.n; cash += g.cash; emit('collect', { coop: i, ...g, golden: 0, auto: true }); } } });
  return { n, cash };
}

export function tick(dt) {
  const s = G.s;
  if (G.hatchCd > 0) G.hatchCd = Math.max(0, G.hatchCd - dt);
  s.coops.forEach((c, i) => {
    if (!c.own || c.chickens <= 0) return;
    const max = G.st.coop[i].eggCap;
    if (c.eggs >= max) { c.eggs = max; c.acc = 0; return; }
    c.acc += dt * G.st.coop[i].eggRate;
    if (c.acc >= 1) { const n = Math.floor(c.acc); c.acc -= n; c.eggs = Math.min(max, c.eggs + n); }
  });
  if (G.st.autoCollect) {
    G.collectT += dt;
    if (G.collectT >= G.st.collectEvery) { G.collectT = 0; collectAll(); }
  }
  if (G.st.autoHatch) autoAdvance();
  if (G.st.autoHatch && G.hatchCd <= 0) hatch(false);
  // Warn once when the selected coop is full, so the player can send chickens to the next one.
  if (coopFull(s.sel) && G.alerted !== s.sel) { G.alerted = s.sel; emit('coopfull', { coop: s.sel }); }
  s.lastSeen = Date.now();
}

// ---------- purchases ----------
export const BUY_MODES = [1, 10, 'max'];

// Total cost and count for buying up to `qty` (or as many as the budget allows) of something with an indexed cost.
export function bulkCost(costAt, owned, max, budget, qty) {
  let total = 0, n = 0;
  const limit = qty === 'max' ? 1000 : qty;
  while (n < limit && owned + n < max) {
    const c = costAt(owned + n);
    if (qty === 'max' && total + c > budget) break;
    total += c; n++;
  }
  if (qty === 'max' && n === 0 && owned < max) return { n: 1, total: costAt(owned) };
  return { n, total };
}

export const nextCoopCost = () => (ownedCount() >= MAX_COOPS ? Infinity : coopCost(ownedCount()));
export function buyCoop() {
  const s = G.s, n = ownedCount();
  if (n >= MAX_COOPS || s.cash < coopCost(n)) return false;
  s.cash -= coopCost(n);
  s.coops[n].own = true;
  dailyAdd('buy', 1);
  recalc();
  emit('newcoop', { coop: n });
  return true;
}
export function buyCoopUpgrade(i, id, qty = 1) {
  const s = G.s, c = s.coops[i], u = COOP_UPG.find((x) => x.id === id);
  if (!c || !c.own) return false;
  const owned = c[id];
  const b = bulkCost((l) => coopUpgCost(id, i, l), owned, u.max, s.cash, qty);
  if (b.n < 1 || b.total > s.cash) return false;
  s.cash -= b.total;
  c[id] = owned + b.n;
  dailyAdd('buy', b.n);
  recalc();
  if (id === 'cap' && !coopFull(i) && G.alerted === i) G.alerted = -1;
  return true;
}
export function buyHouseUpgrade(id, qty = 1) {
  const s = G.s, u = HOUSE_UPG.find((x) => x.id === id);
  const owned = lvl(s.hu, id);
  const b = bulkCost((l) => houseUpgCost(u, l), owned, u.max, s.cash, qty);
  if (b.n < 1 || b.total > s.cash) return false;
  s.cash -= b.total;
  s.hu[id] = owned + b.n;
  dailyAdd('buy', b.n);
  recalc();
  return true;
}

// ---------- prestige: buy a new farm ----------
export const nextFarmCost = () => farmCost(G.s.farms);
export const canBuyFarm = () => G.s.cash >= nextFarmCost();
export function buyFarm() {
  const s = G.s;
  if (!canBuyFarm()) return false;
  const gain = farmCoins(s.farms);
  s.farms++;
  s.coins += gain;
  s.cash = farmStartCash(s.farms);
  s.coops = freshCoops();
  s.hu = {};
  s.sel = 0;
  G.hatchCd = 0; G.collectT = 0; G.alerted = -1;
  recalc();
  emit('newfarm', { farms: s.farms, coins: gain });
  return true;
}

// ---------- cosmetics (bought with coins in the Store) ----------
export const owns = (slot, id) => isFree(slot, id) || !!G.s.owned[`${slot}:${id}`];
export function buyItem(slot, id) {
  const it = itemOf(slot, id);
  if (!it || owns(slot, id) || G.s.coins < it.cost) return false;
  G.s.coins -= it.cost;
  G.s.owned[`${slot}:${id}`] = 1;
  return true;
}
export function equip(slot, id) {
  if (!itemOf(slot, id) || !owns(slot, id)) return false;
  G.s.look[slot] = id;
  return true;
}
function sanitizeLook() {
  const look = G.s.look;
  for (const slot of Object.keys(DEFAULT_LOOK)) {
    if (!itemOf(slot, look[slot]) || !owns(slot, look[slot])) look[slot] = DEFAULT_LOOK[slot];
  }
}

// ---------- daily challenges ----------
function prevDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}
export function ensureDaily() {
  const s = G.s, key = dayKey();
  if (s.daily.day === key) return false;
  const old = s.daily;
  const streak = old.day === prevDay(key) && old.tasks.some((t) => t.claimed) ? old.streak : 0;
  const r = rng(`daily-${key}-${s.seed}`);
  const pool = DAILY_TEMPLATES.slice();
  const tasks = [];
  const owned = ownedCount();
  while (tasks.length < 3 && pool.length) {
    const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
    const target = t.target(owned - 1, s.farms);
    tasks.push({ id: t.id, text: t.text(target), target, prog: 0, claimed: false, base: 3 + owned });
  }
  s.daily = { day: key, tasks, streak, streakCounted: false };
  emit('daily');
  return true;
}
export function dailyAdd(id, n) {
  for (const t of G.s.daily.tasks) if (t.id === id && t.prog < t.target) t.prog = Math.min(t.target, t.prog + n);
}
export const dailyReward = (t) => t.base + Math.min(G.s.daily.streak, 7);
export function claimDaily(i) {
  const t = G.s.daily.tasks[i];
  if (!t || t.claimed || t.prog < t.target) return 0;
  if (!G.s.daily.streakCounted) { G.s.daily.streak++; G.s.daily.streakCounted = true; }
  t.claimed = true;
  const r = dailyReward(t);
  G.s.coins += r;
  return r;
}

// ---------- offline progress ----------
// Hens keep laying while you are away. With the Egg Collector the cash comes in at half rate; without it,
// eggs wait in the nests until they are full.
export function applyOffline(now = Date.now()) {
  const s = G.s;
  const elapsed = Math.min((now - s.lastSeen) / 1000, OFFLINE_CAP_SEC);
  if (elapsed < 60 || G.st.cashRate <= 0) return null;
  let eggs = 0, cash = 0;
  s.coops.forEach((c, i) => {
    const q = G.st.coop[i];
    if (!c.own || q.eggRate <= 0) return;
    const made = q.eggRate * elapsed * 0.5;
    if (G.st.autoCollect) { eggs += made; cash += made * q.value; s.total += made; }
    else { const add = Math.min(q.eggCap - c.eggs, made); if (add > 0) { c.eggs += add; eggs += add; } }
  });
  s.cash += cash;
  if (eggs < 1) return null;
  return { elapsed, eggs, cash, collected: G.st.autoCollect };
}

// ---------- save / load ----------
export function save() {
  try { G.s.lastSeen = Date.now(); localStorage.setItem(SAVE_KEY, JSON.stringify(G.s)); } catch (e) { /* storage full or blocked */ }
}
export function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { /* ignore */ }
  const base = newState();
  if (raw) {
    try {
      const p = JSON.parse(raw);
      G.s = { ...base, ...p, look: { ...base.look, ...p.look }, settings: { ...base.settings, ...p.settings }, daily: { ...base.daily, ...p.daily } };
      G.s.coops = base.coops.map((b, i) => ({ ...b, ...(p.coops && p.coops[i]) }));
      if (!G.s.coops[0].own) G.s.coops[0].own = true;
      if (!(G.s.sel >= 0 && G.s.sel < MAX_COOPS && G.s.coops[G.s.sel].own)) G.s.sel = 0;
    } catch (e) { G.s = base; }
  } else G.s = base;
  sanitizeNumbers();
  sanitizeLook();
  recalc();
  G.alerted = coopFull(G.s.sel) ? G.s.sel : -1;
  return !!raw;
}
// A damaged or hand-edited save must never leave NaN or negative numbers in the game.
function sanitizeNumbers() {
  const s = G.s, fix = (v, lo = 0, hi = Infinity) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  for (const k of ['cash', 'coins', 'total', 'farms', 'hatched', 'taps', 'crows', 'goldens']) s[k] = fix(s[k]);
  s.farms = Math.floor(s.farms);
  s.coops.forEach((c, i) => {
    c.chickens = Math.floor(fix(c.chickens)); c.eggs = fix(c.eggs); c.acc = fix(c.acc, 0, 1);
    c.cap = Math.floor(fix(c.cap, 0, 30)); c.speed = Math.floor(fix(c.speed, 0, 30));
    c.own = !!c.own && (i === 0 || s.coops[i - 1].own);
    if (!c.own) { c.chickens = 0; c.eggs = 0; }
    c.chickens = Math.min(c.chickens, capAt(c.cap));
    c.eggs = Math.min(c.eggs, eggCapAt(c.cap));
  });
  if (!s.hu || typeof s.hu !== 'object') s.hu = {};
  for (const u of HOUSE_UPG) s.hu[u.id] = Math.floor(fix(s.hu[u.id], 0, u.max));
  if (typeof s.name !== 'string') s.name = 'Rooster';
  s.name = s.name.slice(0, 16) || 'Rooster';
  if (!s.owned || typeof s.owned !== 'object') s.owned = {};
}
export function resetSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  G.s = newState(); G.hatchCd = 0; G.collectT = 0; G.alerted = -1; recalc();
}
