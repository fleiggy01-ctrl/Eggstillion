// Tests for the retention roadmap (P1 and P2, Jan 2027): the Welcome-back result, automation and coops through new farms, the Heirloom
// Hatchery and Farmhands, the kitten as a goal, the farming story, the tier 5 season look and the starter breeds. Run: node test/roadmap-test.mjs
import assert from 'node:assert/strict';
const RealDate = Date;
let now = new RealDate(2027, 0, 12, 9, 0, 0).getTime();
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
globalThis.sessionStorage = globalThis.localStorage;
globalThis.document = { getElementById: () => ({ classList: { contains: () => false }, hidden: true }), querySelector: () => null };

const D = await import('../js/data.js');
const S = await import('../js/state.js');
const { G } = S;
const fresh = () => { G.s = S.newState(); G.s.tut = 99; G.hatchCd = 0; G.collectT = 0; G.alerted = -1; S.recalc(); };
const H = 3600e3, T0 = now;

// ---------- P1-1: the Welcome-back result ----------
{
  const back = (mut, minutes, since = null) => { fresh(); mut(G.s); S.recalc(); G.s.lastSeen = T0; return since === null ? S.applyOffline(T0 + minutes * 60e3) : S.applyOffline(T0 + minutes * 60e3, since); };
  // full nests and no Egg Collector: nothing earned, and it says why
  let off = back((s) => { s.coops[0].chickens = 4; s.coops[0].eggs = 1e9; }, 120);
  assert.ok(off, 'the popup data exists after 2 h away even though nothing was earned');
  assert.equal(off.eggs, 0); assert.equal(off.reason, 'full'); assert.equal(off.collected, false); assert.equal(off.away, 7200);
  // no hens at all
  off = back(() => {}, 30); assert.ok(off && off.reason === 'empty' && off.eggs === 0, 'empty coops: the reason says so');
  // a short absence with nothing earned shows nothing
  assert.equal(back((s) => { s.coops[0].chickens = 4; s.coops[0].eggs = 1e9; }, 4), null, 'under 5 minutes away: no popup for nothing');
  assert.equal(back(() => {}, D.AWAY.popupMin / 60), null, 'exactly 5 minutes is not over 5 minutes');
  assert.ok(back(() => {}, D.AWAY.popupMin / 60 + 0.1), 'just over 5 minutes shows it');
  // earned: no reason, and the numbers are as before
  off = back((s) => { s.coops[0].chickens = 4; }, 120); assert.ok(off.eggs >= 1 && off.reason === null && G.s.coops[0].eggs > 0);
  off = back((s) => { s.coops[0].chickens = 4; s.hu.autocollect = 1; }, 120); assert.ok(off.cash > 0 && off.collected && off.reason === null);
  // the Auto Hatchery fills an empty farm while away: that is something earned
  off = back((s) => { s.hu.autohatch = 1; }, 120); assert.ok(off.eggs >= 1 && off.reason === null);
  // a Collective swap passes its own start time: it is not a return (no popup data when nothing was earned, nothing counted)
  fresh(); G.s.lastSeen = T0; const r0 = G.s.journey.returns;
  assert.equal(S.applyOffline(T0 + 60 * 60e3, T0), null); assert.equal(G.s.journey.returns, r0);
  // the counters of the farming story: every real return, and the ones with something waiting
  fresh(); G.s.coops[0].chickens = 4; S.recalc();
  G.s.lastSeen = T0; S.applyOffline(T0 + 2 * H);                       // earned
  G.s.coops[0].eggs = 1e9; G.s.lastSeen = T0; S.applyOffline(T0 + 1 * H);   // nests full: nothing earned, still a return
  G.s.lastSeen = T0; S.applyOffline(T0 + 2 * 60e3);                     // 2 minutes, nests full: not a return
  assert.equal(G.s.journey.returns, 2); assert.equal(G.s.journey.offline, 1);
}

