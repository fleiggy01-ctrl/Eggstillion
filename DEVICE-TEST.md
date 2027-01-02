# Testing on a real Android phone

Some things can only be checked on a phone: touch, vibration, the back button, rotation and
speed. This list takes about 15 minutes.

## Install the test build

1. Open the repository on GitHub, then **Actions**, then the newest green **Android build** run on `main`.
2. Under **Artifacts**, download **eggstillion-debug-apk** (a zip with `app-debug.apk` inside).
3. On the phone, open the zip, tap `app-debug.apk` and allow installing from this source when asked.
   It installs like any other app and can be uninstalled the same way.

## First minutes
- [ ] A new game shows the guided start: the arrow points at the farmhouse, then the coop, then the Coops and House tabs. Skip ends it.
- [ ] Tapping the farmhouse hatches chickens that walk to the chosen coop. Tapping a coop collects its eggs.

## Touch
- [ ] Tap Buy once: it buys exactly one.
- [ ] Hold Buy: after about half a second it keeps buying, faster and faster, and stops when the money runs out. Letting go does not buy one more.
- [ ] Start a hold on a Buy button and drag up to scroll: the list scrolls and nothing more is bought.
- [ ] Hold a coop, an upgrade or a skill name (not its button): the details popup opens. Scrolling over a name does not open it.

## Vibration (Settings > Vibration: on)
- [ ] Tabs and x1/x10/Max: a very light tick.
- [ ] A purchase: a medium buzz. One you can't afford: a soft double buzz.
- [ ] A golden egg, a new farm or an achievement: a firmer pattern.
- [ ] Vibration: off silences all of them.

## Back button
- [ ] Closes the open popup, then the open panel, then leaves the game (it stays in the background).
- [ ] Settings > Save backup: back returns to Settings.
- [ ] Me > My stats: back closes it.

## Leaving and coming back
- [ ] Go to the home screen for a few minutes and come back: a Welcome back popup shows what the hens laid.
- [ ] The music fades out when leaving and fades back in on return.

## Phone on its side
- [ ] Rotate to landscape: the farm sits on the left with the coop buttons on the right. Panels open beside the farm.
- [ ] Nothing is hidden under the camera cut-out or the navigation bar. Rotating back returns everything to normal.

## TalkBack (Android's screen reader, Settings > Accessibility)
- [ ] The mute, settings and close (X) buttons are read out by name, in the game's language.

## Reminders (Settings > Reminders)
- [ ] Turning them on asks Android for permission. Saying no leaves them off with a message.
- [ ] With them on and no Egg Collector, leave the game: a "Your nests are full" reminder arrives about when the nests fill (never between 21:00 and 8:00). Opening the game clears any waiting reminders.
- [ ] The reminder's small icon in the status bar is the hen's outline.

## Me tab and farmhouse
- [ ] Me has six buttons (Rooster, Clothes, Themes, House, Collection, Achievements) and each one opens its own page.
- [ ] Me > House: tap Left or Right on a part and the farmhouse on the farm changes straight away. Tap Automatic to go back.
- [ ] Parts you haven't reached show a lock and their farm number. Tapping one says which farm unlocks it.
- [ ] At night, a lit window or lantern you switched off doesn't glow.

## Coop tech
- [ ] After buying your 5th farm, a trophy says "Coop tech: Water Trough" and every coop gets a little water trough. Tapping the trophy opens Me > Coops.
- [ ] Me > Coops: tap Shown on a gadget and it disappears from every coop, but its bonus (shown under its name) stays.
- [ ] Gadgets you haven't unlocked say Locked and which farm unlocks them.
- [ ] With lots of gadgets on, the coops still look tidy and you can still tap them to collect eggs.

