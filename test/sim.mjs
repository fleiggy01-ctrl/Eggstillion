// Headless checks and economy simulation. Usage: node test/sim.mjs [minutes]
import assert from 'node:assert/strict';
import * as D from '../js/data.js';
import {
  G, newState, recalc, tick, tapHouse, tapCoop, selectCoop, nextOpenCoop, coopFull, ownedCount, buyCoop, buyCoopUpgrade,
  buyHouseUpgrade, buyFarm, load, nextFarmCost, canBuyFarm, equip, owns, claimDaily, ensureDaily, applyOffline,
  buySkill, canBuyAnything, creditCoinPack, firstOfferAvailable, adsLeftToday, creditAdReward, skillState, checkAchievements, coopUpgradeCost, TAP_SPEEDUP, buyCoinBoost, useCoinBoost, rushLeft, grantProduct, skillLevels,
} from '../js/state.js';
import * as S2 from '../js/state.js';

const fresh = () => { G.s = newState(); G.hatchCd = 0; G.collectT = 0; G.alerted = -1; recalc(); };

// ---- data sanity ----
assert.equal(D.MAX_COOPS, 6);
for (let n = 1; n < 5; n++) assert.ok(D.coopCost(n + 1) > D.coopCost(n), 'coop costs increase');
for (const id of ['cap', 'speed']) for (let i = 0; i < 5; i++) assert.ok(D.coopUpgCost(id, i + 1, 0) > D.coopUpgCost(id, i, 0), 'later coops cost more to upgrade');
for (const id of ['cap', 'speed']) for (let l = 0; l < 29; l++) assert.ok(D.coopUpgCost(id, 0, l + 1) > D.coopUpgCost(id, 0, l), 'upgrade levels cost more');
for (const slot of Object.keys(D.ITEMS)) {
  const ids = D.ITEMS[slot].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, `${slot} ids unique`);
  assert.equal(D.itemOf(slot, D.DEFAULT_LOOK[slot]).src, 'free', `${slot} default is free`);
}
for (let n = 0; n < 40; n++) assert.ok(D.farmName(n) && D.farmName(n) !== D.farmName(n + 1), 'farm names differ');

