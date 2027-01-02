// County Show and Heritage Breeds: season and week maths (AEST edges, year boundary), Rosettes and their daily caps, claims (pass bought
// mid-season), the end-of-season grant, the cloud merge, sanitizing, breed finds and bonuses, Reset and new farms.
// Usage: node test/show-test.mjs   (prints "show OK")
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const RealDate = Date;
let now = RealDate.UTC(2027, 0, 5, 3, 0, 0);
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
const D = await import('../js/data.js');
const S = await import('../js/state.js');
const Cl = await import('../js/cloud.js');
const { G } = S;
const aest = (y, m, d, h = 0, mi = 0, s = 0, ms = 0) => RealDate.UTC(y, m - 1, d, h - 10, mi, s, ms);   // AEST is UTC+10 all year
const DAY = 86400e3;
const fresh = (at = aest(2027, 1, 5, 12)) => { now = at; G.s = S.newState(); G.s.maxNow = 0; S.recalc(); S.ensureDaily(); S.showSync(at); return G.s; };
const SEASON1 = aest(2027, 1, 4);   // Monday

// ---------- season and week maths ----------
assert.equal(D.seasonOf(SEASON1), 1, 'Monday 4 Jan 2027 00:00 AEST starts season 1');
assert.equal(D.seasonOf(SEASON1 - 1), 0, 'one millisecond earlier it is still before season 1');
assert.equal(D.seasonOf(aest(2027, 1, 3, 23, 59, 59, 999)), 0, 'Sunday 23:59:59.999 AEST is before the season');
assert.equal(D.seasonStart(1), SEASON1);
assert.equal(D.seasonEnd(1), aest(2027, 2, 1), 'season 1 ends at Monday 1 Feb 00:00 AEST (4 weeks)');
assert.equal(D.seasonOf(aest(2027, 1, 31, 23, 59, 59, 999)), 1);
assert.equal(D.seasonOf(aest(2027, 2, 1)), 2);
assert.equal(D.showActive(SEASON1 - 1), false); assert.equal(D.showActive(SEASON1), true);
// the same week numbers as Collectives
assert.equal(D.weekOf(SEASON1), D.SHOW.firstWeek);
assert.equal(D.weekStart(D.weekOf(SEASON1)), SEASON1);
assert.equal(D.weekInSeason(SEASON1), 1); assert.equal(D.weekInSeason(aest(2027, 1, 10, 23, 59, 59)), 1); assert.equal(D.weekInSeason(aest(2027, 1, 11)), 2);
assert.equal(D.weekInSeason(aest(2027, 1, 31, 23, 59, 59)), 4);
// a UTC instant that is still Sunday in Australia is not yet Monday
assert.equal(D.seasonOf(RealDate.UTC(2027, 0, 3, 13, 59, 59)), 0); assert.equal(D.seasonOf(RealDate.UTC(2027, 0, 3, 14, 0, 0)), 1);
// year boundary: the week that holds 1 Jan 2028 (a Saturday) stays inside one season, and the next season starts on a Monday
const s2027end = D.seasonOf(aest(2027, 12, 31, 12)), s2028 = D.seasonOf(aest(2028, 1, 1, 12));
assert.equal(s2027end, s2028, '31 Dec and 1 Jan 2028 are in the same season');
assert.equal(D.seasonOf(aest(2027, 12, 6)), 13, 'season 13 starts on 6 Dec 2027');
assert.equal(D.seasonOf(aest(2028, 1, 3)), 14, 'season 14 starts on Monday 3 Jan 2028');
assert.equal(D.seasonOf(aest(2028, 1, 2, 23, 59, 59)), 13);
assert.equal(new RealDate(D.seasonStart(14)).getUTCDay(), 0, 'seasons start on a Monday in AEST (Sunday 14:00 UTC)');
for (let k = 1; k < 40; k++) assert.equal(D.seasonEnd(k), D.seasonStart(k + 1));
// looks repeat every 13 seasons
assert.equal(D.showSetOf(1), D.showSetOf(14)); assert.notEqual(D.showSetOf(1), D.showSetOf(2)); assert.equal(D.showSetOf(0), D.showSetOf(13));
assert.equal(D.SHOW_LOOKS.length, 13);
assert.ok(D.SHOW_WEEKS.length >= 8, 'at least 8 weekly themes');
for (const w of D.SHOW_WEEKS) assert.equal(w.tasks.length, 3);
assert.equal(D.showThemeOf(D.SHOW.firstWeek).id, D.showThemeOf(D.SHOW.firstWeek + D.SHOW_WEEKS.length).id, 'themes rotate');
assert.equal(D.tierOf(0), 0); assert.equal(D.tierOf(D.SHOW.perTier - 1), 0); assert.equal(D.tierOf(D.SHOW.perTier), 1); assert.equal(D.tierOf(1e9), D.SHOW.tiers);

