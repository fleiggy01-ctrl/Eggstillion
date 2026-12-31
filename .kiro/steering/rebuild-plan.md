# Eggstillion: rebuild on Spudillion's engine

The owner (fleiggy01-ctrl) asked to apply everything learned on Spudillion (`fleiggy01-ctrl/Spudillion`) to
Eggstillion. Decided 30 Dec 2026:

- **Approach A:** bring over Spudillion's engine (translations, Android app, cloud saves, shop and ads,
  accessibility, layouts, safety nets, feel and polish) and keep Eggstillion's own game: hatching at the
  farmhouse, chickens walking to coops, collecting eggs, 6 coops, 100 farms, the rooster and its looks.
  Eggstillion's coop and hatching loop must stay intact; it must not turn into a re-skinned Spudillion.
- **Tagline:** "No thoughts. Just eggs." (in the game, store, website).
- **Same as Spudillion:** 10 languages (en, es, pt-BR, de, id, ru, hi, ja, ko, zh-CN), opt-in rewarded ads only,
  13+ audience, coin packs and cosmetics, no forced ads, all content suitable for all ages, minimal data.
- **Package name:** `com.bustedpluggerstudios.eggstillion` (permanent once the first build is uploaded to Play).
- **Website:** Eggstillion has a coming-soon card on bustedpluggerstudios.com (Spudillion-Webpage PR #15).
- **GitHub default branch:** still `feature/eggstillion-v1` (an old branch). The owner said to switch it to
  `main`; the API refused (403), so the owner does it in Settings > General > Default branch.
- Real work lives on `main`. Branch from `main` for every PR.

## PR plan
1. **Android foundation** (PR #12, merged): Capacitor Android project, CI debug APK, launcher and themed icons from
   the rooster, back button, vibration, save on pause.
2. **Engine** (PR #13, merged): Spudillion's UI shell and systems (popups with X, toast rules, panels, alerts, save system with
   autosaves and save codes, safety net, pausing, fx) with Eggstillion's rules and art on top.
3. **Translations** (PR #14, merged): the i18n system and all 10 languages.
4. **Feel** (PR #15, merged): hold to buy, long-press details, fill-up Buy buttons, trophies, celebrations, What's new,
   My stats, number style, day and night (js/daynight.js, with birds and crickets), battery saver, accessibility
   (high contrast, labels), foldables (landscape already existed), consistency rules (top of css/style.css).
   BUILD and WHATS_NEW live in js/data.js: bump BUILD with versionCode and add a WHATS_NEW entry for each update.
5. **Guided start, playtest bots and balance** (PR #16, merged; balance in PR #17, merged; Heavy Yolk capped at 2 in PR #18): js/tutorial.js (6 steps, Skip, existing players skip it),
   test/playtest.mjs (casual, regular, hardcore and idler bots over 14 days: `node test/playtest.mjs 14 [profile]`),
   and a once-per-farm "Saving up?" hint after 3 minutes with nothing to buy. Balance questions for the owner
   decided 1B and 2B: golden egg chances cut to a third (0.35% base, skills +0.1%), farms cost x1.55 each after
   farm 10 (was x1.5). Coop Space now adds +2, +3, +4 … chickens per level (499 at level 30, was 64).
6. **Store and launch**, in three PRs:
   - 6a (PR #19, merged): cloud saves (js/cloud.js), Help & questions, Send feedback, privacy link and support ID in Settings,
     Ad privacy choices in the Store, the rating prompt at farms 3 and 10, privacy.html, store/PLAY-FORMS.md,
     store/RELEASE-NOTES.md (English), DEVICE-TEST.md, .kiro/steering/owner-todo.md.
   - 6b (PR #21): store listings, release notes and phone/tablet screenshots in 10 languages, feature graphic, video
     (store/STORE.md), plus a bigger tablet layout and full-width link buttons in Settings.
   - 6c (website PR #21, merged): /eggstillion/privacy.html and help.html, and the games-page card screenshots.

Owner to-dos specific to Eggstillion: create an AdMob app for it (the manifest uses Google's sample ID until
then), RevenueCat project, Play Games project, and the same Play Console steps as Spudillion.

## After the rebuild: improvements from studying top idle games (owner: "action all of these")
No loot boxes, no forced ads, no season passes, nothing that needs a server.
1. **Eggstillion catches up with Spudillion** (PR #22): cash boost ad, welcome-back double ad, Starter Pack, Egg Jar,
   daily gift calendar, weekend events (Golden Egg Festival, Farm Fair), Collection page in Me, a hot-air balloon to tap,
   text size setting.
2. **Notifications in both games** (opt-in, scheduled on the phone, no server): Eggstillion PR #23, Spudillion PR #49.
3. **Both games:** away time that can be upgraded past 8 hours (Long Nap skill, up to 24 h), a "Next goal" line, a time-skip ad: Eggstillion PR #24, Spudillion PR #50.
4. **Spudillion:** late-game balance pass (farms 22-24).
5. **Owner follow-up (PR #25):** Eggstillion uses Jersey 10 like Spudillion. The Me tab has sub-pages (Rooster, Clothes,
   Themes, House, Collection, Achievements). Me > House lets the player switch windows, flower boxes, door lanterns and
   shutters on either side, plus a weathervane and golden roof, or leave it Automatic. A part unlocks at its farm
   (`housePartFarm`) or once Automatic has earned it through upgrades (`houseOpen`). Saved as `s.house` (null = Automatic).
   Spudillion: bow tie removed (nobody had bought it, the Play Console isn't set up yet); saves wearing it go back to none.
6. **Coop tech (PR #26):** every 5 farms bought (5, 10 … 95, then 99) is an achievement that unlocks a gadget drawn on
   every coop: Water Trough, Feed Hopper, Solar Panel, Egg Chute, Coop Radio, Rain Barrel, Satellite Dish, Egg Counter,
   Wind Turbine, Egg Robot (farms 5-50), then each again as a golden Mk II with twice the bonus (farms 55-99).
   Bonuses (`techFx` in data.js): lay speed, egg value, nest size, cheaper coop upgrades, free starting levels for new
   coops. All together at most: hens lay 30% faster, eggs +40%, nests +50%, upgrades -10%, new coops start at Lv 4/4.
   Bot pace: farm 67 at 6000 min (was 66). Gadgets are tied to achievements, so they stay after a farm reset.
   Me > Coops shows them; hiding one (`s.techHide`) keeps its bonus. Farm 5, 15, 40 and 99 achievements give a look and a gadget.
