// New Generation (prestige at farm 100): when it is available, what resets and what stays, the multiplier and the
// Generation tree, farm rewards on later runs, looks and achievements, save sanitizing, the cloud merge and Reset all progress.
// Usage: node test/generation-test.mjs   (prints "generation OK")
import assert from 'node:assert/strict';
const RealDate = Date;
let now = new RealDate(2027, 0, 12, 9, 0, 0).getTime();
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
globalThis.sessionStorage = globalThis.localStorage;

const D = await import('../js/data.js');
const S = await import('../js/state.js');
const Cl = await import('../js/cloud.js');
const { G } = S;
const fresh = () => { G.s = S.newState(); G.hatchCd = 0; G.collectT = 0; G.alerted = -1; S.recalc(); };
const events = [];
S.on((type, d) => events.push([type, d]));
const lastEvent = (t) => [...events].reverse().find((e) => e[0] === t);

// ---------- the data ----------
assert.equal(D.genMult(1), 1, 'the first run has no multiplier');
assert.ok(D.genMult(3) > D.genMult(2) && D.genMult(2) > 1, 'each generation pays more');
assert.ok(D.genFeathers(5) > D.genFeathers(1));
for (const p of D.GEN_PERKS) {
  assert.ok(p.max >= 1 && D.genPerkCost(p, 0) >= 1, p.id);
  for (let l = 1; l < p.max; l++) assert.ok(D.genPerkCost(p, l) >= D.genPerkCost(p, l - 1), `${p.id} costs never fall`);
}
assert.equal(D.GEN_LOOKS.length, D.GEN.lookMax - 1);
for (const l of D.GEN_LOOKS) for (const [slot, id] of [['feather', l.feather], ['comb', l.comb]]) { const it = D.itemOf(slot, id); assert.ok(it && it.src === 'gen', `${slot}:${id}`); assert.ok(D.isGenKey(`${slot}:${id}`) && !D.isShowKey(`${slot}:${id}`)); }
assert.ok(D.itemOf('theme', D.GEN_THEME.id) && D.themeDef(D.GEN_THEME.id).id === D.GEN_THEME.id, 'the Golden Meadow theme resolves');
assert.ok(D.ACHIEVEMENTS.some((a) => a.id === 'gen_2') && D.ACHIEVEMENTS.some((a) => a.id === 'gen_5'));

// ---------- the button: not before farm 100, not on the Collective farm ----------
fresh();
assert.equal(S.genReady(), false);
G.s.farms = D.BUYABLE_FARMS - 1; S.recalc();
assert.equal(S.genReady(), false, 'farm 99 is not enough');
assert.equal(S.startGeneration(), false);
assert.equal(G.s.gen, 1); assert.equal(G.s.farms, D.BUYABLE_FARMS - 1, 'a refused start changes nothing');
G.s.farms = D.BUYABLE_FARMS; S.recalc();
assert.equal(S.genReady(), true);
{ // on the Collective farm the farm fields hold the Collective farm and the player's own farm waits in co.other
  const own = { cash: 5, coops: G.s.coops, hu: {}, farms: D.BUYABLE_FARMS, sel: 0 };
  G.s.co = { active: true, group: { members: [] }, other: own, settled: false, result: null, petBonus: 0 };
  G.s.farms = 3; S.recalc();
  assert.equal(S.onCoFarm(), true);
  assert.equal(S.genReady(), false, 'not on the Collective farm');
  assert.equal(S.startGeneration(), false);
  assert.equal(G.s.gen, 1);
  assert.equal(G.st.gen, 1, 'the Collective farm gets no generation multiplier');
  G.s.co = null; G.s.farms = D.BUYABLE_FARMS; S.recalc();
}

