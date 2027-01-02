// Playtest bots for different kinds of players, over simulated days with real offline time (ported from Spudillion).
// Usage: node test/playtest.mjs [days=14] [profile|all] [aligned]
// aligned: the run starts on Monday 4 Jan 2027 00:00 AEST (the first day of County Show season 1), so the season tiers line up with 28-day seasons.
// Env NOGEN=1: the bots stop at farm 100 (the game before New Generations); otherwise they start a New Generation
// as soon as it is available and spend their Golden Feathers in the Generation tree, and the report adds a table per generation.
// Env NOORDERS=1: the bots leave the Bakery orders alone (they are optional; by default every bot claims a finished order at once).
// Env NOSHOW=1: the bots do not open the daily gift, play the pet games or claim County Show rewards (the game as the old playtest saw it).
// Prints, per profile: when key moments happen, progress by day, and "stalls" (time in a session with
// nothing affordable to buy, which is where players get bored).
const RealDate = Date;
let simNow = new RealDate(2027, 0, 10, 8, 0, 0).getTime();
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(simNow); }
  static now() { return simNow; }
};

const D = await import('../js/data.js');
const S = await import('../js/state.js');
const { G } = S;

const DAYS = Number(process.argv[2] || 14);
// (experiments) ALLBREEDS=k: every breed is owned from farm 30 and every breed bonus is multiplied by k
const ALLBREEDS = Number(process.env.ALLBREEDS || 0);
if (ALLBREEDS > 1) for (const st of D.BREEDS.sets) { st.per *= ALLBREEDS; st.bonus *= ALLBREEDS; }
// (experiments) GENMULT=x: the egg cash multiplier per generation (data.js GEN.mult)
if (process.env.GENMULT) D.GEN.mult = Number(process.env.GENMULT);
if (process.env.ORDERSHARE) D.ORDERS.paceWeight = Number(process.env.ORDERSHARE);
if (process.env.ORDERSCALE) for (const t of D.ORDERS.list) { if (t.cash) t.cash *= Number(process.env.ORDERSCALE); if (t.boost) t.boost *= Number(process.env.ORDERSCALE); }   // (experiments) scales the cash and boost rewards of orders
if (process.env.ORDERPTS) D.ORDERS.showPts = Number(process.env.ORDERPTS);
if (process.env.ORDERCOINS) D.ORDERS.coinsPerDay = Number(process.env.ORDERCOINS);
if (process.env.GENCOIN) D.GEN.coinShare = Number(process.env.GENCOIN);
const NOPERKS = !!process.env.NOPERKS;
const only = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3] : '';
const ALIGNED = process.argv[4] === 'aligned';
const SHOWBOT = !process.env.NOSHOW;
const GENBOT = !process.env.NOGEN;
const ORDERBOT = !process.env.NOORDERS && !!S.claimOrder;   // (the old game has no orders)
const DAYMS = 86400e3, ALIGN0 = Date.UTC(2027, 0, 3, 14, 0, 0);   // Monday 4 Jan 2027 00:00 AEST
const dayStartMs = (day) => (ALIGNED ? ALIGN0 + day * DAYMS : new RealDate(2027, 0, 10 + day, 0, 0, 0).getTime());

