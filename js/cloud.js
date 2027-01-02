// Cloud saves through Google Play Games (Android app only), ported from Spudillion.
// The save is kept in the player's own Play Games account; it never reaches the studio.
// Everything here is a no-op in a browser or until Play Games is set up in the app
// (android/app/src/main/res/values/strings.xml, game_services_project_id).
import { G, save, stopSaving, SAVE_KEY } from './state.js';
import { purchasedKeys, isShowKey, SHOW, SHOW_TASKS, PET_IDS, PET_RANKS } from './data.js';
import { treatsSpent } from './state.js';
import { isNative, platform } from './native.js';

const C = typeof window !== 'undefined' ? window.Capacitor : null;
// Android only: there is no Play Games on iOS, so cloud saves stay off there (no rows, popups or text)
const plugin = () => (isNative && platform() === 'android' && C && C.Plugins && C.Plugins.PlayGamesSaves) || null;

const UPLOAD_EVERY_MS = 3 * 60 * 1000;
const RESTORED_FLAG = 'eggstillion_cloud_restored';

export const cloud = {
  available: false,  // Play Games is set up in this build
  signedIn: false,
  busy: false,
  lastUpload: 0,     // ms timestamp of the last successful upload this session
  error: '',
  pending: false,    // waiting for the player to pick a save: nothing is uploaded meanwhile
};
let lastSent = '';
let ready = false;    // the game has loaded its save
let ask = null;       // ui hook: ask(info, onCloud, onDevice)
let notify = null;    // ui hook: notify(message)
const listeners = [];
export const onCloudChange = (fn) => listeners.push(fn);
const changed = () => { for (const fn of listeners) fn(); };

// ---------- payload ----------
export const cloudPayload = () => JSON.stringify({ v: 1, at: Date.now(), save: G.s });
// Same content apart from timestamps: no need to upload again.
const fingerprint = () => JSON.stringify({ ...G.s, lastSeen: 0 });

export function parseCloud(text) {
  let p = null;
  try { p = JSON.parse(text); } catch (e) { return null; }
  if (!p || typeof p !== 'object' || !p.save || typeof p.save !== 'object') return null;
  const total = Number(p.save.total);
  return { at: Number(p.at) || 0, save: p.save, total: Number.isFinite(total) ? total : 0 };
}

// How far along a save is, for "which save is further" (here and in Play Games' conflict rule, which
// keeps the save with the highest progress): the generation first, then farms bought on the player's own farm,
// then eggs. The Collective farm doesn't count. Stays below 2^53, so the whole number Play Games stores (a long)
// can always tell two saves apart (egg totals go far past what a long can hold). Generation 1 (and a save from
// before generations) adds nothing, so older uploads keep their value.
export function progressOf(s) {
  const n = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
  if (!s || typeof s !== 'object') return 0;
  const home = s.co && s.co.active && s.co.other ? s.co.other : s;
  const gen = Math.min(9999, Math.max(1, Math.floor(n(s.gen)))) - 1;   // at most 9,998 x 1e10, far below 2^53
  return Math.floor(gen * 1e10 + Math.min(999, n(home.farms)) * 1e6 + Math.min(999999, Math.log10(1 + n(s.total)) * 3000));
}

// Purchases are never lost by picking the other save: bought items, the Google orders already
// paid out and used-up first-purchase discounts from both saves are combined.
export function mergePurchases(keep, other) {
  const obj = (v) => (v && typeof v === 'object' ? v : {});
  const out = { ...keep };
  for (const k of ['purchases', 'credited', 'firstUsed']) out[k] = { ...obj(other && other[k]), ...obj(keep[k]) };
  out.owned = { ...obj(keep.owned) };
  for (const k of purchasedKeys(out.purchases)) out.owned[k] = 1;   // single looks, full costumes, seasonal packs, Starter Pack
  for (const k of Object.keys(obj(other && other.owned))) if (isShowKey(k)) out.owned[k] = 1;   // County Show looks already earned
  out.show = mergeShow(keep.show, other && other.show);   // the higher Rosettes of the same season, and every claim
  out.pets = mergePets(keep.pets, other && other.pets);   // the higher rarity and skill levels of each pet
  out.treats = mergeTreats(keep, other, out.pets);
  out.orders = mergeOrders(keep.orders, other && other.orders);   // the newer Bakery orders
  out.orderDay = mergeOrderDay(keep.orderDay, other && other.orderDay);
  out.miles = [...new Set([...(Array.isArray(keep.miles) ? keep.miles : []), ...(Array.isArray(other && other.miles) ? other.miles : [])])].sort((x, y) => x - y);   // milestone farms reached on either phone
  const ads = (s) => (s && s.ads && typeof s.ads.day === 'string' ? s.ads : { day: '', count: 0 });
  const a = ads(keep), b = ads(other);
  out.ads = a.day === b.day ? { day: a.day, count: Math.max(+a.count || 0, +b.count || 0) } : (a.day > b.day ? a : b);
  return out;
}

