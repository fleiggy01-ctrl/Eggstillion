// Release guard: refuses to build a store release that still carries test or empty keys.
// Used by tools/build-www.mjs and tools/build.mjs when RELEASE=1 is set.
//   RELEASE=1 RELEASE_PLATFORM=ios node tools/build-www.mjs      (npm run ios:release)
// RELEASE_PLATFORM: 'ios' checks the iOS keys and ios/App/App/Info.plist; 'android' checks the Android keys.
// Without RELEASE=1 nothing is checked. Without RELEASE_PLATFORM only the shared ADS_TESTING flag is checked
// (so the Android scripts keep working exactly as before).
import { readFileSync } from 'node:fs';
const root = new URL('../', import.meta.url);
export function releaseProblems(platform = process.env.RELEASE_PLATFORM || '') {
  const shop = readFileSync(new URL('js/shop.js', root), 'utf8');
  const val = (name) => { const m = shop.match(new RegExp(`export const ${name} = '([^']*)'`)); return m ? m[1] : null; };
  const bad = [];
  if (/export const ADS_TESTING = true/.test(shop)) bad.push('ADS_TESTING is true in js/shop.js (Google test ads)');
  const check = (name, prefix) => {
    const v = val(name);
    if (v === null) bad.push(`${name} not found in js/shop.js`);
    else if (!v) bad.push(`${name} is empty in js/shop.js`);
    else if (/^test_/.test(v)) bad.push(`${name} is a RevenueCat test key (test_...)`);
    else if (prefix && !v.startsWith(prefix)) bad.push(`${name} should start with ${prefix}`);
  };
  const unit = (name) => {
    const v = val(name);
    if (!v) bad.push(`${name} is empty in js/shop.js`);
    else if (v.includes('3940256099942544')) bad.push(`${name} is Google's sample ad unit`);
  };
  if (platform === 'ios') {
    check('REVENUECAT_API_KEY_IOS', 'appl_');
    unit('ADMOB_REWARDED_UNIT_IOS');
    const plist = readFileSync(new URL('ios/App/App/Info.plist', root), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const app = (plist.match(/<key>GADApplicationIdentifier<\/key>\s*<string>([^<]*)<\/string>/) || [])[1] || '';
    if (!app || app.includes('3940256099942544')) bad.push('GADApplicationIdentifier in ios/App/App/Info.plist is empty or Google\'s sample app id');
    if (/NSUserTrackingUsageDescription/.test(plist)) bad.push('Info.plist has NSUserTrackingUsageDescription: ads must stay non-personalised, no tracking');
  } else if (platform === 'android') {
    check('REVENUECAT_API_KEY', 'goog_');
    unit('ADMOB_REWARDED_UNIT');
  }
  return bad;
}
export function guardRelease() {
  if (process.env.RELEASE !== '1') return;
  const bad = releaseProblems();
  if (bad.length) { console.error('RELEASE=1: refusing to build:\n  - ' + bad.join('\n  - ')); process.exit(1); }
}