// sessions: [hour of day, minutes]. react: seconds before tapping a ready farmhouse. tapsPerSec: coop taps a second
// (on the coop with the most eggs). moveDelay: seconds to notice a full coop. shop: 'random' | 'cheapest' | 'smart'; shopEvery: seconds
// between visits to the panels. farmAt: buys the next farm once it costs at most this share of what they have.
const PROFILES = {
  casual:   { sessions: [[8, 3], [13, 4], [20, 5]], react: 2, tapsPerSec: 0.6, houseTaps: 0.5, moveDelay: 8, shop: 'random', shopEvery: 45, skills: true, dailies: true, minis: 0.5 },
  regular:  { sessions: [[7, 10], [12, 15], [18, 10], [21, 20]], react: 0.8, tapsPerSec: 1, houseTaps: 1, moveDelay: 3, shop: 'cheapest', shopEvery: 20, skills: true, dailies: true, minis: 3 },
  hardcore: { sessions: [[7, 30], [10, 3], [12, 20], [15, 3], [19, 90], [23, 3]], react: 0.2, tapsPerSec: 2, houseTaps: 3, moveDelay: 0.5, shop: 'smart', shopEvery: 5, skills: true, dailies: true, minis: 5 },
  // the same three short sessions as casual, but a buyer who takes the cheapest upgrade (a casual player who follows the game's hints)
  'casual-sensible': { sessions: [[8, 3], [13, 4], [20, 5]], react: 2, tapsPerSec: 0.6, houseTaps: 0.5, moveDelay: 8, shop: 'cheapest', shopEvery: 45, skills: true, dailies: true, minis: 0.5 },
  'hardcore-no-house-taps': { sessions: [[7, 30], [10, 3], [12, 20], [15, 3], [19, 90], [23, 3]], react: 0.2, tapsPerSec: 2, houseTaps: 0, moveDelay: 0.5, shop: 'smart', shopEvery: 5, skills: true, dailies: true, minis: 5 },
  'regular-pro': { sessions: [[7, 10], [12, 15], [18, 10], [21, 20]], react: 0.8, tapsPerSec: 1, houseTaps: 1, moveDelay: 3, shop: 'cheapest', shopEvery: 20, skills: true, dailies: true, pro: true, minis: 3 },
  'regular-buys-boosts': { sessions: [[7, 10], [12, 15], [18, 10], [21, 20]], react: 0.8, tapsPerSec: 1, houseTaps: 1, moveDelay: 3, shop: 'cheapest', shopEvery: 20, skills: true, dailies: true, boosts: true, minis: 3 },
  idler:    { sessions: [[8, 2], [20, 2]], react: 4, tapsPerSec: 0.2, houseTaps: 0, moveDelay: 20, shop: 'cheapest', shopEvery: 30, skills: true, dailies: false },
  'idler-pro': { sessions: [[8, 2], [20, 2]], react: 4, tapsPerSec: 0.2, houseTaps: 0, moveDelay: 20, shop: 'cheapest', shopEvery: 30, skills: true, dailies: false, pro: true },
};

const fmt = (n) => (n >= 1e6 ? n.toExponential(2) : Math.round(n).toLocaleString('en'));

function shopOptions() {
  const s = G.s, out = [];
  if (S.ownedCount() < D.MAX_COOPS) out.push({ kind: 'coop', cost: S.nextCoopCost() });
  for (const u of D.HOUSE_UPG) {
    const l = s.hu[u.id] || 0;
    if (l >= u.max) continue;
    if (u.id === 'collector' && !s.hu.autocollect) continue;
    out.push({ kind: 'house', id: u.id, cost: S.houseUpgradeCost(u, l) });
  }
  s.coops.forEach((c, i) => {
    if (!c.own) return;
    for (const u of D.COOP_UPG) if (c[u.id] < u.max) out.push({ kind: 'coopupg', coop: i, id: u.id, cost: S.coopUpgradeCost(u.id, i, c[u.id]) });
  });
  return out;
}
const buyOne = (o) => (o.kind === 'coop' ? S.buyCoop() : o.kind === 'house' ? S.buyHouseUpgrade(o.id) : S.buyCoopUpgrade(o.coop, o.id));

// "smart": value = gain in cash/sec (counting room for more chickens) per cash spent, tried on a copy of the save
const worth = () => G.st.cashRate + G.st.coop.reduce((a, q, i) => a + (G.s.coops[i].own ? (q.cap - G.s.coops[i].chickens) * q.value / q.interval * 0.5 : 0), 0);
function score(o) {
  const before = worth();
  const snap = JSON.stringify(G.s);
  if (!buyOne(o)) return -1;
  S.recalc();
  let gain = worth() - before;
  if (o.kind === 'coop') gain += before * 0.5;                      // a new coop is room to grow
  if (o.id === 'autohatch' || o.id === 'autocollect') gain += before * 0.8; // automation is worth a lot
  G.s = JSON.parse(snap); S.recalc();
  return gain / o.cost;
}

