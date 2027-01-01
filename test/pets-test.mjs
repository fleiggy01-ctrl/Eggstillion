// Pets: rarities, XP from Fox Watch, levels and skill points, pet skills, names, mythical pets, the
// Collective pet bonus, reporting names, saves, and the new Legend skills. Usage: node test/pets-test.mjs   (prints "pets OK")
import assert from 'node:assert/strict';
const RealDate = Date;
let now = new RealDate(2027, 0, 12, 9, 0, 0).getTime();
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };

const D = await import('../js/data.js');
const S = await import('../js/state.js');
const C = await import('../js/collective.js');
const F = await import('../js/foxgame.js');
const { playBot: eggBot, BOTS: EGG_BOTS } = await import('./egg-sim.mjs');
const { playBot: chorusBot, BOTS: CHORUS_BOTS } = await import('./chorus-sim.mjs');
const { G } = S;

for (const it of D.PETS.filter((x) => x.id !== 'none')) {
  const i = D.petInfo(it.id);
  assert.ok(i, `${it.id} has pet info`);
  assert.equal(i.skills.length, D.PET_RARITY[i.rarity].skills, `${it.id} skills for ${i.rarity}`);
  assert.equal(new Set(i.skills).size, i.skills.length);
  for (const k of i.skills) assert.ok(D.PET_SKILLS.some((x) => x.id === k), `${it.id}: ${k}`);
}
assert.equal(D.petInfo('kitten').rarity, 'normal'); assert.equal(D.petInfo('puppy').rarity, 'normal');
for (const id of ['parrot', 'hedgehog', 'tortoise']) assert.equal(D.petInfo(id).rarity, 'rare', id);
for (const lp of D.LEGEND_PETS) { assert.equal(D.petInfo(lp.id).rarity, 'mythical', `${lp.id} reads as Mythical`); assert.equal(D.itemOf('pet', lp.id).price, 299, `${lp.id} A$2.99`); }