// ---- rules ----
fresh();
assert.equal(ownedCount(), 1);
assert.equal(G.s.coops[0].chickens, 0);
// hatching fills the selected coop and then reports full
let events = [];
G.listeners.push((t, d) => events.push([t, d]));
let hatched = 0;
for (let k = 0; k < 20; k++) { G.hatchCd = 0; const r = tapHouse(); if (r.r === 'ok') hatched += r.n; else { assert.equal(r.r, 'full'); break; } }
assert.equal(hatched, 4, 'starting coop holds 4');
assert.ok(events.some(([t]) => t === 'coopfull'), 'full alert fires');
G.hatchCd = 0;
assert.equal(tapHouse().r, 'full');
// cooldown blocks a second tap
fresh(); assert.equal(tapHouse().r, 'ok'); assert.equal(tapHouse().r, 'cooling');
// laying and collecting
fresh(); G.s.coops[0].chickens = 4; recalc();
for (let t = 0; t < 30; t += 0.1) tick(0.1);
assert.ok(G.s.coops[0].eggs >= 4, 'eggs laid');
assert.ok(G.s.coops[0].eggs <= G.st.coop[0].eggCap, 'nests cap eggs');
const before = G.s.cash;
assert.equal(tapCoop(0).r, 'ok');
assert.ok(G.s.cash > before);
assert.equal(tapCoop(0).r, 'empty');
assert.equal(tapCoop(3).r, 'locked');
// coops are bought in order, cost increases, max six
fresh();
let last = 0;
for (let n = 1; n < 6; n++) {
  const cost = D.coopCost(n);
  assert.ok(cost > last); last = cost;
  assert.equal(buyCoop(), false, 'cannot afford');
  G.s.cash = cost;
  assert.equal(buyCoop(), true);
  assert.equal(ownedCount(), n + 1);
}
G.s.cash = 1e12; assert.equal(buyCoop(), false, 'only six coops');
// send chickens to the next coop when one is full
fresh(); G.s.cash = 1e6; buyCoop();
G.s.coops[0].chickens = G.st.coop[0].cap; recalc();
assert.ok(coopFull(0));
assert.equal(nextOpenCoop(0), 1);
assert.ok(selectCoop(1));
G.hatchCd = 0; const r2 = tapHouse(); assert.equal(r2.r, 'ok'); assert.equal(r2.coop, 1);
assert.equal(selectCoop(4), false, 'cannot select a coop you do not own');
// upgrades
fresh(); G.s.cash = 1e9;
const c0 = G.st.coop[0].cap;
assert.ok(buyCoopUpgrade(0, 'cap')); assert.equal(G.st.coop[0].cap, c0 + 2);
const i0 = G.st.coop[0].interval;
assert.ok(buyCoopUpgrade(0, 'speed')); assert.ok(G.st.coop[0].interval < i0);
assert.ok(buyHouseUpgrade('batch')); assert.equal(G.st.batch, 2);
assert.ok(buyHouseUpgrade('autohatch')); assert.ok(G.st.autoHatch);
// automation
fresh(); G.s.cash = 1e9; buyHouseUpgrade('autohatch'); buyHouseUpgrade('autocollect');
for (let t = 0; t < 120; t += 0.1) tick(0.1);
assert.equal(G.s.coops[0].chickens, 4, 'auto hatch fills coop then stops');
assert.ok(G.s.total > 0, 'auto collect sells eggs');
// auto hatch hands over to the next coop with room, and pauses only when all coops are full
fresh(); G.s.cash = 1e9; buyCoop(); buyCoop(); buyHouseUpgrade('autohatch');
G.s.hu.batch = 3; recalc();
for (let t = 0; t < 200; t += 0.1) tick(0.1);
assert.deepEqual(G.s.coops.slice(0, 3).map((c) => c.chickens), [4, 4, 4], 'auto hatch filled all three coops');
assert.equal(G.s.sel, 2, 'stays on the last coop when none have room');
// prestige
fresh(); G.s.cash = nextFarmCost() - 1; assert.equal(buyFarm(), false);
G.s.cash = nextFarmCost() + 10; G.s.coins = 0; G.s.look.hat = 'none';
assert.ok(buyFarm());
assert.equal(G.s.farms, 1); assert.equal(ownedCount(), 1); assert.ok(G.s.coins > 0);
assert.ok(G.st.valueMult > 1, 'farm bonus');
// cosmetics: every item has exactly one source; achievements and purchases unlock them
for (const [slot, list] of Object.entries(D.ITEMS)) for (const it of list) assert.ok(['free', 'ach', 'iap', 'farm', 'starter', 'daily', 'co', 'set', 'season'].includes(it.src), `${slot}:${it.id} source`);
for (const it of Object.values(D.ITEMS).flat().filter((x) => x.src === 'set')) assert.ok(D.COSTUME_SETS.some((st) => st.id === it.set && st.grants.some(([, id]) => id === it.id)), `full costume for ${it.id}`);
for (const st of D.COSTUME_SETS) assert.ok(st.price === 499 && st.grants.length >= 2, `${st.id}: A$4.99, two or more pieces`);
for (const p of D.PRODUCTS) assert.ok(p.slot === 'theme' ? true : D.LEGEND_PETS.some((lp) => p.item === lp.id && p.slot === 'pet') ? p.price === 299 : p.price === 149, `${p.id}: single looks are A$1.49, mythical pets A$2.99`);
for (const it of Object.values(D.ITEMS).flat().filter((x) => x.src === 'co')) assert.ok(D.CO_OUTFITS.some((o) => o.wins === it.wins && o.items.some(([, id]) => id === it.id)), `Collective outfit for ${it.id}`);
for (const it of Object.values(D.ITEMS).flat().filter((x) => x.src === 'ach')) assert.ok(D.ACHIEVEMENTS.some((a) => a.id === it.ach && a.reward.id === it.id), `achievement for ${it.id}`);
for (const a of D.ACHIEVEMENTS) if (a.reward.slot) assert.equal(D.itemOf(a.reward.slot, a.reward.id).src, 'ach', `${a.id} rewards an achievement item`);
fresh();
assert.equal(owns('hat', 'straw'), false);
G.s.total = 100; checkAchievements();
assert.ok(owns('hat', 'straw') && G.s.ach.eggs_100, 'achievement unlocks its hat');
assert.ok(equip('hat', 'straw')); assert.equal(G.s.look.hat, 'straw');
assert.equal(owns('hat', 'crown'), false); assert.equal(equip('hat', 'crown'), false, 'paid item is locked');
assert.ok(grantProduct('item_hat_crown') && owns('hat', 'crown'), 'purchase unlocks the item');
assert.equal(grantProduct('item_hat_nothing'), false);
// accessories are earned or bought, never free (apart from wearing nothing); five free feather colours to start
for (const it of D.ITEMS.acc) assert.ok(it.id === 'none' ? it.src === 'free' : it.src !== 'free', `accessory ${it.id} is earned or bought`);
assert.equal(D.ITEMS.feather.filter((f) => f.src === 'free').length, 5, 'five starting feather colours');
// coin packs pay out once per transaction; the first-purchase discount is used up by any purchase of that pack
{
  const pack = D.COIN_PACKS.find((p) => p.id === 'coins_120'), c0 = G.s.coins;
  assert.ok(firstOfferAvailable(pack));
  assert.equal(creditCoinPack('coins_120_first', 'tx1'), 120);
  assert.equal(creditCoinPack('coins_120_first', 'tx1'), 0, 'same transaction is not paid twice');
  assert.equal(firstOfferAvailable(pack), false, 'first-purchase offer used up');
  assert.equal(creditCoinPack('coins_120', 'tx2'), 120); assert.equal(creditCoinPack('coins_nothing', 'tx3'), 0);
  assert.equal(G.s.coins, c0 + 240);
  assert.equal(firstOfferAvailable(D.COIN_PACKS.find((p) => p.id === 'coins_350')), true, 'other packs keep their offer');
  for (const p of D.COIN_PACKS) assert.equal(p.first, Math.round(p.price * 0.9), `${p.id} first price is 10% off`);
}
// rewarded ads: a fixed number a day, each worth a few coins
{
  fresh(); const c0 = G.s.coins;
  assert.equal(adsLeftToday(), D.ADS.perDay);
  for (let i = 0; i < D.ADS.perDay; i++) assert.equal(creditAdReward(), D.ADS.coins);
  assert.equal(adsLeftToday(), 0); assert.equal(creditAdReward(), 0, 'daily limit');
  assert.equal(G.s.coins, c0 + D.ADS.perDay * D.ADS.coins);
  G.s.ads.day = '2000-01-01'; assert.equal(adsLeftToday(), D.ADS.perDay, 'new day resets the limit');
}
// skill tree: costs rise by level and tier, prerequisites gate, effects apply
for (const k of D.SKILLS) for (let l = 0; l < Math.min(k.max, 80) - 1; l++) assert.ok(D.skillCost(k, l + 1) > D.skillCost(k, l), `${k.id} levels cost more`);
for (const k of D.SKILLS) if (k.req) { const p = D.SKILLS.find((x) => x.id === k.req[0]); assert.ok(p && k.req[1] <= p.max && k.tier >= p.tier, `${k.id} prerequisite`); }
assert.ok(D.SKILLS.length >= 35, 'extensive tree');
fresh(); G.s.coins = 1000;
assert.equal(buySkill('h_val1'), false, 'locked by prerequisite');
const cap0 = G.st.coop[0].cap, c1 = G.s.coins;
assert.ok(buySkill('h_cap1')); assert.equal(G.st.coop[0].cap, cap0 + 1); assert.ok(G.s.coins < c1);
assert.ok(buySkill('h_lay1')); assert.ok(buySkill('h_val1'), 'unlocked after prerequisite');
const v0 = G.st.valueMult; buySkill('m_val1'); assert.ok(G.st.valueMult > v0);
G.s.coins = 0; assert.equal(buySkill('h_cap1'), false, 'needs coins');
assert.ok(skillLevels() >= 4);
// 100 farms
assert.equal(D.MAX_FARMS, 100); assert.equal(D.BUYABLE_FARMS, 99);
for (let n = 0; n < 98; n++) assert.ok(D.farmCost(n + 1) > D.farmCost(n), 'farm prices rise');
assert.equal(new Set(Array.from({ length: 100 }, (_, n) => D.farmName(n))).size, 100, '100 unique farm names');
fresh(); G.s.farms = 98; G.s.cash = 1e60; recalc(); assert.ok(canBuyFarm()); assert.ok(buyFarm()); assert.equal(G.s.farms, 99);
G.s.cash = 1e90; assert.equal(canBuyFarm(), false, 'only 99 farms to buy (100 with the starting one)'); assert.equal(buyFarm(), false);
// every farm bought unlocks exactly one more cosmetic: 99 in all
assert.equal(D.FARM_REWARDS.length, 99);
assert.equal(new Set(D.FARM_REWARDS.map((r) => `${r.slot}:${r.id}`)).size, 99, 'rewards are all different');
for (let k = 1; k <= 99; k++) { const r = D.FARM_REWARDS[k - 1], it = D.itemOf(r.slot, r.id); assert.ok(it && it.src === 'farm' && it.farm === k, `farm ${k} reward`); }
assert.equal(Object.entries(D.ITEMS).filter(([sl]) => sl !== 'pet').flatMap(([, l]) => l).filter((i) => i.src === 'farm').length, 99, 'exactly 99 farm looks');
assert.deepEqual(D.ITEMS.pet.filter((i) => i.src === 'farm').map((i) => [i.id, i.farm]), [], 'no pet comes with a farm any more: the kitten is the reward of the Kitten Pal goal (test/roadmap-test.mjs)');
fresh(); G.s.cash = 1e12; const fr1 = D.FARM_REWARDS[0], fr2 = D.FARM_REWARDS[1];
assert.equal(owns(fr1.slot, fr1.id), false); assert.equal(owns('pet', 'kitten'), false, 'no kitten on farm 1'); assert.ok(buyFarm()); assert.equal(owns('pet', 'kitten'), false, 'farm 2 does not give the kitten'); assert.ok(owns(fr1.slot, fr1.id) && !owns(fr2.slot, fr2.id), 'farm 1 unlocks reward 1 only');
G.s.cash = 1e15; assert.ok(buyFarm()); assert.ok(owns(fr2.slot, fr2.id));
for (const it of Object.values(D.ITEMS).flat()) assert.ok(it.name && it.id, 'item has a name');
{ const names = Object.values(D.ITEMS).flat().map((i) => i.name); assert.equal(new Set(names).size, names.length, 'item names are unique'); }
// offline
fresh(); G.s.coops[0].chickens = 4; recalc(); G.s.lastSeen = Date.now() - 3600e3;
const off = applyOffline(); assert.ok(off && off.eggs > 0 && off.eggs <= 12);
// daily
fresh(); ensureDaily(); assert.equal(G.s.daily.tasks.length, 3);
G.s.daily.tasks[0].prog = G.s.daily.tasks[0].target; assert.ok(claimDaily(0) > 0);
// a damaged save is repaired instead of poisoning the game
{
  const bad = { ...newState(), cash: NaN, coins: -5, farms: 2.7, name: 12345, hu: { batch: 999 }, owned: null };
  bad.coops = bad.coops.map((c, i) => ({ ...c, own: i === 3, chickens: 999, eggs: -3, cap: 99 }));
  globalThis.localStorage = { getItem: () => JSON.stringify(bad), setItem() {}, removeItem() {} };
  load();
  assert.equal(G.s.cash, 0); assert.equal(G.s.coins, 0); assert.equal(G.s.farms, 2);
  assert.equal(G.s.name, 'Rooster'); assert.equal(G.s.hu.batch, 20);
  assert.ok(G.s.coops[0].own && !G.s.coops[3].own, 'coops must be owned in order');
  assert.ok(G.s.coops[0].chickens <= G.st.coop[0].cap, 'chickens clamped to capacity');
  assert.ok(G.s.coops.every((c) => c.eggs >= 0));
  delete globalThis.localStorage;
}
// the "Saving up?" hint: nothing to buy with no cash; something once there is
fresh(); G.s.daily.tasks = []; assert.equal(canBuyAnything(), false); G.s.cash = 1e4; assert.equal(canBuyAnything(), true);
// guided start: new players start it, existing players skip it
fresh(); assert.equal(G.s.tut, 0);
{
  const old = { ...newState(), hatched: 40 }; delete old.tut;
  globalThis.localStorage = { getItem: () => JSON.stringify(old), setItem() {}, removeItem() {} };
  load(); assert.equal(G.s.tut, 99, 'existing players skip the guided start');
  delete globalThis.localStorage;
}
// lowering a skill's top level refunds the coins for the lost levels
{
  const old = { ...newState(), hatched: 40, coins: 0, skills: { l_gold1: 3, l_goldv: 5 } };
  globalThis.localStorage = { getItem: () => JSON.stringify(old), setItem() {}, removeItem() {} };
  load();
  const k = D.SKILLS.find((x) => x.id === 'l_goldv');
  assert.equal(G.s.skills.l_goldv, 2);
  assert.equal(G.s.coins, D.skillCost(k, 2) + D.skillCost(k, 3) + D.skillCost(k, 4), 'refund for levels 3-5');
  delete globalThis.localStorage;
}
// cloud saves: picking either save keeps every purchase
{
  const { mergePurchases, decide, parseCloud } = await import('../js/cloud.js');
  const prod = D.PRODUCTS[0];
  const phone = { ...newState(), purchases: { [prod.id]: 1 }, credited: { tx1: 1 }, firstUsed: {} };
  const cloudSave = { ...newState(), total: 5000, purchases: {}, credited: { tx2: 1 }, firstUsed: { coins_120: 1 } };
  const m = mergePurchases(cloudSave, phone);
  assert.ok(m.purchases[prod.id] && m.owned[`${prod.slot}:${prod.item}`], 'bought item kept');
  assert.ok(m.credited.tx1 && m.credited.tx2 && m.firstUsed.coins_120, 'orders and discounts combined');
  assert.equal(m.total, 5000, 'progress comes from the chosen save');
  fresh(); assert.equal(decide(parseCloud(JSON.stringify({ save: cloudSave })), false), 'restore');
  G.s.total = 100; G.s.hatched = 5; assert.equal(decide(parseCloud(JSON.stringify({ save: cloudSave })), true), 'ask');
  G.s.total = 9999; assert.equal(decide(parseCloud(JSON.stringify({ save: cloudSave })), true), 'keep');
  { const Cl = await import('../js/cloud.js');
    assert.ok(Cl.progressOf({ farms: 5, total: 1 }) > Cl.progressOf({ farms: 4, total: 1e40 }), 'a farm beats eggs');
    assert.ok(Cl.progressOf({ farms: 4, total: 1e40 }) > Cl.progressOf({ farms: 4, total: 1e39 }), 'huge totals still compare');
    assert.equal(Cl.progressOf({ farms: 90, total: 5, co: { active: true, other: { farms: 3 } } }), Cl.progressOf({ farms: 3, total: 5 }), 'the Collective farm does not count');
    assert.ok(Cl.progressOf({ farms: 1e6, total: 1e300 }) < 2 ** 53, 'fits in Play Games progress'); }
  assert.equal(parseCloud('nonsense'), null);
}
// extras: cash boost, welcome-back double, calendar, Egg Jar, Starter Pack, balloon
{
  const S = await import('../js/state.js');
  fresh(); G.s.coops[0].chickens = 4; recalc();
  const base = G.st.coop[0].value;
  S.addBoost(); assert.equal(G.st.coop[0].value, base * D.BOOST.mult, 'boost doubles egg cash');
  S.addBoost(); S.addBoost(); assert.ok(S.boostLeft() <= D.BOOST.maxHours * 3600, 'boost stacks only to the cap');
  G.s.boostUntil = Date.now() - 1; tick(0.1); assert.equal(G.st.coop[0].value, base, 'boost ends');
  const off = { cash: 500 }; G.s.cash = 0; assert.equal(S.creditOfflineDouble(off), 500); assert.equal(S.creditOfflineDouble(off), 0, 'doubles once');
  fresh(); const before = G.s.coins; const g = S.claimCal(); assert.ok(g && G.s.coins === before + D.CALENDAR[0].coins); assert.equal(S.claimCal(), null, 'one gift a day');
  fresh(); G.s.coins = 0; S.fillJar(100); assert.equal(S.creditJar('tx1'), 100); assert.equal(S.creditJar('tx1'), 0, 'jar pays once per order');
  assert.equal(G.s.jar, 0); assert.equal(G.s.jarLevel, 1); S.fillJar(1e6); assert.equal(G.s.jar, S.jarCap(), 'jar has a cap');
  fresh(); G.s.coops[0].chickens = 4; recalc(); const v = G.st.coop[0].value; S.grantStarter(); assert.equal(G.st.coop[0].value, v * D.STARTER.cashMult);
  assert.ok(owns('hat', 'golden_straw'), 'starter hat');
  fresh(); G.s.coops[0].chickens = 4; recalc(); const r = S.creditVisitor(() => 0); assert.ok(r.cash > 0 && r.coins === D.VISITOR.coins);
  // Long Nap: more away time; the time-skip ad pays hours of earnings
  fresh(); G.s.coops[0].chickens = 4; G.s.hu.autocollect = 1; recalc(); assert.equal(G.st.awayCap, 8 * 3600);
  G.s.skills.m_away = 16; recalc(); assert.equal(G.st.awayCap, 24 * 3600, 'Long Nap reaches 24 hours');
  G.s.lastSeen = Date.now() - 30 * 3600e3; const off24 = applyOffline(); assert.ok(Math.abs(off24.elapsed - 24 * 3600) < 1, 'away time capped at 24 h');
  const c0 = G.s.cash, got = creditAdReward('skip'); assert.ok(got > 0 && Math.abs(G.s.cash - c0 - G.st.cashRate * 3600 * D.ADS.skipHours) < 1e-6, 'skip pays 2 h');
  fresh();
  assert.equal(creditAdReward('boost') > 0, true); assert.equal(G.s.ads.count, 1, 'every ad kind counts toward the daily limit');
}
// Coop tech (Me > Coops): a gadget every 5 farms bought, Mk II from farm 55, bonuses from achievements
{
  assert.equal(D.TECH_ACH.length, 20, 'twenty coop tech milestones');
  assert.deepEqual(D.TECH_ACH.map((a) => a.goal), [...Array.from({ length: 19 }, (_, i) => 5 * (i + 1)), 99], 'every 5 farms, the last at 99');
  for (const t of D.COOP_TECH) assert.equal(D.techGoals(t.id).length, 2, `${t.id}: Mk I and Mk II`);
  assert.equal(new Set(D.ACHIEVEMENTS.map((a) => a.id)).size, D.ACHIEVEMENTS.length, 'achievement ids unique');
  assert.deepEqual(D.techFx({}), { lay: 0, value: 0, nest: 0, disc: 0, cap: 0, speed: 0 });
  const all = Object.fromEntries(D.TECH_ACH.map((a) => [a.id, 1]));
  const fx = D.techFx(all);
  assert.ok(fx.lay <= 0.31 && fx.value <= 0.41 && fx.cap === 4 && fx.speed === 4, 'all gadgets together stay modest');
  assert.deepEqual(Object.keys(D.techShown(all, ['radio'])).length, 9, 'a hidden gadget is not drawn');
  assert.equal(D.techShown(all, [])['trough'], 2, 'Mk II is level 2');
  // earning one: buying the 5th farm gives the Water Trough, and its bonus applies
  fresh();
  const base = G.st.coop[0].interval;
  G.s.farms = 4; G.s.cash = 1e15; G.s.total = 1e15;
  assert.ok(buyFarm(), 'buy farm 5');
  checkAchievements();
  assert.equal(D.techLevel(G.s.ach, 'trough'), 1);
  recalc();
  assert.ok(Math.abs(G.st.coop[0].interval - base * 0.95) < 1e-9, 'hens lay 5% faster');
  G.s.techHide = ['trough']; recalc();
  assert.ok(Math.abs(G.st.coop[0].interval - base * 0.95) < 1e-9, 'hiding the gadget keeps its bonus');
  // free levels: the Feed Hopper and the Egg Robot make new coops start with Coop Space / Laying Speed levels
  fresh();
  G.s.ach = { tech_10: 1, tech_30: 1, tech_50: 1 }; recalc();
  G.s.cash = 1e9; buyCoop();
  assert.equal(G.s.coops[1].cap, 2, 'hopper + robot: 2 free Coop Space levels');
  assert.equal(G.s.coops[1].speed, 2, 'barrel + robot: 2 free Laying Speed levels');
  G.s.farms = 9; G.s.cash = 1e15; G.s.total = 1e15; buyFarm();
  assert.equal(G.s.coops[0].cap, 2, 'the first coop on a new farm gets them too');
  assert.equal(G.s.coops[1].own, false);
  // the egg counter makes coop upgrades cheaper
  fresh(); const c0 = coopUpgradeCost('cap', 0, 3);
  G.s.ach = { farms_40: 1 }; recalc();
  assert.equal(coopUpgradeCost('cap', 0, 3), Math.ceil(D.coopUpgCost('cap', 0, 3) * 0.95));
  assert.ok(coopUpgradeCost('cap', 0, 3) <= c0);
  // saves: unknown hidden gadgets are dropped on load
  fresh();
}
// Farmhouse taps while it warms up speed the hatch along
{
  fresh(); G.s.coops[0].cap = 5; recalc();
  assert.equal(tapHouse().r, 'ok');
  const cd = G.hatchCd, ht = G.st.hatchTime;
  assert.equal(tapHouse().r, 'cooling');
  assert.ok(Math.abs(G.hatchCd - (cd - ht * TAP_SPEEDUP)) < 1e-9, 'a tap takes 15% of a hatch off the wait');
  let n = 1; while (tapHouse().r === 'cooling' && n < 20) n++;
  assert.ok(n <= Math.ceil(1 / TAP_SPEEDUP), 'about 7 taps finish the wait');
}
// Coin boosts: bought with skill coins, kept, used later
{
  fresh(); G.s.coins = 100; G.s.coops[0].chickens = 10; recalc();
  const v0 = G.st.valueMult;
  assert.ok(buyCoinBoost('rush') && buyCoinBoost('warp'));
  assert.equal(G.s.coins, 100 - 15 - 25);
  assert.equal(G.s.boostInv.rush, 1);
  assert.ok(useCoinBoost('rush') > 0);
  assert.ok(Math.abs(G.st.valueMult - v0 * 3) < 1e-9, 'Cash Rush: x3 egg cash');
  assert.equal(useCoinBoost('rush'), 0, 'none left');
  G.s.boostInv.rush = 9; for (let i = 0; i < 9; i++) useCoinBoost('rush');
  assert.ok(rushLeft() <= 120 * 60 + 1, 'Cash Rush stacks to 2 hours at most');
  const c0 = G.s.cash; assert.ok(useCoinBoost('warp') > 0 && G.s.cash > c0, 'Time Warp pays out');
  G.s.coins = 5; assert.equal(buyCoinBoost('rush'), false, 'not enough coins');
}
// Pro Farmer: time away counts double
{
  fresh(); G.s.coops[0].chickens = 10; G.s.hu.autocollect = 1; recalc();
  G.s.lastSeen = Date.now() - 3600e3; const a = applyOffline().cash;
  fresh(); G.s.coops[0].chickens = 10; G.s.hu.autocollect = 1; G.s.purchases.pro_farmer = 1; recalc();
  G.s.lastSeen = Date.now() - 3600e3; const b = applyOffline().cash;
  assert.ok(Math.abs(b - 2 * a) / a < 1e-6, 'Pro Farmer doubles away earnings');
}
// Daily shop: one theme and three looks a day, owned ones skipped
{
  const day0 = Date.UTC(2027, 0, 5, 14, 0, 0);
  assert.equal(D.dailyItems(day0).length, 3);
  assert.ok(D.dailyTheme(day0).daily && D.dailyItems(day0).every((p) => p.daily));
  assert.notEqual(D.dailyItems(day0)[0].id, D.dailyItems(day0 + 86400e3)[0].id, 'new looks each day');
  const own = new Set([D.dailyItems(day0)[0].id]);
  assert.ok(!D.dailyItems(day0, (id) => own.has(id)).some((p) => own.has(p.id)), 'owned looks are not offered');
  assert.equal(D.dailyOnSale(D.dailyItems(day0)[0].id, day0), true);
  assert.equal(D.dailyOnSale(D.dailyItems(day0)[0].id, day0, (id) => own.has(id)), false);
  assert.equal(D.dailyItems(day0, () => true).length, 0);
  const slots = new Set(D.dailyItems(day0).map((p) => p.slot)); assert.equal(slots.size, 3, 'three different kinds of look a day');
}
// Legend skills open with the "buy 50 farms" achievement
{
  fresh(); assert.equal(skillState('g_val').unlocked, false);
  G.s.ach.tech_50 = 1; assert.equal(skillState('g_val').unlocked, true);
  assert.equal(skillState('g_farm').unlocked, false, 'still needs Legendary Eggs 3');
}
// Farmhouse parts (Me > House)
{
  const parts = [...D.HOUSE_PAIRS.flatMap((h) => [h.id + 'L', h.id + 'R']), ...D.HOUSE_SINGLES.map((h) => h.id)];
  for (const p of parts) assert.ok(Number.isFinite(D.housePartFarm(p)) && D.housePartFarm(p) >= 1, `${p} has an unlock farm`);
  assert.equal(D.housePartFarm('nope'), Infinity);
  assert.deepEqual(D.autoHouse(0, 0), ['winL'], 'a new farm starts with one window');
  for (let f = 0; f < 12; f++) for (let t = 0; t <= 3; t++) {
    const a = D.autoHouse(t, f);
    for (const p of a) assert.ok(parts.includes(p), `auto part ${p} is real`);
    for (const p of a) assert.ok(D.autoHouse(t, f + 1).includes(p) && D.autoHouse(Math.min(3, t + 1), f).includes(p), 'auto house never loses parts');
    for (const p of a) assert.ok(D.houseOpen(p, f, t), `auto part ${p} can also be picked`);
    // a custom house keeps every part that is open, and drops the rest
    assert.deepEqual(D.houseParts({ house: parts, farms: f }, t), parts.filter((p) => D.houseOpen(p, f, t)));
    assert.deepEqual(D.houseParts({ house: null, farms: f }, t), a);
  }
  assert.deepEqual(D.houseParts({ house: [], farms: 3 }, 0), [], 'a bare farmhouse is allowed');
  assert.ok(!D.houseOpen('gold', 0, 0) && D.houseOpen('gold', 8, 0) && D.houseOpen('gold', 5, 3), 'golden roof: farm 9 or full upgrades');
}

