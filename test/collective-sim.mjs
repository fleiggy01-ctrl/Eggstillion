// Collective week bots: each player farms their own farm for PREP days (for skills), then joins a Collective
// and plays its farm for the 6 farming days of a week (Sunday is collection day). Prints eggs collected on the Collective farm by day and the level reached.
// Usage: node test/collective-sim.mjs [prepDays=10] [profile] [dnaPicks=0]
// (based on the playtest bots), over simulated days with real offline time (ported from Spudillion).
// Usage: node test/playtest.mjs [days=14] [profile]
// Prints, per profile: when key moments happen, progress by day, and "stalls" (time in a session with
// nothing affordable to buy, which is where players get bored).
const RealDate = Date;
let simNow = new RealDate(2027, 0, 10, 8, 0, 0).getTime();
globalThis.Date = class extends RealDate {
  constructor(...a) { if (a.length) super(...a); else super(simNow); }
  static now() { return simNow; }
};

const D = await import('../js/data.js');
const C = await import('../js/collective.js');
const S = await import('../js/state.js');
const { G } = S;

const PREP = Number(process.argv[2] || 10), DAYS = PREP + D.CO.playDays, DNA_PICKS = Number(process.argv[4] || 0);
const only = process.argv[3];

// sessions: [hour of day, minutes]. react: seconds before tapping a ready farmhouse. tapsPerSec: coop taps a second
// (on the coop with the most eggs). moveDelay: seconds to notice a full coop. shop: 'random' | 'cheapest' | 'smart'; shopEvery: seconds
// between visits to the panels. farmAt: buys the next farm once it costs at most this share of what they have.
const PROFILES = {
  casual:   { sessions: [[8, 3], [13, 4], [20, 5]], react: 2, tapsPerSec: 0.6, houseTaps: 0.5, moveDelay: 8, shop: 'random', shopEvery: 45, skills: true, dailies: true },
  regular:  { sessions: [[7, 10], [12, 15], [18, 10], [21, 20]], react: 0.8, tapsPerSec: 1, houseTaps: 1, moveDelay: 3, shop: 'cheapest', shopEvery: 20, skills: true, dailies: true },
  hardcore: { sessions: [[7, 30], [10, 3], [12, 20], [15, 3], [19, 90], [23, 3]], react: 0.2, tapsPerSec: 2, houseTaps: 3, moveDelay: 0.5, shop: 'smart', shopEvery: 5, skills: true, dailies: true },
  'hardcore-no-house-taps': { sessions: [[7, 30], [10, 3], [12, 20], [15, 3], [19, 90], [23, 3]], react: 0.2, tapsPerSec: 2, houseTaps: 0, moveDelay: 0.5, shop: 'smart', shopEvery: 5, skills: true, dailies: true },
  'regular-pro': { sessions: [[7, 10], [12, 15], [18, 10], [21, 20]], react: 0.8, tapsPerSec: 1, houseTaps: 1, moveDelay: 3, shop: 'cheapest', shopEvery: 20, skills: true, dailies: true, pro: true },
  'regular-buys-boosts': { sessions: [[7, 10], [12, 15], [18, 10], [21, 20]], react: 0.8, tapsPerSec: 1, houseTaps: 1, moveDelay: 3, shop: 'cheapest', shopEvery: 20, skills: true, dailies: true, boosts: true },
  'casual-cheapest': { sessions: [[8, 3], [13, 4], [20, 5]], react: 2, tapsPerSec: 0.6, houseTaps: 0.5, moveDelay: 8, shop: 'cheapest', shopEvery: 45, skills: true, dailies: true },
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
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  Math.random = rnd;
  simNow = new RealDate(2027, 0, 10, 0, 0, 0).getTime();
  G.s = S.newState(); G.hatchCd = 0; G.collectT = 0; G.alerted = -1; S.recalc();
  G.s.lastSeen = simNow;
  if (p.pro) S.grantPro();
  let boostsUsed = 0;
  const ev = {}; const mark = (k, played) => { if (!(k in ev)) ev[k] = played; };
  const daily = [];
  let hints = 0, hintFarm = -1, idle = 0, idleT = 0, taps = 0, played = 0, maxStall = 0, stallAt = '', coinsDaily = 0, coinsGold = 0, offlineCash = 0, fullTime = 0;
  const dt = 0.1;
  const coDays = []; let mainSkills = 0;
  for (let day = 0; day < DAYS; day++) {
    if (day === PREP) {
      if (G.s.farms < D.CO.unlockFarms) G.s.farms = D.CO.unlockFarms;   // reach farm 5 for the test if they have not yet
      for (const k of D.DNA) G.s.dna[k.id] = Math.min(D.DNA_MAX, DNA_PICKS);
      simNow = new RealDate(2027, 0, 10 + day, 0, 0, 0).getTime(); G.s.lastSeen = simNow;
      C.joinCollective(simNow); C.coSwap(simNow);
      G.s.co.week = D.weekOf(simNow) + 1;   // the sim plays six whole days from here: keep the farm open for all of them
      mainSkills = S.skillLevels();
    }
    for (const [hour, mins] of p.sessions) {
      const start = new RealDate(2027, 0, 10 + day, hour, 0, 0).getTime();
      simNow = start;
      const off = S.applyOffline(simNow);
      if (off) offlineCash += off.cash;
      S.ensureDaily();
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
          if (S.canBuyFarm() && G.s.farms < D.BUYABLE_FARMS && (t - lastBuyT >= 60 || shopOptions().every((o) => o.cost > G.s.cash))) { S.buyFarm(); lastBuyT = t; }
          if (shopVisit(p, rnd) > 0) lastBuyT = t;
          else if (t - lastBuyT > maxStall) { maxStall = t - lastBuyT; stallAt = `day ${day + 1}, ${hour}:00 session, farm ${G.s.farms + 1}`; }
        }
        // the game's "Saving up?" hint: 3 minutes with nothing to buy, once per farm
        idleT += dt;
        if (idleT >= 1) { idleT = 0; idle = S.canBuyAnything() ? 0 : idle + 1; if (idle >= 180 && hintFarm !== G.s.farms) { hintFarm = G.s.farms; hints++; } }
        if (p.dailies) G.s.daily.tasks.forEach((_, i) => { const r = S.claimDaily(i); if (r) coinsDaily += r; });
        played += dt;
        if (S.ownedCount() >= 2) mark('coop 2', played);
        if (S.ownedCount() >= 6) mark('all 6 coops', played);
        if (G.st.autoHatch) mark('Auto Hatchery', played);
        if (G.st.autoCollect) mark('Egg Collector', played);
        if (Object.keys(G.s.skills).length) mark('first skill', played);
        for (const f of [1, 2, 3, 5, 10, 20, 30, 50, 99]) if (G.s.farms >= f) mark(`farm ${f + 1}`, played);
      }
      G.s.lastSeen = simNow;
    }
    if (day >= PREP) coDays.push({ eggs: G.s.co.eggs, level: G.s.farms + 1 });
    daily.push({ day: day + 1, farms: G.s.farms, total: G.s.total, coins: G.s.coins, skills: S.skillLevels(), played: played / 60, rate: G.st.cashRate });
  }
  const fin = coDays[coDays.length - 1];
  console.log(`${name.padEnd(22)} skills ${String(mainSkills).padStart(3)}  week eggs ${fmt(fin.eggs).padStart(9)}  level ${String(fin.level).padStart(3)}  by day: ${coDays.map((d) => (d.eggs / fin.eggs).toFixed(3)).join(' ')}  levels: ${coDays.map((d) => d.level).join(' ')}`);
  RESULTS[name] = fin.eggs;
  return { name, ev, daily, maxStall };
}

const RESULTS = {};
for (const [name, p] of Object.entries(PROFILES)) if (!only || only === name) play(name, p);
if (RESULTS.casual) console.log(`target ${fmt(D.CO.target)}: 4 casual ${(4 * RESULTS.casual / D.CO.target * 100).toFixed(0)}%, 5 casual ${(5 * RESULTS.casual / D.CO.target * 100).toFixed(0)}%, 6 casual ${(6 * RESULTS.casual / D.CO.target * 100).toFixed(0)}%`);
const sc = RESULTS['casual-cheapest'];
if (sc) console.log(`sensible casual (cheapest buys): 4 players ${(4 * sc / D.CO.target * 100).toFixed(0)}%, 5 players ${(5 * sc / D.CO.target * 100).toFixed(0)}%, 6 players ${(6 * sc / D.CO.target * 100).toFixed(0)}% of the target`);