## Speed on an older phone
- [ ] Play for 5 minutes with six coops full of hens: the farm stays smooth and the phone doesn't get hot.
- [ ] Settings > Battery saver: on still looks smooth.
- [ ] At night (or set the phone's clock to 22:00), the fireflies and lit windows don't make it stutter.

## Settings links
- [ ] Help & questions opens the help page in the browser. Send feedback opens the email app with the version and phone filled in.

Send Kiro anything that looks wrong, with the phone model.

## Collectives (about 3 minutes, needs farm 5)
- [ ] Tap the button at the left of the bar above the farm. The panel slides down over the whole farm, and the farm stays the same size. Tap it again and the panel closes.
- [ ] Join a Collective. Four players show, and the week's goal bar fills as the members' eggs come in.
- [ ] **Go there**. The bar above the farm turns blue and the farm starts at 1. Collect some eggs: "your eggs this week" goes up. **Back to my farm** brings your own farm back exactly as you left it.
- [ ] **Boost** a member: the free boost works once, then it asks for skill coins.
- [ ] **Visit** a member: their rooster and farm show, and the "Visiting ..." bar with **Back** sits where the coop bar is (the farmhouse is not covered). Tapping a chicken or sheep only clucks or baas; tapping anything else does nothing. No "+$" appears over their farmhouse, and none of your own farm's sounds play (only music and the animals you tap). **Back** (or the phone's back button) returns, and your farm has kept earning.
- [ ] Settings → Danger zone → **Leave my Collective**: after you confirm, you are out of the Collective and your farms are unchanged.
- [ ] The Collective menu says how many more minutes to farm on the Collective farm this week to share the prize, and the number goes down while you play there.
- [ ] An achievement earned while the Collective menu is open (or while visiting) only slides in after you close it.

## Fixes from the 31 Dec audit (about 5 minutes)
- [ ] Buy Plump Hens (Skills), fill a coop past its Coop Space size, swipe the app away and reopen it: the coop still has the same number of chickens and eggs.
- [ ] Press Home, wait 2 minutes, come back: one "Welcome back" message, with the expected amount (not two).
- [ ] Watch the ad for a cash boost, leave for longer than the boost has left, come back: the away cash is less than double the normal amount.
- [ ] Claim the daily gift, set the phone's date back a day and reopen: no new gift or new challenges. Set the date back to today.
- [ ] Signed in to Play Games: Settings → Reset all progress. After the restart the fresh farm stays (the old farm is not restored or offered).
- [ ] On a 320 px wide phone (or the smallest you have), late game: both coop upgrade buttons fit inside each coop card.

## Coin balance (1 Jan)
- [ ] Tap coops until a golden egg pays cash instead of coins (after 20 golden-egg coins in a day; quicker with the Golden Touch skills). One message explains it, later golden eggs just show "+$". The next day they pay coins again.
- [ ] A daily challenge never pays more than 12 coins, even with a long streak and Daily Dozen.
- [ ] Store: six skill coin packs, 55 / 120 / 350 / 760 / 1650 / 4500 coins, at A$1.49 / 2.99 / 7.99 / 15.99 / 32.99 / 79.99 (each 10% off the first time), with the Play prices shown on the buttons.

## Smaller fixes (1 Jan)
- [ ] Start a rewarded ad and close it before the end: the message says to watch the whole ad (not "could not play"), and no reward is given.
- [ ] In a Collective, Reset all progress: the Collective menu still shows your group with **Leave**.

## Collection day (1 Jan)
- [ ] Monday to Saturday the Collective menu says "Farming ends in …". At Saturday midnight (AEST) the week's result pops up and you are moved back to your own farm.
- [ ] On Sunday the menu says "Collection day", the Collective farm can't be entered, there are no Boost or Vote buttons, and a won DNA Boost can be picked.
- [ ] On Monday a fresh Collective farm opens.

## More looks (1 Jan)
- [ ] Me → Rooster: a Pets row. The Kitten comes with 500 eggs collected (the Kitten Pal goal, since 3 Jan), the Puppy with 20K coop taps; the pet sits by the rooster's feet on the farm.
- [ ] Store → Costumes: four full costumes at A$4.99 (Astronaut, Superhero, Firefighter, Scarecrow). Buying one gives every piece; "Wear all" puts them on.
- [ ] Store: single looks A$1.49, four pets A$1.49 in the Pets tab.

