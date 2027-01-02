// Static game data: layout, economy formulas, cosmetics, farms and daily challenge templates.
import { rng, aest, aestMidnight, easterDate } from './util.js';

export const GAME = {
  name: 'Eggstillion',
  tagline: 'No thoughts. Just eggs.',
  studio: 'Busted Plugger Studios',
  year: 2026,
  version: '1.0.0',   // versionName in android/app/build.gradle
  privacyUrl: 'https://bustedpluggerstudios.com/eggstillion/privacy.html',
  helpUrl: 'https://bustedpluggerstudios.com/eggstillion/help.html', // answers to common questions
};
// Build number: drives the "What's new" popup (seenBuild in the save). It is not the Android versionCode: that lives in android/version.properties and goes up for every Play upload.
export const BUILD = 2;
// "What's new" after an update (shown once, to players who already had a farm). [icon, text]
// Build 1 is the big rebuild, so players of the old web version see what changed.
export const WHATS_NEW = [
  { build: 1, items: [
    ['egg', 'Eggstillion now speaks 10 languages (Settings > Language).'],
    ['plus', 'Hold a Buy button to keep buying. Buttons fill up as your cash grows.'],
    ['ranks', 'Hold an upgrade or skill to see exactly what the next one changes.'],
    ['star', 'Day and night follow your clock, with lit windows and fireflies after dark.'],
    ['check', 'Save backups, autosaves, and Reset now keeps what you bought in the Store.'],
    ['me', 'My stats: see your farming life in the Me tab.'],
  ] },
  { build: 2, items: [
    ['paw', 'Pets! Tap the paw button by the farm name to pick your pet, and play the pet games to level it up.'],
    ['star', 'Four mythical pets to earn late in the game, or find in the Store.'],
    ['store', 'Seasonal packs: a farm theme, an outfit and a mythical pet, around each holiday.'],
    ['flock', 'Pick your Collective name, name your pet, and report unkind names.'],
    ['skills', 'Three new Legend skills with no level cap in the Skill Tree.'],
    ['treat', 'Mysterious Pet Treats come with the Show Pass. They lift a pet to its next rarity, and a mythical pet has no skill level cap.'],
    ['ribbon', 'The County Show: weekly tasks and a 30-tier reward track that resets every 4 weeks. Tap the ribbon button by the farm name.'],
    ['hen', 'Heritage Breeds: from farm 30, rare hens hatch now and then. Collect 24 breeds for lasting bonuses (Me > Breeds).'],
  ] },
];

// ---- Canvas layout (pixel-art resolution, scaled up with CSS) ----
// The farm is W x H game pixels. The canvas itself grows to the shape of the screen, so the sky, grass and hedges
// always reach every edge (see resize() in main.js).
export const W = 216;
export const H = 330;
export const MAX_COOPS = 6;
export const HOUSE_BOX = { x: 74, y: 16, w: 68, h: 56 };   // centred at the top of the farm
export const DOOR = { x: 108, y: 72 };          // farmhouse door (chickens leave from here)
export const HOME = { x: 40, y: 56 };           // where the rooster stands, beside the farmhouse
export const LANE1 = 96;                         // horizontal path below the farmhouse
export const LANE2 = 204;                        // horizontal path between the two coop rows
export const GAPS = [73, 143];                   // vertical paths between coop columns

// Each coop slot is 60 wide: the 48px coop sprite on top, a roomy pen below it, then a status line.
export function slot(i) {
  const col = i % 3, row = Math.floor(i / 3);
  const x = 8 + col * 70, y = 106 + row * 106;
  return {
    x, y, w: 60, h: 96, col, row,
    sx: x + 6,                                         // left edge of the coop sprite
    pen: { x: x + 2, y: y + 44, w: 56, h: 36 },
    gap: col === 2 ? GAPS[1] : GAPS[0],
  };
}
// Waypoints a chicken follows from the farmhouse door to the pen of coop i.
export function route(i, jx = 0, jy = 0) {
  const s = slot(i);
  const px = s.pen.x + s.pen.w / 2 + jx, py = s.pen.y + s.pen.h / 2 + jy;
  return [{ x: DOOR.x, y: DOOR.y }, { x: DOOR.x, y: LANE1 }, { x: s.gap, y: LANE1 }, { x: s.gap, y: py }, { x: px, y: py }];
}

// ---- Coops ----
// Buying the Nth coop (n = coops already owned, 1..5) costs more than the previous one.
export const coopCost = (n) => Math.round(200 * Math.pow(3.4, n - 1));
export const COOP_UPG = [
  { id: 'cap',   name: 'Coop Space',   desc: '+2 chickens', base: 25, growth: 1.55, max: 30 },
  { id: 'speed', name: 'Laying Speed', desc: 'Hens lay 10% faster', base: 35, growth: 1.6, max: 30 },
];
// Each later coop makes upgrades cost 2.6x more than the one before it.
export const coopUpgCost = (id, coop, lvl) => {
  const u = COOP_UPG.find((x) => x.id === id);
  return Math.ceil(u.base * Math.pow(u.growth, lvl) * Math.pow(2.6, coop));
};
// Coop Space: each level adds one more chicken than the last (+2, +3, +4 …), so space keeps up with bigger hatches.
// Level 30 holds 499 chickens.
export const capAt = (lvl) => 4 + 2 * lvl + (lvl * (lvl - 1)) / 2;
export const eggCapAt = (lvl) => capAt(lvl) * 3;             // eggs a coop holds before the nests are full
export const intervalAt = (lvl) => Math.max(0.5, 4 * Math.pow(0.9, lvl)); // seconds per egg, per hen
export const eggValue = (coop) => Math.pow(3, coop);          // later coops lay more valuable eggs
export const coopTier = (c) => Math.min(3, Math.floor((c.cap + c.speed) / 14));

// ---- Farmhouse upgrades (cash) ----
// kind: 'hatch' | 'auto' | 'market'
export const HOUSE_UPG = [
  { id: 'batch',   kind: 'hatch',  name: 'Bigger Clutch',   desc: '+1 chicken per hatch',            base: 80,   growth: 1.9, max: 20 },
  { id: 'hatch',   kind: 'hatch',  name: 'Warm Incubator',  desc: '-10% hatch time',                 base: 60,   growth: 1.7, max: 20 },
  { id: 'market',  kind: 'market', name: 'Egg Market',      desc: '+25% cash per egg',               base: 150,  growth: 2.1, max: Infinity },
  { id: 'autohatch', kind: 'auto', name: 'Auto Hatchery',   desc: 'Hatches chickens by itself and moves on to the next coop when one fills up', base: 1200, growth: 1, max: 1 },
  { id: 'autocollect', kind: 'auto', name: 'Egg Collector', desc: 'Collects eggs from every coop automatically', base: 900, growth: 1, max: 1 },
  { id: 'collector', kind: 'auto', name: 'Faster Collector', desc: '-15% time between collections', base: 800, growth: 2.2, max: 10 },
];
export const houseUpgCost = (u, lvl) => Math.ceil(u.base * Math.pow(u.growth, lvl));
export const HATCH_BASE = 3;      // seconds between hatches
export const COLLECT_BASE = 8;    // seconds between automatic collections
export const houseTier = (batch, hatch, farms) => Math.min(3, Math.floor((batch + hatch + farms * 4) / 12));
// ---- Farmhouse looks (Me > House) ----
// Things that come in a left and a right, and single extras. `farm` is the farm number that unlocks it.
export const HOUSE_PAIRS = [
  { id: 'win', name: 'Window', farm: { L: 1, R: 2 } },
  { id: 'box', name: 'Flower box', farm: { L: 3, R: 3 } },
  { id: 'lamp', name: 'Door lantern', farm: { L: 4, R: 4 } },
  { id: 'shut', name: 'Shutters', farm: { L: 5, R: 5 } },
];
export const HOUSE_SINGLES = [
  { id: 'vane', name: 'Weathervane', farm: 7 },
  { id: 'gold', name: 'Golden roof', farm: 9 },
];
// the farm number that unlocks a part ('winL', 'boxR', 'vane'…)
export function housePartFarm(part) {
  const s = HOUSE_SINGLES.find((h) => h.id === part);
  if (s) return s.farm;
  const p = HOUSE_PAIRS.find((h) => part === h.id + 'L' || part === h.id + 'R');
  return p ? p.farm[part.slice(-1)] : Infinity;
}
// Automatic farmhouse: grows with the farmhouse upgrades (tier) and with each new farm.
export function autoHouse(tier, farms) {
  const out = ['winL'];
  if (tier >= 1) out.push('winR');
  if (tier >= 2) out.push('boxL');
  if (tier >= 3) out.push('gold');
  if (farms >= 2) out.push('boxR');
  if (farms >= 3) out.push('lampL', 'lampR');
  if (farms >= 4) out.push('shutL', 'shutR');
  if (farms >= 6) out.push('vane');
  return out;
}
// The farmhouse on screen: the player's own pick (Me > House) or the automatic one.
// A part can be picked once its farm is reached, or once the automatic farmhouse has earned it through upgrades.
export const houseOpen = (part, farms, tier) => housePartFarm(part) <= farms + 1 || autoHouse(tier, farms).includes(part);
export const houseParts = (s, tier) => (Array.isArray(s.house) ? s.house.filter((p) => houseOpen(p, s.farms, tier)) : autoHouse(tier, s.farms));

// ---- Prestige: buy a new farm (100 farms in all, 99 to buy; each purchase unlocks a cosmetic) ----
export const MAX_FARMS = 100;                    // farms in all: the one you start on plus 99 to buy
export const BUYABLE_FARMS = MAX_FARMS - 1;
// Price of farm number n + 2 (n = farms already bought). Each farm costs x1.5 the last for the first 10 and x1.55 up
// to farm 50. From there the step eases to x1.29 by farm 75 and stays there (2 Jan): with a constant x1.55 the
// late farms got slower and slower (farm prices rise faster than income once everything on a farm is bought), so a
// hardcore player waited a whole 90-minute session with nothing to buy around farm 70 and reached only farm 80 in
// 45 days. Now a hardcore player (about 2.5 h a day) reaches farm 100 in about 3 weeks with waits under an hour, and
// a regular one (about an hour a day) within 2 months. Early farms are unchanged (test/playtest.mjs).
const FARM_LATE = 1.55, FARM_EASE_FROM = 50, FARM_EASE_TO = 75, FARM_END_STEP = 1.29;
const farmStep = (n) => (n <= 10 ? 1.5 : n <= FARM_EASE_FROM ? FARM_LATE : n >= FARM_EASE_TO ? FARM_END_STEP
  : FARM_LATE + (FARM_END_STEP - FARM_LATE) * (n - FARM_EASE_FROM) / (FARM_EASE_TO - FARM_EASE_FROM));
const FARM_PRICES = [1.5e6];
for (let n = 1; n < 100; n++) FARM_PRICES.push(FARM_PRICES[n - 1] * farmStep(n));
export const farmCost = (n) => Math.round(FARM_PRICES[Math.min(n, 99)]);
export const FARM_BONUS = 0.25;                 // every farm owned multiplies egg cash by 1.25 (compounding)
export const farmCoins = (n) => 5 + 3 * n;      // skill coins for starting farm number n + 2
export const farmStartCash = (n) => Math.round(50 * n * n * Math.pow(1.12, n));
// New farms (P1-3, P2-3 of the retention roadmap, Jan 2027): the Auto Hatchery and Egg Collector, once bought, come along to every new farm
// (a New Generation and Reset all progress still clear them). From farm 15 on, a new farm also starts with the coops the last farm had built,
// minus the first one, up to maxExtra more (so up to all 6), at base levels: the starting cash already paid for them by then.
export const REBUILD = { fromFarm: 15, maxExtra: 5 };   // fromFarm is the farm number shown to the player (farm 15 = 14 farms bought)
// Coming back: the Welcome-back popup always shows after this many seconds away, even when nothing was earned
export const AWAY = { popupMin: 300 };
export const FARM_ADJ = ['Sunny', 'Cozy', 'Lucky', 'Happy', 'Golden', 'Misty', 'Merry', 'Breezy', 'Clover', 'Maple', 'Windy', 'Plucky'];
export const FARM_NOUN = ['Meadow', 'Acres', 'Roost', 'Hollow', 'Barnyard', 'Hills', 'Pastures', 'Glen', 'Corner', 'Ridge', 'Valley', 'Grove'];
// Every name is different for the first 144 farms: the adjective cycles, the noun steps along as it wraps.
export function farmName(n) {
  if (n === 0) return 'Humble Henhouse Farm';
  const i = (n - 1) % 144, r = i % FARM_ADJ.length, q = Math.floor(i / FARM_ADJ.length);
  const round = Math.floor((n - 1) / 144);
  return `${FARM_ADJ[r]} ${FARM_NOUN[(q + r * 5) % FARM_NOUN.length]}${round ? ' ' + (round + 1) : ''}`;
}