// ---- audit fixes (31 Dec) ----
{
  // 1. restarting keeps chickens and eggs that only fit thanks to skills
  fresh(); G.s.coops[0].cap = 10; G.s.skills = { h_cap1: 8, h_cap2: 6, h_cap3: 6, h_nest: 8 }; recalc();
  const q = G.st.coop[0]; G.s.coops[0].chickens = q.cap; G.s.coops[0].eggs = q.eggCap;
  const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
  S2.save(); load();
  assert.equal(G.s.coops[0].chickens, q.cap, 'chickens past the base coop size survive a restart');
  assert.equal(G.s.coops[0].eggs, q.eggCap, 'eggs past the base nest size survive a restart');
  delete globalThis.localStorage;
  // 2. time away is paid once, even if two resume events arrive
  fresh(); G.s.coops[0].chickens = 20; G.s.hu.autocollect = 1; recalc();
  const t0 = Date.now(); G.s.lastSeen = t0 - 2 * 3600e3; G.s.maxNow = 0;
  const a = applyOffline(t0), b = applyOffline(t0);
  assert.ok(a && a.cash > 0); assert.equal(b, null, 'the second resume pays nothing');
  // 3. a boost only counts for the part of the time away it was still on
  const base = () => { G.s.lastSeen = t0 - 8 * 3600e3; G.s.boostUntil = 0; G.s.rushUntil = 0; recalc(); return applyOffline(t0).cash; };
  const plain = base();
  G.s.lastSeen = t0 - 8 * 3600e3; G.s.boostUntil = t0 - 4 * 3600e3; recalc();
  const half = applyOffline(t0).cash;
  assert.ok(Math.abs(half / plain - 1.5) < 1e-6, `x2 boost for half the time pays x1.5 (got ${half / plain})`);
  assert.ok(Math.abs(S2.boostShare(0, 10, [[5, 2], [5, 3]]) - 3.5) < 1e-9 && S2.boostShare(0, 10, [[20, 2]]) === 2, 'boosts that overlap multiply');
  // 6. a clock set back does not bring back the daily gift, challenges or ads
  fresh(); const real = Date.now; let fake = real();
  Date.now = () => fake;
  try {
    S2.seenNow(); assert.ok(S2.calReady()); S2.claimCal(); assert.ok(!S2.calReady());
    ensureDaily(); const day = G.s.daily.day;
    fake -= 3 * 86400e3;
    assert.ok(!S2.calReady(), "clock back: no new gift"); assert.equal(ensureDaily(), false, 'clock back: same challenges'); assert.equal(G.s.daily.day, day);
    fake += 3 * 86400e3 + 86400e3;
    assert.ok(S2.calReady(), "the next real day brings the next gift");
  } finally { Date.now = real; }
}

