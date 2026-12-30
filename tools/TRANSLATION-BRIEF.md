# Eggstillion translation brief

Eggstillion ("No thoughts. Just eggs.") is a cozy pixel-art idle game for Google Play by Busted Plugger
Studios. The player taps the **farmhouse** to **hatch** chickens, which walk to the selected **coop**.
Hens lay eggs; tapping a coop **collects** the eggs for cash. There are 6 coops per farm (each later coop's
eggs are worth more), **farmhouse upgrades** (Bigger Clutch, Warm Incubator, Egg Market, Auto Hatchery, Egg
Collector), a **skill tree** paid with **skill coins**, and **100 farms**: buying a new farm restarts with one
coop but multiplies egg cash and unlocks a new look for the player's **rooster**. Golden eggs give skill
coins. There are daily challenges, 26 achievements, a Store (coin packs and outfits) and opt-in ads.
Players are 13 and over; keep the tone friendly, simple and playful. No slang that could be rude.

## Your job
Write `/projects/sandbox/Eggstillion/js/lang_<code>.js` containing EVERY key in
`/projects/sandbox/Eggstillion/tools/i18n-keys.json` (about 540 English strings) translated, in this shape:

```js
// <Language> translations for Eggstillion. Keys are the English text; see js/i18n.js.
export const LANG_<CODE> = {
  "Coops": "…",
  "Hatch {0} chickens": "…",
  // … every key …
  _time: { h: '{0} …', m: '{0} …', s: '{0} …', d: '{0} …' },   // units for "3h", "12m", "5s", "2d" inside text
  _num: { dec: ',', group: '.' },                              // ONLY for languages that write 3,20 (es pt de id; ru uses group '\u00a0')
  _adj: { Sunny: …, … },   // all 12 words in FARM_ADJ
  _noun: { Meadow: …, … }, // all 12 words in FARM_NOUN
  _map: (adj, noun) => `…`, // builds a farm name from the two values above
};
```

- Use the exact English key strings (copy them; mind apostrophes, `…`, `·`, `©`, `→`, `–`). Use double
  quotes for keys and values and escape `"` inside. The file must be valid JavaScript (an ES module) with
  **only one** `export const`, no imports.
- Check with `node /projects/sandbox/Eggstillion/tools/check-lang.mjs <code>` and fix until it prints `OK`.
- Write ONLY your own file. Don't edit any other file, don't run git or builds.
- You may write the file in several steps (write the first part, then append).
- For reference, the sister game Spudillion has a finished table for your language at
  `/projects/sandbox/Incremental-Phone-Game/js/lang_<code>.js`: reuse its wording for shared UI
  (Settings, Save backup, Reset, Store, ads, purchases, daily challenges, achievements, Close, Buy, Max,
  Claim, Learn, "Skill Coins" style) so the two games read the same, and copy its `_time` and `_num`.

## Placeholders (must all be kept, each exactly once)
- `{0}`, `{1}`… are numbers ("3.10K", "x1.25", "10%", "-15%", "+2", "5s") or game names (upgrade, skill,
  achievement, look or farm names, which are translated separately and swapped in). Move them freely to
  fit your grammar. A signed value like "{0} chicken space" stands for "+1"; "{0} hatch time" for "-10%".
- `<0>…</0>` wraps bold text: keep the pair and translate the words inside.
- `[i0]`, `[i1]` are icons or line breaks: keep them, normally where they are.

## Where strings appear and length
- Bottom tabs `Coops, House, Skills, Farms, Daily, Ranks, Me`: max ~8 Latin letters or 2–3 CJK characters.
- Buttons (`Buy`, `Max`, `Claim`, `Learn`, `Build`, `Watch`, `Equip`, `Wearing`, `Locked`, `FULL`, `MAX`,
  `Done`, `Close`, `Cancel`, `OK`, `Great`): shortest natural word. `FULL` and `MAX` in capitals where your
  script has them.
- `No thoughts.` / `Just eggs.` are the two lines of the title tagline; `Play` is the title button.
  "Cock-a-doodle-doo!", "Bawk!", "Baa!" are animal sounds: use your language's own sounds.
- "Cluck yeah!" is a fun button on the new-farm popup: a playful chicken pun in your language is welcome.
- Look names (hats, feathers, costumes, accessories, combs, farm themes) are short names: translate them.
- Achievement and skill names are fun names: translate them playfully, keep them short.

## Glossary (one consistent term each)
- **chicken / hen** (hens lay eggs), **rooster** (the player's character), **coop**, **pen**, **nest**,
  **farmhouse** (also "House" tab), **hatch**, **clutch**, **egg collector**, **golden egg**,
  **skill coins** (the coin currency for the skill tree), **Store**, **farm** (100 farms to buy).
- Keep **Eggstillion**, **Busted Plugger Studios**, **Google Play**, **Android**, **iPhone** untranslated.

## Farm names
Bought farms are named "<ADJ> <NOUN>", optionally followed by a number added automatically:
FARM_ADJ = Sunny, Cozy, Lucky, Happy, Golden, Misty, Merry, Breezy, Clover, Maple, Windy, Plucky
FARM_NOUN = Meadow, Acres, Roost, Hollow, Barnyard, Hills, Pastures, Glen, Corner, Ridge, Valley, Grove
`_adj`/`_noun` values can be strings, arrays or objects (e.g. gender forms); `_map(adj, noun)` gets them
and returns the finished name (see the Spudillion file for an example in your language). The checker tests
all 144 combinations. "Humble Henhouse Farm" (the first farm) is a normal key.

## Register by language
- es: Latin-American-neutral Spanish, informal "tú". pt: Brazilian Portuguese, "você".
- de: informal "du". id: casual-friendly Indonesian ("kamu").
- ru: informal "ты". hi: simple everyday Hindi in Devanagari.
- ja: friendly polite (です/ます in sentences, short nouns for labels), katakana for loan words.
- ko: friendly polite 해요체. zh: Simplified Chinese for mainland players, "你".