// ---------- P1-1: a cold start pays the time away (load() moved the clock record to now first, so it paid nothing) ----------
{
  fresh(); G.s.hu.autocollect = 1; G.s.coops[0].chickens = 6; S.recalc(); now = T0; S.save();
  now = T0 + 3 * H; S.load();
  const off = S.applyOffline(); assert.ok(off && off.collected && off.cash > 0 && Math.abs(off.elapsed - 3 * 3600) < 2, 'opening the game pays the 3 hours away');
  assert.equal(S.applyOffline(), null, 'paid once');
  // the clock set back after playing in the future still pays nothing extra
  fresh(); G.s.hu.autocollect = 1; G.s.coops[0].chickens = 6; S.recalc(); now = T0 + 10 * H; S.save(); now = T0 + 2 * H; S.load();
  assert.equal(S.applyOffline(), null, 'time the save has already seen is not paid again');
  // the Welcome-back data after a cold start with full nests
  fresh(); G.s.coops[0].chickens = 6; G.s.coops[0].eggs = 1e9; S.recalc(); now = T0; S.save(); now = T0 + H; S.load();
  const o2 = S.applyOffline(); assert.ok(o2 && o2.reason === 'full' && o2.eggs === 0);
  now = T0;
}

// ---------- P1-3: the automation stays through new farms ----------
{
  fresh(); Object.assign(G.s, { cash: 1e15, farms: 2 });
  Object.assign(G.s.hu, { autohatch: 1, autocollect: 1, collector: 4, market: 3, batch: 5, hatch: 2 }); S.recalc();
  assert.ok(G.st.autoHatch && G.st.autoCollect);
  assert.ok(S.buyFarm());
  assert.deepEqual(G.s.hu, { autohatch: 1, autocollect: 1 }, 'the Auto Hatchery and Egg Collector come along; everything else starts over');
  assert.ok(G.st.autoHatch && G.st.autoCollect, 'and they work at once');
  assert.equal(S.ownedCount(), 1, 'before farm 15 a new farm starts with one coop');
  // only what was bought comes along
  fresh(); Object.assign(G.s, { cash: 1e15, farms: 2 }); G.s.hu.autocollect = 1; S.recalc(); S.buyFarm();
  assert.deepEqual(G.s.hu, { autocollect: 1 });
  fresh(); Object.assign(G.s, { cash: 1e15, farms: 2 }); S.recalc(); S.buyFarm(); assert.deepEqual(G.s.hu, {}, 'nothing to carry');
  // they are part of the farm run: a New Generation clears them
  fresh(); Object.assign(G.s, { farms: D.BUYABLE_FARMS, cash: 0 }); G.s.hu.autohatch = 1; G.s.hu.autocollect = 1; S.recalc();
  assert.ok(S.startGeneration()); assert.deepEqual(G.s.hu, {}); assert.ok(!G.st.autoHatch && !G.st.autoCollect);
  // and so does Reset all progress
  fresh(); G.s.hu.autohatch = 1; G.s.hu.autocollect = 1; S.recalc(); S.resetSave();
  assert.deepEqual(G.s.hu, {}); assert.ok(!G.st.autoHatch && !G.st.autoCollect);
  // the Collective farm is its own thing: its new levels start bare
  fresh(); G.s.co = { active: true, group: { members: [] }, other: { cash: 0, coops: G.s.coops, hu: { autohatch: 1 }, farms: 3, sel: 0 }, settled: false, result: null, petBonus: 0, week: 1 };
  G.s.hu = { autohatch: 1, autocollect: 1 }; G.s.cash = 1e15; G.s.farms = 1; S.recalc();
  assert.ok(S.onCoFarm()); assert.ok(S.buyFarm()); assert.deepEqual(G.s.hu, {}, 'a Collective level starts over'); G.s.co = null;
  // a farm with no offline gap after buying: the return right after a new farm is not empty
  fresh(); Object.assign(G.s, { cash: 1e15, farms: 1 }); G.s.hu.autocollect = 1; G.s.hu.autohatch = 1; G.s.coops[0].chickens = 3; S.recalc(); S.buyFarm();
  G.s.lastSeen = T0; const off = S.applyOffline(T0 + 3 * H); assert.ok(off.collected && off.cash > 0 && off.eggs > 0, 'the next return pays (it paid 0 before)');
}