// ---------- what resets and what is kept ----------
fresh();
const s = G.s;
Object.assign(s, { cash: 1e30, coins: 77, total: 5e20, farms: D.BUYABLE_FARMS, bestFarms: D.BUYABLE_FARMS, hatched: 1234, taps: 99, goldens: 7, jar: 12, jarLevel: 2, coWins: 3, name: 'Clucky' });
s.skills = { h_cap1: 3, m_val1: 2 }; s.dna = { value: 2 }; s.pets = { kitten: { xp: 5, lvl: 3, sk: {}, name: '', renames: 0 } }; s.petsKept = ['kitten'];
s.purchases = { pro_farmer: 1 }; s.ach = { eggs_100: 1, farms_99: 1 }; s.breeds = { silkie: 2 }; s.settings.lang = 'de';
s.daily = { day: 'x', tasks: [], streak: 5, streakCounted: true }; s.show = { ...D.SHOW && S.newShow(), season: 3, points: 400 };
s.coops.forEach((c, i) => { c.own = i < 4; c.chickens = c.own ? 5 : 0; c.eggs = c.own ? 9 : 0; });
s.hu = { autohatch: 1, market: 3 };
S.grantFarmRewards();
const ownedBefore = Object.keys(s.owned).length;
assert.ok(ownedBefore > 50, 'farm looks are owned');
S.recalc();
events.length = 0;
assert.equal(S.startGeneration(), true);
assert.equal(G.s.gen, 2);
assert.equal(G.s.farms, 0, 'back to farm 1');
assert.equal(G.s.cash, 0);
assert.deepEqual(G.s.coops.map((c) => c.own), [true, false, false, false, false, false], 'one coop');
assert.ok(G.s.coops.every((c) => c.chickens === 0 || c === G.s.coops[0]) && G.s.coops[0].chickens === 0 && G.s.coops[0].eggs === 0);
assert.deepEqual(G.s.hu, {}, 'farmhouse upgrades reset');
assert.equal(G.s.feathers, D.genFeathers(1), 'Golden Feathers for generation 1');
const ev = lastEvent('newgen');
assert.ok(ev && ev[1].gen === 2 && ev[1].feathers === D.genFeathers(1) && Math.abs(ev[1].mult - D.genMult(2)) < 1e-9);
for (const k of ['coins', 'total', 'hatched', 'taps', 'goldens', 'jar', 'jarLevel', 'coWins']) assert.equal(G.s[k], s[k] ?? G.s[k]);
assert.equal(G.s.coins, 77, 'skill coins stay'); assert.deepEqual(G.s.skills, { h_cap1: 3, m_val1: 2 }); assert.equal(G.s.total, 5e20);
assert.equal(G.s.jar, 12); assert.equal(G.s.name, 'Clucky'); assert.equal(G.s.settings.lang, 'de');
assert.deepEqual(G.s.dna, { value: 2 }); assert.equal(G.s.coWins, 3); assert.equal(G.s.show.season, 3); assert.equal(G.s.breeds.silkie, 2);
assert.equal(G.s.daily.streak, 5); assert.ok(G.s.pets.kitten); assert.ok(G.s.purchases.pro_farmer); assert.ok(G.s.ach.eggs_100);
assert.equal(G.s.bestFarms, D.BUYABLE_FARMS, 'bestFarms stays at 99');
for (const k of Object.keys(s.owned)) assert.ok(G.s.owned[k], `${k} stays owned`);
assert.ok(Object.keys(G.s.owned).length > ownedBefore, 'new generation looks');
assert.ok(G.s.owned['feather:gen2_feathers'] && G.s.owned['comb:gen2_comb'], 'generation 2 looks');
assert.ok(G.s.ach.gen_2, 'the New Generation achievement');
assert.ok(G.s.owned['hat:heirloom_crown'], 'its look');
assert.ok(G.st.gen === D.genMult(2) && G.st.valueMult > 0);

// ---------- the multiplier ----------
fresh();
G.s.farms = 5; G.s.gen = 1; S.recalc();
const v1 = G.st.valueMult, pay1 = G.st.coop[0].value;
G.s.gen = 2; S.recalc();
assert.ok(Math.abs(G.st.valueMult / v1 - D.genMult(2)) < 1e-9, 'generation 2 pays the multiplier');
G.s.gen = 4; S.recalc();
assert.ok(Math.abs(G.st.valueMult / v1 - D.genMult(4)) < 1e-9, 'compounding');
assert.ok(Math.abs(G.st.coop[0].value / pay1 - D.genMult(4)) < 1e-9, 'eggs are worth more');

