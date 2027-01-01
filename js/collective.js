// Collectives: 4 to 6 players share a weekly egg goal. Each plays a Collective farm that starts at level 1
// every week; their skills and DNA Boosts work on it. No DOM here, so it can be tested in Node.
//
// Stage 1 (now): the other members are made-up players run on this phone. Each has a play style
// (how many eggs a week it farms), a look and a home farm, all made from the group's seed, so the
// group is the same every time the game opens. Everything they do is worked out from the clock.
// Stage 2 (launch): `service` below is swapped for Firebase (see FIREBASE.md). The calls stay the same:
// join, members, send, vote, leave, deleteAccount. Only made-up member code lives in this file.
import {
  CO, CO_BOOSTS, CO_PROFILES, CO_CURVE, DNA, DNA_MAX, CO_OUTFITS, CO_ADJ, CO_NAMES, CO_GROUP, weekOf, weekStart, WEEK_MS, farmEnd,
  aestDay, FEATHERS, HATS, COSTUMES, ACCS, THEMES, COMBS, FARM_REWARDS, MAX_COOPS, petInfo, PET_RARITY,
} from './data.js';
import { G, petInfo as myPetInfo, recalc, newState, CO_FIELDS, onCoFarm, mainFarms, freshCoFarm, applyOffline, incomePerSec, customName, wornPet } from './state.js';
import { rng, hashStr } from './util.js';

const DAY = 86400e3;
const pick = (r, list) => list[Math.floor(r() * list.length)];
export const coUnlocked = () => mainFarms() >= CO.unlockFarms;
export const inCollective = () => !!G.s.co;
// The name other players see. Made from word lists, never typed in.
export const publicName = (seed = G.s.seed) => { const h = hashStr('name' + seed); return `${CO_ADJ[h % CO_ADJ.length]} ${CO_NAMES[(h >>> 5) % CO_NAMES.length]}`; };
// The player's name in the Collective: the one they picked (it has passed the name filter), or the made-up one
export const myName = () => customName() || publicName();
// ---------- names other players picked ----------
// A player can report a name (a member's, or their pet's) that got past the filter. It's hidden on this
// phone straight away, with a made-up name in its place. Stage 2 also sends the report (FIREBASE.md).
export const isReported = (m) => (G.s.reported || []).includes(m.id);
export const memberName = (m) => (isReported(m) ? publicName('r' + m.id) : m.name);
export const memberPetName = (m) => (m.pet && m.pet.name && !isReported(m) ? m.pet.name : m.look.pet && petInfo(m.look.pet) ? petInfo(m.look.pet).name : '');
export function reportName(m) {
  if (!m || isReported(m)) return false;
  G.s.reported.push(m.id);
  if (G.s.reported.length > 200) G.s.reported.shift();
  return true;
}
// ---------- pets help the whole group ----------
// Every member's pet adds a little to everyone's Collective farm: 1% for a normal pet, 2% rare, 3% legendary, 5% mythical.
// The player's own pet counts at its real rarity (a Treat may have upgraded it); the group's made-up members wear pets as they start.
const petTeam = (id, mine = false) => { const i = mine ? myPetInfo(id) : petInfo(id); return i ? PET_RARITY[i.rarity].team : 0; };
export function teamPetBonus(now = Date.now()) {
  if (!G.s.co) return 0;
  return petTeam(wornPet(), true) + shown(G.s.co.group, now).reduce((a, m) => a + petTeam(m.look.pet), 0);
}
function updatePetBonus(now) {
  const c = G.s.co, b = Math.round(teamPetBonus(now) * 1000) / 1000;
  if (c.petBonus !== b) { c.petBonus = b; recalc(); }
}

