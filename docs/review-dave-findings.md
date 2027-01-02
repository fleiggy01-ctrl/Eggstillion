# Eggstillion: independent check of the "Dave" audit

Repo `/projects/sandbox/Eggstillion`. Fixes are on branch `fix/review-dave` (one commit, `87611c7`, from `main` at `e6a6c7e`; not pushed, `main` untouched).
Scratch scripts and raw output: `/projects/sandbox/qa/review-dave/egg/` (`pt.mjs` = `test/playtest.mjs` plus instrumentation, `pt-main.mjs` = the same against unmodified `main`, `c1.mjs` tutorial, `c2.mjs` offline, `sweep.sh` 20-seed sweeps, `sweep-results.txt`, `evidence/`).
All numbers are from the bots in `test/playtest.mjs` (28-day runs start Monday 4 Jan 2027, `aligned`). `casual` uses a random buyer, so its milestone times vary by seed; I give the seed-12345 run (the repo default) and the median of 20 seeds. `regular` is nearly deterministic.

## Verdicts at a glance

| # | Claim | Verdict | Fix |
|---|-------|---------|-----|
| 1 | Tutorial leaves `tut` at 6, goal display needs 99 | Confirmed, but the bar is not hidden. Two smaller things are permanently missing. A related bug is worse (see 1b) | Committed |
| 2 | Auto Hatchery does nothing offline | Confirmed exactly | Committed |
| 3 | Early offline rewards weak before automation; automation timings | Partly. Timings differ for casual; a bigger gap exists after buying farm 2 | Options only |
| 4 | Regular players wait ~20 min with nothing to buy | Confirmed, but only from farm ~63 on, and the 20 min is the session length | Options only |
| 5 | Rebuilding six coops across 100 farms is repetitive | Partly. Time cost vanishes by farm ~15; tap cost stays | Options only |
| 6 | Heritage Breeds too late for casual | Confirmed | Options only |
| 7 | First-session targets | Core action, first upgrade, cosmetic, milestone met. Automation and pet/collectible missed by 3 to 10x | Options only |
| 8 | Seasonal | Confirmed: no cosmetic in the first 5 tiers (free looks at tier 15 and 30) | Owner decision |
| 9 | Recommendations that already exist | Mostly already done (table below) | n/a |
| 10 | Analytics | None collected; only local counters | n/a |

## 1. Tutorial completion value: confirmed

Evidence: `js/tutorial.js:36` `tutorialActive = () => G.s.tut < STEPS.length` (6 steps), `tickTutorial` only does `G.s.tut++` (`tutorial.js:46`), while `skip()` (`:39`) sets 99. `js/ui.js:389` `tutDone = s.tut >= 99` and `js/ui.js:313` `G.s.tut < 99` are the only two readers of 99. Reproduced in `c1.mjs`: after the four state changes that finish steps 0..5, `tut = 6`, `tutorialActive() = false`, closing toast fired, `tut >= 99` false.

What the player actually lost after a normal finish (not a hidden bar):
- The goal bar is still shown ("Next goal: ..."), but the **Goals button** (`ui.js:439-443`) never appears. Only players who tapped Skip get it.
- The **hold tip** ("hold a Buy button to keep buying", `ui.js:313`) is never shown to normal finishers, the group that most needs it.
- `tut` is in `RESET_KEEPS` (`state.js:1347`), so it stays 6 forever, even through Reset.

Right after the tutorial a player gets one toast ("You're a real farmer now! ... build more coops", `main.js:699`) and the goal bar. Balloons, the daily-gift offer and "Saving up?" hints start (they check `tutorialActive()`, which was already right).

Fix (committed): `tutorial.js` sets `tut = 99` when the last step completes, and `tickTutorial` also repairs any save that sits at 6..98 (existing players, cloud saves). Regression: `test/review-test.mjs` section 1 (fails before: `actual: 6, expected: 99`).
Impact: no economy or save-format change; `tut` only moves 6 -> 99. Restores the Goals shortcut and the hold tip.

### 1b. Missed by the audit: the "Next goal" bar points at Generation 2 for a new player

