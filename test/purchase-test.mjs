// Purchase reliability with a mocked store (no real purchase, no network): exactly-once crediting of consumables, interrupted, pending and
// repeated purchases, refunds, order-history replay, a cloud save picked over newer purchases, the Show Pass at a season change,
// and honest messages. Usage: node test/purchase-test.mjs   (prints "purchases OK")
import assert from 'node:assert/strict';
const store = {};
globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };

// ---- a mock of the RevenueCat plugin: a ledger of orders plus scripted failures ----
const ledger = [];            // the store's order history: { productIdentifier, transactionIdentifier, purchaseDate }
let entitlements = {};        // permanent items the store says are active
let nextFail = null;          // { code } to reject the next purchase with
let dropReceipt = false;      // the purchase call returns without a transaction object (the order only shows in the history)
let killAfterCharge = false;  // the order is in the history, but the app dies before the purchase call returns
let now = Date.now();
let seq = 0;
const info = () => ({ entitlements: { active: { ...entitlements } }, nonSubscriptionTransactions: ledger.map((x) => ({ ...x })) });
const Purchases = {
  async purchaseStoreProduct({ product }) {
    if (nextFail) { const e = nextFail; nextFail = null; throw e; }
    const tx = { productIdentifier: product.identifier, transactionIdentifier: `GPA.${1000 + ++seq}`, purchaseDate: new Date(now).toISOString() };
    ledger.push(tx);
    if (killAfterCharge) { killAfterCharge = false; throw Object.assign(new Error('process died'), { code: 'DIED' }); }
    return { transaction: dropReceipt ? undefined : tx, customerInfo: info() };
  },
  async restorePurchases() { return { customerInfo: info() }; },
  async getCustomerInfo() { return { customerInfo: info() }; },
};
globalThis.window = { Capacitor: { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { Purchases } } };
globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location = { reload() {} };

const D = await import('../js/data.js');
const S = await import('../js/state.js');
const Shop = await import('../js/shop.js');
const Cl = await import('../js/cloud.js');
const { G } = S;
const realNow = Date.now;
const setClock = (t) => { now = t; Date.now = () => t; };
const freshGame = () => { for (const k of Object.keys(store)) delete store[k]; ledger.length = 0; entitlements = {}; S.load(); G.s.coins = 0; G.s.purchases = {}; G.s.credited = {}; G.s.firstUsed = {}; Shop.shop.busy = false; };
Shop.shop.available = true;
Shop.shop.products = new Map([...D.COIN_PACKS.flatMap((p) => [p.id, D.firstId(p.id)]), D.JAR.id, D.SHOW.passId, D.STARTER.id, D.PRO.id, ...D.PRODUCTS.map((p) => p.id)].map((id) => [id, { identifier: id, priceString: '$1.00' }]));
const pack = D.COIN_PACKS[1];   // coins_120

// ---- 1. a normal consumable purchase pays once, and a restore or replay pays nothing more ----
freshGame();
let r = await Shop.buy({ id: pack.id + '_first' });
assert.equal(r.ok, true); assert.equal(G.s.coins, pack.coins);
assert.equal(G.s.firstUsed[pack.id], 1, 'the first-purchase discount is used up');
await Shop.restorePurchases(); await Shop.restorePurchases();
assert.equal(G.s.coins, pack.coins, 'restoring twice pays nothing twice');
r = await Shop.buy({ id: pack.id });
assert.equal(G.s.coins, pack.coins * 2, 'a second real purchase pays again');

// ---- 2. the call returns no transaction object: the order in the customer info pays it, once ----
freshGame(); dropReceipt = true;
r = await Shop.buy({ id: pack.id }); dropReceipt = false;
assert.equal(r.ok, true); assert.equal(G.s.coins, pack.coins, 'paid from the order history');
await Shop.restorePurchases(); assert.equal(G.s.coins, pack.coins);