## Pets, names and Legend skills (2 Jan)
- [ ] The paw button at the right of the farm bar drops the Pets menu down over the farm, like the Collective menu (only one of them is open at a time; Back closes it). It shows the worn pet with its rarity, level and XP bar. Tap the pencil to name it; a rude name is refused, a friendly one is kept. Renaming later costs 1 pet skill point.
- [ ] Play Fox Watch: a 3-2-1 countdown, then foxes run along the paths to the coops for 40 seconds. Tap them to shoo them; the pet jumps to where you tap. A fox that reaches a coop takes a hen (the count at the top). No popups or messages appear until the game ends.
- [ ] Pets menu: three rows (Fox Watch, Egg Drop, Rooster Chorus), each with how to play, your best score, the score for x1.5 XP and a Play button. One XP line above them: the 5 games a day are shared by all three.
- [ ] Play Egg Drop: hens on a perch lay eggs. Drag the basket (or tap a spot) to catch them; golden eggs give x3; a rotten grey-green egg costs a life if caught, a missed good egg costs a life. It speeds up. The pet runs under the basket. Stop and Android Back both quit with no XP.
- [ ] Play Rooster Chorus: four coops light up and cluck in turn, then "Your turn!": tap them in the same order. Each round adds one. A mistake costs a life (3) and the same sequence is shown again. The pads are big enough for a thumb on a small phone.
- [ ] The result popup shows the score and the XP. Only the first 5 games a day give XP. Losing 10 hens ends the game early with half XP.
- [ ] Learn a pet skill with a skill point. Its effect works only while that pet is worn.
- [ ] Collective menu: pick your name (pencil next to "You"). Other members show their pet's name, and the flag button reports a name (it is hidden for you at once).
- [ ] Pick a pet in the Pets menu (Your pets → Wear). Pets are no longer in Me → Rooster. "More pets" lists the ones still to get, and how.
- [ ] Store → Pets: four mythical pets (Dragon, Phoenix, Pegasus, Unicorn) at A$2.99.
- [ ] Seasonal packs (A$8.99): from 14 days before Christmas, Easter, Halloween and the Australian summer, Store → Today and Costumes show the pack: a farm theme, a hat, a costume, an accessory and a mythical pet. "Wear all" puts everything on. Set the phone's date to 20 December to see the Christmas and Summer packs.
- [ ] Skill Tree → Legend (after 50 farms): Eternal Eggs, Legendary Taps and Bottomless Nests show "Lv 0" with no cap.

## Pet art and wandering (2 Jan)
- [ ] Pets are drawn with twice the pixels (16x14). Check the Fox Cub, Panda, Red Panda, Pegasus and Unicorn in the Pets menu.
- [ ] The worn pet wanders the open grass on its own, stops now and then, and hops with a heart when tapped. It no longer walks glued to the rooster.

## Pets stay (2 Jan)
- [ ] Pets stay unlocked for good once unlocked (an earned mythical pet too), also after Reset all progress. Bought full costumes and seasonal packs are kept after a reset as well.