// ---- Late game: New Generation (prestige at farm 100) ----
// With all 100 farms owned the rooster can hand the farms down to its chick: the farm run starts over from farm 1
// (cash, coops, farmhouse upgrades, farm count) and everything else stays (skills, looks, pets, the Show, the Collective).
// Each generation pays a lasting egg cash multiplier and Golden Feathers for the Generation tree. Every number is tuned
// with test/playtest.mjs (hardcore bot: run 2 takes about 53% of run 1's time, run 3 about 32%, then it settles near 10-15%).
export const GEN = {
  // A later run is already much faster with no bonus at all (skills, Legend skills, breeds and the Egg Jar stay, and every run's
  // farms pay about 15,000 skill coins, which buy endless Legend levels). With mult 2.4 and all coins, run 2 took 28% of run 1
  // and run 3 on fell to 10%. So the multiplier is small and later runs get only part of the farm coins back.
  mult: 1.2,             // egg cash multiplier per generation after the first: generation g pays mult^(g-1), like FARM_BONUS
  coinShare: 0.2,        // share of a farm's skill coins paid in generation 2 and on (the first run pays all of them)
  feathersBase: 8,       // Golden Feathers for finishing generation g: feathersBase + feathersStep * (g - 1)
  feathersStep: 4,
  repeatEvery: 5,        // on later runs every 5th farm also gives a Golden Feather (its look is already owned)
  repeatFeathers: 1,
  maxGen: 999,           // a save never counts more (1.2^998 is still a number a game can hold)
  lookMax: 13,           // generations 2..13 each have their own gold-and-colour Feathers and Comb
};
export const genMult = (g) => Math.pow(GEN.mult, Math.max(0, g - 1));
export const genFeathers = (g) => GEN.feathersBase + GEN.feathersStep * (Math.max(1, g) - 1);
// The Generation tree, paid with Golden Feathers. cost(l) is the price of level l + 1. fx: the effect of ONE level.
//  coops (Farmhands): every coop a farm starts with begins with extra Coop Space and Laying Speed levels (GEN_FARMHANDS)
//  hatchery (Heirloom Hatchery): every farm starts with Warm Incubator and Faster Collector already upgraded (GEN_HEIRLOOM)
//  (the Auto Hatchery and Egg Collector now stay through new farms on their own, see startHomeFarm; 3 Jan 2027)
//  land: cheaper new farms (on top of Land Deal)            cash: egg cash        fox: XP from all three pet games
//  show: County Show Rosettes from weekly tasks              gild: the Golden Meadow farm theme (cosmetic)
export const GEN_PERKS = [
  { id: 'hatchery', name: 'Heirloom Hatchery', desc: 'Every farm starts with Warm Incubator and Faster Collector already upgraded', max: 2, base: 4, growth: 2.5 },
  { id: 'land', name: 'Family Land', desc: '-2% on the price of new farms', max: 10, base: 3, growth: 1.22, fx: { farmdisc: 0.02 } },
  { id: 'coops', name: 'Farmhands', desc: 'Every coop a farm starts with has extra Coop Space and Laying Speed levels', max: 5, base: 3, growth: 1.6 },
  { id: 'yolk', name: 'Golden Yolks', desc: '+5% egg cash', max: 10, base: 4, growth: 1.3, fx: { value: 0.05 } },
  { id: 'fox', name: 'Fox Friends', desc: '+10% XP from pet games', max: 5, base: 3, growth: 1.4, fx: { petxp: 0.1 } },
  { id: 'show', name: 'Blue Ribbons', desc: '+10% Rosettes from County Show tasks', max: 5, base: 3, growth: 1.4, fx: { rosette: 0.1 } },
  { id: 'gild', name: 'Gilded Meadow', desc: 'Unlocks the Golden Meadow farm theme', max: 1, base: 6, growth: 1 },
];
export const GEN_HEIRLOOM = { ids: ['hatch', 'collector'], perLevel: 1 };   // Heirloom Hatchery: each level starts Warm Incubator and Faster Collector one level up on every farm. Bigger Clutch levels made hardcore generation runs 15-30% faster (test/playtest.mjs); these stay within 10%
export const GEN_FARMHANDS = { perLevel: 1 };                          // Farmhands: each level gives every starting coop 1 more level of Coop Space and of Laying Speed (up to 5). With the coops built for free from farm 15 (REBUILD), more would be worth millions on a late farm
export const GEN_FX = Object.assign({}, ...GEN_PERKS.filter((p) => p.fx).map((p) => p.fx));   // the effect of one level of each perk, by name
export const genPerkCost = (p, l) => Math.ceil(p.base * Math.pow(p.growth, l));

