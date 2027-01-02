// Mysterious Pet Treats and the Mythical rarity: upgrade costs (2/5/10), the top rarity, Treats only from paid Show Pass tiers
// (10 a season, a pass bought mid-season, the season-end grant), new skill slots in a fixed order, the Mythical team bonus (5%) and
// own-farm bonus (+5% only while worn), skill levels past 10 for 1 Treat each with no cap, save sanitizing, the cloud merge, and
// Treats and rarities kept through Reset, Replant and New Generation. Usage: node test/treat-test.mjs   (prints "treat OK")
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const RealDate = Date;
let now = RealDate.UTC(2027, 0, 5, 3, 0, 0);
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } };
const D = await import('../js/data.js');
const S = await import('../js/state.js');
const C = await import('../js/collective.js');
const Cl = await import('../js/cloud.js');
const { G } = S;
const aest = (y, m, d, h = 0) => RealDate.UTC(y, m - 1, d, h - 10);
const fresh = (at = aest(2027, 1, 5, 12)) => { now = at; G.s = S.newState(); G.s.maxNow = 0; S.recalc(); S.ensureDaily(); S.showSync(at); return G.s; };
const give = (n) => { G.s.treats.got += n; };
// the owner's rule (2 Jan): a pet must be at its max level (every skill at level 10) before a Treat can lift its rarity.
// Most tests here are about Treats, so up() maxes the pet's skills first; the rule itself is tested just below.
const maxAll = (id) => { const r = S.petRecord(id); if (r) for (const k of S.petInfo(id).skills) { const add = Math.max(0, 10 - (r.sk[k] || 0)); r.sk[k] = (r.sk[k] || 0) + add; r.lvl += add; } };   // levels rise with the skills, so free points stay the same
const up = (id) => { maxAll(id); return S.upgradePet(id); };
const own = (id) => { G.s.owned[`pet:${id}`] = 1; };

// ---------- the numbers ----------
assert.deepEqual(D.TREAT_COST, { rare: 2, legendary: 5, mythical: 10 });
assert.deepEqual(D.PET_RANKS, ['normal', 'rare', 'legendary', 'mythical']);
assert.equal(D.PET_RARITY.mythical.team, 0.05); assert.equal(D.PET_RARITY.mythical.own, 0.05);
assert.equal(D.PET_RARITY.legendary.team, 0.03); assert.equal(D.PET_RARITY.mythical.skills, 4);
assert.equal(D.PET_RARITY.mythical.max, Infinity);
for (const r of ['normal', 'rare', 'legendary']) assert.equal(D.PET_RARITY[r].max, 10);
assert.equal(D.treatsPerSeason(), 10);
// every pet that was legendary is Mythical, and nothing is legendary out of the box
for (const id of ['dragon', 'phoenix', 'pegasus', 'unicorn']) assert.equal(D.petInfo(id).rarity, 'mythical', id);
assert.ok(D.PET_IDS.every((id) => D.petInfo(id).rarity !== 'legendary'));
assert.deepEqual(D.LEGEND_PETS.map((l) => l.id).sort(), ['dragon', 'pegasus', 'phoenix', 'unicorn']);
assert.equal(D.nextRarity('mythical'), null); assert.equal(D.nextRarity('normal'), 'rare');

// ---------- new skill slots: fixed, pet-specific order ----------
for (const id of D.PET_IDS) {
  const order = D.PET_ORDER[id];
  assert.equal(new Set(order).size, order.length); assert.equal(order.length, D.PET_SKILLS.length, `${id} can learn every skill`);
  assert.deepEqual(order.slice(0, D.petInfo(id).skills.length), D.petInfo(id).skills, `${id}: the skills it has come first`);
  for (const r of D.PET_RANKS) {
    const i = D.petInfo(id, r), base = D.PET_RANKS.indexOf(D.petInfo(id).rarity);
    if (D.PET_RANKS.indexOf(r) < base) assert.equal(i.rarity, D.petInfo(id).rarity, 'a pet never goes down');
    else { assert.equal(i.skills.length, D.PET_RARITY[r].skills); assert.deepEqual(i.skills, order.slice(0, i.skills.length), 'the same on every phone'); }
  }
}
assert.deepEqual(D.petInfo('kitten', 'rare').skills, ['guard', 'lucky', ...D.PET_ORDER.kitten.slice(2, 3)]);
assert.deepEqual(D.petInfo('kitten', 'rare').skills.slice(0, 2), D.petInfo('kitten').skills, 'upgrading only adds');
assert.notDeepEqual(D.PET_ORDER.kitten, D.PET_ORDER.puppy, 'pets differ');
assert.deepEqual(JSON.parse(JSON.stringify(D.PET_ORDER)), D.PET_ORDER, 'deterministic (no randomness)');

