// Tests for Bakery orders (P3-1) and milestone farms (P3-3) of the retention roadmap. Run: node test/orders-test.mjs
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
const C = await import('../js/cloud.js');
const { G } = S;
const { ORDERS, MILESTONES } = D;
const H = 3600e3;
const fresh = () => { G.s = S.newState(); G.s.tut = 99; G.hatchCd = 0; G.collectT = 0; G.alerted = -1; G.s.coops[0].chickens = 4; S.recalc(); };
const events = []; S.on((t, d) => events.push([t, d]));
const give = (n) => { G.s.coops[0].eggs = n; S.recalc(); S.tapCoop(0); };   // collects n eggs by tapping coop 1 (eggs above the nest cap are trimmed by recalc, so keep n small or lift the cap)
const lift = () => { G.s.coops[0].cap = 99; G.s.coops[0].speed = 99; S.recalc(); };
const eggs = (n) => { lift(); G.s.coops[0].eggs = n; G.st.coop[0].eggCap = Math.max(G.st.coop[0].eggCap, n); return S.tapCoop(0); };
const sync = () => S.ordersSync(now);

// ---------- the rules in data.js ----------
{
  assert.equal(ORDERS.max, 3); assert.equal(ORDERS.everyHours, 2); assert.equal(ORDERS.expireHours, 24);
  for (const t of ORDERS.list) {
    assert.ok(D.ORDER_WHO[t.who], 'a known customer');
    assert.equal([t.cash, t.coins, t.boost].filter(Boolean).length, 1, 'one reward each');
    if (t.coins) assert.ok(t.coins >= 2 && t.coins <= 5, '2 to 5 coins');
    assert.ok(!('treats' in t), 'Treats come from the paid pass only');
  }
  assert.ok(new Set(ORDERS.list.map((t) => t.who)).size === 3, 'bakery, café and fair');
  assert.ok(ORDERS.list.some((t) => t.cash) && ORDERS.list.some((t) => t.coins) && ORDERS.list.some((t) => t.boost), 'cash minutes, coins and a boost');
  // goals grow with the farm and are whole numbers
  const g = (rate) => D.orderGoal(ORDERS.list[0], rate);
  assert.ok(g(100) < g(1000) && g(1000) < g(1e5));
  assert.equal(g(0), ORDERS.minGoal, 'at least minGoal'); assert.ok(Number.isInteger(g(4.123)));
  assert.equal(g(600), 600, 'a size 1 order asks for the base'); assert.equal(D.orderGoal(ORDERS.list[5], 600), 1800, 'size 3 is three times that');
  assert.ok(ORDERS.list.every((t) => t.size >= 1 && t.size <= 3), 'between 10 and 30 minutes of normal play');
  // the pace: eggs collected a minute of play, followed with a slow average; orders are sized by ORDERS.minutes minutes of it
  fresh(); sync(); assert.equal(S.orderBase(), 0, 'no pace yet');
  eggs(600); S.tick(60); assert.equal(G.s.orders.pace, 600, 'the first minute sets the pace'); assert.equal(S.orderBase(), 600 * ORDERS.minutes);
  S.tick(60); assert.ok(Math.abs(G.s.orders.pace - 600 * (1 - ORDERS.paceWeight)) < 1e-6, 'a minute with nothing lowers it slowly');
  const pace = G.s.orders.pace; G.s.co = { active: true, group: { members: [] }, other: { cash: 0, coops: G.s.coops.map((x) => ({ ...x })), hu: {}, farms: 0, sel: 0 }, week: 1, eggs: 0 };
  S.recalc(); eggs(500); S.tick(120); assert.equal(G.s.orders.pace, pace, 'the Collective farm does not change it');
}