// ---- Cosmetics ----
// Every cosmetic is { id, name, cost (coins), icon }. Cost 0 means everyone owns it.
export const SLOTS = [
  { id: 'feather', label: 'Feathers', icon: '🪶' },
  { id: 'comb',    label: 'Comb',     icon: '🐓' },
  { id: 'hat',     label: 'Hats',     icon: '🎩' },
  { id: 'costume', label: 'Costumes', icon: '🧥' },
  { id: 'acc',     label: 'Accessories', icon: '🕶' },
  { id: 'pet',     label: 'Pets',     icon: '🐾' },
  { id: 'theme',   label: 'Farm Themes', icon: '🏞' },
];
export const FEATHERS = [
  { id: 'classic', name: 'Classic Red',    c: '#c0562e', acc: '#2e8b6a', icon: '🟠' },
  { id: 'snow',    name: 'Snow White',     c: '#f4f0e6', acc: '#9ab0c8', icon: '⚪' },
  { id: 'chestnut', name: 'Chestnut',    c: '#8a4a2a', acc: '#2e6a4a', icon: '' },
  { id: 'ash',      name: 'Speckled Grey', c: '#9a9aa4', acc: '#4a5a8a', icon: '' },
  { id: 'honey',    name: 'Honey Gold',   c: '#d89a4a', acc: '#7a3a1a', icon: '' },
  { id: 'midnight',name: 'Midnight',      c: '#34343f', acc: '#3aa0a0', icon: '⚫' },
  { id: 'sunny',   name: 'Sunny Yellow',  c: '#e8b030', acc: '#d0701a', icon: '🟡' },
  { id: 'slate',   name: 'Slate Blue',    c: '#6a86a8', acc: '#2a4a78', icon: '🔵' },
  { id: 'rosy',    name: 'Rosy Pink',     c: '#e07a9a', acc: '#a02a60', icon: '🌸' },
  { id: 'mint',    name: 'Mint',          c: '#6ac8a0', acc: '#2a7a6a', icon: '🟢' },
  { id: 'royal',   name: 'Royal Purple',  c: '#7b4fb0', acc: '#e0c040', icon: '🟣' },
];
export const COMBS = [
  { id: 'single', name: 'Classic Comb',  icon: '🔺' },
  { id: 'rose',   name: 'Rose Comb',    icon: '🌹' },
  { id: 'spiky',  name: 'Spiky Comb',   icon: '⚡' },
];
export const HATS = [
  { id: 'none',   name: 'No hat',        icon: '🚫' },
  { id: 'straw',  name: 'Straw Hat',    icon: '👒' },
  { id: 'cap',    name: 'Ball Cap',     icon: '🧢' },
  { id: 'party',  name: 'Party Hat',    icon: '🎉' },
  { id: 'beanie', name: 'Beanie',       icon: '🧶' },
  { id: 'cowboy', name: 'Cowboy Hat',   icon: '🤠' },
  { id: 'chef',   name: 'Chef Hat',     icon: '👨‍🍳' },
  { id: 'pirate', name: 'Pirate Hat',   icon: '🏴‍☠️' },
  { id: 'tophat', name: 'Top Hat',      icon: '🎩' },
  { id: 'wizard', name: 'Wizard Hat',   icon: '🧙' },
  { id: 'viking', name: 'Viking Helm', icon: '⚔️' },
  { id: 'crown',  name: 'Golden Crown',icon: '👑' },
  // pieces of full costumes (Store > Costumes, A$4.99 a set)
  { id: 'spacehelm',   name: 'Space Helmet',      icon: '' },
  { id: 'firehelm',    name: 'Firefighter Helmet', icon: '' },
  { id: 'strawfloppy', name: 'Floppy Straw Hat',  icon: '' },
];
export const COSTUMES = [
  { id: 'none',    name: 'Just feathers',   icon: '🚫' },
  { id: 'overalls',name: 'Farm Overalls',  icon: '👖' },
  { id: 'sweater', name: 'Cozy Sweater',   icon: '🧶' },
  { id: 'hoodie',  name: 'Blue Hoodie',    icon: '🧥' },
  { id: 'labcoat', name: 'Lab Coat',       icon: '🥼' },
  { id: 'tuxedo',  name: 'Tuxedo',         icon: '🤵' },
  { id: 'cape',    name: 'Hero Cape',      icon: '🦸' },
  { id: 'pirate',  name: 'Pirate Coat',   icon: '🦜' },
  { id: 'armor',   name: 'Knight Armor',  icon: '🛡️' },
  // pieces of full costumes (Store > Costumes, A$4.99 a set)
  { id: 'spacesuit', name: 'Space Suit',      icon: '' },
  { id: 'herosuit',  name: 'Superhero Suit',  icon: '' },
  { id: 'firecoat',  name: 'Firefighter Coat', icon: '' },
  { id: 'burlap',    name: 'Scarecrow Burlap', icon: '' },
];
export const ACCS = [
  { id: 'none',     name: 'Nothing',        icon: '🚫' },
  { id: 'glasses',  name: 'Round Glasses', icon: '👓' },
  { id: 'bandana',  name: 'Red Bandana',   icon: '🔴' },
  { id: 'shades',   name: 'Cool Shades',   icon: '🕶️' },
  { id: 'scarf',    name: 'Striped Scarf', icon: '🧣' },
  { id: 'monocle',  name: 'Monocle',       icon: '🧐' },
  { id: 'phones',   name: 'Headphones',    icon: '🎧' },
  { id: 'medal',    name: 'Gold Medal',    icon: '🥇' },
  // pieces of full costumes (Store > Costumes, A$4.99 a set)
  { id: 'heromask', name: 'Hero Mask',     icon: '' },
  { id: 'strawtuft', name: 'Straw Tufts',  icon: '' },
];
// Pets sit beside the rooster. The kitten is the reward for collecting 500 eggs (about minute 3-5; it used to come with farm 2, and players
// who already have it keep it), the puppy comes with an achievement; the others are in the Store.
export const PETS = [
  { id: 'none',     name: 'No pet',   icon: '' },
  { id: 'kitten',   name: 'Kitten',   icon: '' },
  { id: 'puppy',    name: 'Puppy',    icon: '' },
  { id: 'parrot',   name: 'Parrot',   icon: '' },
  { id: 'bunny',    name: 'Bunny',    icon: '' },
  { id: 'hedgehog', name: 'Hedgehog', icon: '' },
  { id: 'tortoise', name: 'Tortoise', icon: '' },
  // 2 Jan: the four mythical pets (legendary until the Treats came in), earned late in the game or A$2.99 each in the Store
  { id: 'dragon',   name: 'Dragon',   icon: '' },
  { id: 'phoenix',  name: 'Phoenix',  icon: '' },
  { id: 'pegasus',  name: 'Pegasus',  icon: '' },
  { id: 'unicorn',  name: 'Unicorn',  icon: '' },
];
// The mythical pets: how each is earned (or buy it in the Store)
export const LEGEND_PETS = [
  { id: 'dragon', earn: { farms: 60 } },
  { id: 'phoenix', earn: { farms: 99 } },
  { id: 'pegasus', earn: { coWins: 25 } },
  { id: 'unicorn', earn: { petLevel: 25 } },
];
// ---- Pets: the pet games, pet levels and pet skills (2 Jan) ----
// Every pet has a rarity. Normal pets learn 2 skills, rare pets 3, legendary and mythical pets 4. A worn pet's skills
// work on the farm, and every member's pet adds a little to everyone's Collective farm (team). A mythical pet also adds
// own: +5% to everything the player's own farm earns while it is worn. max: the top level of each pet skill (mythical: none,
// a level past PET_SKILL_MAX costs a Mysterious Pet Treat). The pets that were legendary on 2 Jan are mythical from the start.
export const PET_RARITY = {
  normal: { name: 'Normal', skills: 2, team: 0.01, own: 0, max: 10 },
  rare: { name: 'Rare', skills: 3, team: 0.02, own: 0, max: 10 },
  legendary: { name: 'Legendary', skills: 4, team: 0.03, own: 0, max: 10 },
  mythical: { name: 'Mythical', skills: 4, team: 0.05, own: 0.05, max: Infinity },
};
export const PET_RANKS = ['normal', 'rare', 'legendary', 'mythical'];
// Mysterious Pet Treats an upgrade TO this rarity costs (a paid pass reward, see SHOW.treatEvery)
export const TREAT_COST = { rare: 2, legendary: 5, mythical: 10 };
export const nextRarity = (r) => PET_RANKS[PET_RANKS.indexOf(r) + 1] || null;
export const PET_SKILL_MAX = 10;   // each pet skill goes to level 10 (points); a mythical pet goes on for 1 Treat a level. per: the effect of one level
export const PET_SKILLS = [
  { id: 'guard', name: 'Guard', desc: 'Keeps foxes away: hens lay 2% faster', per: 0.02 },
  { id: 'charm', name: 'Charmer', desc: 'Buyers love it: eggs sell for 3% more', per: 0.03 },
  { id: 'farmhand', name: 'Farmhand', desc: 'Helps carry eggs: +4% egg storage in nests', per: 0.04 },
  { id: 'warm', name: 'Warm Fur', desc: 'Keeps the eggs cosy: hatch 2% faster', per: 0.02 },
  { id: 'tapper', name: 'Helping Paw', desc: '+5% cash when you tap a coop', per: 0.05 },
  { id: 'lucky', name: 'Lucky Paws', desc: 'Golden eggs turn up 3% more often', per: 0.03 },
  { id: 'cosy', name: 'Cosy Coops', desc: '+2% chicken space in every coop', per: 0.02 },
  { id: 'quick', name: 'Egg Fetcher', desc: 'Egg Collector works 3% faster', per: 0.03 },
];
const PET_TABLE = {
  kitten: ['normal', ['guard', 'lucky']], puppy: ['normal', ['guard', 'farmhand']],
  parrot: ['rare', ['charm', 'lucky', 'tapper']], bunny: ['rare', ['warm', 'cosy', 'farmhand']],
  hedgehog: ['rare', ['guard', 'quick', 'charm']], tortoise: ['rare', ['cosy', 'warm', 'quick']],
  dragon: ['mythical', ['guard', 'warm', 'charm', 'tapper']], phoenix: ['mythical', ['warm', 'lucky', 'charm', 'quick']],
  pegasus: ['mythical', ['quick', 'farmhand', 'guard', 'lucky']], unicorn: ['mythical', ['lucky', 'charm', 'cosy', 'farmhand']],
};
export const PET_IDS = Object.keys(PET_TABLE);
// The order a pet learns its skills in: the ones it has, then the others, turned by the pet's place in the list so each pet
// differs. Fixed, so a rarity upgrade adds the same new skills on every phone.
const petSkillOrder = (id) => {
  const base = PET_TABLE[id][1], rest = PET_SKILLS.map((k) => k.id).filter((k) => !base.includes(k)), r = PET_IDS.indexOf(id) % rest.length;
  return [...base, ...rest.slice(r), ...rest.slice(0, r)];
};
export const PET_ORDER = Object.fromEntries(PET_IDS.map((id) => [id, petSkillOrder(id)]));
// rarity: the pet's real rarity (state.js passes the upgraded one); left out, the rarity it starts with. Skills: the first
// PET_RARITY[rarity].skills of its order.
export const petInfo = (id, rarity) => {
  const r = PET_TABLE[id];
  if (!r) return null;
  const ry = PET_RARITY[rarity] ? (PET_RANKS.indexOf(rarity) > PET_RANKS.indexOf(r[0]) ? rarity : r[0]) : r[0];
  return { id, name: PETS.find((p) => p.id === id).name, rarity: ry, base: r[0], skills: PET_ORDER[id].slice(0, PET_RARITY[ry].skills) };
};
// The pet games (Fox Watch, Egg Drop, Rooster Chorus). XP from the first MINI.perDay games each AEST day, shared by all three
// (so a pet does not level 3x faster). Failing gives half the XP; a score of 1.5x what a casual player usually gets (the sims in
// test/) gives 1.5x; a perfect game (no lives lost) gives 2x. The same rules for every game; each game has its own numbers in MINIS.
export const MINI = { secs: 40, xp: 100, perDay: 5, fail: 0.5, great: 1.5, perfect: 2 };
// Per game: lives, casual (a casual bot's usual score: test/fox-sim.mjs, egg-sim.mjs, chorus-sim.mjs), greatScore (half of 1.5x casual,
// the owner's rule from 1 Jan) and the numbers that tune how it plays. Perfect = no lives lost.
export const MINIS = {
  fox: { lives: 10, casual: 1670, greatScore: 1250 },   // casual: foxes at 75% of their old speed (2 Jan)
  // Egg Drop: hens lay along a perch, drag the basket. lay/fall: [start, end] over the game (seconds between eggs, pixels a second)
  egg: { lives: 6, casual: 1220, greatScore: 915, lay: [1.0, 0.5], fall: [100, 170], gold: 0.08, rotten: 0.14, basketW: 32, basketSpeed: 440, pts: 15 },
  // Rooster Chorus: repeat the coops' order. pads: the coop slots that light up; on/gap: seconds a coop is lit / dark between (start, slowest..fastest)
  chorus: { lives: 3, casual: 1154, greatScore: 865, pads: [0, 2, 3, 5], start: 2, on: [0.5, 0.26], gap: [0.22, 0.1], pts: 50 },
};
export const MINI_IDS = Object.keys(MINIS);
export const petXpFor = (L) => 100 + 50 * (L - 1);   // XP from level L to L + 1; every level gives one pet skill point
// Themes recolour the whole farm. fx: weather or sky particles drawn on top.
export const THEMES = [
  { id: 'meadow', name: 'Green Meadow',    icon: '🌿', fx: 'none',   sky: ['#7ec8f0', '#bfe6f5'], g1: '#5fa341', g2: '#548f38', path: '#c9a063', path2: '#b08a50', fence: '#d8b878', wall: '#b98a50', roof: '#b03a2e', cwall: '#c89a5a', croof: '#a84030', flower: '#f4d03f', sun: '#fff3a0', tree: '#2f7d32' },
  { id: 'spring', name: 'Blossom Spring', icon: '🌸', fx: 'petals', sky: ['#a8d8f8', '#f4e4f0'], g1: '#7ac05a', g2: '#6ab04a', path: '#d8b890', path2: '#c0a078', fence: '#f4e8e0', wall: '#e8c8a8', roof: '#d86a8a', cwall: '#f0d0b0', croof: '#e08aa0', flower: '#ff9ac0', sun: '#fff8c0', tree: '#f09ac0' },
  { id: 'autumn', name: 'Autumn Harvest', icon: '🍂', fx: 'leaves', sky: ['#f0b878', '#f8dca8'], g1: '#b88a38', g2: '#a87a2e', path: '#8a6a40', path2: '#6e5230', fence: '#8a6a40', wall: '#8a5a30', roof: '#8a3a22', cwall: '#a06a38', croof: '#7a3220', flower: '#e8503a', sun: '#ffd080', tree: '#d0642a' },
  { id: 'winter', name: 'Snowy Winter',   icon: '❄️', fx: 'snow',   sky: ['#aac4d8', '#dce8f0'], g1: '#e4eef4', g2: '#d0e0ea', path: '#b8a890', path2: '#a09078', fence: '#9a8a78', wall: '#9a7a58', roof: '#4a6a8a', cwall: '#a88860', croof: '#5a7a9a', flower: '#8ad0f0', sun: '#ffffff', tree: '#2f6a5f' },
  { id: 'sunset', name: 'Golden Sunset', icon: '🌅', fx: 'none',   sky: ['#f0705a', '#f8c070'], g1: '#6a9a4a', g2: '#5a8a3c', path: '#c08a58', path2: '#a87444', fence: '#c8905a', wall: '#b07848', roof: '#8a2a3a', cwall: '#b88050', croof: '#8a3040', flower: '#ffb040', sun: '#ffe080', tree: '#3a7a3a' },
  { id: 'desert', name: 'Desert Ranch',  icon: '🌵', fx: 'none',   sky: ['#7ed0f0', '#f8e8b8'], g1: '#e0c080', g2: '#d4b270', path: '#c09860', path2: '#a88048', fence: '#a07848', wall: '#d0a068', roof: '#b0583a', cwall: '#d8aa70', croof: '#a85030', flower: '#e85a8a', sun: '#fff0a0', tree: '#7a9a4a' },
  { id: 'night',  name: 'Starry Night',  icon: '🌙', fx: 'stars',  sky: ['#10183a', '#2a3a6a'], g1: '#2f5a3a', g2: '#274c32', path: '#6a5a48', path2: '#54463a', fence: '#6a5a48', wall: '#6a5238', roof: '#4a2a3a', cwall: '#74583c', croof: '#503038', flower: '#a0c0ff', sun: '#f0f0d8', tree: '#1f4a2f' },
  { id: 'candy',  name: 'Candy Land',    icon: '🍭', fx: 'petals', sky: ['#ffb0e0', '#c8f0ff'], g1: '#a8e8c0', g2: '#98d8b0', path: '#ffd0e8', path2: '#f0b8d8', fence: '#ffffff', wall: '#ffd8f0', roof: '#ff6aa8', cwall: '#fff0b8', croof: '#7ad0f0', flower: '#ff6aa8', sun: '#fff8a0', tree: '#ff9ac8' },
];
// ---- Farm rewards: buying farm number k (k = 1..99) unlocks one more cosmetic, 99 in all ----
const hex = (h, s, l) => {
  h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const farmItems = { feather: [], theme: [], hat: [], costume: [], acc: [], comb: [] };
// 24 feather colours
[['Coral', 8, 70, 62], ['Peach', 25, 80, 75], ['Apricot', 32, 85, 62], ['Lemon', 52, 90, 68], ['Lime', 85, 65, 55], ['Fern', 115, 40, 45],
  ['Jade', 150, 50, 48], ['Aqua', 175, 60, 55], ['Sky Blue', 200, 70, 68], ['Cobalt', 220, 65, 48], ['Indigo', 245, 45, 42], ['Lavender', 265, 50, 72],
  ['Orchid', 285, 45, 60], ['Magenta', 310, 65, 52], ['Rose', 335, 60, 66], ['Cherry', 350, 75, 45], ['Cocoa', 22, 40, 30], ['Sand', 40, 35, 70],
  ['Pearl', 210, 12, 88], ['Smoke', 220, 8, 55], ['Frost', 195, 40, 86], ['Ember', 14, 85, 52], ['Moss', 95, 35, 35], ['Twilight', 255, 50, 28],
].forEach(([name, h, s, l]) => farmItems.feather.push({ id: slug(name), name, c: hex(h, s, l), acc: hex(h + 150, s, Math.max(20, l - 12)), icon: '' }));
// 24 farm themes: a hue and a mood (day, dusk, night or grey) give the whole palette
const makeTheme = (name, h, mood, fx) => {
  const gh = 100 + (h % 60), night = mood === 'night', dusk = mood === 'dusk', grey = mood === 'grey';
  const sat = grey ? 12 : 40, lg = night ? 26 : dusk ? 36 : 42;
  const sky = night ? [hex(h, 50, 14), hex(h, 45, 28)] : dusk ? [hex(h + 20, 55, 40), hex(h + 40, 75, 66)] : grey ? ['#9aa8b4', '#c8d2da'] : [hex(190 + (h % 40), 65, 70), hex(190 + (h % 40), 70, 85)];
  return {
    id: slug(name), name, icon: '', fx, sky, g1: hex(gh, sat, lg), g2: hex(gh, sat, lg - 5), path: hex(h + 10, grey ? 10 : 30, night ? 38 : 60), path2: hex(h + 10, grey ? 10 : 30, night ? 30 : 48),
    fence: hex(h + 25, 25, night ? 40 : 66), wall: hex(h + 12, grey ? 12 : 35, night ? 34 : 54), roof: hex(h + 160, grey ? 14 : 48, night ? 28 : 40),
    cwall: hex(h + 12, grey ? 12 : 38, night ? 38 : 60), croof: hex(h + 150, grey ? 14 : 50, night ? 32 : 44), flower: hex(h, 75, night ? 75 : 62),
    sun: night ? '#f0f0d8' : dusk ? '#ffd0a0' : '#fff6b0', tree: fx === 'petals' ? hex(h, 55, 70) : hex(gh, 45, night ? 20 : 28),
  };
};
[['Lavender Fields', 270, 'day', 'petals'], ['Peach Orchard', 22, 'day', 'petals'], ['Mint Meadow', 150, 'day', 'none'], ['Ocean Breeze', 195, 'day', 'none'],
  ['Rose Garden', 340, 'day', 'petals'], ['Golden Wheat', 48, 'day', 'none'], ['Misty Moor', 210, 'grey', 'none'], ['Cherry Grove', 350, 'day', 'petals'],
  ['Emerald Valley', 135, 'day', 'none'], ['Copper Canyon', 20, 'dusk', 'none'], ['Moonlit Pasture', 235, 'night', 'stars'], ['Aurora Farm', 160, 'night', 'stars'],
  ['Stormy Skies', 215, 'grey', 'none'], ['Sunrise Ranch', 25, 'dusk', 'none'], ['Twilight Farm', 280, 'dusk', 'stars'], ['Pumpkin Patch', 28, 'day', 'leaves'],
  ['Frosty Morning', 190, 'grey', 'snow'], ['Bamboo Grove', 105, 'day', 'none'], ['Lagoon Farm', 175, 'day', 'none'], ['Berry Fields', 320, 'day', 'none'],
  ['Sandstone Mesa', 38, 'dusk', 'none'], ['Maple Hill', 12, 'day', 'leaves'], ['Starfall Farm', 250, 'night', 'stars'], ['Cotton Candy Farm', 300, 'day', 'petals'],
].forEach(([name, h, mood, fx]) => farmItems.theme.push(makeTheme(name, h, mood, fx)));
// 18 hats: 6 new shapes and 12 colour variants. kind is the drawing; tint recolours it.
const tinted = (list, slotKind) => list.map(([name, kind, a, b]) => ({ id: slug(name), name, kind, tint: { a, b }, icon: '' }));
farmItems.hat = [
  ...[['Flower Crown', 'flowers'], ['Sporty Headband', 'headband', '#d0301f'], ['Bucket Hat', 'bucket'], ['Sailor Cap', 'sailor'], ['Santa Hat', 'santa'], ['Bunny Ears', 'bunny']]
    .map(([name, kind, a]) => ({ id: slug(name), name, kind, tint: a ? { a } : undefined, icon: '' })),
  ...tinted([['Red Cap', 'cap', '#c0392b', '#ffd84a'], ['Green Cap', 'cap', '#2e8b57', '#fff'], ['Yellow Cap', 'cap', '#e8b030', '#222'],
    ['Blue Beanie', 'beanie', '#3b6fb5', '#fff'], ['Green Beanie', 'beanie', '#2e8b57', '#ffd84a'], ['Pink Beanie', 'beanie', '#e87aa8', '#fff'],
    ['Blue Party Hat', 'party', '#3aa0e0', '#ff6aa8'], ['Green Party Hat', 'party', '#4ac04a', '#ffd84a'], ['White Top Hat', 'tophat', '#f4f0e6', '#222'],
    ['Purple Top Hat', 'tophat', '#5a3a90', '#ffd84a'], ['Blue Straw Hat', 'straw', '#e8d090', '#3b6fb5'], ['Blue Wizard Hat', 'wizard', '#3b6fb5']]),
];
// 15 costumes, all colour variants
farmItems.costume = tinted([['Red Overalls', 'overalls', '#c0392b'], ['Yellow Overalls', 'overalls', '#e8b030'], ['Purple Overalls', 'overalls', '#7b4fb0'],
  ['Red Sweater', 'sweater', '#c0392b'], ['Blue Sweater', 'sweater', '#3b6fb5'], ['Orange Sweater', 'sweater', '#e8802a'],
  ['Green Hoodie', 'hoodie', '#2e8b57'], ['Pink Hoodie', 'hoodie', '#e87aa8'], ['Charcoal Hoodie', 'hoodie', '#3a3a44'],
  ['Navy Tuxedo', 'tuxedo', '#1f2f5f'], ['Burgundy Tuxedo', 'tuxedo', '#6a1a2a'], ['Blue Scrubs', 'labcoat', '#7ac0e0'],
  ['Blue Cape', 'cape', '#3b6fb5'], ['Purple Cape', 'cape', '#7b4fb0'], ['Green Cape', 'cape', '#2e8b57']]);
// 12 accessories: 6 new shapes and 6 colour variants
farmItems.acc = [
  ...[['Bow Tie', 'bowtie', '#d0301f', '#8a1a10'], ['Eye Patch', 'eyepatch'], ['Daisy', 'daisy'], ['Jingle Bell', 'bell', '#d0301f'], ['Pearl Necklace', 'pearls'], ['Aviator Goggles', 'goggles']]
    .map(([name, kind, a, b]) => ({ id: slug(name), name, kind, tint: a ? { a, b } : undefined, icon: '' })),
  ...tinted([['Green Scarf', 'scarf', '#2e8b57', '#fff'], ['Blue Scarf', 'scarf', '#3b6fb5', '#fff'], ['Yellow Scarf', 'scarf', '#e8b030', '#c0392b'],
    ['Blue Bandana', 'bandana', '#3b6fb5'], ['Green Bandana', 'bandana', '#2e8b57'], ['Red Glasses', 'glasses', '#d0301f']]),
];
// 6 comb colours
farmItems.comb = tinted([['Golden Comb', 'single', '#e8b030'], ['Blue Rose Comb', 'rose', '#3b6fb5'], ['Purple Spiky Comb', 'spiky', '#7b4fb0'],
  ['Pink Comb', 'single', '#e87aa8'], ['Green Rose Comb', 'rose', '#2e8b57'], ['Shadow Spiky Comb', 'spiky', '#2a2a30']]);
export const FARM_REWARDS = [];   // FARM_REWARDS[k - 1] = { slot, id } is unlocked by buying farm k
{
  const target = { feather: 24, theme: 24, hat: 18, costume: 15, acc: 12, comb: 6 }, given = {}, total = 99;
  for (let k = 1; k <= total; k++) {
    // spread the slots evenly over the 99 farms: always take the slot furthest behind its share
    const slotId = Object.keys(target).reduce((best, s) => ((target[s] * k) / total - (given[s] || 0) > (target[best] * k) / total - (given[best] || 0) ? s : best));
    const it = farmItems[slotId][given[slotId] || 0];
    given[slotId] = (given[slotId] || 0) + 1;
    it.src = 'farm'; it.farm = k;
    FARM_REWARDS.push({ slot: slotId, id: it.id });
  }
  FEATHERS.push(...farmItems.feather); THEMES.push(...farmItems.theme); HATS.push(...farmItems.hat);
  COSTUMES.push(...farmItems.costume); ACCS.push(...farmItems.acc); COMBS.push(...farmItems.comb);
}
// ---- Daily shop looks: only sold on their day in the Store's Today tab (one theme and three looks a day) ----
// Colour variants of existing drawings and new farm palettes, made for every age. Themes A$4.99, looks A$2.99.
export const DAILY_LOOKS = { theme: [], hat: [], costume: [], acc: [], feather: [], comb: [] };
[['Sunflower Valley', 45, 'day', 'petals'], ['Coral Reef Farm', 8, 'day', 'none'], ['Lantern Night', 40, 'night', 'stars'], ['Harvest Moon', 30, 'night', 'stars'],
  ['Blueberry Hill', 230, 'day', 'none'], ['Peppermint Farm', 355, 'day', 'snow'], ['Tangerine Dusk', 20, 'dusk', 'none'], ['Lilac Morning', 275, 'grey', 'petals'],
  ['Cactus Canyon', 60, 'dusk', 'none'], ['Snow Globe Farm', 200, 'grey', 'snow'], ['Firefly Meadow', 120, 'night', 'stars'], ['Pink Lemonade', 330, 'day', 'petals'],
].forEach(([name, h, mood, fx]) => DAILY_LOOKS.theme.push(makeTheme(name, h, mood, fx)));
DAILY_LOOKS.hat = tinted([['Rainbow Party Hat', 'party', '#ff6aa8', '#3aa0e0'], ['Galaxy Wizard Hat', 'wizard', '#2a1a5a'], ['Mint Top Hat', 'tophat', '#7ad0b0', '#fff'],
  ['Sunset Cap', 'cap', '#e8802a', '#7b4fb0'], ['Teal Beanie', 'beanie', '#1aa0a0', '#fff'], ['Rose Straw Hat', 'straw', '#f0d8a0', '#e87aa8']]);
DAILY_LOOKS.costume = tinted([['Teal Overalls', 'overalls', '#1aa0a0'], ['Pink Sweater', 'sweater', '#e87aa8'], ['Lemon Hoodie', 'hoodie', '#e8d040'],
  ['Silver Tuxedo', 'tuxedo', '#8a8f9a'], ['Mint Scrubs', 'labcoat', '#9ae0c0'], ['Golden Cape', 'cape', '#e8b030']]);
DAILY_LOOKS.acc = tinted([['Purple Scarf', 'scarf', '#7b4fb0', '#fff'], ['Pink Bandana', 'bandana', '#e87aa8'], ['Gold Glasses', 'glasses', '#e8b030'],
  ['Blue Bow Tie', 'bowtie', '#3b6fb5', '#1f3f7a'], ['Silver Bell', 'bell', '#b8c0c8'], ['Sunset Scarf', 'scarf', '#e8802a', '#3aa0e0']]);
[['Bubblegum', 320, 70, 72], ['Ocean', 205, 70, 45], ['Sunflower', 48, 90, 55]].forEach(([name, h, s, l]) => DAILY_LOOKS.feather.push({ id: slug(name), name, c: hex(h, s, l), acc: hex(h + 150, s, Math.max(20, l - 12)), icon: '' }));
DAILY_LOOKS.comb = tinted([['Teal Comb', 'single', '#1aa0a0'], ['Golden Rose Comb', 'rose', '#e8b030'], ['Silver Spiky Comb', 'spiky', '#b8c0c8']]);
for (const [slotId, list] of Object.entries(DAILY_LOOKS)) for (const it of list) { it.src = 'daily'; it.price = slotId === 'theme' ? 499 : 149; }   // single looks A$1.49 (1 Jan)
THEMES.push(...DAILY_LOOKS.theme); HATS.push(...DAILY_LOOKS.hat); COSTUMES.push(...DAILY_LOOKS.costume);
ACCS.push(...DAILY_LOOKS.acc); FEATHERS.push(...DAILY_LOOKS.feather); COMBS.push(...DAILY_LOOKS.comb);
// ---- Seasonal packs (2 Jan): a farm theme, a three-piece outfit and a mythical pet, on sale around each holiday ----
// (Tinted versions of existing drawings. The pieces come only in their pack; the pet is also sold on its own.)
const SEASON_LOOKS = {
  christmas: { theme: makeTheme('Christmas Farm', 0, 'grey', 'snow'), hat: ['Festive Beanie', 'beanie', '#d0301f', '#ffffff'], costume: ['Christmas Sweater', 'sweater', '#c0392b'], acc: ['Jingle Bells', 'bell', '#2e8b57'], pet: 'pegasus' },
  easter: { theme: makeTheme('Easter Farm', 300, 'day', 'petals'), hat: ['Pastel Bunny Ears', 'bunny', '#ffd8ec'], costume: ['Spring Overalls', 'overalls', '#8ad0f0'], acc: ['Easter Bow Tie', 'bowtie', '#ffb0d0', '#e87aa8'], pet: 'unicorn' },
  halloween: { theme: makeTheme('Halloween Farm', 28, 'dusk', 'leaves'), hat: ['Witch Hat', 'wizard', '#2a2a34'], costume: ['Spooky Cape', 'cape', '#5a2a80'], acc: ['Pumpkin Scarf', 'scarf', '#e8802a', '#2a2a34'], pet: 'dragon' },
  summer: { theme: makeTheme('Summer Beach Farm', 50, 'day', 'none'), hat: ['Beach Straw Hat', 'straw', '#f0d890', '#3aa0e0'], costume: ['Beach Shirt', 'hoodie', '#40c0c0'], acc: ['Summer Shades', 'glasses', '#ff6aa8'], pet: 'phoenix' },
};
for (const [season, L] of Object.entries(SEASON_LOOKS)) {
  const set = `season_${season}`;
  L.theme.src = 'season'; L.theme.set = set; THEMES.push(L.theme);
  L.items = { theme: L.theme.id };
  for (const slotId of ['hat', 'costume', 'acc']) {
    const [name, kind, a, b] = L[slotId];
    const it = { id: slug(name), name, kind, tint: { a, b }, icon: '', src: 'season', set };
    ({ hat: HATS, costume: COSTUMES, acc: ACCS })[slotId].push(it);
    L.items[slotId] = it.id;
  }
}
// only in the Starter Pack (Store)
HATS.push({ id: 'golden_straw', name: 'Golden Straw Hat', kind: 'straw', tint: { a: '#ffd84a', b: '#c0392b' }, icon: '' });
// the reward for the "New Generation" achievement (a silver crown with a gold star)
HATS.push({ id: 'heirloom_crown', name: 'Heirloom Crown', kind: 'starcrown', icon: '' });
// How each cosmetic is obtained: 'free' (everyone has it), an achievement id, or a price in US cents for an
// in-app purchase. Cosmetics never change how the game plays. Skill coins are only spent in the skill tree.
const SRC = {
  'feather:classic': 'free', 'feather:snow': 'free', 'feather:chestnut': 'free', 'feather:ash': 'free', 'feather:honey': 'free', 'comb:single': 'free', 'hat:none': 'free', 'costume:none': 'free', 'acc:none': 'free', 'theme:meadow': 'free',
  'feather:sunny': 'eggs_10k', 'feather:midnight': 'eggs_100k', 'feather:slate': 'eggs_100m', 'comb:rose': 'farms_1',
  'hat:straw': 'eggs_100', 'hat:party': 'hatch_50', 'hat:beanie': 'hatch_500', 'hat:cap': 'hatch_5k', 'hat:cowboy': 'eggs_1m', 'hat:chef': 'eggs_10b',
  'costume:overalls': 'coops_3', 'costume:sweater': 'coops_6', 'costume:hoodie': 'farms_5', 'costume:labcoat': 'daily_30',
  'acc:glasses': 'eggs_1k', 'acc:bandana': 'gold_1', 'acc:shades': 'gold_25', 'acc:scarf': 'daily_7',
  'theme:spring': 'farms_15', 'theme:autumn': 'farms_40', 'theme:winter': 'farms_99',
  // single looks A$1.49 each (1 Jan); full costumes are sets (COSTUME_SETS, A$4.99)
  'feather:rosy': 149, 'feather:mint': 149, 'feather:royal': 149, 'comb:spiky': 149,
  'hat:pirate': 149, 'hat:tophat': 149, 'hat:wizard': 149, 'hat:viking': 149, 'hat:crown': 149,
  'costume:tuxedo': 149, 'costume:cape': 149, 'costume:pirate': 149, 'costume:armor': 149,
  'acc:monocle': 149, 'acc:phones': 149, 'acc:medal': 149,
  'pet:none': 'free', 'pet:kitten': 'eggs_500', 'pet:puppy': 'taps_20k', 'pet:parrot': 149, 'pet:bunny': 149, 'pet:hedgehog': 149, 'pet:tortoise': 149,
  'pet:dragon': 299, 'pet:phoenix': 299, 'pet:pegasus': 299, 'pet:unicorn': 299,   // mythical: also earned late in the game (LEGEND_PETS)
  'hat:spacehelm': 'set', 'costume:spacesuit': 'set', 'costume:herosuit': 'set', 'acc:heromask': 'set', 'hat:firehelm': 'set', 'costume:firecoat': 'set', 'hat:strawfloppy': 'set', 'costume:burlap': 'set', 'acc:strawtuft': 'set',
  'hat:golden_straw': 'starter', 'hat:heirloom_crown': 'gen_2',
  'theme:sunset': 299, 'theme:desert': 299, 'theme:night': 399, 'theme:candy': 499,
};
export const ITEMS = { feather: FEATHERS, comb: COMBS, hat: HATS, costume: COSTUMES, acc: ACCS, pet: PETS, theme: THEMES };
for (const [slotId, list] of Object.entries(ITEMS)) {
  for (const it of list) {
    if (it.src === 'farm') { it.product = `item_${slotId}_${it.id}`; continue; }
    if (it.src === 'daily') { it.product = `daily_${slotId}_${it.id}`; continue; }
    if (it.src === 'season') { it.product = it.set; continue; }
    const s = SRC[`${slotId}:${it.id}`];
    if (s === undefined) throw new Error(`no source for ${slotId}:${it.id}`);
    it.src = s === 'free' ? 'free' : s === 'starter' ? 'starter' : s === 'set' ? 'set' : typeof s === 'number' ? 'iap' : 'ach';
    if (it.src === 'iap') it.price = s;
    if (it.src === 'ach') it.ach = s;
    it.product = `item_${slotId}_${it.id}`;
  }
}
// County Show season looks (filled in at the end of this file): not in ITEMS, so they are never sold, never worn by
// made-up Collective members and only show in the wardrobe once earned.
export const SHOW_ITEMS = { feather: [], comb: [], hat: [], costume: [], acc: [], theme: [] };
// Generation looks (filled in at the end of this file): like the Show looks, never sold; earned by reaching generations
export const GEN_ITEMS = { feather: [], comb: [], hat: [], costume: [], acc: [], theme: [] };
export const itemOf = (slotId, id) => (ITEMS[slotId] || []).find((x) => x.id === id) || (SHOW_ITEMS[slotId] || []).find((x) => x.id === id) || (GEN_ITEMS[slotId] || []).find((x) => x.id === id);
export const DEFAULT_LOOK = { feather: 'classic', comb: 'single', hat: 'none', costume: 'none', acc: 'none', pet: 'none', theme: 'meadow' };
export const isFree = (slotId, id) => { const it = itemOf(slotId, id); return !!it && it.src === 'free'; };
export const priceText = (cents) => `A$${(cents / 100).toFixed(2)}`;   // list price; Google Play shows the local price
// Full costumes: every piece in one purchase (each piece can then be worn on its own)
export const COSTUME_SETS = [
  { id: 'set_astronaut', name: 'Astronaut', price: 499, grants: [['hat', 'spacehelm'], ['costume', 'spacesuit']] },
  { id: 'set_superhero', name: 'Superhero', price: 499, grants: [['costume', 'herosuit'], ['acc', 'heromask']] },
  { id: 'set_firefighter', name: 'Firefighter', price: 499, grants: [['hat', 'firehelm'], ['costume', 'firecoat']] },
  { id: 'set_scarecrow', name: 'Scarecrow', price: 499, grants: [['hat', 'strawfloppy'], ['costume', 'burlap'], ['acc', 'strawtuft']] },
];
for (const set of COSTUME_SETS) for (const [slotId, id] of set.grants) { const it = ITEMS[slotId].find((x) => x.id === id); it.set = set.id; it.product = set.id; }
// Seasonal packs A$8.99: a theme, a hat, a costume, an accessory and a mythical pet. On sale (AEST) from 14 days before
// the holiday until the end of the day after it, every year, like Spudillion's. The same pets as Spudillion's packs.
export const SEASON_PACKS = Object.entries(SEASON_LOOKS).map(([season, L]) => ({
  id: `season_${season}`, season, name: { christmas: 'Christmas', easter: 'Easter', halloween: 'Halloween', summer: 'Summer' }[season], price: 899,
  grants: [['theme', L.items.theme], ['hat', L.items.hat], ['costume', L.items.costume], ['acc', L.items.acc], ['pet', L.pet]],
}));
const SEASON_DAYS = {
  christmas: (y) => [aestMidnight(y, 12, 11), aestMidnight(y, 12, 27)],   // to the end of Boxing Day
  halloween: (y) => [aestMidnight(y, 10, 17), aestMidnight(y, 11, 2)],   // to the end of 1 Nov
  summer: (y) => [aestMidnight(y, 11, 17), aestMidnight(y + 1, 1, 1)],   // Australian summer, into the new year
  easter: (y) => { const [m, d] = easterDate(y); return [aestMidnight(y, m, d - 14), aestMidnight(y, m, d + 2)]; },   // to the end of Easter Monday
};
// The sale window open at `now`, or the next one: { start, end } in ms
export function seasonWindow(season, now = Date.now()) {
  const f = SEASON_DAYS[season], y = aest(now).y;
  for (const yy of [y - 1, y, y + 1]) { const [start, end] = f(yy); if (now < end) return { start, end }; }
  return null;
}
export const seasonOnSale = (pack, now = Date.now()) => { const w = seasonWindow(pack.season, now); return !!w && now >= w.start && now < w.end; };
// the full costumes and the seasonal packs: one purchase, several looks
export const BUNDLES = [...COSTUME_SETS, ...SEASON_PACKS];
export const PRODUCTS = Object.entries(ITEMS).flatMap(([slotId, list]) => list.filter((it) => it.src === 'iap' || it.src === 'daily').map((it) => ({ id: it.product, slot: slotId, item: it.id, price: it.price, daily: it.src === 'daily' })));
// The daily shop (AEST days, like Spudillion's): one theme and three looks a day in a fixed rotation. Looks the player
// already owns are skipped and the next one takes their place, so nothing is offered twice.
export const DAILY_ITEM_SLOTS = 3;
const DAILY_THEME_LIST = PRODUCTS.filter((p) => p.daily && p.slot === 'theme');
// mix the slots so one day never offers three hats
const DAILY_ITEM_LIST = (() => { const by = ['hat', 'costume', 'acc', 'feather', 'comb'].map((s) => PRODUCTS.filter((p) => p.daily && p.slot === s)); const out = []; for (let k = 0; out.length < by.flat().length; k++) for (const l of by) if (l[k]) out.push(l[k]); return out; })();
export const aestDay = (now = Date.now()) => Math.floor((now + 10 * 3600e3) / 86400e3);
export const dailyEnds = (now = Date.now()) => (aestDay(now) + 1) * 86400e3 - 10 * 3600e3;
const mod = (a, n) => ((a % n) + n) % n;
function pickDaily(list, start, n, owns) {
  const out = [];
  for (let k = 0; k < list.length && out.length < n; k++) { const p = list[mod(start + k, list.length)]; if (!owns(p.id)) out.push(p); }
  return out;
}
export const dailyTheme = (now = Date.now(), owns = () => false) => pickDaily(DAILY_THEME_LIST, aestDay(now), 1, owns)[0] || null;
export const dailyItems = (now = Date.now(), owns = () => false) => pickDaily(DAILY_ITEM_LIST, aestDay(now) * DAILY_ITEM_SLOTS, DAILY_ITEM_SLOTS, owns);
export const dailyOnSale = (id, now = Date.now(), owns = () => false) => (dailyTheme(now, owns) || {}).id === id || dailyItems(now, owns).some((p) => p.id === id);

// ---- Golden eggs: a flat 1% chance each time you collect eggs by tapping a coop ----
// Skill Coins are also sold, so the free ones are kept in proportion (31 Dec playtest: heavy tappers
// found 64,000 a month). Golden eggs pay Skill Coins up to TAP_COINS_PER_DAY a day; after that a golden
// egg pays TAP_COIN_CASH_MIN minutes of earnings instead. A daily challenge pays at most DAILY_MAX_COINS.
export const TAP_COINS_PER_DAY = 20;
export const TAP_COIN_CASH_MIN = 10;
export const DAILY_MAX_COINS = 12;
export const GOLDEN_CHANCE = 0.0035; // a third of the old 1%, so golden eggs and daily challenges give similar coins (playtest bots)
export const goldenValue = (farms) => 1 + Math.floor(farms / 25);

// ---- Daily challenges ----
export const DAILY_TEMPLATES = [
  { id: 'eggs',    text: (n) => `Collect ${n} eggs`,                 target: (c, f) => Math.round(60 * Math.pow(2.2, c) * (1 + f)) },
  { id: 'taps',    text: (n) => `Tap coops to collect ${n} times`,   target: () => 40 },
  { id: 'hatch',   text: (n) => `Hatch ${n} chickens`,               target: (c) => 20 + 10 * c },
  { id: 'buy',     text: (n) => `Buy ${n} upgrades`,                 target: () => 5 },
  { id: 'golden',  text: (n) => `Find ${n} golden eggs`,             target: () => 1 },
  { id: 'crow',    text: (n) => `Tap the farmhouse ${n} times`,      target: () => 30 },
];

// ---- Bakery orders (P3-1 of the retention roadmap, Jan 2027): optional deliveries in Daily > Bakery ----
// Up to `max` orders wait at once. A new one arrives every `everyHours` while there is a free place (the clock does not bank while all
// places are taken). An order that is not finished `expireHours` after it arrived goes away; a finished one waits until it is claimed.
// Every order counts the eggs collected on the player's own farm from the moment it arrives (not on the Collective farm, not while the
// game is closed). Ignoring orders costs nothing, and they never ask for ads or purchases. Treats are a pass reward only, so none here.
// goal: what this player collects in `minutes` minutes of play (state.js orderBase) x size, so an order takes about 10 to 30 minutes of
// normal play, whoever plays (test/playtest.mjs measures it). It is fixed when the order arrives.
export const ORDERS = {
  max: 3,
  everyHours: 2,
  expireHours: 24,
  minutes: 10,            // minutes of the farm's laying a size 1 order asks for
  paceWeight: 0.1,        // how fast the player's pace (eggs collected a minute of play) follows what they really collect: a tenth a minute
  minGoal: 30,            // at least this many eggs
  // the customers in turn: who, size (x the unit goal: 10 to 30 minutes of normal play), and the reward: cash = minutes of earnings,
  // coins = skill coins (2 to 5, at most coinsPerDay a day from orders; over that the order pays capCashMins minutes of earnings), boost = minutes of x2 egg cash.
  // The rewards are small on purpose: with 10 and 20 minutes and a 1 hour boost the bots (which claim every order at once) finished a hardcore first run 13% faster.
  list: [
    { who: 'bakery', size: 1,   cash: 5 },
    { who: 'cafe',   size: 1.2, coins: 2 },
    { who: 'fair',   size: 2,   boost: 15 },
    { who: 'bakery', size: 1.6, coins: 3 },
    { who: 'cafe',   size: 2,   cash: 10 },
    { who: 'fair',   size: 3,   coins: 5 },
  ],
  coinsPerDay: 10,
  capCashMins: 10,
  showPts: 5, showPerDay: 3,   // Rosettes for a claimed order, and how many claims a day give them (so at most 15 a day)
};
// Eggs an order asks for, where `base` is what a size 1 order asks for (2 significant digits, so the number reads easily)
export const orderGoal = (tpl, base) => {
  const raw = Math.max(ORDERS.minGoal, base * tpl.size), mag = Math.pow(10, Math.max(0, Math.floor(Math.log10(raw)) - 1));
  return Math.round(raw / mag) * mag;
};
export const ORDER_WHO = {
  bakery: { name: 'Village Bakery', line: "Eggs for today's muffins." },
  cafe:   { name: 'Corner Café',    line: 'Eggs for the breakfast rush.' },
  fair:   { name: 'County Fair',    line: 'Eggs for the big cake contest.' },
};

// ---- Milestone farms (P3-3, Jan 2027): farms 10, 20 ... 100 ----
// The first time a milestone farm is reached (once per save, so a New Generation does not pay them again): a bigger celebration, a
// trophy in Me > Achievements, coins that grow a little with the farm (farm 10: 15 coins ... farm 100: 60, 375 in all, about 2% of what the
// farms pay) and +1% egg value for good (up to +10%). The trophies and the bonus stay through New Generations; Reset all progress clears them.
export const MILESTONES = { every: 10, coinsBase: 10, coinsPerFarm: 0.5, value: 0.01 };
export const MILESTONE_FARMS = Array.from({ length: MAX_FARMS / MILESTONES.every }, (_, i) => (i + 1) * MILESTONES.every);
export const milestoneCoins = (farmNo) => Math.round(MILESTONES.coinsBase + MILESTONES.coinsPerFarm * farmNo);

// ---- Farm backgrounds: decor placement is seeded so each theme looks the same every run ----
export const themeDef = (id) => THEMES.find((t) => t.id === id) || SHOW_ITEMS.theme.find((t) => t.id === id) || GEN_ITEMS.theme.find((t) => t.id === id) || THEMES[0];

// ---- Achievements: earning them unlocks cosmetics (or a few skill coins) ----
// stat: which counter is checked. reward: { slot, id } for a cosmetic, or { coins }.
export const ACHIEVEMENTS = [
  { id: 'eggs_100',  name: 'First Basket',     stat: 'total',   goal: 100,   reward: { slot: 'hat', id: 'straw' } },
  { id: 'eggs_500',  name: 'Kitten Pal',       stat: 'total',   goal: 500,   reward: { slot: 'pet', id: 'kitten' } },   // the first pet: an easy early goal (minute 3-5 of play), shown right after the tutorial (FIRST_GOALS)
  { id: 'eggs_1k',   name: 'Egg Collector',    stat: 'total',   goal: 1e3,   reward: { slot: 'acc', id: 'glasses' } },
  { id: 'eggs_10k',  name: 'Egg Hoarder',      stat: 'total',   goal: 1e4,   reward: { slot: 'feather', id: 'sunny' } },
  { id: 'eggs_100k', name: 'Egg Baron',        stat: 'total',   goal: 1e5,   reward: { slot: 'feather', id: 'midnight' } },
  { id: 'eggs_1m',   name: 'Egg Millionaire',  stat: 'total',   goal: 1e6,   reward: { slot: 'hat', id: 'cowboy' } },
  { id: 'eggs_100m', name: 'Egg Tycoon',       stat: 'total',   goal: 1e8,   reward: { slot: 'feather', id: 'slate' } },
  { id: 'eggs_10b',  name: 'Egg Emperor',      stat: 'total',   goal: 1e10,  reward: { slot: 'hat', id: 'chef' } },
  { id: 'hatch_50',  name: 'Proud Parent',     stat: 'hatched', goal: 50,    reward: { slot: 'hat', id: 'party' } },
  { id: 'hatch_500', name: 'Hatchery Hero',    stat: 'hatched', goal: 500,   reward: { slot: 'hat', id: 'beanie' } },
  { id: 'hatch_5k',  name: 'Flock Master',     stat: 'hatched', goal: 5e3,   reward: { slot: 'hat', id: 'cap' } },
  { id: 'hatch_100k', name: 'Hatchery Legend', stat: 'hatched', goal: 1e5,   reward: { coins: 40 } },
  { id: 'taps_20k', name: 'Puppy Pal',         stat: 'taps',    goal: 2e4,   reward: { slot: 'pet', id: 'puppy' } },
  { id: 'coops_3',   name: 'Growing Flock',    stat: 'maxCoops', goal: 3,    reward: { slot: 'costume', id: 'overalls' } },
  { id: 'coops_6',   name: 'Full House',       stat: 'maxCoops', goal: 6,    reward: { slot: 'costume', id: 'sweater' } },
  { id: 'farms_1',   name: 'Fresh Start',      stat: 'farms',   goal: 1,     reward: { slot: 'comb', id: 'rose' } },
  { id: 'farms_5',   name: 'Land Owner',       stat: 'farms',   goal: 5,     reward: { slot: 'costume', id: 'hoodie', tech: 'trough' } },
  { id: 'tech_10',   name: 'Well Fed',         stat: 'farms',   goal: 10,    reward: { tech: 'hopper' } },
  { id: 'farms_15',  name: 'Rural Mogul',      stat: 'farms',   goal: 15,    reward: { slot: 'theme', id: 'spring', tech: 'solar' } },
  { id: 'tech_20',   name: 'Egg Slide',        stat: 'farms',   goal: 20,    reward: { tech: 'chute' } },
  { id: 'tech_25',   name: 'Coop Tunes',       stat: 'farms',   goal: 25,    reward: { tech: 'radio' } },
  { id: 'tech_30',   name: 'Rainy Day',        stat: 'farms',   goal: 30,    reward: { tech: 'barrel' } },
  { id: 'tech_35',   name: 'Tuned In',         stat: 'farms',   goal: 35,    reward: { tech: 'dish' } },
  { id: 'farms_40',  name: 'Agri Baron',       stat: 'farms',   goal: 40,    reward: { slot: 'theme', id: 'autumn', tech: 'counter' } },
  { id: 'tech_45',   name: 'Breezy',           stat: 'farms',   goal: 45,    reward: { tech: 'turbine' } },
  { id: 'tech_50',   name: 'Beep Boop Bawk',   stat: 'farms',   goal: 50,    reward: { tech: 'robot' } },
  { id: 'tech_55',   name: 'Fresh Water',      stat: 'farms',   goal: 55,    reward: { tech: 'trough' } },
  { id: 'tech_60',   name: 'Bottomless Bowl',  stat: 'farms',   goal: 60,    reward: { tech: 'hopper' } },
  { id: 'tech_65',   name: 'Sunny Side Up',    stat: 'farms',   goal: 65,    reward: { tech: 'solar' } },
  { id: 'tech_70',   name: 'Express Lane',     stat: 'farms',   goal: 70,    reward: { tech: 'chute' } },
  { id: 'tech_75',   name: 'Top of the Pops',  stat: 'farms',   goal: 75,    reward: { tech: 'radio' } },
  { id: 'tech_80',   name: 'Rain Maker',       stat: 'farms',   goal: 80,    reward: { tech: 'barrel' } },
  { id: 'tech_85',   name: 'Space Hens',       stat: 'farms',   goal: 85,    reward: { tech: 'dish' } },
  { id: 'tech_90',   name: 'Egg Accountant',   stat: 'farms',   goal: 90,    reward: { tech: 'counter' } },
  { id: 'tech_95',   name: 'Wind Farm',        stat: 'farms',   goal: 95,    reward: { tech: 'turbine' } },
  { id: 'farms_99',  name: 'Egg Empire',       stat: 'farms',   goal: 99,    reward: { slot: 'theme', id: 'winter', tech: 'robot' } },
  { id: 'gen_2',     name: 'New Generation',   stat: 'gen',     goal: 2,     reward: { slot: 'hat', id: 'heirloom_crown' } },
  { id: 'gen_5',     name: 'Dynasty',          stat: 'gen',     goal: 5,     reward: { coins: 150 } },
  { id: 'gold_1',    name: 'Shiny!',           stat: 'goldens', goal: 1,     reward: { slot: 'acc', id: 'bandana' } },
  { id: 'gold_25',   name: 'Gold Digger',      stat: 'goldens', goal: 25,    reward: { slot: 'acc', id: 'shades' } },
  { id: 'daily_7',   name: 'Regular',          stat: 'claims',  goal: 7,     reward: { slot: 'acc', id: 'scarf' } },
  { id: 'daily_30',  name: 'Dedicated',        stat: 'claims',  goal: 30,    reward: { slot: 'costume', id: 'labcoat' } },
  { id: 'taps_500',  name: 'Busy Fingers',     stat: 'taps',    goal: 500,   reward: { coins: 10 } },
  { id: 'crow_1k',   name: 'Early Riser',      stat: 'crows',   goal: 1e3,   reward: { coins: 15 } },
  { id: 'upg_100',   name: 'Upgrader',         stat: 'upgrades', goal: 100,  reward: { coins: 20 } },
  { id: 'skill_25',  name: 'Quick Learner',    stat: 'skills',  goal: 25,    reward: { coins: 25 } },
  { id: 'skill_100', name: 'Wise Old Rooster', stat: 'skills',  goal: 100,   reward: { coins: 60 } },
];
// The farming story (Me > My stats > Your farming story): the steps whose play time is kept in the save, once each (state.js journeyNote).
// Only on this phone; the only way it leaves is the one line in the email of Settings > Send feedback, which the player sends themselves.
export const JOURNEY_STEPS = [
  { id: 'tut', text: 'Guided start done', icon: 'check' },
  { id: 'upgrade', text: 'First upgrade', icon: 'plus' },
  { id: 'auto', text: 'First automation', icon: 'house' },
  { id: 'pet', text: 'First pet', icon: 'paw' },
  { id: 'farm2', text: 'Farm 2', icon: 'farm' },
  { id: 'farm5', text: 'Farm 5', icon: 'farm' },
  { id: 'gen', text: 'Generation 2 reached', icon: 'feather' },
  { id: 'mini', text: 'First pet game', icon: 'paw' },
  { id: 'season', text: 'First County Show reward', icon: 'ribbon' },
];
// The first goals the "Next goal" bar shows, in order, before it goes back to whichever goal is closest to done.
export const FIRST_GOALS = ['eggs_100', 'eggs_500'];
// ---- Coop tech: every 5 farms bought unlocks a gadget for every coop (an achievement reward) ----
// Ten gadgets; the second time one comes up (farms 55-99) it becomes Mk II: twice the effect and a golden finish.
// fx: lay (hens lay faster), value (eggs worth more), nest (nests hold more), disc (coop upgrades cheaper),
// cap / speed / both (new coops start with free Coop Space and/or Laying Speed levels). v: the effect per level.
export const COOP_TECH = [
  { id: 'trough',  name: 'Water Trough',   fx: 'lay',   v: 0.05 },
  { id: 'hopper',  name: 'Feed Hopper',    fx: 'cap',   v: 1 },
  { id: 'solar',   name: 'Solar Panel',    fx: 'value', v: 0.1 },
  { id: 'chute',   name: 'Egg Chute',      fx: 'nest',  v: 0.25 },
  { id: 'radio',   name: 'Coop Radio',     fx: 'lay',   v: 0.05 },
  { id: 'barrel',  name: 'Rain Barrel',    fx: 'speed', v: 1 },
  { id: 'dish',    name: 'Satellite Dish', fx: 'value', v: 0.1 },
  { id: 'counter', name: 'Egg Counter',    fx: 'disc',  v: 0.05 },
  { id: 'turbine', name: 'Wind Turbine',   fx: 'lay',   v: 0.05 },
  { id: 'robot',   name: 'Egg Robot',      fx: 'both',  v: 1 },
];
export const TECH_ACH = ACHIEVEMENTS.filter((a) => a.reward.tech);
// the farms-bought goals that unlock a gadget (Mk I, Mk II)
export const techGoals = (id) => TECH_ACH.filter((a) => a.reward.tech === id).map((a) => a.goal);
export const techLevel = (ach, id) => TECH_ACH.filter((a) => a.reward.tech === id && ach[a.id]).length;
export const techName = (t, lvl) => (lvl >= 2 ? `${t.name} Mk II` : t.name);
// Everything the gadgets do together.
export function techFx(ach) {
  const f = { lay: 0, value: 0, nest: 0, disc: 0, cap: 0, speed: 0 };
  for (const t of COOP_TECH) {
    const n = techLevel(ach, t.id) * t.v;
    if (t.fx === 'both') { f.cap += n; f.speed += n; } else f[t.fx] += n;
  }
  return f;
}
// The gadgets drawn on the coops: unlocked ones the player hasn't hidden. { id: level }
export function techShown(ach, hide) {
  const out = {};
  for (const t of COOP_TECH) { const l = techLevel(ach, t.id); if (l && !(hide || []).includes(t.id)) out[t.id] = l; }
  return out;
}
export const STAT_TEXT = {
  total: 'Collect {n} eggs', hatched: 'Hatch {n} chickens', maxCoops: 'Own {n} coops at once', farms: 'Buy {n} farm{s}',
  goldens: 'Find {n} golden egg{s}', claims: 'Claim {n} daily challenge{s}', taps: 'Collect eggs by tapping {n} times',
  crows: 'Tap the farmhouse {n} times', upgrades: 'Buy {n} upgrades', skills: 'Learn {n} skill levels', gen: 'Reach generation {n}',
};

// ---- Skill tree: spend skill coins. Permanent: it survives buying a new farm. ----
// fx: the effect of ONE level. add: summed, mul: multiplied per level.
export const BRANCHES = [
  { id: 'hens',   name: 'Hens',      desc: 'Bigger flocks that lay faster' },
  { id: 'hatch',  name: 'Hatchery',  desc: 'More chickens, sooner' },
  { id: 'market', name: 'Market',    desc: 'Better prices and richer farms' },
  { id: 'luck',   name: 'Fortune',   desc: 'Golden eggs and coins' },
  { id: 'barn',   name: 'Builders',  desc: 'Cheaper coops, upgrades and farms' },
  { id: 'legend', name: 'Legend',    desc: 'Opens after buying 50 farms', unlock: 'tech_50' },
];
// tier sets how deep a skill sits in the tree, and so its starting price.
export const TIER_COST = [3, 8, 22, 59, 159, 430, 1162, 3138];
export const SKILLS = [
  // Hens
  { id: 'h_cap1', b: 'hens', tier: 0, name: 'Plump Hens',       desc: '+1 chicken space in every coop',      max: 8,  add: { cap: 1 } },
  { id: 'h_lay1', b: 'hens', tier: 0, name: 'Quick Layers',     desc: 'Hens lay 3% faster',                  max: 10, mul: { lay: 0.97 } },
  { id: 'h_val1', b: 'hens', tier: 1, name: 'Fresh Eggs',       desc: '+5% egg cash',                        max: 10, add: { value: 0.05 }, req: ['h_lay1', 1] },
  { id: 'h_nest', b: 'hens', tier: 1, name: 'Deep Nests',       desc: '+10% egg storage in nests',           max: 8,  add: { nest: 0.1 }, req: ['h_cap1', 1] },
  { id: 'h_lay2', b: 'hens', tier: 2, name: 'Morning Song',     desc: 'Hens lay 4% faster',                  max: 10, mul: { lay: 0.96 }, req: ['h_lay1', 3] },
  { id: 'h_cap2', b: 'hens', tier: 3, name: 'Roomy Roosts',     desc: '+2 chicken space in every coop',      max: 6,  add: { cap: 2 }, req: ['h_cap1', 3] },
  { id: 'h_lay3', b: 'hens', tier: 5, name: 'Golden Hens',      desc: 'Hens lay 5% faster',                  max: 10, mul: { lay: 0.95 }, req: ['h_lay2', 5] },
  { id: 'h_val2', b: 'hens', tier: 6, name: 'Premium Brand',    desc: '+8% egg cash',                        max: 10, add: { value: 0.08 }, req: ['h_val1', 5] },
  { id: 'h_cap3', b: 'hens', tier: 6, name: 'Grand Coops',      desc: '+3 chicken space in every coop',      max: 6,  add: { cap: 3 }, req: ['h_cap2', 3] },
  // Hatchery
  { id: 't_time1', b: 'hatch', tier: 0, name: 'Warm Nest',       desc: 'Hatch 4% faster',                    max: 10, mul: { hatch: 0.96 } },
  { id: 't_batch1', b: 'hatch', tier: 1, name: 'Bigger Brood',   desc: '+1 chicken per hatch',               max: 5,  add: { batch: 1 }, req: ['t_time1', 1] },
  { id: 't_twin', b: 'hatch', tier: 2, name: 'Lucky Clutch',     desc: '+3% chance of an extra chicken',     max: 10, add: { twin: 0.03 }, req: ['t_batch1', 1] },
  { id: 't_crow', b: 'hatch', tier: 3, name: 'Mighty Crow',      desc: '+4% chance a house tap skips the wait', max: 10, add: { crow: 0.04 }, req: ['t_time1', 3] },
  { id: 't_time2', b: 'hatch', tier: 3, name: 'Incubator Pro',   desc: 'Hatch 5% faster',                    max: 10, mul: { hatch: 0.95 }, req: ['t_time1', 5] },
  { id: 't_auto', b: 'hatch', tier: 4, name: 'Tireless Hatchery', desc: 'Auto Hatchery works 8% faster',    max: 8,  mul: { auto: 0.92 }, req: ['t_time2', 3] },
  { id: 't_batch2', b: 'hatch', tier: 5, name: 'Hatchery Wing',  desc: '+2 chickens per hatch',              max: 5,  add: { batch: 2 }, req: ['t_batch1', 3] },
  { id: 't_time3', b: 'hatch', tier: 7, name: 'Phoenix Heat',    desc: 'Hatch 6% faster',                    max: 10, mul: { hatch: 0.94 }, req: ['t_time2', 5] },
  // Market
  { id: 'm_val1', b: 'market', tier: 0, name: "Farmer's Market", desc: '+6% egg cash',                       max: 10, add: { value: 0.06 } },
  { id: 'm_tap', b: 'market', tier: 1, name: 'Hands-On Approach', desc: '+10% cash when you tap a coop',     max: 10, add: { tap: 0.1 }, req: ['m_val1', 1] },
  { id: 'm_col1', b: 'market', tier: 2, name: 'Quick Collector', desc: 'Egg Collector works 6% faster',      max: 10, mul: { collect: 0.94 }, req: ['m_tap', 2] },
  { id: 'm_start', b: 'market', tier: 2, name: 'Seed Money',     desc: '+25% starting cash on a new farm',   max: 10, add: { start: 0.25 }, req: ['m_val1', 3] },
  { id: 'm_off1', b: 'market', tier: 3, name: 'Night Shift',     desc: '+5% offline earnings',               max: 10, add: { offline: 0.05 }, req: ['m_val1', 4] },
  { id: 'm_away', b: 'market', tier: 4, name: 'Long Nap',        desc: '+1 hour of away time (8 hours to start)', max: 16, add: { away: 1 }, req: ['m_off1', 2] },
  { id: 'm_val2', b: 'market', tier: 4, name: 'Brand Loyalty',   desc: '+8% egg cash',                       max: 10, add: { value: 0.08 }, req: ['m_val1', 6] },
  { id: 'm_farm', b: 'market', tier: 5, name: 'Farm Network',    desc: '+1% to every farm bonus',            max: 10, add: { farmb: 0.01 }, req: ['m_val2', 3] },
  { id: 'm_off2', b: 'market', tier: 6, name: 'Always Open',     desc: '+6% offline earnings',               max: 7,  add: { offline: 0.06 }, req: ['m_off1', 5] },
  { id: 'm_val3', b: 'market', tier: 7, name: 'Egg Empire',      desc: '+12% egg cash',                      max: 10, add: { value: 0.12 }, req: ['m_val2', 6] },
  // Fortune
  { id: 'l_gold1', b: 'luck', tier: 0, name: 'Golden Touch',     desc: '+0.1% golden egg chance',            max: 10, add: { gold: 0.001 } },
  { id: 'l_daily', b: 'luck', tier: 1, name: 'Daily Dozen',      desc: '+10% coins from daily challenges',   max: 10, add: { daily: 0.1 }, req: ['l_gold1', 1] },
  { id: 'l_goldv', b: 'luck', tier: 2, name: 'Heavy Yolk',       desc: '+1 coin per golden egg',             max: 2,  add: { goldv: 1 }, req: ['l_gold1', 3] },
  { id: 'l_farm', b: 'luck', tier: 3, name: 'Lucky Farm',        desc: '+1 coin when you buy a new farm',    max: 5,  add: { farmcoins: 1 }, req: ['l_daily', 3] },
  { id: 'l_gold2', b: 'luck', tier: 4, name: 'Golden Streak',    desc: '+0.1% golden egg chance',            max: 10, add: { gold: 0.001 }, req: ['l_gold1', 6] },
  { id: 'l_jack', b: 'luck', tier: 6, name: 'Jackpot',           desc: '+2% chance a golden egg pays x5',    max: 5,  add: { jackpot: 0.02 }, req: ['l_goldv', 2] },
  { id: 'l_gold3', b: 'luck', tier: 7, name: 'Midas Hens',       desc: '+0.1% golden egg chance',            max: 10, add: { gold: 0.001 }, req: ['l_gold2', 6] },
  // Builders
  { id: 'b_cost1', b: 'barn', tier: 1, name: 'Bulk Discount',    desc: '-2% on coop and farmhouse upgrades', max: 10, add: { discount: 0.02 } },
  { id: 'b_coop', b: 'barn', tier: 2, name: 'Coop Builder',      desc: '-5% on building new coops',          max: 10, add: { coopdisc: 0.05 }, req: ['b_cost1', 1] },
  { id: 'b_cost2', b: 'barn', tier: 5, name: 'Master Builders',  desc: '-2% on coop and farmhouse upgrades', max: 10, add: { discount: 0.02 }, req: ['b_cost1', 5] },
  { id: 'b_land', b: 'barn', tier: 6, name: 'Land Deal',         desc: '-2% on the price of new farms',      max: 10, add: { farmdisc: 0.02 }, req: ['b_coop', 5] },
  // Legend: late-game skills, open once the "buy 50 farms" achievement is earned (so they stay open after a reset)
  { id: 'g_val', b: 'legend', tier: 5, name: 'Legendary Eggs',   desc: '+15% egg cash',                      max: 10, add: { value: 0.15 } },
  { id: 'g_lay', b: 'legend', tier: 5, name: 'Clockwork Hens',   desc: 'Hens lay 4% faster',                 max: 10, mul: { lay: 0.96 } },
  { id: 'g_farm', b: 'legend', tier: 6, name: 'Empire Builder',  desc: '+1% to every farm bonus',            max: 10, add: { farmb: 0.01 }, req: ['g_val', 3] },
  { id: 'g_coin', b: 'legend', tier: 6, name: 'Golden Ledger',   desc: '+1 coin when you buy a new farm',    max: 5,  add: { farmcoins: 1 }, req: ['g_lay', 3] },
  // 2 Jan: Legend skills with no level cap that get dearer slowly (base, growth), so late-game coins always have a use
  { id: 'g_eggs', b: 'legend', tier: 5, name: 'Eternal Eggs',     desc: 'Egg cash x1.03 per level',           max: Infinity, mul: { cashx: 1.03 }, base: 60, growth: 1.05 },
  { id: 'g_taps', b: 'legend', tier: 5, name: 'Legendary Taps',   desc: 'Cash when you tap a coop x1.05 per level', max: Infinity, mul: { tapx: 1.05 }, base: 60, growth: 1.05 },
  { id: 'g_nest', b: 'legend', tier: 5, name: 'Bottomless Nests', desc: '+5% egg storage in nests per level', max: Infinity, add: { nest: 0.05 }, base: 60, growth: 1.05 },
];
export const skillCost = (s, lvl) => (s.base ? Math.min(1e15, Math.ceil(s.base * Math.pow(s.growth, lvl))) : Math.ceil(TIER_COST[s.tier] * Math.pow(1.24, lvl)) + lvl);

// ---- Skill coin packs (in-app purchases, consumable). Prices in Australian cents, as on Spudillion's shop. ----
// The ladder follows the usual store price points (US$0.99, 1.99, 4.99, 9.99, 19.99, 49.99) and is sized against
// free play: an engaged free player earns about 60 coins a day (1 Jan), so the A$2.99 pack is two days and the
// A$7.99 pack about a week. Bigger packs give more coins per dollar.
// `first` is the price of the matching `<id>_first` product: 10% off, offered until that pack has been bought once.
// `bonus` is how many % more coins per dollar than the A$2.99 pack, shown as a badge.
export const COIN_PACKS = [
  { id: 'coins_55',   coins: 55,   price: 149,  first: 134,  bonus: 0 },
  { id: 'coins_120',  coins: 120,  price: 299,  first: 269,  bonus: 0 },
  { id: 'coins_350',  coins: 350,  price: 799,  first: 719,  bonus: 9 },
  { id: 'coins_760',  coins: 760,  price: 1599, first: 1439, bonus: 18 },
  { id: 'coins_1650', coins: 1650, price: 3299, first: 2969, bonus: 25 },
  { id: 'coins_4500', coins: 4500, price: 7999, first: 7199, bonus: 40 },
];
export const firstId = (id) => `${id}_first`;

// ---- Rewarded ads: opt-in only, in the Android app. A few free skill coins a day. ----
export const ADS = { coins: 2, perDay: 10, skipHours: 2 };   // rewarded ads (all kinds share the daily limit)

// ---- Extras (ported from Spudillion) ----
// Cash boost from a rewarded ad: egg cash x2 for 4 hours, stacking up to 8 hours.
export const BOOST = { mult: 2, hours: 4, maxHours: 8 };
// Boosts bought with skill coins and kept until the player uses them (Store > Coins). Cash Rush adds to the ad boost
// (so at most two boosts run at once); using another one adds 30 minutes, up to 2 hours. Time Warp pays out at once.
export const COIN_BOOSTS = [
  { id: 'rush', name: 'Cash Rush', coins: 15, mult: 3, mins: 30, maxMins: 120 },
  { id: 'warp', name: 'Time Warp', coins: 25, hours: 2 },
];
// Pro Farmer (one purchase): ad rewards without watching the ad (the same 10 a day), and time away counts double.
export const PRO = { id: 'pro_farmer', price: 799, awayMult: 2 };
// Starter Pack (one purchase): egg cash x2 forever, plus the Golden Straw Hat, which can't be got any other way.
export const STARTER = { id: 'starter_pack', price: 499, cashMult: 2, grants: 'hat:golden_straw' };
// Every owned-item key (`slot:id`) that the bought ids in `purchases` hand out: single looks, full costumes,
// seasonal packs and the Starter Pack. Used to put back pieces a merge or an old save lost.
export function purchasedKeys(purchases) {
  const out = [];
  if (!purchases || typeof purchases !== 'object') return out;
  for (const p of PRODUCTS) if (purchases[p.id]) out.push(`${p.slot}:${p.item}`);
  for (const b of BUNDLES) if (purchases[b.id]) for (const [sl, id] of b.grants) out.push(`${sl}:${id}`);
  if (purchases[STARTER.id]) out.push(STARTER.grants);
  return out;
}
// Egg Jar: fills with 1 skill coin for every skill coin earned while playing; buy it to open it. Each opening
// makes the next jar bigger and adds a bonus.
export const JAR = { id: 'egg_jar', price: 299, min: 60, cap: 300, capPerLevel: 50, bonusPerLevel: 0.1 };
// Daily gift calendar, a 7-day cycle. cash: minutes of earnings; boost: hours of cash x2.
export const CALENDAR = [{ coins: 10 }, { cash: 10 }, { coins: 15 }, { boost: 2 }, { coins: 20 }, { cash: 30 }, { coins: 50 }];
// The hot-air balloon that drifts over the farm now and then (every 8-15 minutes of play). Tap it for
// 2 minutes of earnings, and sometimes 2 skill coins.
export const VISITOR = { every: [480, 900], cross: 24, cashMinutes: 2, coinChance: 0.15, coins: 2 };

// ---- Weekend events (free, Saturday and Sunday in Australian eastern time), alternating each week ----
export const EVENTS = {
  golden: { name: 'Golden Egg Festival', desc: 'Golden eggs turn up twice as often this weekend.' },
  farms: { name: 'Farm Fair weekend', desc: 'Every new farm you buy this weekend gives twice the skill coins.' },
};
export function eventNow(now = Date.now()) {
  const d = new Date(now + 10 * 3600e3), dow = d.getUTCDay();  // AEST
  if (dow !== 6 && dow !== 0) return null;
  const sat = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (dow === 0 ? 1 : 0)) - 10 * 3600e3;
  const week = Math.floor((sat + 10 * 3600e3) / (7 * 86400e3));
  const id = week % 2 ? 'farms' : 'golden';
  return { id, ...EVENTS[id], ends: sat + 2 * 86400e3 };
}