Root cause: achievement progress is `statValue / goal` (`ui.js:1699`, and the bar width in the Achievements panel `ui.js:1730`). The `gen` stat starts at 1, so "Reach generation 2" is **50% done on day 0** and beats every real goal below 50%.
Measured with the bots (share of play seconds in which the bar showed `gen_2`): first 5 minutes casual **62%**, regular **53%**, idler 39%; the first hour casual 13%, regular 4%. A new player's bar reads "Next goal: Reach generation 2 (1/2)", a goal that needs all 99 farms (regular bot: day ~50, hardcore day 22, casual not within 120 days).
Fix (committed): `achProgress(a)` in `state.js` (gen goals count from `gen - 1`, so 0% at generation 1), used by the goal bar and the Achievements bars. The displayed "1 / 2" text is unchanged, so no translations were needed. Regression: `review-test.mjs` section 2.

## 2. Auto Hatchery offline: confirmed exactly

`applyOffline` (`state.js:1077`, old lines 1093-1098) used `q.eggRate * elapsed * offlineEff`, where `eggRate = chickens / interval` with the chickens the coop has *now*. It never called the hatch logic, and it skipped everything when `cashRate <= 0` (so an empty farm with the Auto Hatchery did nothing at all).

Reproduction (`c2-main.mjs` on `main`, 1 chicken, `hu.autohatch = 1`, 8 h away):
- without Egg Collector: chickens 1 (active play: 4), 12 eggs in the nests (same as active, nest cap)
- with Egg Collector: chickens 1, offline cash **3,600**; active play for the same 8 h with the same automation: **28,793**. That is 0.125x instead of the intended 0.5x (`offlineEff`).

Fix (committed): `awayHatch(teff)` in `state.js`. It runs the hatch loop in away time (`elapsed * offlineEff * Pro awayMult`): one hatch per `hatchTime * autoMul`, `batch + twin` chickens (twins as an average), fills the selected coop, then the next open coop, exactly like `tick()`, and returns chicken-seconds per coop so eggs lay from the growing flock. After the fix: offline cash 14,397.8 vs active 28,793 = 0.5000 (the `offlineEff`). It does not roll Heritage Breeds, count daily or County Show hatch tasks, or crow; `hatched` (and so achievements) does count.
Edge cases tested in `review-test.mjs` section 3: full coop moves `sel` to the next coop; 100 s away gives exactly the hatches that fit; empty farm fills; twins, batch 7 and six coops stay within caps; nests still cap eggs without the Collector; future or NaN `lastSeen`, `-5`, a `1e6 h` gap give finite non-negative results; six coops with 20 hatch levels, Long Nap 16 and 24 h away run in under 200 ms (loop ends as soon as every coop is full).
Not changed: the reminder in `main.js remind()` still estimates nest-fill from today's chickens (slightly late with the Auto Hatchery and no Collector).

Impact on progression (bots, 28 days, before -> after): regular farm 81 -> 81, tier 30 on day 19 both; casual farm 18 -> 18 (County Show tier 19 -> 20); idler farm 29 -> 31. At minute 10 (regular) a 2 h absence pays 2.03M -> 3.34M and 8 h pays 8.1M -> 13.4M, because 37 more chickens hatch. Nothing breaks the economy: this is the intended 0.5x away rate applied to the farm the player would have had.

## 3. Early offline rewards and automation timing

Automation times (minutes of play from the start), `main` and fix builds give the same numbers:

| | Audit | Seed 12345 | Median of 20 seeds (min..max) |
|---|---|---|---|
| casual Egg Collector | 8.5 | 9.3 | 5.3 (3.8..13.5) |
| casual Auto Hatchery | 18 | 11.5 | 9.7 (3.8..24.8) |
| casual coop 2 | 9.3 | 3.8 | 5.3 (3.0..21.3) |
| casual farm 2 | 27 | 18.8 | 19.3 (13.5..29.3) |
| regular Egg Collector | 8.3 | 8.7 | 8.7 (8.3..8.7) |
| regular Auto Hatchery | 8.7 | 9.3 | 9.0 (9.0..9.3) |
| regular coop 2 | 5 | 5.3 | 5.3 (5.0..5.3) |
| regular farm 2 | 25.7 | 25.7 | 25.7 (25.7..26.0) |