// ---------- the Generation tree ----------
fresh();
G.s.gen = 2; S.recalc();
assert.equal(S.buyGenPerk('land'), false, 'no feathers');
G.s.feathers = 1000; S.recalc();
const cost0 = S.farmCostAt(0);
assert.ok(S.buyGenPerk('land') && S.genPerk('land') === 1);
assert.equal(G.s.feathers, 1000 - D.genPerkCost(D.GEN_PERKS.find((p) => p.id === 'land'), 0));
assert.ok(S.farmCostAt(0) < cost0, 'Family Land makes farms cheaper');
for (let i = 0; i < 20; i++) S.buyGenPerk('land');
assert.equal(S.genPerk('land'), 10, 'perks stop at their top level');
assert.equal(S.farmCostAt(0), Math.ceil(cost0 * 0.8), 'Family Land: 10 levels of -2%');
const v2 = G.st.valueMult;
assert.ok(S.buyGenPerk('yolk')); assert.ok(G.st.valueMult > v2, 'Golden Yolks pay more egg cash');
assert.ok(S.buyGenPerk('fox')); assert.ok(S.xpForResult('done') > D.MINI.xp, 'Fox Friends gives more XP');
assert.ok(S.buyGenPerk('show')); assert.ok(G.st.rosette > 1);
assert.ok(S.buyGenPerk('gild')); assert.ok(G.s.owned[`theme:${D.GEN_THEME.id}`], 'the cosmetic perk gives the theme');
assert.equal(S.buyGenPerk('gild'), false, 'a one-level perk is bought once');
// starting a farm with the perks: Farmhands = extra levels on the starting coop, Heirloom Hatchery = Bigger Clutch and Warm Incubator
// levels (the Auto Hatchery and Egg Collector no longer need a perk: they stay through new farms; test/roadmap-test.mjs)
assert.ok(S.buyGenPerk('coops')); assert.ok(S.buyGenPerk('coops'));
assert.ok(S.buyGenPerk('hatchery')); assert.ok(S.buyGenPerk('hatchery'));
G.s.farms = D.BUYABLE_FARMS; G.s.cash = 0; G.s.hu = { autohatch: 1, autocollect: 1, market: 3 }; S.recalc();
assert.ok(S.startGeneration());
assert.equal(S.ownedCount(), 1, 'Farmhands no longer build coops');
assert.equal(G.s.coops[0].cap, 2 * D.GEN_FARMHANDS.perLevel, 'Farmhands: extra Coop Space levels'); assert.equal(G.s.coops[0].speed, 2 * D.GEN_FARMHANDS.perLevel, 'Farmhands: extra Laying Speed levels');
assert.equal(G.s.hu.hatch, 2 * D.GEN_HEIRLOOM.perLevel); assert.equal(G.s.hu.collector, 2 * D.GEN_HEIRLOOM.perLevel, 'Heirloom Hatchery: farmhouse levels'); assert.ok(!G.s.hu.batch);
assert.ok(!G.s.hu.autohatch && !G.s.hu.autocollect && !G.s.hu.market && !G.st.autoHatch && !G.st.autoCollect, 'a New Generation resets the automation and the farmhouse upgrades');
assert.equal(G.s.gen, 3);
G.s.cash = S.nextFarmCost(); assert.ok(S.buyFarm());
assert.equal(G.s.coops[0].cap, 2 * D.GEN_FARMHANDS.perLevel); assert.equal(G.s.hu.hatch, 2 * D.GEN_HEIRLOOM.perLevel, 'a normal new farm also starts with the perks');
// perks are for the player's own farm: no effect on the Collective farm
{ const own = { cash: 5, coops: G.s.coops, hu: {}, farms: 40, sel: 0 };
  const keep = { cash: G.s.cash, coops: G.s.coops, hu: G.s.hu, farms: G.s.farms, sel: G.s.sel };
  G.s.co = { active: true, group: { members: [] }, other: own, settled: false, result: null, petBonus: 0 };
  S.recalc();
  assert.equal(G.st.gen, 1); assert.equal(G.st.rosette, 1); assert.equal(G.st.petXp, 1);
  assert.equal(G.st.farmDisc, 0, 'no Family Land on the Collective farm');
  G.s.co = null; Object.assign(G.s, keep); S.recalc(); }