// ---- Collectives: 4 to 6 players farm a shared weekly egg goal on a fresh Collective farm ----
// Opens on farm 5. Each player's Collective farm starts at level 1 every week and can go to level 100,
// with the player's skills and DNA Boosts working on it. The group wins when all its eggs together reach
// the target. levelCost makes Collective levels dearer than normal farms, so level 100 stays out of reach.
export const CO = {
  unlockFarms: 4,          // farms bought before the Collective opens (farm 5)
  minMembers: 4, maxMembers: 6,
  maxLevel: 99,            // levels 1..100 (farms bought 0..99)
  levelCost: 1.6,          // each Collective level costs this much more than the same normal farm, compounding
  target: 3.15e9,          // eggs the whole group needs in a week's 6 farming days: 5 sensible casual players (12 min a day, test/collective-sim.mjs, 1 Jan)
  shareCap: 0.4,           // one player's eggs count up to 40% of the target, so it takes at least three players
  voteAfterDays: 2,        // votes open on day 3 of the week
  playDays: 6,             // farming runs Monday to Saturday; Sunday is collection day (results and prizes)
  minPlay: 20 * 60,        // seconds on the Collective farm in a week to share the prize (about 3 minutes a day)
  freePerDay: 1, paidPerDay: 5,
};
// Boosts players send each other (bought with skill coins; one free Laying Frenzy a day)
export const CO_BOOSTS = [
  { id: 'frenzy', name: 'Laying Frenzy', coins: 10, mult: 2, mins: 30 },
  { id: 'crate', name: 'Egg Crate', coins: 20, hours: 1 },
];
// DNA Boosts: one pick per weekly win, each up to 10 picks. None of them touch skill coins.
export const DNA = [
  { id: 'value', name: 'Egg value', per: 0.025, desc: 'Eggs sell for 2.5% more' },
  { id: 'lay', name: 'Laying speed', per: 0.025, desc: 'Hens lay 2.5% faster' },
  { id: 'hatch', name: 'Quick hatch', per: 0.025, desc: 'The farmhouse hatches 2.5% faster' },
  { id: 'cap', name: 'Roomy coops', per: 0.025, desc: 'Coops hold 2.5% more chickens' },
  { id: 'farm', name: 'Land deal', per: 0.025, desc: 'New farms cost 2.5% less' },
  { id: 'away', name: 'Night shift', per: 0.05, desc: 'Time away earns 5% more' },
];
export const DNA_MAX = 10;
// Full outfits for 25 and 50 weekly wins
export const CO_OUTFITS = [
  { wins: 25, name: 'Champion outfit', items: [['hat', 'laurel'], ['costume', 'sash'], ['acc', 'rosette']] },
  { wins: 50, name: 'Legend outfit', items: [['hat', 'starcrown'], ['costume', 'robe'], ['acc', 'chain']] },
];
// (src 'co': won in Collectives, never sold)
HATS.push({ id: 'laurel', name: 'Laurel Wreath', icon: '', src: 'co', wins: 25 }, { id: 'starcrown', name: 'Star Crown', icon: '', src: 'co', wins: 50 });
COSTUMES.push({ id: 'sash', name: 'Champion Sash', icon: '', src: 'co', wins: 25 }, { id: 'robe', name: 'Legend Robe', icon: '', src: 'co', wins: 50 });
ACCS.push({ id: 'rosette', name: 'Winner Rosette', icon: '', src: 'co', wins: 25 }, { id: 'chain', name: 'Gold Chain', icon: '', src: 'co', wins: 50 });
// Names other players see. Never typed in, so nothing unkind can show up in someone else's game.
export const CO_ADJ = ['Sunny', 'Plucky', 'Brave', 'Jolly', 'Speckled', 'Golden', 'Fluffy', 'Clever', 'Happy', 'Lucky', 'Merry', 'Swift', 'Quiet', 'Bold', 'Cozy', 'Dusty'];
export const CO_NAMES = ['Nugget', 'Biscuit', 'Pepper', 'Clucky', 'Waffles', 'Pip', 'Daisy', 'Maple', 'Pickles', 'Sprout', 'Noodle', 'Peanut', 'Tofu', 'Buttons', 'Ginger', 'Mochi', 'Pudding', 'Hazel', 'Rusty', 'Olive'];
export const CO_GROUP = ['Roost', 'Flock', 'Coop', 'Nest', 'Brood', 'Clutch'];
// Weeks run Monday to Sunday, Australian Eastern time (like the daily challenges)
export const weekOf = (now = Date.now()) => Math.floor((aestDay(now) + 3) / 7);
export const weekStart = (w) => (w * 7 - 3) * 86400e3 - 10 * 3600e3;
export const WEEK_MS = 7 * 86400e3;
// when farming on the Collective farm ends for week w (Saturday midnight AEST); Sunday is collection day
export const farmEnd = (w) => weekStart(w) + CO.playDays * 86400e3;
// Stage 1 members: eggs a week on the Collective farm for each play style, and how a week's eggs build up
// day by day over the 6 farming days (share of the week's eggs by the end of day 0..6). From test/collective-sim.mjs (1 Jan).
export const CO_PROFILES = { idle: 2.1e7, casual: 6.4e8, regular: 3.9e9, hardcore: 4.2e9 };
export const CO_CURVE = [0, 0.06, 0.24, 0.41, 0.61, 0.77, 1];

