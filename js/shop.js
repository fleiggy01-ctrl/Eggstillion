// In-app purchases for cosmetics, through RevenueCat (Google Play Billing on Android, the App Store on iOS).
// In a plain browser nothing is for sale: the Store shows the items and explains that purchases happen
// in the app. Nothing here can unlock an item without the store confirming the payment.
//
// Setup: in the Play Console and RevenueCat create each outfit in PRODUCTS (js/data.js) as a NON-CONSUMABLE
// (ids like `item_hat_crown`) and each skill coin pack in COIN_PACKS as a CONSUMABLE (ids like `coins_100`, plus a
// `coins_100_first` product at 10% off for the first purchase of each pack: see MONETIZATION.md),
// then paste the RevenueCat public SDK key below.
//
// Privacy: anonymous App User ID only (never logIn), no customer attributes, no device identifiers.
import { PRODUCTS, BUNDLES, SEASON_PACKS, seasonOnSale, COIN_PACKS, firstId, priceText, STARTER, JAR, PRO, dailyOnSale, SHOW, seasonOf } from './data.js';
import { isIOS, platform } from './native.js';
import { G, grantProduct, creditCoinPack, firstOfferAvailable, adsLeftToday, creditAdReward, grantStarter, ownsStarter, creditJar, jarReady, ownsPro, grantPro, owns, creditShowPass, ownsPass } from './state.js';

export const REVENUECAT_API_KEY = '';   // Android (goog_...). Empty until the app is configured: the Store then stays read-only
export const REVENUECAT_API_KEY_IOS = '';   // iOS (appl_...): RevenueCat > the iOS app > API keys. See IOS.md
// AdMob rewarded ad unit for Eggstillion (create it in AdMob, see MONETIZATION.md). Empty keeps ads switched off.
// While ADS_TESTING is true, Google's test ads are used. Set it to false for release.
export const ADMOB_REWARDED_UNIT = '';
export const ADMOB_REWARDED_UNIT_IOS = '';   // the iOS rewarded unit (its own AdMob iOS app). Empty keeps ads off on iOS
export const ADS_TESTING = true;
// Release builds (RELEASE=1, tools/release-guard.mjs) refuse test or empty values of the keys for the platform being built.
const revenueCatKey = () => (platform() === 'ios' ? REVENUECAT_API_KEY_IOS : REVENUECAT_API_KEY);
const adUnit = () => (platform() === 'ios' ? ADMOB_REWARDED_UNIT_IOS : ADMOB_REWARDED_UNIT);
// Where the store is named to players: the same English text on Android as before
export const storeOnlyInApp = () => (isIOS() ? 'Purchases are available in the iPhone app.' : 'Purchases are available in the Android app.');
export const adsOnlyInApp = () => (isIOS() ? 'Ads are available in the iPhone app.' : 'Ads are available in the Android app.');
export const storeFootNote = () => (shop.available
  ? (isIOS() ? 'Purchases go through the App Store. Tap Restore purchases on a new phone.' : 'Purchases go through Google Play. Tap Restore purchases on a new phone.')
  : (isIOS() ? 'Purchases are available in the iPhone app. You can look at everything here.' : 'Purchases are available in the Android app. You can look at everything here.'));

const P = () => (window.Capacitor && window.Capacitor.Plugins) || {};
const listeners = new Set();
export const onShopChange = (fn) => listeners.add(fn);
const changed = () => listeners.forEach((fn) => { try { fn(); } catch (e) { /* ignore */ } });

export const shop = { available: false, products: new Map(), busy: false, adReady: false, adBusy: false, consentOk: false };
const ITEM_IDS = [...PRODUCTS.map((p) => p.id), ...BUNDLES.map((p) => p.id)];   // non-consumables, restored from the store
const PACK_IDS = COIN_PACKS.flatMap((p) => [p.id, firstId(p.id)]);
const IDS = [...ITEM_IDS, ...PACK_IDS, STARTER.id, JAR.id, PRO.id, SHOW.passId];

// RevenueCat error codes; native rejections carry them as strings.
const ERR = { CANCELLED: '1', STORE_PROBLEM: '2', NOT_ALLOWED: '3', UNAVAILABLE: '5', ALREADY_OWNED: '6', NETWORK: '10', PENDING: '20', CONFIG: '23' };
const errCode = (e) => String((e && (e.code ?? (e.data && e.data.code))) ?? '');
export function purchaseErrorMessage(e) {
  switch (errCode(e)) {
    case ERR.CANCELLED: return null;   // the player backed out: say nothing
    case ERR.PENDING: return isIOS() ? 'Payment pending. Your item arrives as soon as the App Store confirms it.' : 'Payment pending. Your item arrives as soon as Google Play confirms it.';
    case ERR.NETWORK: return 'No connection. If you were charged, your purchase arrives when you are back online. Tap Restore purchases to check.';
    case ERR.NOT_ALLOWED: return 'Purchases are turned off on this device or account.';
    case ERR.UNAVAILABLE: return 'That item is not available right now.';
    case ERR.ALREADY_OWNED: return 'You already own this. Tap Restore purchases to bring it back.';
    case ERR.STORE_PROBLEM: return isIOS() ? 'The App Store had a problem. Please try again in a moment.' : 'Google Play had a problem. Please try again in a moment.';
    case ERR.CONFIG: return 'The Store is not set up yet.';
    default: return 'Something went wrong. If you were charged, your purchase arrives soon. Tap Restore purchases to check.';
  }
}