// ---------- Treats come only from paid tiers, 10 a season ----------
{
  for (let tier = 1; tier <= D.SHOW.tiers; tier++) {
    assert.equal(D.showReward('free', tier, 1).treats, undefined, `free tier ${tier} never gives a Treat`);
    assert.equal(D.showReward('paid', tier, 1).treats, tier % 3 === 0 ? 1 : undefined, `paid tier ${tier}`);
  }
  let sum = 0; for (let tier = 1; tier <= D.SHOW.tiers; tier++) sum += D.showReward('paid', tier, 1).treats || 0;
  assert.equal(sum, 10, '10 a season');
  for (const season of [1, 5, 13, 14]) assert.equal(Array.from({ length: 30 }, (_, i) => D.showReward('paid', i + 1, season).treats || 0).reduce((a, b) => a + b), 10);
  // free claims never give any; a pass does, tier by tier
  fresh(); G.s.show.points = D.SHOW.perTier * 30;
  assert.equal(S.showClaimAll().treats, 0, 'no pass: no Treats'); assert.equal(G.s.treats.got, 0);
  fresh(); G.s.show.points = D.SHOW.perTier * 3;
  const got = S.showClaim('paid', 3); assert.equal(got, null, 'no pass, no paid claim');
  S.creditShowPass('GPA.T1', now);
  assert.equal(S.showClaim('paid', 2).treats, 0); assert.equal(G.s.treats.got, 0);
  assert.equal(S.showClaim('paid', 3).treats, 1); assert.equal(G.s.treats.got, 1); assert.equal(S.treatsLeft(), 1);
  assert.equal(S.showClaim('paid', 3), null, 'a tier pays once'); assert.equal(G.s.treats.got, 1);
  // the pass bought mid-season: every reached Treat tier can be claimed at once
  fresh(); G.s.show.points = D.SHOW.perTier * 20;
  S.showClaimAll(); assert.equal(G.s.treats.got, 0, 'the free row gave none');
  S.creditShowPass('GPA.T2', now);
  const all = S.showClaimAll(); assert.equal(all.treats, 6, 'tiers 3, 6, 9, 12, 15, 18'); assert.equal(G.s.treats.got, 6);
  assert.equal(S.showClaimAll(), null);
  G.s.show.points = D.SHOW.perTier * 30; assert.equal(S.showClaimAll().treats, 4); assert.equal(G.s.treats.got, 10);
  // the season-end grant gives the unclaimed ones
  fresh(); S.creditShowPass('GPA.T3', now); G.s.show.points = D.SHOW.perTier * 30; S.showClaim('paid', 3);
  now = aest(2027, 2, 2, 9); S.showSync(now);
  assert.equal(G.s.treats.got, 10, 'the rest come with the season-end grant');
  assert.equal(G.s.show.pending.treats, 9); assert.equal(G.s.show.pending.pass, true);
  // a season without the pass gives none at the end
  fresh(); G.s.show.points = D.SHOW.perTier * 30; now = aest(2027, 2, 2, 9); S.showSync(now);
  assert.equal(G.s.treats.got, 0); assert.equal(G.s.show.pending.treats, 0);
  // they are not sold: no product gives Treats
  assert.ok(!JSON.stringify(D.PRODUCTS).includes('treat') && !JSON.stringify(D.COIN_PACKS).includes('treat'));
  assert.equal(D.ITEMS.pet.some((x) => /treat/i.test(x.id)), false);
}

