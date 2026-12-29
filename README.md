# Eggstillion
*No thoughts. Just eggs.*

A mobile-first incremental game about chickens and eggs, in the style of Spudillion. Pure HTML5 canvas and ES modules, no build step, no dependencies.

(c) 2025 Busted Plugger Studios. All rights reserved.

## Run
- **Easiest:** open `dist/eggstillion.html` (the whole game in one file, works by double-click).
- **Dev:** serve the folder (`python3 -m http.server 8000`) because browsers block ES modules on `file://`.
- After changing `js/` or `css/`, rebuild with `node tools/build.mjs`.

## How it plays
- You start with one coop. Tap the **farmhouse** to hatch chickens. They walk from the door to the coop you selected (numbers under the farm) until it is full. A red alert then offers to send them to the next coop.
- Hens lay eggs. Tap a **coop** to collect its eggs for cash. Nests hold 3 eggs per chicken slot and stop laying when full.
- There is room for **6 coops**. Each costs more than the last (200, 680, 2.3K, 7.9K, 26K), and so do their upgrades (Coop Space: +2 chickens; Laying Speed: -10% egg time). Later coops lay eggs worth 3x more each.
- **Farmhouse upgrades:** bigger clutch, faster hatching, egg market, plus automation: Auto Hatchery and Egg Collector (with a speed upgrade).
- **New Farm (prestige):** buy a new named farm for cash. You restart with one coop, and every farm adds +15% egg cash plus coins.
- **Coins** come from golden eggs (1% of coop taps), daily challenges and new farms.
- **Store** (coins): open it with the shop button next to the coin counter, or by tapping a faded item you do not own yet in the **Me** tab. It sells feather colours, combs, hats, costumes, accessories and farm themes. The **Me** tab lets you equip owned items, name your rooster and see stats.
- Plays in portrait or landscape. With the Auto Hatchery, a full coop hands over to the next coop with room by itself.
- Offline earnings, daily challenges with streaks, simulated top-100 board, music and sound, PWA.

## Test
    node test/sim.mjs 180    # rules checks, then a bot plays 180 minutes

## Layout
`js/data.js` content and economy formulas, `js/state.js` rules, `js/sprites.js` pixel art, `js/ui.js` panels, `js/main.js` loop and input.
