// Regression tests for the Dave audit review (fix/review-dave): the tutorial completion value, the "Next goal" progress of the
// generation achievements, and the Auto Hatchery while away. Run: node test/review-test.mjs
import assert from 'node:assert/strict';
// tutorial.js reads the page; in Node the title counts as showing, so only the step logic runs
globalThis.document = { getElementById: () => ({ classList: { contains: () => false }, hidden: true }), querySelector: () => null };
const D = await import('../js/data.js');
const S = await import('../js/state.js');
const T = await import('../js/tutorial.js');
const { G } = S;
const fresh = () => { G.s = S.newState(); G.hatchCd = 0; G.collectT = 0; G.alerted = -1; S.recalc(); };
const T0 = 1.8e12, H = 3600e3;

// ---- 1. finishing the tutorial by playing leaves tut at 99, like skipping ----
fresh();
let told = 0; T.onTutorialDone(() => told++);
assert.equal(G.s.tut, 0); assert.ok(T.tutorialActive());
G.s.hatched = 2; T.tickTutorial(null);            // hatch
G.s.taps = 1; T.tickTutorial(null);               // collect
G.s.coops[0].cap = 1; T.tickTutorial(null);       // open Coops / Coop Space
G.s.hu.batch = 1; T.tickTutorial(null);           // House / Bigger Clutch
assert.ok(!T.tutorialActive(), 'tutorial over');
assert.equal(told, 1, 'the closing toast fires once');
assert.equal(G.s.tut, 99, 'normal completion stores 99 (ui.js checks tut >= 99 for the Goals button and the hold tip)');
T.tickTutorial(null); assert.equal(told, 1);
// a save from the old build that finished normally (tut 6) is put right
fresh(); G.s.tut = 6; T.tickTutorial(null);
assert.equal(G.s.tut, 99, 'old saves stuck at 6 are repaired');

// ---- 2. "Reach generation 2" is not half done on a new farm ----
fresh();
const g2 = D.ACHIEVEMENTS.find((a) => a.id === 'gen_2'), g5 = D.ACHIEVEMENTS.find((a) => a.id === 'gen_5');
assert.equal(S.achProgress(g2), 0); assert.equal(S.achProgress(g5), 0);
G.s.gen = 2; assert.equal(S.achProgress(g2), 1); assert.equal(S.achProgress(g5), 0.25);
G.s.gen = 1; G.s.total = 50; assert.equal(S.achProgress(D.ACHIEVEMENTS.find((a) => a.id === 'eggs_100')), 0.5);
G.s.total = 5e9; assert.equal(S.achProgress(D.ACHIEVEMENTS.find((a) => a.id === 'eggs_10b')), 0.5);
// every achievement stays inside 0..1 for any save
for (const a of D.ACHIEVEMENTS) { const p = S.achProgress(a); assert.ok(p >= 0 && p <= 1, a.id); }

