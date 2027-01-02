# Store setup

The game code is done (`js/shop.js`, the Store panel in `js/ui.js`, payout rules in `js/state.js`). This file is the
setup to do in the Google Play Console and RevenueCat before release. Until `REVENUECAT_API_KEY` in `js/shop.js` is
filled in, the Store lists everything but cannot sell anything.

iOS: the same products with the same types go in App Store Connect and RevenueCat (`REVENUECAT_API_KEY_IOS`, `ADMOB_REWARDED_UNIT_IOS`). See `IOS.md`.

Prices are Australian list prices (the same price points as Spudillion). Google Play converts them to local prices and
the game shows whatever Play reports.

## Products

Regenerate this table with `node tools/products.mjs`.

| Product ID | Type in Play Console | Price (AUD) | Gives |
|---|---|---|---|
| `coins_55` | Consumable | A$1.49 | 55 Skill Coins |
| `coins_55_first` | Consumable | A$1.34 | 55 Skill Coins, first purchase only |
| `coins_120` | Consumable | A$2.99 | 120 Skill Coins |
| `coins_120_first` | Consumable | A$2.69 | 120 Skill Coins, first purchase only |
| `coins_350` | Consumable | A$7.99 | 350 Skill Coins (+9%) |
| `coins_350_first` | Consumable | A$7.19 | 350 Skill Coins, first purchase only |
| `coins_760` | Consumable | A$15.99 | 760 Skill Coins (+18%) |
| `coins_760_first` | Consumable | A$14.39 | 760 Skill Coins, first purchase only |
| `coins_1650` | Consumable | A$32.99 | 1650 Skill Coins (+25%) |
| `coins_1650_first` | Consumable | A$29.69 | 1650 Skill Coins, first purchase only |
| `coins_4500` | Consumable | A$79.99 | 4500 Skill Coins (+40%) |
| `coins_4500_first` | Consumable | A$71.99 | 4500 Skill Coins, first purchase only |
| `starter_pack` | Non-consumable | A$4.99 | Starter Pack: egg cash x2 forever, plus the Golden Straw Hat |
| `egg_jar` | Consumable | A$2.99 | Egg Jar: opens the jar of skill coins saved up while playing (needs 60) |
| `pro_farmer` | Non-consumable | A$7.99 | Pro Farmer: ad rewards without the ads, double earnings while away |
| `show_pass` | Consumable | A$4.99 | Show Pass: the paid County Show track for the current 4-week season (extra skill coins, 3 season looks and 10 Mysterious Pet Treats) |
| `set_astronaut` | Non-consumable | A$4.99 | Astronaut costume: Space Helmet, Space Suit |
| `set_superhero` | Non-consumable | A$4.99 | Superhero costume: Superhero Suit, Hero Mask |
| `set_firefighter` | Non-consumable | A$4.99 | Firefighter costume: Firefighter Helmet, Firefighter Coat |
| `set_scarecrow` | Non-consumable | A$4.99 | Scarecrow costume: Floppy Straw Hat, Scarecrow Burlap, Straw Tufts |
| `season_christmas` | Non-consumable | A$8.99 | Christmas pack: Christmas Farm, Festive Beanie, Christmas Sweater, Jingle Bells, Pegasus |
| `season_easter` | Non-consumable | A$8.99 | Easter pack: Easter Farm, Pastel Bunny Ears, Spring Overalls, Easter Bow Tie, Unicorn |
| `season_halloween` | Non-consumable | A$8.99 | Halloween pack: Halloween Farm, Witch Hat, Spooky Cape, Pumpkin Scarf, Dragon |
| `season_summer` | Non-consumable | A$8.99 | Summer pack: Summer Beach Farm, Beach Straw Hat, Beach Shirt, Summer Shades, Phoenix |
| `item_feather_rosy` | Non-consumable | A$1.49 | Rosy Pink |
| `item_feather_mint` | Non-consumable | A$1.49 | Mint |
| `item_feather_royal` | Non-consumable | A$1.49 | Royal Purple |
| `daily_feather_bubblegum` | Non-consumable | A$1.49 | Bubblegum |
| `daily_feather_ocean` | Non-consumable | A$1.49 | Ocean |
| `daily_feather_sunflower` | Non-consumable | A$1.49 | Sunflower |
| `item_comb_spiky` | Non-consumable | A$1.49 | Spiky Comb |
| `daily_comb_teal_comb` | Non-consumable | A$1.49 | Teal Comb |
| `daily_comb_golden_rose_comb` | Non-consumable | A$1.49 | Golden Rose Comb |
| `daily_comb_silver_spiky_comb` | Non-consumable | A$1.49 | Silver Spiky Comb |
| `item_hat_pirate` | Non-consumable | A$1.49 | Pirate Hat |
| `item_hat_tophat` | Non-consumable | A$1.49 | Top Hat |
| `item_hat_wizard` | Non-consumable | A$1.49 | Wizard Hat |
| `item_hat_viking` | Non-consumable | A$1.49 | Viking Helm |
| `item_hat_crown` | Non-consumable | A$1.49 | Golden Crown |
| `daily_hat_rainbow_party_hat` | Non-consumable | A$1.49 | Rainbow Party Hat |
| `daily_hat_galaxy_wizard_hat` | Non-consumable | A$1.49 | Galaxy Wizard Hat |
| `daily_hat_mint_top_hat` | Non-consumable | A$1.49 | Mint Top Hat |
| `daily_hat_sunset_cap` | Non-consumable | A$1.49 | Sunset Cap |
| `daily_hat_teal_beanie` | Non-consumable | A$1.49 | Teal Beanie |
| `daily_hat_rose_straw_hat` | Non-consumable | A$1.49 | Rose Straw Hat |
| `item_costume_tuxedo` | Non-consumable | A$1.49 | Tuxedo |
| `item_costume_cape` | Non-consumable | A$1.49 | Hero Cape |
| `item_costume_pirate` | Non-consumable | A$1.49 | Pirate Coat |
| `item_costume_armor` | Non-consumable | A$1.49 | Knight Armor |
| `daily_costume_teal_overalls` | Non-consumable | A$1.49 | Teal Overalls |
| `daily_costume_pink_sweater` | Non-consumable | A$1.49 | Pink Sweater |
| `daily_costume_lemon_hoodie` | Non-consumable | A$1.49 | Lemon Hoodie |
| `daily_costume_silver_tuxedo` | Non-consumable | A$1.49 | Silver Tuxedo |
| `daily_costume_mint_scrubs` | Non-consumable | A$1.49 | Mint Scrubs |
| `daily_costume_golden_cape` | Non-consumable | A$1.49 | Golden Cape |
| `item_acc_monocle` | Non-consumable | A$1.49 | Monocle |
| `item_acc_phones` | Non-consumable | A$1.49 | Headphones |
| `item_acc_medal` | Non-consumable | A$1.49 | Gold Medal |
| `daily_acc_purple_scarf` | Non-consumable | A$1.49 | Purple Scarf |
| `daily_acc_pink_bandana` | Non-consumable | A$1.49 | Pink Bandana |
| `daily_acc_gold_glasses` | Non-consumable | A$1.49 | Gold Glasses |
| `daily_acc_blue_bow_tie` | Non-consumable | A$1.49 | Blue Bow Tie |
| `daily_acc_silver_bell` | Non-consumable | A$1.49 | Silver Bell |
| `daily_acc_sunset_scarf` | Non-consumable | A$1.49 | Sunset Scarf |
| `item_pet_parrot` | Non-consumable | A$1.49 | Parrot |
| `item_pet_bunny` | Non-consumable | A$1.49 | Bunny |
| `item_pet_hedgehog` | Non-consumable | A$1.49 | Hedgehog |
| `item_pet_tortoise` | Non-consumable | A$1.49 | Tortoise |
| `item_pet_dragon` | Non-consumable | A$2.99 | Dragon |
| `item_pet_phoenix` | Non-consumable | A$2.99 | Phoenix |
| `item_pet_pegasus` | Non-consumable | A$2.99 | Pegasus |
| `item_pet_unicorn` | Non-consumable | A$2.99 | Unicorn |
| `item_theme_sunset` | Non-consumable | A$2.99 | Golden Sunset |
| `item_theme_desert` | Non-consumable | A$2.99 | Desert Ranch |
| `item_theme_night` | Non-consumable | A$3.99 | Starry Night |
| `item_theme_candy` | Non-consumable | A$4.99 | Candy Land |
| `daily_theme_sunflower_valley` | Non-consumable | A$4.99 | Sunflower Valley |
| `daily_theme_coral_reef_farm` | Non-consumable | A$4.99 | Coral Reef Farm |
| `daily_theme_lantern_night` | Non-consumable | A$4.99 | Lantern Night |
| `daily_theme_harvest_moon` | Non-consumable | A$4.99 | Harvest Moon |
| `daily_theme_blueberry_hill` | Non-consumable | A$4.99 | Blueberry Hill |
| `daily_theme_peppermint_farm` | Non-consumable | A$4.99 | Peppermint Farm |
| `daily_theme_tangerine_dusk` | Non-consumable | A$4.99 | Tangerine Dusk |
| `daily_theme_lilac_morning` | Non-consumable | A$4.99 | Lilac Morning |
| `daily_theme_cactus_canyon` | Non-consumable | A$4.99 | Cactus Canyon |
| `daily_theme_snow_globe_farm` | Non-consumable | A$4.99 | Snow Globe Farm |
| `daily_theme_firefly_meadow` | Non-consumable | A$4.99 | Firefly Meadow |
| `daily_theme_pink_lemonade` | Non-consumable | A$4.99 | Pink Lemonade |