// ---------- P2-3: coops already built from farm 15 ----------
{
  const buy = (farms, coops, extra = {}) => {
    fresh(); Object.assign(G.s, { cash: 1e30, farms }); for (let i = 1; i < coops; i++) G.s.coops[i].own = true; Object.assign(G.s, extra); S.recalc();
    assert.ok(S.buyFarm()); return S.ownedCount();
  };
  assert.equal(D.REBUILD.fromFarm, 15);
  assert.equal(buy(13, 6), 6, 'farm 15 (14 farms bought): all six coops are there');
  assert.equal(buy(12, 6), 1, 'farm 14: still one coop');
  assert.equal(buy(30, 6), 6); assert.equal(buy(30, 4), 4, 'the last farm had 4 coops: the new one starts with 4');
  assert.equal(buy(30, 1), 1); assert.equal(buy(30, 2), 2);
  assert.equal(S.farmStart({ coops: 6, hu: {} }, 13).coops, 1 + 0, 'farmStart takes the farm count before the new farm: 13 farms bought means farm 14 is the new farm');
  assert.equal(S.farmStart({ coops: 6, hu: { autohatch: 1 } }, 14).coops, 6); assert.deepEqual(S.farmStart({ coops: 6, hu: { autohatch: 1 } }, 14).auto, ['autohatch']);
  assert.equal(S.farmStart(null, 50).coops, 1, 'a New Generation starts with one coop'); assert.deepEqual(S.farmStart(null, 50).auto, []);
  // the coops come at base levels and are paid for by nobody
  fresh(); Object.assign(G.s, { cash: 1e30, farms: 40 }); for (let i = 0; i < 6; i++) { G.s.coops[i].own = true; G.s.coops[i].cap = 9; G.s.coops[i].speed = 7; } S.recalc(); S.buyFarm();
  assert.equal(S.ownedCount(), 6); G.s.coops.forEach((c) => assert.ok(c.own && c.chickens === 0 && c.eggs === 0));
  G.s.coops.forEach((c, i) => assert.equal(c.cap, G.st.tech ? Math.min(30, D.techFx(G.s.ach).cap) : 0, `coop ${i + 1} starts at base Coop Space`));
  assert.equal(G.s.cash, Math.round(D.farmStartCash(41) * (1 + (G.st.fx.add.start || 0))), 'the starting cash is the same as before: the coops are a gift');
  assert.ok(G.s.maxCoops >= 6); assert.equal(G.s.sel, 0);
  // the achievements that count coops see them
  assert.equal(S.statValue('maxCoops') >= 6, true);
  // Farmhands: extra levels on every starting coop (not more coops)
  G.s.genTree = { coops: 3 }; G.s.gen = 2; S.recalc();
  G.s.cash = 1e40; S.buyFarm();
  G.s.coops.forEach((c) => assert.equal(c.cap, 3 * D.GEN_FARMHANDS.perLevel + 0 * c.speed, 'Farmhands level 3'));
  assert.equal(G.s.coops[5].speed, 3 * D.GEN_FARMHANDS.perLevel); assert.ok(G.st.coop[0].cap > 0);
  // Heirloom Hatchery: farmhouse levels
  G.s.genTree = { hatchery: 1 }; S.recalc(); G.s.cash = 1e45; S.buyFarm();
  assert.equal(G.s.hu.hatch, D.GEN_HEIRLOOM.perLevel); assert.equal(G.s.hu.collector, D.GEN_HEIRLOOM.perLevel); assert.ok(!G.s.hu.batch); assert.equal(G.s.upgrades, 0, 'free levels are not purchases');
  const ht0 = G.st.hatchTime; G.s.genTree = { hatchery: 2 }; S.recalc(); G.s.cash = 1e50; S.buyFarm(); assert.equal(G.s.hu.hatch, 2 * D.GEN_HEIRLOOM.perLevel);
  assert.ok(G.st.hatchTime < ht0, 'Warm Incubator works at once');
  for (const id of D.GEN_HEIRLOOM.ids) assert.ok(D.GEN_HEIRLOOM.perLevel * 2 <= D.HOUSE_UPG.find((u) => u.id === id).max, 'within the level cap');
}

