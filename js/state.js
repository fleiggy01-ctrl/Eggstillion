// Game state and all rules. No DOM access here so it can be tested in Node.
import {
  BRANCHES, ITEMS, MAX_COOPS, COOP_UPG, HOUSE_UPG, DEFAULT_LOOK, DAILY_TEMPLATES, GOLDEN_CHANCE, SKILLS, ACHIEVEMENTS, MAX_FARMS, BUYABLE_FARMS, FARM_REWARDS, PRODUCTS, COSTUME_SETS, BUNDLES, purchasedKeys, COIN_PACKS, ADS, firstId,
  coopCost, coopUpgCost, capAt, eggCapAt, intervalAt, eggValue, houseUpgCost, HATCH_BASE, COLLECT_BASE, skillCost,
  farmCost, FARM_BONUS, farmCoins, farmStartCash, goldenValue, isFree, itemOf, BOOST, STARTER, JAR, CALENDAR, VISITOR, eventNow, housePartFarm, techFx, COOP_TECH, COIN_BOOSTS, PRO, CO, DNA, DNA_MAX, CO_BOOSTS, farmEnd, TAP_COINS_PER_DAY, TAP_COIN_CASH_MIN, DAILY_MAX_COINS,
  PET_RARITY, PET_RANKS, TREAT_COST, nextRarity, PET_SKILLS, PET_SKILL_MAX, PET_IDS, petInfo as basePetInfo, petXpFor, MINI, MINIS, MINI_IDS, LEGEND_PETS,
  JOURNEY_STEPS, GEN, GEN_FX, GEN_HEIRLOOM, GEN_FARMHANDS, REBUILD, AWAY, GEN_PERKS, GEN_LOOKS, GEN_THEME, genMult, genFeathers, genPerkCost, isGenKey,
  ORDERS, ORDER_WHO, orderGoal, MILESTONES, MILESTONE_FARMS, milestoneCoins,
  BUILD, SHOW, SHOW_TASKS, showThemeOf, seasonOf, weekOf, tierOf, showReward, showActive, isShowKey, SHOW_ITEMS, BREEDS, BREED_IDS, BREED_TABLE, BREED_SET_IDS,
} from './data.js';
import { checkName } from './namecheck.js';
import { rng, dayKey, setNumberStyle } from './util.js';

export const SAVE_KEY = 'eggstillion_save_v1';
export const OFFLINE_CAP_SEC = 8 * 3600;

const blankCoop = (own = false) => ({ own, chickens: 0, eggs: 0, acc: 0, cap: 0, speed: 0 });
const freshCoops = () => Array.from({ length: MAX_COOPS }, (_, i) => blankCoop(i === 0));

export const newTreats = () => ({ got: 0, used: 0 });
// The farming story (P1-5): at = { step id: seconds of play when it first happened (-1: before the game kept this log) }, returns = times the
// player came back after more than 5 minutes away, offline = of those, how many had eggs or cash waiting. Stays on this phone: the only way it
// leaves is the text of an email the player sends with Settings > Send feedback.
export const newJourney = () => ({ at: {}, returns: 0, offline: 0 });
// Bakery orders (P3-1): n = orders made so far (picks the customer), next = when the next one arrives (0: at once), list = the waiting ones
// { id, k: which customer, goal, prog, at }, done = orders claimed, gone = expired and not yet told to the player, upd = last change (cloud merge).
export const newOrders = () => ({ n: 0, pace: 0, acc: 0, clock: 0, next: 0, list: [], done: 0, gone: 0, upd: 0 });
export const newShow = () => ({ season: 0, points: 0, claimedFree: [], claimedPaid: [], week: 0, tasks: [], playDay: '', playPts: 0, playAcc: 0, pending: null });
export function newState() {
  return {
    v: 1,
    seed: Math.floor(Math.random() * 1e9),
    name: 'Rooster',
    created: Date.now(),
    lastSeen: Date.now(),
    cash: 0, coins: 0,
    total: 0,                 // lifetime eggs collected (leaderboard score)
    farms: 0,                 // new farms bought (prestige level)
    gen: 1,                   // generation: 1 is the first run to farm 100, each New Generation adds one (kept by everything except Reset all progress)
    feathers: 0,              // Golden Feathers to spend in the Generation tree
    genTree: {},              // Generation tree levels: { land: 3 }
    hatched: 0, taps: 0, crows: 0, goldens: 0,
    sel: 0,                   // coop that new chickens walk to
    coops: freshCoops(),
    hu: {},                   // farmhouse upgrade levels
    skills: {},               // skill tree levels (permanent)
    ach: {},                  // achievements earned
    claims: 0, maxCoops: 1, upgrades: 0,   // counters for achievements
    purchases: {},            // in-app purchase product ids restored or bought
    credited: {},             // coin pack transactions already paid out (so none is paid twice)
    firstUsed: {},            // coin packs whose first-purchase discount is used up
    ads: { day: '', count: 0 },   // rewarded ads watched today
    look: { ...DEFAULT_LOOK },
    owned: {},                // purchased cosmetics: { 'hat:crown': 1 }
    daily: { day: '', tasks: [], streak: 0, streakCounted: false },
    settings: { muted: false, master: 0.8, music: 0.5, sfx: 0.8, haptics: true, immersive: true, battery: false, textSize: 1, notify: false, lang: 'auto', numbers: 'letters', daynight: true, contrast: false },
    seenIntro: false,
    boostUntil: 0,            // ad boost: egg cash x2 until this time (ms)
    rushUntil: 0,             // Cash Rush (bought with skill coins): egg cash x3 until this time (ms)
    boostInv: { rush: 0, warp: 0 }, // coin boosts bought and not used yet
    jar: 0, jarLevel: 0,      // Egg Jar
    cal: { day: '', n: 0 },   // daily gift calendar: last day claimed and gifts claimed so far
    giftOffered: '',          // the day the "your gift is ready" popup was shown
    eventSeen: 0,             // the weekend event already announced (its end time)
    house: null,              // Me > House: the farmhouse parts picked by the player, or null for automatic
    techHide: [],             // Me > Coops: coop gadgets the player hid (their bonus still counts)
    tut: 0,                   // guided start step (99 = done)
    playTime: 0,              // seconds played with the game open (Me > My stats)
    seenBuild: 0,             // newest build whose "What's new" the player has seen
    co: null,                 // Collective membership and the Collective farm (see collective.js), null until joined
    dna: {},                  // DNA Boosts won in Collectives: { value: 2 } = picked twice
    coWins: 0,                // Collective weeks won
    coIntro: false,           // the "you can join" popup has been shown
    coSeen: false,            // the menu has been opened since it opened up (hides its alert dot)
    pets: {},                 // pet progress: { kitten: { xp, lvl, sk: { guard: 2 }, name, renames, rarity } } (rarity only once a Treat has upgraded it)
    treats: newTreats(),      // Mysterious Pet Treats: got (from claimed Show Pass tiers) and used (upgrades and skill levels past 10). Kept through Reset, Replant and New Generation
    petGames: { day: '', n: 0 },  // pet games with XP today (shared by all three games)
    petBest: {},              // best score in each pet game: { fox, egg, chorus }
    reported: [],             // Collective members whose names this player reported: hidden from then on
    petsKept: null,           // every pet unlocked so far (null until the first check)
    show: newShow(),          // the County Show: season, Rosettes, claimed tiers, this week's tasks (kept through new farms and Reset)
    breeds: {},               // Heritage Breeds found: { silkie: 2 } (times found; 1 means owned)
    breedClock: { day: 0, sec: 0 },   // seconds of play counted towards the hourly share today
    breedMeter: 0,            // the hourly share of the next find (1 = a breed hatches with the next chicken)
    orders: newOrders(),      // Daily > Bakery orders (this farm: Reset all progress clears them)
    orderDay: { day: '', coins: 0, pts: 0 },   // what orders gave today: skill coins and Rosette claims (kept by Reset, so it cannot be used to get round the daily limits)
    miles: [],                // milestone farms reached (10, 20 ... 100), once per save: each gives +1% egg value for good
    journey: newJourney(),    // Me > My stats > Your farming story: play time at each first, and how often the player came back (this phone only)
  };
}

export const G = {
  s: newState(),
  st: {},            // derived stats
  hatchCd: 0,        // seconds until the farmhouse can hatch again
  collectT: 0,
  alerted: -1,       // coop index we already warned about being full
  achT: 0,           // timer for checking achievements
  listeners: [],
};
export const on = (fn) => G.listeners.push(fn);
const emit = (type, data = {}) => { for (const fn of G.listeners) fn(type, data); };
const lvl = (o, id) => o[id] || 0;
// ---------- Collective farm ----------
// While the player is on the Collective farm (G.s.co.active), the farm fields of the save hold the
// Collective farm and G.s.co.other holds their own farm, so every rule below works on either farm.
export const CO_FIELDS = ['cash', 'coops', 'hu', 'farms', 'sel'];
export const onCoFarm = () => !!(G.s.co && G.s.co.active);
export const mainFarms = () => (onCoFarm() ? G.s.co.other.farms : G.s.farms);
export const dnaLevel = (id) => Math.min(DNA_MAX, lvl(G.s.dna || {}, id));
export const dnaBonus = (id) => dnaLevel(id) * DNA.find((d) => d.id === id).per;
export function freshCoFarm() { const coops = freshCoops(); techStart(coops[0]); return { cash: 0, coops, hu: {}, farms: 0, sel: 0 }; }

// ---------- derived stats ----------
export const skillLevel = (id) => lvl(G.s.skills, id);
// Generation tree: the level of a perk (0 when unknown)
export const genPerk = (id) => { const p = GEN_PERKS.find((x) => x.id === id); return p ? Math.min(p.max, lvl(G.s.genTree || {}, id)) : 0; };
export const skillLevels = () => SKILLS.reduce((a, k) => a + lvl(G.s.skills, k.id), 0);

export function recalc() {
  const s = G.s, st = G.st, hu = (id) => lvl(s.hu, id);
  // Sum every skill's effect: 'add' effects add up, 'mul' effects multiply per level.
  const add = {}, mul = {};
  for (const k of SKILLS) {
    const l = lvl(s.skills, k.id);
    if (!l) continue;
    for (const [key, v] of Object.entries(k.add || {})) add[key] = (add[key] || 0) + v * l;
    for (const [key, v] of Object.entries(k.mul || {})) mul[key] = (mul[key] || 1) * Math.pow(v, l);
  }
  st.fx = { add, mul };
  const A = (k) => add[k] || 0, M = (k) => mul[k] || 1;
  const pf = st.pet = petFx();   // the worn pet's skills
  st.petOwn = onCoFarm() ? 1 : 1 + ((wornPet() && PET_RARITY[petInfo(wornPet()).rarity].own) || 0);   // a mythical pet: +5% to everything the player's own farm earns
  st.teamPet = onCoFarm() ? 1 + (s.co.petBonus || 0) : 1;   // everyone's pets, on the Collective farm (collective.js)
  const tf = st.tech = techFx(s.ach);   // coop gadgets (Me > Coops)
  const bf = st.breed = breedFx(s.breeds);   // Heritage Breeds
  st.batch = 1 + hu('batch') + A('batch');
  st.hatchTime = Math.max(0.25, HATCH_BASE * Math.pow(0.9, hu('hatch')) * M('hatch') * (1 - dnaBonus('hatch')) * (1 - pf.warm) * (1 - bf.hatch));
  st.autoMul = M('auto');
  st.twin = A('twin'); st.crow = A('crow');
  st.autoHatch = hu('autohatch') > 0;
  st.autoCollect = hu('autocollect') > 0;
  st.collectEvery = Math.max(0.5, COLLECT_BASE * Math.pow(0.85, hu('collector')) * M('collect') * (1 - pf.quick));
  st.farmMult = Math.pow(1 + FARM_BONUS + A('farmb'), s.farms);
  st.mile = onCoFarm() ? 0 : MILESTONES.value * milesCount();   // milestone farms: +1% egg value each, on the player's own farm
  // New Generation: a lasting egg cash multiplier and the Generation tree. They belong to the player's own farm, so the
  // Collective farm (where every group plays on the same terms) does not get them.
  const gp = (id) => (onCoFarm() ? 0 : genPerk(id));
  st.gen = onCoFarm() ? 1 : genMult(s.gen) * (1 + GEN_FX.value * gp('yolk'));
  st.boost = (s.boostUntil || 0) > Date.now() ? BOOST.mult : 1;
  st.rush = (s.rushUntil || 0) > Date.now() ? COIN_BOOSTS[0].mult : 1;
  st.starter = s.purchases[STARTER.id] ? STARTER.cashMult : 1;
  const onCo = onCoFarm();
  st.frenzy = onCo && (s.co.frenzyUntil || 0) > Date.now() ? CO_BOOSTS[0].mult : 1;   // Laying Frenzy sent by a Collective member
  st.valueMult = (1 + 0.25 * hu('market') + A('value')) * st.farmMult * st.gen * st.boost * st.starter * st.rush * (1 + tf.value) * (1 + dnaBonus('value')) * M('cashx') * (1 + pf.charm) * st.teamPet * st.petOwn * (1 + bf.value) * (1 + st.mile);
  st.tapBonus = (1 + A('tap') + pf.tapper) * M('tapx');
  st.offlineEff = Math.min(1.5, 0.5 + A('offline')) * (1 + dnaBonus('away'));
  st.awayCap = OFFLINE_CAP_SEC + 3600 * A('away');   // how much time away counts (Long Nap skill adds hours)
  const fest = eventNow() && eventNow().id === 'golden';
  st.goldenChance = Math.min(0.15, (GOLDEN_CHANCE + A('gold')) * (fest ? 2 : 1) * (1 + pf.lucky) * (1 + bf.gold));
  st.discount = Math.min(0.9, A('discount'));
  st.coopDisc = Math.min(0.9, A('coopdisc'));
  st.farmDisc = Math.min(0.9, A('farmdisc') + dnaBonus('farm') + bf.farm + GEN_FX.farmdisc * gp('land'));
  st.petXp = 1 + GEN_FX.petxp * gp('fox');
  st.rosette = 1 + GEN_FX.rosette * gp('show');
  st.coop = s.coops.map((c, i) => {
    const interval = Math.max(0.25, intervalAt(c.speed) * M('lay') * (1 - tf.lay) / (1 + dnaBonus('lay')) / (1 + bf.lay) / st.frenzy * (1 - pf.guard)), value = eggValue(i) * st.valueMult;
    const space = (capAt(c.cap) + A('cap')) * (1 + dnaBonus('cap')) * (1 + bf.cap);
    const cap = pf.cosy > 0 ? Math.max(Math.floor(space * (1 + pf.cosy)), Math.floor(space) + 1) : Math.floor(space);   // Cosy Coops always adds at least one
    const eggRate = c.own ? c.chickens / interval : 0;
    return { cap, eggCap: Math.floor(eggCapAt(c.cap) * (1 + A('nest') + tf.nest + pf.farmhand) + 3 * A('cap')), interval, value, eggRate, cashRate: eggRate * value };
  });
  st.cashRate = st.coop.reduce((a, c) => a + c.cashRate, 0);
}
// Prices with the Builders skills applied.
export const coopUpgradeCost = (id, coop, l) => Math.ceil(coopUpgCost(id, coop, l) * (1 - G.st.discount) * (1 - ((G.st.tech && G.st.tech.disc) || 0)));
// Coop gadgets that give free levels: a coop starts with at least this much Coop Space and Laying Speed.
export function techStart(c) {
  const f = techFx(G.s.ach);
  c.cap = Math.max(c.cap, Math.min(COOP_UPG[0].max, f.cap));
  c.speed = Math.max(c.speed, Math.min(COOP_UPG[1].max, f.speed));
}
export const houseUpgradeCost = (u, l) => Math.ceil(houseUpgCost(u, l) * (1 - G.st.discount));
export const ownedCount = () => G.s.coops.filter((c) => c.own).length;
export const coopFull = (i) => G.s.coops[i].chickens >= G.st.coop[i].cap;
export const nextOpenCoop = (from = G.s.sel) => {
  for (let k = 1; k <= MAX_COOPS; k++) {
    const i = (from + k) % MAX_COOPS;
    if (G.s.coops[i].own && !coopFull(i)) return i;
  }
  return -1;
};
export const totalChickens = () => G.s.coops.reduce((a, c) => a + (c.own ? c.chickens : 0), 0);

