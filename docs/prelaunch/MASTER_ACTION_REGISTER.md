# Eggstillion master action register

Authoritative record for pre-launch cycle 1 (brief phases 1 and 2). Project: Eggstillion. Branch `prelaunch/cycle-1`, created from `main`, not pushed.

**Baseline commit:** `cb0612675e29844362003e9148490ed2a7a3f29a` (main, Merge pull request #55, service-worker cache `eggstillion-v56`). Baseline tests and simulations are in QA_TEST_RESULTS.md.
**Last updated:** 2 Jan 2027 (cross-port of Spudillion's cycle-1 P0 fixes added: sub-IDs EGG-012a, BOTH-001a, EGG-005a, BOTH-MON-005a). Every test status below names its method: automated (Node), browser (headless Chromium), simulation (bots), physical device (none available), real player (none).

## Register
| ID | Project | Action | Priority | Status | Progress | Next action | Evidence |
|---|---|---|---|---|---|---|---|
| EGG-001 | Eggstillion | Release validation on every signed build path | P0 | TESTING | 85% | Run the workflow once from this branch with workflow_dispatch (expect it to STOP at the guard, because js/shop.js still has test ads and empty keys), then again after the production keys are in. | test/release-guard-test.mjs; docs/prelaunch/evidence/repro-egg-001.txt; docs/prelaunch/evidence/guard-test-vs-old-workflow.txt |
| EGG-002 | Eggstillion | Unique, increasing Android versionCode for every upload | P0 | TESTING | 80% | Owner sets lastReleasedVersionCode after each Play upload. Build `bundleRelease` once in CI or locally to confirm Gradle reads version.properties. | test/release-guard-test.mjs (versionProblems); docs/prelaunch/evidence/repro-egg-001.txt |
| EGG-003 | Eggstillion | Signing, applicationId, bundle contents and configuration validation; artifact hashes | P0 | TESTING | 75% | Run the release workflow; check the checksum file in the artifact and that the bundle check passes. | test/release-guard-test.mjs; .github/workflows/android.yml (read) |
| BOTH-004 | Eggstillion | Separate development, test and production environments | P0 | PARTIALLY COMPLETED | 60% | Owner decision: keep the single-file constants (simple, enforced by the guard) or add a per-environment config file. | test/release-guard-test.mjs; js/shop.js:13-21 |
| EGG-005 | Eggstillion | Save integrity | P0 | PARTIALLY COMPLETED | 80% | Add a real-device check of WebView storage quota and Android Auto Backup behaviour (see DEVICE-TEST.md). Decide whether to add a save checksum. | test/save-test.mjs; docs/prelaunch/evidence/defects-before-fix.txt |
| BOTH-001 | Eggstillion | Purchase recovery and idempotency (EGG-006) | P0 | PARTIALLY COMPLETED | 80% | Licence-tester run of the scenarios in GOOGLE_PLAY_BLOCKERS.md once the Play account exists. Add a test of initShop with an injectable key if wanted. | test/purchase-test.mjs; docs/prelaunch/evidence/defects-before-fix.txt |
| EGG-007 | Eggstillion | Season pass purchase date at rollover (Show Pass) | P0 | COMPLETED | 100% | Owner may add a grace rule for purchases in the last hours of a season (not built). | test/purchase-test.mjs section 10; test/show-test.mjs line 174 |
| BOTH-008 | Eggstillion | Persistent player identity across reinstalls | P0 | BLOCKED | 30% | Owner decision (see PRE_LAUNCH_AUDIT.md section 6). | js/shop.js (configure with appUserID null); android strings.xml game_services_project_id = 0 |
| EGG-009 | Eggstillion | Cloud-save conflict and purchase reconciliation | P0 | PARTIALLY COMPLETED | 75% | Real test with Play Games once game_services_project_id is set. | test/purchase-test.mjs section 9; test/cloud-test.mjs; test/show-test.mjs |
| BOTH-003 | Eggstillion | Google Play Billing verification | P0 | BLOCKED | 10% | Play Console account, then run the licence-test plan. | GOOGLE_PLAY_BLOCKERS.md |
| EGG-010 | Eggstillion | Orientation claims (manifest is portrait) | P0 | COMPLETED | 100% | Owner edits the 10 listing files and README (this cycle only reports). | store/listings/*.md:32; README.md:22; DEVICE-TEST.md:39 |
| EGG-011 | Eggstillion | Performance (headless Chromium only) | P0 | PARTIALLY COMPLETED | 60% | Device run: cold start, frame time, battery, thermal, ANR (DEVICE-TEST.md). | docs/prelaunch/evidence/perf-chromium.json; test/lifecycle-test.mjs; docs/prelaunch/evidence/scripts/perf.js |
| EGG-012 | Eggstillion | Lifecycle | P0 | PARTIALLY COMPLETED | 70% | Device run: background/foreground, notifications, date change on a phone. | test/lifecycle-test.mjs; docs/prelaunch/evidence/lifecycle-chromium.json |
| EGG-RET-001 | Eggstillion | Regression: tutorial completion | P1 | ALREADY IMPLEMENTED | 100% | None. | test/review-test.mjs, test/lifecycle-test.mjs (fresh player: finish, reload, keep playing; mid-tutorial reload keeps the step) |
| EGG-RET-002 | Eggstillion | Regression: Auto Hatchery and Egg Collector offline | P1 | ALREADY IMPLEMENTED | 100% | None. | test/lifecycle-test.mjs; test/review-test.mjs; test/roadmap-test.mjs |
| EGG-RET-003 | Eggstillion | Simulations at 5 min, 30 min and day 1, 3, 7, 14, 30, 90 | P1 | COMPLETED | 100% | None. | docs/prelaunch/evidence/playtest-90d-seed12345.txt, docs/prelaunch/evidence/playtest-90d-idler-seed12345.txt, docs/prelaunch/evidence/playtest-90d-paying-seed12345.txt |
| EGG-RET-004 | Eggstillion | Existing retention features | P1 | ALREADY IMPLEMENTED | 100% | None. | test/roadmap-test.mjs (Welcome back, kitten goal, farming story, tier-5 look, starter breeds), test/orders-test.mjs (Bakery orders) |
| EGG-CMP-001 | Eggstillion | Competitive proposals (brief section 4) | P2 | UNDER REVIEW | 20% | Owner sends brief section 4 text; map each proposal to existing systems. | docs/RETENTION-REVIEW.md section 6 (roadmap P1 to P4) |
| BOTH-MON-001 | Eggstillion | Product catalogue count against "about 175" | P2 | COMPLETED | 100% | None. | node tools/products.mjs |
| BOTH-MON-002 | Eggstillion | Store regrouped into four categories with progressive disclosure | P2 | REVIEW REQUIRED | 30% | Owner decision. | js/ui.js lines 1146-1205 |
| BOTH-MON-003 | Eggstillion | Purchase description accuracy | P2 | PARTIALLY COMPLETED | 80% | Decide on the Egg Jar wording (needs 9 translations). | tools/catalogue.mjs descriptions; js/ui.js:1128, 1049, 1072 |
| BOTH-MON-004 | Eggstillion | Age and consent settings | P2 | REVIEW REQUIRED | 40% | Owner decision and legal advice. | js/shop.js:166 |
| BOTH-MON-005 | Eggstillion | Test ad units in development builds | P2 | COMPLETED | 100% | None. | js/shop.js:13-21, 162-174; test/release-guard-test.mjs |
| BOTH-A11Y-001 | Eggstillion | Accessibility audit | P2 | PARTIALLY COMPLETED | 60% | Owner picks which gaps to close in cycle 2. | docs/prelaunch/evidence/a11y-chromium.json; docs/prelaunch/evidence/scripts/a11y.js |
| BOTH-MKT-001 | Eggstillion | Listing accuracy | P1 | REVIEW REQUIRED | 70% | Owner approves edits to store/listings and screenshots. | store/listings/*.md; store/screenshots/en-00.png |
| BOTH-MKT-002 | Eggstillion | Data safety and content rating drafts | P1 | REVIEW REQUIRED | 70% | Owner chooses how to handle the Firebase rows before submission. | store/PLAY-FORMS.md |
| BOTH-CLD-001 | Eggstillion | Firebase and community | P2 | BLOCKED | 10% | D-U-N-S, organisation accounts, Firebase project. | FIREBASE.md, MULTIPLAYER.md, GOOGLE_PLAY_BLOCKERS.md |
| BOTH-INF-001 | Eggstillion | Shared studio infrastructure | P3 | DEFERRED | 25% | Revisit after both games are live. | PRE_LAUNCH_AUDIT.md section 8 |
| BOTH-ANA-001 | Eggstillion | Analytics with consent | P2 | REVIEW REQUIRED | 30% | Owner decision. | docs/RETENTION-REVIEW.md section 5 |
| BOTH-QA-001 | Eggstillion | Test categories and the sideloadable APK | P2 | COMPLETED | 100% | None. | GitHub Actions run on main cb06126 (success): artifact eggstillion-debug-apk (17,084,683 bytes, not expired) |

### Sub-items added by the Spudillion cross-port (same action IDs)
| ID | Project | Action | Priority | Status | Progress | Next action | Evidence |
|---|---|---|---|---|---|---|---|
| EGG-012a | Eggstillion | Lifecycle: timers running in the background swallow the time away (cross-port from Spudillion 305afbb) | P0 | COMPLETED | 100% | Device run of the same case on a phone (DEVICE-TEST.md). | test/lifecycle-test.mjs (EGG-012a block); docs/prelaunch/evidence/scripts/lifecycle-fakeclock.js; docs/prelaunch/evidence/egg-012a-before.txt, egg-012a-before-after.txt |
| BOTH-001a | Eggstillion | Coin/jar credit: death between two writes (cross-port from Spudillion cde4452) | P0 | ALREADY IMPLEMENTED | 100% | None. | test/purchase-test.mjs section 11 (write-point sweep); js/state.js:765-780, 888-894 |
| EGG-005a | Eggstillion | Empty or invalid main save silently starts a new farm while autosaves exist (cross-port from Spudillion b0a427a) | P0 | COMPLETED | 100% | None. | test/save-test.mjs (EGG-005a block); docs/prelaunch/evidence/egg-005a-before.txt |
| BOTH-MON-005a | Eggstillion | Debug/CI builds on real ads (cross-port from Spudillion c439922) | P0 | ALREADY IMPLEMENTED | 100% | Optional: owner decision in BOTH-004 on where ADS_TESTING lives. | test/release-guard-test.mjs (BOTH-MON-005a block); js/shop.js:21 |

## Progress summary

Counts by status (all 30 applicable actions; a BOTH row counts once per game):

| Status | Count |
|---|---|
| NOT STARTED | 0 |
| UNDER REVIEW | 1 |
| IN PROGRESS | 0 |
| TESTING | 3 |
| REVIEW REQUIRED | 5 |
| COMPLETED | 6 |
| ALREADY IMPLEMENTED | 3 |
| PARTIALLY COMPLETED | 8 |
| BLOCKED | 3 |
| FAILED | 0 |
| DEFERRED | 1 |
| REJECTED | 0 |

- **Sub-items (EGG-012a, BOTH-001a, EGG-005a, BOTH-MON-005a):** 2 COMPLETED (EGG-012a, EGG-005a), 2 ALREADY IMPLEMENTED (BOTH-001a, BOTH-MON-005a), 0 open. They refine existing actions, so the 30-action table above and the parent statuses are unchanged (the parents still wait on device and account work).
- **Verified completion** = (COMPLETED + ALREADY IMPLEMENTED) / all applicable actions = (6 + 3) / 30 = 9/30 = 30%. Counting the four sub-items as actions of their own: (8 + 5) / 34 = 13/34 = 38%. Blocked and deferred actions stay in the denominator.
- **Pre-account verified completion** (actions that can be done without the Play account; BOTH-003 and BOTH-CLD-001 removed) = 9/28 = 32%.
- Among the P0 rows only EGG-007 and EGG-010 are COMPLETED. The release-safeguard items (EGG-001 to EGG-003) are TESTING because the Gradle and GitHub workflow changes could not be executed in this sandbox. Statuses were not rounded up.

## Individual records

### EGG-001: Release validation on every signed build path

- **Project:** Eggstillion. **Category:** Release safeguards. **Priority:** P0
- **Status:** TESTING. **Completion:** 85% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Reproduced: android.yml ran `node tools/build-www.mjs && npx cap sync android` with no RELEASE=1 before `bundleRelease` (baseline .github/workflows/android.yml:36 and :57). The signed AAB would have shipped ADS_TESTING=true, an empty RevenueCat key and an empty ad unit. `RELEASE=1 node tools/build-www.mjs` with no RELEASE_PLATFORM checked only ADS_TESTING, so a build with empty keys passed. The guard did not read the AndroidManifest (the repo ships Google's sample AdMob app id there, AndroidManifest.xml line 32), capacitor.config.json or the applicationId. `npm run android:release` had no RELEASE=1.
- **Proposed solution:** tools/release-guard.mjs rewritten to fail closed (missing platform, missing file or unparsable value is a problem; ADS_TESTING must be exactly `false`; goog_ key; no test_ or sk_ keys; real ad unit and real manifest app id; no dev server or WebView debugging; expected applicationId; valid versionCode). New CLI `node tools/release-guard.mjs android`. android.yml: guard step first on tags and manual runs, release-guarded www build, unguarded copy only for non-release runs. `android:release` script passes RELEASE=1 RELEASE_PLATFORM=android. Dev and debug scripts are unchanged. No ad-free variant added (recommended: not now).
- **Acceptance criteria:**
  - [x] Release build refuses test/empty/sample keys, ADS_TESTING, sample AdMob ids (unit and app id), missing platform
  - [x] Workflow passes RELEASE=1 on tag and workflow_dispatch paths (tested by reading the YAML)
  - [x] Local `android:release` passes RELEASE=1
  - [x] Dev and debug builds still work (`node tools/build-www.mjs`, `npm run android:debug` unchanged; sim and build run)
  - [x] Node test of the guard rules and of the workflow
  - [ ] One real workflow run on GitHub (not possible here)
- **Implementation details and files modified:** tools/release-guard.mjs, .github/workflows/android.yml, package.json, test/release-guard-test.mjs
- **Commit or PR reference:** af3860a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** test/release-guard-test.mjs PASSED (automated). The test fails against the baseline workflow (evidence file). The YAML was not linted by a YAML parser (none installed) and the workflow was not run. Evidence: test/release-guard-test.mjs; docs/prelaunch/evidence/repro-egg-001.txt; docs/prelaunch/evidence/guard-test-vs-old-workflow.txt
- **Outstanding risks and external dependencies:** Workflow steps are untested on a GitHub runner. `unzip` is assumed on ubuntu-latest (it is).
- **Owner approval needed:** Approve: a release run will stop until the owner fills in production keys and the real AdMob app id.
- **Next action:** Run the workflow once from this branch with workflow_dispatch (expect it to STOP at the guard, because js/shop.js still has test ads and empty keys), then again after the production keys are in.
- **Status history:** 2027-01-02 identified, audited, status set to TESTING.

### EGG-002: Unique, increasing Android versionCode for every upload

- **Project:** Eggstillion. **Category:** Release safeguards. **Priority:** P0
- **Status:** TESTING. **Completion:** 80% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** versionCode was hard-coded `1` in android/app/build.gradle:25 with nothing to stop a second upload of the same code. Docs said to bump it with BUILD, but BUILD (js/data.js, value 2) is a separate What's-new counter and was never tied to versionCode.
- **Proposed solution:** android/version.properties holds versionCode, versionName and lastReleasedVersionCode. build.gradle reads it. The release guard (and so CI on release paths) fails if versionCode is not above lastReleasedVersionCode, is not a whole number in 1..2100000000, or versionName is not x.y.z. A v* tag must equal v<versionName> (CI step). Documented in RELEASE_CHECKLIST.md.
- **Acceptance criteria:**
  - [x] versionCode must increase: guard fails otherwise
  - [x] Tag matches versionName (CI step, not run)
  - [x] Documented
  - [ ] Gradle build reading the file verified (no Android SDK or Gradle distribution in this sandbox)
- **Implementation details and files modified:** android/version.properties, android/app/build.gradle, tools/release-guard.mjs, store/RELEASE-NOTES.md, js/data.js (comment)
- **Commit or PR reference:** af3860a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Guard unit tests PASSED. Gradle not run: BLOCKED in this sandbox (no Gradle distribution or SDK). Evidence: test/release-guard-test.mjs (versionProblems); docs/prelaunch/evidence/repro-egg-001.txt
- **Outstanding risks and external dependencies:** Gradle syntax is unexecuted. The owner must keep lastReleasedVersionCode current by hand.
- **Owner approval needed:** None.
- **Next action:** Owner sets lastReleasedVersionCode after each Play upload. Build `bundleRelease` once in CI or locally to confirm Gradle reads version.properties.
- **Status history:** 2027-01-02 identified, audited, status set to TESTING.

### EGG-003: Signing, applicationId, bundle contents and configuration validation; artifact hashes

- **Project:** Eggstillion. **Category:** Release safeguards. **Priority:** P0
- **Status:** TESTING. **Completion:** 75% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Secrets were only used in the signing step (not echoed). But: the keystore was removed only if the build succeeded; a release without the keystore would build an unsigned AAB in a local run (`if (releaseStore) signingConfig`); nothing checked the contents of the built bundle; no hashes were recorded.
- **Proposed solution:** Gradle fails `bundleRelease`/`assembleRelease` when no keystore is configured. CI removes the keystore in an `if: always()` step, checks the built AAB (`base/assets/public/js/shop.js` has `ADS_TESTING = false;` and no Google sample id), prints SHA-256 of the AAB and APK and uploads `SHA256SUMS-*.txt` with the artifacts. Checkout uses persist-credentials: false. applicationId checked by the guard.
- **Acceptance criteria:**
  - [x] Secrets not in source or logs (workflow read: no echo of secrets; GitHub masks them)
  - [x] Keystore removed always
  - [x] applicationId and configuration validated by guard
  - [x] SHA-256 of AAB and APK printed and uploaded
  - [ ] Verified on a real run
- **Implementation details and files modified:** .github/workflows/android.yml, android/app/build.gradle
- **Commit or PR reference:** af3860a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Guard and workflow-shape tests PASSED; the CI steps and Gradle check were not executed. Evidence: test/release-guard-test.mjs; .github/workflows/android.yml (read)
- **Outstanding risks and external dependencies:** Unexecuted CI steps. The AAB manifest (protobuf) is not inspected; the manifest AdMob id is checked from source.
- **Owner approval needed:** None.
- **Next action:** Run the release workflow; check the checksum file in the artifact and that the bundle check passes.
- **Status history:** 2027-01-02 identified, audited, status set to TESTING.

### BOTH-004: Separate development, test and production environments

- **Project:** Eggstillion. **Category:** Release safeguards. **Priority:** P0
- **Status:** PARTIALLY COMPLETED. **Completion:** 60% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Eggstillion has one configuration file (js/shop.js). Development and test builds use empty keys (store read-only, ads off) or Google test ads (ADS_TESTING=true with an ad unit set). There is no separate test RevenueCat key file: a developer edits shop.js and must not commit it. Release uses production values only after the guard passes.
- **Proposed solution:** The guard is the separation: RELEASE=1 refuses anything that is not production. Documented the three modes in RELEASE_CHECKLIST.md. No structural change.
- **Acceptance criteria:**
  - [x] Dev and test builds use test keys and test ads (documented, guard-verified that release cannot)
  - [x] Release picks production values only (guard)
  - [ ] Per-environment files or CI secrets injection (not built)
- **Implementation details and files modified:** tools/release-guard.mjs (enforcement)
- **Commit or PR reference:** af3860a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Guard tests PASSED (automated). Evidence: test/release-guard-test.mjs; js/shop.js:13-21
- **Outstanding risks and external dependencies:** A developer can still commit a test key in a non-release branch (the guard only blocks release builds).
- **Owner approval needed:** Decide whether a per-environment file is wanted.
- **Next action:** Owner decision: keep the single-file constants (simple, enforced by the guard) or add a per-environment config file.
- **Status history:** 2027-01-02 identified, audited, status set to PARTIALLY COMPLETED.

### EGG-005: Save integrity

- **Project:** Eggstillion. **Category:** Save integrity. **Priority:** P0
- **Status:** PARTIALLY COMPLETED. **Completion:** 80% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Reproduced: the save, 3 autosave copies and a backup share the WebView storage. When space ran out, the main save write threw and the game only counted misses (js/state.js save()), while the copies kept their room. Not reproduced as defects: a write interrupted between the main save and the autosave (the main save is whole), a cut-off or junk save (falls back to the newest readable autosave, keeps the damaged text as _bak), NaN or hand-edited numbers (sanitized), save-code round trip. Gaps: no save version field; a save written by a newer build is carried through unknown fields but nothing noted it, and this build's first save lowers `seenBuild`.
- **Proposed solution:** save(): on a failed write, drop the autosave list and the backup and retry once. load(): a save with `seenBuild` above this build's BUILD sets G.newerSave and stores an untouched copy as `_newer`. 17 cases in test/save-test.mjs, including a worst-case size check (91 KB with 3000 credited orders; five copies 456 KB, far under 5 MB).
- **Acceptance criteria:**
  - [x] Crash window between writes simulated: main save always whole
  - [x] Corruption detected (JSON parse, array-of-coops check) and recovered from autosave; damaged text kept
  - [x] Backup and recovery tested
  - [x] Size limit measured
  - [~] Migrations: additive defaults only, no version number, no checksum (valid JSON with wrong content is not detected)
  - [~] Rollback: copy kept when a newer-build save is seen; `seenBuild` is only bumped by What's-new entries so not every newer build is detected
  - [ ] Real-device quota and Auto Backup (MANUAL VERIFICATION REQUIRED)
- **Implementation details and files modified:** js/state.js (save, load), test/save-test.mjs
- **Commit or PR reference:** 0441d72 on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** test/save-test.mjs PASSED (automated, Node). Fails on baseline code (two cases) as recorded. Evidence: test/save-test.mjs; docs/prelaunch/evidence/defects-before-fix.txt
- **Outstanding risks and external dependencies:** allowBackup=true with no backup rules: Android may restore WebView storage on a reinstall (not verified). WebView quota on real phones not measured.
- **Owner approval needed:** None.
- **Next action:** Add a real-device check of WebView storage quota and Android Auto Backup behaviour (see DEVICE-TEST.md). Decide whether to add a save checksum.
- **Status history:** 2027-01-02 identified, audited, status set to PARTIALLY COMPLETED.

### EGG-005a: An empty or invalid main save silently starts a new farm while autosaves exist (cross-port of Spudillion b0a427a)

- **Project:** Eggstillion. **Category:** Reliability. **Priority:** P0
- **Status:** COMPLETED. **Completion:** 100% (Node)
- **Dates:** identified 2027-01-02 (Spudillion finding); reproduced and fixed 2027-01-02
- **Issue or opportunity:** REPRODUCED YES, on `main` cb06126 and on this branch before the fix (`docs/prelaunch/evidence/egg-005a-before.txt`). `load()` only looked at the autosaves `if (raw)`. A main save truncated to an empty string is falsy, so the game started a new farm with no "Farm restored" or "New farm started" message, the first save then overwrote the farm's key, and the three autosaves rolled out within 30 minutes. A missing main key with autosaves present behaved the same. Invalid JSON (for example a torn write) was already handled (restored from the newest autosave, damaged text kept in `_bak`) and is now covered by the same test.
- **Proposed solution:** In js/state.js `load()`: an empty or whitespace-only value is a damaged save; a missing value with autosaves present is restored from them; only a missing value with no autosaves is a new player. `load()` returns true for a restored farm (no first-run screens). The `_newer` copy and `seenAtLoad` now also work for a restored save. No new player-visible string: the existing "Farm restored" and "New farm started" popups show.
- **Acceptance criteria:**
  - [x] Empty string, invalid JSON, whitespace: farm restored from the newest autosave, player told, damaged text kept as `_bak`
  - [x] Missing main key with autosaves restores
  - [x] Empty save with no autosaves: "New farm started" is reported, not silent
  - [x] A brand-new player is unchanged
- **Implementation details and files modified:** js/state.js (load), test/save-test.mjs
- **Commit or PR reference:** see the cross-port commit on `prelaunch/cycle-1` (not pushed)
- **Tests performed and evidence:** `node test/save-test.mjs` PASSED; fails on cb06126 `js/` ("an empty string: the farm comes back from the autosave: 0 !== 4242").
- **Outstanding risks and external dependencies:** Whether Android WebView can actually produce an empty value is not known; the fix is cheap and safe either way.
- **Owner approval needed:** None.
- **Next action:** None.
- **Status history:** 2027-01-02 identified, reproduced, fixed, status set to COMPLETED.

### BOTH-001: Purchase recovery and idempotency (EGG-006)

- **Project:** Eggstillion. **Category:** Purchase reliability. **Priority:** P0
- **Status:** PARTIALLY COMPLETED. **Completion:** 80% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Defects found and fixed: (1) the order-id list that prevents double credit kept only the newest 300, so a long history replays old coin orders (Egg Jar had no limit at all); now 2000, one helper. (2) `buy()` credited a Show Pass by the time the call returned, while restore used the store's order time (see EGG-007). (3) Failure messages: "You have not been charged" was shown for any unknown error, and "No connection. Check your internet and try again." for a network error that can follow a charge; a player could buy a consumable twice. Both now say: if you were charged the purchase arrives, tap Restore purchases (9 languages). (4) A cloud save picked over newer purchases lost the coins (EGG-009). Not defects: pending, cancelled, offline, closing right after a purchase, process death (the order is paid from the store history at the next launch), double taps, refunds (policy: nothing is taken back), order replay.
- **Proposed solution:** See implementation. Consumables: coin packs, Egg Jar, Show Pass are paid once per order id. Permanent items come from entitlements or order history.
- **Acceptance criteria:**
  - [x] Exactly-once credit of consumables (mock)
  - [x] Interrupted, pending, offline, process death, double tap (mock)
  - [x] Refund policy recorded (no revocation)
  - [x] Order history replay up to 1900 orders (mock)
  - [x] Honest messages
  - [x] Restored older cloud save against newer purchases (EGG-009)
  - [ ] Real Google Play Billing (BLOCKED, BOTH-003)
  - [ ] initShop launch path (same applyCustomerInfo function, exercised through restore; initShop itself needs a configured key)
- **Implementation details and files modified:** js/state.js, js/shop.js, js/lang_*.js (9), tools/i18n-keys.json, test/purchase-test.mjs
- **Commit or PR reference:** 0441d72 on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** test/purchase-test.mjs PASSED (automated, mocks only). check-lang PASSED for all 9 languages. Evidence: test/purchase-test.mjs; docs/prelaunch/evidence/defects-before-fix.txt
- **Outstanding risks and external dependencies:** More than 2000 consumable orders would replay (not realistic). Refunded consumables keep their coins and refunded items stay owned: owner may want a policy.
- **Owner approval needed:** Owner: refund policy (keep, as now, or revoke).
- **Next action:** Licence-tester run of the scenarios in GOOGLE_PLAY_BLOCKERS.md once the Play account exists. Add a test of initShop with an injectable key if wanted.
- **Status history:** 2027-01-02 identified, audited, status set to PARTIALLY COMPLETED.

### BOTH-001a: A death between the two writes of a coin or jar credit (cross-port of Spudillion cde4452)

- **Project:** Eggstillion. **Category:** Purchases. **Priority:** P0
- **Status:** ALREADY IMPLEMENTED. **Completion:** 100% (Node, mocked store)
- **Dates:** identified 2027-01-02 (Spudillion finding); checked 2027-01-02
- **Issue or opportunity:** REPRODUCED NO. Spudillion keeps the credited-order ledger in a second storage key (`IAP_KEY`), so a death between the ledger write and the save write lost or doubled coins, and `applyCloud` wrote the save before the ledger. Eggstillion has no second key: the ledger is `G.s.credited`, inside the save, and `creditCoinPack`, `creditJar` and `creditShowPass` change coins and ledger in memory together, so one `localStorage.setItem` carries both. `applyCloud` writes `_bak` and then the one save key (js/cloud.js). A death before the write loses coins and order id together and the store's order history pays the order once at the next start (purchase-test section 3, already present). The ledger cap of 2000 (`CREDITED_KEEP`, Spudillion's 500 to 2000 fix) is already in and covers the Egg Jar path.
- **Proposed solution:** No code change. Regression test added so the design cannot drift into two keys.
- **Acceptance criteria:**
  - [x] Death at every write point (0 to 6 writes) of a pack credit and of a jar credit: coins and order id are kept or lost together, and the order is paid exactly once after the history replay
  - [x] `applyCloud` writes only `_bak` and the save key; `cloud.js` has no separate ledger key
- **Implementation details and files modified:** test/purchase-test.mjs (section 11)
- **Commit or PR reference:** see the cross-port commit on `prelaunch/cycle-1` (not pushed)
- **Tests performed and evidence:** `node test/purchase-test.mjs` PASSED.
- **Outstanding risks and external dependencies:** `markCredited` trims with `Object.keys` order; purely numeric order ids (Apple) sort ascending, which is also oldest-first, so the trim is still correct. A death after the store charges but before the coins are saved depends on the store replaying its history (RevenueCat does; checked only against the mock).
- **Owner approval needed:** None.
- **Next action:** None.
- **Status history:** 2027-01-02 identified, checked, status set to ALREADY IMPLEMENTED.

### EGG-007: Season pass purchase date at rollover (Show Pass)

- **Project:** Eggstillion. **Category:** Purchase reliability. **Priority:** P0
- **Status:** COMPLETED. **Completion:** 100% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed 2027-01-02
- **Issue or opportunity:** The pass is a consumable that belongs to a 4-week season. `buy()` used the time the call returned, restore used the store's `purchaseDate`: a delayed order stamped in season N but returning in N+1 counted for N+1 and, after a restore, for N. (The Eggstillion Show Pass is the only season pass; the Fair Pass is Spudillion's.)
- **Proposed solution:** `buy()` uses `transaction.purchaseDate`, falling back to now. The rule is now one rule: a pass counts for the season of the store's order time, in buy, listener and restore.
- **Acceptance criteria:**
  - [x] Purchase before the change counts for the old season, after for the new season
  - [x] buy() and restore agree
  - [x] One pass per season
  - [x] Test
- **Implementation details and files modified:** js/shop.js, test/purchase-test.mjs
- **Commit or PR reference:** 0441d72 on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** test/purchase-test.mjs PASSED (mock, clock faked). Not verified against a real Play order timestamp. Evidence: test/purchase-test.mjs section 10; test/show-test.mjs line 174
- **Outstanding risks and external dependencies:** A player who taps in the last seconds of a season gets the next season's pass if the store stamps it after the change.
- **Owner approval needed:** Optional: a grace rule.
- **Next action:** Owner may add a grace rule for purchases in the last hours of a season (not built).
- **Status history:** 2027-01-02 identified, audited, status set to COMPLETED.

### BOTH-008: Persistent player identity across reinstalls

- **Project:** Eggstillion. **Category:** Identity. **Priority:** P0
- **Status:** BLOCKED. **Completion:** 30% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Today: RevenueCat anonymous id (appUserID null, never logIn). A reinstall gets a new id; purchases come back through Restore purchases (the Google account). The save survives only through a save code, or cloud save (dormant: Play Games project id 0), or possibly Android Auto Backup (allowBackup=true, not verified).
- **Proposed solution:** Options in PRE_LAUNCH_AUDIT.md: (a) keep anonymous + Restore + cloud save, (b) Play Games id as RevenueCat app user id after sign-in, (c) Firebase anonymous auth. Nothing implemented.
- **Acceptance criteria:**
  - [x] Current behaviour documented
  - [ ] Owner decision
- **Implementation details and files modified:** none
- **Commit or PR reference:** none on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** None (documentation). Evidence: js/shop.js (configure with appUserID null); android strings.xml game_services_project_id = 0
- **Outstanding risks and external dependencies:** Decision blocks BOTH-CLD-001 and the meaning of a restored save.
- **Owner approval needed:** Yes.
- **Next action:** Owner decision (see PRE_LAUNCH_AUDIT.md section 6).
- **Status history:** 2027-01-02 identified, audited, status set to BLOCKED.

### EGG-009: Cloud-save conflict and purchase reconciliation

- **Project:** Eggstillion. **Category:** Save integrity. **Priority:** P0
- **Status:** PARTIALLY COMPLETED. **Completion:** 75% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Reproduced by reading and then by test: choosing the cloud save when this phone had bought a coin pack after the cloud save was made kept the phone's order id (merge of `credited`) but replaced its coins, so the coins were lost for good. Merge of permanent purchases, Show passes, first-purchase discounts and orders was already correct (existing tests).
- **Proposed solution:** `savePickingCloud` (js/cloud.js): the order ids this phone paid out and the cloud save did not are left out, so the store history pays them again once, into the chosen save, at the next launch. Permanent purchases are still merged.
- **Acceptance criteria:**
  - [x] Older save restored over newer purchases does not lose permanent items
  - [x] Coins from this phone's orders are paid once into the chosen save
  - [x] No double payment on repeat
  - [ ] Real Play Games conflict rule (dormant)
- **Implementation details and files modified:** js/cloud.js, test/purchase-test.mjs
- **Commit or PR reference:** 0441d72 on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Tests PASSED (mock). Cloud code is dormant in this build. Evidence: test/purchase-test.mjs section 9; test/cloud-test.mjs; test/show-test.mjs
- **Outstanding risks and external dependencies:** An Egg Jar order replays as the chosen save's current jar contents, not the amount paid on the other phone. Replay needs the store to be reachable.
- **Owner approval needed:** None.
- **Next action:** Real test with Play Games once game_services_project_id is set.
- **Status history:** 2027-01-02 identified, audited, status set to PARTIALLY COMPLETED.

### BOTH-003: Google Play Billing verification

- **Project:** Eggstillion. **Category:** Purchase reliability. **Priority:** P0
- **Status:** BLOCKED. **Completion:** 10% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** No Play account (D-U-N-S), so nothing can be verified against Google.
- **Proposed solution:** Plan written.
- **Acceptance criteria:**
  - [x] Licence-test plan prepared
  - [ ] Run
- **Implementation details and files modified:** none
- **Commit or PR reference:** none on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Not run: BLOCKED. Evidence: GOOGLE_PLAY_BLOCKERS.md
- **Outstanding risks and external dependencies:** Play account.
- **Owner approval needed:** Yes (account).
- **Next action:** Play Console account, then run the licence-test plan.
- **Status history:** 2027-01-02 identified, audited, status set to BLOCKED.

### EGG-010: Orientation claims (manifest is portrait)

- **Project:** Eggstillion. **Category:** Store accuracy. **Priority:** P0
- **Status:** COMPLETED. **Completion:** 100% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed 2027-01-02
- **Issue or opportunity:** The manifest locks portrait (`android:screenOrientation="portrait"`, AndroidManifest.xml:19). All 10 store listing files say the game plays upright or on its side, line 32 of each (for example en.md: "Play upright or on its side, on phones, foldables and tablets"). README.md:22 says "Plays in portrait or landscape"; DEVICE-TEST.md:39 tests rotating to landscape. The website (/projects/sandbox/Spudillion-Webpage, read only) makes no landscape claim. Tablet screenshots are portrait (1200x1920, 1600x2560). The web/PWA build does have a landscape layout.
- **Proposed solution:** Report only.
- **Acceptance criteria:**
  - [x] Store text, screenshots, website and docs checked
- **Implementation details and files modified:** none
- **Commit or PR reference:** none on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Search of store/, docs and website (grep and image sizes). Evidence: store/listings/*.md:32; README.md:22; DEVICE-TEST.md:39
- **Outstanding risks and external dependencies:** Listing text contradicts the owner's decision.
- **Owner approval needed:** Yes: approve removing the line from the 10 listings (and README/DEVICE-TEST).
- **Next action:** Owner edits the 10 listing files and README (this cycle only reports).
- **Status history:** 2027-01-02 identified, audited, status set to COMPLETED.

### EGG-011: Performance (headless Chromium only)

- **Project:** Eggstillion. **Category:** Performance. **Priority:** P0
- **Status:** PARTIALLY COMPLETED. **Completion:** 60% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** No defect found. Chromium rows: cold start to the title 134-138 ms and into the game 575 ms (median of 7, returning player); frame interval p99 16.8 ms in normal play and in a fox game (the headless browser locks frames to 60 Hz, so this shows no dropped frames but not script cost); JS heap 7.1 MB at start, 7.3 MB after 10 minutes and a GC (no growth); applyOffline for 30 days 0.1 ms; no page errors.
- **Proposed solution:** None needed.
- **Acceptance criteria:**
  - [x] Cold start (Chromium)
  - [x] Frame time normal and pet game (Chromium)
  - [x] Heap after 10 minutes (Chromium)
  - [x] applyOffline 7 and 30 days (Chromium and Node)
  - [~] 30+ minutes of simulated time: the Node sim ran 30 minutes and the 90-day playtest; the browser ran 10 real minutes
  - [ ] Device, battery, thermal, crash, ANR: MANUAL VERIFICATION REQUIRED
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Headless Chromium, software rendering, 390x844. Evidence: docs/prelaunch/evidence/perf-chromium.json; test/lifecycle-test.mjs; docs/prelaunch/evidence/scripts/perf.js
- **Outstanding risks and external dependencies:** Chromium numbers do not predict a low-end phone.
- **Owner approval needed:** None.
- **Next action:** Device run: cold start, frame time, battery, thermal, ANR (DEVICE-TEST.md).
- **Status history:** 2027-01-02 identified, audited, status set to PARTIALLY COMPLETED.

### EGG-012: Lifecycle

- **Project:** Eggstillion. **Category:** Reliability. **Priority:** P0
- **Status:** PARTIALLY COMPLETED. **Completion:** 70% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** One defect found later in the cycle, see EGG-012a below (timers running while hidden). Cold launch with 3 hours pending pays once and shows What's new, Daily gift, Welcome back in turn (one modal at a time). Five visibility cycles do nothing. Three resume events after 2 hours away pay once. A clock set back 5 days pays nothing and does not bring yesterday's daily back. Offline is capped at 8 hours (30 days pays the same as 8 hours).
- **Proposed solution:** None needed for the cases above; EGG-012a fixes the background-timer case.
- **Acceptance criteria:**
  - [x] pause/resume, visibility (Chromium, events simulated)
  - [x] cold launch with pending payout
  - [x] clock set back and date change (Node)
  - [x] no duplicate modals
  - [ ] Real Android lifecycle (appStateChange, process death): MANUAL VERIFICATION REQUIRED
- **Implementation details and files modified:** test/lifecycle-test.mjs
- **Commit or PR reference:** 9582ee2 on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** test/lifecycle-test.mjs PASSED; Chromium script PASSED (no page errors). Evidence: test/lifecycle-test.mjs; docs/prelaunch/evidence/lifecycle-chromium.json
- **Outstanding risks and external dependencies:** Android appStateChange is a different path from the browser event.
- **Owner approval needed:** None.
- **Next action:** Device run: background/foreground, notifications, date change on a phone.
- **Status history:** 2027-01-02 identified, audited, status set to PARTIALLY COMPLETED.

### EGG-012a: Timers that keep running in the background swallow the time away (cross-port of Spudillion 305afbb)

- **Project:** Eggstillion. **Category:** Reliability. **Priority:** P0
- **Status:** COMPLETED. **Completion:** 100% (browser and Node; phone not tested)
- **Dates:** identified 2027-01-02 (Spudillion finding); reproduced and fixed 2027-01-02
- **Issue or opportunity:** REPRODUCED YES, on `main` cb06126 and on this branch before the fix. Headless Chromium on a fake clock (Playwright `page.clock`): hide the page, advance the clock 2 h (the 10 s `save`, the 30 s `ensureDaily` and the tick each fire once while hidden), show the page. Result: no Welcome back popup and the total moved 50,000 to 50,008 (about 2 h of 12 hens unpaid). Cause: `save()` and `tick()` set `lastSeen = Date.now()` and `seenNow()` moves `maxNow` up to now, and `applyOffline()` starts from `max(lastSeen, maxNow)`. The same happens through Android's `appStateChange` path when the phone wakes the page before the resume event, and after a background kill the last save would carry the wrong `lastSeen`. The earlier EGG-012 browser run dispatched visibility events with no time passing between them, which is why it did not see this.
- **Proposed solution:** `markAway()` (js/state.js, after `seenAtLoad`) freezes the game clock in `G.seenAtAway` when the page is hidden (js/main.js visibilitychange) or Android pauses (`onPause`), after the normal save. While it is set, `save()`, `tick()` and `seenNow()` do not move `lastSeen` or `maxNow` past it. `applyOffline()` starts from it once and clears it; `load()` clears it. Cold-launch handling (`seenAtLoad`) and the Collective swap (`since`) are unchanged.
- **Acceptance criteria:**
  - [x] 2 h hidden, then shown: one Welcome back for 2h 0m, farm paid (browser: total 50,000 to 53,608)
  - [x] A save, tick and daily check while away keep `lastSeen` and `maxNow` at the time it went away (Node)
  - [x] A cold start after a background kill pays the time away (Node)
  - [x] A second resume pays nothing; a clock set back while away pays nothing (Node)
  - [ ] Real Android background/foreground: MANUAL VERIFICATION REQUIRED
- **Implementation details and files modified:** js/state.js (markAway, save, tick, seenNow, applyOffline, load), js/main.js (visibilitychange, onPause), test/lifecycle-test.mjs, docs/prelaunch/evidence/scripts/lifecycle-fakeclock.js, sw.js (v58)
- **Commit or PR reference:** see the cross-port commit on `prelaunch/cycle-1` (not pushed)
- **Tests performed and evidence:** `node test/lifecycle-test.mjs` PASSED (fails on the old code: `S.markAway is not a function`; the browser script is the real before/after). Browser script: main cb06126 FAIL 1/3, this branch after the fix PASS 3/3 (`docs/prelaunch/evidence/egg-012a-before-after.txt`; `egg-012a-before.txt` is the branch before the fix).
- **Outstanding risks and external dependencies:** The `appStateChange` handler calls the same two functions but was not run on Android.
- **Owner approval needed:** None.
- **Next action:** Device run of the same case (DEVICE-TEST.md).
- **Status history:** 2027-01-02 identified, reproduced, fixed, status set to COMPLETED.

### EGG-RET-001: Regression: tutorial completion

- **Project:** Eggstillion. **Category:** Retention. **Priority:** P1
- **Status:** ALREADY IMPLEMENTED. **Completion:** 100% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed 2027-01-02
- **Issue or opportunity:** Existing test covers tut=99 on completion. The clear-finish-reload-progress path was missing.
- **Proposed solution:** Added to test/lifecycle-test.mjs.
- **Acceptance criteria:**
  - [x] Clear tutorial, finish, reload, normal progression
- **Implementation details and files modified:** test/lifecycle-test.mjs
- **Commit or PR reference:** 9582ee2 on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** PASSED (automated). Evidence: test/review-test.mjs, test/lifecycle-test.mjs (fresh player: finish, reload, keep playing; mid-tutorial reload keeps the step)
- **Outstanding risks and external dependencies:** None.
- **Owner approval needed:** No.
- **Next action:** None.
- **Status history:** 2027-01-02 identified, audited, status set to ALREADY IMPLEMENTED.

### EGG-RET-002: Regression: Auto Hatchery and Egg Collector offline

- **Project:** Eggstillion. **Category:** Retention. **Priority:** P1
- **Status:** ALREADY IMPLEMENTED. **Completion:** 100% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed 2027-01-02
- **Issue or opportunity:** Long offline intervals compared with expected totals.
- **Proposed solution:** 8 h pays exactly cashRate x offlineEff x 8 h (ratio 1.0000); 7 and 30 days pay the same as 8 h (cap); 2 h x 4 = 8 h; an Auto Hatchery + Egg Collector farm earns while away.
- **Acceptance criteria:**
  - [x] Long intervals match expected totals
- **Implementation details and files modified:** test/lifecycle-test.mjs
- **Commit or PR reference:** 9582ee2 on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** PASSED (automated). Evidence: test/lifecycle-test.mjs; test/review-test.mjs; test/roadmap-test.mjs
- **Outstanding risks and external dependencies:** None.
- **Owner approval needed:** No.
- **Next action:** None.
- **Status history:** 2027-01-02 identified, audited, status set to ALREADY IMPLEMENTED.

### EGG-RET-003: Simulations at 5 min, 30 min and day 1, 3, 7, 14, 30, 90

- **Project:** Eggstillion. **Category:** Retention. **Priority:** P1
- **Status:** COMPLETED. **Completion:** 100% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed 2027-01-02
- **Issue or opportunity:** SIMULATION (bots, SEED=12345, aligned to 4 Jan 2027), not real players. Spending: casual, casual-sensible, regular, hardcore and idler spend nothing (Pro: no); regular-pro buys Pro Farmer; regular-buys-boosts buys boosts. Tables are in QA_TEST_RESULTS.md.
- **Proposed solution:** None.
- **Acceptance criteria:**
  - [x] Profiles and checkpoints
  - [x] Deterministic seed
  - [x] Labelled simulation
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** node test/playtest.mjs 90 <profile> aligned (SEED=12345). Evidence: docs/prelaunch/evidence/playtest-90d-seed12345.txt, docs/prelaunch/evidence/playtest-90d-idler-seed12345.txt, docs/prelaunch/evidence/playtest-90d-paying-seed12345.txt
- **Outstanding risks and external dependencies:** Bots are not players. 5 and 30 minute rows come from the milestone minutes the bots print, not from separate runs.
- **Owner approval needed:** No.
- **Next action:** None.
- **Status history:** 2027-01-02 identified, audited, status set to COMPLETED.

### EGG-RET-004: Existing retention features

- **Project:** Eggstillion. **Category:** Retention. **Priority:** P1
- **Status:** ALREADY IMPLEMENTED. **Completion:** 100% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed 2027-01-02
- **Issue or opportunity:** Verified by re-running the tests (all PASSED) and the playtest output (first pet 1.6-3.9 min, orders 0.97 a day for casual, tier 5 on day 7, starter breeds by day 11 for casual).
- **Proposed solution:** None.
- **Acceptance criteria:**
  - [x] Welcome back
  - [x] Early pet
  - [x] Orders
  - [x] Season tier-5 look
  - [x] Starter collections
  - [x] Farming story
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Automated and simulation evidence; no real player. Evidence: test/roadmap-test.mjs (Welcome back, kitten goal, farming story, tier-5 look, starter breeds), test/orders-test.mjs (Bakery orders)
- **Outstanding risks and external dependencies:** None.
- **Owner approval needed:** No.
- **Next action:** None.
- **Status history:** 2027-01-02 identified, audited, status set to ALREADY IMPLEMENTED.

### EGG-CMP-001: Competitive proposals (brief section 4)

- **Project:** Eggstillion. **Category:** Competitive. **Priority:** P2
- **Status:** UNDER REVIEW. **Completion:** 20% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** The SPEC does not contain brief section 4. Nothing was implemented.
- **Proposed solution:** The existing roadmap in docs/RETENTION-REVIEW.md section 6 is the closest map; proposals still need scoping.
- **Acceptance criteria:**
  - [ ] Each proposal mapped and sized
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** None. Evidence: docs/RETENTION-REVIEW.md section 6 (roadmap P1 to P4)
- **Outstanding risks and external dependencies:** Missing input.
- **Owner approval needed:** Yes (input).
- **Next action:** Owner sends brief section 4 text; map each proposal to existing systems.
- **Status history:** 2027-01-02 identified, audited, status set to UNDER REVIEW.

### BOTH-MON-001: Product catalogue count against "about 175"

- **Project:** Eggstillion. **Category:** Monetisation. **Priority:** P2
- **Status:** COMPLETED. **Completion:** 100% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed 2027-01-02
- **Issue or opportunity:** Eggstillion has 88 products: 74 non-consumable and 14 consumable (12 coin-pack ids, Egg Jar, Show Pass). Spudillion has 89. Together 177, which matches "about 175". Per game it is not 175. No duplicate ids.
- **Proposed solution:** None.
- **Acceptance criteria:**
  - [x] Count verified
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** tools/products.mjs, tools/catalogue.mjs. Evidence: node tools/products.mjs
- **Outstanding risks and external dependencies:** None.
- **Owner approval needed:** No.
- **Next action:** None.
- **Status history:** 2027-01-02 identified, audited, status set to COMPLETED.

### BOTH-MON-002: Store regrouped into four categories with progressive disclosure

- **Project:** Eggstillion. **Category:** Monetisation. **Priority:** P2
- **Status:** REVIEW REQUIRED. **Completion:** 30% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Current Store: chips Coins, Today, then the slots feather, comb, hat, costume, acc, pet, theme. Coins page: Free rewards (watch an ad, boost, skip), Boosts, Specials (Pro Farmer, Starter Pack, Egg Jar, Show Pass), Skill coin packs. Costume page: costumes and seasonal packs. No progressive disclosure for new players.
- **Proposed solution:** Not built.
- **Acceptance criteria:**
  - [x] Current structure described
  - [ ] Owner decision
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** None. Evidence: js/ui.js lines 1146-1205
- **Outstanding risks and external dependencies:** Moves the passes and supporter items; touches 9 translations.
- **Owner approval needed:** Yes.
- **Next action:** Owner decision.
- **Status history:** 2027-01-02 identified, audited, status set to REVIEW REQUIRED.

### BOTH-MON-003: Purchase description accuracy

- **Project:** Eggstillion. **Category:** Monetisation. **Priority:** P2
- **Status:** PARTIALLY COMPLETED. **Completion:** 80% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Checked: coin bonus percentages (+9, +18, +25, +40 against the 120-coin pack), Starter Pack (x2 egg cash, applies to offline because it multiplies egg value: sim.mjs), Pro Farmer (double time away, ads skipped but still 10 a day), Show Pass (3 looks, 10 Treats, 264 coins a season: verified by reading showReward for seasons 1-3), season packs. Inaccuracy: the Egg Jar text says it saves 1 coin per coin earned and opens at 60; it does not say the jar stops filling at a cap (300, +50 per jar bought) and that each jar pays 10% more per level. Description of Pro Farmer in the Store says "time away earns double", which is true within the 8-hour away cap (Long Nap skill raises it to 24 h); the cap is not mentioned.
- **Proposed solution:** Report. No text changed (each change needs 9 translations).
- **Acceptance criteria:**
  - [x] Progression, offline and currency descriptions checked
  - [ ] Jar and away-cap wording
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Code reading, catalogue output, node calculation for the pass. Evidence: tools/catalogue.mjs descriptions; js/ui.js:1128, 1049, 1072
- **Outstanding risks and external dependencies:** Minor.
- **Owner approval needed:** Approve wording.
- **Next action:** Decide on the Egg Jar wording (needs 9 translations).
- **Status history:** 2027-01-02 identified, audited, status set to PARTIALLY COMPLETED.

### BOTH-MON-004: Age and consent settings

- **Project:** Eggstillion. **Category:** Monetisation. **Priority:** P2
- **Status:** REVIEW REQUIRED. **Completion:** 40% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** `requestConsentInfo({ tagForUnderAgeOfConsent: false })` is hard-coded. It matches "13 and over" as the only audience (PLAY-FORMS.md section 5, Families not targeted). Regional consent: the UMP form is shown when status is REQUIRED (EEA, UK); with canRequestAds false no ad loads. Under-16 rules differ by EU country; `false` declares the user is not under the age of consent. Nothing changed.
- **Proposed solution:** Document only.
- **Acceptance criteria:**
  - [x] Documented
  - [ ] Legal advice
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** None. Evidence: js/shop.js:166
- **Outstanding risks and external dependencies:** Regulatory.
- **Owner approval needed:** Yes (legal).
- **Next action:** Owner decision and legal advice.
- **Status history:** 2027-01-02 identified, audited, status set to REVIEW REQUIRED.

### BOTH-MON-005: Test ad units in development builds

- **Project:** Eggstillion. **Category:** Monetisation. **Priority:** P2
- **Status:** COMPLETED. **Completion:** 100% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed 2027-01-02
- **Issue or opportunity:** Dev builds: the unit ids are empty, so ads are off and the Store says ads are in the Android app. A developer who sets a unit id gets Google test ads while ADS_TESTING is true (initializeForTesting and isTesting). The release guard rejects ADS_TESTING other than false, sample ad unit ids and the sample manifest app id (the repo still has Google's sample app id in AndroidManifest.xml:32, correct for development).
- **Proposed solution:** Guard extended (EGG-001).
- **Acceptance criteria:**
  - [x] ADS_TESTING and release guard verified
- **Implementation details and files modified:** tools/release-guard.mjs
- **Commit or PR reference:** af3860a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** PASSED (automated). Evidence: js/shop.js:13-21, 162-174; test/release-guard-test.mjs
- **Outstanding risks and external dependencies:** None.
- **Owner approval needed:** No.
- **Next action:** None.
- **Status history:** 2027-01-02 identified, audited, status set to COMPLETED.

### BOTH-MON-005a: Development and CI debug builds using real ads (cross-port of Spudillion c439922)

- **Project:** Eggstillion. **Category:** Monetisation. **Priority:** P0
- **Status:** ALREADY IMPLEMENTED. **Completion:** 100% (Node)
- **Dates:** identified 2027-01-02 (Spudillion finding); checked 2027-01-02
- **Issue or opportunity:** REPRODUCED NO. Spudillion keeps `ADS_TESTING = false` in git, so its debug APK used real ads. Eggstillion keeps `export const ADS_TESTING = true;` (js/shop.js:21). What each build uses: **debug/dev** (`npm run android:debug`, `sync`, the CI debug APK, the PWA): the file is copied unchanged (`tools/build-www.mjs`), so `initializeForTesting` and `isTesting` are true and Google's test ads are used (and with an empty ad unit, ads are off). **Release** (`RELEASE=1`, tag or manual workflow run, `android:release`, `ios:release`): `tools/release-guard.mjs` refuses unless the line is exactly `= false`, and the workflow checks the built bundle for `ADS_TESTING = false` and the sample AdMob id. Checked by running `node tools/build-www.mjs` (www/ has `true`) and `RELEASE=1 RELEASE_PLATFORM=android node tools/build-www.mjs` (refused, 4 problems).
- **Proposed solution:** No code change. One consequence to know: the owner flips the line to `false` by hand before a release; a debug build made after that flip would show real ads (Spudillion's `SPUD_ADS_TESTING` override would prevent that; not ported, because it would be new behaviour and the owner has not decided between the two designs, see BOTH-004).
- **Acceptance criteria:**
  - [x] Source is in test-ads mode; both AdMob calls use only `ADS_TESTING`
  - [x] A development build's www/ copy has test ads
  - [x] A release build is refused while the flag is not `false` (existing guard tests)
- **Implementation details and files modified:** test/release-guard-test.mjs
- **Commit or PR reference:** see the cross-port commit on `prelaunch/cycle-1` (not pushed)
- **Tests performed and evidence:** `node test/release-guard-test.mjs` PASSED.
- **Outstanding risks and external dependencies:** Real AdMob behaviour untested (no account).
- **Owner approval needed:** Optional (BOTH-004).
- **Next action:** None.
- **Status history:** 2027-01-02 identified, checked, status set to ALREADY IMPLEMENTED.

### BOTH-A11Y-001: Accessibility audit

- **Project:** Eggstillion. **Category:** Accessibility. **Priority:** P2
- **Status:** PARTIALLY COMPLETED. **Completion:** 60% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Exists: reduced-motion CSS (6 media rules) and JS checks, vibration toggle, high-contrast setting, TEXT SIZE setting (Settings, Text size: `--text`, so the brief's "text size gap" is not a gap), aria-labels on HUD buttons (index.html 11, ui.js 9), game canvas has an aria-label, live region for toasts. Gaps: touch targets: of 104 distinct controls across the 8 tabs and Settings at 390x844, 87 are under 48 px, 57 under 44 px and 6 under 24 px. Smallest: volume sliders (16 px high), the privacy link (17 px), "Chickens go here" and "Send chickens here" buttons (22 px high), the Store plus button (24x24), Collective and Pets buttons (34x26), the toast close (26x26). One unlabelled input (rooster name, shows its value). The farm canvas actions are not reachable by screen reader (no keyboard or accessibility tree for coops). Colour-only information was not audited (needs a manual pass).
- **Proposed solution:** Report.
- **Acceptance criteria:**
  - [x] Existing features recorded
  - [x] Touch targets measured (Chromium bounding boxes)
  - [ ] Screen reader and colour-only (manual)
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Playwright script, headless Chromium. Evidence: docs/prelaunch/evidence/a11y-chromium.json; docs/prelaunch/evidence/scripts/a11y.js
- **Outstanding risks and external dependencies:** Play Store pre-launch report may flag touch targets.
- **Owner approval needed:** Yes: which to fix.
- **Next action:** Owner picks which gaps to close in cycle 2.
- **Status history:** 2027-01-02 identified, audited, status set to PARTIALLY COMPLETED.

### BOTH-MKT-001: Listing accuracy

- **Project:** Eggstillion. **Category:** Marketing. **Priority:** P1
- **Status:** REVIEW REQUIRED. **Completion:** 70% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Changes needed: (1) Remove "Play upright or on its side" (line 32, 10 files). (2) Reword "Cloud saves with Google Play Games" (line 31) until the Play Games id is set, or make sure it is live at launch: the cloud code is dormant (strings.xml game_services_project_id 0). The website help page (help.html:77) says the same. (3) The first screenshot (`screenshots/*-00.png`) is the title screen, not gameplay; gameplay starts at 01. (4) The description never mentions pets, collections (Heritage Breeds), minigames (three pet games), the County Show seasons or Bakery orders, all of which exist. (5) No claim of real multiplayer or Collective online was found in the listings (good). Website help says online teams are coming and practice players run on the phone (accurate).
- **Proposed solution:** List only.
- **Acceptance criteria:**
  - [x] Checked
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Reading and image inspection. Evidence: store/listings/*.md; store/screenshots/en-00.png
- **Outstanding risks and external dependencies:** Listing rejects or misleads.
- **Owner approval needed:** Yes.
- **Next action:** Owner approves edits to store/listings and screenshots.
- **Status history:** 2027-01-02 identified, audited, status set to REVIEW REQUIRED.

### BOTH-MKT-002: Data safety and content rating drafts

- **Project:** Eggstillion. **Category:** Marketing. **Priority:** P1
- **Status:** REVIEW REQUIRED. **Completion:** 70% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Checked against behaviour: ads (rewarded only, 10 a day, npa) match code. The Data safety table and the content-rating answer declare Firebase Collective data ("Google Firebase (account ID ...)", "Yes, names only" for user interaction) although Collectives are practice-only today and no Firebase code exists (only js/collective.js service stub). That over-declares relative to the minimal-data decision and to privacy.html ("practice teams, nothing stored online"). Either submit without the Firebase rows until Stage 2, or keep them knowingly. Orders, farming story and milestones are saved on the phone only: correct to leave out. Feedback email: opens the player's email app, nothing sent by the game: correct. `allowBackup=true` (Android Auto Backup to the player's own Google account) is not mentioned in the forms.
- **Proposed solution:** List only.
- **Acceptance criteria:**
  - [x] Checked
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** Reading. Evidence: store/PLAY-FORMS.md
- **Outstanding risks and external dependencies:** Policy rejection or an inaccurate declaration.
- **Owner approval needed:** Yes.
- **Next action:** Owner chooses how to handle the Firebase rows before submission.
- **Status history:** 2027-01-02 identified, audited, status set to REVIEW REQUIRED.

### BOTH-CLD-001: Firebase and community

- **Project:** Eggstillion. **Category:** Cloud. **Priority:** P2
- **Status:** BLOCKED. **Completion:** 10% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Teams and Top 100 stay practice (owner decision).
- **Proposed solution:** Designs exist.
- **Acceptance criteria:**
  - [ ] Firebase project
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** None. Evidence: FIREBASE.md, MULTIPLAYER.md, GOOGLE_PLAY_BLOCKERS.md
- **Outstanding risks and external dependencies:** External.
- **Owner approval needed:** Yes.
- **Next action:** D-U-N-S, organisation accounts, Firebase project.
- **Status history:** 2027-01-02 identified, audited, status set to BLOCKED.

### BOTH-INF-001: Shared studio infrastructure

- **Project:** Eggstillion. **Category:** Infrastructure. **Priority:** P3
- **Status:** DEFERRED. **Completion:** 25% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Recommendation only: DEFERRED. Duplicated between the two repos: js/shop.js, js/cloud.js, js/native.js, js/i18n.js, js/namecheck.js (identical), js/names.js, js/util.js, tools/release-guard.mjs, check-lang.mjs, build.mjs, build-www.mjs, products.mjs, play-products.mjs, catalogue.mjs, the android workflow. Reason to defer: two repos with hand-kept copies work, and a shared package adds a release dependency before launch.
- **Proposed solution:** None.
- **Acceptance criteria:**
  - [x] List made
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** diff of files. Evidence: PRE_LAUNCH_AUDIT.md section 8
- **Outstanding risks and external dependencies:** Drift between the copies (this cycle changed the guard, build.gradle, workflow and shop.js in Eggstillion only).
- **Owner approval needed:** No.
- **Next action:** Revisit after both games are live.
- **Status history:** 2027-01-02 identified, audited, status set to DEFERRED.

### BOTH-ANA-001: Analytics with consent

- **Project:** Eggstillion. **Category:** Analytics. **Priority:** P2
- **Status:** REVIEW REQUIRED. **Completion:** 30% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed not yet
- **Issue or opportunity:** Conflicts with the minimal-data decision. Options (RETENTION-REVIEW section 5): 1 nothing leaves the phone, use Play Console reports (recommended to start); 2 a local "journey" log (already built: the farming story in the save, shown in My stats and sent only through Send feedback); 3 opt-in anonymous counts through Firebase after D-U-N-S.
- **Proposed solution:** Not built.
- **Acceptance criteria:**
  - [x] Options recorded
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** None. Evidence: docs/RETENTION-REVIEW.md section 5
- **Outstanding risks and external dependencies:** Privacy policy and Data safety change for option 3.
- **Owner approval needed:** Yes.
- **Next action:** Owner decision.
- **Status history:** 2027-01-02 identified, audited, status set to REVIEW REQUIRED.

### BOTH-QA-001: Test categories and the sideloadable APK

- **Project:** Eggstillion. **Category:** QA. **Priority:** P2
- **Status:** COMPLETED. **Completion:** 100% (estimated; verified only where the status is COMPLETED or ALREADY IMPLEMENTED)
- **Dates:** identified 2027-01-02; commenced 2027-01-02; last updated 2027-01-02; completed 2027-01-02
- **Issue or opportunity:** CI builds app-debug.apk on every push and PR. Install: open the run on GitHub, download the artifact `eggstillion-debug-apk` (a zip), unzip, copy app-debug.apk to the phone and open it (allow "install unknown apps" for the app you opened it from), or `adb install app-debug.apk`. It uses test ads and an empty store key (read-only Store). Details in RELEASE_CHECKLIST.md. Test categories: see QA_TEST_RESULTS.md.
- **Proposed solution:** None.
- **Acceptance criteria:**
  - [x] CI produces the APK
  - [x] Install steps documented
  - [ ] Installed on a device (no device)
- **Implementation details and files modified:** none
- **Commit or PR reference:** n/a on `prelaunch/cycle-1` (no PR; not pushed)
- **Tests performed and evidence:** GitHub API (artifact list). Evidence: GitHub Actions run on main cb06126 (success): artifact eggstillion-debug-apk (17,084,683 bytes, not expired)
- **Outstanding risks and external dependencies:** None.
- **Owner approval needed:** No.
- **Next action:** None.
- **Status history:** 2027-01-02 identified, audited, status set to COMPLETED.

## Test table
Methods: A = automated (Node), B = browser (headless Chromium), S = simulation (bots), D = physical device, R = real player. No D or R test was possible.

| Test ID | Action ID | Description | Method | Expected | Actual | Status |
|---|---|---|---|---|---|---|
| T-01 | EGG-001 | test/release-guard-test.mjs: guard rules, repo refused under RELEASE=1, workflow and scripts shape | A | pass | "release guard OK"; fails on the baseline workflow | PASSED |
| T-02 | EGG-001 | GitHub Actions run of the release path | D/CI | guard stops a build with test keys | not run (no push) | NOT RUN |
| T-03 | EGG-002/003 | Gradle reads version.properties, release without keystore fails, checksums step | CI | as described | no Gradle or SDK in the sandbox | BLOCKED |
| T-04 | EGG-005 | test/save-test.mjs: crash windows, quota, damaged saves, newer-build save, size | A | pass | "save OK"; 2 cases fail on baseline | PASSED |
| T-05 | EGG-005 | Storage quota and Auto Backup on a phone | D | measured | not possible | MANUAL VERIFICATION REQUIRED |
| T-06 | BOTH-001 / EGG-007 / EGG-009 | test/purchase-test.mjs (mock store): once-only credit, pending, offline, death, refunds, replay 1900, cloud pick, Show Pass at rollover | A | pass | "purchases OK"; fails on baseline | PASSED |
| T-07 | BOTH-003 | Licence-tester purchases on Google Play | D | see GOOGLE_PLAY_BLOCKERS.md | no account | BLOCKED |
| T-08 | EGG-011 | Cold start, frame time, heap (10 min), applyOffline in Chromium | B | no growth, no drops | see evidence/perf-chromium.json | PASSED |
| T-09 | EGG-011 | Device performance, battery, thermal, crash, ANR | D | measured | not possible | MANUAL VERIFICATION REQUIRED |
| T-10 | EGG-012 | test/lifecycle-test.mjs and evidence/scripts/lifecycle.js | A, B | paid once, no stacked modals | passed; no page errors | PASSED |
| T-11 | EGG-012 | Android appStateChange, process death | D | as expected | not possible | MANUAL VERIFICATION REQUIRED |
| T-12 | EGG-RET-001/002/004 | tests in review-test, roadmap-test, orders-test, lifecycle-test | A | pass | all passed | PASSED |
| T-13 | EGG-RET-003 | playtest bots 90 days, seed 12345 (6 profiles) | S | see QA_TEST_RESULTS.md | recorded | PASSED (simulation) |
| T-14 | BOTH-A11Y-001 | touch target measurement, 104 controls | B | 48 px | 87 under 48 px | FAILED (as a finding, not a code test) |
| T-15 | BOTH-QA-001 | CI debug APK artifact exists | CI (API) | artifact present | 17.1 MB, run on cb06126 | PASSED |
| T-16 | all | full suite, sims, build, 9 language checks | A, S | pass | all passed | PASSED |
| T-17 | EGG-012a | test/lifecycle-test.mjs (background timers, cold start after kill, clock set back) | A | time away kept and paid once | "lifecycle OK"; old code has no markAway | PASSED |
| T-18 | EGG-012a | evidence/scripts/lifecycle-fakeclock.js: 2 h hidden on a fake clock | B | one Welcome back, farm paid | main cb06126 and branch before the fix: FAIL (0 popups, +8); after: PASS 3/3 (Welcome back 2h 0m, +3,608) | PASSED |
| T-19 | BOTH-001a | test/purchase-test.mjs section 11: death at every write point of a credit; applyCloud keys | A | coins and order id kept or lost together | "purchases OK"; single-key design, not reproducible | PASSED |
| T-20 | EGG-005a | test/save-test.mjs: empty, invalid, whitespace main save; missing key; no autosaves; new player | A | farm restored from autosave | fails on cb06126 (0 !== 4242); after: "save OK" | PASSED |
| T-21 | BOTH-MON-005a | test/release-guard-test.mjs: debug build copy has test ads; release refused | A | test ads in dev, refused in release | "release guard OK" | PASSED |

## Blocked register
| ID | Blocked by | Work done | Next step when unblocked |
|---|---|---|---|
| BOTH-003 | Play Console account (D-U-N-S) | licence-test plan | run it |
| BOTH-CLD-001 | D-U-N-S, Firebase project | designs exist (FIREBASE.md, MULTIPLAYER.md) | build Stage 2 |
| BOTH-008 | owner decision | current behaviour documented | decide identity option |
| EGG-001/002/003 (partly) | no Gradle, SDK or CI access here | code and tests done | run the workflow and a local bundleRelease |
| EGG-011, EGG-012 and EGG-012a, EGG-005 (partly) | no physical device | Chromium and Node results | DEVICE-TEST.md |

Full detail: GOOGLE_PLAY_BLOCKERS.md.

