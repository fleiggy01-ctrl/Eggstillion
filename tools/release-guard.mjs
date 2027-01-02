// Release guard: refuses to build a store release that still carries test, sample or empty configuration.
// It fails closed: anything it cannot find or cannot read counts as a problem.
//
//   RELEASE=1 RELEASE_PLATFORM=android node tools/build-www.mjs     (npm run android:release, and android.yml on tags / manual runs)
//   RELEASE=1 RELEASE_PLATFORM=ios node tools/build-www.mjs         (npm run ios:release)
//   node tools/release-guard.mjs android                            (check only, exit 1 on any problem)
//
// Without RELEASE=1 nothing is checked, so development and debug builds keep working with test ads and empty keys.
// With RELEASE=1 the platform is required ('android' or 'ios'); a missing platform is itself a problem.
//
// Android checks: ADS_TESTING is literally false; the RevenueCat key is a production goog_ key (not test_, not a secret sk_ key);
// the rewarded ad unit and the manifest AdMob app id are real (not empty, not Google's sample ids); capacitor.config.json has no
// dev server and no WebView debugging; the applicationId is the expected one; android/version.properties holds a versionCode
// above the last one released (see RELEASE_CHECKLIST in docs/prelaunch).
// iOS checks: the same keys for iOS and ios/App/App/Info.plist (sample app id, tracking prompt).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const defaultRoot = new URL('../', import.meta.url);
export const APPLICATION_ID = 'com.bustedpluggerstudios.eggstillion';
const SAMPLE = '3940256099942544';   // Google's sample AdMob publisher id (in every sample app id and unit id)
const MAX_VERSION_CODE = 2100000000;   // Google Play's upper limit

const read = (root, rel) => { try { return readFileSync(new URL(rel, root), 'utf8'); } catch (e) { return null; } };

// android/version.properties: `key=value` lines, `#` comments
export function parseProps(text) {
  const out = {};
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z][\w.]*)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#')) out[m[1]] = m[2];
  }
  return out;
}

// Problems with the Android version numbers (empty list when fine)
export function versionProblems(propsText) {
  const bad = [];
  if (propsText === null || propsText === undefined) return ['android/version.properties is missing'];
  const p = parseProps(propsText);
  const int = (v) => (/^\d+$/.test(String(v)) ? Number(v) : NaN);
  const code = int(p.versionCode), last = int(p.lastReleasedVersionCode);
  if (!Number.isInteger(code) || code < 1 || code > MAX_VERSION_CODE) bad.push('versionCode in android/version.properties must be a whole number from 1 to 2100000000');
  if (!Number.isInteger(last)) bad.push('lastReleasedVersionCode in android/version.properties must be a whole number (0 before the first upload)');
  if (Number.isInteger(code) && Number.isInteger(last) && code <= last) bad.push(`versionCode ${code} is not above the last released versionCode ${last}: Google Play rejects it. Raise versionCode in android/version.properties`);
  if (!/^\d+\.\d+\.\d+$/.test(p.versionName || '')) bad.push('versionName in android/version.properties must look like 1.0.0');
  return bad;
}

