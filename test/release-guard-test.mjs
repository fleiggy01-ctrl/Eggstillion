// The release guard fails closed on test, empty or sample configuration, and the Android workflow runs it (with RELEASE=1) on every
// release path. Usage: node test/release-guard-test.mjs   (prints "release guard OK")
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { releaseProblems, versionProblems, parseProps } from '../tools/release-guard.mjs';

const real = fileURLToPath(new URL('../', import.meta.url));

// ---- a fixture project with every file the guard reads ----
const GOOD_SHOP = `export const REVENUECAT_API_KEY = 'goog_AbCdEf123456';
export const REVENUECAT_API_KEY_IOS = 'appl_AbCdEf123456';
export const ADMOB_REWARDED_UNIT = 'ca-app-pub-1234567890123456/1234567890';
export const ADMOB_REWARDED_UNIT_IOS = 'ca-app-pub-1234567890123456/0987654321';
export const ADS_TESTING = false;
`;
const GOOD_MANIFEST = `<manifest><application><!-- sample 3940256099942544 in a comment is ignored -->
<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="ca-app-pub-1234567890123456~1234567890" /></application></manifest>`;
const GOOD = {
  'js/shop.js': GOOD_SHOP,
  'android/app/src/main/AndroidManifest.xml': GOOD_MANIFEST,
  'capacitor.config.json': JSON.stringify({ appId: 'com.bustedpluggerstudios.eggstillion', android: { webContentsDebuggingEnabled: false } }),
  'android/app/build.gradle': 'defaultConfig {\n applicationId "com.bustedpluggerstudios.eggstillion"\n}',
  'android/version.properties': 'versionCode=5\nversionName=1.0.4\nlastReleasedVersionCode=4\n',
  'ios/App/App/Info.plist': '<plist><dict><key>GADApplicationIdentifier</key><string>ca-app-pub-1234567890123456~5555555555</string></dict></plist>',
};
function project(files) {
  const dir = mkdtempSync(join(tmpdir(), 'egg-guard-'));
  for (const [rel, text] of Object.entries({ ...GOOD, ...files })) {
    if (text === null) continue;
    const f = join(dir, rel); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, text);
  }
  return pathToFileURL(dir + '/');
}
const problems = (platform, files = {}) => releaseProblems(platform, project(files));
const has = (list, re) => assert.ok(list.some((m) => re.test(m)), `expected a problem matching ${re}, got: ${JSON.stringify(list)}`);

// a fully configured project passes on both platforms
assert.deepEqual(problems('android'), []);
assert.deepEqual(problems('ios'), []);

// no platform, or an unknown one: fail closed (it used to check only ADS_TESTING)
has(releaseProblems('', project({})), /RELEASE_PLATFORM must be/);
has(releaseProblems('web', project({})), /RELEASE_PLATFORM must be/);

