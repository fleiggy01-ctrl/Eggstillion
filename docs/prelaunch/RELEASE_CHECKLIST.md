# Eggstillion release checklist

State at the end of cycle 1: **not releasable**: test ads on, empty store keys, sample AdMob app id in the manifest, and the release workflow has not been run. The release guard stops a release build until these are fixed, which is intended.

## 1. Modes and configuration (BOTH-004)
| Mode | How built | js/shop.js | Result |
|---|---|---|---|
| Development | `npm run build:web`, `npm run sync`, `npm run android:debug` | keys empty, `ADS_TESTING = true` | Store read-only, ads off (or Google test ads if a unit id is set) |
| CI debug APK | every push and PR (android.yml) | same | installable test build |
| Release | `npm run android:release`, or android.yml on a `v*` tag or "Run workflow" | must be production | refuses to build unless the guard passes |
Release values to set (nothing is set now): `REVENUECAT_API_KEY` (starts `goog_`), `ADMOB_REWARDED_UNIT` (`ca-app-pub-...`), `ADS_TESTING = false;` in `js/shop.js`; the AdMob APPLICATION_ID in `android/app/src/main/AndroidManifest.xml`. iOS: `REVENUECAT_API_KEY_IOS`, `ADMOB_REWARDED_UNIT_IOS`, Info.plist (see IOS.md).

## 2. Version numbers (EGG-002)
Edit `android/version.properties` only:
- `versionCode`: whole number, must be above `lastReleasedVersionCode`; raise it for every upload, including internal testing.
- `versionName`: x.y.z; a release tag must be `v<versionName>`.
- After uploading, set `lastReleasedVersionCode` to the uploaded versionCode and commit.
`js/data.js` BUILD is separate (What's-new popup). `sw.js` VERSION is only the browser cache name: bump it when files change for the web build.

## 3. Before the build
- [ ] `node test/sim.mjs 30` and every `test/*-test.mjs`; `for l in de es pt id ru hi ja ko zh; do node tools/check-lang.mjs $l; done`
- [ ] `node tools/release-guard.mjs android` prints `Release guard (android): OK`
- [ ] Release notes (store/RELEASE-NOTES.md, 500 characters per language)
- [ ] Store text edits from the register (BOTH-MKT-001, BOTH-MKT-002, EGG-010)

## 4. Signing (EGG-003)
- Upload key never in git (`.gitignore` has `*.keystore`, `*.jks`, `keystore.properties`).
- CI secrets: `SPUD_KEYSTORE_BASE64`, `SPUD_KEYSTORE_PASSWORD`, `SPUD_KEY_ALIAS`, `SPUD_KEY_PASSWORD`. The workflow decodes the keystore into the runner temp folder and always deletes it.
- Gradle now fails a release build that has no keystore (`SPUD_KEYSTORE_FILE` or `android/keystore.properties`).
- applicationId: `com.bustedpluggerstudios.eggstillion` (guard checks build.gradle and capacitor.config.json).

## 5. Build and record
1. Tag `vX.Y.Z` (or run the workflow manually). Steps run in order: tests, release guard, guarded www build, debug APK, signed AAB, bundle check, checksums.
2. Download `eggstillion-release-aab`; it holds `app-release.aab` and `SHA256SUMS-release.txt` (SHA-256 of the AAB and the debug APK). Copy the hashes here:

| Date | Tag | versionCode | AAB SHA-256 | APK SHA-256 | Uploaded to |
|---|---|---|---|---|---|
| (none yet) | | | | | |

3. Sideload check (BOTH-QA-001): download the artifact `eggstillion-debug-apk` from the run, unzip, copy `app-debug.apk` to a phone, allow installs from that app when asked, open it (or `adb install app-debug.apk`). The debug build has test keys: the Store is read-only.

## 6. Platform readiness
| Item | Status |
|---|---|
| Android portrait only in manifest | yes |
| AD_ID permission removed, exact alarms removed | yes |
| WebView debugging off | yes |
| Production keys and AdMob app id | NOT SET |
| Play app, products, RevenueCat link, licence testers | BLOCKED (account) |
| Play Games project id | 0 (cloud save dormant) |
| Data safety and content rating forms | draft, needs edits |
| Device test (DEVICE-TEST.md) | not done |
| iOS | not started (IOS.md) |