// ---- The County Show (weekly tasks and a 30-tier reward track; Spudillion's twin is the Harvest Fair) ----
// A season is 4 weeks (Monday 00:00 AEST, the same weeks as Collectives: weekOf/weekStart). Season 1 is the four weeks that
// contain Monday 4 Jan 2027; the season number comes from the week number, so no server is needed. Players earn Rosettes from
// normal play (never from ads). The free track has something on every tier; the Show Pass (A$4.99 a season) adds a second track.
// Every number is here so it can be tuned against the playtest bots (test/playtest.mjs prints the tier each profile reaches).
export const SHOW = {
  firstWeek: weekOf(Date.UTC(2027, 0, 3, 14, 0, 0)),   // Monday 4 Jan 2027, 00:00 AEST
  weeks: 4,
  tiers: 30,
  perTier: 200,                                         // Rosettes for each tier (fixed)
  pts: { daily: 10, gift: 20, mini: 60, perMin: 1, playCap: 30 },   // a daily challenge claimed, the daily gift, a pet game with XP (5 a day), active play a minute (up to playCap a day)
  taskPts: [100, 150, 200],                             // an easy, a medium and a hard weekly task
  passId: 'show_pass', passPrice: 499,
  sets: 13,                                             // season looks repeat after 13 seasons (one year)
  treatEvery: 3, treatEach: 1,                          // the pass gives Mysterious Pet Treats on every 3rd paid tier (3, 6, ... 30): 10 a season. Paid track only.
};
export const treatsPerSeason = () => Math.floor(SHOW.tiers / SHOW.treatEvery) * SHOW.treatEach;
export const SHOW_BASE_KEYS = ['taps', 'eggs', 'hatch', 'buy', 'golden'];   // counted by dailyAdd
// Weekly task kinds (goals halved on 2 Jan at the owner's request, odd numbers rounded up; then 250 coop taps and 15 pet games (any of the three), as the owner asked). text(n) reuses the daily challenge wording where there is one. target(coopsOwned - 1, farms) sizes it for the player.
export const SHOW_TASKS = {
  taps:   { text: (n) => `Tap coops to collect ${n} times`, target: () => 250 },
  eggs:   { text: (n) => `Collect ${n} eggs`,               target: (c, f) => Math.ceil(3.5 * Math.round(60 * Math.pow(2.2, c) * (1 + f))) },
  hatch:  { text: (n) => `Hatch ${n} chickens`,             target: (c) => 75 + 25 * c },
  buy:    { text: (n) => `Buy ${n} upgrades`,               target: () => 15 },
  golden: { text: (n) => `Find ${n} golden eggs`,           target: () => 2 },
  daily:  { text: (n) => `Claim ${n} daily challenges`,     target: () => 4 },
  gift:   { text: (n) => `Open the daily gift ${n} times`,  target: () => 3 },
  mini:   { text: (n) => `Finish ${n} pet games`,     target: () => 15 },
  play:   { text: (n) => `Play for ${n} minutes`,           target: () => 23 },
};
// Ten weekly themes in turn, three tasks each (easy, medium, hard). Everything here is something the game already counts.
export const SHOW_WEEKS = [
  { id: 'tap',    name: 'Tap Week',     tasks: ['taps', 'golden', 'buy'] },
  { id: 'golden', name: 'Golden Week',  tasks: ['golden', 'taps', 'eggs'] },
  { id: 'build',  name: 'Builder Week', tasks: ['daily', 'hatch', 'buy'] },
  { id: 'hatch',  name: 'Hatch Week',   tasks: ['gift', 'eggs', 'hatch'] },
  { id: 'pet',    name: 'Pet Week',     tasks: ['mini', 'taps', 'daily'] },
  { id: 'daily',  name: 'Daily Week',   tasks: ['gift', 'buy', 'daily'] },
  { id: 'egg',    name: 'Egg Week',     tasks: ['taps', 'hatch', 'eggs'] },
  { id: 'lucky',  name: 'Lucky Week',   tasks: ['gift', 'mini', 'golden'] },
  { id: 'farmer', name: 'Farmer Week',  tasks: ['play', 'daily', 'buy'] },
  { id: 'busy',   name: 'Busy Week',    tasks: ['buy', 'hatch', 'taps'] },
];
export const showWeekNo = (now = Date.now()) => weekOf(now);
export const seasonOf = (now = Date.now()) => Math.floor((weekOf(now) - SHOW.firstWeek) / SHOW.weeks) + 1;
export const seasonStart = (season) => weekStart(SHOW.firstWeek + (season - 1) * SHOW.weeks);
export const seasonEnd = (season) => seasonStart(season + 1);
export const weekInSeason = (now = Date.now()) => ((weekOf(now) - SHOW.firstWeek) % SHOW.weeks + SHOW.weeks) % SHOW.weeks + 1;   // 1..4
export const showThemeOf = (week) => SHOW_WEEKS[((week % SHOW_WEEKS.length) + SHOW_WEEKS.length) % SHOW_WEEKS.length];
export const showActive = (now = Date.now()) => seasonOf(now) >= 1;
export const tierOf = (points) => Math.max(0, Math.min(SHOW.tiers, Math.floor(points / SHOW.perTier)));

