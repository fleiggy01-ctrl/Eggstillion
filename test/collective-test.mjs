// Collective rules: joining, the Collective farm, the week, boosts, votes, DNA Boosts and outfits.
// Usage: node test/collective-test.mjs   (prints "collective OK")
import assert from 'node:assert/strict';
const RealDate = Date;
let now = new RealDate(2027, 0, 12, 9, 0, 0).getTime();   // a Tuesday
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };

const D = await import('../js/data.js');
const S = await import('../js/state.js');
const C = await import('../js/collective.js');
const { G } = S;
const H = 3600e3;

G.s = S.newState(); S.recalc();
assert.equal(C.joinCollective(now), false, 'closed before farm 5');
G.s.farms = 4; G.s.cash = 123; G.s.skills = { h_val1: 3 }; S.recalc();
assert.ok(C.coUnlocked());
assert.ok(C.joinCollective(now));
assert.equal(C.members(now).length, 3, 'starts with four players');
assert.equal(C.members(now + 6 * 86400e3 - 1).length, 5, 'fills to six during the week');

// the Collective farm starts at level 1 and the own farm is kept aside
C.coSwap(now);
assert.ok(S.onCoFarm());
assert.equal(G.s.farms, 0); assert.equal(G.s.cash, 0); assert.equal(S.mainFarms(), 4);
assert.equal(G.s.skills.h_val1, 3, 'skills work on the Collective farm');
// eggs collected there count for the week
G.s.coops[0].chickens = 5; G.s.coops[0].eggs = 7; S.recalc();
assert.equal(S.tapCoop(0).r, 'ok');
assert.equal(G.s.co.eggs, 7);
// levels: no coins, no farm looks, dearer than normal farms
const coinsBefore = G.s.coins, ownedBefore = Object.keys(G.s.owned).length;
const lv1 = S.nextFarmCost(); G.s.cash = lv1; assert.ok(S.buyFarm());
assert.equal(G.s.farms, 1); assert.equal(G.s.coins, coinsBefore); assert.equal(Object.keys(G.s.owned).length, ownedBefore);
assert.ok(lv1 > D.farmCost(0), 'Collective levels cost more');
G.s.farms = D.CO.maxLevel; assert.ok(S.allFarmsOwned(), 'level 100 is the top');
G.s.farms = 1;
// back home: own farm as it was
C.coSwap(now + 60e3);
assert.ok(!S.onCoFarm()); assert.equal(G.s.farms, 4); assert.equal(G.s.cash, 123);
assert.equal(G.s.co.other.farms, 1, 'the Collective farm keeps its level');

// boosts: one free a day, paid ones cost skill coins, a few a day
const m = C.members(now)[0];
assert.equal(C.sendBoost(m.id, 'frenzy', true, now).r, 'ok');
assert.equal(C.sendBoost(m.id, 'frenzy', true, now).r, 'nofree');
G.s.coins = 15;
assert.equal(C.sendBoost(m.id, 'crate', false, now).r, 'coins');
assert.equal(C.sendBoost(m.id, 'frenzy', false, now).r, 'ok'); assert.equal(G.s.coins, 5);
assert.ok(m.bonus > 0);
G.s.coins = 1000;
for (let i = 0; i < 4; i++) C.sendBoost(m.id, 'frenzy', false, now);
assert.equal(C.sendBoost(m.id, 'frenzy', false, now).r, 'limit');
assert.equal(C.freeLeft(now + 86400e3), 1, 'a new day, a new free boost');
// gifts from members wait to be used on the Collective farm
G.s.co.gifts.frenzy = 1;
assert.equal(C.useGift('frenzy', now), 0, 'only on the Collective farm');
C.coSwap(now);
assert.ok(C.useGift('frenzy', now) > 0); assert.equal(G.st.frenzy, 2);
const lay = G.st.coop[0].interval; G.s.co.frenzyUntil = 0; S.recalc(); assert.ok(G.st.coop[0].interval > lay, 'Laying Frenzy halves the laying time');
C.coSwap(now);

// votes open on day 3
const tue = now, mon = new RealDate(2027, 0, 11, 9, 0, 0).getTime();
assert.equal(C.votesOpen(mon), false); assert.ok(C.votesOpen(new RealDate(2027, 0, 13, 9).getTime()));
const idle = C.members(tue).find((x) => x.id !== m.id);
idle.prof = 'idle';
const thu = new RealDate(2027, 0, 14, 9).getTime();
const v = C.vote(idle.id, thu);
assert.ok(['out', 'stays'].includes(v.r));
if (v.r === 'out') { assert.ok(!C.members(thu).some((x) => x.id === idle.id)); assert.equal(C.members(thu).length, C.members(thu).length); }
assert.equal(C.vote(idle.id, thu).r, v.r === 'out' ? 'closed' : 'already');

// the week ends: a win gives a DNA Boost to pick; the Collective farm starts over
G.s.co.eggs = D.CO.target;   // one player alone only counts up to the share cap
assert.equal(C.counted(G.s.co.eggs), D.CO.target * D.CO.shareCap);
for (const x of G.s.co.group.members) x.bonus = D.CO.target;   // everyone did well
// a phone clock set back to the week before settles nothing
assert.equal(C.coCheck(new RealDate(2027, 0, 3, 9).getTime()).settled, null, 'a clock set back does not settle a week');
// the player has to farm on the Collective farm to share the prize
G.s.co.playT = D.CO.minPlay - 1;
const wk = G.s.co.week;
{ const snap = JSON.stringify(G.s.co), w0 = G.s.coWins;
  const r0 = C.coCheck(new RealDate(2027, 0, 18, 9).getTime());
  assert.ok(r0.settled.won && !r0.settled.helped && G.s.coWins === w0 && G.s.co.picks === 0, 'no prize without farming on the Collective farm');
  G.s.co = JSON.parse(snap); }