// ---------- upgrades ----------
{
  fresh(); own('kitten'); own('dragon');
  assert.equal(up('kitten'), false, 'no Treats');
  { const u = S.upgradeState('kitten'); assert.deepEqual({ to: u.to, cost: u.cost, have: u.have, ok: u.ok }, { to: 'rare', cost: 2, have: 0, ok: false }); }
  give(1); assert.equal(up('kitten'), false, '1 Treat is not enough'); assert.equal(G.s.treats.used, 0);
  give(1); assert.equal(S.upgradeState('kitten').ok, true);
  assert.equal(up('kitten'), true);
  assert.equal(S.petInfo('kitten').rarity, 'rare'); assert.equal(G.s.pets.kitten.rarity, 'rare'); assert.equal(G.s.treats.used, 2); assert.equal(S.treatsLeft(), 0);
  assert.equal(S.petInfo('kitten').skills.length, 3, 'a new skill slot');
  const third = S.petInfo('kitten').skills[2];
  assert.equal(G.s.pets.kitten.sk[third], undefined, 'the new skill starts at level 0');
  give(5); assert.equal(S.upgradeState('kitten').cost, 5);
  assert.equal(up('kitten'), true); assert.equal(S.petInfo('kitten').rarity, 'legendary'); assert.equal(S.petInfo('kitten').skills.length, 4);
  assert.equal(D.petInfo('kitten').rarity, 'normal', 'the base table is not changed');
  give(9); assert.equal(up('kitten'), false, '9 is not 10'); assert.equal(S.upgradeState('kitten').cost, 10);
  give(1); assert.equal(up('kitten'), true); assert.equal(S.petInfo('kitten').rarity, 'mythical'); assert.equal(S.treatsLeft(), 0);
  give(50); assert.equal(S.upgradeState('kitten'), null, 'Mythical is the top');
  assert.equal(up('kitten'), false); assert.equal(S.treatsLeft(), 50);
  assert.equal(S.upgradeState('dragon'), null, 'Dragon starts at the top');
  assert.equal(up('dragon'), false);
  // a pet you do not own cannot be upgraded
  assert.equal(up('parrot'), false);
  // from a Treat-less state the totals add up: Normal to Mythical is 2 + 5 + 10 = 17
  assert.equal(D.TREAT_COST.rare + D.TREAT_COST.legendary + D.TREAT_COST.mythical, 17);
}

// ---------- the bonuses ----------
{
  fresh(); own('kitten'); own('dragon');
  G.s.look.pet = 'none'; S.recalc(); const v0 = G.st.valueMult;
  G.s.look.pet = 'dragon'; S.recalc();
  assert.equal(G.st.petOwn, 1.05); assert.ok(Math.abs(G.st.valueMult / v0 - 1.05 * (1 + G.st.pet.charm)) < 1e-9, 'own farm +5% (and the Charmer skill, 0 here)');
  G.s.look.pet = 'kitten'; S.recalc(); assert.equal(G.st.petOwn, 1, 'only while a Mythical pet is worn'); assert.equal(G.st.valueMult, v0);
  give(17); up('kitten'); up('kitten'); maxAll('kitten'); S.recalc(); const v1 = G.st.valueMult; up('kitten');
  S.recalc(); assert.equal(G.st.petOwn, 1.05, 'an upgraded pet gives it too'); assert.ok(Math.abs(G.st.valueMult / v1 - 1.05) < 1e-9, 'Legendary to Mythical adds the +5%');
  G.s.look.pet = 'none'; S.recalc(); assert.equal(G.st.petOwn, 1);
  // the Mythical +5% applies to money earned, and to offline earnings, through valueMult
  G.s.coops[0].chickens = 5; G.s.look.pet = 'dragon'; S.recalc(); const rate = G.st.cashRate; G.s.look.pet = 'none'; S.recalc(); assert.ok(rate > G.st.cashRate * 1.049);
  // Collective: 5% for a Mythical pet (3% before), and the own-farm bonus is left out of the Collective farm
  now = aest(2027, 1, 5, 12); G.s.farms = 6; S.recalc();
  assert.ok(C.joinCollective(now));
  const bots = C.members(now).reduce((a, m) => a + (D.petInfo(m.look.pet) ? D.PET_RARITY[D.petInfo(m.look.pet).rarity].team : 0), 0);
  G.s.look.pet = 'dragon'; assert.ok(Math.abs(C.teamPetBonus(now) - (0.05 + bots)) < 1e-9, 'Mythical adds 5% to the team');
  G.s.look.pet = 'puppy'; own('puppy'); assert.ok(Math.abs(C.teamPetBonus(now) - (0.01 + bots)) < 1e-9);
  G.s.pets.puppy = { xp: 0, lvl: 1, sk: {}, name: '', renames: 0, rarity: 'legendary' }; assert.ok(Math.abs(C.teamPetBonus(now) - (0.03 + bots)) < 1e-9, 'an upgraded pet counts at its real rarity');
  G.s.pets.puppy.rarity = 'mythical'; assert.ok(Math.abs(C.teamPetBonus(now) - (0.05 + bots)) < 1e-9);
  C.coCheck(now); C.coSwap(now);
  assert.equal(G.st.petOwn, 1, 'on the Collective farm the own-farm bonus is off'); assert.ok(G.st.teamPet > 1);
  C.coCheck(now); C.coSwap(now);
}