## Rules the code follows
- **Coin packs** are consumables. Each Google Play transaction id pays out once (`G.s.credited`), so restoring or
  re-reading customer info never pays twice.
- **First-purchase discount:** each pack has a `_first` product at 10% off. The game offers it until that pack has been
  bought once (either product), then offers the normal one.
- **Outfits and farm themes** are non-consumable and only change looks. Accessories, hats and the rest are never given
  away for free: they are earned with achievements (`ACHIEVEMENTS` in `js/data.js`) or bought here.
- **Starter Pack** (`starter_pack`, non-consumable): egg cash x2 forever, plus the Golden Straw Hat, which can't be got
  any other way. Restore purchases brings it back.
- **Egg Jar** (`egg_jar`, consumable): fills with 1 skill coin for every skill coin earned while playing (golden eggs,
  daily challenges, achievements, new farms, milestone farms, Bakery orders, daily gifts, the balloon), never from purchases or ads. It can be bought
  once it holds 60; it pays out what's inside plus 10% per earlier opening, and each opening makes the next jar 50 bigger
  (300 to start). Each Google transaction pays out once.
- **Pro Farmer** (`pro_farmer`, non-consumable, A$7.99): ad rewards straight away without watching the ad (the same
  10 a day), and time away earns double. Restore purchases brings it back.