// ---------- P1-4: the kitten is the reward of a goal ----------
{
  const kit = D.PETS.find((p) => p.id === 'kitten'); assert.ok(kit && kit.src === 'ach' && kit.ach === 'eggs_500', 'the kitten comes from the Kitten Pal goal');
  const a = D.ACHIEVEMENTS.find((x) => x.id === 'eggs_500');
  assert.deepEqual(a.reward, { slot: 'pet', id: 'kitten' }); assert.equal(a.stat, 'total'); assert.equal(a.name, 'Kitten Pal'); assert.equal(a.goal, 500);
  assert.deepEqual(D.FIRST_GOALS, ['eggs_100', 'eggs_500'], 'the first two goals: 100 eggs, then the first pet');
  for (const id of D.FIRST_GOALS) assert.ok(D.ACHIEVEMENTS.some((x) => x.id === id));
  fresh(); S.keepPets(); G.s.total = 499; S.checkAchievements(); assert.equal(S.owns('pet', 'kitten'), false);
  const ev = []; S.on((t, d) => ev.push([t, d])); G.s.total = 500; S.checkAchievements();
  assert.ok(S.owns('pet', 'kitten'), 'the kitten arrives with the 500th egg'); assert.ok(ev.some(([t, d]) => t === 'achievement' && d.a.id === 'eggs_500'));
  assert.ok(S.keepPets().includes('kitten'), 'and is kept like any pet');
  // farm 2 no longer gives it
  fresh(); Object.assign(G.s, { cash: 1e15, farms: 0, total: 10 }); S.recalc(); S.buyFarm(); assert.equal(S.owns('pet', 'kitten'), false);
  S.grantFarmRewards(); assert.equal(S.owns('pet', 'kitten'), false, 'not even on a reload');
  // a player who has it keeps it (the save the old build wrote: the kitten owned and kept, farm 2 reached)
  fresh(); Object.assign(G.s, { farms: 1, total: 2e9 }); G.s.owned['pet:kitten'] = 1; G.s.petsKept = ['kitten']; G.s.pets = { kitten: { xp: 40, lvl: 4, sk: {}, name: 'Tiddles', renames: 0 } }; G.s.look.pet = 'kitten'; S.save();
  S.load(); assert.ok(S.owns('pet', 'kitten')); assert.equal(G.s.pets.kitten.lvl, 4); assert.equal(G.s.look.pet, 'kitten');
  // the mini games need a pet: the kitten opens them like before
  G.s.petGames = { day: '', n: 0 }; assert.ok(S.petGamesLeft() > 0);
  // Reset all progress keeps a pet already unlocked
  S.resetSave(); assert.ok(S.owns('pet', 'kitten'));
}

