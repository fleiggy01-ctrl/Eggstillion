// Save integrity: crash windows between writes, damaged saves, quota errors, a save from a newer build, and the size of a big save.
// Usage: node test/save-test.mjs   (prints "save OK")
import assert from 'node:assert/strict';
let store = {}, failOn = null, writes = [];
globalThis.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { if (failOn && failOn(k, String(v))) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } writes.push(k); store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const D = await import('../js/data.js');
const S = await import('../js/state.js');
const { G, SAVE_KEY } = S;
const AUTO = SAVE_KEY + '_auto';
const fresh = () => { store = {}; failOn = null; writes = []; G.saveFails = 0; G.restoredFrom = undefined; G.saveLost = false; };

// ---- a normal save and reload ----
fresh(); S.load(); G.s.coins = 77; G.s.name = 'Clucky'; S.save();
S.load(); assert.equal(G.s.coins, 77); assert.equal(G.s.name, 'Clucky');

// ---- EGG-005a: a main save cut off to nothing (or a missing key) while autosaves exist is not "no save": the autosaves are the farm ----
for (const [label, value] of [['an empty string', ''], ['invalid JSON', '{"coops":[{"own":tr'], ['whitespace only', '  ']]) {
  fresh(); S.load(); G.s.coins = 4242; G.s.name = 'Clucky'; G.s.total = 9e6; S.save();   // writes the autosave too
  assert.ok(S.autosaves().length > 0);
  store[SAVE_KEY] = value;
  const had = S.load();
  assert.equal(G.s.coins, 4242, `${label}: the farm comes back from the autosave`); assert.equal(G.s.name, 'Clucky');
  assert.ok(G.restoredFrom, `${label}: the player is told (Farm restored)`); assert.ok(!G.saveLost); assert.equal(had, true, `${label}: counts as an existing save (no first-run intro)`);
  if (value) assert.equal(store[SAVE_KEY + '_bak'], value, `${label}: the damaged text is kept as _bak`);
}
fresh(); S.load(); G.s.coins = 99; S.save(); delete store[SAVE_KEY];
assert.equal(S.load(), true); assert.equal(G.s.coins, 99, 'a missing main key with autosaves restores the farm'); assert.ok(G.restoredFrom);
// nothing readable anywhere: a new farm starts and says so (empty save, no autosaves)
fresh(); store[SAVE_KEY] = ''; S.load(); assert.ok(G.saveLost, 'an empty save with no autosaves is reported, not silent'); assert.equal(G.s.coins, 0);
// a genuinely new player (no key, no autosaves) is unchanged: no warning
fresh(); assert.equal(S.load(), false); assert.ok(!G.saveLost && !G.restoredFrom);

// ---- crash window 1: the process dies after the main save but before the autosave copy: the main save is complete ----
fresh(); S.load(); G.s.coins = 10; S.save();
failOn = (k) => k === AUTO; G.s.coins = 99; S.save(); failOn = null;
S.load(); assert.equal(G.s.coins, 99, 'the main save is whole even if the autosave write was lost');

// ---- crash window 2: the main write fails (quota): the old save stays, nothing half-written ----
fresh(); S.load(); G.s.coins = 5; S.save();
const before = store[SAVE_KEY];
failOn = (k) => k === SAVE_KEY; G.s.coins = 500; S.save(); S.save(); S.save();
assert.equal(store[SAVE_KEY], before, 'a failed write leaves the last good save untouched');
assert.equal(G.saveFails, 3);
failOn = null; S.save(); assert.equal(G.saveFails, 0, 'saving works again after the phone has room');

// ---- quota: the three autosave copies must not stop the main save ----
// The phone has room for 5 full copies' worth less one: main + 3 autosaves + backup. Growing the save must not lose the main save.
fresh(); S.load(); G.s.coins = 1; S.save();
store[AUTO] = JSON.stringify([{ t: 1, s: store[SAVE_KEY] }, { t: 2, s: store[SAVE_KEY] }, { t: 3, s: store[SAVE_KEY] }]); store[SAVE_KEY + '_bak'] = store[SAVE_KEY];   // the usual 3 copies and a backup
// room for exactly: the main save + the existing autosave list, but not a bigger main save on top
const room = () => Object.entries(store).reduce((n, [k, v]) => n + k.length + v.length, 0);
const cap = room() + 200;
failOn = (k, v) => room() - (store[k] ? store[k].length : 0) + v.length + k.length > cap;
G.s.reported = Array.from({ length: 30 }, (_, i) => "x".repeat(20) + i); G.s.coins = 123456;
S.save();
S.load();
assert.equal(G.s.coins, 123456, 'when the main save does not fit because of autosave copies, the copies give way (the save itself matters more)');

