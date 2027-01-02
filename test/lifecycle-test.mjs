// Offline progression and lifecycle checks (RET-002, EGG-012). Usage: node test/lifecycle-test.mjs   (prints "lifecycle OK")
import assert from 'node:assert/strict';
// tutorial.js reads the page; in Node only the step logic runs (as in review-test.mjs)
globalThis.document = { getElementById: () => ({ classList: { contains: () => false }, hidden: true }), querySelector: () => null };
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const D = await import('../js/data.js');
const S = await import('../js/state.js');
const T = await import('../js/tutorial.js');
const { G } = S;
const reset = () => { for (const k of Object.keys(store)) delete store[k]; S.load(); G.s.coops.forEach((c, i) => { c.own = i === 0; }); };
const DAY = 86400e3;

// ---- long offline intervals pay at most the cap, and the same for 7 and 30 days ----
reset(); G.s.coops[0].chickens = 20; G.s.hu.autocollect = 1; S.recalc();
const cap = G.st.awayCap; assert.equal(cap, 8 * 3600);
const t0 = Date.now(), rate = G.st.cashRate * G.st.offlineEff;   // away time pays at the offline rate (0.5 without skills)
assert.equal(G.st.offlineEff, 0.5);
const pay = (away) => { reset(); G.s.coops[0].chickens = 20; G.s.hu.autocollect = 1; S.recalc(); G.s.lastSeen = t0 - away; G.s.maxNow = 0; G.s.cash = 0; const t = performance.now(); const r = S.applyOffline(t0); return { r, ms: performance.now() - t, cash: G.s.cash }; };
const d7 = pay(7 * DAY), d30 = pay(30 * DAY), h8 = pay(8 * 3600e3), h2 = pay(2 * 3600e3);
assert.equal(d7.r.elapsed, cap); assert.equal(d30.r.elapsed, cap);
assert.ok(Math.abs(d7.cash - d30.cash) < 1e-6 * d7.cash, '7 and 30 days pay the same (the cap)');
assert.ok(Math.abs(d7.cash - h8.cash) < 1e-6 * d7.cash, 'a week away pays exactly what 8 hours pay');
assert.ok(Math.abs(h2.cash * 4 - h8.cash) < 1e-6 * h8.cash, 'a full farm pays in proportion to time until the cap');
assert.ok(Math.abs(h8.cash / (rate * cap) - 1) < 0.02, `8 h pays cashRate x 8 h (${(h8.cash / (rate * cap)).toFixed(4)})`);
assert.ok(d30.ms < 50, `applyOffline for 30 days took ${d30.ms.toFixed(1)} ms`);
console.log(`offline: 8h pays ${h8.cash.toFixed(0)} = ${(h8.cash / (rate * cap)).toFixed(4)} x cashRate x cap; 30-day call ${d30.ms.toFixed(2)} ms (Node)`);

// ---- the Auto Hatchery: coops that start nearly empty fill up while away; the Egg Collector turns eggs into cash ----
reset(); G.s.hu.autohatch = 1; G.s.hu.autocollect = 1; G.s.coops[0].chickens = 1; S.recalc();
G.s.lastSeen = Date.now() - 6 * 3600e3; G.s.maxNow = 0; const c0 = G.s.cash;
const back = S.applyOffline();
assert.ok(back && back.cash > 0 && G.s.cash > c0, 'an Auto Hatchery + Egg Collector farm earns while away');
assert.ok(G.s.coops[0].chickens >= 1);

// ---- pending payout at cold launch: load() keeps lastSeen, applyOffline pays once, a second resume pays nothing ----
reset(); G.s.coops[0].chickens = 10; G.s.hu.autocollect = 1; S.recalc(); G.s.lastSeen = Date.now() - 3 * 3600e3; G.s.maxNow = 0; S.save();
const then = Date.now() - 3 * 3600e3;   // the phone was closed 3 hours ago: both "last seen" times in the save are from then
store.eggstillion_save_v1 = store.eggstillion_save_v1.replace(/"lastSeen":\d+/, `"lastSeen":${then}`).replace(/"maxNow":\d+/, `"maxNow":${then}`);
S.load();
const first = S.applyOffline(); assert.ok(first && first.cash > 0 && first.away > 3 * 3600 - 5, 'cold launch pays the time away');
assert.equal(S.applyOffline(), null, 'a second resume right after pays nothing (no duplicate welcome-back)');