// ---------- P1-5: the farming story ----------
{
  fresh(); G.s.playTime = 95;
  S.journeyNote(); assert.deepEqual(G.s.journey.at, { tut: 95 }, 'the guided start is done in fresh()');
  G.s.upgrades = 1; G.s.playTime = 200; S.journeyNote(); assert.equal(G.s.journey.at.upgrade, 200);
  G.s.playTime = 999; S.journeyNote(); assert.equal(G.s.journey.at.upgrade, 200, 'each step is recorded once');
  G.s.hu.autohatch = 1; G.s.playTime = 1000; S.journeyNote(); assert.equal(G.s.journey.at.auto, 1000);
  G.s.owned['pet:kitten'] = 1; G.s.playTime = 1100; S.journeyNote(); assert.equal(G.s.journey.at.pet, 1100);
  G.s.farms = 1; G.s.playTime = 1500; S.journeyNote(); assert.equal(G.s.journey.at.farm2, 1500); assert.ok(!('farm5' in G.s.journey.at));
  G.s.farms = 4; G.s.playTime = 2000; S.journeyNote(); assert.equal(G.s.journey.at.farm5, 2000);
  G.s.petBest = { fox: 120 }; G.s.playTime = 2100; S.journeyNote(); assert.equal(G.s.journey.at.mini, 2100);
  G.s.show.claimedFree = [1]; G.s.playTime = 2200; S.journeyNote(); assert.equal(G.s.journey.at.season, 2200);
  G.s.gen = 2; G.s.playTime = 2300; S.journeyNote(); assert.equal(G.s.journey.at.gen, 2300);
  assert.equal(Object.keys(G.s.journey.at).length, D.JOURNEY_STEPS.length, 'all nine steps');
  // on the Collective farm the own farm counts (hu and farms are swapped out)
  fresh(); G.s.co = { active: true, group: { members: [] }, other: { cash: 0, coops: G.s.coops, hu: { autocollect: 1 }, farms: 6, sel: 0 }, settled: false, result: null, petBonus: 0 };
  G.s.farms = 0; G.s.hu = {}; G.s.playTime = 50; S.recalc(); S.journeyNote(); assert.equal(G.s.journey.at.auto, 50); assert.equal(G.s.journey.at.farm5, 50); G.s.co = null;
  // Reset all progress keeps the story; the line for the feedback email
  fresh(); G.s.playTime = 600; G.s.upgrades = 1; G.s.journey.returns = 3; G.s.journey.offline = 2; S.journeyNote(); S.resetSave();
  assert.equal(G.s.journey.at.upgrade, 600, 'the story is the player\'s: Reset keeps it'); assert.equal(G.s.journey.returns, 3);
  assert.equal(S.journeyLine(), 'Farming story (minutes played): tut 10, upgrade 10, auto -, pet -, farm2 -, farm5 -, gen -, mini -, season -; returns 3, offline claims 2');
  // a save from before the story: what it has done has no time ("?"), the rest is recorded from now on
  fresh(); Object.assign(G.s, { farms: 2, upgrades: 40, hatched: 900, playTime: 7200 }); G.s.hu.autohatch = 1; S.save();
  const raw = JSON.parse(store[S.SAVE_KEY]); delete raw.journey; store[S.SAVE_KEY] = JSON.stringify(raw);
  S.load();
  assert.equal(G.s.journey.at.upgrade, -1); assert.equal(G.s.journey.at.auto, -1); assert.equal(G.s.journey.at.farm2, -1); assert.equal(G.s.journey.at.tut, -1); assert.ok(!('farm5' in G.s.journey.at));
  G.s.farms = 4; G.s.playTime = 7300; S.journeyNote(); assert.equal(G.s.journey.at.farm5, 7300);
  assert.ok(S.journeyLine().includes('upgrade ?') && S.journeyLine().includes('farm5 122'));
  // a new save is not "legacy"; a damaged journey is repaired
  fresh(); S.save(); S.load(); assert.deepEqual(G.s.journey.at, {});
  for (const bad of [null, 5, 'x', { at: 7, returns: -3, offline: 'a' }, { at: { tut: 'no', upgrade: -99, auto: 1e99, pet: NaN, junk: 1 }, returns: 1e99, offline: 2.7 }]) {
    fresh(); S.save(); const r2 = JSON.parse(store[S.SAVE_KEY]); r2.journey = bad; store[S.SAVE_KEY] = JSON.stringify(r2); S.load();
    const j = G.s.journey; assert.ok(j && typeof j.at === 'object' && Number.isInteger(j.returns) && Number.isInteger(j.offline) && j.returns >= 0 && j.offline >= 0);
    for (const [k, v] of Object.entries(j.at)) assert.ok(D.JOURNEY_STEPS.some((st) => st.id === k) && Number.isFinite(v));
  }
}

// ---------- P2-1: a free season look at tier 5 ----------
{
  assert.equal(D.SHOW_LOOKS.length, 13); assert.equal(D.SHOW_ITEMS.comb.length, 13, 'a comb for each season set');
  D.SHOW_LOOKS.forEach((l, i) => {
    assert.deepEqual(l.free.map((x) => x[0]), [5, 15, 30], `set ${i + 1}: free looks at tiers 5, 15, 30`); assert.equal(l.free[0][1], 'comb');
    const it = D.itemOf('comb', l.free[0][2]); assert.ok(it && it.src === 'show' && it.showSet === i && it.tint.a && ['single', 'rose', 'spiky'].includes(it.kind), `set ${i + 1} comb`);
    assert.ok(D.isShowKey(`comb:${it.id}`) && !D.isGenKey(`comb:${it.id}`), 'kept by Reset like the other season looks');
    assert.equal(D.showReward('free', 5, i + 1).item[1], it.id); assert.equal(D.showReward('paid', 5, i + 1).item, undefined);
    assert.ok(D.showReward('free', 5, i + 1).rush === 1, 'the tier 5 boost is still there');
  });
  assert.equal(new Set(D.SHOW_ITEMS.comb.map((c) => c.id)).size, 13);
  assert.equal(D.SHOW_LOOKS[0].free[1][2], 'sunny_feathers', 'the older looks keep their ids');
  assert.equal(D.SHOW_LOOKS[0].paid.length, 3);
  // claiming it
  now = new RealDate(2027, 0, 5, 9, 0, 0).getTime(); fresh(); S.showSync(); G.s.show.points = 5 * D.SHOW.perTier;
  const got = S.showClaim('free', 5); assert.ok(got && got.items.length === 1 && got.items[0][0] === 'comb'); assert.ok(S.owns('comb', got.items[0][1]));
}