// ---------- track rewards ----------
for (let season = 1; season <= 13; season++) {
  let free = 0, paid = 0, freeItems = [], paidItems = [];
  for (let t = 1; t <= D.SHOW.tiers; t++) {
    const f = D.showReward('free', t, season), p = D.showReward('paid', t, season);
    assert.ok(Object.keys(f).length, `free tier ${t} has something`);
    free += f.coins || 0; paid += p.coins || 0;
    if (f.item) freeItems.push([t, f.item]); if (p.item) paidItems.push([t, p.item]);
  }
  assert.equal(freeItems.length, 3); assert.deepEqual(freeItems.map((x) => x[0]), [5, 15, 30], 'three free looks, at tiers 5, 15 and 30');
  assert.equal(freeItems[0][1][0], 'comb', 'the tier 5 look is a comb');
  assert.equal(paidItems.length, 3, 'three exclusive looks on the pass');
  assert.ok(paid >= 2.5 * free && paid <= 4 * free, `pass coins are about 3x the free coins (${paid} vs ${free})`);
  for (const [, [slot, id]] of [...freeItems, ...paidItems]) assert.ok(D.itemOf(slot, id), `${slot}:${id} exists`);
}
// season looks never appear in the normal item lists (so they are never sold or worn by made-up Collective members)
for (const [slot, list] of Object.entries(D.SHOW_ITEMS)) for (const it of list) { assert.ok(!(D.ITEMS[slot] || []).includes(it)); assert.equal(it.src, 'show'); }
assert.ok(D.isShowKey('hat:sunny_hat')); assert.ok(!D.isShowKey('hat:straw'));

// ---------- points and daily caps ----------
{
  fresh();
  assert.equal(G.s.show.season, 1); assert.equal(G.s.show.points, 0);
  assert.equal(G.s.show.tasks.length, 3);
  // a daily challenge claimed
  G.s.daily.tasks[0].prog = G.s.daily.tasks[0].target;
  assert.ok(S.claimDaily(0) > 0); assert.equal(G.s.show.points, D.SHOW.pts.daily);
  assert.equal(S.claimDaily(0), 0); assert.equal(G.s.show.points, D.SHOW.pts.daily, 'no points for a second claim');
  // the daily gift: once a day
  S.claimCal(); assert.equal(G.s.show.points, D.SHOW.pts.daily + D.SHOW.pts.gift);
  assert.equal(S.claimCal(), null); assert.equal(G.s.show.points, D.SHOW.pts.daily + D.SHOW.pts.gift, 'the gift gives Rosettes once a day');
  // the pet games (any of the three): only the 5 games a day that give XP
  G.s.owned['pet:kitten'] = 1; G.s.look.pet = 'kitten';
  const p0 = G.s.show.points;
  for (let k = 0; k < 7; k++) S.awardPetXp('done', 1000, ['fox', 'egg', 'chorus'][k % 3]);
  assert.equal(G.s.show.points - p0, 5 * D.SHOW.pts.mini, 'only the first 5 games a day give Rosettes');
  // next day: five more
  now += DAY; S.ensureDaily();
  const p1 = G.s.show.points;
  S.awardPetXp('fail', 10, 'chorus'); assert.equal(G.s.show.points - p1, D.SHOW.pts.mini, 'a failed game still counts');
  // the weekly "pet games" task counts all three games
  G.s.show.tasks.push({ kind: 'mini', prog: 0, target: 3, pts: 1, done: false });
  const mt = G.s.show.tasks[G.s.show.tasks.length - 1];
  for (const game of ['fox', 'egg', 'chorus']) S.awardPetXp('done', 10, game);
  assert.equal(mt.prog, 3, 'Fox Watch, Egg Drop and Rooster Chorus all count for the weekly task'); assert.ok(mt.done);
  G.s.show.tasks.pop();
  assert.equal(D.SHOW_TASKS.mini.text(15), 'Finish 15 pet games'); assert.equal(D.SHOW_TASKS.mini.target(), 15);
  // time on the farm: a minute at a time, capped per day
  const sh = G.s.show; sh.playDay = ''; sh.playPts = 0; sh.playAcc = 0;
  const p2 = sh.points;
  for (let k = 0; k < 600; k++) S.tick(0.25 * 4);   // 10 minutes... in 1 s steps of 1 s
  assert.equal(sh.points - p2, Math.min(10 * D.SHOW.pts.perMin, D.SHOW.pts.playCap));
  for (let k = 0; k < 120 * 60; k++) S.tick(1);       // two more hours
  assert.equal(sh.playPts, D.SHOW.pts.playCap, 'play time gives at most playCap Rosettes a day');
  // ads never give Rosettes
  const p3 = sh.points;
  S.creditAdReward('coins'); S.creditAdReward('boost'); S.creditAdReward('skip');
  assert.equal(sh.points, p3, 'rewarded ads give no Rosettes');
}

