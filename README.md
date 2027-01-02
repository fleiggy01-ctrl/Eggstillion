# Eggstillion
*No thoughts. Just eggs.*

A mobile-first incremental game about chickens and eggs, in the style of Spudillion. Pure HTML5 canvas and ES modules, no build step, no dependencies.

(c) 2026 Busted Plugger Studios. All rights reserved.

## Run
- **Easiest:** open `dist/eggstillion.html` (the whole game in one file, works by double-click).
- **Dev:** serve the folder (`python3 -m http.server 8000`) because browsers block ES modules on `file://`.
- After changing `js/` or `css/`, rebuild with `node tools/build.mjs`.

## How it plays
- You start with one coop. Tap the **farmhouse** to hatch chickens. They walk from the door to the coop you selected (numbers under the farm) until it is full. A red alert then offers to send them to the next coop. With the **Auto Hatchery**, a full coop hands over to the next coop with room by itself.
- Hens lay eggs. Tap a **coop** to collect its eggs for cash. Nests hold 3 eggs per chicken slot and stop laying when full.
- There is room for **6 coops**. Each costs more than the last (200, 680, 2.3K, 7.9K, 26K), and so do their upgrades. Later coops lay eggs worth 3x more each.
- **Farmhouse upgrades:** bigger clutch, faster hatching, egg market, plus automation: Auto Hatchery and Egg Collector (with a speed upgrade).
- **Farms (prestige):** there are **100 farms**: the one you start on and 99 to buy, each dearer than the last. Buying one resets cash, coops and farmhouse upgrades (the Auto Hatchery and Egg Collector stay once bought, and from farm 15 the new farm starts with the last farm's coops already built), multiplies egg cash by 1.25 (compounding), and **unlocks a new look for your rooster** (99 in all: feathers, farm themes, hats, costumes, accessories and comb colours).
- **Skill tree:** skill coins buy permanent skills in five branches (Hens, Hatchery, Market, Fortune, Builders): 37 skills, 328 levels (about 480,000 coins to learn them all), each level dearer than the last, deeper skills needing earlier ones. Priced so a player who keeps at it finishes the tree around farm 98 (see the bot in `test/sim.mjs`). Skills survive buying a farm. Coins come from golden eggs (1% of coop taps, plus skills), daily challenges, achievements and new farms, or from coin packs in the Store.
- **Achievements:** 26 of them. They unlock rooster outfits (hats, costumes, accessories, feathers, a comb and three farm themes) or a few skill coins. Together with the 99 farm rewards, the 20 purchasable outfits and the free starters there are 150 looks.
- **Store** (the green plus next to the coins): skill coin packs (A$1.49 to A$79.99, with a 10% first-purchase discount and up to +40% more coins per dollar) and the remaining 20 outfits and farm themes. Players can also watch an optional rewarded ad for 2 free skill coins (10 a day). Product and ad setup is in `MONETIZATION.md`. Outfits only change looks. Accessories are earned or bought, never free. Everyone starts with five feather colours. Purchases run through RevenueCat in the Android app, see `js/shop.js`. In a browser the Store lists everything but cannot sell it.
- Plays in portrait or landscape. Offline earnings, daily challenges with streaks, simulated top-100 board, music and sound, PWA.

## Android app
The `android/` folder is a Capacitor project (package `com.bustedpluggerstudios.eggstillion`).
- **Test build on a phone:** GitHub → **Actions → Android build** → the newest green run → download the **eggstillion-debug-apk** artifact and install it.
- **Locally:** `npm ci`, then `npm run android:debug` (needs Node 24+, JDK 21+ and the Android SDK).
- App icons (launcher, round, adaptive and themed) are generated from `icons/icon.svg` by `node tools/make-icons.mjs`.

## Languages
English plus Spanish, Brazilian Portuguese, German, Indonesian, Russian, Hindi, Japanese, Korean and Simplified Chinese
(Settings > Language; Automatic follows the phone). The game is written in English and `js/i18n.js` translates what is on
screen: every phrase becomes a key (numbers and names become `{0}`…), looked up in `js/lang_<code>.js`.
- **Check a language:** `node tools/check-lang.mjs de` (every key in `tools/i18n-keys.json` present, placeholders kept, farm names build).
- **New text:** add its key to `tools/i18n-keys.json` (open the game with `#collect` on a local file and read `window.__keys`
  to see the exact key form) and translate it in all nine files. `tools/TRANSLATION-BRIEF.md` is the brief used for the first drafts.
- The translations were machine-drafted: have a native speaker check each language before launch.

## Test
    node test/sim.mjs 180    # rules checks, then a bot plays 180 minutes (try 6000 to watch it work through all 100 farms)

## Credits
Jersey 10 (SIL Open Font License 1.1, `css/fonts/OFL-Jersey10.txt`), the same font as Spudillion, is used for headings, buttons and numbers. Russian, Hindi, Japanese, Korean and Chinese use the phone's own font, because Jersey 10 has no letters for them.

## Layout
`js/data.js` content and economy formulas, `js/state.js` rules, `js/sprites.js` pixel art, `js/ui.js` panels, `js/main.js` loop and input.