// ---------- arrival ----------
{
  fresh(); G.s.tut = 6; sync();
  assert.equal(G.s.orders.list.length, 0, 'no orders during the guided start');
  G.s.tut = 99; sync();
  assert.equal(G.s.orders.list.length, 1, 'the first one comes when the tutorial is done');
  const o1 = G.s.orders.list[0];
  assert.equal(o1.k, 0); assert.equal(o1.prog, 0); assert.equal(o1.goal, D.orderGoal(ORDERS.list[0], S.orderBase())); assert.equal(o1.at, now);
  now += 1.9 * H; sync(); assert.equal(G.s.orders.list.length, 1, 'not before 2 hours');
  now += 0.1 * H + 1000; sync(); assert.equal(G.s.orders.list.length, 2, 'the second after 2 hours');
  now += 2 * H; sync(); assert.equal(G.s.orders.list.length, 3, 'the third after 4');
  assert.deepEqual(G.s.orders.list.map((x) => x.k), [0, 1, 2], 'the customers come in turn');
  now += 2 * H; sync(); assert.equal(G.s.orders.list.length, 3, 'never more than 3');
  // the clock does not bank while every place is taken: after a finished order is claimed, the next comes about 2 hours later, not at once
  G.s.orders.list[0].prog = G.s.orders.list[0].goal; const t0 = now;
  assert.ok(S.claimOrder(G.s.orders.list[0].id));
  assert.equal(G.s.orders.list.length, 2); now += 0.5 * H; sync(); assert.equal(G.s.orders.list.length, 2, 'no instant refill');
  now = t0 + 2 * H + 5000; sync(); assert.equal(G.s.orders.list.length, 3, 'a new one about 2 hours after');
  assert.equal(G.s.orders.n, 4);
}

// ---------- while the game is closed ----------
{
  fresh(); now += 0; sync(); const t0 = now;
  now = t0 + 100 * H; sync();   // away for 100 hours
  const l = G.s.orders.list;
  assert.equal(l.length, 3, 'three are waiting after a long absence');
  assert.ok(l.every((x) => x.at <= now && x.at > now - ORDERS.expireHours * H), 'none older than 24 hours, none from the future');
  assert.ok(l.every((x) => x.prog === 0), 'eggs made while away do not count');
  assert.equal(G.s.orders.gone, 1, 'the one that was waiting ran out; the ones that came and went while away are not reported');
  // away for 5 hours: the ones that would have arrived
  fresh(); sync(); now += 5 * H; sync(); assert.equal(G.s.orders.list.length, 3);
  assert.deepEqual(G.s.orders.list.map((x) => Math.round((x.at - G.s.orders.list[0].at) / H)), [0, 2, 4]);
  // the offline earnings of applyOffline are not counted
  fresh(); G.s.hu.autocollect = 1; S.recalc(); sync(); G.s.lastSeen = now; S.applyOffline(now + 2 * H); now += 2 * H;
  assert.ok(G.s.orders.list.every((x) => x.prog === 0), 'offline eggs do not count for orders');
}

// ---------- progress ----------
{
  fresh(); sync(); now += 2 * H; sync();
  const a = G.s.orders.list[0];
  eggs(5); assert.equal(G.s.orders.list[0].prog, 5); assert.equal(G.s.orders.list[1].prog, 5, 'every shown order counts');
  // progress stops at the goal and says so once
  events.length = 0;
  eggs(a.goal + 50); assert.equal(a.prog, a.goal); assert.ok(S.orderDone(a));
  assert.equal(events.filter(([t]) => t === 'orderready').length, 1, 'one message for the finished order');
  events.length = 0; eggs(10); assert.equal(events.filter(([t]) => t === 'orderready').length, 0, 'not again');
  // an order that arrives later does not count eggs from before
  const before = G.s.orders.list.length; now += 2 * H; sync(); const c = G.s.orders.list[G.s.orders.list.length - 1];
  assert.equal(G.s.orders.list.length, before + 1); assert.equal(c.prog, 0);
  // the Collective farm: eggs there do not count, and claiming waits
  const p1 = G.s.orders.list[1].prog;
  G.s.co = { active: true, group: { members: [] }, other: { cash: 0, coops: G.s.coops.map((x) => ({ ...x })), hu: {}, farms: 0, sel: 0 }, week: 1, eggs: 0 };
  G.s.coops[0].own = true; S.recalc();
  assert.ok(S.onCoFarm()); eggs(7); assert.equal(G.s.orders.list[1].prog, p1, 'no progress on the Collective farm');
  assert.equal(S.claimOrder(a.id), null, 'no claiming there');
  G.s.co.active = false; S.recalc();
  assert.ok(S.claimOrder(a.id), 'back on the own farm it can be claimed');
}

// ---------- expiry ----------
{
  fresh(); sync(); const a = G.s.orders.list[0];
  now += 23.9 * H; sync(); assert.ok(G.s.orders.list.includes(a) || G.s.orders.list.some((x) => x.id === a.id), 'still there before 24 hours');
  now += 0.2 * H; sync(); assert.ok(!G.s.orders.list.some((x) => x.id === a.id), 'gone after 24 hours');
  assert.ok(G.s.orders.gone >= 1); const n = G.s.orders.gone; assert.equal(S.takeOrdersGone(), n); assert.equal(G.s.orders.gone, 0);
  // a finished order does not run out
  fresh(); sync(); const b = G.s.orders.list[0]; b.prog = b.goal; now += 40 * H; sync();
  assert.ok(G.s.orders.list.some((x) => x.id === b.id), 'a finished order waits to be claimed');
  assert.equal(S.orderLeft(b), 0);
}

