# Google Play and external blockers (brief section 11)

Firebase and AdMob are separate services from Play. Each has its own account and dependency. Nothing here was enabled, published or tested against a live service.

| Task | Blocked by | Work done before access | Remaining dependency | Preparation status | Next step once unblocked |
|---|---|---|---|---|---|
| BOTH-003 Google Play Billing verification | Play Console account (organisation account needs a D-U-N-S number), a real app on the internal track | Purchase code verified against a mock of RevenueCat (`test/purchase-test.mjs`); product list reproducible (`node tools/products.mjs`, 88 products); `tools/play-products.mjs` creates them without the account in dry-run; honest failure messages; the release guard; versionCode scheme | Play app, products created, RevenueCat linked to Play with a service account, a production `goog_` key in js/shop.js, licence testers | Ready, see plan below | Run the plan, record results in QA_TEST_RESULTS.md |
| Rewarded ads (AdMob) | AdMob account, app and rewarded unit | Consent flow, npa, `ADS_TESTING` handling and guard checks | Real AdMob app id in AndroidManifest.xml and unit in js/shop.js (`ADMOB_REWARDED_UNIT`) | Guard rejects sample ids on a release | Fill in ids, test with a test device id, turn `ADS_TESTING` false |
| Play Games cloud save (EGG-009) | Play Games Services project (needs the Play app) | Merge and conflict logic tested with mocks; dormant while `game_services_project_id` is 0 | Project id in strings.xml, SHA-1 credentials (store/PLAY-FORMS.md section 11) | Ready | Sign in on two phones, test restore over newer purchases |
| BOTH-008 identity | Owner decision | Current behaviour documented (PRE_LAUNCH_AUDIT.md section 6) | Decision | n/a | Decide, then implement |
| BOTH-CLD-001 Firebase and online teams | D-U-N-S, Firebase project (Blaze), Play Games for sign-in | FIREBASE.md, MULTIPLAYER.md designs; teams and Top 100 are practice (owner decision) | Accounts and project | Designs only, no backend code | Follow FIREBASE.md "What the owner sets up" |
| Data safety and content rating forms | Play app exists | store/PLAY-FORMS.md drafted and checked against behaviour (findings in the register BOTH-MKT-002) | Owner chooses how to treat the Firebase rows | Draft needs edits | Submit |

## Licence-test plan for Play Billing (BOTH-003)
Setup: a Play organisation account; the app on **internal testing**; the products from `tools/play-products.mjs`; RevenueCat with Play credentials and the production `goog_` key; the owner's Gmail added under *License testing* (test purchases cost nothing and can be cancelled). Build a signed debug-or-release bundle with the real key on a test version code.

1. Non-consumable (a hat): buy; it is owned and worn; kill the app at once and reopen: still owned; uninstall, reinstall, **Restore purchases**: owned again.
2. Coin pack: buy `coins_120_first`: coins +120 once, the first-purchase discount is then gone; buy again at list price: +120. Restore purchases twice: no change. Check RevenueCat shows one transaction per purchase.
3. Interrupt: start a buy and force-stop the app on the Google sheet; reopen: either nothing was charged, or the coins arrive once from the order history.
4. Pending (slow test card, "Pending transaction" test): message "Payment pending ..."; coins arrive after approval, once.
5. Offline: airplane mode, tap buy: a message and no coins; back online, **Restore purchases**.
6. Cancel at the sheet: no message.
7. Show Pass around a season change (4-week boundary, Monday 00:00 AEST): buy just before and just after; check the season that is credited matches the order time; restore on a second phone.
8. Egg Jar: buy with a full and a nearly empty jar; coins once; jar level rises.
9. Refund (from the Play Console or by cancelling a test order): record what the game and RevenueCat show (policy today: the item stays).
10. Cloud save (when Play Games is set): phone A buys a pack; phone B restores an older, further-along cloud save; the coins from A come back once at the next launch.
11. Two phones on one Google account: restore on the second; no double credit.
12. Real rewarded ad on a test device (AdMob test device id): reward once; daily limit 10.
Record each result as PASSED, FAILED or BLOCKED in QA_TEST_RESULTS.md section D with the build id and date.
