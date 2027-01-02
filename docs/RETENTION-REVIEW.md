# Retention and competitive audit: Kiro's review of Dave's findings (2 Jan 2027)

This document is shared by Spudillion and Eggstillion; the same copy is in both repos at `docs/RETENTION-REVIEW.md`. Each game's detailed evidence (file and line references, raw numbers and scratch scripts) is in `docs/review-dave-findings.md`.

**How it was checked:**
- Both `main` branches were tested: Spudillion build 85 and Eggstillion sw v53.
- Each claim was reproduced with headless scripts against the real game modules, not the audit's numbers.
- Numbers come from the bot players in `test/playtest.mjs`. They are simulations, not real player data.
- Native Android device testing and real player behaviour have not been done yet.

## 1. Verdicts

| # | Dave's claim | Verdict | Status |
|---|---|---|---|
| 1 | Finishing the tutorial leaves `tut` at 6, not 99 (both games) | **Confirmed, in both.** After a normal finish, Spudillion never shows the goal bar, the "hold to buy" tip or "What's new". Eggstillion never shows the Goals button or the hold tip. Only players who tapped Skip got them. | **Fixed (P0 PRs).** Saves stuck at 6 are repaired on load. |
| 2 | Spudillion offline stops after 200 field harvests; 1.6M instead of about 8.69M | **Confirmed.** `awayPay` counts one crop per pass and stops after 200 passes (200 × 8,000 = exactly 1.6M). Active play has the same bug at 50 crops a tick, which Dave missed: on an early farm with a high rate, only about 2% of production was counted. No overflow or rounding problem, and the loop is fast (about 1 ms). | **Fixed (P0).** Offline now pays 100% of the model (about 0.5× active play by design). |
| 3 | Eggstillion Auto Hatchery does not hatch offline | **Confirmed exactly.** One chicken stayed one chicken after 8 h. Offline paid 3,600 instead of about 14,400. | **Fixed (P0).** Offline is now 0.5× active play, the game's away rate. Tested up to 24 h with 6 coops, in under 200 ms. |
| 4 | Early offline rewards are too small before automation | **Confirmed in both.** Spudillion pays $0 on a return before the Hired Hauler, and shows no Welcome-back popup at all when the basket is full. Eggstillion pays only what the nests hold before the Egg Collector, and buying a farm removes the automation, so the next returns pay 0. | Balance: **needs your approval** (options in section 3). |
| 5 | Hired Hauler comes too late for casual players | **Partly.** Dave's 24.8 and 12.3 min come from our random-buyer and cheapest-buyer bots, which never save up. Bots that follow the in-game suggestion get it at 9.3 min (casual) and 7.3 min (regular). The problem is **teaching players to save**, not the $1,500 price. A price cut barely helps players who don't save (random casual stays at 24.8 min even at $500). | Keep $1,500 (your rule). Proposal P1-2. |
| 6 | Eggstillion automation is late | **Partly.** Regular matches Dave. Casual is better than stated: the median over 20 seeds is Egg Collector 5.3 min and Auto Hatchery 9.7 min, against Dave's 8.5 and 18. | Proposal P1-3. |
| 7 | Eggstillion regular players wait up to 20 min without an affordable upgrade | **Confirmed, but only from about farm 63**, late game. The farm price curve change (1 Jan) already removed the 90-min waits. The "Saving up?" hint already shows. | Low priority. |
| 8 | Rebuilding 6 coops on 100 farms is repetitive | **Partly.** From farm 15 the starting cash pays for all six coops and both automations, so a rebuild takes almost no game time. What remains is about 15+ taps per farm. | Proposal P2-3. |
| 9 | Heritage Breeds come too late for casual players | **Confirmed.** Casual is on farm 18 on day 28, and the first breed needs farm 30 (about day 50). Spudillion heirlooms have the same problem: casual has 2 of 24 at day 90. | Proposal P2-2. |
| 10 | Seasonal tiers (casual 22/19, regular 30/30) | **Confirmed.** No cosmetic before tier 15 free (tier 10 on the pass). Casual reaches tier 15 around day 17–19. | Proposal P2-1. |
| 11 | Analytics | **Confirmed: nothing is collected.** Only local counters exist in the save, so none of the retention numbers can be measured today. | Decision needed (section 5). |