export function releaseProblems(platform = process.env.RELEASE_PLATFORM || '', root = defaultRoot) {
  const bad = [];
  if (platform !== 'android' && platform !== 'ios') {
    bad.push(`RELEASE_PLATFORM must be 'android' or 'ios' (got '${platform}'): a release build has to say which store it is for`);
    return bad;
  }
  const shop = read(root, 'js/shop.js');
  if (shop === null) return ['js/shop.js could not be read'];
  const val = (name) => { const m = shop.match(new RegExp(`export const ${name}\\s*=\\s*'([^']*)'`)); return m ? m[1] : null; };
  if (!/export const ADS_TESTING\s*=\s*false\s*;/.test(shop)) bad.push('ADS_TESTING must be exactly `export const ADS_TESTING = false;` in js/shop.js (it is true, missing or changed: Google test ads)');
  const check = (name, prefix) => {
    const v = val(name);
    if (v === null) bad.push(`${name} not found in js/shop.js`);
    else if (!v) bad.push(`${name} is empty in js/shop.js`);
    else if (/^test_/.test(v)) bad.push(`${name} is a RevenueCat test key (test_...)`);
    else if (/^sk_/.test(v)) bad.push(`${name} is a RevenueCat SECRET key (sk_...): it must never be in the app`);
    else if (!v.startsWith(prefix)) bad.push(`${name} should start with ${prefix}`);
  };
  const unit = (name) => {
    const v = val(name);
    if (v === null) bad.push(`${name} not found in js/shop.js`);
    else if (!v) bad.push(`${name} is empty in js/shop.js`);
    else if (v.includes(SAMPLE)) bad.push(`${name} is Google's sample ad unit`);
    else if (!/^ca-app-pub-\d+\/\d+$/.test(v)) bad.push(`${name} is not an AdMob ad unit id (ca-app-pub-XXXX/YYYY)`);
  };
  if (platform === 'ios') {
    check('REVENUECAT_API_KEY_IOS', 'appl_');
    unit('ADMOB_REWARDED_UNIT_IOS');
    const raw = read(root, 'ios/App/App/Info.plist');
    if (raw === null) bad.push('ios/App/App/Info.plist could not be read');
    else {
      const plist = raw.replace(/<!--[\s\S]*?-->/g, '');
      const app = (plist.match(/<key>GADApplicationIdentifier<\/key>\s*<string>([^<]*)<\/string>/) || [])[1] || '';
      if (!app || app.includes(SAMPLE)) bad.push('GADApplicationIdentifier in ios/App/App/Info.plist is empty or Google\'s sample app id');
      if (/NSUserTrackingUsageDescription/.test(plist)) bad.push('Info.plist has NSUserTrackingUsageDescription: ads must stay non-personalised, no tracking');
    }
  } else {
    check('REVENUECAT_API_KEY', 'goog_');
    unit('ADMOB_REWARDED_UNIT');
    const man = read(root, 'android/app/src/main/AndroidManifest.xml');
    if (man === null) bad.push('android/app/src/main/AndroidManifest.xml could not be read');
    else {
      const xml = man.replace(/<!--[\s\S]*?-->/g, '');
      const app = (xml.match(/com\.google\.android\.gms\.ads\.APPLICATION_ID"\s+android:value="([^"]*)"/) || [])[1] || '';
      if (!app) bad.push('the AdMob APPLICATION_ID meta-data is missing from AndroidManifest.xml');
      else if (app.includes(SAMPLE)) bad.push('the AdMob APPLICATION_ID in AndroidManifest.xml is Google\'s sample app id');
      else if (!/^ca-app-pub-\d+~\d+$/.test(app)) bad.push('the AdMob APPLICATION_ID in AndroidManifest.xml is not an AdMob app id (ca-app-pub-XXXX~YYYY)');
    }
    const cfgText = read(root, 'capacitor.config.json');
    let cfg = null;
    try { cfg = JSON.parse(cfgText); } catch (e) { /* reported below */ }
    if (!cfg) bad.push('capacitor.config.json is missing or not valid JSON');
    else {
      if (cfg.appId !== APPLICATION_ID) bad.push(`capacitor.config.json appId is '${cfg.appId}', expected ${APPLICATION_ID}`);
      if (cfg.server && (cfg.server.url || cfg.server.cleartext)) bad.push('capacitor.config.json has a server.url or cleartext setting (a dev server): remove it for a release');
      if (cfg.android && cfg.android.webContentsDebuggingEnabled) bad.push('capacitor.config.json turns WebView debugging on');
    }
    const gradle = read(root, 'android/app/build.gradle');
    const id = gradle && (gradle.match(/applicationId\s+"([^"]+)"/) || [])[1];
    if (id !== APPLICATION_ID) bad.push(`applicationId in android/app/build.gradle is '${id}', expected ${APPLICATION_ID}`);
    bad.push(...versionProblems(read(root, 'android/version.properties')));
  }
  return bad;
}

export function guardRelease() {
  if (process.env.RELEASE !== '1') return;
  const bad = releaseProblems();
  if (bad.length) { console.error('RELEASE=1: refusing to build:\n  - ' + bad.join('\n  - ')); process.exit(1); }
}

// Command line: node tools/release-guard.mjs android|ios
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const bad = releaseProblems(process.argv[2] || '');
  if (bad.length) { console.error('Release guard: refusing:\n  - ' + bad.join('\n  - ')); process.exit(1); }
  console.log(`Release guard (${process.argv[2]}): OK`);
}