// ---------- farm rewards on later runs ----------
fresh();
G.s.farms = 0; G.s.gen = 1; S.recalc();
S.grantFarmRewards();
G.s.cash = 1e40; const c1 = G.s.coins;
events.length = 0;
assert.ok(S.buyFarm());
assert.equal(G.s.coins - c1, S.farmCoinsAt(0) > 0 ? 5 : 0, 'the first run pays every coin');
assert.ok(lastEvent('newfarm')[1].reward, 'the first run unlocks a look');
fresh();
G.s.gen = 2; G.s.farms = 0; G.s.miles = D.MILESTONE_FARMS.slice(); S.recalc();   // (generation 2 has walked past every milestone farm: they pay once per save)
S.grantFarmRewards();
for (const r of D.FARM_REWARDS) G.s.owned[`${r.slot}:${r.id}`] = 1;   // the looks are owned from the first run
G.s.coins = 0; G.s.feathers = 0;
let feathers = 0;
for (let k = 1; k <= 10; k++) {
  G.s.cash = 1e60; events.length = 0;
  const before = G.s.coins;
  assert.ok(S.buyFarm());
  const d = lastEvent('newfarm')[1];
  assert.equal(d.reward, null, 'its look is already owned');
  assert.equal(d.coins, Math.round(D.farmCoins(k - 1) * D.GEN.coinShare));
  assert.equal(G.s.coins - before, d.coins, 'later runs pay part of the coins');
  feathers += k % D.GEN.repeatEvery === 0 ? D.GEN.repeatFeathers : 0;
  assert.equal(d.feathers, k % D.GEN.repeatEvery === 0 ? D.GEN.repeatFeathers : 0);
}
assert.equal(G.s.feathers, feathers); assert.equal(feathers, 2);

// ---------- achievements ----------
fresh();
G.s.gen = 5; G.s.coins = 0; S.checkAchievements();
assert.ok(G.s.ach.gen_2 && G.s.ach.gen_5, 'Dynasty');
assert.equal(G.s.coins, D.ACHIEVEMENTS.find((a) => a.id === 'gen_5').reward.coins, 'Dynasty pays coins');
assert.ok(G.s.owned['hat:heirloom_crown']);

// ---------- saves ----------
fresh();
G.s.gen = 4; G.s.feathers = 33; G.s.genTree = { land: 3, hatchery: 2 }; G.s.farms = 12; S.recalc(); S.save();
S.load();
assert.equal(G.s.gen, 4); assert.equal(G.s.feathers, 33); assert.deepEqual(G.s.genTree, { land: 3, hatchery: 2 }); assert.equal(G.s.farms, 12);
assert.ok(G.s.owned['feather:gen4_feathers'] && G.s.owned['comb:gen3_comb'] && G.s.owned['feather:gen2_feathers'], 'load grants every generation look');
assert.ok(!G.s.owned['feather:gen5_feathers'], 'but not the next one');
const raw = JSON.parse(store[S.SAVE_KEY]);
for (const bad of [{ gen: 'x', feathers: 'y', genTree: 5 }, { gen: -3, feathers: -9, genTree: { land: -4, nope: 3 } }, { gen: 1e12, feathers: 1e30, genTree: { land: 99, gild: 1.7, coops: NaN } }, { gen: 2.9, feathers: 7.8, genTree: null }, {}]) {
  store[S.SAVE_KEY] = JSON.stringify({ ...raw, ...bad });
  S.load();
  assert.ok(Number.isInteger(G.s.gen) && G.s.gen >= 1 && G.s.gen <= D.GEN.maxGen, `gen ${bad.gen} -> ${G.s.gen}`);
  assert.ok(Number.isInteger(G.s.feathers) && G.s.feathers >= 0 && G.s.feathers <= 1e9, `feathers ${bad.feathers} -> ${G.s.feathers}`);
  assert.ok(G.s.genTree && typeof G.s.genTree === 'object');
  for (const [k, v] of Object.entries(G.s.genTree)) { const p = D.GEN_PERKS.find((x) => x.id === k); assert.ok(p, `no made-up perk ${k}`); assert.ok(Number.isInteger(v) && v >= 1 && v <= p.max, `${k} ${v}`); }
  assert.ok(Number.isFinite(G.st.valueMult) && G.st.valueMult > 0);
}
store[S.SAVE_KEY] = JSON.stringify({ ...raw, gen: 2.9, feathers: 7.8 }); S.load();
assert.equal(G.s.gen, 2); assert.equal(G.s.feathers, 7);
{ const old = { ...raw }; delete old.gen; delete old.feathers; delete old.genTree; store[S.SAVE_KEY] = JSON.stringify(old); S.load();   // a save from before generations
  assert.equal(G.s.gen, 1); assert.equal(G.s.feathers, 0); assert.deepEqual(G.s.genTree, {}); }