Dave also missed three problems:
- **Eggstillion "Next goal" bar.** New players saw "Reach generation 2 (1/2)", which looked half done, for 53–62% of their first five minutes. **Fixed (P0).**
- **Spudillion wasted taps.** Before the Hauler, casual players waste 69–94% of taps on a full basket: on day 2 only 6% of taps dig. This is probably the biggest early frustration in Spudillion.
- **Spudillion silent return.** Coming back with a full basket shows no popup at all, so the player can't tell anything happened.

## 2. First-session targets: where we stand

Minutes of play. Casual players play 3–5 minute sessions, regular players 10–20 minutes.

| Target | Spudillion casual / regular | Eggstillion casual / regular |
|---|---|---|
| Core action, 30 s | met / met | met / met |
| First upgrade, 1 min | 0.8 (sensible buyer) / 0.3 | met / met |
| First automation, 2–3 min | first tool 1.5 / 0.7 | Egg Collector 5.3 / 8.3 (**late**) |
| Cosmetic, collectible or pet, 3–5 min | cosmetic 0.6; **pet 12.8 / 11.1** (farm 2) | cosmetic met; **pet about 19 / 26** (kitten at farm 2) |
| Milestone + next objective, 5–10 min | farm 2 at 12.8 / 11.1; goal bar missing before the fix | met |
| First return: worthwhile offline + a purchase | **$0 before the Hauler** | **nests only before the Egg Collector; 0 after a new farm** |

The two clear gaps in both games are **the first return visit** and **the first pet**. Both are pacing decisions, so they need your approval.

## 3. Options measured (nothing committed)

- **Spudillion offline before the Hauler.** Paying the normal away rate before the Hauler would give a casual player $31k for a 2 h absence at minute 10, and $172k for 8 h. Together with a Welcome-back popup even when the basket is full, this fixes the silent return.
- **Spudillion "save for the Hauler" nudge.** Once the first tool is owned, the Upgrades row says to save for the Hired Hauler and shows progress. Players who follow the suggestion get the Hauler at 7–9 min instead of 12–25.
- **Eggstillion: keep the Egg Collector through new farms.** The casual bot's next three returns after farm 2 paid $20k, $11M and $20M instead of 0. Progression moves by under one farm at day 28.
- **Eggstillion automation prices.** Half price brings automation 1–2 min earlier, a quarter price 2–3 min earlier. Day-28 progress doesn't change. Keeping the Egg Collector through new farms does more.
- **First pet earlier.** Both games give the first pet at farm 2 (your earlier decision for Spudillion's brown dog and Eggstillion's kitten). One option is a starter pet at minute 3–5, for example after the tutorial or at the first achievement. Another is to keep farm 2 and show a "Your pet arrives at farm 2" teaser in the Pets menu from the start.

## 4. Where I disagree with Dave, or expect side effects

- **Hauler:** the fix is guidance, not the price. Your $1,500 rule holds.
- **Free Mysterious Pet Treats:** you decided Treats are a pass reward. A free route weakens the pass and the 17-Treat path to Mythical. If you want one, at most 1 free Treat per season at the last free tier is my suggestion. **Your call.**
- **Missed collections returning:** season looks already come back a year later (13-season cycle). Nothing is needed.
- **The daily gift calendar already doesn't reset** on a missed day. Keep it.
- **Analytics vs the minimal-data promise:** tracking funnels (tutorial done, first upgrade, when players stop) needs data leaving the phone, which the privacy policy and Play Data safety form currently say doesn't happen. See section 5.
- **Retention targets** (D1 30%, D7 10%, D30 5%) are reasonable for idle games. Without analytics they can't be measured, except through Play Console's own retention reports (installs and uninstalls, no event data). Play Console needs the D-U-N-S.
- **Earlier breeds and heirlooms:** keep the rare ones late. Only an early "starter set" should move, or the late-game goals lose value.
- **Multiplayer:** blocked anyway until Firebase, which needs the D-U-N-S. Dave's caution is right.

