# Eggstillion pre-launch audit (cycle 1, 2 Jan 2027)

## 1. Baseline
- Repository: `fleiggy01-ctrl/Eggstillion`, `main` at **cb0612675e29844362003e9148490ed2a7a3f29a** (Merge PR #55, `sw.js` cache `eggstillion-v56`, `js/data.js` BUILD 2, Android versionCode 1, versionName 1.0.0).
- Work branch: `prelaunch/cycle-1`, created from main, not pushed. Commits: see the register (`af3860a`, `0441d72`, `9582ee2`, then the docs commit).
- Baseline tests (before any change): 12 `test/*-test.mjs` files passed; `node test/sim.mjs 5` ("rules OK"); `node tools/build.mjs` wrote dist; 9 language checks OK (1551 keys each). GitHub Actions on main (`cb06126`): "Android build" succeeded and produced `eggstillion-debug-apk`.
- Environment: Node 24.24.0, headless Chromium 151, no Android SDK, no Gradle distribution, no device, no Play or Firebase account.

## 2. The lead about `sw.js` and versionCode
The earlier note said the sw.js cache number or BUILD is tied to the Android versionCode. In this repository it is not.

| Number | Where | Value at baseline | What it does | Tied to versionCode? |
|---|---|---|---|---|
| `VERSION` in `sw.js` | sw.js:2 | `eggstillion-v56` (now v57) | Names the browser/PWA cache. `sw.js` is not copied into `www/` (tools/build-www.mjs copies index.html, privacy.html, manifest, css, js, icons), so the Android app never uses it; main.js:865 registers it and ignores a failure | No |
| `BUILD` in `js/data.js` | data.js:14 | 2 | What's-new counter. Saved as `seenBuild`; a save with a higher value than the running build is now backed up (EGG-005) | No. Only a comment and two docs (store/RELEASE-NOTES.md, .kiro/steering/rebuild-plan.md:28) said "bump BUILD with versionCode" |
| `versionCode` | android/app/build.gradle:25 (baseline) | 1, hard-coded | Google Play upload number | Was manual. Now read from `android/version.properties` and checked by the release guard (EGG-002) |

Consequences: bumping sw.js or BUILD does nothing for Play, and versionCode was never enforced. The comment in data.js and store/RELEASE-NOTES.md were corrected. `.kiro/steering/rebuild-plan.md:28` still says to bump BUILD with versionCode and was left alone (steering file, not edited in this cycle; the owner may want to update it).

## 3. Findings (severity order)
Evidence paths are relative to the repository. "Baseline" means `cb06126`.

| # | Finding | Sev | Evidence | Status |
|---|---|---|---|---|
| F1 | The signed-bundle path built `www/` without `RELEASE=1`, so a release AAB would ship ADS_TESTING=true, an empty RevenueCat key and an empty ad unit | P0 | baseline `.github/workflows/android.yml:36` and `:57`; reproduction in `docs/prelaunch/evidence/repro-egg-001.txt` (`node tools/build-www.mjs` exits 0 and www/js/shop.js has `ADS_TESTING = true`; the same command with RELEASE=1 exits 1) | Fixed (EGG-001), unexecuted in CI |
| F2 | `RELEASE=1` without `RELEASE_PLATFORM` checked only ADS_TESTING (empty keys passed) | P0 | baseline tools/release-guard.mjs, repro file | Fixed |
| F3 | Guard never read `AndroidManifest.xml`; it contains Google's sample AdMob app id | P0 | AndroidManifest.xml:32 | Guard rejects it on release; the owner must replace it with the real id |
| F4 | versionCode hard-coded 1, no check it rises | P0 | baseline android/app/build.gradle:25 | Fixed (EGG-002) |
| F5 | A release built locally without a keystore would be unsigned and unnoticed; keystore file left on the runner if the build failed | P0 | baseline build.gradle `if (releaseStore) signingConfig`, workflow `rm -f` only on success | Fixed, unexecuted |
| F6 | Failed main-save write when storage is full of autosave copies: the save fails and the copies stay | P0 | `docs/prelaunch/evidence/defects-before-fix.txt`, test/save-test.mjs | Fixed (EGG-005) |
| F7 | Choosing a cloud save over newer purchases loses coins from packs bought on this phone (order id kept, coins replaced) | P0 | js/cloud.js baseline `applyCloud`, test/purchase-test.mjs section 9 | Fixed (EGG-009); cloud is dormant |
| F8 | "You have not been charged" shown for any unknown purchase error; a network error after a charge told the player to try again (second charge for a consumable) | P0 | js/shop.js baseline lines 49 and 55 | Fixed, 9 languages |
| F9 | Show Pass season decided by two different clocks (buy: time of return; restore: store order time) | P1 | js/shop.js baseline `buy()` | Fixed (EGG-007) |
| F10 | Credited-order list kept 300 ids; the Egg Jar path had no cap | P1 | js/state.js baseline lines 767-769, 1073-1075 (cap 300) and 883 (Egg Jar, no cap) | Fixed (2000, one helper) |
| F11 | Store listings (10 languages) say the game plays on its side; the manifest is portrait | P1 | store/listings/*.md:32, README.md:22, AndroidManifest.xml:19 | Reported |
| F12 | First store screenshot is the title screen, not gameplay; descriptions omit pets, collections, minigames, seasons, orders | P1 | store/screenshots/en-00.png | Reported |
| F13 | Listings and the website help page present cloud save as working; it is dormant until the Play Games id is set | P1 | strings.xml `game_services_project_id` = 0; help.html:77 | Reported |
| F14 | Data safety and content-rating drafts declare Firebase data and user interaction that the current build does not collect | P1 | store/PLAY-FORMS.md sections 4 and 7 | Reported |
| F15 | 87 of 104 measured controls are under 48 px; 6 under 24 px | P2 | evidence/a11y-chromium.json | Reported |
| F16 | Egg Jar description omits its cap and per-jar bonus | P2 | js/ui.js:1128 | Reported |
| F17 | `allowBackup="true"` with no backup rules: Android may copy the save to the player's Google backup and restore it on reinstall | P2 | AndroidManifest.xml:6 | Not verified; needs a device |
| F18 | No save version field; nothing detects a newer save except `seenBuild` | P2 | js/state.js load | Partly mitigated |

Things checked and found sound: the purchase path never grants without a store confirmation; no secret is in source (RevenueCat key empty, AdMob unit empty); `webContentsDebuggingEnabled` is false; the AD_ID permission and exact alarms are removed; ads are opt-in and npa; the save code, autosaves and damaged-save recovery work; offline payout is capped at 8 hours (24 with the Long Nap skill) and is paid once; the clock set back does not bring back the daily gift.

## 4. Reproductions
- F1/F2: `repro-egg-001.txt` (commands and output).
- F6: `node test/save-test.mjs` on the baseline `js/` fails at "when the main save does not fit because of autosave copies, the copies give way".
- F7, F8, F9: `node test/purchase-test.mjs` on the baseline `js/` fails (first failing assertion is the offline message; the later sections need the new code). `evidence/defects-before-fix.txt` shows the runs.
- Reviewed by reading, not separately failed: F10 (the fix is covered by the 1900-order replay case).

## 5. Risks still open
1. The workflow and Gradle changes have not run. A first run from this branch should be expected to stop at the guard until production keys are in.
2. No real Google Play Billing run (BOTH-003). Everything about purchases is verified against a mock of the RevenueCat plugin.
3. Android storage quota, Auto Backup and lifecycle events are unverified on a device.
4. Store text (F11 to F14) can cause a review problem or a misleading listing.
5. The repo still ships Google's sample AdMob app id in the manifest and empty keys: correct for development, blocking for release.

## 6. Persistent player identity (BOTH-008, blocked: owner decision)
Today: `Purchases.configure({ appUserID: null })`, never `logIn`, so RevenueCat makes an anonymous id per install. Play Games is not configured (`game_services_project_id` 0). After a reinstall or a new phone: permanent items and consumable orders return through **Restore purchases** (tied to the Google account); the farm returns only through a save code, or cloud save once Play Games exists, or possibly Android Auto Backup.
Options: (a) keep as is and push players to cloud save; (b) use the Play Games player id as the RevenueCat user id after sign-in (needs the id to be sent to RevenueCat: a privacy policy line); (c) Firebase anonymous auth (needs Firebase, D-U-N-S). Recommendation: (a) for launch, decide (b) when Play Games is live. Nothing implemented.

## 7. Competitive proposals (EGG-CMP-001)
Brief section 4 was not part of the SPEC given to this cycle. Nothing is mapped. The existing roadmap (docs/RETENTION-REVIEW.md section 6) lists P1 to P4 items with scope and is the closest reference.

## 8. Shared infrastructure (BOTH-INF-001, recommendation: DEFERRED)
Duplicated with Spudillion, kept in step by hand: js/shop.js, cloud.js, native.js, i18n.js, names.js, namecheck.js (currently identical), util.js; tools/release-guard.mjs, check-lang.mjs, build.mjs, build-www.mjs, products.mjs, play-products.mjs, catalogue.mjs; the Android workflow. This cycle changed the guard, workflow, gradle and shop.js here only. The same fixes (guard reading the manifest, RELEASE=1 on release paths, version.properties, credited-order cap) probably apply to Spudillion; that repo's own cycle should decide.

## 9. Launch assessment
**Not ready to publish, and the gaps are mostly outside the code.** Code-side P0 risks found in this cycle are fixed and tested, with the CI and Gradle pieces still to be run. Before any upload: production keys and the real AdMob app id; the first CI release run; store text edits (F11 to F14); the Play account and licence-test purchases; a device pass for performance, lifecycle, storage and touch targets. Owner decisions waiting: identity (BOTH-008), refund policy, consent/age (BOTH-MON-004), analytics, Store layout, listing edits.

## 10. Cross-port of Spudillion's cycle-1 P0 fixes (same branch, after the first cycle)
Spudillion's agent found four defects (commits f0b37db, b0a427a, cde4452, 375b959, 305afbb, c439922 in that repo). Each was reproduced here first on `main` cb06126, then on this branch.

| # | Spudillion defect | Reproduced here | Result | Sub-ID |
|---|---|---|---|---|
| F19 | Timers that run while the game is hidden (10 s save, tick, daily check) move `lastSeen` and `maxNow` to now, so no Welcome back and no payout after 2 h in the background | Yes, on cb06126 and on this branch: Chromium fake clock, hide, +2 h, show: 0 popups, total +8 | Fixed: `markAway()` freezes the game clock while hidden or paused (js/state.js, js/main.js). Browser script 3/3 after; the Android `appStateChange` path uses the same two calls | EGG-012a |
| F20 | Death between the two writes of a coin or jar credit (ledger in a second key); `applyCloud` writing the save before the ledger | No. The ledger is `G.s.credited`, inside the save: one write carries coins and order id; `applyCloud` writes `_bak` and one save key | Already safe. Regression test sweeps a death at every write point | BOTH-001a |
| F21 | A main save cut to an empty string (or a missing key) starts a new farm silently while autosaves exist | Yes, on cb06126 and on this branch: empty string gives a new farm (coins 0 instead of 4242). Invalid JSON was already restored | Fixed in `load()` (js/state.js); existing "Farm restored" and "New farm started" popups are used, no new strings | EGG-005a |
| F22 | Debug and CI builds using real ads | No. `ADS_TESTING = true` is the value in git, so debug, CI and PWA builds use Google test ads (and no ads with an empty unit). Release: the guard refuses anything but `false`, the workflow re-checks the bundle | Already safe. Test added. Side note: a debug build made after the owner flips the flag by hand for a release would use real ads (Spudillion's override was not ported) | BOTH-MON-005a |

Eggstillion's own fixes checked against Spudillion's list: ledger cap (F10: 2000 orders through `markCredited`, covers the Egg Jar), purchase error messages (F8: no "You have not been charged" left in js/shop.js), pass season clock (F9, EGG-007), full-storage retry (F6: autosave copies and `_bak` give way, then the save is retried). All four are present and tested. The Spudillion guard items (fail-closed guard, workflow RELEASE=1, gradle unsigned-release refusal) were already ported in EGG-001 to EGG-003.

`sw.js` cache is now `eggstillion-v58`.