G.s = S.newState(); S.recalc();
assert.equal(S.awardPetXp('done', 800).xp, 0, 'no pet, no XP');
G.s.owned['pet:kitten'] = 1; G.s.look.pet = 'kitten'; S.recalc();
const lay0 = G.st.coop[0].interval;
let r = S.awardPetXp('done', 900);
assert.equal(r.xp, 100); assert.equal(S.petLevel('kitten'), 2);
for (let k = 1; k < D.MINI.perDay; k++) S.awardPetXp('great', 2000);
assert.equal(S.petGamesLeft(), 0);
assert.equal(S.awardPetXp('great', 2000).xp, 0);
assert.ok(S.buyPetSkill('kitten', 'guard'));
assert.equal(S.buyPetSkill('kitten', 'charm'), false, 'not a kitten skill');
assert.ok(G.st.coop[0].interval < lay0, 'Guard: hens lay faster');
G.s.look.pet = 'none'; S.recalc(); assert.equal(G.st.coop[0].interval, lay0); G.s.look.pet = 'kitten'; S.recalc();
assert.equal(S.namePet('kitten', 'sh1t').r, 'bad');
assert.equal(S.namePet('kitten', 'Whiskers').r, 'ok');
const pts = S.petPoints('kitten');
while (S.petPoints('kitten') > 0) S.buyPetSkill('kitten', 'lucky') || S.buyPetSkill('kitten', 'guard');
assert.equal(S.namePet('kitten', 'Mittens').r, 'points');
G.s.pets.kitten.lvl++;
assert.equal(S.namePet('kitten', 'Mittens').r, 'ok');
assert.equal(S.petPoints('kitten'), 0);
assert.ok(pts >= 1);
// the rooster's name
assert.equal(S.setName('fuuuck').r, 'bad');
assert.equal(C.myName(), C.publicName());
assert.equal(S.setName('Sir Clucks').r, 'ok'); assert.equal(C.myName(), 'Sir Clucks');
// mythical pets (legendary until the Treats came in)
assert.equal(S.owns('pet', 'dragon'), false);
assert.deepEqual(S.keepPets(), [], 'the first check only records');
G.s.farms = 60; assert.ok(S.owns('pet', 'dragon'), '60 farms earn the Dragon');
assert.deepEqual(S.keepPets(), ['dragon'], 'a new pet is announced once');
G.s.farms = 6; assert.ok(S.owns('pet', 'dragon'), 'the Dragon stays');
assert.equal(S.owns('pet', 'unicorn'), false);
G.s.pets.kitten.lvl = 25; assert.ok(S.owns('pet', 'unicorn'), 'a level 25 pet earns the Unicorn');
assert.equal(S.owns('pet', 'pegasus'), false);
S.grantProduct('item_pet_pegasus'); assert.ok(S.owns('pet', 'pegasus'), 'bought');
// Collective: everyone's pets
G.s.farms = 6; S.recalc();
assert.ok(C.joinCollective(now));
G.s.look.pet = 'pegasus'; S.recalc();
const bots = C.members(now).reduce((a, m) => a + (D.petInfo(m.look.pet) ? D.PET_RARITY[D.petInfo(m.look.pet).rarity].team : 0), 0);
assert.ok(Math.abs(C.teamPetBonus(now) - (0.05 + bots)) < 1e-9);
C.coCheck(now);
C.coSwap(now);
const v1 = G.st.valueMult;
G.s.co.petBonus = 0; S.recalc();
assert.ok(v1 > G.st.valueMult, 'pets help on the Collective farm');
C.coCheck(now); C.coSwap(now);
const m = C.members(now)[0], before = C.memberName(m);
assert.ok(C.reportName(m)); assert.notEqual(C.memberName(m), before); assert.equal(C.reportName(m), false);
// saves
S.save();
const raw = JSON.parse(store[S.SAVE_KEY]);
raw.pets.kitten = { xp: 5, lvl: 2, sk: { guard: 9, charm: 3 }, name: 'b1tch', renames: 0 };
raw.name = 'a$$hole';
store[S.SAVE_KEY] = JSON.stringify(raw);
S.load();
assert.equal(G.s.pets.kitten.name, ''); assert.ok(!G.s.pets.kitten.sk.charm); assert.ok(G.s.pets.kitten.sk.guard <= 1);
assert.equal(G.s.name, 'Rooster');
assert.ok(G.s.reported.includes(m.id));
S.resetSave(); assert.ok(S.owns('pet', 'dragon'), 'kept after Reset all progress'); assert.ok(S.owns('pet', 'pegasus'), 'bought pets kept too');
// Legend skills with no cap: open with the Legend branch, get dearer slowly, and work
{
  const k = D.SKILLS.find((x) => x.id === 'g_eggs');
  assert.equal(k.max, Infinity);
  assert.equal(D.skillCost(k, 0), 60); assert.ok(D.skillCost(k, 20) < 200, 'slow growth');
  G.s = S.newState(); S.recalc(); G.s.coins = 1e4;
  assert.equal(S.buySkill('g_eggs'), false, 'Legend is closed before 50 farms');
  G.s.ach.tech_50 = 1;
  const v0 = G.st.valueMult;
  assert.ok(S.buySkill('g_eggs')); assert.ok(Math.abs(G.st.valueMult / v0 - 1.03) < 1e-9);
  const t0 = G.st.tapBonus; assert.ok(S.buySkill('g_taps')); assert.ok(Math.abs(G.st.tapBonus / t0 - 1.05) < 1e-9);
  const n0 = G.st.coop[0].eggCap; G.s.skills.g_nest = 10; S.recalc(); assert.ok(G.st.coop[0].eggCap > n0);
}
// Seasonal packs: A$8.99, a theme, three pieces and a mythical pet; on sale only around the holiday
{
  assert.equal(D.SEASON_PACKS.length, 4);
  for (const pk of D.SEASON_PACKS) {
    assert.equal(pk.price, 899);
    assert.deepEqual(pk.grants.map(([sl]) => sl), ['theme', 'hat', 'costume', 'acc', 'pet']);
    assert.equal(D.petInfo(pk.grants[4][1]).rarity, 'mythical');
    for (const [sl, id] of pk.grants.slice(0, 4)) assert.equal(D.itemOf(sl, id).src, 'season', `${id} only in its pack`);
  }
  const xmas = D.SEASON_PACKS.find((p) => p.season === 'christmas');
  assert.ok(D.seasonOnSale(xmas, new RealDate('2027-12-20T10:00:00+10:00').getTime()));
  assert.ok(!D.seasonOnSale(xmas, new RealDate('2027-07-01T10:00:00+10:00').getTime()));
  const easter = D.SEASON_PACKS.find((p) => p.season === 'easter');
  assert.ok(D.seasonOnSale(easter, new RealDate('2027-03-25T10:00:00+10:00').getTime()), 'Easter 2027 is 28 March');
  G.s = S.newState(); S.recalc();
  assert.equal(S.owns('pet', 'pegasus'), false);
  assert.ok(S.grantProduct('season_christmas'));
  for (const [sl, id] of xmas.grants) assert.ok(S.owns(sl, id), `${sl}:${id} from the pack`);
}
// Fox Watch
{
  const g = F.newGame([0, 1, 2, 3, 4, 5], () => 0.5);
  for (let k = 0; k < 60 * 45 && !g.over; k++) {
    F.step(g, 1 / 60);
    const f = F.activeFoxes(g).find((x) => { const p = F.foxAt(g, x); return p.x > 0 && p.x < D.W; });
    if (f) { const p = F.foxAt(g, f); F.tapAt(g, p.x, p.y - 3); }
  }
  assert.ok(g.over); assert.ok(g.score >= D.MINIS.fox.greatScore, `a perfect player scores high (${g.score})`);
  assert.equal(g.result, g.escaped === 0 ? 'perfect' : 'great', 'no hens lost is a perfect game');
  assert.equal(S.xpForResult('perfect'), 200); assert.equal(S.xpForResult('great'), 150);
  const g2 = F.newGame([0], () => 0.3);
  while (!g2.over) F.step(g2, 1 / 30);
  assert.equal(g2.result, 'fail'); assert.ok(g2.t < D.MINI.secs);
  assert.ok(F.tapAt(F.newGame(), -50, -50).miss);
}
// The three games: one daily limit, a best score each, the same XP rules, every game reaching its results
{
  assert.deepEqual(D.MINI_IDS, ['fox', 'egg', 'chorus']);
  for (const id of D.MINI_IDS) {
    const m = D.MINIS[id];
    assert.ok(m.lives >= 1 && m.casual > 0, `${id} has lives and a casual score`);
    if (id !== 'fox') assert.ok(Math.abs(m.greatScore - m.casual * 0.75) <= m.casual * 0.01, `${id}: greatScore is half of 1.5x casual`);
  }
  assert.ok(D.MINIS.chorus.lives > D.MINIS.egg.lives || D.MINIS.chorus.lives >= 3, 'the memory game has lives to spare');
  // a fresh pet: XP is the same for each result in every game
  G.s = S.newState(); S.recalc(); G.s.owned['pet:kitten'] = 1; G.s.look.pet = 'kitten'; S.recalc();
  const xp = { fail: 50, done: 100, great: 150, perfect: 200 };
  for (const [res, v] of Object.entries(xp)) assert.equal(S.xpForResult(res), v);
  // the daily limit is shared: 5 games between the three, then none give XP but the best scores still count
  const got = [];
  for (const [k, game] of ['egg', 'chorus', 'egg', 'fox', 'chorus'].entries()) got.push(S.awardPetXp(['done', 'great', 'perfect', 'fail', 'done'][k], 100 + k * 100, game).xp);
  assert.deepEqual(got, [100, 150, 200, 50, 100], 'XP by result, whichever game'); assert.equal(S.petGamesLeft(), 0);
  for (const game of D.MINI_IDS) assert.equal(S.awardPetXp('perfect', 50, game).xp, 0, `${game}: no XP after 5 games today`);
  assert.equal(S.petBest('egg'), 300); assert.equal(S.petBest('chorus'), 500); assert.equal(S.petBest('fox'), 400, 'a best score per game');
  S.awardPetXp('done', 10, 'egg'); assert.equal(S.petBest('egg'), 300, 'a lower score is not the best');
  S.awardPetXp('done', 900, 'egg'); assert.equal(S.petBest('egg'), 900); assert.equal(S.petBest('fox'), 400);
  assert.equal(S.petBest('nope'), 0);
  assert.equal(S.awardPetXp('done', 77).xp, 0); assert.equal(S.petBest('fox'), 400, 'the game defaults to Fox Watch'); 
  // Fox Friends raises the XP of all three
  const x0 = S.xpForResult('done'); G.st.petXp = 1.2; assert.equal(S.xpForResult('done'), Math.round(x0 * 1.2)); G.st.petXp = 1;
  // saves: the best scores are kept, and the old single number becomes Fox Watch's
  S.save();
  let raw = JSON.parse(store[S.SAVE_KEY]);
  assert.deepEqual(raw.petBest, { egg: 900, chorus: 500, fox: 400 });
  raw.petBest = 1234; store[S.SAVE_KEY] = JSON.stringify(raw); S.load();
  assert.deepEqual(G.s.petBest, { fox: 1234 }, 'the old best score moves to Fox Watch'); assert.equal(S.petBest('egg'), 0);
  raw.petBest = { fox: 5, egg: -4, chorus: 'x', other: 9 }; store[S.SAVE_KEY] = JSON.stringify(raw); S.load();
  assert.deepEqual(G.s.petBest, { fox: 5 }, 'bad values and unknown games are dropped');
  raw.petBest = null; store[S.SAVE_KEY] = JSON.stringify(raw); S.load(); assert.deepEqual(G.s.petBest, {});
  raw.petBest = { fox: 300, egg: 800, chorus: 200 }; store[S.SAVE_KEY] = JSON.stringify(raw); S.load();
  S.resetSave(); assert.deepEqual(G.s.petBest, { fox: 300, egg: 800, chorus: 200 }, 'the best scores survive Reset all progress');
  // every game reaches its results (a result, and lives kept in range), and the results give XP
  G.s.owned['pet:kitten'] = 1; G.s.look.pet = 'kitten'; S.recalc(); G.s.petGames = { day: '', n: 0 };
  const results = ['fail', 'done', 'great', 'perfect'];
  const fin = { fox: F.newGame([0, 1, 2, 3, 4, 5], () => 0.3), egg: eggBot(EGG_BOTS.casual, 'p1'), chorus: chorusBot(CHORUS_BOTS.casual, 'p1') };
  while (!fin.fox.over) F.step(fin.fox, 1 / 30);
  for (const [game, g] of Object.entries(fin)) {
    assert.ok(g.over, `${game} ends`); assert.ok(results.includes(g.result), `${game}: ${g.result}`); assert.ok(g.lives >= 0 && g.lives <= D.MINIS[game].lives);
    assert.equal(S.awardPetXp(g.result, g.score, game).xp, xp[g.result]);
  }
}
console.log('pets OK');