## 5. Analytics options (privacy-conscious)

1. **Nothing leaves the phone (recommended to start).** Use Play Console's built-in install, uninstall and retention reports, the pre-launch report and Android vitals. No code or policy change is needed.
2. **A local "journey" log in the save,** recording when the tutorial finished, the first upgrade, first automation, first pet, first farm 2, and offline claims. It's shown in Settings > My stats, and a player can send it with Send feedback if they choose. No policy change is needed beyond a line saying it is included in feedback emails they send.
3. **Opt-in anonymous aggregate counts** through Firebase once it exists: an ask-first toggle, no ID linking across installs, and counts only. This needs privacy policy and Data safety updates. It's after the D-U-N-S.

## 6. Roadmap

Complexity: S = under a day, M = 1–3 days, L = a week or more. Everything except P0 waits for your approval.

| Pri | Task | Games | Size | Depends on | Risk | Acceptance criteria |
|---|---|---|---|---|---|---|
| **P0** | Tutorial completion stores 99, stuck saves repaired | both | S | – | Repaired Spudillion players see "What's new" once | Regression test: normal finish gives 99, and a save with 6 loads as 99. **Done, PRs open** |
| **P0** | Spudillion offline and active crop caps | Spud | S | – | Offline pays more than before, as designed (30-day farm tables unchanged, within ±1 farm) | Offline = 100% of model; offline:active ≈ 0.5. Test **done** |
| **P0** | Eggstillion Auto Hatchery offline | Egg | S | – | Idlers slightly faster (+1 farm at day 30) | 1-chicken coop grows while away; offline = 0.5× active. Test **done** |
| **P0** | Eggstillion "generation 2 (1/2)" goal bar | Egg | S | – | – | New player's first goal starts at 0%. Test **done** |
| P1-1 | Worthwhile first return: Welcome-back even when the basket is full; Spudillion pays a small away rate before the Hauler | Spud (popup in Egg too) | S–M | – | Early pacing speeds up; check the Hauler still matters | 2 h at minute 10 pays ≥ $20k; popup always shows; 30-day tables within ±2 farms. **Eggstillion: done** (popup part; see 9) |
| P1-2 | "Save for the Hired Hauler" guidance | Spud | S | – | Nudge text needs 9 translations | Casual-sensible Hauler ≤ 12 min (from 12.8); random casual ≤ 18 |
| P1-3 | Keep the Egg Collector (and later the Auto Hatchery) through new farms | Egg | S | – | Generation perk "Heirloom Hatchery" loses value, so retune it | No empty return after farm 2; day-28 farms within ±1. **Done** (casual and regular pass, idler +6; see 9) |
| P1-4 | First pet earlier, or a teaser | both | S | Your decision | Changes an earlier decision | Pet or teaser seen by minute 5. **Eggstillion: done** (kitten at 3.1–4.8 min) |
| P1-5 | Analytics option 1 (and 2 if wanted) | both | S | Play Console (D-U-N-S) | None for option 1 | Journey shown in My stats (option 2). **Eggstillion: done** |
| P2-1 | Season: a free look at tier 5; keep the rest | both | S | – | Slight pass value shift | Casual sees a season cosmetic in week 1. **Eggstillion: done** (tier 5 on day 7) |
| P2-2 | Starter set of heirlooms/breeds earlier (Spudillion farm ~10 or first Replant; Eggstillion farm 10 as built), rare ones stay late | both | M | – | Bonuses stack earlier, so retune them | Casual finds ≥ 1 by day 14; hardcore completion date moves ≤ 10%. **Eggstillion: done, casual day 14 only for half the seeds** (see 9) |
| P2-3 | Fewer rebuild taps: new farms start with the coops already bought from the last farm, up to n | Egg | M | P1-3 | Faster late game | Rebuild ≤ 5 taps from farm 15; generation timing within ±10%. **Done** |
| P3-1 | Optional delivery orders (shared engine, themed per game) | both | L | P1 done | New economy source; Fair/Show points | Optional; measurable completion in sims. **Eggstillion: done** (Bakery orders, see 10) |
| P3-2 | Australian humour text pass (Spudillion tools, merchant, achievements) | Spud | M | Translations | Jokes must translate well | Owner approves the text |
| P3-3 | More farm milestones in Eggstillion | Egg | M | – | – | – **Done** (farms 10, 20 ... 100, see 10) |
| P4 | Real leaderboards, friend codes, farm visits | both | L | D-U-N-S, Firebase | Moderation, cost, cheating | Real and simulated rivals clearly labelled. **Eggstillion: P4-1 labels done, P4-2 design in `MULTIPLAYER.md`** (no backend code; see 10) |

