// Headless checks and economy simulation. Usage: node test/sim.mjs [minutes]
import assert from 'node:assert/strict';
import * as D from '../js/data.js';
import {
  G, newState, recalc, tick, tapHouse, tapCoop, selectCoop, nextOpenCoop, coopFull, ownedCount, buyCoop, buyCoopUpgrade,
  buyHouseUpgrade, buyFarm, load, nextFarmCost, buyItem, equip, owns, claimDaily, ensureDaily, applyOffline,
} from '../js/state.js';

const fresh = () => { G.s = newState(); G.hatchCd = 0; G.collectT = 0; G.alerted = -1; recalc(); };

// ---- data sanity ----
assert.equal(D.MAX_COOPS, 6);
for (let n = 1; n < 5; n++) assert.ok(D.coopCost(n + 1) > D.coopCost(n), 'coop costs increase');
for (const id of ['cap', 'speed']) for (let i = 0; i < 5; i++) assert.ok(D.coopUpgCost(id, i + 1, 0) > D.coopUpgCost(id, i, 0), 'later coops cost more to upgrade');
for (const id of ['cap', 'speed']) for (let l = 0; l < 29; l++) assert.ok(D.coopUpgCost(id, 0, l + 1) > D.coopUpgCost(id, 0, l), 'upgrade levels cost more');
for (const slot of Object.keys(D.ITEMS)) {
  const ids = D.ITEMS[slot].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length, `${slot} ids unique`);
  assert.ok(D.itemOf(slot, D.DEFAULT_LOOK[slot]).cost === 0, `${slot} default is free`);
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
// store and cosmetics
fresh();
assert.equal(buyItem('hat', 'crown'), false, 'no coins');
G.s.coins = 500;
assert.ok(buyItem('hat', 'crown')); assert.equal(G.s.coins, 300);
assert.ok(owns('hat', 'crown')); assert.ok(equip('hat', 'crown')); assert.equal(G.s.look.hat, 'crown');
assert.equal(equip('hat', 'wizard'), false, 'not owned');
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
console.log('rules OK');

// ---- economy bot ----
fresh();
let t = 0;
const maxMin = Number(process.argv[2] || 240);
const log = [];
let nextLog = 0;
const startTotal = () => G.s.total;
G.listeners.push((type, d) => { if (type === 'newcoop') log.push(`${(t / 60).toFixed(1)}m coop ${d.coop + 1}`); if (type === 'newfarm') log.push(`${(t / 60).toFixed(1)}m NEW FARM ${d.farms}`); });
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
      if (G.s.cash >= nextFarmCost() && (t > 600)) { buyFarm(); bought = true; }
      bought = buyCoop() || bought;
      for (const u of ['autocollect', 'autohatch', 'batch', 'hatch', 'market', 'collector']) bought = buyHouseUpgrade(u) || bought;
      G.s.coops.forEach((c, i) => { if (c.own) { bought = buyCoopUpgrade(i, 'cap') || bought; bought = buyCoopUpgrade(i, 'speed') || bought; } });
      if (!bought) break;
    }
  }
  if (t >= nextLog) { nextLog += 1800; log.push(`${(t / 60).toFixed(0)}m cash ${Math.round(G.s.cash)} eggs ${Math.round(G.s.total)} chickens ${G.s.coops.map((c) => c.chickens).join('/')} $/s ${G.st.cashRate.toFixed(1)}`); }
}
console.log(log.join('\n'));
void startTotal;