- **Show Pass** (`show_pass`, consumable, A$4.99): the paid row of the County Show for the current 4-week season (extra skill
  coins on every tier, about 3x the free row's, three exclusive season looks and 10 Mysterious Pet Treats, one on every 3rd paid tier). It is a consumable because it lasts one
  season. The game records it as `purchases.show_pass_<season>` and the Google order id in `credited`, exactly once per order
  (`creditShowPass` in `js/state.js`). The season is the one the order was made in (RevenueCat's `purchaseDate`), so a restore
  on a new phone puts each pass back on its own season. Buying mid-season opens every paid tier already reached. When a season
  ends, everything reached and not yet claimed (free and paid) is given automatically at the next start, with one summary
  popup. Rosettes never come from ads, and the free row is complete without the pass: since 3 Jan it has three season looks (a Comb at tier 5, Feathers at 15, a Scarf at 30), so even a casual player gets a look in week 1; the pass keeps its three (Hat 10, Farm 20, Outfit 30) and its Treats. Reset all progress and new farms keep
  the Show progress, the pass and the season looks; the cloud merge keeps the higher Rosettes of the same season and every
  claim and pass from both saves (`mergeShow` in `js/cloud.js`). In Play Console create it as a **consumable** in-app product
  (`node tools/play-products.mjs --only show_pass --apply`). The description changed with the Treats: re-run it so Play Console shows
  "10 Mysterious Pet Treats" (and "a mythical pet" in the four season packs).
  **Mysterious Pet Treats** are a paid pass reward only: no free tier gives one, and they are not sold on their own. Tiers 3, 6, ... 30
  of the paid row give one each (`SHOW.treatEvery`, `SHOW.treatEach` in `js/data.js`), so 10 a season, and unclaimed ones come with
  the season-end grant. A Treat lifts a pet to its next rarity for good (Normal to Rare 2, Rare to Legendary 5, Legendary to Mythical
  10; `TREAT_COST`) or buys one skill level past 10 on a Mythical pet. They are stored as `treats: { got, used }`, the pet's new
  rarity as `pets[id].rarity`, and both are kept by Reset all progress, Replant and New Generation; the cloud merge takes the most of
  each (`mergeTreats`, `mergePets` in `js/cloud.js`).
- **Daily shop** (Store > Today): one farm theme (A$4.99) and three looks (A$1.49 each) a day, new at midnight AEST,
  from 12 themes and 24 looks (`daily_*`, `DAILY_LOOKS` in `js/data.js`) that are only sold there. Owned ones are
  skipped and the next in the rotation takes their place, so nothing is offered twice; buying checks the day again.
- **Boosts for skill coins** (Store > Coins, no money involved): Cash Rush (15 coins, egg cash x3 for 30 minutes, up to
  2 hours, on top of the ad boost) and Time Warp (25 coins, 2 hours of earnings now). Bought ones are kept until used.
- Everyone starts with five feather colours, one comb, no hat, costume or accessory, and the Green Meadow theme.

## Setup
Play Console stopped importing products from CSV files in May 2025, so `tools/play-products.mjs` creates them through
the Google Play Developer API instead: every product above with its title, description and price (the AUD price for
Australia, and Google's own local price for every other country), then puts it on sale. Running it again updates them.

1. **First:** the Eggstillion app exists in Play Console, a build with billing has been uploaded to **Internal
   testing** (Play won't accept products before that), and the **payments profile** is set up.
2. **A service account** (one time, can be shared with Spudillion): in Google Cloud Console, turn on the
   *Google Play Android Developer API*, then *IAM and admin > Service accounts > Create service account* (no roles
   needed) and *Keys > Add key > JSON*. A key file downloads.
3. **Give it access:** Play Console > *Users and permissions > Invite new user*, paste the service account's email,
   and give it the Eggstillion app with **Manage store presence**.
4. **Store the key in GitHub, not anywhere else:** this repository > *Settings > Secrets and variables > Actions >
   New repository secret*, name `PLAY_SERVICE_ACCOUNT_JSON`, paste the whole key file.
5. **Create the products:** *Actions > Play products > Run workflow*. Run it once with *apply* off to see the list,
   then again with *apply* on. Leave the product box empty for all of them (87), or type e.g. `starter_pack,egg_jar`.
   (On a computer: `node tools/play-products.mjs --apply` with the key in `PLAY_SERVICE_ACCOUNT_FILE`.)
6. **RevenueCat:** add the app (Google Play, with Play service credentials), import the products, and mark each one:
   coin packs, their `_first` versions and `egg_jar` are **consumable** with no entitlement; `starter_pack`, `pro_farmer`, every
   `item_*` and `daily_*` are **non-consumable**, each attached to an entitlement with the same ID (so they are never consumed and
   come back with Restore purchases). Then create a public SDK key for Google Play.
7. Paste the key into `REVENUECAT_API_KEY` (`js/shop.js`). Use a `test_` key first to try purchases without real money.
8. **Setup > License testing** in the Play Console: add your Google account so test purchases are free.

## Rewarded ads
`js/shop.js` has the AdMob side (rewarded video). Every ad is chosen by the player, and all kinds share one limit of
10 a day (`ADS` in `js/data.js`):
- Store → Coins: "Watch an ad for 2 skill coins".
- Store → Coins: "Watch an ad: egg cash x2 for 4 hours", stacking up to 8 hours (`BOOST`).
- Store → Coins: "Watch an ad: 2 hours of earnings now" (`ADS.skipHours`), worth 2 hours at the farm's current pace.
- Welcome back: "Watch an ad: double it" doubles the cash the Egg Collector earned while the player was away. Ads are off until you do this:
1. Create an AdMob account, add the Android app, and create a **Rewarded** ad unit (reward: 2 x Skill Coins).
2. Paste the ad unit id into `ADMOB_REWARDED_UNIT` in `js/shop.js`, and add the AdMob **app id** to the Android manifest.
3. Put your publisher line in `app-ads.txt` on your developer website.
4. Add your own phone under AdMob **Settings > Test devices** before trying ads on it. `ADS_TESTING` is `true` (Google test
   ads) until you set it to `false` for release.
5. Update the Play Console **Data safety** and **Ads** answers.

Privacy settings in code (keep them): ads only play after the player taps Watch, ads are non-personalised, and Google's
consent form shows where the law requires it. No Eggstillion ad unit exists yet, so none is hard-coded here.

## Seasonal packs (2 Jan)
Four packs at A$8.99, like Spudillion's: each is a farm theme, a hat, a costume, an accessory and a mythical pet (A$2.99 alone). The theme and pieces only come in the pack. A pack is on sale (AEST) from 14 days before its holiday until the end of the day after it, every year (`SEASON_PACKS` and `seasonWindow` in `js/data.js`); the Store shows it in Today and Costumes, with a countdown. Bought packs stay wearable all year. Keep the products active all year; the game decides what shows.

## Free rewards added in January 2027 (nothing sold)
- **Bakery orders** (Daily > Bakery orders): up to 3 optional deliveries, a new one every 2 hours. Rewards: 5 or 10 minutes of earnings, a 15 minute x2 boost, or 2 to 5 skill coins (10 coins a day at most from orders, then cash), and 5 Rosettes on the first 3 claims of a day. No Mysterious Pet Treats, no ads, no purchase prompts.
- **Milestone farms** (10, 20 ... 100): 15 to 60 skill coins once (375 in all) and +1% egg value each (up to +10%), once per save; a New Generation does not pay them again.