// Season looks: 13 sets, one for each season of the year (season number modulo 13). Colour and pattern variants of the
// existing drawings, like the daily shop looks. Free: a Comb (tier 5), Feathers (tier 15) and a Scarf (tier 30). Pass: Hat (10), Farm (20), Outfit (30).
export const SHOW_SETS = [
  ['Sunny', 48, 'day', 'none'], ['Coral', 8, 'day', 'none'], ['Harvest', 35, 'dusk', 'leaves'], ['Maple', 14, 'day', 'leaves'],
  ['Amber', 40, 'dusk', 'none'], ['Lantern', 25, 'night', 'stars'], ['Frost', 195, 'grey', 'snow'], ['Starlight', 250, 'night', 'stars'],
  ['Lilac', 275, 'day', 'petals'], ['Blossom', 330, 'day', 'petals'], ['Mint', 150, 'day', 'none'], ['Meadow', 110, 'day', 'petals'], ['Berry', 340, 'dusk', 'none'],
];
const SHOW_HAT_KINDS = ['beanie', 'cap', 'party', 'tophat', 'bucket', 'sailor', 'straw', 'wizard', 'beanie', 'cap', 'tophat', 'party', 'wizard'];
const SHOW_COSTUME_KINDS = ['hoodie', 'sweater', 'overalls', 'cape', 'tuxedo', 'labcoat', 'sweater', 'cape', 'hoodie', 'overalls', 'labcoat', 'tuxedo', 'sweater'];
export const SHOW_LOOKS = SHOW_SETS.map(([name, h, mood, fx], i) => {
  const feather = { id: slug(`${name} Feathers`), name: `${name} Feathers`, c: hex(h, 75, 62), acc: hex(h + 150, 70, 46), icon: '' };
  const acc = { id: slug(`${name} Scarf`), name: `${name} Scarf`, kind: 'scarf', tint: { a: hex(h, 72, 52), b: hex(h + 40, 55, 86) }, icon: '' };
  const hat = { id: slug(`${name} Hat`), name: `${name} Hat`, kind: SHOW_HAT_KINDS[i], tint: { a: hex(h, 70, 50), b: hex(h + 35, 70, 78) }, icon: '' };
  const costume = { id: slug(`${name} Outfit`), name: `${name} Outfit`, kind: SHOW_COSTUME_KINDS[i], tint: { a: hex(h, 62, 46) }, icon: '' };
  // the tier 5 look (Jan 2027): a coloured comb, so a casual player has a season look in the first week. Appended after the others, so ids and order of the older looks stay.
  const comb = { id: slug(`${name} Comb`), name: `${name} Comb`, kind: ['single', 'rose', 'spiky'][i % 3], tint: { a: hex(h + 20, 80, 52) }, icon: '' };
  const theme = makeTheme(`${name} Farm`, h, mood, fx);
  const items = { feather, acc, hat, costume, theme, comb };
  for (const [slotId, it] of Object.entries(items)) { it.src = 'show'; it.showSet = i; SHOW_ITEMS[slotId].push(it); }
  return { name: `${name} Show`, free: [[5, 'comb', comb.id], [15, 'feather', feather.id], [30, 'acc', acc.id]], paid: [[10, 'hat', hat.id], [20, 'theme', theme.id], [30, 'costume', costume.id]] };
});
{
  const seen = new Set();
  for (const [slotId, list] of Object.entries(SHOW_ITEMS)) for (const it of list) {
    const k = `${slotId}:${it.id}`;
    if (seen.has(k) || (ITEMS[slotId] || []).some((x) => x.id === it.id)) throw new Error(`show look id clash: ${k}`);
    seen.add(k);
  }
}
export const showSetOf = (season) => SHOW_LOOKS[(((season - 1) % SHOW.sets) + SHOW.sets) % SHOW.sets];
export const isShowKey = (key) => { const [slotId, id] = String(key).split(':'); return (SHOW_ITEMS[slotId] || []).some((x) => x.id === id); };   // County Show looks: kept by Reset all progress and by the cloud merge
// Generation looks: one gold-and-colour Feathers and Comb for each generation from 2 (worn beside the season looks),
// and the Golden Meadow theme from the Generation tree. Generation progress, so Reset all progress takes them back.
export const isGenKey = (key) => { const [slotId, id] = String(key).split(':'); return (GEN_ITEMS[slotId] || []).some((x) => x.id === id); };
export const GEN_LOOKS = [];   // GEN_LOOKS[g - 2] = { gen, feather, comb } (ids)
for (let g = 2; g <= GEN.lookMax; g++) {
  const h = 45 + ((g - 2) * 47) % 360;   // generation 2 is gold, then the hue turns on
  const feather = { id: `gen${g}_feathers`, name: `Generation ${g} Feathers`, c: hex(h, 85, 60), acc: hex(h + 150, 75, 42), icon: '', src: 'gen', gen: g };
  const comb = { id: `gen${g}_comb`, name: `Generation ${g} Comb`, kind: ['single', 'rose', 'spiky'][g % 3], tint: { a: hex(h, 85, 52) }, icon: '', src: 'gen', gen: g };
  GEN_ITEMS.feather.push(feather); GEN_ITEMS.comb.push(comb);
  GEN_LOOKS.push({ gen: g, feather: feather.id, comb: comb.id });
}
export const GEN_THEME = Object.assign(makeTheme('Golden Meadow', 45, 'day', 'petals'), { src: 'gen', perk: 'gild' });
GEN_ITEMS.theme.push(GEN_THEME);