// ---------- the cloud merge picks the further-along save ----------
{
  const p = (o) => Cl.progressOf({ total: 10, ...o });
  assert.ok(p({ gen: 2, farms: 0 }) > p({ gen: 1, farms: 99, total: 1e300 }), 'a higher generation beats farm 100 and any eggs');
  assert.ok(p({ gen: 3, farms: 0, total: 1 }) > p({ gen: 2, farms: 99, total: 1e300 }));
  assert.ok(p({ gen: 2, farms: 7 }) > p({ gen: 2, farms: 6, total: 1e300 }), 'the same generation: farms next');
  assert.ok(p({ gen: 2, farms: 7, total: 1e40 }) > p({ gen: 2, farms: 7, total: 1e39 }), 'then eggs');
  assert.equal(p({ farms: 5 }), p({ gen: 1, farms: 5 }), 'a save from before generations counts as generation 1');
  assert.equal(p({ gen: 4, farms: 90, co: { active: true, other: { farms: 3 } } }), p({ gen: 4, farms: 3 }), 'the Collective farm does not count');
  assert.ok(Cl.progressOf({ gen: 1e9, farms: 1e9, total: 1e300 }) < 2 ** 53, 'still fits in Play Games progress');
  fresh();
  G.s.gen = 1; G.s.farms = 99; G.s.total = 1e20; G.s.hatched = 5;
  assert.equal(Cl.decide({ at: 1, save: { gen: 2, farms: 0, total: 1e10 }, total: 1e10 }, true), 'ask', 'the further generation is offered');
  assert.equal(Cl.decide({ at: 1, save: { gen: 1, farms: 99, total: 1e10 }, total: 1e10 }, true), 'keep');
  G.s.gen = 3; G.s.farms = 2;
  assert.equal(Cl.decide({ at: 1, save: { gen: 2, farms: 99, total: 1e30 }, total: 1e30 }, true), 'keep', 'this phone is further along');
  // the merged save keeps the further-along save's generation, feathers and tree, and this phone's purchases
  const merged = Cl.mergePurchases({ gen: 4, feathers: 9, genTree: { land: 2 }, owned: { 'feather:gen4_feathers': 1 }, purchases: {}, ads: { day: '', count: 0 } }, { gen: 2, purchases: { pro_farmer: 1 }, owned: { 'feather:gen2_feathers': 1 } });
  assert.equal(merged.gen, 4); assert.equal(merged.feathers, 9); assert.deepEqual(merged.genTree, { land: 2 }); assert.ok(merged.purchases.pro_farmer);
  assert.ok(!merged.owned['feather:gen2_feathers'], 'generation looks follow the generation of the save that is kept (load grants them)');
}

// ---------- Reset all progress clears generations ----------
fresh();
Object.assign(G.s, { gen: 6, feathers: 40, genTree: { land: 4, gild: 1 }, farms: 50, bestFarms: 99, coins: 20, name: 'Keeper' });
G.s.ach = { gen_2: 1, gen_5: 1, farms_99: 1 }; G.s.owned = { 'hat:heirloom_crown': 1 };
S.grantGenRewards(); S.grantFarmRewards();
assert.ok(G.s.owned['feather:gen6_feathers'] && G.s.owned[`theme:${D.GEN_THEME.id}`]);
S.resetSave();
assert.equal(G.s.gen, 1, 'Reset clears the generation'); assert.equal(G.s.feathers, 0); assert.deepEqual(G.s.genTree, {});
assert.equal(G.s.farms, 0); assert.equal(G.s.coins, 0);
assert.ok(!G.s.owned['feather:gen2_feathers'] && !G.s.owned['feather:gen6_feathers'] && !G.s.owned['comb:gen3_comb'] && !G.s.owned[`theme:${D.GEN_THEME.id}`], 'generation looks are gone');
assert.ok(G.s.owned['hat:heirloom_crown'], 'the achievement reward stays, like every achievement');
assert.ok(G.s.ach.gen_5); assert.equal(G.s.bestFarms, 99); assert.equal(G.s.name, 'Keeper');
assert.equal(G.st.gen, 1);

console.log('generation OK');