// ---------- made-up members (Stage 1) ----------
function makeLook(r, level) {
  const feathers = [...FEATHERS, ...FARM_REWARDS.slice(0, level).filter((x) => x.slot === 'feather').map((x) => ({ id: x.id }))];
  const themes = [...THEMES.slice(0, 8), ...FARM_REWARDS.slice(0, level).filter((x) => x.slot === 'theme').map((x) => ({ id: x.id }))];
  const some = (list, p) => (r() < p ? pick(r, list.filter((x) => x.id !== 'none')).id : 'none');
  return { feather: pick(r, feathers).id, comb: pick(r, COMBS).id, hat: some(HATS, 0.8), costume: some(COSTUMES, 0.6), acc: some(ACCS, 0.5), theme: pick(r, themes).id };
}
// A member: home farm level, play style and how strongly they play it. Levels are spread around the
// player's so the group mixes new and long-time farmers.
function makeMember(seed, slotIdx, joined, myLevel) {
  const r = rng(seed);
  const spread = [-0.6, 0.5, 1.5, -0.3, 2.5, 0.9][slotIdx % 6];
  const level = Math.max(CO.unlockFarms + 1, Math.min(100, Math.round(myLevel * (1 + spread * (0.6 + 0.8 * r())) + (r() - 0.5) * 6)));
  const prof = level > 60 ? pick(r, ['casual', 'regular', 'hardcore']) : level > 25 ? pick(r, ['idle', 'casual', 'casual', 'regular']) : pick(r, ['idle', 'idle', 'casual', 'casual', 'casual', 'casual', 'regular']);
  const h = hashStr('m' + seed);
  const m = { id: 'm' + (h % 1e8), name: `${CO_ADJ[h % CO_ADJ.length]} ${CO_NAMES[(h >>> 5) % CO_NAMES.length]}`, level, prof, form: 0.7 + 0.6 * r(), joined, bonus: 0, look: makeLook(r, level), bot: true };
  // some bring a pet (2 Jan): a kitten or puppy, now and then a rarer one
  const pr = rng('pet' + seed);
  m.look.pet = pr() < 0.35 ? pick(pr, ['kitten', 'puppy', 'kitten', 'puppy', 'parrot', 'bunny', 'hedgehog', 'tortoise']) : 'none';
  m.pet = m.look.pet !== 'none' ? { name: pr() < 0.6 ? CO_NAMES[(h >>> 9) % CO_NAMES.length] : '', lvl: 1 + Math.floor(pr() * 12) } : null;
  return m;
}
// Eggs a made-up member has collected this week by `now`: their play style's week, shaped by how a fresh
// Collective farm grows (slow at first, faster later), from the time they joined.
export function memberEggs(m, now = Date.now(), week = G.s.co.week) {
  if (!m.bot) return G.s.co.eggs;
  // members farm Monday to Saturday like the player: nothing more counts on collection day
  const from = Math.max(m.joined, weekStart(week)), t = Math.max(0, Math.min(now, farmEnd(week)) - from) / DAY;
  if (t <= 0) return m.bonus || 0;
  const d = Math.floor(Math.min(t, CO.playDays - 0.001)), f = CO_CURVE[d] + (CO_CURVE[d + 1] - CO_CURVE[d]) * (t - d);
  return Math.floor(CO_PROFILES[m.prof] * m.form * f * (1 + (G.s.co.petBonus || 0)) + (m.bonus || 0));   // the group's pets help them too
}