// Bakery orders from two saves: the object changed last wins (its `upd` time); orders are a small, short-lived thing, so nothing is combined
export function mergeOrders(a, b) {
  const ok = (x) => x && typeof x === 'object' && Array.isArray(x.list);
  if (!ok(a)) return ok(b) ? b : a;
  if (!ok(b)) return a;
  return (+b.upd || 0) > (+a.upd || 0) ? b : a;
}
// What orders gave today (skill coins, Rosette claims): the same day keeps the higher numbers, so one phone cannot undo the other's limit
export function mergeOrderDay(a, b) {
  const ok = (x) => x && typeof x === 'object' && typeof x.day === 'string';
  if (!ok(a)) return ok(b) ? b : a;
  if (!ok(b) || b.day < a.day) return a;
  if (b.day > a.day) return b;
  return { day: a.day, coins: Math.max(+a.coins || 0, +b.coins || 0), pts: Math.max(+a.pts || 0, +b.pts || 0) };
}

// Pets from two saves: each pet keeps the record with the higher level (its XP, name and points), the higher rarity,
// and the higher level of each skill, so an upgrade or a skill level bought with Treats on either phone is never lost.
export function mergePets(a, b) {
  const obj = (v) => (v && typeof v === 'object' ? v : {});
  const A = obj(a), B = obj(b), out = {};
  for (const id of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const x = A[id], y = B[id];
    if (!x || typeof x !== 'object') { if (y) out[id] = y; continue; }
    if (!y || typeof y !== 'object') { out[id] = x; continue; }
    const top = (+y.lvl || 1) > (+x.lvl || 1) ? y : x, sk = { ...obj(x.sk) };
    for (const [k, v] of Object.entries(obj(y.sk))) sk[k] = Math.max(+sk[k] || 0, +v || 0);
    const rank = (r) => Math.max(0, PET_RANKS.indexOf(r));
    out[id] = { ...top, sk };
    const r = rank(y.rarity) > rank(x.rarity) ? y.rarity : x.rarity;
    if (r) out[id].rarity = r; else delete out[id].rarity;
  }
  return out;
}
// Mysterious Pet Treats from two saves: got is the most either phone has seen, plus the paid Show tiers with a Treat that
// one phone claimed and the other did not (same season); used is the larger of both, and never less than the merged pets cost.
export function mergeTreats(a, b, pets) {
  const num = (v) => (Number.isFinite(+v) && +v > 0 ? Math.floor(+v) : 0);
  const tr = (s) => (s && s.treats && typeof s.treats === 'object' ? s.treats : {});
  const ta = tr(a), tb = tr(b);
  let got = Math.max(num(ta.got), num(tb.got));
  const sa = a && a.show, sb = b && b.show;
  if (sa && sb && +sa.season >= 1 && +sa.season === +sb.season && Array.isArray(sa.claimedPaid) && Array.isArray(sb.claimedPaid)) {
    const n = (l) => l.filter((t) => Number.isInteger(t) && t >= 1 && t <= SHOW.tiers && t % SHOW.treatEvery === 0).length * SHOW.treatEach;
    const union = [...new Set([...sa.claimedPaid, ...sb.claimedPaid])];
    const before = Math.max(num(ta.got) - n(sa.claimedPaid), num(tb.got) - n(sb.claimedPaid), 0);   // Treats from earlier seasons
    got = Math.max(got, before + n(union));
  }
  const used = Math.min(got, Math.max(num(ta.used), num(tb.used), treatsSpent(pets)));
  return { got, used };
}

// County Show progress from two saves: the newer season wins; in the same season the higher points and the union of
// claimed tiers are kept, and this week's tasks keep the furthest progress.
export function mergeShow(a, b) {
  const ok = (x) => x && typeof x === 'object' && Number.isFinite(+x.season) && Array.isArray(x.claimedFree) && Array.isArray(x.claimedPaid);
  if (!ok(a)) return ok(b) ? b : a;
  if (!ok(b) || +b.season < +a.season) return a;
  if (+b.season > +a.season) return b;
  const union = (x, y) => [...new Set([...x, ...y].filter((t) => Number.isInteger(t) && t >= 1 && t <= SHOW.tiers))].sort((p, q) => p - q);
  const out = { ...a, points: Math.max(+a.points || 0, +b.points || 0), claimedFree: union(a.claimedFree, b.claimedFree), claimedPaid: union(a.claimedPaid, b.claimedPaid) };
  const ta = Array.isArray(a.tasks) ? a.tasks : [], tb = Array.isArray(b.tasks) ? b.tasks : [];
  if ((+b.week || 0) > (+a.week || 0)) { out.week = b.week; out.tasks = tb; }
  else if ((+b.week || 0) === (+a.week || 0)) out.tasks = ta.map((t) => { const u = tb.find((x) => x && x.kind === t.kind); return u ? { ...t, prog: Math.max(+t.prog || 0, +u.prog || 0), done: !!(t.done || u.done) } : t; });
  return out;
}