// ADS_TESTING: true, missing, or changed to something else all fail
for (const bad of ['export const ADS_TESTING = true;', 'export const ADS_TESTING=true;', 'export const ADS_TESTING = !false;', '']) {
  has(problems('android', { 'js/shop.js': GOOD_SHOP.replace('export const ADS_TESTING = false;', bad) }), /ADS_TESTING/);
}
// RevenueCat keys
for (const [key, re] of [['', /empty/], ['test_abc', /test key/], ['sk_secret', /SECRET key/], ['appl_wrong', /should start with goog_/]]) {
  has(problems('android', { 'js/shop.js': GOOD_SHOP.replace('goog_AbCdEf123456', key) }), re);
}
has(problems('android', { 'js/shop.js': GOOD_SHOP.replace(/export const REVENUECAT_API_KEY = .*\n/, '') }), /REVENUECAT_API_KEY not found/);
has(problems('ios', { 'js/shop.js': GOOD_SHOP.replace('appl_AbCdEf123456', 'test_x') }), /test key/);
// AdMob ids: empty, sample, malformed
has(problems('android', { 'js/shop.js': GOOD_SHOP.replace('ca-app-pub-1234567890123456/1234567890', '') }), /ADMOB_REWARDED_UNIT is empty/);
has(problems('android', { 'js/shop.js': GOOD_SHOP.replace('ca-app-pub-1234567890123456/1234567890', 'ca-app-pub-3940256099942544/5224354917') }), /sample ad unit/);
has(problems('android', { 'js/shop.js': GOOD_SHOP.replace('ca-app-pub-1234567890123456/1234567890', 'nonsense') }), /not an AdMob ad unit/);
// the manifest app id (the guard did not look at it before: the repo ships Google's sample id)
has(problems('android', { 'android/app/src/main/AndroidManifest.xml': GOOD_MANIFEST.replace('ca-app-pub-1234567890123456~1234567890', 'ca-app-pub-3940256099942544~3347511713') }), /sample app id/);
has(problems('android', { 'android/app/src/main/AndroidManifest.xml': '<manifest/>' }), /APPLICATION_ID meta-data is missing/);
// capacitor config and applicationId
has(problems('android', { 'capacitor.config.json': JSON.stringify({ appId: 'com.bustedpluggerstudios.eggstillion', server: { url: 'http://192.168.0.2:8100' } }) }), /dev server/);
has(problems('android', { 'capacitor.config.json': JSON.stringify({ appId: 'com.bustedpluggerstudios.eggstillion', android: { webContentsDebuggingEnabled: true } }) }), /WebView debugging/);
has(problems('android', { 'capacitor.config.json': '{ nope' }), /capacitor.config.json/);
has(problems('android', { 'android/app/build.gradle': 'applicationId "com.example.other"' }), /applicationId/);
// missing files fail closed
has(problems('android', { 'android/version.properties': null }), /version.properties is missing/);
has(problems('android', { 'android/app/src/main/AndroidManifest.xml': null }), /AndroidManifest.xml could not be read/);
// iOS extras
has(problems('ios', { 'ios/App/App/Info.plist': '<plist><dict><key>GADApplicationIdentifier</key><string>ca-app-pub-3940256099942544~1458002511</string></dict></plist>' }), /sample app id/);
has(problems('ios', { 'ios/App/App/Info.plist': GOOD['ios/App/App/Info.plist'].replace('</dict>', '<key>NSUserTrackingUsageDescription</key><string>x</string></dict>') }), /NSUserTrackingUsageDescription/);

// ---- versionCode ----
assert.deepEqual(versionProblems('versionCode=2\nversionName=1.0.1\nlastReleasedVersionCode=1'), []);
has(versionProblems('versionCode=1\nversionName=1.0.0\nlastReleasedVersionCode=1'), /not above the last released/);
has(versionProblems('versionCode=1\nversionName=1.0.0\nlastReleasedVersionCode=7'), /not above/);
has(versionProblems('versionCode=0\nversionName=1.0.0\nlastReleasedVersionCode=0'), /whole number from 1/);
has(versionProblems('versionCode=2100000001\nversionName=1.0.0\nlastReleasedVersionCode=0'), /whole number from 1/);
has(versionProblems('versionCode=abc\nversionName=1.0.0\nlastReleasedVersionCode=0'), /whole number from 1/);
has(versionProblems('versionCode=3\nversionName=1.0.0'), /lastReleasedVersionCode/);
has(versionProblems('versionCode=3\nversionName=one\nlastReleasedVersionCode=1'), /versionName/);
assert.deepEqual(parseProps('# c\nversionCode = 7 \n'), { versionCode: '7' });