## County Show and Heritage Breeds (needs a season to be running: the first one starts Monday 4 Jan 2027)
- [ ] A ribbon button sits at the right of the farm bar (after the paw). It is hidden before 4 Jan 2027. Tapping it drops the County Show panel over the farm; the Collective and Pets menus close when it opens, and it closes when they open. Back closes it. On a 320 px wide phone the bar still shows "Next farm" and its price.
- [ ] The panel shows the season name and time left, the tier bar, this week's theme with 3 tasks, the Free and Pass rows (scroll sideways), this season's 5 looks and the Show Pass box. Nothing is clipped or overlaps.
- [ ] Claim a reward by tapping a glowing cell, and **Claim all**. A red dot sits on the ribbon button while something can be claimed.
- [ ] Rosettes grow from: a daily challenge claimed, the daily gift, pet games (only the first 5 a day, shared by all three), time on the farm (a few a minute, capped per day) and finished weekly tasks. Watching an ad never gives Rosettes.
- [ ] No Show popups or toasts appear during a pet game; they wait until it ends.
- [ ] Store > Coins lists **Show Pass** (A$4.99, a consumable). Buy it (test account): the Pass row opens, every tier already reached can be claimed, and the button says Owned. Buying again the same season says you already have it. Restore purchases after a reinstall brings it back on the same season.
- [ ] Set the phone clock to after the season's end and open the game: one popup lists everything that was given automatically (free, and pass rows if you had the pass). The new season starts at tier 0 with new tasks.
- [ ] Settings > Reset all progress: the Show progress, pass and season looks are kept; Heritage Breeds are cleared. The Reset text says so.
- [ ] From farm 30, tapping the farmhouse now and then hatches a rare hen (a toast, and the hen walks out in its own colours). Me > Breeds shows the 24 breeds in 6 sets with their bonuses; owned breeds wander the pens among the normal hens.
- [ ] A breed found again gives 5 skill coins. Breeds stay through new farms.

For iPhone, see the test list at the end of `IOS.md` (it cannot be tested until a Mac and an Apple account exist).

## Mysterious Pet Treats and Mythical pets
- [ ] Show panel: on the Pass row, tiers 3, 6, 9 ... 30 show a purple and gold biscuit icon with 1. The free row never shows one. The pass box says it gives 10 Mysterious Pet Treats.
- [ ] Claim a paid tier with a Treat: the toast says "Claimed: ..., 1 Mysterious Pet Treat". Buy the pass mid-season: the reached Treat tiers can all be claimed.
- [ ] Pets menu: the worn pet's card shows its rarity and "Treats: N". Below it, the upgrade row says "Upgrade to Rare" (2 Treats), Rare to Legendary 5, Legendary to Mythical 10. With too few Treats the button is greyed and the row says "From the Show Pass" with an "Open the Show" link. Tap Upgrade: a confirm appears; Upgrade raises the rarity with confetti and the new skill starts at level 0.
- [ ] A Mythical pet (Dragon, Phoenix, Pegasus, Unicorn, or an upgraded one) has a purple and gold outline with sparkles on the farm and in the Pets menu, and its skills show "Level 12 · next: 1 Treat" past level 10. Learn costs 1 Treat, with no top level.
- [ ] Wearing a Mythical pet: everything the farm earns is 5% higher on your own farm; on the Collective farm it adds 5% to the team instead of 3%.
- [ ] Reset all progress, Replant and New Generation keep your Treats and pet rarities.
- [ ] Fox Watch: x1.5 XP now needs 1250 points.