// ---------- weekly tasks ----------
{
  fresh(aest(2027, 1, 5, 12));
  const sh = G.s.show, w1 = sh.week, first = sh.tasks[0];
  assert.equal(sh.tasks.map((t) => t.pts).join(), D.SHOW.taskPts.join());
  S.showTask(first.kind, first.target - 1);
  assert.equal(first.done, false); assert.equal(sh.points, 0);
  S.showTask(first.kind, 1);
  assert.equal(first.done, true); assert.equal(sh.points, first.pts, 'a finished task gives its Rosettes once');
  S.showTask(first.kind, 50); assert.equal(sh.points, first.pts);
  const pts = sh.points;
  // dailyAdd feeds the tasks that use its counters
  const kinds = sh.tasks.map((t) => t.kind);
  // next week: new tasks, Rosettes stay
  now = aest(2027, 1, 11, 9); S.showSync();
  assert.equal(G.s.show.week, w1 + 1); assert.equal(G.s.show.season, 1); assert.equal(G.s.show.points, pts, 'Rosettes carry over within the season');
  assert.ok(G.s.show.tasks.every((t) => t.prog === 0 && !t.done));
  assert.notDeepEqual(G.s.show.tasks.map((t) => t.kind), kinds, 'a different theme each week');
  // every kind can be counted by the game
  const counted = new Set(Object.keys(D.SHOW_TASKS));
  for (const w of D.SHOW_WEEKS) for (const k of w.tasks) assert.ok(counted.has(k), k);
  fresh(); const before = G.s.show.tasks.map((t) => t.prog);
  S.dailyAdd('taps', 3); S.dailyAdd('golden', 1); S.dailyAdd('eggs', 5);   // (the counters of whatever tasks this week has)
  G.s.show.tasks.forEach((t, i) => { if (['taps', 'golden', 'eggs'].includes(t.kind)) assert.ok(t.prog > before[i], t.kind); });
}

