# Real multiplayer: design (Stage 3)

A design for the online features after Collectives: **weekly leaderboards, friend codes, visiting farms, optional community objectives and personal-best competitions.** It is a plan only (roadmap P4-2): no backend code exists, and nothing here is built until the owner approves it and the D-U-N-S, the Play organisation account and the Firebase project exist (see `FIREBASE.md` for those steps).

It builds on `FIREBASE.md` (Stage 2, online Collectives) and shares its project, sign-in, name filter and account deletion. Read that first.

## Rules this design keeps
- **All ages.** No chat, no free text except the public name and pet names (already filtered), no links, no photos, no location.
- **Optional.** Everything works offline as today. Online features sit behind one switch, *Play online* (off until the player turns it on). The computer players stay as the fallback and as the offline board.
- **Minimal data.** Only what each feature needs (table below), deleted with the account. Nothing is sent before the player turns the switch on. Today nothing leaves the phone, so this is a privacy policy and Data safety change (section 6).
- **Nothing is sold through it.** No ads, offers or purchases inside the online screens. Rewards are cosmetic or small, never Mysterious Pet Treats (a paid pass reward only).
- **Labelled honestly.** Until real boards exist, the Top 100 and the Collective members say "Practice" (built, roadmap P4-1). Once a board is real, every row that is still a computer player keeps the tag.

## 1. The features