// ---- the phone clock set back: time away never goes negative and nothing is paid twice ----
reset(); G.s.coops[0].chickens = 10; G.s.hu.autocollect = 1; S.recalc();
const realNow = Date.now; let fake = realNow();
Date.now = () => fake;
try {
  G.s.lastSeen = fake; S.seenNow(fake);
  fake -= 5 * DAY;   // clock set back five days
  const r = S.applyOffline(); assert.ok(!r || r.cash === 0 || r.elapsed === 0, 'a clock set back pays nothing');
  assert.ok(S.seenNow() >= fake + 5 * DAY - 1, 'the latest time seen does not move back');
  fake += 5 * DAY + 3600e3;   // and forward an hour past where it was
  const r2 = S.applyOffline(); assert.ok(r2 === null || r2.elapsed <= 3600 + 1, 'only the real hour is paid, not the 5 days');
  // a date change across midnight: the daily set follows the phone's day and never goes back
  G.s.daily.day = 'x'; S.ensureDaily(); const d1 = G.s.daily.day; fake += 2 * DAY; S.ensureDaily(); assert.notEqual(G.s.daily.day, d1);
  const d2 = G.s.daily.day; fake -= 4 * DAY; S.ensureDaily(); assert.equal(G.s.daily.day, d2, 'setting the clock back does not bring yesterday back');
} finally { Date.now = realNow; }

// ---- EGG-012a: timers that keep running while the game is in the background must not swallow the time away ----
// (the 10 s save, tick and the daily check fire while hidden, or when the phone wakes the page before the resume event; Spudillion lost a 2 h payout this way)
{
  reset(); G.s.coops[0].chickens = 10; G.s.hu.autocollect = 1; S.recalc();
  const realNow2 = Date.now; let clock = realNow2(); Date.now = () => clock;
  try {
    G.s.lastSeen = clock; G.s.maxNow = 0; S.seenNow(clock); S.save();
    const away = () => { S.markAway(); };   // what the visibilitychange (hidden) and the Android onPause handlers do, after their save()
    S.save(); away();
    clock += 2 * 3600e3;                     // two hours in the background; the timers fire once each
    S.save(); S.tick(0.05); S.ensureDaily();
    assert.ok(G.s.lastSeen <= clock - 2 * 3600e3 + 1, 'a save while in the background keeps lastSeen at the time it went away');
    assert.ok(G.s.maxNow <= clock - 2 * 3600e3 + 1, 'and so does the clock record (maxNow)');
    const c1 = G.s.cash, r = S.applyOffline();
    assert.ok(r && r.away > 2 * 3600 - 5 && r.away < 2 * 3600 + 5, `Welcome back pays the 2 h away (${r && r.away})`);
    assert.ok(G.s.cash > c1 && r.cash > 0, 'and the time is paid');
    assert.equal(G.seenAtAway, undefined, 'the frozen time is used once');
    assert.equal(S.applyOffline(), null, 'a second resume event pays nothing');
    S.save(); assert.ok(G.s.lastSeen >= clock, 'after the return the clock runs again');
    // killed while in the background: the next cold start still pays (the saved lastSeen is the time it went away)
    clock += 1000; S.save(); away(); clock += 3 * 3600e3; S.save(); S.ensureDaily();
    const saved = JSON.parse(store.eggstillion_save_v1); assert.ok(saved.lastSeen <= clock - 3 * 3600e3 + 1, 'saved lastSeen is when it went away');
    S.load(); const cold = S.applyOffline(); assert.ok(cold && cold.away > 3 * 3600 - 5, 'a cold start after a background kill pays the time away');
    // a clock set back while away still pays nothing and does not go negative
    S.save(); away(); clock -= 2 * DAY; S.save(); const back = S.applyOffline(); assert.ok(!back || back.cash === 0, 'clock set back while away pays nothing');
  } finally { Date.now = realNow2; }
}

// ---- RET-001: a fresh player clears the tutorial, the game is closed and reopened, and normal progression carries on ----
reset();
assert.equal(G.s.tut, 0); assert.ok(T.tutorialActive());
G.s.hatched = 2; T.tickTutorial(null); G.s.taps = 1; T.tickTutorial(null); G.s.coops[0].cap = 1; T.tickTutorial(null); G.s.hu.batch = 1; T.tickTutorial(null);
assert.ok(!T.tutorialActive()); assert.equal(G.s.tut, 99);
S.save(); S.load();
assert.equal(G.s.tut, 99, 'the finished tutorial survives a reload'); assert.ok(!T.tutorialActive(), 'and does not start again');
S.tick(1); S.tapHouse && S.tapHouse();
assert.ok(G.s.hatched >= 2, 'normal play goes on after the reload');
// a player who reloads in the middle of it resumes at the same step, not at the start
reset(); G.s.hatched = 2; T.tickTutorial(null); const step = G.s.tut; assert.ok(step > 0 && step < 99);
S.save(); S.load(); assert.equal(G.s.tut, step, 'mid-tutorial reload keeps the step'); assert.ok(T.tutorialActive());
console.log('lifecycle OK');