// ---------- hatching ----------
// With the Auto Hatchery, a full coop hands over to the next coop with room by itself.
function autoAdvance() {
  if (!G.st.autoHatch || !coopFull(G.s.sel)) return false;
  const from = G.s.sel, to = nextOpenCoop(from);
  if (to < 0) return false;
  G.s.sel = to; G.alerted = -1;
  emit('autoadvance', { from, to });
  return true;
}
function hatch(manual) {
  const s = G.s, i = s.sel, c = s.coops[i];
  if (G.hatchCd > 0) return { r: 'cooling' };
  if (!c || !c.own) return { r: 'nocoop' };
  const room = G.st.coop[i].cap - c.chickens;
  if (room <= 0) return { r: 'full', coop: i };
  let n = G.st.batch;
  if (Math.random() < G.st.twin) n++;
  n = Math.min(n, room);
  c.chickens += n;
  s.hatched += n;
  G.hatchCd = G.st.hatchTime * (manual ? 1 : G.st.autoMul);
  if (manual && Math.random() < G.st.crow) G.hatchCd = 0;
  dailyAdd('hatch', n);
  if (manual) { s.crows++; dailyAdd('crow', 1); }
  const found = rollBreeds(n);   // Heritage Breeds: a rare hen now and then (recalc below picks up a new breed's bonus)
  recalc();
  emit('hatch', { coop: i, n, breeds: found.map((f) => f.id) });
  for (const f of found) emit('breed', f);
  if (coopFull(i) && !autoAdvance()) { G.alerted = i; emit('coopfull', { coop: i }); }
  return { r: 'ok', n, coop: i };
}
// A tap while the farmhouse is still warming up takes TAP_SPEEDUP of a full hatch time off the wait, so every tap
// does something (like holding the hatch button in other egg games). The tap that finishes the wait hatches.
export const TAP_SPEEDUP = 0.15;
export function tapHouse() {
  if (G.hatchCd > 0) {
    G.hatchCd = Math.max(0, G.hatchCd - G.st.hatchTime * TAP_SPEEDUP);
    if (G.hatchCd > 0) { emit('hatchtap', { left: G.hatchCd / G.st.hatchTime }); return { r: 'cooling' }; }
  }
  return hatch(true);
}

export function selectCoop(i) {
  const c = G.s.coops[i];
  if (!c || !c.own) return false;
  G.s.sel = i;
  G.alerted = coopFull(i) ? i : -1;
  emit('select', { coop: i });
  return true;
}

// ---------- eggs ----------
function collect(i, manual = false) {
  const c = G.s.coops[i];
  const n = Math.floor(c.eggs + 1e-9);
  if (n < 1) return null;
  const cash = n * G.st.coop[i].value * (manual ? G.st.tapBonus : 1);
  c.eggs -= n;
  G.s.cash += cash;
  G.s.total += n;
  if (onCoFarm() && Date.now() < farmEnd(G.s.co.week)) G.s.co.eggs += n;   // eggs on the Collective farm count toward the group's weekly goal (Monday to Saturday)
  dailyAdd('eggs', n);
  orderAdd(n);
  return { n, cash };
}
// Skill Coins found by tapping today, up to TAP_COINS_PER_DAY. Returns how many of n may be given.
export const tapCoinsLeft = () => { const t = G.s.tapCoins; return t && t.day === today() ? Math.max(0, TAP_COINS_PER_DAY - t.n) : TAP_COINS_PER_DAY; };
function takeTapCoins(n) {
  const day = today();
  if (!G.s.tapCoins || G.s.tapCoins.day !== day) G.s.tapCoins = { day, n: 0 };
  const got = Math.min(n, tapCoinsLeft());
  G.s.tapCoins.n += got;
  return got;
}
export function tapCoop(i) {
  const c = G.s.coops[i];
  if (!c || !c.own) return { r: 'locked' };
  const got = collect(i, true);
  if (!got) return { r: 'empty' };
  G.s.taps++;
  dailyAdd('taps', 1);
  let golden = 0, goldenCash = 0, capped = false;
  if (Math.random() < G.st.goldenChance) {
    let v = goldenValue(G.s.farms) + (G.st.fx.add.goldv || 0);
    if (Math.random() < (G.st.fx.add.jackpot || 0)) v *= 5;
    golden = takeTapCoins(v);
    if (golden) { G.s.coins += golden; fillJar(golden); }
    else { goldenCash = incomePerSec() * 60 * TAP_COIN_CASH_MIN; G.s.cash += goldenCash; capped = true; }
    G.s.goldens++;
    dailyAdd('golden', 1);
  }
  emit('collect', { coop: i, ...got, golden, goldenCash, capped });
  return { r: 'ok', ...got, golden, goldenCash };
}
function collectAll() {
  let n = 0, cash = 0;
  G.s.coops.forEach((c, i) => { if (c.own) { const g = collect(i); if (g) { n += g.n; cash += g.cash; emit('collect', { coop: i, ...g, golden: 0, auto: true }); } } });
  return { n, cash };
}

export function tick(dt) {
  if ((G.st.boost > 1 && (G.s.boostUntil || 0) <= Date.now()) || (G.st.rush > 1 && (G.s.rushUntil || 0) <= Date.now()) || (G.st.frenzy > 1 && (G.s.co.frenzyUntil || 0) <= Date.now())) recalc(); // a boost ended
  const s = G.s;
  if (s.co && s.co.active) s.co.playT = (s.co.playT || 0) + dt;   // time played on the Collective farm this week
  if (G.hatchCd > 0) G.hatchCd = Math.max(0, G.hatchCd - dt);
  s.coops.forEach((c, i) => {
    if (!c.own || c.chickens <= 0) return;
    const max = G.st.coop[i].eggCap;
    if (c.eggs >= max) { c.eggs = max; c.acc = 0; return; }
    c.acc += dt * G.st.coop[i].eggRate;
    if (c.acc >= 1) { const n = Math.floor(c.acc); c.acc -= n; c.eggs = Math.min(max, c.eggs + n); }
  });
  if (G.st.autoCollect) {
    G.collectT += dt;
    if (G.collectT >= G.st.collectEvery) { G.collectT = 0; collectAll(); }
  }
  G.achT += dt;
  if (G.achT >= 1) { G.achT = 0; checkAchievements(); showSync(); journeyNote(); ordersSync(); }
  showPlay(dt);
  orderPace(dt);
  const share = breedShare();
  if (share > 0) {   // the hourly share of finds, for up to dayCapHours of play a day
    const day = Math.floor(seenNow() / 86400e3);
    if (s.breedClock.day !== day) s.breedClock = { day, sec: 0 };
    const use = Math.min(dt, Math.max(0, BREEDS.dayCapHours * 3600 - s.breedClock.sec));
    s.breedClock.sec += use;
    s.breedMeter = Math.min(3, (s.breedMeter || 0) + (use / 3600) * share);
  }
  if (G.st.autoHatch) autoAdvance();
  if (G.st.autoHatch && G.hatchCd <= 0) hatch(false);
  // Warn once when the selected coop is full, so the player can send chickens to the next one.
  if (coopFull(s.sel) && G.alerted !== s.sel) { G.alerted = s.sel; emit('coopfull', { coop: s.sel }); }
  s.lastSeen = G.seenAtAway !== undefined ? G.seenAtAway : Date.now(); seenNow(s.lastSeen);
}

// ---------- purchases ----------
export const BUY_MODES = [1, 10, 'max'];

// Total cost and count for buying up to `qty` (or as many as the budget allows) of something with an indexed cost.
export function bulkCost(costAt, owned, max, budget, qty) {
  let total = 0, n = 0;
  const limit = qty === 'max' ? 1000 : qty;
  while (n < limit && owned + n < max) {
    const c = costAt(owned + n);
    if (qty === 'max' && total + c > budget) break;
    total += c; n++;
  }
  if (qty === 'max' && n === 0 && owned < max) return { n: 1, total: costAt(owned) };
  return { n, total };
}

export const coopBuildCost = (n) => Math.ceil(coopCost(n) * (1 - G.st.coopDisc));
export const nextCoopCost = () => (ownedCount() >= MAX_COOPS ? Infinity : coopBuildCost(ownedCount()));
export function buyCoop() {
  const s = G.s, n = ownedCount();
  if (n >= MAX_COOPS || s.cash < coopBuildCost(n)) return false;
  s.cash -= coopBuildCost(n);
  s.coops[n].own = true;
  techStart(s.coops[n]);
  s.maxCoops = Math.max(s.maxCoops, n + 1);
  s.upgrades++;
  dailyAdd('buy', 1);
  recalc();
  emit('newcoop', { coop: n });
  return true;
}
export function buyCoopUpgrade(i, id, qty = 1) {
  const s = G.s, c = s.coops[i], u = COOP_UPG.find((x) => x.id === id);
  if (!c || !c.own) return false;
  const owned = c[id];
  const b = bulkCost((l) => coopUpgradeCost(id, i, l), owned, u.max, s.cash, qty);
  if (b.n < 1 || b.total > s.cash) return false;
  s.cash -= b.total;
  c[id] = owned + b.n;
  s.upgrades += b.n;
  dailyAdd('buy', b.n);
  recalc();
  if (id === 'cap' && !coopFull(i) && G.alerted === i) G.alerted = -1;
  return true;
}
export function buyHouseUpgrade(id, qty = 1) {
  const s = G.s, u = HOUSE_UPG.find((x) => x.id === id);
  const owned = lvl(s.hu, id);
  const b = bulkCost((l) => houseUpgradeCost(u, l), owned, u.max, s.cash, qty);
  if (b.n < 1 || b.total > s.cash) return false;
  s.cash -= b.total;
  s.hu[id] = owned + b.n;
  s.upgrades += b.n;
  dailyAdd('buy', b.n);
  recalc();
  return true;
}