## First return, automation and first pet (retention roadmap P1 and P2, 3 Jan, sw v55)
- [ ] Close the app fully (swipe it away), wait 10 minutes or more, open it and press Play: a Welcome-back popup shows the time away and what the hens laid (it waits until the daily gift popup is closed). Before this build a cold start paid nothing at all.
- [ ] Without the Egg Collector, let the nests of Coop 1 fill, then stay away over 5 minutes: the popup still shows and says "Your coops were full. The Egg Collector collects while you're away." With no chickens at all it says the coops were empty and to tap the farmhouse. Under 5 minutes with nothing earned: no popup.
- [ ] Open a panel (Coops) and switch apps for a few minutes, then come back: the Welcome-back popup waits until the panel is closed. Come back twice before closing it: only one popup, with both times added up.
- [ ] New player: after the guided start the goal bar reads "Next goal: Collect 100 eggs", then "Collect 500 eggs" with "Reward: your first pet!" under it. At 500 eggs a trophy says "Kitten Pal · New pet: Kitten!" (no second "New pet" message), and the paw button's Pets menu has the kitten; the pet games open. Buying farm 2 no longer gives a pet.
- [ ] An older save that got the kitten with farm 2 still has it, with its level and name, and sees no "Kitten Pal" trophy for a pet it already owns.
- [ ] Buy a farm after buying the Auto Hatchery and the Egg Collector: the confirm popup and the "Welcome to ..." popup both say they come with you, and House shows both as Active on the new farm. A New Generation and Reset all progress still clear them.
- [ ] From farm 15 (with 6 coops on the farm you leave) the new farm starts with 6 coops built, at base levels, empty. Farm 14: still one coop. The confirm popup says how many coops you start with.
- [ ] Generation tree (after farm 100): Heirloom Hatchery now says "Every farm starts with Warm Incubator and Faster Collector already upgraded" and Farmhands "Every coop a farm starts with has extra Coop Space and Laying Speed levels"; buy a level of each and check a new farm.
- [ ] Me > Breeds: the first set (Fluffballs) says "Starter set: found from farm 10". Reaching farm 10 brings one of its four breeds with the next hatch; only those four can turn up before farm 30.
- [ ] County Show: the free row has a season Comb at tier 5 (the rooster preview wears it), as well as the Feathers at 15 and the Scarf at 30. Claim it and wear it in Me > Rooster.
- [ ] Me > Rooster > My stats: a "Your farming story" list under the stats, with the play time at the guided start, first upgrade, first automation, first pet, farms 2 and 5, generation 2, the first pet game and the first County Show reward, plus how often you came back. An older save shows "Earlier" for what it did before this build.
- [ ] Settings > Send feedback: the email body ends with a line "Farming story (minutes played): tut 1, upgrade 1, ...". Nothing is sent unless you press Send.
- [ ] Switch to German and Japanese: all of the above is translated (the Welcome-back reasons, the goal reward line, the farm popups, Breeds, My stats).

## Bakery orders, milestone farms and practice labels (retention roadmap P3 and P4, sw v56)
- [ ] After the guided start, Daily shows two buttons: Daily and Bakery orders. The first order is already waiting (a few dozen eggs). Another arrives every 2 hours while there is a free place (3 at most); the button gets a red dot when an order is ready to claim, and a toast says "A Bakery order is ready!" (held while a panel is open, shown once).
- [ ] Collect eggs: the bars of every waiting order fill. At the goal the row gets a green outline, "Ready! Claim it any time." and the Claim button lights up. Claim: cash (minutes of earnings), 2 to 5 skill coins or a 15 minute x2 boost, with a toast. Close the game for 3 hours: eggs made while away do not count, and orders that arrived meanwhile are waiting.
- [ ] Leave an unfinished order for over 24 hours (or set the clock forward a day): it disappears and the board says "An order ran out of time. No problem, a new one will come." A finished order never runs out. Ignoring orders costs nothing.
- [ ] Coin orders stop giving coins after 10 coins a day from orders (the order then pays 10 minutes of earnings and the toast says so). The first 3 claims of a day give 5 Rosettes each in the County Show; the 4th gives none.
- [ ] On the Collective farm the board says "Orders wait for your own farm", the Claim buttons are grey and eggs there do not count.
- [ ] Reset all progress clears the orders. Cloud save: install on a second phone, the newer orders win.
- [ ] Buy farm 10: a "Milestone farm 10!" banner with confetti, the farm popup says "+15 coins and +1% egg value", and a gold trophy card follows. Me > Achievements has a "Milestone farms" list (10, 20 ... 100) with a tick for each earned one and the text "+1% egg value on your own farm" at the top.
- [ ] New Generation after farm 100: the trophies and the bonus stay; reaching farm 10 again in generation 2 pays nothing again and shows the normal new farm popup. An older save that is already past farm 10 or 20 gets one popup "You had already reached 2 milestone farms" and the coins, once. Reset all progress clears the trophies and the bonus.
- [ ] Ranks: under "You are ranked..." a line says "Practice rivals: computer farmers on your phone". Collective members and the member you visit carry a small "Practice" tag; your own row does not.
- [ ] Switch to German and Japanese: everything above is translated and fits at 320 px wide.