// ---------- P2-2: the starter breeds ----------
{
  const B = D.BREEDS, starter = D.breedsOfSet(B.starterSet);
  assert.equal(B.starterFarms, 11); assert.equal(starter.length, 4);
  assert.ok(B.starterFarms < B.startFarms);
  const rr = Math.random;
  const grow = (farms, secs) => { fresh(); Object.assign(G.s, { farms }); S.recalc(); const m0 = G.s.breedMeter; for (let t = 0; t < secs; t++) S.tick(1); return G.s.breedMeter - m0; };
  assert.equal(grow(B.starterFarms - 1, 600), 0, 'no hourly share before farm 12');
  const a = grow(B.starterFarms, 3600); assert.ok(Math.abs(a - B.starterPerHour) < 0.01, `farm 12 to 29: ${B.starterPerHour} finds an hour (got ${a})`);
  const b = grow(B.startFarms, 3600); assert.ok(Math.abs(b - B.perHour) < 0.01, 'from farm 30: the normal rate');
  // the day cap applies to both
  const c = grow(B.starterFarms, 3 * 3600); assert.ok(Math.abs(c - B.starterPerHour * B.dayCapHours) < 0.01, 'at most dayCapHours of play a day count');
  // reaching farm 12 brings the first one with the next hatch
  fresh(); Object.assign(G.s, { farms: B.starterFarms - 1, cash: 1e15 }); S.recalc(); S.buyFarm();
  assert.ok(G.s.breedMeter >= 1, 'the first starter breed is ready at farm 12');
  const seen = []; S.on((t, d) => { if (t === 'breed') seen.push(d.id); });
  G.hatchCd = 0; S.tapHouse(); assert.equal(seen.length, 1); assert.ok(starter.includes(seen[0]), 'a starter breed'); assert.equal(S.breedsOwned().length, 1);
  // before farm 30 only the starter set, each once, never a duplicate; then nothing more to find
  for (let k = 0; k < 200; k++) { G.s.breedMeter = 1; G.hatchCd = 0; G.s.coops[0].chickens = 0; S.recalc(); S.tapHouse(); }
  assert.deepEqual([...S.breedsOwned()].sort(), [...starter].sort(), 'all four starter breeds found, and only those');
  assert.ok(Object.values(G.s.breeds).every((n) => n === 1), 'no duplicates before farm 30'); assert.equal(S.starterOn(), false);
  const meter = G.s.breedMeter; for (let t = 0; t < 3600; t++) S.tick(1); assert.equal(G.s.breedMeter, meter, 'once the set is complete the meter stops until farm 30');
  // from farm 30 the other 20 can come, 24 in all
  Math.random = () => 0.0000001; G.s.farms = B.startFarms;
  let k = 0; while (S.breedsOwned().length < 24 && k++ < 2000) { G.s.breedMeter = 1; G.hatchCd = 0; G.s.coops[0].chickens = 0; G.s.coops[0].own = true; S.recalc(); S.tapHouse(); Math.random = rr; Math.random = () => (k % 97) / 97 + 1e-9; }
  Math.random = rr; assert.equal(S.breedsOwned().length, 24, 'all 24 are findable'); assert.ok(S.breedFx(G.s.breeds).value > 0);
  // never on the Collective farm
  fresh(); G.s.co = { active: true, group: { members: [] }, other: { cash: 0, coops: G.s.coops, hu: {}, farms: 20, sel: 0 }, settled: false, result: null, petBonus: 0 }; G.s.farms = 20; S.recalc();
  assert.equal(S.starterOn(), false); assert.equal(S.breedsOn(), false); G.s.breedMeter = 1; G.hatchCd = 0; S.tapHouse(); assert.equal(S.breedsOwned().length, 0); G.s.co = null;
  // old saves: a farm-20 player with nothing found simply starts finding (no meter is invented)
  fresh(); Object.assign(G.s, { farms: 20 }); S.recalc(); assert.equal(G.s.breedMeter, 0); assert.ok(S.starterOn());
}

console.log('roadmap OK');