// ---------- service: Stage 1 runs on the phone ----------
function newGroup(now) {
  const seed = Math.floor(Math.random() * 1e9), r = rng(seed), w = weekOf(now), ws = weekStart(w), lvl = mainFarms() + 1;
  const members = [];
  for (let i = 0; i < 3; i++) members.push(makeMember(seed + i * 7919, i, ws, lvl));
  // two more arrive during the week, until the group has six
  for (let i = 3; i < 5; i++) members.push(makeMember(seed + i * 7919, i, Math.max(ws + (i === 3 ? 1 : 3) * DAY + r() * DAY * 0.8, now + (i - 2) * 3600e3), lvl));
  return { id: 'g' + seed, seed, name: `The ${pick(r, CO_ADJ)} ${pick(r, CO_GROUP)}`, members, gifted: aestDay(now) - 1, next: 5 };
}
const service = {
  join(now) { return newGroup(now); },
  // someone new for a free place (after a vote, or when the week starts with a gap)
  newcomer(g, now) { const m = makeMember(g.seed + g.next * 7919, g.next, now, mainFarms() + 1); g.next++; return m; },
  // made-up members send the player a free Laying Frenzy some days, at a random hour
  gifts(g, now, since) {
    const out = [], today = aestDay(now);
    if (!Array.isArray(g.giftSeen)) g.giftSeen = [];
    for (let d = Math.max(g.gifted + 1, today - 7); d <= today; d++) {
      for (const m of g.members) {
        const key = `${d}:${m.id}`, r = rng(`${g.seed}:${key}`), at = d * DAY - 10 * 3600e3 + r() * DAY;
        const p = { idle: 0.05, casual: 0.35, regular: 0.6, hardcore: 0.8 }[m.prof] || 0.3;
        if (at > now || g.giftSeen.includes(key)) continue;
        g.giftSeen.push(key);
        if (r() < p && m.joined <= at && at >= since) out.push({ from: m.name, kind: 'frenzy', at });
      }
      if (d < today) { g.gifted = d; g.giftSeen = g.giftSeen.filter((k) => +k.split(':')[0] > d); }
    }
    return out;
  },
  // the other members' votes: they agree when the member really is far behind them
  votes(g, target, now) {
    const others = shown(g, now).filter((m) => m.id !== target.id), them = memberEggs(target, now);
    const yes = others.filter((m) => m.bot && memberEggs(m, now) > Math.max(1, them) * 2.5).length + 1;   // + the player
    return { yes, of: others.length + 1 };
  },
};
const shown = (g, now) => g.members.filter((m) => m.joined <= now);

// ---------- joining, the Collective farm and leaving ----------
export function joinCollective(now = Date.now()) {
  if (G.s.co || !coUnlocked()) return false;
  const g = service.join(now);
  G.s.co = { group: g, active: false, other: freshCoFarm(), otherSeen: now, eggs: 0, week: weekOf(now), joined: now, frenzyUntil: 0, picks: G.s.coPicks || 0, playT: 0, inbox: [], gifts: { frenzy: 0, crate: 0 }, sent: { day: 0, free: 0, paid: 0 }, voted: [] };
  G.s.coPicks = 0;
  return true;
}
// Switch between the player's own farm and the Collective farm. The farm being left keeps its time:
// coming back pays its time away like opening the game does.
export function coSwap(now = Date.now()) {
  const s = G.s, c = s.co;
  if (!c) return null;
  if (!c.active && c.settled) return null;   // collection day: the Collective farm opens again on Monday
  const seen = c.otherSeen || now;
  for (const k of CO_FIELDS) { const v = s[k]; s[k] = c.other[k]; c.other[k] = v; }
  c.active = !c.active;
  c.otherSeen = now;
  G.hatchCd = 0; G.collectT = 0; G.alerted = -1;
  recalc();
  const last = s.lastSeen;
  const off = applyOffline(now, seen);
  s.lastSeen = last > now ? last : now;
  return off;
}
export function leaveCollective() {
  if (!G.s.co) return;
  if (onCoFarm()) coSwap();
  G.s.coPicks = G.s.co.picks || 0;   // DNA Boosts won but not picked yet wait for the next Collective
  G.s.co = null;
  recalc();
}
// Settings > Danger zone. Stage 1 has nothing online, so this leaves the group and forgets it; Stage 2
// also deletes the account and everything stored with it. DNA Boosts and wins are this phone's progress.
export function deleteAccount() { leaveCollective(); return true; }

