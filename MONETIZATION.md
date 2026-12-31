# Store setup

The game code is done (`js/shop.js`, the Store panel in `js/ui.js`, payout rules in `js/state.js`). This file is the
setup to do in the Google Play Console and RevenueCat before release. Until `REVENUECAT_API_KEY` in `js/shop.js` is
filled in, the Store lists everything but cannot sell anything.

Prices are Australian list prices (the same price points as Spudillion). Google Play converts them to local prices and
the game shows whatever Play reports.

## Products

Regenerate this table with `node tools/products.mjs`.

| Product ID | Type in Play Console | Price (AUD) | Gives |
|---|---|---|---|
| `coins_100` | Consumable | A$4.99 | 100 Skill Coins |
| `coins_100_first` | Consumable | A$4.49 | 100 Skill Coins, first purchase only |
| `coins_210` | Consumable | A$9.99 | 210 Skill Coins (+5%) |
| `coins_210_first` | Consumable | A$8.99 | 210 Skill Coins, first purchase only |
| `coins_440` | Consumable | A$19.99 | 440 Skill Coins (+10%) |
| `coins_440_first` | Consumable | A$17.99 | 440 Skill Coins, first purchase only |
| `coins_600` | Consumable | A$24.99 | 600 Skill Coins (+20%) |
| `coins_600_first` | Consumable | A$22.49 | 600 Skill Coins, first purchase only |
| `coins_1500` | Consumable | A$49.99 | 1500 Skill Coins (+50%) |
| `coins_1500_first` | Consumable | A$44.99 | 1500 Skill Coins, first purchase only |
| `starter_pack` | Non-consumable | A$4.99 | Starter Pack: egg cash x2 forever, plus the Golden Straw Hat |
| `egg_jar` | Consumable | A$2.99 | Egg Jar: opens the jar of skill coins saved up while playing (needs 60) |
| `item_feather_rosy` | Non-consumable | A$0.99 | Rosy Pink |
| `item_feather_mint` | Non-consumable | A$1.99 | Mint |
| `item_feather_royal` | Non-consumable | A$2.99 | Royal Purple |
| `item_comb_spiky` | Non-consumable | A$0.99 | Spiky Comb |
| `item_hat_pirate` | Non-consumable | A$1.99 | Pirate Hat |
| `item_hat_tophat` | Non-consumable | A$1.99 | Top Hat |
| `item_hat_wizard` | Non-consumable | A$2.99 | Wizard Hat |
| `item_hat_viking` | Non-consumable | A$2.99 | Viking Helm |
| `item_hat_crown` | Non-consumable | A$4.99 | Golden Crown |
| `item_costume_tuxedo` | Non-consumable | A$2.99 | Tuxedo |
| `item_costume_cape` | Non-consumable | A$2.99 | Hero Cape |
| `item_costume_pirate` | Non-consumable | A$3.99 | Pirate Coat |
| `item_costume_armor` | Non-consumable | A$4.99 | Knight Armor |
| `item_acc_monocle` | Non-consumable | A$0.99 | Monocle |
| `item_acc_phones` | Non-consumable | A$1.99 | Headphones |
| `item_acc_medal` | Non-consumable | A$1.99 | Gold Medal |
| `item_theme_sunset` | Non-consumable | A$2.99 | Golden Sunset |
| `item_theme_desert` | Non-consumable | A$2.99 | Desert Ranch |
| `item_theme_night` | Non-consumable | A$3.99 | Starry Night |
| `item_theme_candy` | Non-consumable | A$4.99 | Candy Land |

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
  daily challenges, achievements, new farms, daily gifts, the balloon), never from purchases or ads. It can be bought
  once it holds 60; it pays out what's inside plus 10% per earlier opening, and each opening makes the next jar 50 bigger
  (300 to start). Each Google transaction pays out once.
- Everyone starts with five feather colours, one comb, no hat, costume or accessory, and the Green Meadow theme.

## Setup
1. Upload a signed build to **Internal testing**, then create every product above in **Monetize > Products > In-app
   products** with the exact ID and price, and activate it.
2. In RevenueCat, add the app, import the products, and create a public SDK key for Google Play.
3. Paste the key into `REVENUECAT_API_KEY` (`js/shop.js`). Use a `test_` key first to try purchases without real money.
4. **Setup > License testing** in the Play Console: add your Google account so test purchases are free.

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