Regular matches the audit within 0.6 min. The casual figures do not reproduce (the audit's casual numbers look like one unlucky seed; spread is 3x).

Offline return, measured by probing the bot's save at a minute of play (`pt.mjs CHECK=...`, fix build; `eggs`/cash gained by applying 2 h and 8 h away):

| bot, minute of play | state | 2 h | 8 h | for scale |
|---|---|---|---|---|
| casual 3 | no automation | nest eggs worth 20 | 20 | cheapest upgrade 39 |
| casual 5 | none | 59 | 59 | cheapest 39 |
| casual 8 | none | 263 | 263 | cheapest 61 |
| casual 10 | Egg Collector | 515,400 cash | 2,061,000 | farm 2 costs 1,500,000 |
| regular 10 | both | 3,344,000 | 13,380,000 | farm 2 costs 1,500,000 |
| regular 25 | both | 3.5e9 | 1.4e10 | farm 2 costs 1,500,000 |
| casual 25 (just bought farm 2) | none | 59 (nest) | 59 | cheapest 56 |

Verdict: **partly**. Before the Egg Collector a return pays only what the nests hold (`eggCap = 3 x coop space`: 20 to 260 cash), which buys 0 to a few cheap upgrades (casual's first return, day 1, 5 h later: nest value 21 vs cheapest 39: nothing). Once the Collector exists the return is large.

Bigger finding the audit missed: **buying a farm wipes the automation** (`startHomeFarm`, `state.js:434`: `s.hu = {}`; only the Generation perk Heirloom Hatchery restores it, and only from generation 2). The casual bot's next three returns after farm 2 (6.9 h, 8 h, 5 h) paid **0 cash** (27, 94, 132 eggs in the nests) until it rebought the Collector on day 3. Experiment (not committed): keep the Egg Collector through new farms (`KEEPAUTO=1`) -> the same returns pay 20,169 / 11.3M / 19.6M cash. It barely moves progression (casual farm at day 28: median 20.0 -> 20.5; regular 80 -> 80).

Options for the owner (measured, 20 seeds, 28 days; columns are medians):

| option | casual EC / AH / farm 2 (min) | regular EC / AH / farm 2 | farm at day 28 (casual / regular) |
|---|---|---|---|
| baseline | 5.3 / 9.7 / 19.3 | 8.7 / 9.0 / 25.7 | 20 / 80 |
| Auto Hatchery and Egg Collector price x0.5 | 5.3 / 7.3 / 20.5 | 7.3 / 8.0 / 25.7 | 20 / 80 |
| price x0.25 | 5.3 / 6.4 / 18.8 | 6.0 / 6.7 / 25.7 | 19.5 / 80 |
| Egg Collector kept on new farms | same | same | 20.5 / 80 |
| Collector + Hatchery kept | same | same | 20 / 80 |
| buy farm 2 as soon as affordable (bot behaviour) | farm 2 15.8 | farm 2 **10.3** | 22.5 / **84** |

Price cuts move automation by 1 to 3 min (the audit wants 2 to 3 min; the shop only offers them after coop 2 and a few upgrades, so it cannot reach 3 min by price alone). Keeping the Collector is the cheapest fix for the dead returns after farm 2 and changes progression by under one farm.
Note on the bot: the regular bot reaches farm 2 at 25.7 min only because it keeps buying upgrades first (it holds 1.1e10 cash against a 1.5M farm at minute 25). A player who buys farm 2 when affordable gets it at about 10 min. The audit's "farm 2 at 25.7" is a bot artifact, not a wall.

## 4. Waits without an affordable upgrade

`longest wait with nothing to buy` (bot, 28 days, with generations on): casual **3.0 min** (farm 3); regular **20.0 min** (day 16, farm 70); hardcore **48.4 min** (farm 92). `pt.mjs` also logs every gap of 5 min or more between purchases (`GAPS`):
- regular, farms 1 to 29: none; farms 30 to 59: 16 gaps, max 12.7 min; farms 60 to 89: **79 gaps, 34 of them 10 min or more, 14 of 15 min or more**. First 15-min gap at farm 63 (day 12).
- The 20.0 is the whole 20 min evening session (21:00) with no purchase: the wait continues into the next session; the offline income then pays for it.
- hardcore farms 60 to 89: 123 gaps, 40 of 15 min or more (max 47.6).
The game's own "Saving up?" hint (`main.js:134 stuckCheck`, after 3 idle minutes, once per farm) fired 35 times for regular. So the claim is confirmed for farm 60+, with mitigation already present. Farm length at these farms: regular 30 min (farm 60), 64 min (61), 75 min (farm 90); hardcore 20, 66, 76 min.

## 5. Rebuilding six coops across 100 farms

Bot, 60 days, `NOGEN=1`, time from buying the farm to having all six coops plus Auto Hatchery plus Egg Collector, and how long the farm lasts:

| farm | regular: rebuilt after | farm length | hardcore: rebuilt after | farm length |
|---|---|---|---|---|
| 2 | 8.7 min | 18.0 min | 2.7 | 23.4 |
| 10 | 1.3 | 6.3 | 0.7 | 4.5 |
| 30 | 0 | 2.7 | 0 | 4.1 |
| 60 | 0 | 29.7 | 0 | 19.9 |
| 90 | 0 | 74.7 | 0 | 75.6 |

From farm 15 the starting cash alone (`farmStartCash(n) = 50 n^2 1.12^n`, `data.js:156`) pays for coops 2 to 6 (37,780) plus both automations (2,100): the rebuild is one shop visit. The previous farm's cash/s is regained after 0.7 to 1.3 min (regular) and 3.6 to 8 min (hardcore). What remains is taps: by code, each coop is two taps (`askBuyCoop` confirm), plus two House buys and the first coop upgrades: at least ~15 taps a farm, ~1,500 across 99 farms (estimate from the UI flow, not measured). What already helps in generation 1: Seed Money skill (+25% starting cash a level, 10 levels, `data.js:734`), Land Deal/farm discounts, coop gadgets (Feed Hopper, Rain Barrel, Egg Robot give new coops free Coop Space and Laying Speed), and Heritage Breed farm discounts. **Farmhands and Heirloom Hatchery only apply after generation 1**: Golden Feathers come only from `startGeneration` (`state.js:460`; the repeat-farm feather at `:422` needs `gen > 1`).
Verdict: **partly**. Not a time problem; a tap-count problem. Options (features, need approval): a one-tap "Rebuild like last farm" on the new-farm popup that buys what the start cash allows; or the Collector kept through farms (section 3); or Farmhands unlockable before generation 2.

## 6. Heritage Breeds for casual: confirmed

`BREEDS.startFarms = 29` (`data.js:1010`, farm 30). Casual (12 min/day) is on farm **18** at day 28 (median of 20 seeds 20, range 17 to 23) and reaches farm 30 on **day ~50** (10.6 h played), with 5 of 24 breeds at day 120 (5 of 5 seeds I ran: 5/24, farm 49 or 50). Regular: farm 30 at 3.1 h (day 4), 6 breeds by day 17, 9 of 24 at day 28. Hardcore: earlier still. Option (tuning, not changed): lower `startFarms` (casual is on farm 21 at about day 32). Each breed bonus is small (1.5 to 3% per breed in the bot output), so moving the start changes early power only slightly; it mainly moves when the collecting goal starts.

## 7. First-session milestones vs the audit's targets

From the bots, minutes of play (seed 12345; casual sessions are 3, 4, 5 min, regular 10, 15, 10, 20):

| Target | casual | regular | Met? |
|---|---|---|---|
| core action in 30 s (first hatch / first egg tapped) | 2 s / 6.6 s | 0.6 s / 4 s | Yes (bot reaction times; the tutorial points at each step) |
| first upgrade in 1 min | 1.5 min | 0.67 min | regular yes, casual 30 s late |
| first automation in 2 to 3 min | Egg Collector 9.3, Hatchery 11.5 (20-seed median 5.3 / 9.7) | 8.7 / 9.3 | **No**, 3 to 4x |
| cosmetic/collectible/pet in 3 to 5 min | First Basket straw hat 1.6, glasses (1k eggs) 6.5, kitten (farm 2) **18.8** | hat 1.2, glasses 4.4, kitten **25.7** | cosmetic yes; pet no (kitten comes with farm 2; a trophy popup shows for each achievement, `main.js:249`) |
| milestone + next objective in 5 to 10 min | coop 2 at 3.8, Full coops ach. 3 coops 6.0, Proud Parent 11.6; goal bar shown | coop 2 5.3, 3 coops 8.0, Proud Parent 6.3 | Yes. Objective was misleading until fix 1b |
| first return worthwhile + purchase | day 1, 5 h later: nest 21 cash vs cheapest 39 (nothing); 7 min played: 385 cash vs 61; 12 min: 4.5M cash (Collector) | day 1 12:00 (10 min played): 8.1M cash, cheapest 1,637 | casual's first return is the weak spot; second is fine |

## 8. County Show

28-day season, `aligned`, with the daily gift, pet games and claims (bots): casual tier 5 / 10 / 15 / **19** at days 7 / 14 / 21 / 28 (20 with the fix); regular 11 / 22 / **30 on day 19** (d28 30, 11 days spare); hardcore reaches tier 30 on day 14. Track: free tier rewards are coins/cash/pet XP/boosts; cosmetics only at tier 15 (`Feathers`) and 30 (`Scarf`) (`data.js showReward`, free `[[15,'feather'],[30,'acc']]`). Casual gets the first look on about day 21, regular about day 10. Confirmed: **no cosmetic in tiers 1 to 5**. Treats have no free route, by design (`SHOW.treatEvery`, paid track only). No change made.

## 9. Recommendations that already exist

| Audit suggestion | Status | Where |
|---|---|---|
| Breed display | Done. Breeds walk out in their colours and live in the pen; Me > Breeds has the 6 sets | `main.js:183`, `drawBreedHens main.js:422`, `ui.js:1740 panelBreeds` |
| Visual coop progression | Done. Coop look tiers by upgrade levels, plus coop gadgets drawn on coops | `data.js:87 coopTier`, `main.js:386`, `COOP_TECH` |
| Farm milestones | Done. 46 achievements incl. a coop gadget every 5 farms, with trophy popup | `data.js:608-650`, `main.js:249` |
| Delivery challenges | No feature by that name. Equivalent: 3 daily challenges, 3 weekly County Show tasks, the visitor balloon | `ensureDaily state.js:861`, `SHOW_TASKS`, `VISITOR data.js:815` |
| Daily gift calendar that does not reset | Done. The 7-day calendar advances by claims (`cal.n`), a missed day does not reset it | `state.js:793 calIndex`, `claimCal` |

## 10. Analytics

`privacy.html` says: no real names or emails; progress stays on the device (plus Google Play Games cloud save if used); AdMob only on a tapped Watch button; RevenueCat for purchases only, "no usage analytics"; Top 100 is simulated on the phone (`LEADERBOARD.apiUrl = null`, `leaderboard.js:13`, so `submitScore` sends nothing); Collectives are practice teams with nothing sent. No analytics SDK is in `package.json` or `js/`. Local-only counters exist: `playTime`, `created`, `taps`, `hatched`, `ach`, `firstUsed` (Me > My stats). There is no milestone timing telemetry, so none of the first-session numbers above can be measured from real players. Adding any event collection would need a privacy-policy change first.

## Other issues found (with evidence)

1. Goal bar points at Generation 2 (1b, fixed).
2. Automation is lost on every new farm, so the first returns after farm 2 pay nothing for casual players (section 3). Design choice; options quantified.
3. A daily-gift offer is shown only when the title screen's Play is pressed (`main.js:638`), not during the tutorial and not again that session. A new player finishing the tutorial in session 1 is first offered the gift on the next launch (the gift stays claimable in the Daily tab). Minor; not changed.
4. The bar and hold tip were tied to the tutorial value (fix 1).
5. Regular bot shows farm 1 solved by about minute 15 (325k cash/s at 15 min vs a 1.5M farm): upgrades bought after that are wiped by the farm purchase. Balance question for the owner, not a bug.

## Changes on `fix/review-dave`

- `js/state.js`: `awayHatch`, `applyOffline` uses chicken-seconds and no longer skips an empty farm with the Auto Hatchery; `achProgress`.
- `js/tutorial.js`: stores 99 on completion and repairs saves at 6..98.
- `js/ui.js`: goal bar and achievement bars use `achProgress`.
- `test/review-test.mjs` (new): 3 groups; fails on `main` (tutorial `6 != 99`, offline "the coop is filled"), passes after.
- `sw.js` v53 -> v54; `dist/eggstillion.html` rebuilt with `node tools/build.mjs` (bundle parses).
- No player-visible text changed, so no translation or `tools/i18n-keys.json` update was needed.
- Green after the change: `node test/sim.mjs 5` ("rules OK"), show, generation, treat, collective, pets, names, cloud, egg, chorus tests, and `review-test.mjs`.
- Not checked: running the real UI in a browser (no DOM tests exist); `tools/check-lang.mjs` was not run because no strings changed.