// ---------- the week ----------
export const members = (now = Date.now()) => (G.s.co ? shown(G.s.co.group, now) : []);
// What counts toward the goal: each player's eggs up to their share cap
export const counted = (eggs) => Math.min(eggs, CO.target * CO.shareCap);
export const groupEggs = (now = Date.now()) => (G.s.co ? counted(G.s.co.eggs) + members(now).reduce((a, m) => a + counted(memberEggs(m, now)), 0) : 0);
// farming time left this week (seconds), and on collection day the time until the next week starts
export const weekLeft = (now = Date.now()) => Math.max(0, (farmEnd(weekOf(now)) - now) / 1000);
export const nextWeekIn = (now = Date.now()) => Math.max(0, (weekStart(weekOf(now) + 1) - now) / 1000);
export const collecting = () => !!(G.s.co && G.s.co.settled);
export const votesOpen = (now = Date.now()) => now >= weekStart(weekOf(now)) + CO.voteAfterDays * DAY && !collecting();
// Checked every few seconds and when the game opens: a new week settles the last one; gifts arrive.
export function coCheck(now = Date.now()) {
  const c = G.s.co;
  if (!c) return null;
  const out = { gifts: [], settled: null, joinedNew: [] };
  const w = weekOf(now);
  // Saturday midnight: farming ends and the week settles once (time only moves this forward: a phone
  // clock set back can neither settle early nor settle twice). Sunday is collection day.
  if (!c.settled && (w > c.week || now >= farmEnd(c.week))) {
    const end = farmEnd(c.week) - 1, total = counted(c.eggs) + shown(c.group, end).reduce((a, m) => a + counted(memberEggs(m, end, c.week)), 0);
    const won = total >= CO.target, helped = (c.playT || 0) >= CO.minPlay;
    out.settled = { won, helped, total, week: c.week, eggs: c.eggs, sentHome: c.active };
    if (won && helped) { G.s.coWins = (G.s.coWins || 0) + 1; c.picks += 1; }
    if (c.active) coSwap(now);
    c.settled = true; c.result = { won, helped, total }; c.frenzyUntil = 0;
    grantOutfits();
  }
  // Monday: a new week, with a fresh Collective farm
  if (w > c.week) {
    c.other = freshCoFarm(); c.eggs = 0; c.playT = 0; c.week = w; c.voted = []; c.frenzyUntil = 0; c.settled = false; c.result = null;
    for (const m of c.group.members) { m.joined = Math.min(m.joined, weekStart(w)); m.bonus = 0; }
    c.group.members = c.group.members.filter((m) => m.joined <= now);
    while (c.group.members.length < CO.maxMembers - 1) { const m = service.newcomer(c.group, weekStart(w)); c.group.members.push(m); }
    grantOutfits();
  }
  updatePetBonus(now);
  for (const m of shown(c.group, now)) if (c.seenAt && m.joined > c.seenAt) out.joinedNew.push(m);
  c.seenAt = now;
  for (const gft of service.gifts(c.group, now, c.joined)) { c.gifts[gft.kind] = (c.gifts[gft.kind] || 0) + 1; c.inbox.push(gft); out.gifts.push(gft); }
  if (c.inbox.length > 20) c.inbox = c.inbox.slice(-20);
  return out;
}

// ---------- boosts between members ----------
const sentToday = (now) => { const c = G.s.co, d = aestDay(now); if (c.sent.day !== d) c.sent = { day: d, free: 0, paid: 0 }; return c.sent; };
export const freeLeft = (now = Date.now()) => (G.s.co ? CO.freePerDay - sentToday(now).free : 0);
export const paidLeft = (now = Date.now()) => (G.s.co ? CO.paidPerDay - sentToday(now).paid : 0);
// Send a boost to a member: the free Laying Frenzy, or one bought with skill coins.
export function sendBoost(memberId, kind, free = false, now = Date.now()) {
  if (collecting()) return { r: 'closed' };
  const c = G.s.co, b = CO_BOOSTS.find((x) => x.id === kind), m = c && members(now).find((x) => x.id === memberId);
  if (!m || !b) return { r: 'none' };
  const sent = sentToday(now);
  if (free) { if (kind !== 'frenzy' || sent.free >= CO.freePerDay) return { r: 'nofree' }; sent.free++; }
  else { if (sent.paid >= CO.paidPerDay) return { r: 'limit' }; if (G.s.coins < b.coins) return { r: 'coins' }; G.s.coins -= b.coins; sent.paid++; }
  // a made-up member gets what the boost is worth to their farm right now
  const rate = CO_PROFILES[m.prof] * m.form / 7 / 24;   // their eggs an hour, on average
  m.bonus = (m.bonus || 0) + (kind === 'frenzy' ? rate * 0.5 : rate * b.hours);
  return { r: 'ok', to: m.name };
}
// Use a boost someone sent the player. Only on the Collective farm, where it counts.
export function useGift(kind, now = Date.now()) {
  const c = G.s.co;
  if (!c || !onCoFarm() || c.settled || !(c.gifts[kind] > 0)) return 0;
  c.gifts[kind]--;
  if (kind === 'frenzy') {
    const b = CO_BOOSTS[0];
    c.frenzyUntil = Math.min(now + 120 * 60e3, Math.max(now, c.frenzyUntil || 0) + b.mins * 60e3);
    recalc();
    return c.frenzyUntil - now;
  }
  // Egg Crate: an hour of this farm's eggs and cash, now
  const hours = CO_BOOSTS[1].hours, eggs = G.st.coop.reduce((a, q) => a + q.eggRate, 0) * 3600 * hours;
  G.s.cash += incomePerSec() * 3600 * hours; G.s.total += eggs; c.eggs += eggs;
  return eggs;
}
export const frenzyLeft = (now = Date.now()) => (G.s.co ? Math.max(0, ((G.s.co.frenzyUntil || 0) - now) / 1000) : 0);

