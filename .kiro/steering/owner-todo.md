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
- [ ] In-app products (all 79, including `starter_pack`, `egg_jar`, `pro_farmer` and the 36 `daily_*` looks): once the app and a test build are in Play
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
- [ ] Firebase for Collectives (Stage 2, before launch): after the organisation Play account exists, create one Firebase project (Blaze plan with an A$10 budget alert, Firestore in `australia-southeast1`, Play Games + Anonymous sign-in, App Check), add both apps and send Kiro the `google-services.json` files. Kiro then builds the online `service` from `FIREBASE.md`. Then update the Data safety form with the Collectives rows and the account-deletion link in `store/PLAY-FORMS.md`.

- [ ] Pets and names (2 Jan): typed names (the public name and pet names) are now shared with team members in Stage 2. In the IARC content rating questionnaire answer **Yes** to users sharing content, as written in `store/PLAY-FORMS.md` (names only, filtered, reportable). Check reports now and then in the Firebase console (Firestore → `reports`) once Stage 2 is live. Play products: 87 in all (4 legendary pets at A$2.99 and 4 seasonal packs at A$8.99).

## Decided
- Collectives (Jan 2027): open on farm 5. Teams of 4 to 6 with mixed farm levels. A fresh Collective farm every Monday (AEST), levels 1 to 100. Skills and DNA Boosts work there (Spudillion: Seed Potatoes don't). Weekly goal = 5 sensible casual players' week. Each player counts up to 40% of the goal. 1 free boost a day plus up to 5 paid (skill coins). Votes from Wednesday, majority of the others. Prize: a DNA Boost pick (6 kinds, +2.5% each, or +5% away earnings, up to 10 picks each, none touch skill coins). Full outfits at 25 and 50 wins. Delete online account in Settings → Danger zone. Stage 1 = practice members on the phone. Stage 2 = Firebase.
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
- Pets (2 Jan): normal pets (dogs, cats, farm animals) learn 2 pet skills, rare (exotic, A$1.49) 3, legendary (Dragon, Phoenix, Pegasus, Unicorn; earned late, A$2.99 alone, or in a seasonal pack at A$8.99) 4. XP from the pet mini game (40 s; 5 games a day with XP; fail = half, 1.5x the casual score = 1.5x). One skill point a level; renaming costs 1 point. Each member's pet adds 1/2/3% to everyone's team farm.