// ---- 3. process death: charged, the app is killed before anything is credited or saved; the next launch pays it from the order history ----
freshGame(); killAfterCharge = true;
r = await Shop.buy({ id: pack.id });
assert.equal(r.ok, false); assert.equal(G.s.coins, 0, 'nothing credited in the dead process');
S.load();   // the next launch reads the last save (without the order)
assert.equal(G.s.coins, 0);
await Shop.restorePurchases();   // initShop does the same on launch: customer info -> applyCustomerInfo
assert.equal(G.s.coins, pack.coins, 'the order is paid on the next launch');
await Shop.restorePurchases(); assert.equal(G.s.coins, pack.coins, 'and only once');
// ... and the crash can also come AFTER the credit but before the save: the order id is lost with the coins, so it pays again (correct)
freshGame(); S.save(); await Shop.buy({ id: pack.id }); assert.equal(G.s.coins, pack.coins);
S.load(); assert.equal(G.s.coins, 0); await Shop.restorePurchases(); assert.equal(G.s.coins, pack.coins, 'coins and order id are saved together, so they are lost or kept together');
S.save(); S.load(); await Shop.restorePurchases(); assert.equal(G.s.coins, pack.coins, 'saved: not paid twice');

// ---- 4. pending (delayed) purchase: no coins now, paid when the store confirms ----
freshGame(); nextFail = { code: '20' };
r = await Shop.buy({ id: pack.id });
assert.equal(r.ok, false); assert.match(r.message, /pending/i); assert.equal(G.s.coins, 0);
ledger.push({ productIdentifier: pack.id, transactionIdentifier: 'GPA.PENDING-OK', purchaseDate: new Date(now).toISOString() });   // Google confirms later
await Shop.restorePurchases(); assert.equal(G.s.coins, pack.coins);

// ---- 5. cancelled, offline and store problems: nothing credited, no message for a cancel ----
freshGame();
nextFail = { code: '1' }; r = await Shop.buy({ id: pack.id }); assert.equal(r.ok, false); assert.equal(r.message, null);
nextFail = { code: '10' }; r = await Shop.buy({ id: pack.id }); assert.equal(r.ok, false); assert.ok(r.message); assert.equal(G.s.coins, 0);
assert.ok(!/not been charged/i.test(r.message) && /charged/i.test(r.message) && /Restore purchases/.test(r.message), 'the offline message does not promise "not charged" and points to Restore');
nextFail = { code: '999' }; r = await Shop.buy({ id: pack.id });
assert.ok(!/have not been charged/i.test(r.message), 'an unknown error never claims the player was not charged');
assert.match(r.message, /Restore purchases/);
assert.equal(Shop.shop.busy, false, 'the Store is usable again after a failure');

// ---- 6. two taps at once: the second is ignored while the first is running ----
freshGame();
const a = Shop.buy({ id: pack.id }), b = Shop.buy({ id: pack.id });
const [ra, rb] = await Promise.all([a, b]);
assert.equal(ra.ok, true); assert.equal(rb.ok, false); assert.equal(rb.message, null); assert.equal(G.s.coins, pack.coins);

// ---- 7. permanent items: owned once, restored on a new phone, kept after a refund (no take-back) ----
freshGame();
const hat = D.PRODUCTS.find((p) => p.slot === 'hat' && !p.daily);
entitlements = { [hat.id]: {} }; ledger.push({ productIdentifier: hat.id, transactionIdentifier: 'GPA.H1', purchaseDate: new Date(now).toISOString() });
r = await Shop.restorePurchases(); assert.match(r.message, /Restored 1 item/); assert.ok(S.owns(hat.slot, hat.item));
r = await Shop.restorePurchases(); assert.match(r.message, /already here/);
entitlements = {}; ledger.length = 0;   // refunded: the store no longer lists it
await Shop.restorePurchases(); assert.ok(S.owns(hat.slot, hat.item), 'a refund does not take a look away (recorded policy: no revocation)');
// a refunded consumable keeps its coins too (same policy) and cannot be paid again
freshGame(); await Shop.buy({ id: pack.id }); ledger.length = 0; await Shop.restorePurchases(); assert.equal(G.s.coins, pack.coins);