// ---- coin balance (1 Jan) ----
{
  fresh(); G.s.coops[0].chickens = 20; recalc();
  let coins = 0, cash = 0;
  for (let k = 0; k < 400; k++) { G.s.coops[0].eggs = 5; G.st.goldenChance = 1; const r = tapCoop(0); coins += r.golden || 0; cash += r.goldenCash || 0; }
  assert.equal(coins, D.TAP_COINS_PER_DAY, 'golden eggs pay at most the daily Skill Coins');
  assert.ok(cash > 0, 'after that they pay cash');
  assert.ok(S2.dailyReward({ base: 99 }) === D.DAILY_MAX_COINS, 'a daily challenge pays at most the cap');
}
// coin packs: the bonus badge matches the coins per dollar against the A$2.99 pack, and bigger packs never give less
{ const base = D.COIN_PACKS.find((p) => p.price === 299); let last = 0;
  for (const p of D.COIN_PACKS) { const rate = p.coins / p.price, b = (rate / (base.coins / base.price) - 1) * 100;
    assert.ok(p.bonus === 0 ? b < 1 : Math.abs(b - p.bonus) < 1, `${p.id} bonus ${p.bonus}% (really ${b.toFixed(1)}%)`);
    if (p.price >= 299) { assert.ok(rate >= last, `${p.id} gives at least as much per dollar as smaller packs`); last = rate; }
    assert.equal(p.first, Math.floor(p.price * 0.9), `${p.id} first purchase is 10% off`); } }