// The track. Each tier's reward: { coins, cash (minutes of earnings), xp (pet XP), rush, warp (boosts kept in the bag), treats (paid only), item: [slot, id] }.
// Free: every tier has something, about 80 skill coins in all. Pass: coins on every tier (about 3x the free coins), some more cash and XP, and three looks.
export function showReward(track, tier, season) {
  const set = showSetOf(season), i = (tier - 1) % 5, r = {};
  if (track === 'free') {
    if (i === 0) r.coins = 3 + Math.floor(tier / 10);
    else if (i === 1) r.cash = 10 + 2 * tier;
    else if (i === 2) r.xp = 50 + 10 * tier;
    else if (i === 3) r.coins = 4 + Math.floor(tier / 10);
    else if (tier === 10 || tier === 20) r.warp = 1;
    else r.rush = 1;
    const it = set.free.find((x) => x[0] === tier);
    if (it) { r.item = [it[1], it[2]]; if (tier === 15) r.coins = (r.coins || 0) + 10; if (tier === 30) r.coins = (r.coins || 0) + 15; }
  } else {
    r.coins = i === 4 ? 12 : 8;
    if (i === 1) r.cash = 20 + 2 * tier;
    if (i === 2) r.xp = 100 + 10 * tier;
    if (tier % SHOW.treatEvery === 0) r.treats = SHOW.treatEach;   // Mysterious Pet Treats: a paid pass reward only
    const it = set.paid.find((x) => x[0] === tier);
    if (it) r.item = [it[1], it[2]];
  }
  return r;
}