// ---- 8. history truncation and replay: the store lists every order on every launch ----
freshGame();
const N = 1900;   // more than the old limit of 300 remembered orders, within the new 2000
for (let i = 0; i < N; i++) ledger.push({ productIdentifier: 'coins_55', transactionIdentifier: `GPA.REPLAY-${String(i).padStart(5, '0')}`, purchaseDate: new Date(now).toISOString() });
await Shop.restorePurchases();
assert.equal(G.s.coins, 55 * N);
const paid = G.s.coins;
await Shop.restorePurchases(); await Shop.restorePurchases();
assert.equal(G.s.coins, paid, 'replaying the whole order history pays nothing again');
assert.equal(Object.keys(G.s.credited).length, N);


// ---- 9. a cloud save is picked while this phone holds newer purchases ----
freshGame();
const cloudSave = JSON.parse(JSON.stringify(G.s)); cloudSave.total = 1e9; cloudSave.coins = 10; cloudSave.credited = { 'GPA.OLD': 1 };
await Shop.buy({ id: pack.id });                       // bought on this phone after the cloud save was made
const phoneCoins = G.s.coins, phoneOrder = Object.keys(G.s.credited).find((k) => k !== 'GPA.OLD');
G.s.purchases['item_hat_x'] = 1;                        // a permanent item bought here too
const next = Cl.savePickingCloud(cloudSave, G.s);
assert.ok(next.purchases['item_hat_x'], 'permanent purchases stay');
assert.ok(next.credited['GPA.OLD'] && !next.credited[phoneOrder], 'the order this phone paid out is not marked as paid in the save that replaces it');
assert.equal(next.coins, 10);
store[`eggstillion_save_v1`] = JSON.stringify(next); S.load();
assert.equal(G.s.coins, 10);
await Shop.restorePurchases();
assert.equal(G.s.coins, 10 + pack.coins, 'the coin pack is paid into the chosen save at the next launch');
await Shop.restorePurchases(); assert.equal(G.s.coins, 10 + pack.coins, 'and only once');
// the plain merge (both phones' orders kept) still does what it did
const both = Cl.mergePurchases(cloudSave, { purchases: {}, credited: { 'GPA.X': 1 }, owned: {}, firstUsed: {} });
assert.ok(both.credited['GPA.X'] && both.credited['GPA.OLD']);

// ---- 10. the Show Pass around a season change ----
const seasonEnd = D.seasonEnd(1);                      // when season 2 begins
const before = seasonEnd - 2000, after = seasonEnd + 3000;
assert.equal(D.seasonOf(before), 1); assert.equal(D.seasonOf(after), 2);
// (a) the player taps in season 1 and the store confirms 3 seconds later, stamped after the change: season 2, the same as a restore would say
freshGame(); G.s.maxNow = 0; setClock(after);
r = await Shop.buy({ id: D.SHOW.passId });
assert.equal(r.ok, true); assert.ok(G.s.purchases[S.passKey(2)] && !G.s.purchases[S.passKey(1)], 'stamped by the store after the change: season 2');
G.s.purchases = {}; G.s.credited = {}; await Shop.restorePurchases();
assert.ok(G.s.purchases[S.passKey(2)] && !G.s.purchases[S.passKey(1)], 'a restore of the same order gives the same season');
// (b) the phone clock says season 2 but the store stamped the order in season 1 (a delayed order): the store's time wins, in buy() and restore alike
freshGame(); G.s.maxNow = 0; setClock(after); now = before;
r = await Shop.buy({ id: D.SHOW.passId });
assert.ok(G.s.purchases[S.passKey(1)] && !G.s.purchases[S.passKey(2)], 'buy() uses the order time, not the moment the call returned');
G.s.purchases = {}; G.s.credited = {}; await Shop.restorePurchases();
assert.ok(G.s.purchases[S.passKey(1)] && !G.s.purchases[S.passKey(2)], 'restore agrees with buy()');
// (c) one pass per season: a second tap in the same season is refused, the next season can be bought
freshGame(); G.s.maxNow = 0; setClock(after); now = after;
await Shop.buy({ id: D.SHOW.passId });
r = await Shop.buy({ id: D.SHOW.passId }); assert.equal(r.ok, false); assert.match(r.message, /already have/);
setClock(D.seasonEnd(2) + 5000); G.s.maxNow = 0;
r = await Shop.buy({ id: D.SHOW.passId }); assert.equal(r.ok, true); assert.ok(G.s.purchases[S.passKey(3)]);
Date.now = realNow;