// ---------- prestige: buy a new farm (up to 100) ----------
export const allFarmsOwned = () => G.s.farms >= (onCoFarm() ? CO.maxLevel : BUYABLE_FARMS);
// Each farm bought unlocks one more cosmetic (see FARM_REWARDS). Called on purchase and on load so nothing is ever missed.
export function grantFarmRewards() {
  const fresh = [];
  for (let k = 1; k <= Math.min(mainFarms(), FARM_REWARDS.length); k++) {
    const r = FARM_REWARDS[k - 1], key = `${r.slot}:${r.id}`;
    if (!G.s.owned[key]) { G.s.owned[key] = 1; fresh.push(r); }
  }
  // pets that come with a farm (the kitten at farm 2): keepPets() announces them, so they are not in `fresh`
  for (const p of ITEMS.pet) if (p.src === 'farm' && mainFarms() >= p.farm) G.s.owned[`pet:${p.id}`] = 1;
  return fresh;
}
export const nextFarmCost = () => (allFarmsOwned() ? Infinity : farmCostAt(G.s.farms));
// Is there anything the player could buy or claim right now? (for the "saving up" hint)
export function canBuyAnything() {
  const s = G.s;
  if (canBuyFarm() || s.cash >= nextCoopCost()) return true;
  if (HOUSE_UPG.some((u) => (s.hu[u.id] || 0) < u.max && (u.id !== 'collector' || s.hu.autocollect) && s.cash >= houseUpgradeCost(u, s.hu[u.id] || 0))) return true;
  if (s.coops.some((c, i) => c.own && COOP_UPG.some((u) => c[u.id] < u.max && s.cash >= coopUpgradeCost(u.id, i, c[u.id])))) return true;
  if (SKILLS.some((k) => { const st = skillState(k.id); return st.unlocked && !st.maxed && s.coins >= st.cost; })) return true;
  return s.daily.tasks.some((t) => !t.claimed && t.prog >= t.target);
}
export const canBuyFarm = () => !allFarmsOwned() && G.s.cash >= nextFarmCost();
export const farmCostAt = (n) => Math.ceil(farmCost(n) * (onCoFarm() ? Math.pow(CO.levelCost, n + 1) : 1) * (1 - G.st.farmDisc));
export const farmCoinsAt = (n) => Math.round((farmCoins(n) + (G.st.fx.add.farmcoins || 0)) * (onCoFarm() || G.s.gen < 2 ? 1 : GEN.coinShare));
export function buyFarm() {
  const s = G.s;
  if (!canBuyFarm()) return false;
  if (onCoFarm()) {   // a new Collective level: no coins or looks, just a fresh farm with a bigger egg bonus
    s.cash -= nextFarmCost();
    s.farms++;
    s.cash = Math.round(farmStartCash(s.farms) * (1 + (G.st.fx.add.start || 0)));
    s.coops = freshCoops(); techStart(s.coops[0]); s.hu = {}; s.sel = 0;
    G.hatchCd = 0; G.collectT = 0; G.alerted = -1;
    recalc();
    emit('newfarm', { farms: s.farms, coins: 0, reward: null, co: true });
    return true;
  }
  const gain = farmCoinsAt(s.farms) * (eventNow() && eventNow().id === 'farms' ? 2 : 1);
  const from = { coops: ownedCount(), hu: s.hu };   // the farm being left: its automation and coops can come along
  s.farms++;
  s.bestFarms = Math.max(s.bestFarms || 0, s.farms);   // the Dragon stays earned after Reset all progress
  s.coins += gain;
  fillJar(gain);
  const mile = milestoneReached(s.farms + 1);   // before recalc, so the +1% counts at once
  startHomeFarm(from);
  recalc();
  const rewards = grantFarmRewards();
  // later generations: the look is already owned, so every few farms pay a Golden Feather instead
  if (s.farms === BREEDS.starterFarms && !breedsOwned().length) s.breedMeter = Math.max(s.breedMeter || 0, 1);   // farm 10: the next hatch brings the first starter breed
  const feathers = s.gen > 1 && s.farms % GEN.repeatEvery === 0 ? GEN.repeatFeathers : 0;
  s.feathers += feathers;
  emit('newfarm', { farms: s.farms, coins: gain, feathers, reward: rewards[rewards.length - 1] || null, coops: ownedCount(), auto: ['autohatch', 'autocollect'].filter((k) => s.hu[k] > 0), mile });
  return true;
}
// What a new farm starts with (the player's own farm): the coops built for them from farm 15 (the last farm's coops minus the first, up to
// REBUILD.maxExtra more) and the automation that stays. `from` is the farm being left: { coops: built coops, hu }. Nothing carries over
// after a New Generation (from = null).
export function farmStart(from, farms) {
  const built = from && farms + 1 >= REBUILD.fromFarm ? Math.max(0, Math.min(REBUILD.maxExtra, MAX_COOPS - 1, from.coops - 1)) : 0;
  const auto = from ? ['autohatch', 'autocollect'].filter((k) => (from.hu[k] || 0) > 0) : [];
  return { coops: 1 + built, auto };
}
// A fresh home farm (a new farm or a new generation): starting cash, the coops it starts with (with the Farmhands levels) and the
// automation that comes along, and the Heirloom Hatchery's farmhouse levels.
function startHomeFarm(from = null) {
  const s = G.s, start = farmStart(from, s.farms), fh = genPerk('coops') * GEN_FARMHANDS.perLevel;
  s.cash = Math.round(farmStartCash(s.farms) * (1 + (G.st.fx.add.start || 0)));
  s.coops = freshCoops();
  for (let i = 1; i < start.coops; i++) s.coops[i].own = true;
  s.coops.forEach((c) => { if (c.own) { c.cap = Math.min(COOP_UPG[0].max, fh); c.speed = Math.min(COOP_UPG[1].max, fh); techStart(c); } });
  s.maxCoops = Math.max(s.maxCoops || 1, start.coops);
  s.hu = {};
  for (const k of start.auto) s.hu[k] = 1;
  const h = genPerk('hatchery') * GEN_HEIRLOOM.perLevel;
  if (h) for (const id of GEN_HEIRLOOM.ids) s.hu[id] = Math.min(HOUSE_UPG.find((u) => u.id === id).max, h);
  s.sel = 0;
  G.hatchCd = 0; G.collectT = 0; G.alerted = -1;
}

// ---------- New Generation (prestige at farm 100) ----------
// Only on the player's own farm, once all 100 farms are owned.
export const genReady = () => !onCoFarm() && G.s.farms >= BUYABLE_FARMS && G.s.gen < GEN.maxGen;
// Golden Feathers and the multiplier the next generation brings
export const nextGenFeathers = () => genFeathers(G.s.gen);
export const nextGenMult = () => genMult(G.s.gen + 1);
// Looks that come with generations and the Gilded Meadow perk. Called on load and when they change, so none is missed.
export function grantGenRewards() {
  const fresh = [];
  const give = (slot, id) => { const k = `${slot}:${id}`; if (!G.s.owned[k]) { G.s.owned[k] = 1; fresh.push({ slot, id }); } };
  for (const l of GEN_LOOKS) if (G.s.gen >= l.gen) { give('feather', l.feather); give('comb', l.comb); }
  if (genPerk('gild') >= 1) give('theme', GEN_THEME.id);
  return fresh;
}
export function startGeneration() {
  if (!genReady()) return false;
  const s = G.s, feathers = genFeathers(s.gen);
  s.gen++;
  s.feathers += feathers;
  s.farms = 0;
  s.bestFarms = Math.max(s.bestFarms || 0, BUYABLE_FARMS);
  startHomeFarm();
  recalc();
  const looks = grantGenRewards();
  checkAchievements();
  emit('newgen', { gen: s.gen, feathers, mult: genMult(s.gen), looks });
  return true;
}
export function genPerkState(id) {
  const p = GEN_PERKS.find((x) => x.id === id), l = genPerk(id);
  return { p, l, maxed: l >= p.max, cost: genPerkCost(p, l) };
}
export function buyGenPerk(id) {
  const { p, l, maxed, cost } = genPerkState(id);
  if (!p || maxed || G.s.feathers < cost) return false;
  G.s.feathers -= cost;
  G.s.genTree[id] = l + 1;
  grantGenRewards();
  recalc();
  return true;
}

// ---------- skill tree (skill coins) ----------
export function skillState(id) {
  const k = SKILLS.find((x) => x.id === id), l = lvl(G.s.skills, id);
  const need = k.req ? { id: k.req[0], lvl: k.req[1] } : null;
  // a whole branch can wait for an achievement (Legend: buy 50 farms)
  const br = BRANCHES.find((b) => b.id === k.b), gate = br && br.unlock && !G.s.ach[br.unlock] ? br.unlock : null;
  const unlocked = !gate && (!need || lvl(G.s.skills, need.id) >= need.lvl);
  return { k, l, need, gate, unlocked, maxed: l >= k.max, cost: skillCost(k, l) };
}
export function buySkill(id) {
  const { l, unlocked, maxed, cost } = skillState(id);
  if (!unlocked || maxed || G.s.coins < cost) return false;
  G.s.coins -= cost;
  G.s.skills[id] = l + 1;
  recalc();
  checkAchievements();
  return true;
}

// ---------- the farming story (P1-5) ----------
// What the player has done so far, worked out from the save, so no game rule needs a hook. Each step is recorded once.
function journeyDone(id) {
  const s = G.s, home = onCoFarm() ? s.co.other : s;   // the player's own farm, also while on the Collective farm
  switch (id) {
    case 'tut': return s.tut >= 99;
    case 'upgrade': return s.upgrades >= 1;
    case 'auto': return (home.hu.autohatch || 0) > 0 || (home.hu.autocollect || 0) > 0;
    case 'pet': return PET_IDS.some((p) => owns('pet', p));
    case 'farm2': return mainFarms() >= 1;
    case 'farm5': return mainFarms() >= 4;
    case 'gen': return s.gen >= 2;
    case 'mini': return Object.keys(s.petBest || {}).length > 0;
    case 'season': return (s.show.claimedFree || []).length + (s.show.claimedPaid || []).length > 0;
    default: return false;
  }
}
// Called once a second. mark: the seconds to record (-1 for a step done before the log existed).
export function journeyNote(mark = Math.round(G.s.playTime || 0)) {
  const j = G.s.journey;
  for (const st of JOURNEY_STEPS) if (!(st.id in j.at) && journeyDone(st.id)) j.at[st.id] = mark;
}
function noteReturn(back, earned) {
  const j = G.s.journey;
  if (back) j.returns++;
  if (earned) j.offline++;
}
// The one-line summary for the feedback email: minutes of play at each step ("-" not yet, "?" before the log), then the counts
export function journeyLine() {
  const j = G.s.journey, m = (v) => (v === undefined ? '-' : v < 0 ? '?' : String(Math.max(0, Math.round(v / 60))));
  return `Farming story (minutes played): ${JOURNEY_STEPS.map((st) => `${st.id} ${m(j.at[st.id])}`).join(', ')}; returns ${j.returns}, offline claims ${j.offline}`;
}

// ---------- achievements ----------
export const statValue = (stat) => (stat === 'skills' ? skillLevels() : stat === 'farms' ? mainFarms() : stat === 'gen' ? G.s.gen : G.s[stat] || 0);
// How far along an achievement is, 0..1. The generation counter starts at 1, so "Reach generation 2" starts at 0, not halfway.
export const achProgress = (a) => {
  const v = a.stat === 'gen' ? Math.max(0, statValue('gen') - 1) / Math.max(1, a.goal - 1) : statValue(a.stat) / a.goal;
  return Math.max(0, Math.min(1, v));
};
export function checkAchievements() {
  const s = G.s, fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (s.ach[a.id] || statValue(a.stat) < a.goal) continue;
    s.ach[a.id] = 1;
    if (a.reward.coins) { s.coins += a.reward.coins; fillJar(a.reward.coins); }
    if (a.reward.slot) s.owned[`${a.reward.slot}:${a.reward.id}`] = 1;
    // a new coop gadget: its free levels go to the coops you own now too
    if (a.reward.tech) { s.coops.forEach((c) => { if (c.own) techStart(c); }); recalc(); }
    fresh.push(a);
    emit('achievement', { a });
  }
  return fresh;
}

// ---------- cosmetics (bought with coins in the Store) ----------
// Collective outfits belong to whoever has won enough weeks
const coWon = (slot, id) => { const it = itemOf(slot, id); return !!it && it.src === 'co' && (G.s.coWins || 0) >= it.wins; };
export const owns = (slot, id) => isFree(slot, id) || !!G.s.owned[`${slot}:${id}`] || coWon(slot, id) || (slot === 'pet' && LEGEND_PETS.some((lp) => lp.id === id && legendEarned(lp)));
// legendary pets earned late in the game (data.js LEGEND_PETS)
export function legendProgress(lp) {
  const e = lp.earn, s = G.s;
  if (e.farms) return [Math.max(mainFarms(), s.bestFarms || 0), e.farms];
  if (e.coWins) return [s.coWins || 0, e.coWins];
  return [bestPetLevel(), e.petLevel];
}
export const legendEarned = (lp) => { const [have, need] = legendProgress(lp); return have >= need; };
// Pets stay unlocked once they have been unlocked (an earned legendary pet is added to what the player owns).
// Called every second: returns the pets that are new since the last check (the first check only records).
export function keepPets() {
  const s = G.s, first = !Array.isArray(s.petsKept);
  if (first) s.petsKept = [];
  const fresh = [];
  for (const id of PET_IDS) if (!s.petsKept.includes(id) && owns('pet', id)) { s.petsKept.push(id); s.owned[`pet:${id}`] = 1; fresh.push(id); }
  return first ? [] : fresh;
}