// ---------- claims and the Show Pass ----------
{
  fresh();
  const sh = G.s.show;
  sh.points = 5 * D.SHOW.perTier + 10;
  assert.equal(S.showTier(), 5);
  assert.equal(S.showClaimable(), 5, 'five free tiers to claim, no pass');
  const c0 = G.s.coins;
  const got = S.showClaim('free', 1);
  assert.ok(got && got.coins > 0); assert.equal(G.s.coins, c0 + got.coins);
  assert.equal(S.showClaim('free', 1), null, 'a tier is claimed once');
  assert.equal(S.showClaim('free', 6), null, 'a tier that is not reached cannot be claimed');
  assert.equal(S.showClaim('paid', 1), null, 'the pass row needs the pass');
  // the pass, bought mid-season: every paid tier already reached opens
  assert.equal(S.ownsPass(), false);
  assert.equal(S.creditShowPass('GPA.1', now), 1);
  assert.equal(S.ownsPass(), true);
  assert.equal(S.creditShowPass('GPA.1', now), 0, 'the same order pays once');
  assert.equal(S.showClaimable(), 4 + 5, '4 free + 5 paid');
  const all = S.showClaimAll();
  assert.ok(all.coins > 0); assert.equal(S.showClaimable(), 0); assert.equal(S.showClaimAll(), null);
  assert.deepEqual(sh.claimedPaid, [1, 2, 3, 4, 5]); assert.deepEqual(sh.claimedFree, [1, 2, 3, 4, 5]);
  // paid coins do not fill the Egg Jar, free ones do
  const jar0 = G.s.jar; G.s.show.claimedPaid = []; G.s.jar = 0;
  S.showClaim('paid', 1); assert.equal(G.s.jar, 0, 'the pass coins are a purchase: not into the Egg Jar');
  // items, boosts and pet XP
  G.s.show.points = 30 * D.SHOW.perTier; G.s.show.claimedFree = []; G.s.show.claimedPaid = [];
  const b0 = G.s.boostInv.rush + G.s.boostInv.warp;
  const done = S.showClaimAll();
  assert.equal(done.items.length, 6, 'three free and three pass looks');
  for (const [slot, id] of done.items) assert.ok(G.s.owned[`${slot}:${id}`] && S.owns(slot, id), 'looks are owned');
  assert.ok(G.s.boostInv.rush + G.s.boostInv.warp > b0);
  assert.ok(done.cash > 0);
  // a pass belongs to one season: the next season starts without it
  now = aest(2027, 2, 2, 10); S.showSync();
  assert.equal(G.s.show.season, 2); assert.equal(S.ownsPass(), false); assert.equal(G.s.purchases['show_pass_1'], 1, 'the record of the old pass stays');
  // a purchase restored later counts for the season it was bought in (by the order's date)
  G.s.credited = {}; assert.equal(S.creditShowPass('GPA.2', aest(2027, 1, 20)), 1); assert.equal(S.ownsPass(), false); assert.equal(S.creditShowPass('GPA.3', now), 2); assert.equal(S.ownsPass(), true);
  assert.equal(S.creditShowPass('', now), 0); assert.equal(S.creditShowPass(null, now), 0);
}
// pet XP goes to the worn pet, and becomes coins with no pet
{
  fresh(); G.s.show.points = 3 * D.SHOW.perTier;
  const c0 = G.s.coins; S.showClaimAll();
  G.s.owned['pet:kitten'] = 1; G.s.look.pet = 'kitten';
  G.s.show.claimedFree = []; S.showClaimAll();
  assert.ok(S.petRecord('kitten').xp > 0 || S.petRecord('kitten').lvl > 1, 'XP went to the worn pet');
}

// ---------- the end of a season ----------
{
  fresh(aest(2027, 1, 12, 9));
  G.s.show.points = 12 * D.SHOW.perTier + 5;
  S.showClaim('free', 1); S.showClaim('free', 2);
  S.creditShowPass('GPA.9', now);
  const c0 = G.s.coins;
  now = aest(2027, 2, 1, 0, 0, 1);   // the game opens after the season ended
  assert.equal(S.showSync(), true);
  assert.equal(G.s.show.season, 2); assert.equal(G.s.show.points, 0); assert.deepEqual(G.s.show.claimedFree, []);
  const sum = G.s.show.pending;
  assert.ok(sum && sum.season === 1 && sum.tier === 12 && sum.pass === true, 'one summary waits for the popup');
  // (with no pet, pet XP turns into coins: 1 per 50)
  const cv = (r) => (r.coins || 0) + Math.floor((r.xp || 0) / 50);
  let expect = 0;
  for (let t = 3; t <= 12; t++) expect += cv(D.showReward('free', t, 1));
  for (let t = 1; t <= 12; t++) expect += cv(D.showReward('paid', t, 1));
  assert.equal(sum.coins, expect, 'everything reached and not claimed was given (free 3..12, paid 1..12)');
  assert.equal(G.s.coins - c0, expect);
  assert.ok(sum.items.length >= 1 && sum.items.every(([sl, id]) => G.s.owned[`${sl}:${id}`]), 'the paid hat (tier 10) came with it');
  assert.equal(S.takeShowSummary(), sum); assert.equal(G.s.show.pending, null); assert.equal(S.takeShowSummary(), null);
  // without the pass only the free track is given
  fresh(aest(2027, 1, 12, 9)); G.s.show.points = 12 * D.SHOW.perTier; const c1 = G.s.coins;
  now = aest(2027, 2, 1, 1); S.showSync();
  let freeOnly = 0; for (let t = 1; t <= 12; t++) freeOnly += (D.showReward('free', t, 1).coins || 0) + Math.floor((D.showReward('free', t, 1).xp || 0) / 50);
  assert.equal(G.s.coins - c1, freeOnly); assert.equal(G.s.show.pending.pass, false);
  // a season with no Rosettes leaves no summary, and several seasons missed start the current one cleanly
  fresh(aest(2027, 1, 12, 9)); now = aest(2027, 5, 1, 1); S.showSync();
  assert.equal(G.s.show.pending, null); assert.equal(G.s.show.season, D.seasonOf(now)); assert.ok(G.s.show.season >= 5);
  // play is counted in the game's season, even at the edge
  fresh(aest(2027, 1, 31, 23, 59, 59)); assert.equal(G.s.show.season, 1); now += 1000; S.showSync(); assert.equal(G.s.show.season, 2);
  // nothing happens before season 1
  fresh(aest(2027, 1, 1, 12)); assert.equal(G.s.show.season, 0); S.showPoints(100); assert.equal(G.s.show.points, 0); assert.equal(S.showClaimable(), 0);
}