// Generation tree: what a bot values (relative weight per Golden Feather), buying the best value for the price and saving up when it is not affordable yet
const PERK_WEIGHT = { hatchery: 3, land: 2, coops: 1.5, yolk: 2, fox: 0.3, show: 0.3, gild: 0.1 };
let spentFeathers = 0;
function genShop() {
  let n = 0;
  for (let k = 0; k < 100; k++) {
    const opts = D.GEN_PERKS.map((p) => S.genPerkState(p.id)).filter((x) => !x.maxed).sort((a, b) => PERK_WEIGHT[b.p.id] / b.cost - PERK_WEIGHT[a.p.id] / a.cost);
    if (!opts.length || opts[0].cost > G.s.feathers) break;
    spentFeathers += opts[0].cost;
    if (!S.buyGenPerk(opts[0].p.id)) break;
    n++;
  }
  return n;
}
function shopVisit(p, rnd) {
  let bought = 0;
  for (let k = 0; k < 200; k++) {
    const opts = shopOptions().filter((o) => o.cost <= G.s.cash);
    if (!opts.length) break;
    let pick;
    if (p.shop === 'random') { if (rnd() < 0.3) break; pick = opts[Math.floor(rnd() * opts.length)]; }
    else if (p.shop === 'cheapest') pick = opts.sort((a, b) => a.cost - b.cost)[0];
    else { const sc = opts.map((o) => [score(o), o]).sort((a, b) => b[0] - a[0]); if (!(sc[0][0] > 0)) break; pick = sc[0][1]; }
    if (!buyOne(pick)) break;
    bought++;
  }
  if (p.skills) for (let k = 0; k < 50; k++) {
    const avail = D.SKILLS.map((sk) => ({ sk, st: S.skillState(sk.id) })).filter((x) => x.st.unlocked && !x.st.maxed && x.st.cost <= G.s.coins);
    if (!avail.length) break;
    avail.sort((a, b) => a.st.cost - b.st.cost);
    if (!avail.some((x) => S.buySkill(x.sk.id))) break;
    bought++;
  }
  return bought;
}