// ---------- pets ----------
// Each pet has its own level. The pet games (foxgame.js, eggdrop.js, chorus.js) give XP to the pet being worn; every level gives a pet
// skill point. The worn pet's skills work on whichever farm the player is on.
// The pet with its real rarity: the one it started with, or the one Treats have upgraded it to (pets[id].rarity)
export const petInfo = (id) => basePetInfo(id, G.s && G.s.pets && G.s.pets[id] ? G.s.pets[id].rarity : undefined);
const blankPet = () => ({ xp: 0, lvl: 1, sk: {}, name: '', renames: 0 });
export const petRecord = (id) => (petInfo(id) ? G.s.pets[id] || (G.s.pets[id] = blankPet()) : null);
const peekPet = (id) => (G.s.pets && G.s.pets[id]) || blankPet();
export const petLevel = (id) => peekPet(id).lvl;
export const bestPetLevel = () => Object.values(G.s.pets || {}).reduce((m, p) => Math.max(m, p.lvl || 1), 1);
export function petPoints(id) {
  const p = peekPet(id);
  return Math.max(0, p.lvl - 1 - Object.values(p.sk).reduce((a, b) => a + Math.min(b, PET_SKILL_MAX), 0) - p.renames);   // levels past 10 cost Treats, not points
}
export const isMythical = (id) => { const i = petInfo(id); return !!i && i.rarity === 'mythical'; };
export const wornPet = () => (petInfo(G.s.look.pet) ? G.s.look.pet : null);
export function petFx() {
  const out = {};
  for (const k of PET_SKILLS) out[k.id] = 0;
  const id = wornPet();
  if (!id) return out;
  const p = peekPet(id);
  for (const k of petInfo(id).skills) out[k] = (p.sk[k] || 0) * PET_SKILLS.find((x) => x.id === k).per;
  return out;
}
export function buyPetSkill(id, skill) {
  const info = petInfo(id);
  if (!info || !info.skills.includes(skill) || !owns('pet', id)) return false;
  const p = petRecord(id), lv = p.sk[skill] || 0;
  if (lv >= PET_SKILL_MAX) {
    // past level 10 (mythical pets only, no top level): 1 Treat a level
    if (PET_RARITY[info.rarity].max <= lv || treatsLeft() < 1) return false;
    G.s.treats.used++;
  } else if (petPoints(id) < 1) return false;
  p.sk[skill] = lv + 1;
  recalc();
  return true;
}
// ---------- Mysterious Pet Treats (a Show Pass reward) ----------
export const treatsLeft = () => Math.max(0, (G.s.treats ? G.s.treats.got - G.s.treats.used : 0));
// A pet is at its max level when every skill it has is at PET_SKILL_MAX. Only then can a Treat lift its rarity
// (the owner's rule, 2 Jan).
export function petMaxed(id) {
  const info = petInfo(id), sk = peekPet(id).sk || {};
  if (!info) return { at: 0, of: 0, done: false };
  const at = info.skills.filter((k) => (sk[k] || 0) >= PET_SKILL_MAX).length;
  return { at, of: info.skills.length, done: info.skills.length > 0 && at === info.skills.length };
}
// What upgrading this pet costs: { to, cost, have, enough, maxed, ok } or null at the top rarity
export function upgradeState(id) {
  const info = petInfo(id), to = info && nextRarity(info.rarity);
  if (!to) return null;
  const cost = TREAT_COST[to], m = petMaxed(id), enough = treatsLeft() >= cost;
  return { to, cost, have: treatsLeft(), enough, maxed: m.done, at: m.at, of: m.of, ok: enough && m.done };
}
// Lifts an owned pet to its next rarity for good. The new skills start at level 0 (in the pet's fixed order, data.js PET_ORDER).
export function upgradePet(id) {
  const u = petInfo(id) && owns('pet', id) && upgradeState(id);
  if (!u || !u.ok) return false;
  G.s.treats.used += u.cost;
  petRecord(id).rarity = u.to;
  recalc();
  return true;
}
// Name a pet. The first name is free; changing it costs one pet skill point.
export function namePet(id, name) {
  if (!petInfo(id) || !owns('pet', id)) return { r: 'none' };
  const chk = checkName(name);
  if (!chk.ok) return { r: 'bad', why: chk.why };
  const p = petRecord(id);
  if (p.name === chk.name) return { r: 'same' };
  if (p.name) { if (petPoints(id) < 1) return { r: 'points' }; p.renames++; }
  p.name = chk.name;
  return { r: 'ok', name: chk.name };
}
export const petShownName = (id) => peekPet(id).name || (petInfo(id) || {}).name || '';
export const petGamesLeft = () => (G.s.petGames.day === today() ? Math.max(0, MINI.perDay - G.s.petGames.n) : MINI.perDay);
export const xpForResult = (res) => Math.round(MINI.xp * (res === 'fail' ? MINI.fail : res === 'great' ? MINI.great : res === 'perfect' ? MINI.perfect : 1) * (G.st.petXp || 1));   // Fox Friends (Generation tree) adds to it, in all three games
// Adds XP to a pet and works out the levels it gains
function addPetXp(id, xp) {
  const p = petRecord(id);
  let levels = 0;
  p.xp += xp;
  while (p.xp >= petXpFor(p.lvl) && p.lvl < 999) { p.xp -= petXpFor(p.lvl); p.lvl++; levels++; }
  recalc();
  return { levels, lvl: p.lvl };
}
export const petBest = (game = 'fox') => (G.s.petBest && G.s.petBest[game]) || 0;
// game: 'fox' | 'egg' | 'chorus'. The daily limit of XP games is shared; each game keeps its own best score.
export function awardPetXp(res, score = 0, game = 'fox') {
  if (!MINIS[game]) game = 'fox';
  if (!G.s.petBest || typeof G.s.petBest !== 'object') G.s.petBest = {};
  G.s.petBest[game] = Math.max(G.s.petBest[game] || 0, Math.floor(score));
  showTask('mini', 1);   // every finished game (any of the three) counts for the weekly pet games task
  const id = wornPet();
  if (!id || petGamesLeft() < 1) return { xp: 0, levels: 0, id };
  if (G.s.petGames.day !== today()) G.s.petGames = { day: today(), n: 0 };
  G.s.petGames.n++;
  const xp = xpForResult(res), a = addPetXp(id, xp);
  showPoints(SHOW.pts.mini);   // Rosettes only for the games that give XP (5 a day)
  return { xp, levels: a.levels, id, lvl: a.lvl };
}
// The name other players see: the one the player picked (filtered), or until then a made-up one (collective.js)
export const customName = () => (G.s.name && G.s.name !== 'Rooster' && checkName(G.s.name).ok ? G.s.name : '');
export function setName(name) {
  const chk = checkName(name);
  if (!chk.ok) return { r: 'bad', why: chk.why };
  G.s.name = chk.name;
  return { r: 'ok', name: chk.name };
}
// What the upgrades and the skill levels past 10 in these pet records have cost in Treats
export function treatsSpent(pets) {
  let sum = 0;
  for (const id of PET_IDS) {
    const p = pets && pets[id];
    if (!p) continue;
    const from = PET_RANKS.indexOf(basePetInfo(id).rarity), to = PET_RANKS.indexOf(PET_RANKS.includes(p.rarity) ? p.rarity : basePetInfo(id).rarity);
    for (let i = from + 1; i <= to; i++) sum += TREAT_COST[PET_RANKS[i]];
    for (const v of Object.values(p.sk || {})) sum += Math.max(0, (+v || 0) - PET_SKILL_MAX);
  }
  return sum;
}
function sanitizePets() {
  const s = G.s, src = s.pets && typeof s.pets === 'object' ? s.pets : {};
  s.pets = {};
  const n = (v) => (Number.isFinite(+v) ? +v : 0);
  for (const id of PET_IDS) {
    const p = src[id];
    if (!p || typeof p !== 'object') continue;
    const sk = {};
    const rarity = PET_RANKS.includes(p.rarity) && PET_RANKS.indexOf(p.rarity) > PET_RANKS.indexOf(basePetInfo(id).rarity) ? p.rarity : undefined;
    const info = basePetInfo(id, rarity), top = PET_RARITY[info.rarity].max;
    for (const k of info.skills) { const v = Math.min(top, 1e6, Math.max(0, Math.floor(n((p.sk || {})[k])))); if (v) sk[k] = v; }
    const q = { xp: Math.max(0, n(p.xp)), lvl: Math.min(999, Math.max(1, Math.floor(n(p.lvl) || 1))), sk, name: typeof p.name === 'string' && checkName(p.name).ok ? checkName(p.name).name : '', renames: Math.max(0, Math.floor(n(p.renames))) };
    if (rarity) q.rarity = rarity;
    while (Object.values(q.sk).reduce((a, b) => a + Math.min(b, PET_SKILL_MAX), 0) + q.renames > q.lvl - 1) { const k = Object.keys(q.sk)[0]; if (!k) { q.renames = q.lvl - 1; break; } q.sk[k] = Math.min(q.sk[k], PET_SKILL_MAX) - 1; if (!q.sk[k]) delete q.sk[k]; }
    s.pets[id] = q;
  }
  // Treats: used is never less than what the upgrades and levels past 10 cost, and never more than got
  const tr = s.treats && typeof s.treats === 'object' ? s.treats : {};
  const got = Math.min(1e6, Math.max(0, Math.floor(n(tr.got))));
  s.treats = { got, used: Math.min(got, Math.max(0, Math.floor(n(tr.used)), treatsSpent(s.pets))) };
  const g = s.petGames;
  s.petGames = g && typeof g === 'object' && typeof g.day === 'string' ? { day: g.day, n: Math.max(0, Math.floor(n(g.n))) } : { day: '', n: 0 };
  // best score per game; an old save has one number (Fox Watch's best)
  const pb = typeof s.petBest === 'number' ? { fox: s.petBest } : s.petBest && typeof s.petBest === 'object' ? s.petBest : {};
  s.petBest = {};
  for (const id of MINI_IDS) { const v = Math.max(0, Math.floor(n(pb[id]))); if (v) s.petBest[id] = v; }
  s.reported = Array.isArray(s.reported) ? s.reported.filter((x) => typeof x === 'string').slice(-200) : [];
  s.petsKept = Array.isArray(s.petsKept) ? s.petsKept.filter((id) => PET_IDS.includes(id)) : null;
  s.bestFarms = Math.max(Math.floor(n(s.bestFarms)), s.co && s.co.active ? 0 : s.farms);
}
// Pays out a coin pack once per store transaction. Either the normal or the first-purchase product id works.
// Returns the coins added (0 if already paid or unknown).
export const packOf = (productId) => COIN_PACKS.find((p) => p.id === productId || firstId(p.id) === productId);
export const firstOfferAvailable = (pack) => !G.s.firstUsed[pack.id];
// Store order ids already paid out. The store reports its whole order history again on every launch and restore, so an id that is
// forgotten is paid a second time: the list keeps the newest 2000 (a player would need 2000 consumable orders to reach that).
const CREDITED_KEEP = 2000;
function markCredited(txId) {
  G.s.credited[txId] = 1;
  const ids = Object.keys(G.s.credited);
  if (ids.length > CREDITED_KEEP) for (const k of ids.slice(0, ids.length - CREDITED_KEEP)) delete G.s.credited[k];
}
export function creditCoinPack(productId, txId) {
  const pack = packOf(productId);
  if (!pack || !txId || G.s.credited[txId]) return 0;
  markCredited(txId);
  G.s.firstUsed[pack.id] = 1;   // any purchase of a pack uses up its first-purchase discount
  G.s.coins += pack.coins;
  return pack.coins;
}
// ---------- the phone clock ----------
// The latest time this save has seen. Setting the phone clock back does not move it back, so the
// daily challenges, the gift calendar, the ad limit and time away only ever move forward.
// (A clock that was more than 30 days ahead is taken as a mistake that has been fixed.)
export function seenNow(now = Date.now()) {
  const s = G.s;
  if (G.seenAtAway !== undefined) now = Math.min(now, G.seenAtAway);   // the game clock stands still while the game is in the background (markAway)
  if (!(s.maxNow > now) || s.maxNow - now > 30 * 86400e3) s.maxNow = now;
  return s.maxNow;
}
export const today = () => dayKey(new Date(seenNow()));

// Rewarded ads: ADS.perDay a day (local time), ADS.coins each.
export function adsLeftToday() {
  const a = G.s.ads;
  return a.day === today() ? Math.max(0, ADS.perDay - a.count) : ADS.perDay;
}
// kind: 'coins' (ADS.coins skill coins), 'boost' (cash x2 for BOOST.hours), 'double' (doubles the cash in `off`,
// the welcome-back summary) or 'skip' (ADS.skipHours hours of earnings straight away). Returns what was given (0 when nothing could be).
export function creditAdReward(kind = 'coins', off = null) {
  if (adsLeftToday() <= 0) return 0;
  let got = 0;
  if (kind === 'coins') { G.s.coins += ADS.coins; got = ADS.coins; }
  else if (kind === 'boost') got = addBoost();
  else if (kind === 'double') got = creditOfflineDouble(off);
  else if (kind === 'skip') { got = incomePerSec() * 3600 * ADS.skipHours; G.s.cash += got; }
  if (!got) return 0;
  const a = G.s.ads, day = today();
  if (a.day !== day) { a.day = day; a.count = 0; }
  a.count++;
  return got;
}