// ---------- skills: 10 for points, more for Treats with no cap on a Mythical pet ----------
{
  fresh(); own('dragon'); own('parrot');
  const sk = D.petInfo('dragon').skills[0];
  G.s.pets.dragon = { xp: 0, lvl: 40, sk: {}, name: '', renames: 0 };
  for (let k = 0; k < 10; k++) assert.ok(S.buyPetSkill('dragon', sk), 'points up to level 10');
  assert.equal(S.petPoints('dragon'), 39 - 10);
  assert.equal(S.buyPetSkill('dragon', sk), false, 'level 11 needs a Treat, even with points to spare');
  give(3);
  assert.ok(S.buyPetSkill('dragon', sk)); assert.equal(G.s.pets.dragon.sk[sk], 11); assert.equal(S.treatsLeft(), 2); assert.equal(S.petPoints('dragon'), 29, 'no point spent past 10');
  assert.ok(S.buyPetSkill('dragon', sk)); assert.ok(S.buyPetSkill('dragon', sk)); assert.equal(G.s.pets.dragon.sk[sk], 13);
  assert.equal(S.treatsLeft(), 0); assert.equal(S.buyPetSkill('dragon', sk), false);
  // the effect stays linear: each level adds the same
  G.s.look.pet = 'dragon'; S.recalc(); const per = D.PET_SKILLS.find((x) => x.id === sk).per;
  assert.ok(Math.abs(G.st.pet[sk] - 13 * per) < 1e-9);
  // no upper limit
  G.s.treats.got = 1e6; G.s.pets.dragon.sk[sk] = 5000; assert.ok(S.buyPetSkill('dragon', sk)); assert.equal(G.s.pets.dragon.sk[sk], 5001);
  // other skills still cap at 10 for points
  const sk2 = D.petInfo('dragon').skills[1];
  for (let k = 0; k < 10; k++) S.buyPetSkill('dragon', sk2);
  assert.equal(G.s.pets.dragon.sk[sk2], 10);
  // non-mythical pets stop at 10 and never take a Treat
  G.s.pets.parrot = { xp: 0, lvl: 60, sk: {}, name: '', renames: 0 };
  const psk = D.petInfo('parrot').skills[0], left = S.treatsLeft();
  for (let k = 0; k < 12; k++) S.buyPetSkill('parrot', psk);
  assert.equal(G.s.pets.parrot.sk[psk], 10, 'a Rare pet has a level limit'); assert.equal(S.treatsLeft(), left);
  // a skill from a new slot can be learned after an upgrade
  G.s.treats.got += 7; assert.ok(up('parrot')); assert.equal(S.petInfo('parrot').rarity, 'legendary');
  const fourth = S.petInfo('parrot').skills[3]; assert.ok(S.buyPetSkill('parrot', fourth)); assert.equal(G.s.pets.parrot.sk[fourth], 1);
}