| Feature | What the player sees | Phone sends | Server keeps |
|---|---|---|---|
| **Weekly leaderboard** | Top 100 and "your rank" for this week, plus a "this week's friends" board. Weeks run Monday 00:00 to Sunday 24:00 AEST, like the County Show. Eggs collected on the player's own farm that week (not the Collective farm). | the week's egg total with the time of the report, every ~15 min of play and when the game closes | `scores/{week}/{uid}`: eggs, farm number, generation, last report time |
| **Friend codes** | "My code: K7M2-QX9P". Enter a friend's code to follow each other (both must accept). Up to 20 friends. | the code typed in, accept / remove | `players/{uid}.code`, `friends/{uid}/{friendUid}` |
| **Visiting farms** | Visit a friend or a top-100 farm: their rooster, pet, farm theme, coops and hens, read only (the pats on the animals already in Collective visits stay local). | nothing new (the player's own snapshot is sent once a day and when the farm changes) | `snapshots/{uid}`: look, worn pet and its rarity, coop levels, farm number (about 2 KB) |
| **Community objectives** | One shared weekly goal for everyone who is online ("Together: 50 million eggs"), with a bar and a cosmetic for everyone who added to it. Optional: adding is automatic once Play online is on, and nobody is ranked by it. | nothing extra (it rides on the weekly score report) | `objectives/{week}`: total in 10 counters, goal, target |
| **Personal-best competitions** | Short friendly challenges against your own best and your friends' bests: "best eggs in one day", "best pet game score" (fox, egg, chorus). Players compare bests, never each other's live play. | the best value with the day | `bests/{uid}`: a few numbers and dates |

The computer players keep running offline: Top 100 rows that are not real stay tagged "Practice".

## 2. Data (Firestore, region `australia-southeast1`)
Extends the Collective documents in `FIREBASE.md`. Every document carries `updated` so stale ones can be cleaned up.
- `players/{uid}` (already planned): public name, look, worn pet, home farm, `code` (the friend code), `online: true/false`, `nameHidden`, `flags` (for cheating, see 4). New: `code`, `online`.
- `scores/{week}/{uid}`: `eggs`, `farm`, `gen`, `reportedAt`, `reports`. Kept 8 weeks, then deleted (`cleanup`).
- `boards/{week}`: one document with the top 100 (uid, name, look, eggs), rebuilt every 10 minutes by a scheduled function, so a phone reads **1 document** to show the board, not 100. It also holds a table of rank brackets so a phone can show "about #4,300" without reading every score.
- `friends/{uid}/{friendUid}`: `since`, `state` (pending, accepted). A `friendsBoard` is read by asking for the friends' 20 `scores` documents.
- `snapshots/{uid}`: see the table.
- `bests/{uid}`: `day` (eggs), `fox`, `egg`, `chorus`, each with the date.
- `objectives/{week}`: `goal`, `total` (10 counters added up on read, to avoid a hot document), `text` chosen from a fixed list.
- `reports/{id}`: as in `FIREBASE.md`. New: report reasons for a visited farm name or a board name are the same two kinds (player name, pet name), so no new free text.

Nothing else: no device model, no location, no IP kept, no email.

## 3. Security rules (what a client may do)
All writes that matter go through Cloud Functions, as in Stage 2. The rules:
- A player reads: their own `players` document, their own `scores`, `bests`, `friends` and `snapshots`; `boards/{week}` and `objectives/{week}` (public, read only); a friend's `snapshots`, `bests` and `scores` only if `friends/{uid}/{friendUid}.state == accepted` on both sides; the `snapshots` of uids on the current board.
- A client never writes `scores`, `boards`, `objectives`, `bests`, `friends` or `players.name`, `code`, `flags`. It asks a function (`report`, `setName`, `addFriend`, `visit`, `deleteAccount`), which checks sign-in, App Check (Play Integrity), limits and the values, then writes.
- Friend codes are made by the server (8 letters and digits without look-alikes: no 0/O, 1/I/L). They are not guessable in bulk: at most 20 wrong codes per player per day, then the player waits until tomorrow. A code can be changed (old one stops working). Anyone can block a code; blocked players cannot add or visit.
- Visiting is a read of one snapshot: no write, no message, no notification to the owner beyond a count of visits this week.
- Every function has a per-player rate limit (for example `report` at most 1 a minute), and a kill switch in Remote Config per feature, so a problem is stopped without an app update.

## 4. Cheating checks (building on what exists)
The game already has sanity checks on the phone: `sanitizeNumbers` and the other `sanitize*` functions drop NaN and impossible values from a save, `progressOf` in `js/cloud.js` ranks saves by generation, farms and eggs, and the Stage 2 `report` function rejects Collective totals that are impossible for the time since the last report. The boards extend that, because the phone can never be trusted:
1. **Rate ceiling.** The function works out the most eggs a second a farm can lay for the reported farm number, generation, coop levels and skill totals, from a table made by a build step that runs `js/data.js` (`tools/rates.mjs`, to be written). A report is accepted up to ceiling x time since the last report x 1.5. More than that is clamped to the ceiling and counted in `flags.clamped`.
2. **Time is the server's.** Weeks and elapsed time come from the server clock. The phone's clock is only used for play. A report older than the last one, or from the future, is dropped.
3. **Progress only goes one way.** A week's total can only rise. A save restored from a backup or cloud save cannot move a score down or up: the week's eggs are counted from the reports, not from `total` in the save.
4. **Plausible together.** Eggs a week must fit the play time the phone reports (`playTime` grows once a second when the game is open) and the offline cap (8 hours at 0.5x, more with Long Nap and Pro Farmer). A week with 20 hours of laying in 2 hours of play time is clamped.
5. **Flags, not bans.** A player who is clamped often (more than 5 times in a week) is left out of the boards quietly (`flags.hidden`) and their score is not shown to others. They still play, see themselves on the board and lose nothing. The owner can see the flag in the console and clear it. A false positive costs a player a board place, never their save or purchases.
6. **Attestation.** App Check with Play Integrity rejects modified apps and emulators for the write functions. A rooted phone may still get through, so 1 to 5 stay.
7. **The save stays the player's.** Editing a local save only changes that player's own farm. The boards never read the save, only the reports.
8. **Objectives** sum many small reports, so one cheater moves the bar by at most the per-player cap (0.1% of the goal).

## 5. Moderation
- **Names:** the same filter on the phone and in `setName` (`js/namecheck.js`, ten languages, look-alike and spaced-out letters, web addresses, long numbers). Board rows show a name only if `nameHidden` is false; otherwise the made-up name (`publicName`) shows.
- **Reports:** a flag button on every board row and on a visited farm (the same two kinds, player name and pet name). The rule stays 3 different reporters: the function swaps in a made-up name and sets `nameHidden`. The reporter sees the name hidden at once (`s.reported`). Reports are kept 90 days. The owner reviews them in the console weekly, and can hide a name by hand (`nameHidden: true`) or remove a player from the boards (`flags.hidden`).
- **No chat and no free text**, so there is nothing else to moderate. The community objective text and the competition names come from a fixed list the owner controls (and that is translated into the ten languages).
- **Friends:** both players must accept. A player can remove a friend or block a code at any time. A blocked player can't see the other's snapshot.
- **Contact:** the support email in Settings is the way to ask for a name or account to be removed, with the account deletion link that the Collective plan already needs.
- **Families policy:** the standing rule is that the game is for all ages, and the translation brief says players are 13 and over. Before these features go live, check the Google Play Families policy and the target audience declaration: online features with names are a reason Google may treat the app differently if children under 13 are in the target audience. This is a decision for the owner before Stage 3 starts, not something the code can settle.

## 6. Privacy policy and Data safety changes
Only when the switch exists (nothing changes today).
- **Privacy policy (this repo and the website):** add a section "Online features" after Collectives: what is sent (the week's egg total, the farm number, a picture of the farm's look for visits, the friend code, best scores), that it starts only when the player turns *Play online* on, how long it is kept (scores 8 weeks, accounts not seen for 8 weeks), how to delete it (Settings, the same button as Collectives), that there is no chat, that names are filtered and can be reported, and that the computer players are run on the phone. The Reset list changes too: *Play online* stays off after Reset, and the account is not deleted by Reset (it is by Delete account).
- **Data safety form (`store/PLAY-FORMS.md`):** App activity > Other actions (weekly egg count, friends, objectives) and Other user-generated content (public name, pet name, farm snapshot look) are already declared for Collectives, so they stay "collected, not shared, users can choose"; add the friend code under Device or other IDs (the same Firebase account ID row), and state Fraud prevention as a purpose (the cheating checks). No location, contacts, photos or messages.
- **In the app:** a first-time card before the switch ("Your rooster's name, farm number and egg count for the week will be shown to other players. You can turn this off and delete it any time.") with the privacy link.

## 7. Firebase cost (estimates)
Assumptions per **daily active player** (35% of the players who turned it on): 55 reads, 15 writes, 1 delete, 12 function calls and 150 KB sent out a day (the board is one 10 KB document read about 3 times, 20 friends' scores read twice, 3 visits, the objective twice; a report every 15 minutes of play). Prices are Google's published default rates for Firestore (reads US$0.03, writes US$0.09, deletes US$0.01 per 100,000 beyond the free 50,000 / 20,000 / 20,000 a day), Functions (2 million calls free, then US$0.40 per million; compute free up to 400,000 GB-seconds) and internet egress (first 10 GB a month free, then about US$0.19 per GB to Australia, less to the rest of the world). The Sydney region costs somewhat more than the default rates, so treat these as a floor and check the pricing calculator before launch. These are planning numbers, not measured.

| Players online | Daily active | Reads / writes a day | Functions a month | Egress a month | Estimated cost |
|---|---|---|---|---|---|
| 1,000 | 350 | 19,000 / 5,300 | 0.13 M | 1.6 GB | **US$0** (inside the free quotas) |
| 10,000 | 3,500 | 193,000 / 52,500 | 1.3 M | 16 GB | **about US$3 a month** |
| 100,000 | 35,000 | 1.9 M / 525,000 | 12.6 M | 158 GB | **about US$65 a month** (reads 17, writes 14, functions 6, egress 28) |

The Blaze plan is needed for the functions anyway (`FIREBASE.md`); keep the A$10 budget alert for the first 10,000 players and raise it by stages. The costs that grow fastest are egress and reads, which is why the board is one precomputed document and the friends list is capped at 20. Authentication (Play Games and anonymous) and App Check are free.

## 8. Build order
Each step ships behind its Remote Config switch, goes to 5% of players first, then everyone, and can be turned off without an update.
0. **Before anything:** D-U-N-S, the Play organisation account, the Firebase project, App Check and the Stage 2 Collective functions (`join`, `report`, `setName`, `reportName`, `deleteAccount`, `cleanup`) working with real players. Decide the Families question (section 5).
1. **Foundation:** the *Play online* switch, the first-time card, sign-in, `players/{uid}`, the privacy policy and Data safety updates. Nothing visible yet.
2. **Weekly leaderboard:** `report`, the rate ceilings table and the flags, the scheduled `boards` function, the Top 100 screen reading one document, the "Practice" tag kept on computer rows. Test with the cheat cases from section 4.
3. **Friend codes:** codes, add, accept, remove, block, the friends board.
4. **Visiting farms:** the snapshot write, the read only visit screen (reusing the Collective visit view), the report button.
5. **Personal-best competitions:** `bests`, the friends comparison. Mostly phone-side once friends exist.
6. **Community objectives:** the counters, the weekly bar, the cosmetic for everyone who added. Last, because it needs enough players online to mean something.
7. **Clean-up:** remove the computer players from online boards (keep them for offline), retire the "Practice" tag where a row is real.

Tests for each step: a function test suite in the Firebase emulator (limits, rules, flags), the existing game tests unchanged, and a phone test with 6 devices as in `FIREBASE.md`.