// ---- Heritage Breeds (the starter set from farm 10, the rest from farm 30) ----
// Rare hens now and then hatch. 24 breeds in 6 sets of 4, each a recolour or pattern of the hen drawing (look: see drawBreed in
// sprites.js). Each breed gives a small lasting bonus of its set's kind; a whole set gives a bigger one. Kept through new farms
// and Replant-style restarts; Reset all progress clears them. A breed found again is turned into skill coins.
export const BREEDS = {
  startFarms: 29,         // farm 30 = 29 farms bought
  // The starter set (Jan 2027): the first set of 4 can be found earlier, so a casual player has a collecting goal long before farm 30. Only its 4 breeds
  // can turn up before farm 30, at starterPerHour finds an hour of play (and the first one on the first hatch at farm 10). The other 20 start at farm 30.
  starterFarms: 9,        // farm 10 = 9 farms bought
  starterSet: 0,          // index of the starter set in `sets` (Fluffballs)
  starterPerHour: 1.5,
  chance: 0.00001,        // per chicken hatched: a small share (the farms hatch about the same number of chickens whoever plays)
  perHour: 0.36,          // and this many finds for every hour the game is open on farm 30 or later, up to dayCapHours a day, so players who play more find more, but not without end
  dayCapHours: 1.5,
  newBias: 0.65,          // a find is a breed the player does not have yet this share of the time (bad luck protection). Tuned so a regular player finds about half in 30-35 days and all in about 80-90, a hardcore player all in 45-55
  dupCoins: 5,
  // kinds: value (egg value), lay (laying speed), hatch (hatch speed), gold (golden egg chance), cap (coop space), farm (new farm price)
  sets: [
    { id: 'fluffy', name: 'Fluffballs',   kind: 'value', per: 0.02,  bonus: 0.08, w: 4, text: 'Eggs are worth {0} more' },
    { id: 'layers', name: 'Egg Queens',   kind: 'lay',   per: 0.015, bonus: 0.06, w: 4, text: 'Hens lay {0} faster' },
    { id: 'reds',   name: 'Rusty Reds',   kind: 'hatch', per: 0.015, bonus: 0.06, w: 3, text: 'The farmhouse hatches {0} faster' },
    { id: 'colour', name: 'Coloured Eggs', kind: 'gold', per: 0.03,  bonus: 0.12, w: 3, text: 'Golden eggs turn up {0} more often' },
    { id: 'bantam', name: 'Tiny Bantams', kind: 'cap',   per: 0.015, bonus: 0.06, w: 2, text: 'Coops hold {0} more chickens' },
    { id: 'giants', name: 'Big and Bold', kind: 'farm',  per: 0.01,  bonus: 0.04, w: 2, text: 'New farms cost {0} less' },
  ],
};
// Each look: b body, w wing, k comb, leg; pat pattern (bar, spot, lace, collar, mille, sheen) in pc; shape flags: crest (tuft on the head, in cc),
// fluff, beard, feet (feathered), round, tall, tailup, bigcomb, rumpless, tiny.
const BREED_LIST = [
  ['silkie', 'Silkie', 0, { b: '#f6f2ea', w: '#e2dac8', k: '#7a2a5a', leg: '#4a4a54', shape: ['fluff', 'crest'], cc: '#fffdf6' }],
  ['polish', 'Polish', 0, { b: '#2a2a32', w: '#3a3a48', k: '#d0301f', shape: ['crest'], cc: '#f4f0e6' }],
  ['sultan', 'Sultan', 0, { b: '#f4f0e6', w: '#d8d0c0', leg: '#7a9ac0', shape: ['crest', 'beard', 'feet'], cc: '#ffffff' }],
  ['houdan', 'Houdan', 0, { b: '#2a2a32', w: '#3a3a48', pat: 'spot', pc: '#f4f0e6', shape: ['crest', 'beard'], cc: '#2a2a32' }],
  ['leghorn', 'Leghorn', 1, { b: '#fbfaf5', w: '#e6e2d6', leg: '#e8c030', shape: ['bigcomb'] }],
  ['orpington', 'Orpington', 1, { b: '#e8b048', w: '#c88a28', shape: ['round'] }],
  ['sussex', 'Sussex', 1, { b: '#f6f2ea', w: '#e0d8c8', pat: 'collar', pc: '#22222a' }],
  ['plymouth', 'Plymouth Rock', 1, { b: '#8a8a94', w: '#6a6a76', pat: 'bar', pc: '#d4d4dc' }],
  ['rir', 'Rhode Island Red', 2, { b: '#8a2a18', w: '#6a1c10' }],
  ['australorp', 'Australorp', 2, { b: '#1e1e26', w: '#2a2a36', pat: 'sheen', pc: '#3aa070' }],
  ['marans', 'Marans', 2, { b: '#3a2a26', w: '#2a1c18', pat: 'collar', pc: '#c8782a', shape: ['feet'] }],
  ['welsummer', 'Welsummer', 2, { b: '#b0683a', w: '#8a4a26', pat: 'spot', pc: '#4a2a18' }],
  ['araucana', 'Araucana', 3, { b: '#5a6a82', w: '#3c4a60', shape: ['beard', 'rumpless'], leg: '#6a8a6a' }],
  ['ameraucana', 'Ameraucana', 3, { b: '#d8c090', w: '#b09a68', shape: ['beard'], leg: '#6a8a6a' }],
  ['legbar', 'Cream Legbar', 3, { b: '#d8d2c0', w: '#b4ac98', pat: 'bar', pc: '#8a8478', shape: ['crest'], cc: '#d8d2c0' }],
  ['easter_egger', 'Easter Egger', 3, { b: '#6ab0a8', w: '#4a8a84', pat: 'spot', pc: '#f0d060', shape: ['beard'] }],
  ['pekin', 'Pekin', 4, { b: '#e8c060', w: '#c89a30', shape: ['round', 'feet', 'tiny'] }],
  ['sebright', 'Sebright', 4, { b: '#d89a40', w: '#a8702a', pat: 'lace', pc: '#2a2a32', shape: ['tailup'] }],
  ['serama', 'Serama', 4, { b: '#ead8b0', w: '#c8b080', shape: ['tailup', 'tall'], k: '#e02a1a' }],
  ['duccle', "Belgian d'Uccle", 4, { b: '#d87a2a', w: '#b45a1a', pat: 'mille', pc: '#f8f4ea', shape: ['feet', 'beard'] }],
  ['brahma', 'Brahma', 5, { b: '#dcd4c0', w: '#a8a090', pat: 'lace', pc: '#3a3a44', shape: ['round', 'feet'] }],
  ['cochin', 'Cochin', 5, { b: '#c8782a', w: '#a85a1a', shape: ['fluff', 'round', 'feet'] }],
  ['jersey', 'Jersey Giant', 5, { b: '#22222a', w: '#32323e', pat: 'sheen', pc: '#3a8a60', shape: ['round', 'bigcomb'] }],
  ['dorking', 'Dorking', 5, { b: '#9a9aa2', w: '#7a7a84', pat: 'spot', pc: '#f0f0f4', shape: ['bigcomb'] }],
];
export const BREED_IDS = BREED_LIST.map((b) => b[0]);
export const BREED_TABLE = Object.fromEntries(BREED_LIST.map(([id, name, set, look]) => [id, { id, name, set, look: { shape: [], ...look } }]));
export const breedInfo = (id) => BREED_TABLE[id] || null;
export const breedsOfSet = (i) => BREED_LIST.filter((b) => b[2] === i).map((b) => b[0]);
export const BREED_SET_IDS = BREEDS.sets.map((_, i) => breedsOfSet(i));