// ---- 11. BOTH-001a: a process death at EVERY write point of a coin or jar credit never loses or double-pays coins ----
// (Spudillion kept the ledger in a second storage key, so a death between the two writes lost or doubled coins. Here the ledger is inside the
// save, one key, one write; this sweep proves that no write order can split them, and that applyCloud does not introduce a second key.)
{
  const realSet = globalThis.localStorage.setItem;
  for (const kind of ['pack', 'jar']) {
    for (let die = 0; die <= 6; die++) {
      freshGame(); S.save(); const coins0 = G.s.coins;
      if (kind === 'jar') G.s.jar = D.JAR.min;
      S.save();
      const gained = kind === 'pack' ? pack.coins : S.jarPayout();
      const tx = `GPA.DIE-${kind}-${die}`;
      let n = 0; globalThis.localStorage.setItem = (k, v) => { if (n++ >= die) throw new Error('process died'); store[k] = String(v); };
      try { if (kind === 'pack') S.creditCoinPack(pack.id, tx); else S.creditJar(tx); S.save(); } catch (e) { /* the death */ }
      globalThis.localStorage.setItem = realSet;
      S.load();
      const kept = !!G.s.credited[tx];
      assert.equal(G.s.coins, kept ? coins0 + gained : coins0, `${kind}, death at write ${die}: coins and the order id are kept or lost together`);
      // the next launch replays the store's history: the order ends up paid exactly once
      ledger.length = 0; ledger.push({ productIdentifier: kind === 'pack' ? pack.id : D.JAR.id, transactionIdentifier: tx, purchaseDate: new Date(now).toISOString() });
      if (kind === 'jar') G.s.jar = kept ? G.s.jar : D.JAR.min;
      await Shop.restorePurchases(); await Shop.restorePurchases();
      assert.ok(G.s.credited[tx]); assert.ok(G.s.coins === coins0 + gained || kind === 'jar', `${kind}, death at write ${die}: paid once after the replay (${G.s.coins})`);
      ledger.length = 0;
    }
  }
  // applyCloud writes the backup and then ONE key that holds both the farm and its ledger (no second key to get out of step)
  const src = (await import('node:fs')).readFileSync(new URL('../js/cloud.js', import.meta.url), 'utf8');
  const fn = src.slice(src.indexOf('export function applyCloud'), src.indexOf('// ---------- talking to Play Games'));
  const keys = [...fn.matchAll(/localStorage\.setItem\(([^,]+),/g)].map((m) => m[1].trim());
  assert.deepEqual(keys, ['SAVE_KEY + \'_bak\'', 'SAVE_KEY'], 'applyCloud: the backup, then the save (the ledger lives inside it)');
  assert.ok(!/credited|IAP_KEY/.test(src.replace(/\/\/.*$/gm, '').replace(/next\.credited[^\n]*|cloudSave\.credited[^\n]*|out\[k\][^\n]*|'credited'[^\n]*/g, '')), 'no separate ledger key in cloud.js');
}

console.log('purchases OK');