function play(name, p) {
  let seed = Number(process.env.SEED || 12345);   // SEED=n: another run of the random choices (docs/RETENTION-REVIEW.md section 9 uses seeds 1-8)
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  Math.random = rnd;
  simNow = dayStartMs(0);
  G.s = S.newState(); G.hatchCd = 0; G.collectT = 0; G.alerted = -1; S.recalc();
  G.s.lastSeen = simNow;
  G.s.tut = 99;   // (the bots skip the guided start; Bakery orders come once it is done)
  if (p.pro) S.grantPro();
  let boostsUsed = 0;
  spentFeathers = 0;
  const gens = [], genStart = { day: 0, played: 0, earned: 0, stall: 0, reached: null };
  const ev = {}; const mark = (k, played) => { if (!(k in ev)) ev[k] = played; };
  const daily = [];
  let genStall = 0, hints = 0, hintFarm = -1, idle = 0, idleT = 0, taps = 0, played = 0, maxStall = 0, stallAt = '', coinsDaily = 0, coinsGold = 0, offlineCash = 0, fullTime = 0;
  const dt = 0.1;
  let firstBreedFarm = 0;
  const tiers = [], breedDay = {}, ch0 = { v: 0 }, rebuilds = [];
  const ordSeen = new Map(), ordMins = [], ordDay = Array(DAYS).fill(0), ordCoins = { n: 0 }, miles = [];
  let minisToday = 0;
  for (let day = 0; day < DAYS; day++) {
    minisToday = 0;
    for (const [hour, mins] of p.sessions) {
      const start = dayStartMs(day) + hour * 3600e3;
      simNow = start;
      const off = S.applyOffline(simNow);
      if (off) offlineCash += off.cash;
      S.ensureDaily();
      S.showSync();
      if (ALLBREEDS && G.s.farms >= D.BREEDS.startFarms) { for (const id of D.BREED_IDS) G.s.breeds[id] = 1; S.recalc(); }
      if (SHOWBOT) {
        if (S.calReady()) S.claimCal();
        if (!G.s.look.pet || G.s.look.pet === 'none') { if (S.owns('pet', 'kitten')) { G.s.look.pet = 'kitten'; S.recalc(); } }
        // pet games for the day (the first session of the day): each bot picks any of the three at random (the bots' seeded Math.random)
        if (p.minis && G.s.look.pet === 'kitten') while (S.petGamesLeft() > 0 && minisToday < (p.minis >= 1 ? p.minis : day % 2 === 0 ? 1 : 0)) { S.awardPetXp('done', 1500, D.MINI_IDS[Math.floor(Math.random() * D.MINI_IDS.length)]); minisToday++; }
      }
      if (p.boosts && G.s.coins >= 15 && S.buyCoinBoost('rush') && S.useCoinBoost('rush', simNow)) boostsUsed++;
      let houseT = 0, readyFor = 0, fullFor = 0, collectT = 0, shopT = 0, lastBuyT = 0;
      for (let t = 0; t < mins * 60; t += dt) {
        simNow = start + t * 1000;
        // farmhouse: tap when ready (after a reaction time); a full coop is noticed after moveDelay
        if (S.coopFull(G.s.sel)) {
          fullFor += dt; fullTime += dt;
          if (fullFor >= p.moveDelay) { const n = S.nextOpenCoop(); if (n >= 0) S.selectCoop(n); fullFor = 0; }
        } else fullFor = 0;
        if (!G.st.autoHatch && G.hatchCd <= 0) { readyFor += dt; if (readyFor >= p.react) { S.tapHouse(); readyFor = 0; } }
        else if (p.houseTaps && G.hatchCd > 0 && !S.coopFull(G.s.sel)) { houseT += p.houseTaps * dt; while (houseT >= 1) { houseT--; S.tapHouse(); } }
        // coops: the player taps the one with the most eggs, a few times a second at most
        collectT += p.tapsPerSec * dt;
        while (collectT >= 1) {
          collectT--;
          let best = -1;
          G.s.coops.forEach((c, i) => { if (c.own && c.eggs >= 1 && (best < 0 || c.eggs > G.s.coops[best].eggs)) best = i; });
          if (best < 0) break;
          const r = S.tapCoop(best); taps++; if (r.golden) coinsGold += r.golden;
        }
        S.tick(dt);
        shopT += dt;
        if (shopT >= p.shopEvery) {
          shopT = 0;
          // a new farm once it is affordable and the bot has run out of good buys on this one
          if (S.canBuyFarm() && G.s.farms < D.BUYABLE_FARMS && (t - lastBuyT >= 60 || shopOptions().every((o) => o.cost > G.s.cash))) {
            // rebuild taps: what it takes to get back what the farm had (its coops and both automations): 2 taps a coop (button + Yes), and the House tab + 1 tap each for the automation
            const pre = { coops: S.ownedCount(), ah: G.st.autoHatch, ac: G.st.autoCollect };
            S.buyFarm(); lastBuyT = t;
            const lostAuto = (pre.ah && !G.st.autoHatch ? 1 : 0) + (pre.ac && !G.st.autoCollect ? 1 : 0);
            if (G.s.gen === 1) rebuilds.push({ farm: G.s.farms + 1, taps: 2 * Math.max(0, pre.coops - S.ownedCount()) + (lostAuto ? 1 + lostAuto : 0) });
          }
          if (shopVisit(p, rnd) > 0) lastBuyT = t;
          // farm 100 is the end of the game: nothing left to save for, so it isn't a wait
          else if (G.s.farms < D.BUYABLE_FARMS && t - lastBuyT > maxStall) { maxStall = t - lastBuyT; stallAt = `day ${day + 1}, ${hour}:00 session, farm ${G.s.farms + 1}${G.s.gen > 1 ? ` (gen ${G.s.gen})` : ''}`; }
          if (G.s.farms < D.BUYABLE_FARMS && t - lastBuyT > genStall) genStall = t - lastBuyT;
          if (GENBOT && S.genReady()) {   // farm 100 is done: the next generation starts, and the Golden Feathers are spent
            gens.push({ gen: G.s.gen, day: day + 1, hrs: played / 3600, stall: genStall / 60 });
            S.startGeneration(); genStall = 0; lastBuyT = t; shopT = 0;
            const earned = G.s.feathers + spentFeathers; gens[gens.length - 1].feathers = earned - genStart.earned; genStart.earned = earned;
          }
          if (GENBOT && !NOPERKS && genShop() > 0) lastBuyT = t;
        }
        // the game's "Saving up?" hint: 3 minutes with nothing to buy, once per farm
        idleT += dt;
        if (idleT >= 1) { idleT = 0; idle = S.canBuyAnything() ? 0 : idle + 1; if (idle >= 180 && hintFarm !== G.s.farms) { hintFarm = G.s.farms; hints++; } }
        if (ORDERBOT && G.s.orders) {
          for (const x of G.s.orders.list) if (!ordSeen.has(x.id)) ordSeen.set(x.id, played);
          for (const x of [...G.s.orders.list]) if (S.orderDone(x)) { const tpl = D.ORDERS.list[x.k], r = S.claimOrder(x.id); if (r) { ordDay[day]++; ordMins.push({ size: tpl.size, min: (played - ordSeen.get(x.id)) / 60 }); ordCoins.n += r.coins; } }
        }
        if (p.dailies) G.s.daily.tasks.forEach((_, i) => { const r = S.claimDaily(i); if (r) coinsDaily += r; });
        played += dt;
        G.s.playTime = played;   // (the game counts it in main.js)
        if (S.owns('pet', 'kitten')) mark('first pet (kitten)', played);
        if (S.ownedCount() >= 2) mark('coop 2', played);
        if (S.ownedCount() >= 6) mark('all 6 coops', played);
        if (G.st.autoHatch) mark('Auto Hatchery', played);
        if (G.st.autoCollect) mark('Egg Collector', played);
        if (Object.keys(G.s.skills).length) mark('first skill', played);
        for (const f of [1, 2, 3, 5, 10, 20, 30, 50, 99]) if (G.s.farms >= f && G.s.gen === 1) mark(`farm ${f + 1}`, played);
        if (G.s.miles && G.s.miles.length > miles.length) miles.push([G.s.miles[G.s.miles.length - 1], day + 1]);
      }
      if (process.env.STALLDBG) console.log(`day ${day + 1} ${hour}:00 ${mins}min farm ${G.s.farms + 1} buy-gap ${((mins * 60 - lastBuyT) / 60).toFixed(0)}min cash ${fmt(G.s.cash)} nextFarm ${fmt(S.nextFarmCost())} rate ${fmt(G.st.cashRate)}/s`);
      G.s.lastSeen = simNow;
      if (SHOWBOT) S.showClaimAll();   // the player opens the County Show after a session
    }
    { const n = S.breedsOwned().length; for (const k of [1, 6, 12, 18, 24]) if (n >= k && !(k in breedDay)) { breedDay[k] = day + 1; if (k === 1) firstBreedFarm = G.s.farms + 1; } }
    tiers.push(G.s.show.season >= 1 ? [G.s.show.season, S.showTier(), G.s.show.points] : [0, 0, 0]);
    daily.push({ day: day + 1, gen: G.s.gen, farms: G.s.farms, total: G.s.total, coins: G.s.coins, skills: S.skillLevels(), played: played / 60, rate: G.st.cashRate });
  }
  const hrs = (s) => (s < 3600 ? `${(s / 60).toFixed(1)} min` : `${(s / 3600).toFixed(1)} h`) + ' played';
  console.log(`\n=== ${name}: ${p.sessions.length} sessions/day, ${p.sessions.reduce((a, s) => a + s[1], 0)} min/day, ${p.shop} buyer ===`);
  for (const [k, v] of Object.entries(ev)) console.log(`  ${k.padEnd(14)} ${hrs(v)}`);
  console.log('  day  farm  eggs collected  cash/s     skill lvls  coins  hours played');
  for (const d of daily) if ([1, 2, 3, 5, 7, 10, 14, 21, 30].includes(d.day) || d.day === DAYS)
    console.log(`  ${String(d.day).padStart(3)}  ${String(d.farms + 1).padStart(4)}  ${fmt(d.total).padStart(14)}  ${fmt(d.rate).padStart(9)}  ${String(d.skills).padStart(10)}  ${String(Math.round(d.coins)).padStart(5)}  ${(d.played / 60).toFixed(1).padStart(5)}${d.gen > 1 ? `  gen ${d.gen}` : ''}`);
  if (gens.length || GENBOT) {
    gens.push({ gen: G.s.gen, open: true, farm: G.s.farms + 1, day: DAYS, hrs: played / 3600, stall: genStall / 60 });
    console.log('  generations (the day and hours played when farm 100 was reached, the longest wait in that run, Golden Feathers earned by the end of it):');
    gens.forEach((g, i) => {
      const run = g.hrs - (i ? gens[i - 1].hrs : 0), run1 = gens[0].open ? run : gens[0].hrs;
      console.log(g.open ? `    gen ${g.gen}: unfinished, farm ${g.farm} after ${DAYS} days (${run.toFixed(1)} h played this run), longest wait so far ${g.stall.toFixed(1)} min`
        : `    gen ${g.gen}: farm 100 on day ${g.day} (${g.hrs.toFixed(1)} h played in all; this run ${run.toFixed(1)} h = ${(run / run1 * 100).toFixed(0)}% of run 1), longest wait ${g.stall.toFixed(1)} min, feathers ${g.feathers}`);
    });
    const perks = D.GEN_PERKS.map((q) => `${q.id} ${S.genPerk(q.id)}/${q.max}`).join(', ');
    console.log(`  Generation tree: ${perks}; feathers unspent ${G.s.feathers}`);
  }
  console.log(`  skill tree: ${S.skillLevels()}/${D.SKILLS.filter((s) => isFinite(s.max)).reduce((a, s) => a + s.max, 0)} levels; achievements ${Object.keys(G.s.ach).length}/${D.ACHIEVEMENTS.length}`);
  console.log(`  Legend levels: ${['g_val', 'g_lay', 'g_farm', 'g_coin'].map((k) => G.s.skills[k] || 0).join('/')}; Cash Rushes used: ${boostsUsed}; Pro: ${S.ownsPro() ? 'yes' : 'no'}`);
  console.log(`  coop taps: ${fmt(taps)}; golden egg chance at the end ${(G.st.goldenChance * 100).toFixed(1)}%`);
  console.log(`  coins: ${coinsGold} from golden eggs, ${coinsDaily} from dailies. Time with the chosen coop full: ${(fullTime / 60).toFixed(1)} min.`);
  console.log(`  "Saving up?" hints shown: ${hints}`);
  if (ORDERBOT && G.s.orders) {
    const tot = ordDay.reduce((a, b) => a + b, 0), md = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0), q = (a, f) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))] : 0);
    const m1 = ordMins.filter((o) => o.size === 1).map((o) => o.min), all = ordMins.map((o) => o.min);
    console.log(`  Bakery orders: ${tot} claimed in ${DAYS} days = ${(tot / DAYS).toFixed(2)} a day (by day: ${ordDay.slice(0, 14).join(' ')}${DAYS > 14 ? ' ...' : ''}); play minutes from arrival to done: median ${md(all).toFixed(1)}, 10%-90% ${q(all, 0.1).toFixed(1)}-${q(all, 0.9).toFixed(1)}; size 1 orders median ${md(m1).toFixed(1)} (${m1.length}); order coins ${ordCoins.n}; gone unseen ${G.s.orders.gone}; expired-unfinished waiting ${G.s.orders.list.length}`);
  }
  if (miles.length) console.log(`  Milestone farms (farm: day reached): ${miles.map(([f, d]) => `${f}: ${d}`).join(', ')}; egg value +${((G.st.mile || 0) * 100).toFixed(0)}%`);
  { const from = D.REBUILD ? D.REBUILD.fromFarm : 15, late = rebuilds.filter((r) => r.farm >= from).map((r) => r.taps), early = rebuilds.filter((r) => r.farm < from).map((r) => r.taps);
    const md = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : '-');
    console.log(`  rebuild taps after buying a farm (coops 2 taps each, automation 1 + House tab): farms 2-14: ${early.length} farms, median ${md(early)}, max ${early.length ? Math.max(...early) : '-'}; from farm ${from}: ${late.length} farms, median ${md(late)}, max ${late.length ? Math.max(...late) : '-'}`); }
  { const j = G.s.journey; if (j) console.log(`  farming story (minutes played): ${JSON.stringify(Object.fromEntries(Object.entries(j.at).map(([k, v]) => [k, Math.round(v / 6) / 10])))}; returns ${j.returns}, offline claims ${j.offline}`); }
  console.log(`  longest wait with nothing to buy: ${(maxStall / 60).toFixed(1)} min (${stallAt}). Offline cash: ${fmt(offlineCash)}`);
  const nb = S.breedsOwned().length;
  console.log(`  Heritage Breeds: ${nb}/24 at the end; ${Object.entries(breedDay).map(([k, d]) => `${k} by day ${d}${k === '1' ? ` (farm ${firstBreedFarm})` : ''}`).join(', ') || 'none yet'}; hatched ${fmt(G.s.hatched)}; breed bonuses: ${Object.entries(G.st.breed).filter(([, v]) => v).map(([k, v]) => `${k} +${(v * 100).toFixed(1)}%`).join(', ') || 'none'}`);
  // County Show: the tier (of 30) at the end of each day in the list, per season
  const fmtT = (d) => { const t = tiers[d - 1]; return t ? `d${d}: s${t[0]} tier ${t[1]} (${fmt(t[2])})` : ''; };
  console.log(`  County Show: ${[7, 14, 21, 28, DAYS].filter((d, i, a) => d <= DAYS && a.indexOf(d) === i).map(fmtT).join(' | ')}`);
  const first30 = tiers.findIndex((t) => t[1] >= 30);
  console.log(`  County Show: tier 30 ${first30 >= 0 ? `reached on day ${first30 + 1}` : 'not reached'}; season 1 ends with tier ${(tiers.filter((t) => t[0] === (tiers[0] || [0])[0]).slice(-1)[0] || [0, 0])[1]}`);
  return { name, ev, daily, maxStall, tiers };
}

for (const [name, p] of Object.entries(PROFILES)) if (!only || only === name) play(name, p);
