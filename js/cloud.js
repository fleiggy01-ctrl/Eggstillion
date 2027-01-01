// Cloud saves through Google Play Games (Android app only), ported from Spudillion.
// The save is kept in the player's own Play Games account; it never reaches the studio.
// Everything here is a no-op in a browser or until Play Games is set up in the app
// (android/app/src/main/res/values/strings.xml, game_services_project_id).
import { G, save, stopSaving, SAVE_KEY } from './state.js';
import { purchasedKeys, isShowKey, SHOW, SHOW_TASKS } from './data.js';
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
  const ads = (s) => (s && s.ads && typeof s.ads.day === 'string' ? s.ads : { day: '', count: 0 });
  const a = ads(keep), b = ads(other);
  out.ads = a.day === b.day ? { day: a.day, count: Math.max(+a.count || 0, +b.count || 0) } : (a.day > b.day ? a : b);
  return out;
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

// Writes the cloud save over this phone's save (keeping this phone's purchases), then restarts on it.
export function applyCloud(cloudSave) {
  const next = mergePurchases(cloudSave.save, G.s);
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
