# Eggstillion owner to-do list (remind the owner at the start of each session)

Things only the owner (fleiggy01-ctrl) can do for Eggstillion. Spudillion has its own list in its repository.
At the start of a session, briefly remind the owner of open items, and move items to "Done" when they confirm.

## Open
- [ ] Test the game on your own phone with `DEVICE-TEST.md` (debug APK from GitHub Actions, about 15 minutes).
- [ ] After the organisation Play Console account exists (see Spudillion's list: ABN business name, D-U-N-S):
  create the Eggstillion app with package `com.bustedpluggerstudios.eggstillion`, and fill in the App content forms
  from `store/PLAY-FORMS.md`.
- [ ] AdMob: add an Eggstillion app and a **Rewarded** ad unit (reward: 2 skill coins), then send Kiro the app ID and
  the unit ID. Until then the manifest uses Google's sample app ID and ads stay off. Add your phone as a test device.
  The publisher line already in `app-ads.txt` on the studio site covers both games.
- [ ] In-app products (all 69, including `starter_pack`, `egg_jar`, `pro_farmer` and the 36 `daily_*` looks): once the app and a test build are in Play
  Console, follow `MONETIZATION.md` > Setup steps 2-5 (service account, secret `PLAY_SERVICE_ACCOUNT_JSON`, then
  *Actions > Play products > Run workflow*). No CSV import any more: Play Console dropped it in May 2025.
- [ ] RevenueCat: add Eggstillion as a new app (Google Play), import the products, mark consumables and entitlements as in `MONETIZATION.md` step 6,, and send Kiro
  the `goog_` public SDK key.
- [ ] Play Games Services: set it up with Saved games on (`store/PLAY-FORMS.md` section 11), then send Kiro the project ID
  so cloud saves switch on.
- [ ] Upload signing key: same decision as Spudillion (Kiro can generate it and store it as GitHub Actions secrets).
- [ ] Translations (9 languages) were drafted by Kiro: before launch, have a native speaker play through each language
  (Settings > Language) and send corrections. Files: `js/lang_<code>.js`.
- [ ] When setting up the listing (`store/STORE.md`): add the main listing and the 9 translations from
  `store/listings/`, the phone screenshots from `store/screenshots/`, the tablet screenshots from `store/tablet/`, the
  feature graphic and the icon.
- [ ] Upload `store/video/eggstillion-gameplay.webm` to the studio's YouTube channel (Unlisted or Public, ads off) and
  paste its link in the listing. Spudillion's video goes on the same channel.
- [ ] After the first upload to a testing track: read the **pre-launch report** and watch **Android vitals**.

## Decided
- Reminders (Settings > Reminders) are off by default and scheduled on the phone; no Play Console setup needed.
- Rebuilt on Spudillion's engine (`.kiro/steering/rebuild-plan.md`). Tagline: "No thoughts. Just eggs."
- 10 languages, opt-in rewarded ads only, 13+ audience, minimal data (same privacy setup as Spudillion).
- Balance (playtest bots, `test/playtest.mjs`): golden egg chances at a third of the original, Heavy Yolk max level 2,
  farms cost x1.55 each after farm 10, Coop Space adds +2, +3, +4 … chickens per level.
- Icon: a happy white hen on her nest with a white egg and a golden egg, on the Green Meadow farm (no tail feather).
  The same art is the app icon, the Play listing icon and the studio website's icon. It lives in `icons/icon-art.mjs`;
  `node tools/make-icons.mjs` writes every icon file from it (copy `store/icon-512.png` to the website's
  `assets/eggstillion-icon.png` when it changes).
- Privacy policy lives on the studio site at /eggstillion/privacy.html; keep it the same as `privacy.html` here.