// ---------- rewards ----------
{
  // cash minutes
  fresh(); sync(); let x = G.s.orders.list[0]; x.prog = x.goal; const cash0 = G.s.cash, inc = S.incomePerSec();
  let r = S.claimOrder(x.id); assert.equal(r.who, 'bakery');
  assert.ok(Math.abs(G.s.cash - cash0 - inc * 60 * ORDERS.list[0].cash) < 1e-6, 'cash = minutes of earnings'); assert.equal(G.s.orders.done, 1);
  assert.equal(S.claimOrder(x.id), null, 'claimed once');
  // not finished: nothing
  fresh(); sync(); x = G.s.orders.list[0]; assert.equal(S.claimOrder(x.id), null); assert.equal(G.s.orders.list.length, 1);
  // coins, with the daily cap: 2 + 3 + 5 = 10 fills it, then the order pays cash instead
  fresh(); G.s.orders.n = 1; sync();
  const take = (k) => { G.s.orders.list.forEach((y) => { y.prog = y.goal; }); const y = G.s.orders.list.find((q) => q.k === k); return y ? S.claimOrder(y.id) : null; };
  now += 4 * H; sync();   // orders 1, 2 and 3 wait (customers 1, 2, 3)
  const c0 = G.s.coins; r = take(1); assert.equal(r.coins, 2); assert.equal(G.s.coins - c0, 2);
  r = take(3); assert.equal(r.coins, 3);
  G.s.orders.n = 5; G.s.orders.list = []; G.s.orders.next = 0; sync();   // customer 5: 5 coins
  assert.equal(G.s.orders.list[0].k, 5); G.s.orders.list[0].prog = G.s.orders.list[0].goal;
  const cc = G.s.coins, cs = G.s.cash; r = S.claimOrder(G.s.orders.list[0].id);
  assert.equal(r.coins, 5); assert.equal(G.s.orderDay.coins, 10); assert.equal(S.orderCoinsLeft(), 0);
  // the day is full: the next coin order pays cash (capM minutes)
  G.s.orders.n = 1; G.s.orders.list = []; G.s.orders.next = 0; sync(); G.s.orders.list[0].prog = G.s.orders.list[0].goal;
  const cc2 = G.s.coins, cs2 = G.s.cash; r = S.claimOrder(G.s.orders.list[0].id);
  assert.equal(r.coins, 0); assert.ok(r.capped); assert.equal(G.s.coins, cc2, 'no coins over the daily limit');
  assert.ok(Math.abs(G.s.cash - cs2 - S.incomePerSec() * 60 * ORDERS.capCashMins) < 1e-6, 'paid as cash instead');
  // a new day: the limit is back
  now += 24 * H; assert.equal(S.orderCoinsLeft(), ORDERS.coinsPerDay);
  // a partly used limit pays the rest as cash
  G.s.orderDay = { day: S.today(), coins: 9, pts: 0 }; G.s.orders.n = 5; G.s.orders.list = []; G.s.orders.next = 0; sync(); G.s.orders.list[0].prog = G.s.orders.list[0].goal;
  const cs3 = G.s.cash; r = S.claimOrder(G.s.orders.list[0].id); assert.equal(r.coins, 1); assert.ok(r.capped && r.cash > 0); assert.ok(G.s.cash > cs3);
  // the boost
  fresh(); G.s.orders.n = 2; sync(); x = G.s.orders.list[0]; assert.equal(x.k, 2); x.prog = x.goal;
  assert.ok(!(G.s.boostUntil > now)); r = S.claimOrder(x.id); assert.ok(G.s.boostUntil > now && G.s.boostUntil <= now + ORDERS.list[2].boost * 60e3 + 2000); assert.equal(G.st.boost, D.BOOST.mult);
  assert.equal(r.mins, ORDERS.list[2].boost);
  // never Treats
  assert.equal(G.s.treats.got, 0);
}