**Shared between the games, with each its own flavour:** the Welcome-back and first-return rules (P1-1), the journey log (P1-5), the early season look (P2-1), the starter collections (P2-2) and delivery orders (P3-1) can use one design each, themed differently: potatoes and exploration in Spudillion, hens and collecting in Eggstillion.

## 7. Regression tests added
- Spudillion: `test/review-dave-test.mjs` (tutorial finish and repair, offline and active crop counting).
- Eggstillion: `test/review-test.mjs` (tutorial finish and repair, Auto Hatchery offline, coop hand-over, empty farm, bad timestamps, 24 h at 6 coops, the generation goal bar).
- Each fails on the old `main` and passes with the fix. All existing tests still pass.
- 30-day playtests, farm on day 1/7/14/30, before → after the P0 fixes:
  - Spudillion: casual 1/11/2/16 → same; regular 20/23/23/24 → same; idler 1/17/22/23 → same; hardcore 28/35/36/38 → 27/35/37/38.
  - Eggstillion: casual 1/5/10/20 → same; regular 4/58/66/80 → 4/58/67/81; idler 1/3/7/30 → 1/3/7/31; hardcore 20/71/84/92 → 21/71/85/93.

## 8. Working notes for Kiro and Dave
- Bots: `casual` buys at random, and the `*-sensible`, `*-reads-hints` and `*-guided` bots follow the game's suggestions. Quote both kinds when talking about a casual player.
- `tools/check-lang.mjs` needs a language code (`for l in de es pt id ru hi ja ko zh; ...`).
- The bundler only exports the first name in `export const A = 1, B = 2`. Use separate lines.
- The owner's standing rules:
  - Hired Hauler stays $1,500.
  - Opt-in rewarded ads only.
  - Treats are paid-pass only.
  - Minimal data.
  - Never commit to `main`; the owner merges.

## 9. Eggstillion: P1 and P2 built (3 Jan 2027, branch `feature/retention-roadmap`, sw v55)

Measured with `test/playtest.mjs` (28- and 30-day runs start Monday 4 Jan 2027, `aligned`). "8 seeds" = medians of seeds 1–8 with `SEED=` (scripts in `/projects/sandbox/qa/review-dave/egg-seeds.sh`, `egg-sum.py`, `egg-farms.py`). Before/after tables for every profile: `/projects/sandbox/qa/review-dave/egg-tables.txt` (raw output in `egg-before/`, `egg-after/`). The bots do not load saves, so the cold-start fix in P1-1 is not in the bot numbers.