// ---------- the cloud merge ----------
{
  const mk = (over) => ({ season: 3, points: 500, claimedFree: [1, 2], claimedPaid: [], week: 100, tasks: [{ kind: 'taps', target: 10, prog: 3, pts: 100, done: false }], ...over });
  const m = Cl.mergeShow(mk(), mk({ points: 900, claimedFree: [2, 3], claimedPaid: [1], tasks: [{ kind: 'taps', target: 10, prog: 9, pts: 100, done: false }] }));
  assert.equal(m.points, 900); assert.deepEqual(m.claimedFree, [1, 2, 3]); assert.deepEqual(m.claimedPaid, [1]); assert.equal(m.tasks[0].prog, 9);
  assert.equal(Cl.mergeShow(mk({ season: 4, points: 5 }), mk()).season, 4, 'the newer season wins');
  assert.equal(Cl.mergeShow(mk(), mk({ season: 4, points: 5 })).season, 4);
  assert.equal(Cl.mergeShow(mk({ week: 101, tasks: [] }), mk()).week, 101);
  assert.equal(Cl.mergeShow(undefined, mk()).points, 500); assert.equal(Cl.mergeShow(mk(), undefined).points, 500);
  // mergePurchases: passes (by season) and their order ids from both saves, and season looks already earned
  const keep = { purchases: { show_pass_3: 1 }, credited: { 'GPA.1': 1 }, owned: {}, show: mk() };
  const other = { purchases: { show_pass_4: 1 }, credited: { 'GPA.2': 1 }, owned: { 'hat:sunny_hat': 1, 'hat:straw': 1 }, show: mk({ points: 800, claimedPaid: [7] }) };
  const out = Cl.mergePurchases(keep, other);
  assert.ok(out.purchases.show_pass_3 && out.purchases.show_pass_4); assert.ok(out.credited['GPA.1'] && out.credited['GPA.2']);
  assert.ok(out.owned['hat:sunny_hat'], 'a season look earned on the other save stays'); assert.ok(!out.owned['hat:straw']);
  assert.equal(out.show.points, 800); assert.deepEqual(out.show.claimedPaid, [7]);
}

// ---------- sanitizing on load ----------
{
  fresh();
  G.s.coops = G.s.coops; S.save();
  const raw = JSON.parse(store[S.SAVE_KEY]);
  const bad = [
    { season: 'x', points: -5, claimedFree: 'no', claimedPaid: [1, 1, 99, -1, 'a', 2.5, 3], week: NaN, tasks: [{ kind: 'nope' }, { kind: 'taps', target: -4, prog: 1e99, pts: 1e9, done: 1 }, null, 5, 6, 7], playDay: 5, playPts: 1e9, playAcc: -1, pending: { season: 2, tier: 99, coins: -3, items: [['hat', 'sunny_hat'], ['hat', 'evil'], 'x'] } },
    null, 'text', 5, [], { points: 1e300, season: 1e300 },
  ];
  for (const b of bad) {
    raw.show = b; raw.breeds = b === null ? 'x' : { silkie: 'a', polish: -2, sultan: 3.7, nonsense: 5, houdan: 1e99 }; raw.breedMeter = 'lots';
    store[S.SAVE_KEY] = JSON.stringify(raw);
    S.load();
    const sh = G.s.show;
    assert.ok(Number.isInteger(sh.season) && sh.season >= 0 && sh.points >= 0 && Number.isFinite(sh.points), 'season and points are sane');
    assert.ok(Array.isArray(sh.claimedFree) && Array.isArray(sh.claimedPaid) && sh.tasks.length <= 3);
    assert.ok(sh.claimedPaid.every((t) => Number.isInteger(t) && t >= 1 && t <= D.SHOW.tiers) && new Set(sh.claimedPaid).size === sh.claimedPaid.length);
    for (const t of sh.tasks) assert.ok(D.SHOW_TASKS[t.kind] && t.target >= 1 && t.prog >= 0 && t.prog <= t.target && t.pts <= 1000);
    assert.ok(sh.playPts <= D.SHOW.pts.playCap && sh.playAcc >= 0 && sh.playAcc < 60);
    if (sh.pending) assert.ok(sh.pending.items.every(([a, b2]) => D.isShowKey(`${a}:${b2}`)) && sh.pending.coins >= 0 && sh.pending.tier <= D.SHOW.tiers);
    assert.deepEqual(Object.keys(G.s.breeds).filter((k) => !D.BREED_IDS.includes(k)), []);
    assert.ok(Object.values(G.s.breeds).every((v) => Number.isInteger(v) && v >= 1));
    assert.ok(G.s.breedMeter >= 0 && G.s.breedMeter <= 3);
    assert.ok(Number.isFinite(G.st.valueMult));
  }
  // a good save comes back the same
  fresh(); G.s.show.points = 777; G.s.show.claimedFree = [1, 2]; G.s.breeds = { silkie: 2, polish: 1 }; S.save(); S.load();
  assert.equal(G.s.show.points, 777); assert.deepEqual(G.s.show.claimedFree, [1, 2]); assert.deepEqual(G.s.breeds, { silkie: 2, polish: 1 });
}