// ---------- County Show points: 5 for each of the first 3 claims of a day ----------
{
  fresh(); G.s.show.season = 1; G.s.show.points = 0; G.s.orders.n = 0; const got = [];
  for (let i = 0; i < 5; i++) { G.s.orders.list = []; G.s.orders.next = 0; G.s.orders.n = 0; sync(); const x = G.s.orders.list[0]; x.prog = x.goal; const p = G.s.show.points; S.claimOrder(x.id); got.push(G.s.show.points - p); }
  assert.deepEqual(got, [5, 5, 5, 0, 0], 'Rosettes on 3 claims a day');
  assert.equal(G.s.orderDay.pts, 3);
  now += 24 * H; G.s.orders.list = []; G.s.orders.next = 0; G.s.orders.n = 0; sync(); const y = G.s.orders.list[0]; y.prog = y.goal; const p = G.s.show.points; S.claimOrder(y.id);
  assert.equal(G.s.show.points - p, 5, 'the next day again');
}

// ---------- save, sanitize, Reset, cloud ----------
{
  fresh(); sync(); now += 2 * H; sync(); eggs(7); G.s.orders.done = 2; now += 0;
  S.save(); S.load();
  assert.equal(G.s.orders.list.length, 2); assert.equal(G.s.orders.list[0].prog, 7); assert.equal(G.s.orders.done, 2);
  // a damaged list
  fresh(); G.s.orders = { n: 'x', next: NaN, list: [null, { id: 1, k: 99, goal: 5 }, { id: 2, k: 1, goal: -5, prog: 1e9, at: 'no' }, { id: 2, k: 1, goal: 10, prog: 3, at: now }, 7, { id: 3, k: 0, goal: 10, prog: 99, at: now }, { id: 4, k: 0, goal: 10, prog: 1, at: now }, { id: 5, k: 0, goal: 10, prog: 1, at: now }], done: -4, gone: 1e9 };
  G.s.orderDay = { day: 5, coins: 1e9, pts: -3 }; G.s.miles = [10, 15, 'x', 10, 30, 1000, null];
  S.save(); S.load();
  const o = G.s.orders; assert.ok(o.list.length <= ORDERS.max); assert.ok(o.list.every((x) => x.k >= 0 && x.k < ORDERS.list.length && x.goal >= 1 && x.prog <= x.goal && Number.isFinite(x.at)));
  assert.equal(new Set(o.list.map((x) => x.id)).size, o.list.length, 'no duplicate ids'); assert.ok(o.done === 0 && o.gone <= 99 && Number.isFinite(o.next) && o.n >= 0);
  assert.equal(G.s.orderDay.coins, ORDERS.coinsPerDay); assert.equal(G.s.orderDay.pts, 0); assert.equal(G.s.orderDay.day, '');
  assert.deepEqual(G.s.miles.filter((f) => f === 10 || f === 30), [10, 30]); assert.ok(G.s.miles.every((f) => D.MILESTONE_FARMS.includes(f)));
  // a save with no orders at all (an older game) gets them
  fresh(); delete G.s.orders; delete G.s.orderDay; delete G.s.miles; S.save(); S.load(); assert.equal(G.s.orders.list.length, 1); assert.deepEqual(G.s.miles, []);
  // Reset clears the orders and the milestones, and keeps what orders gave today
  fresh(); G.s.orders.done = 9; G.s.orderDay = { day: S.today(), coins: 6, pts: 2 }; G.s.miles = [10, 20]; S.recalc();
  S.resetSave(); assert.equal(G.s.orders.done, 0); assert.deepEqual(G.s.miles, []); assert.equal(G.s.orderDay.coins, 6, 'the daily limits cannot be got round with Reset'); assert.equal(G.st.mile, 0);
  // the cloud: the newer orders win, milestone farms from both phones, the higher daily numbers
  const a = { orders: { list: [{ id: 1 }], upd: 5 }, orderDay: { day: '2027-1-12', coins: 2, pts: 1 }, miles: [10] }, b = { orders: { list: [{ id: 9 }], upd: 9 }, orderDay: { day: '2027-1-12', coins: 6, pts: 0 }, miles: [20, 10] };
  let m = C.mergePurchases(a, b); assert.equal(m.orders.list[0].id, 9); assert.deepEqual(m.miles, [10, 20]); assert.deepEqual(m.orderDay, { day: '2027-1-12', coins: 6, pts: 1 });
  m = C.mergePurchases(b, a); assert.equal(m.orders.list[0].id, 9);
  assert.equal(C.mergeOrders(a.orders, undefined), a.orders); assert.equal(C.mergeOrders(undefined, b.orders), b.orders);
  assert.equal(C.mergeOrderDay({ day: '2027-1-12', coins: 1, pts: 1 }, { day: '2027-1-13', coins: 0, pts: 0 }).day, '2027-1-13');
}