// ---- rollback: a save written by a newer build keeps its unknown fields and is backed up ----
fresh(); S.load(); const newer = JSON.parse(JSON.stringify(G.s));
newer.seenBuild = D.BUILD + 3; newer.futureThing = { a: [1, 2, 3] }; newer.coins = 4242;
store[SAVE_KEY] = JSON.stringify(newer);
S.load();
assert.deepEqual(G.s.futureThing, { a: [1, 2, 3] }, 'fields this build does not know are carried through');
assert.equal(G.newerSave, true, 'the load notices a save from a newer build');
assert.equal(store[SAVE_KEY + '_newer'], JSON.stringify(newer), 'and keeps an untouched copy before anything can overwrite it');
S.save();   // this (older) build writes the save back
assert.equal(JSON.parse(store[SAVE_KEY]).futureThing.a.length, 3);
assert.equal(store[SAVE_KEY + '_newer'], JSON.stringify(newer), 'the copy survives the write');
// a normal save is not flagged
fresh(); S.load(); S.save(); S.load(); assert.ok(!G.newerSave); assert.equal(store[SAVE_KEY + '_newer'], undefined);

// ---- size: a late-game save with a full credited list and pets stays far below the localStorage limit (5 MB) ----
fresh(); S.load();
for (let i = 0; i < 3000; i++) G.s.credited['GPA.3300-0000-0000-' + String(i).padStart(5, '0')] = 1;
G.s.reported = Array.from({ length: 200 }, (_, i) => 'reported-name-' + i);
S.save(); const one = store[SAVE_KEY].length;
const copies = 5 * one;   // main + 3 autosaves + _bak
console.log(`save size: ${(one / 1024).toFixed(1)} KB with 3000 credited orders; 5 copies = ${(copies / 1024).toFixed(0)} KB`);
assert.ok(copies * 2 < 5 * 1024 * 1024, 'five copies (2 bytes per character) fit in a 5 MB quota');
// ---- (replaceSave switches saving off until the page reloads, so everything that uses replaceSave comes last) ----
// ---- damaged main save: the newest readable autosave is used, the damaged text is kept as _bak ----
fresh(); S.load(); G.s.coins = 40; S.save();
S.save(); // (autosave copies are kept every 10 minutes: force one through replaceSave)
S.replaceSave(JSON.parse(store[SAVE_KEY]));   // puts the current farm in the autosave list
const good = store[SAVE_KEY];
store[SAVE_KEY] = good.slice(0, good.length >> 1);   // a cut-off write
S.load();
assert.equal(G.s.coins, 40, 'restored from the autosave'); assert.ok(G.restoredFrom > 0);
assert.equal(store[SAVE_KEY + '_bak'], good.slice(0, good.length >> 1), 'the damaged text is kept');
// valid JSON but not a save
for (const junk of ['{}', '[]', 'null', '"x"', '{"coops":5}', '{"coops":[]}']) {
  fresh(); store[SAVE_KEY] = junk; S.load(); assert.ok(G.saveLost || G.s.coins === 0, `junk ${junk} never crashes the load`);
}
// damaged and nothing to restore from: a new farm and the flag
fresh(); store[SAVE_KEY] = '{"coops":[{'; S.load(); assert.equal(G.saveLost, true); assert.equal(G.s.total, 0);
// damaged autosaves are skipped
fresh(); S.load(); G.s.coins = 8; S.replaceSave(JSON.parse(JSON.stringify(G.s)));
const list = JSON.parse(store[AUTO]); list.push({ t: Date.now(), s: '{broken' }); store[AUTO] = JSON.stringify(list); store[SAVE_KEY] = 'garbage';
S.load(); assert.equal(G.s.coins, 8, 'skips the broken autosave for the one before it');
// a hand-edited / damaged save full of bad numbers
fresh(); S.load(); const p = JSON.parse(JSON.stringify(G.s)); p.cash = 'lots'; p.coins = -5; p.coops[0].chickens = NaN; p.farms = 1e9; p.credited = 5; p.purchases = [];
store[SAVE_KEY] = JSON.stringify(p); S.load();
assert.ok(Number.isFinite(G.s.cash) && G.s.cash >= 0); assert.ok(Number.isFinite(G.s.coins) && G.s.coins >= 0 && G.s.coins < 1e6); assert.ok(G.s.coops.every((c) => Number.isFinite(c.chickens))); assert.ok(G.s.farms <= D.BUYABLE_FARMS); assert.deepEqual(G.s.credited, {});

// ---- a save code round trip ----
fresh(); S.load(); G.s.coins = 321; G.s.name = 'Zoë 🐔';
const code = S.exportCode(); assert.ok(code.startsWith('EGG1:'));
const back = S.readCode(code); assert.equal(back.coins, 321); assert.equal(back.name, 'Zoë 🐔');
assert.equal(S.readCode(code.slice(0, code.length - 9)), null, 'a cut-off code is refused');
assert.equal(S.readCode('EGG1:%%%'), null);

console.log('save OK');