// a damaged list of daily challenges is dropped on load instead of stopping the game
{ const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
  fresh(); const bad = JSON.parse(JSON.stringify(G.s)); bad.daily = { day: 'x', tasks: 'oops', streak: -3 }; store[D.SAVE_KEY || 'eggstillion_save_v1'] = JSON.stringify(bad);
  load(); assert.ok(Array.isArray(G.s.daily.tasks) && G.s.daily.streak === 0, 'damaged challenges are reset'); ensureDaily(); assert.equal(G.s.daily.tasks.length, 3);
  delete globalThis.localStorage; }
// a full costume grants every piece, and pets can be worn
{ fresh(); const S3 = await import('../js/state.js'); const st = D.COSTUME_SETS[3];
  assert.ok(S3.grantProduct(st.id)); for (const [sl, id] of st.grants) assert.ok(S3.owns(sl, id) && S3.equip(sl, id), `${st.id} gives ${id}`);
  assert.equal(S3.equip('pet', 'parrot'), false, 'shop pets need buying'); assert.ok(S3.grantProduct('item_pet_parrot') && S3.equip('pet', 'parrot')); }
console.log('rules OK');

// ---- economy bot ----
fresh();
let t = 0;
const maxMin = Number(process.argv[2] || 240);
const log = [];
let treeDone = false;
let nextLog = 0;
const startTotal = () => G.s.total;
G.listeners.push((type, d) => { if (type === 'newfarm' && (d.farms % 10 === 0 || d.farms === 99 || d.farms < 4)) log.push(`${(t / 3600).toFixed(1)}h NEW FARM ${d.farms}`); });
const dt = 0.1;
while (t < maxMin * 60) {
  // Human-ish: taps the farmhouse as soon as it is ready, collects every ~4s, moves on when a coop is full.
  if (coopFull(G.s.sel)) { const n = nextOpenCoop(); if (n >= 0) selectCoop(n); }
  if (G.hatchCd <= 0) tapHouse();
  if (Math.floor(t * 10) % 40 === 0) G.s.coops.forEach((c, i) => c.own && tapCoop(i));
  tick(dt);
  t += dt;
  if (Math.floor(t * 10) % 20 === 0) {
    for (let k = 0; k < 8; k++) {
      let bought = false;
      if (G.s.cash >= nextFarmCost() && G.s.farms < D.BUYABLE_FARMS) { buyFarm(); bought = true; }
      for (const k of D.SKILLS) { while (buySkill(k.id)) bought = true; }
      if (!treeDone && D.SKILLS.every((k) => !isFinite(k.max) || (G.s.skills[k.id] || 0) >= k.max)) { treeDone = true; log.push(`${(t / 3600).toFixed(1)}h SKILL TREE COMPLETE at farm ${G.s.farms}`); }
      bought = buyCoop() || bought;
      for (const u of ['autocollect', 'autohatch', 'batch', 'hatch', 'market', 'collector']) bought = buyHouseUpgrade(u) || bought;
      G.s.coops.forEach((c, i) => { if (c.own) { bought = buyCoopUpgrade(i, 'cap') || bought; bought = buyCoopUpgrade(i, 'speed') || bought; } });
      if (!bought) break;
    }
  }
  if (t >= nextLog) { nextLog += 3600 * 5; log.push(`${(t / 60).toFixed(0)}m cash ${Math.round(G.s.cash)} eggs ${G.s.total.toExponential(2)} farms ${G.s.farms} skills ${skillLevels()} coins ${Math.round(G.s.coins)} chickens ${G.s.coops.map((c) => c.chickens).join('/')} $/s ${G.st.cashRate.toFixed(1)}`); }
}
console.log(log.join('\n'));
void startTotal;