// ---------- cash boost (rewarded ad, daily gift) ----------
export function addBoost(now = Date.now(), hours = BOOST.hours) {
  const s = G.s, from = Math.max(now, s.boostUntil || 0);
  s.boostUntil = Math.min(now + BOOST.maxHours * 3600e3, from + hours * 3600e3);
  recalc();
  return s.boostUntil - now;
}
export const boostLeft = (now = Date.now()) => Math.max(0, ((G.s.boostUntil || 0) - now) / 1000);
export const canBoost = (now = Date.now()) => boostLeft(now) < BOOST.maxHours * 3600 - 60;
// welcome back: an ad doubles the cash earned while away (once)
export function creditOfflineDouble(off) {
  if (!off || !(off.cash > 0) || off.doubled) return 0;
  off.doubled = true; G.s.cash += off.cash; return off.cash;
}
// what the farm earns a second, for gifts and the balloon (at least 1)
export const incomePerSec = () => Math.max(1, G.st.cashRate);

// ---------- coin boosts (bought with skill coins, used when the player likes) ----------
export const coinBoost = (id) => COIN_BOOSTS.find((b) => b.id === id);
export function buyCoinBoost(id) {
  const b = coinBoost(id), s = G.s;
  if (!b || s.coins < b.coins) return false;
  s.coins -= b.coins;
  s.boostInv[id] = (s.boostInv[id] || 0) + 1;
  return true;
}
export const rushLeft = (now = Date.now()) => Math.max(0, ((G.s.rushUntil || 0) - now) / 1000);
export const canUseCoinBoost = (id, now = Date.now()) => (G.s.boostInv[id] || 0) > 0 && (id !== 'rush' || rushLeft(now) < coinBoost('rush').maxMins * 60 - 60);
// Uses one from the inventory. Cash Rush: x3 for 30 minutes (adds up to 2 hours). Time Warp: 2 hours of earnings now.
export function useCoinBoost(id, now = Date.now()) {
  const s = G.s, b = coinBoost(id);
  if (!b || !canUseCoinBoost(id, now)) return 0;
  s.boostInv[id]--;
  if (id === 'rush') {
    s.rushUntil = Math.min(now + b.maxMins * 60e3, Math.max(now, s.rushUntil || 0) + b.mins * 60e3);
    recalc();
    return s.rushUntil - now;
  }
  const got = incomePerSec() * 3600 * b.hours;
  s.cash += got;
  return got;
}
// ---------- Pro Farmer (one purchase) ----------
export const ownsPro = () => !!G.s.purchases[PRO.id];
export function grantPro() { G.s.purchases[PRO.id] = 1; recalc(); return true; }

// ---------- daily gift calendar ----------
export const calReady = () => (G.s.cal || {}).day !== today();
export const calIndex = () => ((G.s.cal && G.s.cal.n) || 0) % CALENDAR.length;
export function claimCal() {
  if (!calReady()) return null;
  const g = CALENDAR[calIndex()], s = G.s, out = { ...g };
  if (g.coins) { s.coins += g.coins; fillJar(g.coins); }
  if (g.cash) { out.cashAmt = incomePerSec() * 60 * g.cash; s.cash += out.cashAmt; }
  if (g.boost) addBoost(Date.now(), g.boost);
  s.cal = { day: today(), n: ((s.cal && s.cal.n) || 0) + 1 };
  showPoints(SHOW.pts.gift);
  showTask('gift', 1);
  return out;
}

// ---------- the balloon ----------
export function creditVisitor(rnd = Math.random) {
  const cash = incomePerSec() * 60 * VISITOR.cashMinutes, coins = rnd() < VISITOR.coinChance ? VISITOR.coins : 0;
  G.s.cash += cash;
  if (coins) { G.s.coins += coins; fillJar(coins); }
  return { cash, coins };
}

// ---------- Egg Jar and Starter Pack (in-app purchases) ----------
export const jarCap = () => JAR.cap + JAR.capPerLevel * (G.s.jarLevel || 0);
export const jarPayout = () => Math.floor((G.s.jar || 0) * (1 + JAR.bonusPerLevel * (G.s.jarLevel || 0)));
export const jarReady = () => (G.s.jar || 0) >= JAR.min;
export function fillJar(n) { G.s.jar = Math.min(jarCap(), (G.s.jar || 0) + n); }
// Egg Jar bought: pay out what's in it (with its level bonus), once per store transaction.
export function creditJar(txId) {
  if (!txId || G.s.credited[txId]) return 0;
  markCredited(txId);
  const coins = jarPayout();
  G.s.coins += coins; G.s.jar = 0; G.s.jarLevel = (G.s.jarLevel || 0) + 1;
  return coins;
}
export const ownsStarter = () => !!G.s.purchases[STARTER.id];
export function grantStarter() {
  const [slot, id] = STARTER.grants.split(':');
  G.s.purchases[STARTER.id] = 1; G.s.owned[`${slot}:${id}`] = 1;
  recalc();
  return true;
}
// Real-money purchases (see shop.js) end up here once the store confirms them.
export function grantProduct(productId) {
  const set = BUNDLES.find((x) => x.id === productId);   // a full costume or a seasonal pack: every piece
  if (set) { for (const [slot, id] of set.grants) G.s.owned[`${slot}:${id}`] = 1; G.s.purchases[productId] = 1; return true; }   // a full costume: every piece
  const p = PRODUCTS.find((x) => x.id === productId);
  if (!p) return false;
  G.s.owned[`${p.slot}:${p.item}`] = 1;
  G.s.purchases[productId] = 1;
  return true;
}
export function equip(slot, id) {
  if (!itemOf(slot, id) || !owns(slot, id)) return false;
  G.s.look[slot] = id;
  return true;
}
function sanitizeLook() {
  const look = G.s.look;
  for (const slot of Object.keys(DEFAULT_LOOK)) {
    if (!itemOf(slot, look[slot]) || !owns(slot, look[slot])) look[slot] = DEFAULT_LOOK[slot];
  }
}

// ---------- daily challenges ----------
function prevDay(key) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}
export function ensureDaily() {
  const s = G.s, key = today();
  if (s.daily.day === key) return false;
  const old = s.daily;
  const streak = old.day === prevDay(key) && old.tasks.some((t) => t.claimed) ? old.streak : 0;
  const r = rng(`daily-${key}-${s.seed}`);
  const pool = DAILY_TEMPLATES.slice();
  const tasks = [];
  // sized for the player's own farm, even if the day starts on the Collective farm
  const home = onCoFarm() ? s.co.other : s, owned = home.coops.filter((c) => c.own).length;
  while (tasks.length < 3 && pool.length) {
    const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
    const target = t.target(owned - 1, home.farms);
    tasks.push({ id: t.id, text: t.text(target), target, prog: 0, claimed: false, base: 3 + owned });
  }
  s.daily = { day: key, tasks, streak, streakCounted: false };
  emit('daily');
  return true;
}
export function dailyAdd(id, n) {
  for (const t of G.s.daily.tasks) if (t.id === id && t.prog < t.target) t.prog = Math.min(t.target, t.prog + n);
  showTask(id, n);   // the County Show's weekly tasks count the same things
}
export const dailyReward = (t) => Math.min(DAILY_MAX_COINS, Math.ceil((t.base + Math.min(G.s.daily.streak, 7)) * (1 + (G.st.fx.add.daily || 0))));
export function claimDaily(i) {
  const t = G.s.daily.tasks[i];
  if (!t || t.claimed || t.prog < t.target) return 0;
  if (!G.s.daily.streakCounted) { G.s.daily.streak++; G.s.daily.streakCounted = true; }
  t.claimed = true;
  G.s.claims++;
  const r = dailyReward(t);
  G.s.coins += r;
  fillJar(r);
  showPoints(SHOW.pts.daily);
  showTask('daily', 1);
  return r;
}


// ---------- milestone farms (P3-3): farms 10, 20 ... 100 ----------
// Once per save: the first time the player's own farm reaches one, the trophy, the coins (milestoneCoins) and +1% egg value for good are
// earned. Later generations walk past them again without a second payment, so New Generation is not made faster than the tuning allows.
export const milesCount = () => (Array.isArray(G.s.miles) ? G.s.miles.length : 0);
export const hasMilestone = (farmNo) => Array.isArray(G.s.miles) && G.s.miles.includes(farmNo);
// Called when farm number farmNo (farms bought + 1) is reached. Returns { farm, coins, first } for a milestone farm, else null.
function milestoneReached(farmNo) {
  if (!MILESTONE_FARMS.includes(farmNo)) return null;
  if (hasMilestone(farmNo)) return { farm: farmNo, coins: 0, first: false };
  const coins = milestoneCoins(farmNo);
  G.s.miles = [...G.s.miles, farmNo].sort((a, b) => a - b);
  G.s.coins += coins; fillJar(coins);
  return { farm: farmNo, coins, first: true };
}
// A save from before milestone farms (or one restored from the cloud) that is already past some: they are earned on load, so none is missed.
// Reset all progress starts again at farm 1, so it earns nothing here. Returns the farm numbers earned.
export function grantMilestones() {
  const reached = G.s.gen > 1 ? MAX_FARMS : mainFarms() + 1, late = [];
  for (const f of MILESTONE_FARMS) if (f <= reached && !hasMilestone(f)) late.push(milestoneReached(f).farm);
  if (late.length) recalc();
  return late;
}

// ---------- Bakery orders (P3-1) ----------
// Rules in data.js ORDERS. Everything is worked out from the save and the clock (seenNow), nothing needs a server.
export const ordersOn = () => G.s.tut >= 99;
export const ordersPaused = () => onCoFarm();   // orders belong to the player's own farm: they wait while the Collective farm is on screen
// What a size 1 order asks for: the eggs this player collects in ORDERS.minutes minutes of play. `pace` is the eggs collected a minute of play on the
// player's own farm, followed with a slow average (ORDERS.paceWeight a minute), so it follows how the player really plays (tapping, with or without the
// Egg Collector) and does not fall to nothing for the few minutes a new farm needs to fill its coops again.
export const orderBase = () => (G.s.orders.pace || 0) * ORDERS.minutes;
function orderPace(dt) {
  const o = G.s.orders;
  if (onCoFarm() || !ordersOn()) return;
  o.clock += dt;
  while (o.clock >= 60) { o.clock -= 60; o.pace = o.pace ? o.pace + (o.acc - o.pace) * ORDERS.paceWeight : o.acc; o.acc = 0; }
}
export function ordersSync(now = seenNow()) {
  const o = G.s.orders;
  if (!ordersOn() || !o || ordersPaused()) return false;   // (the clock keeps running: what arrived meanwhile comes when the own farm is back)
  const ms = ORDERS.everyHours * 3600e3, life = ORDERS.expireHours * 3600e3;
  const before = o.list.length + '|' + o.n + '|' + o.gone;
  const seen = new Set(o.list.map((x) => x.id));   // only an order the player could have seen is reported as run out
  const expire = (t) => { const keep = o.list.filter((x) => x.prog >= x.goal || x.at + life > t); o.gone += o.list.filter((x) => !keep.includes(x) && seen.has(x.id)).length; o.list = keep; };
  // orders that arrived while the game was closed: the ones that would still be waiting (older ones came and went)
  let t = o.next || now;
  if (t < now - life - ORDERS.max * ms) t = now - life - ORDERS.max * ms;
  while (t <= now) {
    expire(t);
    if (o.list.length < ORDERS.max) {
      const tpl = ORDERS.list[o.n % ORDERS.list.length];
      o.list.push({ id: o.n + 1, k: o.n % ORDERS.list.length, goal: orderGoal(tpl, orderBase()), prog: 0, at: t });
      o.n++;
    }
    t += ms;
  }
  expire(now);
  o.next = o.list.length >= ORDERS.max ? now + ms : t;   // the clock only runs while there is a free place
  const changed = before !== o.list.length + '|' + o.n + '|' + o.gone;
  if (changed) o.upd = Date.now();
  return changed;
}
// Eggs collected on the player's own farm count for every waiting order
function orderAdd(n) {
  const o = G.s.orders;
  if (!o || onCoFarm()) return;
  o.acc += n;
  if (!o.list.length) return;
  let ready = 0;
  for (const x of o.list) { const was = x.prog >= x.goal; x.prog = Math.min(x.goal, x.prog + n); if (!was && x.prog >= x.goal) { o.upd = Date.now(); ready++; } }
  if (ready) emit('orderready', { n: ready });   // one message, however many orders this collection finished
}
export const orderDone = (x) => x.prog >= x.goal;
export const orderLeft = (x, now = seenNow()) => Math.max(0, x.at + ORDERS.expireHours * 3600e3 - now);
export const orderCoinsLeft = () => { const d = G.s.orderDay; return d && d.day === today() ? Math.max(0, ORDERS.coinsPerDay - d.coins) : ORDERS.coinsPerDay; };
// Claims a finished order: { coins, cash, boost (ms added), capped, pts }. Returns null when it is not finished (or the Collective farm is on screen).
export function claimOrder(id) {
  const o = G.s.orders, i = o.list.findIndex((x) => x.id === id), x = o.list[i];
  if (!x || !orderDone(x) || ordersPaused()) return null;
  const tpl = ORDERS.list[x.k], s = G.s, out = { who: tpl.who, coins: 0, cash: 0, boost: 0, mins: tpl.boost || 0, capped: false, pts: 0 };
  const day = today();
  if (!s.orderDay || s.orderDay.day !== day) s.orderDay = { day, coins: 0, pts: 0 };
  if (tpl.coins) {
    out.coins = Math.min(tpl.coins, orderCoinsLeft());
    if (out.coins < tpl.coins) { out.capped = true; }   // the day's coins from orders are used up: the rest is paid as cash
    if (out.coins) { s.coins += out.coins; fillJar(out.coins); s.orderDay.coins += out.coins; }
    if (out.capped) out.cash = incomePerSec() * 60 * ORDERS.capCashMins * (1 - out.coins / tpl.coins);
  }
  if (tpl.cash) out.cash += incomePerSec() * 60 * tpl.cash;
  if (out.cash) s.cash += out.cash;
  if (tpl.boost) out.boost = addBoost(Date.now(), tpl.boost / 60);
  if (s.orderDay.pts < ORDERS.showPerDay) { s.orderDay.pts++; out.pts = ORDERS.showPts; showPoints(ORDERS.showPts); }
  o.list.splice(i, 1);
  o.done++; o.upd = Date.now();
  ordersSync();
  return out;
}
// how many orders are ready to claim (for the dot on the tab)
export const ordersReady = () => (ordersOn() && !ordersPaused() ? G.s.orders.list.filter(orderDone).length : 0);
export function takeOrdersGone() { const o = G.s.orders, n = o.gone; o.gone = 0; return n; }