// Items the store reports as owned (entitlement or transaction with the same product id).
function applyCustomerInfo(info) {
  if (!info) return 0;
  const ids = new Set(Object.keys((info.entitlements && info.entitlements.active) || {}));
  for (const tx of Array.isArray(info.nonSubscriptionTransactions) ? info.nonSubscriptionTransactions : []) ids.add(tx.productIdentifier);
  let n = 0;
  for (const id of ids) if (ITEM_IDS.includes(id) && !G.s.purchases[id] && grantProduct(id)) n++;
  if (ids.has(STARTER.id) && !ownsStarter() && grantStarter()) n++;
  if (ids.has(PRO.id) && !ownsPro() && grantPro()) n++;
  // Coin packs are consumables: each store transaction pays out exactly once.
  for (const tx of Array.isArray(info.nonSubscriptionTransactions) ? info.nonSubscriptionTransactions : []) {
    if (PACK_IDS.includes(tx.productIdentifier) && creditCoinPack(tx.productIdentifier, tx.transactionIdentifier)) n++;
    if (tx.productIdentifier === JAR.id && creditJar(tx.transactionIdentifier)) n++;
    // the Show Pass is a consumable: each order pays the season it was bought in, once
    if (tx.productIdentifier === SHOW.passId && creditShowPass(tx.transactionIdentifier, Date.parse(tx.purchaseDate) || Date.now())) n++;
  }
  return n;
}

export async function initShop() {
  const { Purchases } = P();
  if (!Purchases || !revenueCatKey()) return;
  try {
    await Purchases.configure({ apiKey: revenueCatKey(), appUserID: null, diagnosticsEnabled: false, adTrackingEnabled: false, deviceIdentifierCollectionMode: 'MANUAL_ONLY' });
    await Purchases.addCustomerInfoUpdateListener((info) => { applyCustomerInfo(info); changed(); });
    const { products } = await Purchases.getProducts({ productIdentifiers: IDS, type: 'NON_SUBSCRIPTION' });
    shop.products = new Map((products || []).map((p) => [p.identifier, p]));
    const { customerInfo } = await Purchases.getCustomerInfo();
    applyCustomerInfo(customerInfo);
    shop.available = true;
  } catch (e) {
    shop.available = false;   // offline or misconfigured: the Store says so; the game is unaffected
  }
  changed();
}

// Localized price from the store, or the list price as a fallback.
export const priceOf = (item) => { const id = item.product || item.id; return (shop.products.get(id) && shop.products.get(id).priceString) || priceText(item.price); };

// The product to sell for a coin pack right now: the 10%-off one until the pack has been bought once.
export function packOffer(pack) {
  const discounted = firstOfferAvailable(pack) && (!shop.available || shop.products.has(firstId(pack.id)));
  return discounted ? { id: firstId(pack.id), price: pack.first, discounted: true } : { id: pack.id, price: pack.price, discounted: false };
}

// Returns { ok, message }. Grants the item or coins only after the store confirms the purchase.
// `thing` is an outfit from ITEMS (has .product) or a coin pack from COIN_PACKS.
export async function buy(thing) {
  const { Purchases } = P();
  const id = thing.product || thing.id;
  if (!Purchases || !shop.available) return { ok: false, message: storeOnlyInApp() };
  const product = shop.products.get(id);
  if (!product) return { ok: false, message: purchaseErrorMessage({ code: ERR.UNAVAILABLE }) };
  if (id === JAR.id && !jarReady()) return { ok: false, message: `The Egg Jar opens once it holds ${JAR.min} skill coins.` };
  // a daily look can only be bought on its day (and never twice)
  const prod = PRODUCTS.find((p) => p.id === id);
  if (prod && prod.daily && !dailyOnSale(id, Date.now(), (pid) => { const q = PRODUCTS.find((x) => x.id === pid); return !!q && owns(q.slot, q.item); })) return { ok: false, message: 'That offer has ended. Have a look at what is in the Store today.' };
  // a seasonal pack only while it is on sale
  const pack = SEASON_PACKS.find((x) => x.id === id);
  if (pack && !seasonOnSale(pack)) return { ok: false, message: 'That seasonal pack is not on sale right now.' };
  if (id === SHOW.passId && ownsPass(seasonOf(Date.now()))) return { ok: false, message: 'You already have the Show Pass for this season.' };
  if (shop.busy) return { ok: false, message: null };
  shop.busy = true; changed();
  try {
    const res = await Purchases.purchaseStoreProduct({ product });
    const txId = res.transaction && res.transaction.transactionIdentifier;
    if (PACK_IDS.includes(id)) { if (txId) creditCoinPack(id, txId); }
    else if (id === JAR.id) { if (txId) res.jarCoins = creditJar(txId); }
    else if (id === SHOW.passId) { if (txId) creditShowPass(txId, Date.parse(res.transaction.purchaseDate) || Date.now()); }   // the store's purchase time, as in a restore, so a purchase around the season change counts for the same season either way
    else if (id === STARTER.id) grantStarter();
    else if (id === PRO.id) grantPro();
    else grantProduct(id);
    applyCustomerInfo(res.customerInfo);
    return { ok: true, message: null, jarCoins: res.jarCoins || 0 };
  } catch (e) {
    return { ok: false, message: purchaseErrorMessage(e) };
  } finally {
    shop.busy = false; changed();
  }
}