// ---------- Heritage Breeds ----------
{
  assert.equal(D.BREED_IDS.length, 24); assert.equal(D.BREEDS.sets.length, 6);
  for (let i = 0; i < 6; i++) assert.equal(D.breedsOfSet(i).length, 4, 'four breeds in each set');
  assert.equal(new Set(D.BREED_IDS).size, 24);
  // finds: none before farm 30, none on the Collective farm
  const hatchMany = (n) => { let found = 0; G.s.coops[0].own = true; for (let k = 0; k < n; k++) { G.hatchCd = 0; G.s.coops[0].chickens = 0; S.recalc(); S.tapHouse(); } };
  fresh(); Object.assign(G.s, { farms: D.BREEDS.starterFarms - 1 }); S.recalc();
  const realRandom = Math.random, chance0 = D.BREEDS.chance; Math.random = () => 0.0000001;   // the luckiest roll
  D.BREEDS.chance = 0;   // (only the hourly share brings a find in this check)
  let got = 0; const un = S.tick; const offHandlers = [];
  G.listeners.push((type) => { if (type === 'breed') got++; });
  G.s.breedMeter = 1; G.hatchCd = 0; S.tapHouse();
  assert.equal(got, 0, 'no breeds before farm 12 (10 farms bought)');
  G.s.farms = 28; G.s.breedMeter = 1; G.hatchCd = 0; G.s.coops[0].chickens = 0; S.recalc(); S.tapHouse();
  assert.equal(got, 1, 'the starter set can be found before farm 30'); assert.ok(D.breedsOfSet(D.BREEDS.starterSet).includes(S.breedsOwned()[0]), 'and only from the starter set (test/roadmap-test.mjs has the rest)');
  got = 0; G.s.breeds = {};
  G.s.farms = 29; G.hatchCd = 0; G.s.coops[0].chickens = 0; S.recalc();
  G.s.breedMeter = 1; const r = S.tapHouse();
  assert.equal(got, 1, 'from farm 30 a hatch can bring a rare hen'); assert.equal(S.breedsOwned().length, 1);
  const id = S.breedsOwned()[0];
  // found again: skill coins
  const c0 = G.s.coins; G.s.breedMeter = 1; G.hatchCd = 0; G.s.coops[0].chickens = 0;
  G.s.breeds = { [id]: 1 }; Math.random = () => 0.9999999; const fresh0 = S.breedsOwned().length;
  G.s.breedMeter = 1; G.hatchCd = 0; G.s.coops[0].chickens = 0;
  // force the pick to the same breed: the bias to new ones is switched off for this check
  const bias = D.BREEDS.newBias; D.BREEDS.newBias = 0; Math.random = () => 0.00001;   // first breed in the list wins
  G.s.breeds = { [D.BREED_IDS[0]]: 1 }; G.s.breedMeter = 1; G.hatchCd = 0; G.s.coops[0].chickens = 0; const c1 = G.s.coins;
  S.tapHouse();
  assert.equal(G.s.coins - c1, D.BREEDS.dupCoins, 'a breed found again gives skill coins'); assert.equal(G.s.breeds[D.BREED_IDS[0]], 2);
  D.BREEDS.newBias = bias; D.BREEDS.chance = chance0; Math.random = realRandom;
  // on the Collective farm: nothing
  fresh(); G.s.farms = 40; G.s.co = { active: true, other: { farms: 40, coops: G.s.coops, hu: {}, cash: 0, sel: 0 }, group: { members: [] }, week: 1 }; G.s.farms = 3; S.recalc();
  assert.equal(S.breedsOn(), false, 'no breeds on the Collective farm'); G.s.co = null;
}
{
  // bonuses: each breed gives its set's kind; a whole set gives the bigger one
  fresh(); S.recalc();
  const base = { ...G.st.breed }; assert.ok(Object.values(base).every((v) => v === 0));
  const v0 = G.st.valueMult, farm0 = G.st.farmDisc;
  for (const [i, set] of D.BREEDS.sets.entries()) {
    const ids = D.breedsOfSet(i);
    G.s.breeds = {}; ids.slice(0, 2).forEach((id) => { G.s.breeds[id] = 1; });
    let fx = S.breedFx(G.s.breeds); assert.ok(Math.abs(fx[set.kind] - 2 * set.per) < 1e-9, `${set.id}: two breeds`);
    ids.forEach((id) => { G.s.breeds[id] = 1; });
    fx = S.breedFx(G.s.breeds); assert.ok(Math.abs(fx[set.kind] - (4 * set.per + set.bonus)) < 1e-9, `${set.id}: complete set`);
    assert.ok(set.bonus > 2 * set.per, 'a whole set gives more than two breeds');
  }
  G.s.breeds = { silkie: 1 }; S.recalc();
  assert.ok(G.st.valueMult > v0 && Math.abs(G.st.valueMult / v0 - (1 + D.BREEDS.sets[0].per)) < 1e-9, 'a Silkie raises egg value');
  G.s.breeds = { silkie: 1, polish: 1, sultan: 1, houdan: 1 }; S.recalc(); assert.ok(Math.abs(G.st.valueMult / v0 - (1 + 4 * D.BREEDS.sets[0].per + D.BREEDS.sets[0].bonus)) < 1e-9);
  G.s.breeds = Object.fromEntries(D.breedsOfSet(5).map((id) => [id, 1])); S.recalc(); assert.ok(G.st.farmDisc > farm0, 'the Big and Bold set makes new farms cheaper');
  G.s.breeds = Object.fromEntries(D.BREED_IDS.map((id) => [id, 1])); S.recalc();
  assert.ok(Number.isFinite(G.st.cashRate) && G.st.hatchTime > 0 && G.st.coop.every((q) => q.cap >= 0 && q.interval > 0));
}
{
  // kept through new farms; cleared by Reset (the Show and its looks are kept)
  fresh(); G.s.farms = 29; G.s.cash = 1e30; G.s.breeds = { silkie: 1 }; S.recalc();
  assert.ok(S.buyFarm()); assert.deepEqual(G.s.breeds, { silkie: 1 }, 'breeds stay through a new farm');
  G.s.show.points = 1234; G.s.owned['hat:sunny_hat'] = 1; G.s.owned['hat:straw'] = 1; S.creditShowPass('GPA.R', now);
  const season = G.s.show.season;
  S.resetSave();
  assert.deepEqual(G.s.breeds, {}, 'Reset clears the breeds'); assert.equal(G.s.breedMeter, 0);
  assert.equal(G.s.show.points, 1234); assert.equal(G.s.show.season, season); assert.equal(S.ownsPass(), true, 'the pass is a purchase and stays');
  assert.ok(G.s.owned['hat:sunny_hat'], 'season looks stay'); assert.ok(!G.s.owned['hat:straw']);
}
{
  // the season looks can be worn and drawn
  fresh(); G.s.owned['feather:sunny_feathers'] = 1; G.s.owned['theme:sunny_farm'] = 1;
  assert.ok(S.equip('feather', 'sunny_feathers')); assert.ok(S.equip('theme', 'sunny_farm'));
  assert.equal(D.themeDef('sunny_farm').id, 'sunny_farm');
  assert.equal(S.equip('hat', 'frost_hat'), false, 'a look that is not owned cannot be worn');
}

console.log('show OK');