// ---------- the County Show ----------
// A 4-week season with weekly tasks and a 30-tier track of Rosettes (data.js SHOW). Everything here is worked out from the
// clock and the save, so nothing needs a server. The pass is a consumable Play product credited once per order id.
export const passKey = (season) => `${SHOW.passId}_${season}`;
export const ownsPass = (season = seasonOf(seenNow())) => !!G.s.purchases[passKey(season)];
// Credits a Show Pass bought in the store: once per order id. The season is the one the purchase was made in (so a restore
// later puts it on the right season). Returns the season, or 0 if nothing was credited.
export function creditShowPass(txId, when = Date.now()) {
  if (!txId || G.s.credited[txId]) return 0;
  const season = seasonOf(when);
  if (season < 1) return 0;
  markCredited(txId);
  G.s.purchases[passKey(season)] = 1;
  return season;
}
export const showTier = () => tierOf(G.s.show.points);
function makeTasks(week) {
  const home = onCoFarm() ? G.s.co.other : G.s, owned = Math.max(1, home.coops.filter((c) => c.own).length);
  return showThemeOf(week).tasks.map((kind, i) => ({ kind, target: Math.max(1, SHOW_TASKS[kind].target(owned - 1, home.farms)), prog: 0, pts: SHOW.taskPts[i], done: false }));
}
// Gives out one reward { coins, cash, xp, rush, warp, item }. Free coins are coins earned by playing (they fill the Egg Jar);
// the pass's are not. Pet XP goes to the worn pet (else the first pet owned; with no pet it turns into coins).
function applyShowReward(r, fill, out = { coins: 0, cash: 0, xp: 0, rush: 0, warp: 0, treats: 0, items: [], levels: 0 }) {
  const s = G.s;
  let coins = r.coins || 0;
  if (r.cash) { const c = incomePerSec() * 60 * r.cash; s.cash += c; out.cash += c; }
  if (r.rush) { s.boostInv.rush = (s.boostInv.rush || 0) + r.rush; out.rush += r.rush; }
  if (r.warp) { s.boostInv.warp = (s.boostInv.warp || 0) + r.warp; out.warp += r.warp; }
  if (r.xp) {
    const id = wornPet() || PET_IDS.find((p) => owns('pet', p));
    if (id) { out.xp += r.xp; out.levels += addPetXp(id, r.xp).levels; } else coins += Math.floor(r.xp / 50);
  }
  if (r.treats) { s.treats.got += r.treats; out.treats += r.treats; }
  if (r.item) { s.owned[`${r.item[0]}:${r.item[1]}`] = 1; out.items.push(r.item); }
  if (coins) { s.coins += coins; out.coins += coins; if (fill) fillJar(coins); }
  return out;
}
// Points and tasks. Rosettes never come from ads.
export function showPoints(n) {
  const sh = G.s.show;
  if (!sh || sh.season < 1 || !(n > 0)) return;
  sh.points += n;
}
export function showTask(kind, n = 1) {
  const sh = G.s.show;
  if (!sh || sh.season < 1) return;
  for (const t of sh.tasks) {
    if (t.kind !== kind || t.done) continue;
    t.prog = Math.min(t.target, t.prog + n);
    if (t.prog >= t.target) { t.done = true; sh.points += Math.round(t.pts * (G.st.rosette || 1)); emit('showtask', { task: t }); }
  }
}
// Time on the farm: a few Rosettes a minute, up to SHOW.pts.playCap a day, and the weekly "play for" task
function showPlay(dt) {
  const sh = G.s.show;
  if (!sh || sh.season < 1) return;
  sh.playAcc += dt;
  while (sh.playAcc >= 60) {
    sh.playAcc -= 60;
    const day = today();
    if (sh.playDay !== day) { sh.playDay = day; sh.playPts = 0; }
    showTask('play', 1);
    const add = Math.min(SHOW.pts.perMin, SHOW.pts.playCap - sh.playPts);
    if (add > 0) { sh.playPts += add; sh.points += add; }
  }
}
// What the player gets at the end of a season: every reached tier not yet claimed, free and pass, all at once
function settleShow(sh) {
  const reached = tierOf(sh.points), pass = !!G.s.purchases[passKey(sh.season)];
  const out = { coins: 0, cash: 0, xp: 0, rush: 0, warp: 0, treats: 0, items: [], levels: 0 };
  for (let t = 1; t <= reached; t++) {
    if (!sh.claimedFree.includes(t)) applyShowReward(showReward('free', t, sh.season), true, out);
    if (pass && !sh.claimedPaid.includes(t)) applyShowReward(showReward('paid', t, sh.season), false, out);
  }
  return { season: sh.season, tier: reached, pass, ...out };
}
// Keeps the save on the current season and week (called once a second, and when the game opens). When a season has ended,
// what was reached but not claimed is given out and a summary waits in show.pending for the popup.
export function showSync(now = seenNow()) {
  if (!showActive(now)) return false;
  const season = seasonOf(now), week = weekOf(now);
  let sh = G.s.show, changed = false;
  if (sh.season !== season) {
    const sum = sh.season >= 1 && sh.points > 0 ? settleShow(sh) : null;
    sh = G.s.show = { ...newShow(), season, pending: sum || sh.pending || null };
    changed = true;
  }
  if (sh.week !== week) { sh.week = week; sh.tasks = makeTasks(week); changed = true; }
  return changed;
}
export const showLeft = (now = seenNow()) => Math.max(0, (seasonStart(seasonOf(now) + 1) - now) / 1000);
export function showClaim(track, tier) {
  const sh = G.s.show, list = track === 'free' ? sh.claimedFree : sh.claimedPaid;
  if (sh.season < 1 || !(tier >= 1 && tier <= showTier()) || list.includes(tier)) return null;
  if (track === 'paid' && !ownsPass(sh.season)) return null;
  list.push(tier);
  return applyShowReward(showReward(track, tier, sh.season), track === 'free');
}
// How many rewards can be claimed now (for the dot on the button)
export function showClaimable() {
  const sh = G.s.show;
  if (sh.season < 1) return 0;
  const t = showTier(), pass = ownsPass(sh.season);
  let n = 0;
  for (let k = 1; k <= t; k++) { if (!sh.claimedFree.includes(k)) n++; if (pass && !sh.claimedPaid.includes(k)) n++; }
  return n;
}
export function showClaimAll() {
  const sh = G.s.show, out = { coins: 0, cash: 0, xp: 0, rush: 0, warp: 0, treats: 0, items: [], levels: 0 }, t = showTier(), pass = ownsPass(sh.season);
  let n = 0;
  for (let k = 1; k <= t; k++) {
    for (const track of pass ? ['free', 'paid'] : ['free']) {
      const list = track === 'free' ? sh.claimedFree : sh.claimedPaid;
      if (list.includes(k)) continue;
      list.push(k);
      applyShowReward(showReward(track, k, sh.season), track === 'free', out);
      n++;
    }
  }
  return n ? out : null;
}
// The summary popup waits in show.pending until it has been shown
export function takeShowSummary() { const p = G.s.show.pending; G.s.show.pending = null; return p; }

// ---------- Heritage Breeds ----------
export const breedsOn = () => !onCoFarm() && G.s.farms >= BREEDS.startFarms;
// the starter set: its 4 breeds, found from farm 10 until the player has them all (or from farm 30 with the rest)
export const STARTER_IDS = () => BREED_SET_IDS[BREEDS.starterSet];
export const starterOn = () => !onCoFarm() && G.s.farms >= BREEDS.starterFarms && G.s.farms < BREEDS.startFarms && STARTER_IDS().some((id) => !breedOwned(id));
// finds an hour of play right now: the full rate from farm 30, the starter rate from farm 10 while starter breeds are missing, else none
const breedShare = () => (breedsOn() ? BREEDS.perHour : starterOn() ? BREEDS.starterPerHour : 0);
export const breedOwned = (id) => ((G.s.breeds || {})[id] || 0) > 0;
export const breedsOwned = () => BREED_IDS.filter(breedOwned);
export function breedFx(breeds) {
  const out = { value: 0, lay: 0, hatch: 0, gold: 0, cap: 0, farm: 0 };
  if (!breeds || typeof breeds !== 'object') return out;
  BREEDS.sets.forEach((set, i) => {
    const have = BREED_SET_IDS[i].filter((id) => breeds[id] > 0).length;
    out[set.kind] += have * set.per + (have === BREED_SET_IDS[i].length ? set.bonus : 0);
  });
  return out;
}
const pickStarter = () => { const left = STARTER_IDS().filter((id) => !breedOwned(id)); return left.length ? left[Math.floor(Math.random() * left.length)] : null; };
const BREED_W = BREED_IDS.map((id) => BREEDS.sets[BREED_TABLE[id].set].w);
function pickBreed() {
  const fresh = BREED_IDS.filter((id) => !breedOwned(id));
  const from = fresh.length && Math.random() < BREEDS.newBias ? fresh : BREED_IDS;
  const w = (id) => BREED_W[BREED_IDS.indexOf(id)];
  let r = Math.random() * from.reduce((a, id) => a + w(id), 0);
  for (const id of from) { r -= w(id); if (r < 0) return id; }
  return from[from.length - 1];
}
// Each chicken hatched on the player's own farm (from farm 30) has a small chance to be a rare breed. A breed found again
// turns into skill coins.
function rollBreeds(n) {
  const full = breedsOn();
  if ((!full && !starterOn()) || !(n > 0)) return [];
  const e = full ? n * BREEDS.chance : 0;   // (before farm 30 only the hourly share finds a starter breed)
  let f = Math.floor(e);
  if (Math.random() < e - f) f++;
  if (G.s.breedMeter >= 1) { G.s.breedMeter -= 1; f++; }   // the hourly share: the next hatch brings it
  const out = [];
  for (let k = 0; k < f; k++) {
    const id = full ? pickBreed() : pickStarter();
    if (!id) break;   // every starter breed is found
    const dup = breedOwned(id), coins = dup ? BREEDS.dupCoins : 0;
    G.s.breeds[id] = (G.s.breeds[id] || 0) + 1;
    if (coins) { G.s.coins += coins; fillJar(coins); }
    out.push({ id, dup, coins });
  }
  return out;
}