| Item | What was built | Acceptance | Result |
|---|---|---|---|
| P1-1 Welcome back | The popup shows after any real absence over 5 minutes, also when nothing was earned, with the reason and one step: "Your coops were full. The Egg Collector collects while you're away." or "Your coops were empty. Tap the farmhouse…". It waits until the title, panels, pet games and visits are closed; two returns before it shows become one popup. **Bug found and fixed:** since the County Show (commit 3375e68), `load()` moved the phone-clock record to "now" before `applyOffline`, so a cold start (the app closed and opened again) paid nothing at all; only returns from the background paid. | popup always shows | Pass (browser at 390 and 320 px, `test/roadmap-test.mjs`) |
| P1-3 Automation through farms | The Auto Hatchery and Egg Collector, once bought, come with every new farm; a New Generation and Reset clear them; the Collective farm's levels start bare. Heirloom Hatchery now starts every farm with Warm Incubator and Faster Collector 1 level up per perk level (Bigger Clutch levels made hardcore runs 15–30% faster). Save field and levels unchanged. | no empty return after farm 2; day-28 farms ±1; hardcore generations ±10% | No empty return (the first return after farm 2 pays cash). Day 28, 8 seeds, this change alone: casual 20 → 20, regular 80 → 81, **idler 31 → 37**. Hardcore generations: all 33 runs within −7%…+7% |
| P1-4 Kitten | New goal "Kitten Pal: collect 500 eggs" gives the kitten; it is the second "Next goal" after the tutorial (after 100 eggs), with "Reward: your first pet!". Farm 2 no longer gives it; owners keep it (no duplicate trophy). Pets text updated. | ≤ 5 min casual-sensible and regular, ≤ 8 min random casual | casual-sensible 3.3, regular 3.1, random casual 4.8 (8 seeds: median 4.2, max 5.3), idler 3.0, hardcore 2.5 (before: 16.5 / 25.7 / 18.8). Pass |
| P1-5 Farming story | `journey` in the save: play time at the guided start, first upgrade, first automation, first pet, farms 2 and 5, generation 2, first pet game and first Show reward, plus returns and offline claims. Shown in Me > My stats; one line in the Send feedback email; privacy policy sentence (also copied to the website, not committed). Older saves show "Earlier". Kept by Reset. | shown in My stats | Pass |
| P2-1 Tier 5 look | A season Comb (colour of the season, one per 13 sets) on free tier 5; tiers 15 and 30 unchanged. | casual in week 1 | casual and casual-sensible reach tier 5 on day 7 (8 of 8 seeds). Pass |
| P2-2 Starter breeds | The Fluffballs set can be found from farm 10 (the first breed comes with the first hatch there, then 1.5 finds an hour of play, only these 4, no duplicates); the other 20 stay at farm 30. Me > Breeds says "Starter set: found from farm 10". | casual ≥ 1 by day 14; hardcore all-24 date ±10% | hardcore all 24 on day 39 (before 40), regular 73 (74). Casual-sensible day 8, regular day 3. **Random casual: day 18 on seed 12345, 4 of 8 seeds by day 14** (median 14.5): the limit is when it reaches farm 12. **Owner's follow-up: `starterFarms` set to 9 (farm 10) on 3 Jan; the previous agent measured 7 of 8 casual seeds by day 14, day-30 farms unchanged** |
| P2-3 Coops built | From farm 15 a new farm starts with the coops the last one had (up to all 6, empty, base levels). Farmhands now gives every starting coop +1 Coop Space and Laying Speed level per perk level. | ≤ 5 taps from farm 15; generations ±10% | Rebuild taps (coops + automation): median 0, max 0 from farm 15 (before 13). Generations: hardcore within ±7%; regular (8 seeds) −9%…+5%. Pass. Day 28 with P1-3 and P2-3 together: **random casual 20 → 28**, casual-sensible 59 → 59, regular 80 → 81, idler 31 → 37 |