// ---- 3. Auto Hatchery works while away ----
const away = (mut, hours, since = T0) => { fresh(); G.s.tut = 99; mut(G.s); S.recalc(); G.s.lastSeen = since; return S.applyOffline(since + hours * H); };
// the audit's case: one chicken, Auto Hatchery bought, 8 hours away
away((s) => { s.hu.autohatch = 1; s.coops[0].chickens = 1; }, 8);
assert.equal(G.s.coops[0].chickens, G.st.coop[0].cap, 'the coop is filled (it stayed at 1 before)');
assert.ok(G.s.hatched >= G.st.coop[0].cap - 1);
// without the Auto Hatchery nothing is hatched
away((s) => { s.coops[0].chickens = 1; }, 8);
assert.equal(G.s.coops[0].chickens, 1); assert.equal(G.s.hatched, 0);
// the cash matches active play at the away rate: Auto Hatchery + Egg Collector, 8 hours, against ticking for the same time
{
  const setup = () => { fresh(); G.s.tut = 99; G.s.hu.autohatch = 1; G.s.hu.autocollect = 1; G.s.coops[0].chickens = 1; S.recalc(); G.s.lastSeen = T0; };
  setup(); const off = S.applyOffline(T0 + 8 * H), offCash = G.s.cash;
  setup(); const realNow = Date.now; let now = T0; Date.now = () => now;
  for (let t = 0; t < 8 * 3600; t += 0.5) { now = T0 + t * 1000; S.tick(0.5); }
  Date.now = realNow;
  const activeCash = G.s.cash;
  const ratio = offCash / activeCash;
  assert.ok(Math.abs(ratio - G.st.offlineEff) < 0.01, `offline is ${G.st.offlineEff} of active (got ${ratio.toFixed(3)})`);
  assert.equal(G.s.coops[0].chickens, 4);
  assert.ok(off.collected && off.cash === offCash);
}
// a coop that fills hands over to the next one, in order, like active play
away((s) => { s.hu.autohatch = 1; s.coops[1].own = true; s.coops[0].chickens = 1; }, 1);
assert.equal(G.s.coops[0].chickens, G.st.coop[0].cap); assert.equal(G.s.coops[1].chickens, G.st.coop[1].cap);
assert.equal(G.s.sel, 1, 'the selection moved on to the coop that was being filled');
// a short time away only gets part way: 100 s away is 50 s at the away rate, one hatch every 3 s (one chicken each)
away((s) => { s.hu.autohatch = 1; s.coops[0].cap = 5; s.coops[0].chickens = 0; }, 100 / 3600);
{ const want = 1 + Math.floor(50 / 3); assert.equal(G.s.coops[0].chickens, want, 'hatches by away time'); }
// nothing to start with: an empty farm with the Auto Hatchery fills up and lays (no chickens, so the old "cash rate 0" shortcut skipped it)
away((s) => { s.hu.autohatch = 1; s.hu.autocollect = 1; }, 2);
assert.equal(G.s.coops[0].chickens, G.st.coop[0].cap); assert.ok(G.s.cash > 0);
// all coops full and twins/batch: never over the cap
away((s) => { s.hu.autohatch = 1; s.hu.batch = 7; s.skills.t_twin = 10; s.skills.t_auto = 8; for (const c of s.coops) c.own = true; }, 8);
G.s.coops.forEach((c, i) => assert.ok(c.chickens <= G.st.coop[i].cap, `coop ${i} within its cap`));
assert.ok(G.s.coops.every((c, i) => c.chickens === G.st.coop[i].cap), 'all six fill in 8 h');
// nests still cap the eggs without the Egg Collector
away((s) => { s.hu.autohatch = 1; }, 8);
assert.ok(G.s.coops[0].eggs <= G.st.coop[0].eggCap + 1e-9);
// bad times never give NaN, negative or infinite results
for (const [last, now] of [[T0 + 5 * H, T0], [NaN, T0], [undefined, T0], [-5, T0], [T0, T0], [T0, T0 + 1e6 * H]]) {
  fresh(); G.s.hu.autohatch = 1; G.s.hu.autocollect = 1; G.s.coops[0].chickens = 1; S.recalc(); G.s.lastSeen = last; G.s.maxNow = 0;
  const r = S.applyOffline(now);
  for (const v of [G.s.cash, G.s.total, G.s.hatched, G.s.coops[0].chickens, G.s.coops[0].eggs]) assert.ok(Number.isFinite(v) && v >= 0, `finite (${last}, ${now})`);
  if (r) assert.ok(r.elapsed <= G.st.awayCap);
}
// many coops, the biggest batches and the longest time away stay quick
{
  fresh(); G.s.hu.autohatch = 1; G.s.hu.autocollect = 1; G.s.hu.hatch = 20; for (const c of G.s.coops) { c.own = true; c.cap = 30; c.chickens = 0; }
  G.s.skills.m_away = 16; G.s.skills.t_auto = 8; S.recalc(); G.s.lastSeen = T0;
  const t0 = performance.now(); S.applyOffline(T0 + 24 * H); const ms = performance.now() - t0;
  assert.ok(ms < 200, `offline hatching of six big coops took ${ms.toFixed(1)} ms`);
  G.s.coops.forEach((c, i) => assert.equal(c.chickens, G.st.coop[i].cap));
}
console.log('review-test OK');