// What to do with a cloud save found at launch.
//  'restore' - this phone has no game yet: load the cloud save straight away
//  'ask'     - the cloud save is further along than this phone: let the player choose
//  'keep'    - this phone is up to date (or ahead): keep it and upload it later
//  After "Reset all progress" on this phone, an older cloud save is never brought back: this phone's
//  fresh farm is kept and replaces it.
export function decide(cloudSave, hadLocalSave) {
  if (!cloudSave) return 'keep';
  if (G.s.resetAt && !(cloudSave.at > G.s.resetAt)) return 'keep';
  if (!hadLocalSave || (G.s.total === 0 && G.s.hatched === 0)) return cloudSave.total > 0 ? 'restore' : 'keep';
  return progressOf(cloudSave.save) > progressOf(G.s) ? 'ask' : 'keep';
}

// The save to write when the player takes the cloud save: the cloud save with this phone's purchases added. Skill coins paid out on this
// phone (coin packs, the Egg Jar) live in this phone's progress, which the cloud save replaces, so the order ids of those payouts
// are left out: the store reports the orders again at the next launch and each one pays out once more, into the save the player
// chose. (Keeping the ids would hide the orders and the coins would be gone for good.) Orders the cloud save has already paid stay.
export function savePickingCloud(cloudSave, device) {
  const next = mergePurchases(cloudSave, device);
  const cloudPaid = (cloudSave && cloudSave.credited && typeof cloudSave.credited === 'object') ? cloudSave.credited : {};
  next.credited = { ...cloudPaid };
  return next;
}

// Writes the cloud save over this phone's save (keeping this phone's purchases), then restarts on it.
export function applyCloud(cloudSave) {
  const next = savePickingCloud(cloudSave.save, G.s);
  stopSaving();
  try {
    localStorage.setItem(SAVE_KEY + '_bak', JSON.stringify(G.s));
    localStorage.setItem(SAVE_KEY, JSON.stringify(next));
    sessionStorage.setItem(RESTORED_FLAG, '1');
  } catch (e) { /* storage blocked: nothing we can do */ }
  location.reload();
}

// ---------- talking to Play Games ----------
async function refreshStatus() {
  const p = plugin();
  if (!p) return;
  try {
    const r = await p.status();
    cloud.available = !!r.available;
    cloud.signedIn = !!r.signedIn;
  } catch (e) { cloud.available = false; cloud.signedIn = false; }
  changed();
}

export async function uploadNow(force = false) {
  const p = plugin();
  if (!p || !cloud.signedIn || cloud.pending || cloud.busy || !ready) return false;
  const fp = fingerprint();
  if (!force && fp === lastSent) return true;
  cloud.busy = true; changed();
  try {
    save();
    await p.save({ data: cloudPayload(), description: `${G.s.name}: ${Math.floor(G.s.total).toLocaleString('en')} eggs`, progress: progressOf(G.s) });
    lastSent = fp;
    cloud.lastUpload = Date.now();
    cloud.error = '';
    return true;
  } catch (e) {
    cloud.error = 'Could not reach Google Play Games. Will try again later.';
    return false;
  } finally { cloud.busy = false; changed(); }
}

async function checkCloud(hadLocalSave) {
  const p = plugin();
  if (!p || !cloud.signedIn) return;
  let r;
  try { r = await p.load(); } catch (e) { cloud.error = 'Could not reach Google Play Games.'; changed(); return; }
  const cs = r && r.found ? parseCloud(r.data) : null;
  const what = decide(cs, hadLocalSave);
  if (what === 'restore') { applyCloud(cs); return; }
  if (what === 'ask' && ask) {
    cloud.pending = true; changed();
    ask({ cloudTotal: cs.total, cloudAt: cs.at || r.modified || 0, deviceTotal: G.s.total },
      () => applyCloud(cs),
      () => { cloud.pending = false; uploadNow(true); });
    return;
  }
  uploadNow();
}

// Called from the Settings button.
export async function signInCloud() {
  const p = plugin();
  if (!p) return false;
  try { const r = await p.signIn(); cloud.signedIn = !!r.signedIn; } catch (e) { cloud.signedIn = false; }
  changed();
  if (cloud.signedIn) await checkCloud(true);
  return cloud.signedIn;
}

// hooks: { ask(info, useCloud, keepDevice), notify(message) }
export async function initCloud(hadLocalSave, hooks = {}) {
  ready = true;
  ask = hooks.ask || null;
  notify = hooks.notify || null;
  try {
    if (sessionStorage.getItem(RESTORED_FLAG)) {
      sessionStorage.removeItem(RESTORED_FLAG);
      if (notify) notify('Cloud save loaded from Google Play Games.');
    }
  } catch (e) { /* ignore */ }
  if (!plugin()) return;
  await refreshStatus();
  if (!cloud.available) return;
  setInterval(() => uploadNow(), UPLOAD_EVERY_MS);
  await checkCloud(hadLocalSave);
}