// ---------- milestone farms ----------
{
  assert.deepEqual(D.MILESTONE_FARMS, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  assert.equal(D.milestoneCoins(10), 15); assert.equal(D.milestoneCoins(100), 60);
  const total = D.MILESTONE_FARMS.reduce((a, f) => a + D.milestoneCoins(f), 0); assert.equal(total, 375);
  const toFarm = (n) => { G.s.farms = n - 2; G.s.cash = 1e60; S.recalc(); events.length = 0; assert.ok(S.buyFarm()); return events.find(([t]) => t === 'newfarm')[1]; };
  fresh(); G.s.ach = {};
  let d = toFarm(9); assert.equal(d.mile, null, 'farm 9 is not a milestone');
  const v0 = G.st.valueMult / G.st.farmMult; const c0 = G.s.coins;
  d = toFarm(10); assert.equal(G.s.farms, 9);
  assert.ok(d.mile && d.mile.first && d.mile.farm === 10 && d.mile.coins === 15, 'farm 10 is the first milestone');
  assert.equal(G.s.coins - c0, d.coins + 15, 'the coins are paid on top of the farm coins'); assert.deepEqual(G.s.miles, [10]);
  assert.ok(Math.abs(G.st.mile - 0.01) < 1e-12); assert.ok(Math.abs(G.st.valueMult / G.st.farmMult / v0 - 1.01) < 1e-9, '+1% egg value at once');
  d = toFarm(11); assert.equal(d.mile, null);
  // the celebration event carries what main.js shows
  d = toFarm(20); assert.equal(d.mile.coins, 20); assert.deepEqual(G.s.miles, [10, 20]); assert.ok(Math.abs(G.st.mile - 0.02) < 1e-12);
  // farm 100 is a milestone too, and the New Generation after it
  fresh(); G.s.miles = D.MILESTONE_FARMS.filter((f) => f < 100); G.s.farms = 98; G.s.cash = 1e80; S.recalc(); S.buyFarm();
  assert.equal(G.s.farms, 99); assert.equal(G.s.miles.length, 10); assert.ok(Math.abs(G.st.mile - 0.1) < 1e-12);
  assert.ok(S.genReady()); const coins = G.s.coins; assert.ok(S.startGeneration());
  assert.equal(G.s.gen, 2); assert.equal(G.s.miles.length, 10, 'the trophies and the bonus stay through a New Generation'); assert.ok(Math.abs(G.st.mile - 0.1) < 1e-12);
  // the second run walks past them again without a second payment
  const before = G.s.coins; d = toFarm(10); assert.ok(d.mile && !d.mile.first && d.mile.coins === 0, 'generation 2: the celebration is not repeated and nothing is paid again');
  assert.equal(G.s.coins - before, d.coins, 'only the normal farm coins'); assert.equal(G.s.miles.length, 10);
  // old saves: what they have already passed is earned on load
  fresh(); G.s.farms = 24; G.s.miles = []; S.save(); S.load();
  assert.deepEqual(G.s.miles, [10, 20]); assert.deepEqual(G.milesLate, [10, 20]); assert.ok(Math.abs(G.st.mile - 0.02) < 1e-12);
  const cn = G.s.coins; S.save(); S.load(); assert.equal(G.s.coins, cn, 'only once'); assert.deepEqual(G.milesLate, []);
  fresh(); G.s.gen = 2; G.s.farms = 0; G.s.miles = []; S.save(); S.load(); assert.equal(G.s.miles.length, 10, 'generation 2 has been past all of them');
  fresh(); G.s.farms = 5; S.save(); S.load(); assert.deepEqual(G.s.miles, []);
  // on the Collective farm the bonus is off (every group plays on the same terms), and the farm numbers there are not the player's own
  fresh(); G.s.miles = [10, 20]; S.recalc(); const own = G.st.valueMult;
  G.s.co = { active: true, group: { members: [] }, other: { cash: 0, coops: G.s.coops.map((x) => ({ ...x })), hu: {}, farms: 24, sel: 0 }, week: 1, eggs: 0 }; S.recalc();
  assert.equal(G.st.mile, 0); assert.equal(S.mainFarms(), 24); assert.deepEqual(S.grantMilestones(), []);
  // merging: reached on either phone
}

console.log('orders and milestones OK');