For the owner:
- Pacing: keeping the automation adds 6 farms for the idler by day 28; the pre-built coops add 8 for the random casual (it no longer spends on coops after farm 15). `REBUILD.fromFarm` in `js/data.js` is the knob: farm 20 gives casual 21.5, farm 25 gives 20.
- Starter breeds: now from farm 10 (`BREEDS.starterFarms` 9), so most casual players meet "found one by day 14".
- The cold-start offline bug affected every player since the County Show build; players will now see much bigger first returns.
- This file is shared with Spudillion: its copy needs this section too.

## 10. Eggstillion: P3-1, P3-3 and P4 built (same branch, sw v56)

Measured like section 9 (`test/playtest.mjs`, 30 days `aligned`, seed 12345; the 120-day runs use seeds 12345, 1, 2, 3). "Before" is the commit with the starter breeds at farm 10, "milestones only" is this branch with the bots ignoring orders (`NOORDERS=1`), "+ orders" has every bot claim a finished order at once. Raw output and scripts: `/projects/sandbox/qa/review-dave/egg-p3/`.

**Starter breeds (P2-2 follow-up, your call of 3 Jan):** `BREEDS.starterFarms` is 9, so the first set can be found from farm 10 ("Starter set: found from farm 10" comes from the same number). Day-30 farms did not change.

**Bakery orders (P3-1).** Daily now has two buttons, Daily and Bakery orders (a red dot shows when one is ready).
- Up to 3 orders wait at once. A new one arrives every 2 hours while there is a free place (the clock does not bank while all 3 are taken). An order that is not finished 24 hours after it arrived goes away, with a note that says so and that nothing is lost. A finished order waits until it is claimed. The first order comes when the guided start is done.
- Customers come in turn: Village Bakery, Corner Café and County Fair, each with a line of text. Goal: the eggs the player collects in 10 minutes of play (a slow average of the eggs collected each minute on the own farm, `orders.pace`) times a size of 1 to 3, so 10 to 30 minutes. Fixed on arrival, two significant digits.
- Rewards (`ORDERS.list`): 5 or 10 minutes of earnings, a 15 minute x2 boost, or 2, 3 or 5 skill coins (at most 10 coins a day from orders; after that the order pays 10 minutes of earnings instead, and says so). Each of the first 3 claims of a day also gives 5 Rosettes. Never Treats, ads or purchase prompts.
- Counting: every eggs collected on the player's own farm counts for every waiting order, from the moment it arrived. **Decision:** the Collective farm does not count (its eggs are already the group's goal, and its farm levels are not the player's), the board waits there with a note, and claiming is switched off there. Eggs made while the game is closed do not count either; orders that arrived meanwhile are waiting when the game opens.
- Save: `orders` (list, pace, counters) is sanitized on load; the cloud merge keeps the newer `orders` (by `upd`) and the higher of the day's coin and Rosette counts (`orderDay`); Reset all progress clears the orders but keeps `orderDay`, so the daily limits cannot be got round.
- **Reward size was tuned down.** With 10 and 20 minutes of earnings and a 1 hour boost, the bots finished a hardcore first run 13% faster than before (8 seeds, 4 each way). The final rewards are smaller.
- Bots (claim at once, 30 days): orders claimed a day and play minutes from arrival to done, median (size 1 order in brackets):

| Profile | Orders a day | Play minutes to finish |
|---|---|---|
| casual (random buyer) | 1.1 | 7.9 (8.6) |
| casual-sensible | 1.2 | 9.9 (9.9) |
| regular | 6.0 | 16.5 (9.9) |
| hardcore | 7.5 | 17.9 (10.0) |
| idler | 0.4 | 1.7 (1.5) |

