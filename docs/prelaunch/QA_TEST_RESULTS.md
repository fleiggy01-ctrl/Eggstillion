# Eggstillion QA test results (cycle 1)

Date: 2 Jan 2027. Baseline `cb0612675e29844362003e9148490ed2a7a3f29a`. Final code commit before the docs: `9582ee2` (plus the docs commit). Node v24.24.0; headless Chromium 151 (Playwright); Linux sandbox, no device, no Android SDK, no Gradle.
Raw output and scripts are in `docs/prelaunch/evidence/` (`tests-after.txt` is the full run). Results are split by method. "Not run" is never reported as passed.

## A. Automated (Node)
| Suite | Baseline (cb06126) | After (this branch) |
|---|---|---|
| chorus, cloud, collective, egg, generation, names, orders, pets, review, roadmap, show, treat (12 files) | PASSED | PASSED |
| `release-guard-test.mjs` (new) | n/a | PASSED |
| `save-test.mjs` (new) | n/a | PASSED (fails on baseline `js/`: first failing case in evidence/defects-before-fix.txt) |
| `purchase-test.mjs` (new) | n/a | PASSED (fails on baseline) |
| `lifecycle-test.mjs` (new) | n/a | PASSED |
| `node test/sim.mjs 5` | PASSED ("rules OK") | PASSED |
| `node test/sim.mjs 30` | not run at baseline | PASSED |
| `node tools/build.mjs` | PASSED (dist 1,730,516 bytes) | PASSED (1,734,753 bytes) |
| `tools/check-lang.mjs` for de es pt id ru hi ja ko zh | OK, 1551 keys each | OK, 1551 keys each |

Test counts: 16 `*-test.mjs` files, all passed, 0 failed.
Other simulators run for the record (S): `egg-sim`, `fox-sim`, `chorus-sim` at 60 and `collective-sim` ran without error; their printed "casual score" lines are design notes from the existing tools, not failures.

Commands:
```
for t in test/*-test.mjs; do node $t; done
node test/sim.mjs 5 ; node test/sim.mjs 30
node tools/build.mjs
for l in de es pt id ru hi ja ko zh; do node tools/check-lang.mjs $l; done
```

### Regression evidence for the fixes
`evidence/defects-before-fix.txt`: with the baseline `js/` restored, `test/purchase-test.mjs` fails ("the offline message does not promise 'not charged' ...") and `test/save-test.mjs` fails ("when the main save does not fit because of autosave copies ..."). `evidence/guard-test-vs-old-workflow.txt`: `test/release-guard-test.mjs` run against the baseline workflow file fails ("the workflow has a guard step, a release www step and a bundle step").

## B. Browser (headless Chromium, 390x844, software rendering, service worker blocked)
Scripts: `evidence/scripts/perf.js`, `lifecycle.js`, `a11y.js`, run with `PW_ARGS="--enable-precise-memory-info" PLAYWRIGHT_BROWSERS_PATH=/inner_container/opt/playwright node /projects/sandbox/qa/run-pw.cjs <script>` against `python3 -m http.server` on the repo.

| Measure (EGG-011) | Result |
|---|---|
| Cold start, new player: title interactive / rooster screen up | 134 ms / 193 ms (median of 5) |
| Cold start, returning player: load / title interactive / in game | 116 ms / 138 ms / 575 ms (median of 7; worst in game 591 ms) |
| Frame interval, normal play with taps, 20 s | 1202 frames, mean 16.65 ms, p99 16.8 ms, 0 over 33 ms |
| Frame interval, fox pet game, 15 s | 901 frames, mean 16.65 ms, p99 16.8 ms, 0 over 33 ms |
| JS heap over 10 minutes of tapping | 7,103 KB at 0; 8,629 KB peak at 1 min; 7,269 KB at 10 min; 7,286 KB after GC |
| Frames after 10 minutes | 481 frames, p99 16.8 ms |
| `applyOffline`, 1 / 7 / 30 days away (ms) | 0.8 / 0.1 / 0.1 ms, each paid 28,800 s (the 8 h cap); eggs 0 because the seed farm has no Egg Collector |
| Page errors | 0 |

