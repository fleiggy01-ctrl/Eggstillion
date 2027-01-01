// Cloud merge keeps the pieces of bought bundles, saves heal on load, seasonal windows end on the right day,
// Legend skill levels survive a load, and petBonus is sanitized. Usage: node test/cloud-test.mjs   (prints "cloud OK")
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };

const D = await import('../js/data.js');
const S = await import('../js/state.js');
const Cl = await import('../js/cloud.js');
const U = await import('../js/util.js');
const { G } = S;

// ---------- mergePurchases ----------
const set = D.COSTUME_SETS[0], pack = D.SEASON_PACKS.find((p) => p.season === 'halloween');
const hat = D.PRODUCTS.find((p) => p.slot === 'hat' && !p.daily);
const device = { purchases: { [set.id]: 1, [pack.id]: 1, [D.STARTER.id]: 1, [hat.id]: 1 }, owned: {}, credited: {}, firstUsed: {} };
const merged = Cl.mergePurchases({ owned: {}, purchases: {}, ads: { day: '', count: 0 } }, device);
for (const [sl, id] of [...set.grants, ...pack.grants]) assert.ok(merged.owned[`${sl}:${id}`], `merge keeps ${sl}:${id}`);
assert.ok(merged.owned[D.STARTER.grants], 'merge keeps the Starter Pack hat');
assert.ok(merged.owned[`${hat.slot}:${hat.item}`], 'merge keeps a single look');
assert.ok(merged.purchases[pack.id] && merged.purchases[D.STARTER.id]);

// ---------- heal on load ----------
S.load();
G.s.purchases[pack.id] = 1; G.s.purchases[set.id] = 1; G.s.purchases[D.STARTER.id] = 1;   // flags without the pieces
S.save();
S.load();
for (const [sl, id] of [...set.grants, ...pack.grants]) assert.ok(G.s.owned[`${sl}:${id}`], `load heals ${sl}:${id}`);
assert.ok(G.s.owned[D.STARTER.grants], 'load heals the Starter Pack hat');

// ---------- season windows ----------
const aestDay = (ms) => { const a = U.aest(ms); return [a.y, a.m, a.d]; };
for (const y of [2026, 2027]) {
  const xm = D.seasonWindow('christmas', U.aestMidnight(y, 12, 12)), ha = D.seasonWindow('halloween', U.aestMidnight(y, 10, 20));
  assert.deepEqual(aestDay(xm.end - 1), [y, 12, 26], 'Christmas runs through the end of 26 Dec');
  assert.deepEqual(aestDay(ha.end - 1), [y, 11, 1], 'Halloween runs through the end of 1 Nov');
  assert.deepEqual(aestDay(xm.start), [y, 12, 11]);
  assert.deepEqual(aestDay(ha.start), [y, 10, 17]);
}
const xmas = D.SEASON_PACKS.find((p) => p.season === 'christmas'), hal = pack;
assert.ok(D.seasonOnSale(xmas, U.aestMidnight(2026, 12, 27) - 1000), 'Christmas still on sale late on 26 Dec');
assert.ok(!D.seasonOnSale(xmas, U.aestMidnight(2026, 12, 27)), 'Christmas over on 27 Dec');
assert.ok(D.seasonOnSale(hal, U.aestMidnight(2026, 11, 2) - 1000), 'Halloween still on sale late on 1 Nov');
assert.ok(!D.seasonOnSale(hal, U.aestMidnight(2026, 11, 2)), 'Halloween over on 2 Nov');

// ---------- Legend skills and petBonus ----------
const raw = JSON.parse(store[S.SAVE_KEY]);
raw.skills = { ...raw.skills, g_eggs: 1500, g_taps: 421, g_nest: 3000 };
raw.co = null;
store[S.SAVE_KEY] = JSON.stringify(raw);
S.load();
assert.equal(G.s.skills.g_eggs, 1500, 'Legend skill level is not clamped at 1000');
assert.equal(G.s.skills.g_nest, 3000);
assert.ok(Number.isFinite(G.st.valueMult));

const co = { group: { members: [] }, other: {}, petBonus: 1e6 };
for (const bad of ['x', 1e6, -3, NaN, null]) {
  raw.co = { ...co, petBonus: bad };
  store[S.SAVE_KEY] = JSON.stringify(raw);
  S.load();
  const b = G.s.co ? G.s.co.petBonus : 0;
  assert.ok(Number.isFinite(b) && b >= 0 && b <= 1, `petBonus ${bad} -> ${b}`);
}

// ---------- County Show: the higher Rosettes of the same season, every claim and every pass, season looks already earned ----------
const showA = { season: 3, points: 500, claimedFree: [1, 2], claimedPaid: [], week: 9, tasks: [] };
const showB = { season: 3, points: 900, claimedFree: [2, 3], claimedPaid: [1], week: 9, tasks: [] };
const mergedShow = Cl.mergePurchases({ owned: {}, purchases: { show_pass_3: 1 }, credited: { o1: 1 }, show: showA }, { owned: { 'hat:sunny_hat': 1 }, purchases: {}, credited: { o2: 1 }, show: showB });
assert.equal(mergedShow.show.points, 900); assert.deepEqual(mergedShow.show.claimedFree, [1, 2, 3]); assert.deepEqual(mergedShow.show.claimedPaid, [1]);
assert.ok(mergedShow.purchases.show_pass_3 && mergedShow.credited.o1 && mergedShow.credited.o2 && mergedShow.owned['hat:sunny_hat']);
assert.equal(Cl.mergeShow({ ...showA, season: 2 }, showB).season, 3, 'the newer season wins');

console.log('cloud OK');