**Milestone farms (P3-3).** Farms 10, 20 ... 100 (10 in all).
- The first time a player's own farm reaches one: a bigger celebration ("Milestone farm 10!" banner and confetti, a line in the farm popup, a gold trophy card), a trophy row in Me > Achievements, coins that grow with the farm (15 at farm 10, 60 at farm 100, 375 in all) and +1% egg value for good (up to +10%, on the own farm only; the Collective farm stays on equal terms).
- **Decision: once per save.** A New Generation keeps the trophies and the bonus and pays nothing again when it walks past the same farms (the generation's own Golden Feathers and coin share are untouched). So the bonus is a one-time +10% that is in place from the start of generation 2, not something that stacks with each generation. A save that is already past some milestone farms gets them on load (one popup, once); Reset all progress clears them; the cloud merge keeps the union.
- Effect on generations (120 days, seeds 12345, 1, 2, 3, hours of play per run, base -> milestones only -> milestones and orders):

| | gen 1 | gen 2 | gen 3 | gen 4 |
|---|---|---|---|---|
| regular | 44.6 -> 41.9 (-6%) -> 39.4 (-12%) | 17.9 -> 16.4 (-8%) -> 15.9 (-11%) | 12.6 -> 11.6 (-8%) -> 11.0 (-13%) | 9.7 -> 8.8 (-9%) -> 8.9 (-8%) |
| hardcore | 51.5 -> 47.3 (-8%) -> 44.7 (-13%) | 21.0 -> 19.9 (-5%) -> 20.1 (-4%) | 15.6 -> 15.3 (-2%) -> 14.5 (-7%) | 11.6 -> 11.7 (+1%) -> 11.2 (-3%) |

  The milestone bonus alone is inside the ±10% band on average (single seeds reach -14%); with orders claimed at once gen 1 is about 12% shorter. Later generations stay 0 to 10% shorter. Generations still work (every run reaches gen 8 or more in 120 days as before).
- 30-day farm on day 1/7/14/30 (gen in brackets where a New Generation has begun): casual 1/5/9/27 -> 1/5/9/27 -> 1/5/12/29; casual-sensible 1/10/31/61 -> 1/10/31/62 -> 1/10/31/62; regular 4/56/67/82 -> 4/56/68/83 -> 4/57/70/85; hardcore 20/69/87/farm 52 (gen 3) -> 20/70/88/68 (gen 3) -> 20/71/91/80 (gen 3); idler 1/4/11/41 -> 1/4/11/41 -> 1/6/13/44; regular-pro 4/57/71/91 -> 4/57/71/92 -> 4/59/74/95. Orders move day 30 by 0 to +4 farms (about +3% for the regular and idler bots).

**Practice labels (P4-1).** The Top 100 says "Practice rivals: computer farmers on your phone" under your rank, and every Collective member (and the member you visit) has a small "Practice" tag. It applies to the computer players only; your own row has none.

**Design for real multiplayer (P4-2):** `MULTIPLAYER.md` (weekly leaderboards, friend codes, visiting farms, community objectives, personal-best competitions: data, security rules, cheating checks, moderation, privacy and Data safety, Firebase cost at 1,000, 10,000 and 100,000 players, build order). No backend code.

**Tests:** new `test/orders-test.mjs` (arrival, clock, catch-up, expiry, progress, Collective farm, rewards and caps, Rosettes, save, Reset, cloud merge, milestone farms, generations, old saves); `test/generation-test.mjs` now starts generation 2 with the milestones earned (they pay once per save); `test/playtest.mjs` claims orders and reports orders a day, minutes to finish and the milestone days. All other tests pass.

For the owner:
- The tuning knobs are in `js/data.js` `ORDERS` (rewards, `minutes`, `paceWeight`, caps) and `MILESTONES`. Smaller order rewards bring generation 1 closer to the old timings (at a quarter of the first tried rewards the hardcore bot was 7% faster with orders alone).
- A player who collects fewer eggs than the game expects (few taps, no Egg Collector) gets smaller orders, because the goal follows their own pace.
- No "What's new" entry was added for orders and milestones (it would need 10 more translations); say if you want one.
- The privacy policy now lists Bakery orders and milestone farms as saved on the phone and cleared by Reset (Eggstillion only; the website copy is updated, not committed).