Limits: headless Chromium locks frames to 60 Hz, so the frame figures show no dropped frames but not script cost; this is not a phone. 30 minutes of simulated time ran in Node (`sim.mjs 30`) and 90 days in the playtest; the browser soak was 10 real minutes.

Lifecycle (EGG-012, `evidence/lifecycle-chromium.json`): a save with 3 h pending, cold launch: popups in order What's new, Daily gift, Welcome back ("You were away 3h 0m"), one at a time; cash 0 to 5,400 once. Five hide/show cycles with no time passing: no popup, no payout. Three resume events after 2 h away: cash +3,600 once. Resume with Settings open: one modal card. Reload: save read back. No page errors. The visibility events were dispatched by script, not by Android.

Accessibility (BOTH-A11Y-001, `evidence/a11y-chromium.json`): 104 distinct visible controls across 8 tabs, sub-tabs and Settings; 87 under 48 px in the smaller dimension, 57 under 44 px, 6 under 24 px. Smallest: three 16 px volume sliders, the privacy link (17 px), two coop-target buttons (22 px), the Store plus button (24x24), Collective and Pets buttons (34x26), toast close (26x26). One input without a label (rooster name). Bounding boxes in CSS pixels, not dp on a phone.

## C. Simulation (bots, seed 12345, aligned to Mon 4 Jan 2027; SIMULATION, not players)
`SEED=12345 node test/playtest.mjs 90 all aligned` (28 min), `... 90 idler aligned`, and `... 90 regular-pro|regular-buys-boosts aligned`. Spending: casual, casual-sensible, regular, hardcore and idler spend nothing (the output says "Pro: no", no boosts bought); regular-pro buys Pro Farmer; regular-buys-boosts buys skill-coin boosts. Where a New Generation has started the farm number restarts (g = generation).

Farm number reached:
| Profile | Day 1 | Day 3 | Day 7 | Day 14 | Day 30 | Day 90 | Minutes played when reached |
|---|---|---|---|---|---|---|---|
| casual (random buyer) | 1 | 2 | 5 | 12 | 29 | 50 | first skill 0.8, coop 2 1.5, kitten 3.9, Auto Hatchery 4.5, Egg Collector 6.8, all 6 coops 12.8, farm 2 22.8 |
| casual-sensible | 1 | 4 | 10 | 31 | 62 | 99 | first skill 0.8, kitten 2.5, coop 2 3.8, Hatchery and Collector 6.0, 6 coops 7.8, farm 2 13.5 |
| regular | 4 | 29 | 57 | 70 | 85 | 92 g5 | first skill 0.3, kitten 2.1, coop 2 3.3, Collector 6.7, Hatchery 7.3, 6 coops 10.3, farm 2 24.7 |
| hardcore | 20 | 56 | 71 | 91 | 80 g3 | 66 g24 | first skill 0.1, coop 2 0.5, kitten 1.6, Collector 3.3, Hatchery 3.5, 6 coops 5.8, farm 2 29.5 |
| idler (mostly offline, 4 min a day) | 1 | 2 | 6 | 13 | 44 | 82 | first skill 0.5, coop 2 2.5, kitten 2.5, Hatchery and Collector 6.0, 6 coops 6.5, farm 2 9.0 |
| regular-pro (pays) | 4 | 29 | 59 | 74 | 95 | 92 g8 | |
| regular-buys-boosts (pays) | 4 | 33 | 64 | 79 | 45 g2 | 5 g16 | |

5 and 30 minute checkpoints come from the minutes-played milestones above, not from separate runs. By 5 minutes of play every non-paying bot has coop 2 and the kitten; the farmhouse automation (Auto Hatchery, Egg Collector) is bought between 3.3 and 7.3 minutes; by 30 minutes the casual bots are on farm 2, the regular and hardcore bots have farm 2 and all 6 coops. The casual random buyer gets the kitten at 3.9 min (goal: 5) and Bakery orders at 0.97 a day.