// ---------- offline progress ----------
// Hens keep laying while you are away. With the Egg Collector the cash comes in at half rate; without it,
// eggs wait in the nests until they are full.
// How much a timed boost adds on average between from and to (ms): boosts is a list of [until, mult].
// Boosts that overlap multiply, exactly as they do while playing.
export function boostShare(from, to, boosts) {
  if (!(to > from)) return 1;
  const cuts = [...new Set([from, to, ...boosts.map((b) => b[0]).filter((u) => u > from && u < to)])].sort((a, b) => a - b);
  let sum = 0;
  for (let k = 0; k + 1 < cuts.length; k++) sum += (cuts[k + 1] - cuts[k]) * boosts.reduce((m, [u, x]) => (u > cuts[k] ? m * x : m), 1);
  return sum / (to - from);
}
// The Auto Hatchery while you are away: it hatches every hatch time (counted in away time), fills the coop it is on, then moves
// to the next coop with room, exactly as tick() does. Returns each coop's chicken-seconds over the away time (what its hens
// lay from) and leaves the coops with the chickens hatched. Twins are an average (carried over), and breed finds, dailies
// and the farmhouse crow do not happen away: hatched counts, nothing else.
function awayHatch(teff) {
  const s = G.s, st = G.st, cs = s.coops.map(() => 0);
  const per = Math.max(1, st.batch + st.twin), gap = Math.max(0.25, st.hatchTime * st.autoMul);
  let t = 0, carry = 0;
  while (t < teff) {
    if (coopFull(s.sel)) { const nx = nextOpenCoop(s.sel); if (nx < 0) break; s.sel = nx; }   // full: on to the next coop with room (every coop full: done)
    carry += per;
    const c = s.coops[s.sel], n = Math.min(Math.floor(carry), st.coop[s.sel].cap - c.chickens);
    carry -= Math.floor(carry);
    c.chickens += n; s.hatched += n;
    const step = Math.min(gap, teff - t);
    s.coops.forEach((k, i) => { if (k.own) cs[i] += k.chickens * step; });
    t += step;
  }
  s.coops.forEach((k, i) => { if (k.own) cs[i] += k.chickens * (teff - t); });   // nothing left to hatch: the rest of the time
  return cs;
}
// Hens keep laying while you are away. With the Egg Collector the cash comes in at half rate; without it,
// eggs wait in the nests until they are full. Timed boosts only count for the part of the time away
// they were still running, and the time away is paid once (lastSeen moves on).
// since: when the time away started (the Collective swap passes the other farm's own time).
// The latest time the save had seen when it was loaded: load() itself moves the phone clock record on (showSync, today()), so the
// first payout after opening the game must start from what the save held, not from now (before Jan 2027 a cold start paid nothing).
let seenAtLoad = null;   // { s: the save it was read from, t }
// The game went to the background (hidden page or Android pause): freeze the game clock at how far it had got. The 10 s save, the tick and the
// daily check keep running (or fire when the phone wakes the page before the resume event) and would move lastSeen and maxNow up to now and
// swallow the time away. applyOffline uses this value once, on return.
export function markAway() { if (G.seenAtAway === undefined) G.seenAtAway = Math.max(Number(G.s.maxNow) || 0, Number(G.s.lastSeen) || 0); }
export function applyOffline(now = Date.now(), since = null) {
  const s = G.s, away0 = G.seenAtAway;
  const from = since !== null ? since : Math.max(Number(s.lastSeen) || now, seenAtLoad && seenAtLoad.s === s ? seenAtLoad.t : away0 !== undefined ? away0 : s.maxNow || 0);
  if (since === null) { seenAtLoad = null; G.seenAtAway = undefined; }
  s.lastSeen = now;
  // on the Collective farm, time away only counts until farming ends on Saturday night
  const coEnd = onCoFarm() ? farmEnd(s.co.week) : Infinity;
  const away = Math.max(0, (Math.min(now, coEnd) - from) / 1000);   // the real time away; elapsed is what gets paid (capped)
  const elapsed = Math.max(0, Math.min(away, G.st.awayCap || OFFLINE_CAP_SEC));
  // the farm at its normal rates: the multipliers in G.st may belong to boosts that ended while away
  const keep = [s.boostUntil, s.rushUntil, s.co && s.co.frenzyUntil];
  s.boostUntil = 0; s.rushUntil = 0; if (s.co) s.co.frenzyUntil = 0;
  recalc();
  const to = from + elapsed * 1000;
  const valueShare = boostShare(from, to, [[keep[0] || 0, BOOST.mult], [keep[1] || 0, COIN_BOOSTS[0].mult]]);
  const laying = onCoFarm() ? boostShare(from, to, [[keep[2] || 0, CO_BOOSTS[0].mult]]) : 1;
  let eggs = 0, cash = 0;
  if (elapsed >= 60 && (G.st.cashRate > 0 || G.st.autoHatch)) {
    // time away counts at the away rate (Pro Farmer: double). The Auto Hatchery keeps filling coops for that long, so
    // each coop lays for chicken-seconds that grow as it hatches; without it the hens in the coops now are all there is.
    const teff = elapsed * G.st.offlineEff * (ownsPro() ? PRO.awayMult : 1);
    const chickSec = G.st.autoHatch ? awayHatch(teff) : s.coops.map((c) => (c.own ? c.chickens * teff : 0));
    s.coops.forEach((c, i) => {
      const q = G.st.coop[i];
      if (!c.own || !(chickSec[i] > 0)) return;
      const made = chickSec[i] / q.interval * laying;
      if (G.st.autoCollect) { eggs += made; cash += made * q.value * valueShare; s.total += made; if (onCoFarm()) s.co.eggs += made; }
      else { const add = Math.min(q.eggCap - c.eggs, made); if (add > 0) { c.eggs += add; eggs += add; } }
    });
  }
  s.boostUntil = keep[0]; s.rushUntil = keep[1]; if (s.co) s.co.frenzyUntil = keep[2];
  recalc();
  s.cash += cash;
  // a real return (the game opened again, not a Collective swap): the Welcome-back popup always shows after more than 5 minutes away,
  // and when nothing was earned it says why (nests already full, or no hens) so the player has one next step
  const back = since === null && away > AWAY.popupMin;
  if (since === null && (back || eggs >= 1)) noteReturn(back, eggs >= 1);
  if (eggs < 1 && !back) return null;
  const reason = eggs >= 1 ? null : elapsed < 60 ? 'none' : totalChickens() > 0 ? 'full' : 'empty';   // full: the nests were full and there is no Egg Collector; empty: no hens at work
  return { elapsed, away, eggs, cash, collected: G.st.autoCollect, reason };
}

// ---------- save / load ----------
let saving = true; // false once another tab took over, or a save is being replaced
export function save() {
  if (!saving) return;
  try {
    G.s.lastSeen = G.seenAtAway !== undefined ? G.seenAtAway : Date.now();   // (a save from a timer while in the background must not swallow the time away)
    seenNow(G.s.lastSeen);
    const json = JSON.stringify(G.s);
    try { localStorage.setItem(SAVE_KEY, json); }
    catch (e) {
      // no room: the autosave copies and the backup are the first to give way, because the save itself matters most
      localStorage.removeItem(AUTO_KEY); localStorage.removeItem(SAVE_KEY + '_bak');
      localStorage.setItem(SAVE_KEY, json);
    }
    keepAutosave(json);
    G.saveFails = 0;
  } catch (e) {
    // storage full or blocked: after a few misses in a row, tell the player (once until a save works again)
    G.saveFails = (G.saveFails || 0) + 1;
    if (G.saveFails === 3) emit('savefail');
  }
}
export function stopSaving() { saving = false; }