// ---------- saving and sanitizing ----------
{
  fresh(); own('kitten');
  const round = () => { S.save(); const raw = store[S.SAVE_KEY]; const was = G.s; G.s = null; S.load(); return { raw, was }; };
  G.s.treats = { got: 12, used: 2 }; G.s.pets.kitten = { xp: 0, lvl: 3, sk: {}, name: '', renames: 0, rarity: 'rare' };
  round(); assert.deepEqual(G.s.treats, { got: 12, used: 2 }); assert.equal(G.s.pets.kitten.rarity, 'rare'); assert.equal(S.petInfo('kitten').skills.length, 3);
  const bad = (t, pets) => { S.save(); const p = JSON.parse(store[S.SAVE_KEY]); p.treats = t; if (pets) p.pets = pets; store[S.SAVE_KEY] = JSON.stringify(p); S.load(); };
  bad({ got: -5, used: -1 }); assert.deepEqual(G.s.treats, { got: 0, used: 0 });
  bad({ got: NaN, used: Infinity }); assert.deepEqual(G.s.treats, { got: 0, used: 0 });
  bad({ got: 'x', used: null }); assert.deepEqual(G.s.treats, { got: 0, used: 0 });
  bad(null); assert.deepEqual(G.s.treats, { got: 0, used: 0 });
  bad('lots'); assert.deepEqual(G.s.treats, { got: 0, used: 0 });
  bad({ got: 3, used: 9 }); assert.deepEqual(G.s.treats, { got: 3, used: 3 }, 'used is never more than got'); assert.equal(S.treatsLeft(), 0);
  bad({ got: 3.9, used: 1.2 }); assert.deepEqual(G.s.treats, { got: 3, used: 2 }, 'whole numbers; used is never less than the Rare kitten cost (2)');
  bad({ got: 1e12, used: 0 }); assert.ok(G.s.treats.got <= 1e6);
  assert.equal(S.treatsLeft() >= 0, true);
  // a pet's rarity must be a real rarity above the one it starts with
  const P = (r) => ({ kitten: { xp: 0, lvl: 1, sk: {}, name: '', renames: 0, rarity: r }, dragon: { xp: 0, lvl: 1, sk: {}, name: '', renames: 0, rarity: r } });
  bad({ got: 99, used: 0 }, P('mythical')); assert.equal(G.s.pets.kitten.rarity, 'mythical'); assert.equal(G.s.pets.dragon.rarity, undefined);
  assert.equal(G.s.treats.used, 17, 'an upgraded pet in the save counts what it cost');
  bad({ got: 99, used: 0 }, P('legendary')); assert.equal(G.s.pets.dragon.rarity, undefined, 'no downgrade of a Mythical pet');
  bad({ got: 99, used: 0 }, P('godlike')); assert.equal(G.s.pets.kitten.rarity, undefined);
  bad({ got: 99, used: 0 }, P({})); assert.equal(G.s.pets.kitten.rarity, undefined);
  // skill levels: capped at 10 unless Mythical, never negative or fractional, none for skills the pet does not have
  const sk0 = D.petInfo('kitten').skills[0];
  bad({ got: 99, used: 0 }, { kitten: { xp: 0, lvl: 50, sk: { [sk0]: 30, charm: 4, nonsense: 9 }, name: '', renames: 0 }, dragon: { xp: 0, lvl: 50, sk: { [D.petInfo('dragon').skills[0]]: 25.7, [D.petInfo('dragon').skills[1]]: -4, [D.petInfo('dragon').skills[2]]: NaN }, name: '', renames: 0 } });
  assert.equal(G.s.pets.kitten.sk[sk0], 10); assert.equal(G.s.pets.kitten.sk.nonsense, undefined);
  assert.equal(G.s.pets.dragon.sk[D.petInfo('dragon').skills[0]], 25, 'a Mythical pet keeps levels past 10'); assert.equal(G.s.pets.dragon.sk[D.petInfo('dragon').skills[1]], undefined);
  assert.equal(G.s.treats.used, 15, '15 levels past 10 cost 15 Treats');
  bad({ got: 5, used: 0 }, { dragon: { xp: 0, lvl: 50, sk: { [D.petInfo('dragon').skills[0]]: 1e15 }, name: '', renames: 0 } });
  assert.ok(Number.isFinite(G.s.pets.dragon.sk[D.petInfo('dragon').skills[0]])); assert.equal(G.s.treats.used, 5, 'and never more than got');
  // points still add up after a load
  bad({ got: 0, used: 0 }, { kitten: { xp: 0, lvl: 5, sk: { [sk0]: 9 }, name: '', renames: 0 } });
  assert.ok(Object.values(G.s.pets.kitten.sk).reduce((a, b) => a + b, 0) <= 4, 'skill points cannot exceed the level');
  // an old save without treats loads with none
  S.save(); const p = JSON.parse(store[S.SAVE_KEY]); delete p.treats; store[S.SAVE_KEY] = JSON.stringify(p); S.load();
  assert.deepEqual(G.s.treats, { got: 0, used: 0 });
}

