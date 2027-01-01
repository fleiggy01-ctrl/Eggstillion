# Eggstillion on iOS

Everything that can be done on Linux is done. The game cannot be built, signed or published until the owner has an
Apple Developer Program **organisation** account and a Mac (or a cloud Mac) with Xcode. Android is unchanged.

## What is done

- **iOS project:** `ios/` (Capacitor 9.2.1, `@capacitor/ios` 9.2.1, Swift Package Manager, iOS 16 and later, iPhone and iPad).
  Bundle id `com.bustedpluggerstudios.eggstillion`, same as Android. Build output is git-ignored (`ios/.gitignore`).
- **Plugins:** all five support iOS (`@capacitor-community/admob`, `@capacitor/app`, `@capacitor/haptics`,
  `@capacitor/local-notifications`, `@revenuecat/purchases-capacitor`). `SystemBars` is part of Capacitor core.
  Two plugins are Android-only by design, both custom Java in `android/`: `PlayGamesSavesPlugin` (cloud saves) and
  `InAppReviewPlugin`. The game treats them as absent on iOS.
- **`ios/App/App/Info.plist`:** portrait only (iPhone and iPad; iPad needs `UIRequiresFullScreen` for that),
  `ITSAppUsesNonExemptEncryption` = false, `GADApplicationIdentifier` (**Google's sample id: replace it**, see below),
  Google's 50 `SKAdNetworkItems` (list dated 30 Jan 2026), and **no** `NSUserTrackingUsageDescription`.
  No App Tracking Transparency prompt on purpose: ads are non-personalised (`npa: true`). Keep it that way.
- **`ios/App/App/PrivacyInfo.xcprivacy`:** no tracking, no tracking domains, required-reason API `UserDefaults` (CA92.1,
  used by Capacitor to keep its own settings). The game's own save is in the web view's storage, which needs no declaration.
  The AdMob, UMP and RevenueCat SDKs ship their own privacy manifests. Re-check after SDK updates (Xcode: Product > Archive >
  Generate Privacy Report).
- **App icon:** the game's hen icon, 1024 x 1024 with no alpha channel (`tools/make-icons.mjs` writes it). The launch image
  is still Capacitor's default splash: replace it in Xcode (`Assets.xcassets/Splash`) before release.
- **Code:** `platform()` and `isIOS()` in `js/native.js` ('ios' | 'android' | 'web').
  - `js/shop.js`: `REVENUECAT_API_KEY_IOS` (`appl_...`) and `ADMOB_REWARDED_UNIT_IOS`, chosen by platform. Both empty for now
    (Store read-only, ads off on iOS, like Android today). Store and ad texts say App Store / iPhone on iOS.
  - Cloud saves (`js/cloud.js`): Android only. On iOS there are no Play Games rows, popups or text.
  - Back button: Android only. In-app review: Android only (iOS does nothing; a StoreKit review plugin can be added later,
    then call it from `askForReview()` in `js/native.js`).
  - Feedback email shows "iPhone, iOS 17.2" on iOS. Nine new strings are translated in all nine languages.
- **Release guard:** `tools/release-guard.mjs`, used by `build-www.mjs` and `build.mjs`. `RELEASE=1 RELEASE_PLATFORM=ios` fails
  on an empty or `test_` RevenueCat key, a key that is not `appl_`, an empty or sample AdMob unit, `ADS_TESTING = true`, the
  sample `GADApplicationIdentifier`, or any tracking description in Info.plist. Without `RELEASE=1` nothing is checked.
  `RELEASE_PLATFORM=android` does the same for the Android keys (not used by the Android scripts yet).
- **npm scripts:** `npm run ios:sync` (copy the game into `ios/`), `npm run ios:release` (guarded sync, then open Xcode).
- **CI:** `.github/workflows/ios-build.yml`, manual only (`workflow_dispatch`). It builds an **unsigned** app on `macos-latest`
  and uploads it as an artifact. It was written without a Mac and has not run yet: expect to fix small things on its first run.

## Only on a Mac (not done here)

```
npm ci
npm run ios:sync          # node tools/build-www.mjs && cap sync ios   (works on Linux too; a CocoaPods-free SPM project)
open ios/App/App.xcodeproj
```
In Xcode: select the App target, Signing & Capabilities, choose the team, add the **In-App Purchase** capability. Then
set `MARKETING_VERSION` (= `GAME.version` in `js/data.js`) and `CURRENT_PROJECT_VERSION` (= `BUILD`), run on a device,
then Product > Archive > Distribute App > App Store Connect. The first SPM resolve downloads Capacitor, Google Mobile Ads
(13.13.0), Google UMP and RevenueCat, so it needs internet. Nothing here has been compiled: Linux has no Xcode.
For releases use `npm run ios:release` (refuses test or empty keys).

## What the owner needs

1. **Apple Developer Program, organisation account** (US$99 a year). Needs the same D-U-N-S number as the Play organisation
   account (see `/.kiro/steering/owner-todo.md`), a website, and a work email on the studio domain. Apple checks the legal entity and can take days.
2. **A Mac with Xcode**, or a cloud Mac (MacinCloud, etc.), or the GitHub Actions macOS runner for builds. Signing for the
   App Store can be done in Xcode, or in CI with an App Store Connect API key (Kiro can set that up later).
3. **App Store Connect:** create the app record (bundle id `com.bustedpluggerstudios.eggstillion`), then the **same in-app
   product ids** as Google Play, with the same types: coin packs, their `_first` versions and `egg_jar` and **`show_pass`** are
   **Consumable**; `starter_pack`, `pro_farmer`, every `item_*`, `set_*`, `season_*`, `theme_*`, `dtheme_*`, `ditem_*` are
   **Non-Consumable**. The full list with types is in `MONETIZATION.md` (`node tools/products.mjs`). Apple has no API-free bulk import
   like Play's script, so budget time (the App Store Connect API can create them: Kiro can write a script like `tools/play-products.mjs`).
   Prices use Apple's price tiers: pick the tier nearest each A$ price. Each product needs a display name, a description and a review screenshot.
   Sign the Paid Apps agreement, and add bank and tax details.
4. **RevenueCat:** add an **iOS app** (App Store), upload the App Store Connect **in-app purchase key** (.p8) and import the products.
   Mark them the same way as Android (step 6 of MONETIZATION.md "Setup": consumables without entitlement, non-consumables each with an
   entitlement of the same id). Send Kiro the public SDK key that starts with `appl_`; it goes in `REVENUECAT_API_KEY_IOS` (`js/shop.js`).
5. **AdMob:** add an **iOS app** (its own app id, `ca-app-pub-...~...`) and one **Rewarded** unit (2 skill coins). Put the app id in
   `ios/App/App/Info.plist` (`GADApplicationIdentifier`) and the unit in `ADMOB_REWARDED_UNIT_IOS`. Set `ADS_TESTING` to `false`.
   Add the iOS app to `app-ads.txt` and publish the Privacy & messaging (UMP) message for the iOS app. Add your own iPhone under Test devices.
6. **Game Center / cloud saves:** none on iOS for now. A later option is iCloud (CloudKit) saves; it needs a new native plugin.
7. **Firebase (Stage 2 Collectives):** when online Collectives are built, also add an iOS app to the Firebase project
   (`GoogleService-Info.plist`), use Anonymous sign-in (no Play Games on iOS) and App Check with App Attest. See `FIREBASE.md`.
8. **App Privacy questionnaire** (App Store Connect > App Privacy). Answers that match the current `privacy.html`:
   - *Do you or your third-party partners collect data?* Yes.
   - **Tracking:** No data is used to track you (no ATT prompt, non-personalised ads only).
   - **Purchases > Purchase History:** collected (RevenueCat), linked to the user (anonymous app user id), purpose App Functionality, not for tracking.
   - **Identifiers > Device ID:** answer as AdMob/Google requires for ad delivery (Google Mobile Ads collects a device identifier for ads and
     fraud prevention even when non-personalised): purpose Third-Party Advertising, not linked to identity, not for tracking. Check Google's
     current "Apple App Privacy" guidance for AdMob when filling this in.
   - **Usage Data > Product Interaction and Advertising Data, Diagnostics > Crash/Performance data:** as AdMob's guidance lists them, not for tracking.
   - **User Content:** none today. Once online Collectives start, add **Other User Content** (the public name) and **Identifiers > User ID**
     (Firebase account), purpose App Functionality, not for tracking.
   - Name, email, location, contacts, photos, health, financial info: none.
9. **Age rating:** answer Apple's questionnaire: no violence, no gambling (skill coins only buy cosmetics and boosts: no random paid rewards),
   no unrestricted web access, no medical content. Ads are rewarded and opt-in. The game is meant for 13+ (privacy.html); Apple will likely
   give 4+ or 9+, and the questions about user-generated content will apply once online Collectives exist (names are filtered and reportable).
   If the owner wants to keep 13+, set a higher minimum age in the rating section.
10. **Screenshots** (Kiro can make all of them, with captions in 10 languages, from the same flow as the Play ones in `store/screenshots/`):
    - iPhone 6.9" (1320 x 2868, or 1290 x 2796): required, 3 to 10.
    - iPhone 6.5" (1284 x 2778, or 1242 x 2688): required if 6.9" is not given; Apple scales down from 6.9", so one set is enough.
    - iPad 13" (2064 x 2752, or 2048 x 2732): required because the app runs on iPad.
    - Optional app preview video: portrait, 15 to 30 s (the Play one is 31 s and needs trimming).
11. **Review notes** (App Store Connect > App Review Information): "Eggstillion is an idle farming game with no account or sign-in.
    Everything can be played without paying. Ads are optional: Store > Coins > Watch an ad (rewarded, opt-in). Purchases are consumable skill
    coin packs and non-consumable cosmetics; Restore purchases is in the Store. The game has no user accounts, chat or social features; pet and
    rooster names are typed by the player and stay on the device." Add the privacy URL `https://bustedpluggerstudios.com/eggstillion/privacy.html`
    and the support email. No demo account is needed. Update the notes when online Collectives go live.
12. Listing text: reuse `store/listings/*.md` (title max 30 characters, subtitle max 30, keywords max 100 characters, no "Google Play" wording).

## privacy.html edits needed before the iOS release (not made yet)

`privacy.html` is also published on the studio site; keep both copies in sync. Make these edits, then update the effective date line:

1. Intro (the paragraph with "the app connects to Google AdMob (ads) and RevenueCat (Google Play purchases)"): change "(Google Play purchases)" to "(Google Play and App Store purchases)".
2. Short version, first sentence: "in your own Google Play Games account if you use cloud saves" becomes "in your own Google Play Games account if you use cloud saves (Android only)".
3. "Your game progress": after "If your phone's backup is turned on, Android may include it in your device backup to your own Google account; we never receive it." add
   " On iPhone, the same applies to an iCloud or computer backup of the app's data, which stays in your own Apple account."
4. "Cloud saves (Google Play Games)": start with "Cloud saves are only in the Android app; the iPhone app has none." (it already says "In the Android app").
5. Collectives, online section: "the game signs in to Google Firebase" stays. Change "If you are signed in to Google Play Games, the account is linked to your Play Games player ID so it follows you to a new phone; if not, it is a random ID made for this copy of the game." to add "On iPhone it is always a random ID made for this copy of the game."
6. "Purchases": "are sold through <b>Google Play</b>" becomes "are sold through <b>Google Play</b> (Android) and the <b>App Store</b> (iPhone)". Also "confirm it in Google Play" becomes "confirm it in Google Play or the App Store", and "receives the purchase record from Google Play (which product, when, the price and Google's order number)" becomes "from Google Play or the App Store (which product, when, the price and the store's order number)". In "Your choices": "Google Play keeps its own purchase history under your Google account" becomes "...; Google Play or Apple keeps its own purchase history under your Google or Apple account".
7. "Ads": add "Ads are non-personalised on both Android and iPhone. The iPhone app does not ask to track you (no App Tracking Transparency prompt) and does not use your advertising identifier (IDFA) for personalised ads." Check this against AdMob's current iOS behaviour first.
8. "Rating prompt": "the Android app may ask Google Play" stays; add "The iPhone app does not ask for a rating." (until a StoreKit plugin is added; then say the iPhone app may ask the App Store at most once every 120 days).
9. "Reminders": "In the Android app you can turn on" becomes "In the Android and iPhone apps you can turn on"; "Android asks for permission" becomes "your phone asks for permission".
10. "Feedback emails": "your phone's model and Android version" becomes "your phone's model and Android or iOS version" (on iPhone the game sends only "iPhone, iOS version").
11. "Permissions": "The Android app uses the internet (...), Google Play billing, and vibration ... and notifications" becomes "The Android and iPhone apps use the internet (...), in-app purchases (Google Play billing or the App Store), and vibration (haptics) ... and notifications". Add "The iPhone app does not request tracking permission, location, contacts, camera, microphone, photos or files."
12. Children: unchanged (13+). If Apple's age rating ends lower, keep this sentence.

## Quick iOS test list for the first device run (add to DEVICE-TEST.md then)
Starts and fits the notch and home bar (safe areas); portrait only on iPhone and iPad; Store says "App Store" where it names the store;
no Play Games text anywhere (Settings has no cloud row); Restore purchases works on a second device; sandbox purchase of a
coin pack and of a non-consumable; rewarded ad plays with the test unit and pays 2 coins; reminders ask for permission
and arrive; haptics feel right; the swipe-back gesture does not close panels (there is no back button); Fullscreen in Settings hides the status bar.