// ---------- autosaves and save codes ----------
// Besides the save itself, the phone keeps a copy every 10 minutes (the last 3). If the save is
// ever damaged, the game starts from the newest copy that still reads. Settings > Save backup
// can also go back to one of them, or move the farm with a save code.
const AUTO_KEY = SAVE_KEY + '_auto', AUTO_EVERY = 10 * 60e3, AUTO_KEEP = 3;
const asSave = (json) => { try { const p = JSON.parse(json); return p && typeof p === 'object' && !Array.isArray(p) && Array.isArray(p.coops) ? p : null; } catch (e) { return null; } };
export function autosaves() {
  try {
    const l = JSON.parse(localStorage.getItem(AUTO_KEY) || '[]');
    return Array.isArray(l) ? l.filter((a) => a && typeof a.t === 'number' && typeof a.s === 'string') : [];
  } catch (e) { return []; }
}
function keepAutosave(json, force = false) {
  const list = autosaves(), last = list[list.length - 1];
  if (!force && last && Date.now() - last.t < AUTO_EVERY) return;
  list.push({ t: Date.now(), s: json });
  try { localStorage.setItem(AUTO_KEY, JSON.stringify(list.slice(-AUTO_KEEP))); } catch (e) { /* no room: the save itself matters more */ }
}
const num0 = (v) => (typeof v === 'number' && isFinite(v) ? Math.max(0, v) : 0);
// What an autosave or save code holds, for the "are you sure" question
export const saveSummary = (p) => ({ total: num0(p.total), farm: Math.floor(num0(p.farms)) + 1, name: typeof p.name === 'string' ? p.name.slice(0, 16) : '' });
// A save code: "EGG1:" and the save as base64 (UTF-8, so any name survives the trip).
export function exportCode() {
  const json = JSON.stringify({ ...G.s, lastSeen: Date.now() });
  return 'EGG1:' + btoa(unescape(encodeURIComponent(json)));
}
export function readCode(code) {
  const c = String(code || '').replace(/\s+/g, '');
  if (!c.startsWith('EGG1:')) return null;
  try { return asSave(decodeURIComponent(escape(atob(c.slice(5))))); } catch (e) { return null; }
}
// Replace this phone's save (from a code or an autosave). The current farm goes into the autosaves
// first, so it can be undone. The page reloads afterwards.
export function replaceSave(p) {
  try {
    keepAutosave(JSON.stringify(G.s), true);
    localStorage.setItem(SAVE_KEY, JSON.stringify(p));
  } catch (e) { return false; }
  saving = false; // nothing may overwrite it before the reload
  return true;
}

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { /* ignore */ }
  const base = newState();
  G.s = base;
  G.newerSave = false; G.seenAtAway = undefined;
  let legacy = false;   // a save from before the farming story existed: what it has already done has no time
  // An empty value is a save that was cut off completely, not "no save". A missing value with autosaves still there means the
  // farm's main key went missing: the autosaves are the farm. (Only a key that was never written, with no autosaves, is a new player.)
  let p = raw === null || raw.trim() === '' ? null : asSave(raw);
  if (!p && (raw !== null || autosaves().length)) {
    // damaged: keep it as _bak, and start from the newest autosave that still reads
    if (raw) { try { localStorage.setItem(SAVE_KEY + '_bak', raw); } catch (e) { /* ignore */ } }
    const list = autosaves();
    for (let i = list.length - 1; i >= 0 && !p; i--) { p = asSave(list[i].s); if (p) G.restoredFrom = list[i].t; }
    if (!p) G.saveLost = true;   // nothing readable: a new farm starts, and main.js says so
  }
  {
    if (p && Number(p.seenBuild) > BUILD) {
      // written by a newer build (a phone that updated, a restored cloud save): this build keeps what it does not know, and an
      // untouched copy is kept too, because this build's own save (which sets seenBuild back) is the first to overwrite it
      G.newerSave = true;
      try { localStorage.setItem(SAVE_KEY + '_newer', G.restoredFrom ? JSON.stringify(p) : raw); } catch (e) { /* no room: the save itself matters more */ }
    }
    if (p) {
      if (p.tut === undefined && Number(p.hatched) > 0) p.tut = 99; // existing players skip the guided start
      legacy = p.journey === undefined;
      G.s = { ...base, ...p, look: { ...base.look, ...p.look }, settings: { ...base.settings, ...p.settings }, daily: { ...base.daily, ...p.daily } };
      G.s.coops = base.coops.map((b, i) => ({ ...b, ...(p.coops && p.coops[i]) }));
      if (!G.s.coops[0].own) G.s.coops[0].own = true;
      if (!(G.s.sel >= 0 && G.s.sel < MAX_COOPS && G.s.coops[G.s.sel].own)) G.s.sel = 0;
    }
  }
  sanitizeNumbers();
  seenAtLoad = p ? { s: G.s, t: Math.max(G.s.lastSeen || 0, G.s.maxNow || 0) } : null;   // (see applyOffline) taken before anything reads the clock
  sanitizeCo();
  sanitizeShow();
  for (const k of purchasedKeys(G.s.purchases)) G.s.owned[k] = 1;   // heal: a bought bundle always has all its pieces
  // farmhouse picks: only known parts
  G.s.techHide = Array.isArray(G.s.techHide) ? [...new Set(G.s.techHide.filter((id) => COOP_TECH.some((t) => t.id === id)))] : [];
  if (Array.isArray(G.s.house)) G.s.house = [...new Set(G.s.house.filter((p) => typeof p === 'string' && isFinite(housePartFarm(p))))]; else G.s.house = null;
  G.s.settings.daynight = G.s.settings.daynight !== false; G.s.settings.contrast = !!G.s.settings.contrast;
  setNumberStyle(G.s.settings.numbers);
  showSync();
  sanitizeOrders();
  grantFarmRewards();
  grantGenRewards();
  sanitizeLook();
  recalc();
  G.milesLate = grantMilestones();   // milestone farms passed before this update (main.js tells the player once)
  ordersSync();
  // Skills, DNA and gadgets make coops bigger than their Coop Space level, so the flock is checked
  // against the real sizes only now (checking earlier cut the extra chickens and eggs on every start).
  G.s.coops.forEach((c, i) => { const q = G.st.coop[i]; c.chickens = Math.min(c.chickens, q.cap); c.eggs = Math.min(c.eggs, q.eggCap); });
  G.alerted = coopFull(G.s.sel) ? G.s.sel : -1;
  sanitizeJourney(legacy);
  return raw !== null || !!G.restoredFrom;   // (an empty or damaged save is still a save: the first-run screens are for new players)
}
function sanitizeJourney(legacy) {
  const s = G.s, j = s.journey && typeof s.journey === 'object' ? s.journey : {}, n = (v) => Math.floor(Math.min(1e9, Math.max(0, Number.isFinite(+v) ? +v : 0)));
  const at = {};
  for (const st of JOURNEY_STEPS) { const v = j.at && j.at[st.id]; if (typeof v === 'number' && isFinite(v)) at[st.id] = v < 0 ? -1 : Math.min(1e9, Math.round(v)); }
  s.journey = { at, returns: n(j.returns), offline: n(j.offline) };
  if (legacy) journeyNote(-1);
}
// A damaged or hand-edited save must never leave NaN or negative numbers in the game.
function sanitizeNumbers() {
  const s = G.s, fix = (v, lo = 0, hi = Infinity) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  // daily challenges: a damaged list would stop the game on every start, so anything odd is dropped
  // (a new set comes with the next day)
  const d = s.daily;
  if (!d || typeof d !== 'object') s.daily = { day: '', tasks: [], streak: 0, streakCounted: false };
  else {
    d.day = typeof d.day === 'string' ? d.day : '';
    d.tasks = Array.isArray(d.tasks) ? d.tasks.filter((t) => t && typeof t === 'object' && typeof t.id === 'string' && typeof t.text === 'string').slice(0, 3) : [];
    for (const t of d.tasks) { t.target = Math.max(1, fix(t.target, 1)); t.prog = fix(t.prog, 0, t.target); t.base = fix(t.base, 0, 99); t.claimed = !!t.claimed; }
    d.streak = Math.floor(fix(d.streak, 0, 1e6)); d.streakCounted = !!d.streakCounted;
  }
  for (const k of ['cash', 'coins', 'total', 'farms', 'hatched', 'taps', 'crows', 'goldens', 'claims', 'maxCoops', 'upgrades', 'playTime', 'seenBuild', 'tut', 'boostUntil', 'rushUntil', 'jar', 'jarLevel', 'maxNow', 'coPicks', 'resetAt']) s[k] = fix(s[k]);
  s.coPicks = Math.floor(Math.min(s.coPicks, 52));
  const tc = s.tapCoins;
  s.tapCoins = tc && typeof tc === 'object' && typeof tc.day === 'string' ? { day: tc.day, n: Math.floor(fix(tc.n, 0, 1e6)), told: !!tc.told } : null;
  s.boostInv = { rush: Math.floor(fix((s.boostInv || {}).rush, 0, 999)), warp: Math.floor(fix((s.boostInv || {}).warp, 0, 999)) };
  s.farms = Math.floor(Math.min(s.farms, BUYABLE_FARMS));
  // generation: 1 or more; Golden Feathers and Generation tree levels are whole numbers within the perks' limits
  s.gen = Math.max(1, Math.floor(fix(s.gen, 1, GEN.maxGen)));
  s.feathers = Math.floor(fix(s.feathers, 0, 1e9));
  const gt = s.genTree && typeof s.genTree === 'object' ? s.genTree : {};
  s.genTree = {};
  for (const p of GEN_PERKS) { const v = Math.floor(fix(gt[p.id], 0, p.max)); if (v > 0) s.genTree[p.id] = v; }
  s.coops.forEach((c, i) => {
    c.chickens = Math.floor(fix(c.chickens)); c.eggs = fix(c.eggs); c.acc = fix(c.acc, 0, 1);
    c.cap = Math.floor(fix(c.cap, 0, 30)); c.speed = Math.floor(fix(c.speed, 0, 30));
    c.own = !!c.own && (i === 0 || s.coops[i - 1].own);
    if (!c.own) { c.chickens = 0; c.eggs = 0; }
  });
  if (!s.hu || typeof s.hu !== 'object') s.hu = {};
  for (const u of HOUSE_UPG) s.hu[u.id] = Math.floor(fix(s.hu[u.id], 0, u.max));
  if (typeof s.name !== 'string') s.name = 'Rooster';
  s.name = s.name.slice(0, 16) || 'Rooster';
  if (s.name !== 'Rooster' && !checkName(s.name).ok) s.name = 'Rooster';   // names from before the filter are checked too
  sanitizePets();
  if (!s.owned || typeof s.owned !== 'object') s.owned = {};
  if (!s.ach || typeof s.ach !== 'object') s.ach = {};
  if (!s.purchases || typeof s.purchases !== 'object') s.purchases = {};
  if (!s.credited || typeof s.credited !== 'object') s.credited = {};
  if (!s.firstUsed || typeof s.firstUsed !== 'object') s.firstUsed = {};
  if (!s.ads || typeof s.ads.day !== 'string') s.ads = { day: '', count: 0 };
  s.ads.count = Math.floor(fix(s.ads.count, 0, ADS.perDay));
  if (!s.skills || typeof s.skills !== 'object') s.skills = {};
  // a skill whose top level was lowered in an update (Heavy Yolk: 5 -> 2) gives back the coins for the levels it lost
  for (const k of SKILLS) {
    const had = Math.floor(fix(s.skills[k.id], 0, Number.isFinite(k.max) ? 1000 : 1e9));   // Legend skills have no top level
    for (let l = k.max; l < had; l++) s.coins += skillCost(k, l);
    s.skills[k.id] = Math.min(had, k.max);
  }
  s.maxCoops = Math.max(1, Math.floor(s.maxCoops), s.coops.filter((c) => c.own).length);
}
// County Show and Heritage Breeds from a save: anything odd is dropped rather than trusted.
function sanitizeShow() {
  const s = G.s, fix = (v, lo = 0, hi = Infinity) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  const src = s.show && typeof s.show === 'object' ? s.show : {}, sh = newShow();
  const tiers = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => Number.isInteger(x) && x >= 1 && x <= SHOW.tiers))].sort((a, b) => a - b) : []);
  sh.season = Math.floor(fix(src.season, 0, 1e5));
  sh.points = Math.floor(fix(src.points, 0, 1e7));
  sh.claimedFree = tiers(src.claimedFree); sh.claimedPaid = tiers(src.claimedPaid);
  sh.week = Math.floor(fix(src.week, 0, 1e6));
  sh.tasks = (Array.isArray(src.tasks) ? src.tasks : []).filter((t) => t && typeof t === 'object' && SHOW_TASKS[t.kind]).slice(0, 3)
    .map((t) => { const target = Math.max(1, fix(t.target, 1, 1e15)); return { kind: t.kind, target, prog: fix(t.prog, 0, target), pts: Math.floor(fix(t.pts, 0, 1000)), done: !!t.done }; });
  sh.playDay = typeof src.playDay === 'string' ? src.playDay.slice(0, 12) : '';
  sh.playPts = fix(src.playPts, 0, SHOW.pts.playCap); sh.playAcc = fix(src.playAcc, 0, 59.99);
  const p = src.pending;
  if (p && typeof p === 'object') {
    sh.pending = { season: Math.floor(fix(p.season, 1, 1e5)), tier: Math.floor(fix(p.tier, 0, SHOW.tiers)), pass: !!p.pass,
      coins: Math.floor(fix(p.coins, 0, 1e6)), cash: fix(p.cash, 0, 1e300), xp: Math.floor(fix(p.xp, 0, 1e6)), rush: Math.floor(fix(p.rush, 0, 999)), warp: Math.floor(fix(p.warp, 0, 999)), treats: Math.floor(fix(p.treats, 0, 999)), levels: Math.floor(fix(p.levels, 0, 999)),
      items: (Array.isArray(p.items) ? p.items : []).filter((it) => Array.isArray(it) && isShowKey(`${it[0]}:${it[1]}`)).slice(0, 10).map((it) => [it[0], it[1]]) };
  }
  s.show = sh;
  const b = s.breeds && typeof s.breeds === 'object' ? s.breeds : {};
  s.breeds = {};
  for (const id of BREED_IDS) { const n = Math.floor(fix(b[id], 0, 1e6)); if (n > 0) s.breeds[id] = n; }
  s.breedMeter = fix(s.breedMeter, 0, 3);
  const bc = s.breedClock && typeof s.breedClock === 'object' ? s.breedClock : {};
  s.breedClock = { day: Math.floor(fix(bc.day, 0, 1e7)), sec: fix(bc.sec, 0, 86400) };
}
// Bakery orders and milestone farms from a save: anything odd is dropped rather than trusted.
function sanitizeOrders() {
  const s = G.s, fix = (v, lo = 0, hi = Infinity) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  const src = s.orders && typeof s.orders === 'object' ? s.orders : {}, o = newOrders();
  o.n = Math.floor(fix(src.n, 0, 1e9)); o.pace = fix(src.pace, 0, 1e15); o.acc = fix(src.acc, 0, 1e15); o.clock = fix(src.clock, 0, 59.99); o.next = fix(src.next, 0, 1e15); o.done = Math.floor(fix(src.done, 0, 1e9)); o.gone = Math.floor(fix(src.gone, 0, 99)); o.upd = fix(src.upd, 0, 1e15);
  const seen = new Set();
  o.list = (Array.isArray(src.list) ? src.list : []).filter((x) => x && typeof x === 'object' && Number.isInteger(x.k) && x.k >= 0 && x.k < ORDERS.list.length).slice(0, ORDERS.max)
    .map((x) => { const goal = Math.max(1, fix(x.goal, 1, 1e18)); return { id: Math.floor(fix(x.id, 0, 1e9)), k: x.k, goal, prog: fix(x.prog, 0, goal), at: fix(x.at, 0, 1e15) }; })
    .filter((x) => x.id > 0 && !seen.has(x.id) && seen.add(x.id));
  s.orders = o;
  const d = s.orderDay && typeof s.orderDay === 'object' ? s.orderDay : {};
  s.orderDay = { day: typeof d.day === 'string' ? d.day.slice(0, 12) : '', coins: Math.floor(fix(d.coins, 0, ORDERS.coinsPerDay)), pts: Math.floor(fix(d.pts, 0, ORDERS.showPerDay)) };
  s.miles = [...new Set((Array.isArray(s.miles) ? s.miles : []).filter((f) => MILESTONE_FARMS.includes(f)))].sort((a, b) => a - b);
}
// Collective data from a save: anything odd is dropped rather than trusted.
function sanitizeCo() {
  const s = G.s, fix = (v, lo = 0, hi = Infinity) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
  const d = s.dna && typeof s.dna === 'object' ? s.dna : {};
  s.dna = {};
  for (const k of DNA) if (d[k.id]) s.dna[k.id] = Math.floor(fix(d[k.id], 0, DNA_MAX));
  s.coWins = Math.floor(fix(s.coWins));
  const c = s.co;
  if (!c || typeof c !== 'object' || !c.group || !Array.isArray(c.group.members)) { s.co = null; return; }
  const farm = (f) => {
    const b = freshCoFarm();
    if (!f || typeof f !== 'object') return b;
    const coops = b.coops.map((x, i) => ({ ...x, ...(Array.isArray(f.coops) && f.coops[i]) }));
    return { cash: fix(f.cash), coops, hu: f.hu && typeof f.hu === 'object' ? f.hu : {}, farms: Math.floor(fix(f.farms, 0, CO.maxLevel)), sel: Math.floor(fix(f.sel, 0, MAX_COOPS - 1)) };
  };
  c.other = farm(c.other);
  c.active = !!c.active; c.settled = !!c.settled;
  if (!c.result || typeof c.result !== 'object') c.result = null;
  if (c.active) s.farms = Math.floor(Math.min(s.farms, CO.maxLevel));
  c.petBonus = fix(c.petBonus, 0, 1);
  for (const k of ['eggs', 'week', 'frenzyUntil', 'otherSeen', 'picks', 'joined', 'playT']) c[k] = fix(c[k]);
  c.picks = Math.floor(Math.min(c.picks, 52));
  if (!Array.isArray(c.inbox)) c.inbox = [];
  if (!c.sent || typeof c.sent !== 'object') c.sent = { day: '', free: 0, paid: 0 };
}
// Reset all progress (Settings). Starts the farm over but keeps what isn't farm progress: things bought
// with real money (and the records that stop a coin pack being paid twice), achievements and their
// rewards, the name and settings. Looks unlocked by buying farms go back to locked.
export const RESET_KEEPS = ['petsKept', 'pets', 'treats', 'petGames', 'petBest', 'reported', 'bestFarms', 'co', 'dna', 'coWins', 'coPicks', 'maxNow', 'ads', 'daily', 'tapCoins', 'name', 'settings', 'purchases', 'credited', 'firstUsed', 'ach', 'seenIntro', 'created', 'playTime', 'seenBuild', 'holdTip', 'tut', 'reviewAsked', 'jar', 'jarLevel', 'cal', 'techHide', 'show', 'journey', 'orderDay'];   // (the farming story is the player's, not the farm's; Heritage Breeds are farm progress: Reset clears them)
export function resetSave() {
  if (onCoFarm()) { const c = G.s.co; for (const k of CO_FIELDS) { const v = G.s[k]; G.s[k] = c.other[k]; c.other[k] = v; } c.active = false; }
  const old = G.s;
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(AUTO_KEY); } catch (e) { /* ignore */ }
  G.s = newState();
  for (const k of RESET_KEEPS) if (old && old[k] !== undefined) G.s[k] = old[k];
  // owned looks: keep the bought ones and the achievement rewards
  const keep = new Set([...PRODUCTS.filter((p) => G.s.purchases[p.id]).map((p) => `${p.slot}:${p.item}`),
    ...ACHIEVEMENTS.filter((a) => G.s.ach[a.id] && a.reward.slot).map((a) => `${a.reward.slot}:${a.reward.id}`),
    ...BUNDLES.filter((b) => G.s.purchases[b.id]).flatMap((b) => b.grants.map(([sl, id]) => `${sl}:${id}`)),   // full costumes and seasonal packs
    ...(G.s.petsKept || []).map((id) => `pet:${id}`),   // pets stay once unlocked
    ...Object.keys((old && old.owned) || {}).filter(isShowKey)]);   // County Show looks stay too
  for (const k of Object.keys((old && old.owned) || {})) if (keep.has(k)) G.s.owned[k] = 1;
  G.s.look = { ...(old ? old.look : G.s.look) };
  techStart(G.s.coops[0]);
  G.hatchCd = 0; G.collectT = 0; G.alerted = -1;
  sanitizeLook(); recalc();
}