// ---------- the cloud merge ----------
{
  const pet = (o) => ({ xp: 0, lvl: 1, sk: {}, name: '', renames: 0, ...o });
  // rarity: the higher wins, from either save
  const a = { pets: { kitten: pet({ rarity: 'rare', lvl: 4 }), puppy: pet({}) }, treats: { got: 10, used: 2 }, purchases: {}, owned: {} };
  const b = { pets: { kitten: pet({ lvl: 9, sk: { guard: 3 } }), puppy: pet({ rarity: 'legendary' }), dragon: pet({ sk: { warm: 14 } }) }, treats: { got: 12, used: 7 }, purchases: {}, owned: {} };
  const m = Cl.mergePurchases(a, b);
  assert.equal(m.pets.kitten.rarity, 'rare'); assert.equal(m.pets.kitten.lvl, 9, 'the higher level'); assert.equal(m.pets.kitten.sk.guard, 3);
  assert.equal(m.pets.puppy.rarity, 'legendary'); assert.equal(m.pets.dragon.sk.warm, 14, 'a pet only the other phone has');
  assert.equal(m.treats.got, 12); assert.equal(m.treats.used, 12, 'used is at least what the merged pets cost (2 + 7 + 4 = 13), and never more than got');
  const back = Cl.mergePurchases(b, a); assert.deepEqual(back.pets.puppy, m.pets.puppy); assert.equal(back.treats.got, m.treats.got); assert.equal(back.treats.used, m.treats.used, 'the same both ways');
  // nothing on one side
  assert.deepEqual(Cl.mergePurchases({ owned: {}, purchases: {} }, { owned: {}, purchases: {}, treats: { got: 4, used: 1 } }).treats, { got: 4, used: 1 });
  assert.deepEqual(Cl.mergePurchases({ owned: {}, purchases: {}, treats: { got: 'x' } }, null).treats, { got: 0, used: 0 });
  assert.deepEqual(Cl.mergePurchases({ owned: {}, purchases: {}, treats: { got: -3, used: NaN } }, { owned: {}, purchases: {}, treats: { got: NaN } }).treats, { got: 0, used: 0 });
  // two upgrades of different pets on two phones both count as spent
  const x = { pets: { kitten: pet({ rarity: 'rare' }) }, treats: { got: 10, used: 2 }, purchases: {}, owned: {} }, y = { pets: { puppy: pet({ rarity: 'rare' }) }, treats: { got: 10, used: 2 }, purchases: {}, owned: {} };
  assert.deepEqual(Cl.mergePurchases(x, y).treats, { got: 10, used: 4 });
  // paid tiers claimed on different phones in the same season
  const sx = { season: 1, points: 6000, claimedFree: [], claimedPaid: [3], week: 1, tasks: [] }, sy = { season: 1, points: 6000, claimedFree: [], claimedPaid: [6, 9], week: 1, tasks: [] };
  const mm = Cl.mergePurchases({ pets: {}, treats: { got: 1, used: 0 }, show: sx, purchases: {}, owned: {} }, { pets: {}, treats: { got: 2, used: 0 }, show: sy, purchases: {}, owned: {} });
  assert.equal(mm.treats.got, 3, 'tiers 3, 6 and 9 were each claimed once');
  const m2 = Cl.mergePurchases({ pets: {}, treats: { got: 6, used: 0 }, show: sx, purchases: {}, owned: {} }, { pets: {}, treats: { got: 7, used: 0 }, show: sy, purchases: {}, owned: {} });
  assert.equal(m2.treats.got, 8, 'Treats from earlier seasons stay: 5 before + 3 this season');
  // the merged save loads cleanly
  const s = Cl.mergePurchases(a, b); store[S.SAVE_KEY] = JSON.stringify({ ...S.newState(), ...s }); S.load();
  assert.ok(G.s.treats.used <= G.s.treats.got); assert.equal(G.s.pets.puppy.rarity, 'legendary');
}