export async function restorePurchases() {
  const { Purchases } = P();
  if (!Purchases || !shop.available) return { ok: false, message: storeOnlyInApp() };
  if (shop.busy) return { ok: false, message: null };
  shop.busy = true; changed();
  try {
    const { customerInfo } = await Purchases.restorePurchases();
    const n = applyCustomerInfo(customerInfo);
    return { ok: true, message: n > 0 ? `Restored ${n} item${n === 1 ? '' : 's'}.` : 'Everything you own is already here.' };
  } catch (e) {
    return { ok: false, message: purchaseErrorMessage(e) || 'Restore was cancelled.' };
  } finally {
    shop.busy = false; changed();
  }
}

// ---------- rewarded ads ----------
// Privacy choices (keep these when changing this file): ads are non-personalised (npa), Google's consent form is
// shown where the law requires it, and an ad only ever plays after the player taps "Watch an ad".
export const adsEnabled = () => ownsPro() || !!(P().AdMob && adUnit());

export async function initAds() {
  const { AdMob } = P();
  if (!AdMob || !adUnit()) return;
  try {
    await AdMob.initialize({ initializeForTesting: ADS_TESTING });
    let info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: false });
    if (info && info.isConsentFormAvailable && info.status === 'REQUIRED') info = await AdMob.showConsentForm();
    shop.consentOk = !!(info && info.canRequestAds);
    if (shop.consentOk) await loadAd();
  } catch (e) {
    shop.consentOk = false;
  }
  changed();
}
async function loadAd() {
  const { AdMob } = P();
  if (!AdMob || shop.adReady) return;
  try {
    await AdMob.prepareRewardVideoAd({ adId: adUnit(), isTesting: ADS_TESTING, npa: true });
    shop.adReady = true;
  } catch (e) {
    shop.adReady = false;
  }
  changed();
}

// Only ever called from the player's tap on "Watch". kind: 'coins', 'boost' or 'double' (with the welcome-back
// summary `off`). Returns { ok, got?, message? }.
export async function watchAd(kind = 'coins', off = null) {
  // Pro Farmer: the reward straight away, no ad (it still counts towards the daily limit)
  if (ownsPro()) {
    if (adsLeftToday() <= 0) return { ok: false, message: 'That is all the ad rewards for today. Come back tomorrow!' };
    const got = creditAdReward(kind, off);
    return { ok: got > 0, got, coins: kind === 'coins' ? got : 0, pro: true };
  }
  const { AdMob } = P();
  if (!AdMob || !adUnit()) return { ok: false, message: adsOnlyInApp() };
  if (adsLeftToday() <= 0) return { ok: false, message: 'That is all the ads for today. Come back tomorrow!' };
  if (!shop.consentOk) return { ok: false, message: 'Ads are not available right now.' };
  if (!shop.adReady) { await loadAd(); if (!shop.adReady) return { ok: false, message: 'No ad is ready yet. Try again in a moment.' }; }
  if (shop.adBusy) return { ok: false, message: null };
  shop.adBusy = true; changed();
  try {
    const reward = await AdMob.showRewardVideoAd();
    shop.adReady = false;
    if (!reward) return { ok: false, message: 'Watch the whole ad to get the reward.' };
    const got = creditAdReward(kind, off);
    return { ok: got > 0, got, coins: kind === 'coins' ? got : 0 };
  } catch (e) {
    shop.adReady = false;
    // the AdMob plugin rejects (REWARDED_AD_CANCELLED) when the player closes the ad before the end
    if (/cancel/i.test(String((e && (e.code || e.message)) || e))) return { ok: false, message: 'Watch the whole ad to get the reward.' };
    return { ok: false, message: 'The ad could not play. Try again in a moment.' };
  } finally {
    shop.adBusy = false; changed();
    loadAd();   // get the next one ready
  }
}

// The random RevenueCat ID for this copy of the game, for support emails (e.g. data deletion).
export async function supportId() {
  const { Purchases } = P();
  if (!Purchases || !shop.available) return null;
  try { const r = await Purchases.getAppUserID(); return (r && r.appUserID) || null; } catch (e) { return null; }
}

// Google's privacy options form, for players who want to change their ad consent.
export async function adPrivacyOptions() {
  const { AdMob } = P();
  if (!AdMob) return false;
  try { await AdMob.showPrivacyOptionsForm(); return true; } catch (e) { return false; }
}