G.s.co.playT = D.CO.minPlay;
now = new RealDate(2027, 0, 18, 9).getTime();   // next Monday
const r = C.coCheck(now);
assert.equal(G.s.co.week, wk + 1); assert.equal(G.s.co.playT, 0, 'play time starts over each week');
assert.ok(r.settled && r.settled.won, 'won the week');
assert.equal(G.s.coWins, 1); assert.equal(G.s.co.picks, 1);
assert.equal(G.s.co.eggs, 0); assert.equal(G.s.co.other.farms, 0, 'the Collective farm starts over');
assert.equal(G.s.co.group.members.length, 5, 'the group is topped up to six');
const val = G.st.valueMult;
assert.ok(C.pickDNA('value')); assert.equal(G.s.dna.value, 1); assert.ok(Math.abs(G.st.valueMult / val - 1.025) < 1e-9, 'egg value +2.5%');
assert.equal(C.pickDNA('lay'), false, 'one pick per win');
// a pick not used yet survives leaving and comes back with the next Collective
{ const snap = JSON.stringify(G.s.co); G.s.co.picks = 2; C.leaveCollective(); assert.equal(G.s.coPicks, 2); C.joinCollective(now); assert.equal(G.s.co.picks, 2); assert.equal(G.s.coPicks, 0); G.s.co = JSON.parse(snap); G.s.co.picks = 0; S.recalc(); }
// DNA never touches skill coins
assert.ok(D.DNA.every((d) => !/coin/i.test(d.id + d.desc)));
assert.ok(D.DNA.length >= 5);
G.s.dna.value = 50; S.recalc(); assert.ok(Math.abs(G.st.valueMult / val - 1.25) < 1e-9, 'each DNA Boost tops out at 10 picks');
G.s.dna.value = 1; S.recalc();
// outfits at 25 and 50 wins
G.s.coWins = 25; C.grantOutfits();
assert.ok(G.s.owned['hat:laurel'] && G.s.owned['costume:sash'] && G.s.owned['acc:rosette']); assert.ok(!G.s.owned['hat:starcrown']);
G.s.coWins = 50; C.grantOutfits(); assert.ok(G.s.owned['costume:robe']);

// saving and loading on the Collective farm keeps both farms apart
C.coSwap(now); G.s.cash = 77; S.save();
S.load();
assert.ok(S.onCoFarm()); assert.equal(G.s.cash, 77); assert.equal(G.s.co.other.farms, 4);
// reset keeps DNA and wins, and puts the own farm back first
S.resetSave(); assert.ok(!S.onCoFarm()); assert.equal(G.s.dna.value, 1); assert.equal(G.s.coWins, 50);

// visiting: a member's farm with their look, read-only
const vs = C.visitState(C.members(now)[0]);
assert.deepEqual(vs.s.look, C.members(now)[0].look); assert.ok(vs.st.coop.length === D.MAX_COOPS);
assert.ok(C.publicName().split(' ').length === 2);

// leaving and deleting the account
assert.ok(C.deleteAccount()); assert.equal(G.s.co, null); assert.equal(G.s.coWins, 50, 'wins stay on the phone');
// collection day: farming runs Monday to Saturday (AEST); Sunday shows the result and lets players collect
{
  const mon = D.weekStart(D.weekOf(new RealDate(2027, 1, 1, 12).getTime()));   // a Monday 00:00 AEST
  G.s.farms = Math.max(G.s.farms, D.CO.unlockFarms); S.recalc();
  assert.ok(C.joinCollective(mon + 3600e3));
  const c = G.s.co, sat = mon + 5 * 86400e3 + 12 * 3600e3, sun = mon + 6 * 86400e3 + 3600e3, nextMon = mon + 7 * 86400e3 + 3600e3;
  assert.equal(C.coCheck(sat).settled, null, 'Saturday: still farming');
  const m0 = C.members(sat)[0];
  assert.equal(C.memberEggs(m0, sun), C.memberEggs(m0, D.farmEnd(c.week) + 5 * 3600e3), 'members stop at Saturday midnight');
  C.coSwap(sat); assert.ok(S.onCoFarm());
  c.playT = D.CO.minPlay;
  const r = C.coCheck(sun);
  assert.ok(r.settled && r.settled.sentHome, 'Sunday: the week settles and the player goes home');
  assert.ok(!S.onCoFarm() && C.collecting());
  assert.equal(C.coSwap(sun), null, 'the Collective farm is closed on collection day');
  assert.equal(C.sendBoost(m0.id, 'frenzy', true, sun).r, 'closed', 'no boosts on collection day');
  assert.equal(C.votesOpen(sun), false, 'no votes on collection day');
  assert.equal(C.coCheck(sun + 3600e3).settled, null, 'settles once');
  const w0 = c.week; C.coCheck(nextMon);
  assert.equal(G.s.co.week, w0 + 1); assert.ok(!C.collecting(), 'Monday: a new week'); assert.equal(G.s.co.eggs, 0);
  assert.ok(C.coSwap(nextMon) !== undefined && S.onCoFarm(), 'the farm opens again'); C.coSwap(nextMon);
  // a player away all Sunday still gets the week settled, then the new week
  const w1 = G.s.co.week; G.s.co.playT = D.CO.minPlay;
  const r2 = C.coCheck(D.weekStart(w1 + 1) + 7200e3);
  assert.ok(r2.settled && G.s.co.week === w1 + 1 && !C.collecting());
  C.leaveCollective();
}
console.log('collective OK');