// ---------- kept through Reset, Replant and New Generation ----------
{
  const setup = () => { fresh(); own('kitten'); own('dragon'); G.s.treats = { got: 30, used: 0 }; G.s.pets.kitten = { xp: 5, lvl: 3, sk: {}, name: 'Whiskers', renames: 0 }; give(0); up('kitten'); up('kitten'); G.s.treats.got += 10; };
  const check = (msg) => { assert.equal(G.s.pets.kitten.rarity, 'legendary', `${msg}: rarity`); assert.equal(S.petInfo('kitten').rarity, 'legendary'); assert.equal(G.s.treats.got, 40, `${msg}: got`); assert.equal(G.s.treats.used, 7, `${msg}: used`); assert.equal(S.treatsLeft(), 33); };
  setup(); assert.equal(G.s.treats.used, 7);
  // Reset all progress
  S.save(); S.resetSave(); check('Reset');
  assert.equal(G.s.pets.kitten.name, 'Whiskers');
  // Replant (a new farm)
  setup(); G.s.farms = 1; G.s.cash = 1e300; G.s.coins = 0;
  const farm = S.buyFarm(); assert.ok(farm !== false, 'a new farm was bought'); check('Replant');
  // New Generation
  setup(); G.s.farms = D.BUYABLE_FARMS; assert.ok(S.genReady()); assert.ok(S.startGeneration()); check('New Generation');
  // a mythical rarity upgrade and skill levels past 10 survive them too
  setup(); up('kitten'); G.s.treats.got += 20; const sk = S.petInfo('kitten').skills[0]; G.s.pets.kitten.lvl = 30;
  for (let k = 0; k < 12; k++) S.buyPetSkill('kitten', sk);
  const lv = G.s.pets.kitten.sk[sk], used = G.s.treats.used; assert.ok(lv > 10);
  S.save(); S.resetSave(); assert.equal(S.petInfo('kitten').rarity, 'mythical'); assert.equal(G.s.pets.kitten.sk[sk], lv); assert.equal(G.s.treats.used, used);
  G.s.farms = D.BUYABLE_FARMS; S.startGeneration(); assert.equal(S.petInfo('kitten').rarity, 'mythical'); assert.equal(G.s.pets.kitten.sk[sk], lv);
}

console.log('treat OK');

// ---- a pet must be at its max level before a Treat upgrade ----
{
  G.s.owned['pet:puppy'] = 1;
  const r = S.petRecord('puppy'); delete r.rarity; r.sk = { [S.petInfo('puppy').skills[0]]: 10 };
  G.s.treats.got = G.s.treats.used + 20;
  const before = S.treatsLeft();
  const u = S.upgradeState('puppy');
  assert.equal(u.maxed, false); assert.equal(u.at, 1); assert.equal(u.of, 2); assert.equal(u.ok, false, 'enough Treats but not maxed');
  assert.equal(S.upgradePet('puppy'), false); assert.equal(S.treatsLeft(), before, 'no Treats used');
  r.sk[S.petInfo('puppy').skills[1]] = 10;
  assert.equal(S.upgradeState('puppy').ok, true); assert.equal(S.upgradePet('puppy'), true, 'maxed: upgrades');
  assert.equal(S.upgradeState('puppy').maxed, false, 'the new skill starts at 0');
  assert.equal(S.upgradePet('puppy'), false, 'not again until it is maxed too');
  console.log('treat max-level rule OK');
}

// ---- unused points stay with the pet and are there for the new skills after an upgrade ----
{
  G.s.owned['pet:parrot'] = 1;
  const r = S.petRecord('parrot'); delete r.rarity; r.renames = 0;
  const sk0 = S.petInfo('parrot').skills; r.sk = Object.fromEntries(sk0.map((k) => [k, 10])); r.lvl = 1 + 10 * sk0.length + 7;
  assert.equal(S.petPoints('parrot'), 7, 'a maxed pet keeps its points');
  G.s.treats.got = G.s.treats.used + S.upgradeState('parrot').cost; assert.equal(S.upgradePet('parrot'), true);
  const fresh = S.petInfo('parrot').skills[sk0.length];
  assert.equal(S.petPoints('parrot'), 7, 'the saved points are still there after the upgrade');
  G.s.look.pet = 'parrot'; for (let i = 0; i < 7; i++) assert.ok(S.buyPetSkill('parrot', fresh));
  assert.equal(S.petPoints('parrot'), 0, 'spent on the new skill');
  console.log('treat saved points OK');
}