// ---------- voting ----------
// From day 3 of the week the player can ask the group to replace a member who is far behind. Most of the
// other members have to agree. Someone new takes the place for the rest of the week.
export function vote(memberId, now = Date.now()) {
  const c = G.s.co, m = c && members(now).find((x) => x.id === memberId);
  if (!m || !votesOpen(now)) return { r: 'closed' };
  if (c.voted.includes(memberId)) return { r: 'already' };
  c.voted.push(memberId);
  const v = service.votes(c.group, m, now), passed = v.yes * 2 > v.of;
  if (passed) {
    c.group.members = c.group.members.filter((x) => x.id !== memberId);
    c.group.members.push(service.newcomer(c.group, now));
  }
  return { r: passed ? 'out' : 'stays', ...v, name: memberName(m) };
}

// ---------- DNA Boosts and outfits ----------
export const dnaChoices = () => DNA.filter((d) => (G.s.dna[d.id] || 0) < DNA_MAX);
export function pickDNA(id) {
  const c = G.s.co, d = DNA.find((x) => x.id === id);
  if (!d || !c || c.picks < 1 || (G.s.dna[id] || 0) >= DNA_MAX) return false;
  G.s.dna[id] = (G.s.dna[id] || 0) + 1;
  c.picks--;
  recalc();
  return true;
}
export function grantOutfits() {
  const fresh = [];
  for (const o of CO_OUTFITS) {
    if ((G.s.coWins || 0) < o.wins) continue;
    for (const [slot, id] of o.items) { const k = `${slot}:${id}`; if (!G.s.owned[k]) { G.s.owned[k] = 1; fresh.push(o); } }
  }
  return [...new Set(fresh)];
}

// ---------- visiting ----------
// A member's home farm to look at: their rooster, theme and farmhouse. Read-only: nothing here is saved.
export function visitState(m) {
  const s = newState(), r = rng('visit' + m.id), lv = Math.max(0, m.level - 1);
  s.look = { ...m.look }; s.name = memberName(m); s.farms = lv; s.settings = G.s.settings; s.house = null;
  s.hu = { batch: Math.min(25, 3 + Math.floor(lv / 4)), hatch: Math.min(20, 2 + Math.floor(lv / 5)), market: Math.floor(lv / 3), autohatch: lv > 2 ? 1 : 0, autocollect: lv > 3 ? 1 : 0 };
  const owned = Math.min(MAX_COOPS, 3 + Math.floor(lv / 3));
  s.coops = s.coops.map((c, i) => (i < owned ? { own: true, cap: Math.min(30, 4 + Math.floor(lv / 3) + Math.floor(r() * 4)), speed: Math.min(30, 3 + Math.floor(lv / 4)), chickens: 0, eggs: Math.floor(r() * 20), acc: 0 } : c));
  s.ach = G.s.ach; s.co = null; s.dna = {};
  const keepS = G.s, keepSt = G.st;
  let st;
  // the player's own save always comes back, even if building the visit fails
  try {
    G.s = s; G.st = {};
    recalc();
    s.coops.forEach((c, i) => { if (c.own) c.chickens = Math.floor(G.st.coop[i].cap * (0.5 + 0.5 * r())); });
    recalc();
    st = G.st;
  } finally { G.s = keepS; G.st = keepSt; recalc(); }
  return { s, st, member: m };
}