## D. Physical device: none available
| Test | Status |
|---|---|
| Cold start, frame time, battery, thermal, crash, ANR | MANUAL VERIFICATION REQUIRED |
| Android lifecycle (appStateChange, process death), notifications | MANUAL VERIFICATION REQUIRED |
| WebView storage quota, Auto Backup restore | MANUAL VERIFICATION REQUIRED |
| Sideloading the CI debug APK | MANUAL VERIFICATION REQUIRED |
| Purchases against Google Play, rewarded ads, Play Games | BLOCKED (no account; see GOOGLE_PLAY_BLOCKERS.md) |

## E. Real players
None. No claim in this cycle rests on a real player.

## F. CI (GitHub Actions)
- The "Android build" run on `main` (`cb06126`) succeeded and produced `eggstillion-debug-apk` (17,084,683 bytes, checked with the GitHub API).
- The modified workflow (`.github/workflows/android.yml`) and the Gradle changes have NOT run: NOT RUN / BLOCKED. The YAML was not parsed by a YAML tool.

## Test categories (BOTH-QA-001)
1. Rules and economy (Node): `test/sim.mjs`, per-feature `*-test.mjs`.
2. Purchase, save, cloud and release safeguards (Node, mocked): `purchase-test`, `save-test`, `cloud-test`, `release-guard-test`.
3. Lifecycle and offline (Node and Chromium): `lifecycle-test`, `evidence/scripts/lifecycle.js`.
4. Translations: `tools/check-lang.mjs` for 9 languages.
5. Simulations of player types: `test/playtest.mjs`, mini-game sims, `collective-sim`.
6. Browser performance and accessibility (Chromium): `evidence/scripts/`.
7. Device and Play checks: `DEVICE-TEST.md` and GOOGLE_PLAY_BLOCKERS.md (manual).

## G. Cross-port of Spudillion's cycle-1 fixes (EGG-012a, BOTH-001a, EGG-005a, BOTH-MON-005a)
| Item | Reproduced (baseline cb06126, then this branch) | After the change | Evidence |
|---|---|---|---|
| EGG-012a background timers (B, A) | Yes, both: 2 h hidden on a fake clock gives 0 popups and total 50,000 to 50,008 | PASS 3/3: Welcome back "2h 0m", total 53,608, no page errors; `lifecycle-test.mjs` adds the Node cases (save/tick/daily while away, cold start after kill, second resume, clock set back) | `evidence/scripts/lifecycle-fakeclock.js`, `evidence/egg-012a-before.txt` (branch before fix), `evidence/egg-012a-before-after.txt` (cb06126 FAIL, branch PASS) |
| BOTH-001a credit death (A) | No: the ledger is inside the save | `purchase-test.mjs` section 11: death at write 0 to 6 for a pack and a jar, coins and order id stay together, paid once after replay; `applyCloud` writes `_bak` and one key | `test/purchase-test.mjs` |
| EGG-005a empty save (A) | Yes, both: empty main save with 3 autosaves gives a new farm (coins 0, expected 4242) | Restored from the autosave, `restoredFrom` set, `_bak` kept; missing key restores; empty with no autosaves reports `saveLost`; new player unchanged | `test/save-test.mjs`, `evidence/egg-005a-before.txt` |
| BOTH-MON-005a ads (A) | No: git has `ADS_TESTING = true`; the dev www/ copy has `true`; `RELEASE=1` is refused | Test added for the dev copy and for both AdMob calls using the flag | `test/release-guard-test.mjs` |

Suite after the cross-port: all 16 `test/*-test.mjs` files pass, `node test/sim.mjs 5` prints "rules OK", `node tools/build.mjs` wrote dist (1,736,302 bytes), the nine `check-lang.mjs` runs report 1551 keys each (no new player-visible strings). Browser runs used `python3 -m http.server` on the repo and on a `git archive cb06126` copy. Android `appStateChange`, a real background kill and real AdMob remain MANUAL VERIFICATION REQUIRED (section D).