// ---- the repository as it is today: dev builds pass, a release is refused ----
const run = (script, env) => spawnSync('node', [script], { cwd: real, env: { ...process.env, RELEASE: '', RELEASE_PLATFORM: '', ...env }, encoding: 'utf8' });
{
  // only the refusing cases run here: build-www.mjs would otherwise rewrite www/
  const refused = run('tools/build-www.mjs', { RELEASE: '1', RELEASE_PLATFORM: 'android' });
  assert.equal(refused.status, 1, 'RELEASE=1 refuses the repo while it carries test ads and empty keys');
  assert.match(refused.stderr, /refusing to build/);
  const noPlatform = run('tools/build-www.mjs', { RELEASE: '1' });
  assert.equal(noPlatform.status, 1, 'RELEASE=1 without a platform is refused');
  assert.match(noPlatform.stderr, /RELEASE_PLATFORM must be/);
  const cli = spawnSync('node', ['tools/release-guard.mjs', 'android'], { cwd: real, encoding: 'utf8' });
  assert.equal(cli.status, 1); assert.match(cli.stderr, /ADS_TESTING/);
}
// the repo's own version file is valid for a first upload
assert.deepEqual(versionProblems(readFileSync(new URL('../android/version.properties', import.meta.url), 'utf8')), []);
assert.match(readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8'), /version\.properties/, 'build.gradle reads android/version.properties');

// ---- the workflow: every release path runs the guard and passes RELEASE=1 ----
const wf = readFileSync(new URL('../.github/workflows/android.yml', import.meta.url), 'utf8');
const steps = wf.split(/\n      - /).slice(1).map((s) => '- ' + s);
const RELEASE_IF = /github\.event_name == 'workflow_dispatch' \|\| startsWith\(github\.ref, 'refs\/tags\/v'\)/;
const idx = (re) => steps.findIndex((s) => re.test(s));
const bundle = idx(/bundleRelease --no-daemon/), guard = idx(/release-guard\.mjs android/), www = idx(/RELEASE=1 RELEASE_PLATFORM=android node tools\/build-www\.mjs/);
assert.ok(bundle > 0 && guard > 0 && www > 0, 'the workflow has a guard step, a release www step and a bundle step');
assert.ok(guard < www && www < bundle, 'guard, then the guarded www build, then the bundle');
for (const i of [bundle, guard, www]) assert.match(steps[i], RELEASE_IF, 'release steps run on tags and manual runs');
assert.match(steps[guard], /RELEASE=1 RELEASE_PLATFORM=android/);
assert.match(steps[guard], /GITHUB_REF_NAME/, 'a tag must match versionName');
// the unguarded www copy is only for non-release runs
const plain = steps.filter((s) => /run: node tools\/build-www\.mjs && npx cap sync android/.test(s));
assert.equal(plain.length, 1); assert.match(plain[0], /if: github\.event_name != 'workflow_dispatch' && !startsWith\(github\.ref, 'refs\/tags\/v'\)/);
// no secret is echoed, and the keystore is always removed
assert.doesNotMatch(wf, /echo\s+"?\$\{?\{?\s*(secrets\.|SPUD_KEY(STORE_PASSWORD|_PASSWORD))/);
assert.match(steps.find((s) => /Remove the keystore/.test(s)), /if: always\(\)/);
// checksums are printed and uploaded with the artifacts
assert.ok(/sha256sum "\$AAB"/.test(wf) && /SHA256SUMS-release\.txt/.test(wf) && /SHA256SUMS-debug\.txt/.test(wf));
// the local release script passes RELEASE=1 too
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
assert.match(pkg.scripts['android:release'], /^RELEASE=1 RELEASE_PLATFORM=android node tools\/build-www\.mjs/);
assert.match(pkg.scripts['ios:release'], /^RELEASE=1 RELEASE_PLATFORM=ios /);
for (const k of ['android:debug', 'sync', 'ios:sync']) assert.doesNotMatch(pkg.scripts[k], /RELEASE=1/, `${k} is a development script and must keep working`);

// ---- BOTH-MON-005a: which ads each build uses ----
// Development and CI debug builds copy js/shop.js as it is in git, where ADS_TESTING is true: Google's test ads. A release refuses anything
// but `= false` (guard above), and the same flag is the only thing that switches test mode, in both AdMob calls. (Spudillion keeps `false` in git and
// needs an override for debug builds; Eggstillion does not.)
{
  const shopSrc = readFileSync(real + 'js/shop.js', 'utf8');
  assert.match(shopSrc, /^export const ADS_TESTING = true;/m, 'the source is in test-ads mode: every development and CI debug build uses Google test ads');
  assert.match(shopSrc, /initialize\(\{ initializeForTesting: ADS_TESTING \}\)/); assert.match(shopSrc, /prepareRewardVideoAd\(\{ adId: adUnit\(\), isTesting: ADS_TESTING,/);
  assert.ok(!/isTesting: (true|false)/.test(shopSrc) && !/initializeForTesting: (true|false)/.test(shopSrc), 'no call hard-codes real or test ads');
  const dbg = run('tools/build-www.mjs', {});
  assert.equal(dbg.status, 0, dbg.stderr);
  assert.match(readFileSync(real + 'www/js/shop.js', 'utf8'), /^export const ADS_TESTING = true;/m, 'the www/ copy of a development build has test ads');
}

console.log('release guard OK');
