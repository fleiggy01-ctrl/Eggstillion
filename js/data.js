// Static game data: layout, economy formulas, cosmetics, farms and daily challenge templates.
import { rng, hsl } from './util.js';

export const GAME = {
  name: 'Eggstillion',
  tagline: 'From humble egg to egg empire',
  studio: 'Busted Plugger Studios',
  year: 2025,
};

// ---- Canvas layout (pixel-art resolution, scaled up with CSS) ----
export const W = 192;
export const H = 300;
export const MAX_COOPS = 6;
export const HOUSE_BOX = { x: 8, y: 14, w: 68, h: 56 };
export const DOOR = { x: 42, y: 70 };           // farmhouse door (chickens leave from here)
export const HOME = { x: 112, y: 52 };          // where the rooster stands
export const LANE1 = 92;                         // horizontal path below the farmhouse
export const LANE2 = 188;                        // horizontal path between the two coop rows
export const GAPS = [66, 126];                   // vertical paths between coop columns

// Each coop slot: sprite (48x40) on top, a pen below it, a status line under that.
export function slot(i) {
  const col = i % 3, row = Math.floor(i / 3);
  const x = 12 + col * 60, y = 100 + row * 94;
  return {
    x, y, w: 48, h: 82, col, row,
    pen: { x: x + 2, y: y + 43, w: 44, h: 26 },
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
export const capAt = (lvl) => 4 + 2 * lvl;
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
  { id: 'autohatch', kind: 'auto', name: 'Auto Hatchery',   desc: 'Hatches chickens by itself (pauses when the selected coop is full)', base: 1200, growth: 1, max: 1 },
  { id: 'autocollect', kind: 'auto', name: 'Egg Collector', desc: 'Collects eggs from every coop automatically', base: 900, growth: 1, max: 1 },
  { id: 'collector', kind: 'auto', name: 'Faster Collector', desc: '-15% time between collections', base: 800, growth: 2.2, max: 10 },
];
export const houseUpgCost = (u, lvl) => Math.ceil(u.base * Math.pow(u.growth, lvl));
export const HATCH_BASE = 3;      // seconds between hatches
export const COLLECT_BASE = 8;    // seconds between automatic collections
export const houseTier = (batch, hatch, farms) => Math.min(3, Math.floor((batch + hatch + farms * 4) / 12));

// ---- Prestige: buy a new farm ----
export const farmCost = (n) => Math.round(1.5e6 * Math.pow(10, n));
export const FARM_BONUS = 0.15;                 // +15% egg cash per farm bought
export const farmCoins = (n) => 5 + 3 * n;      // coins for starting farm number n+1
export const farmStartCash = (n) => Math.round(50 * n * n);
const FARM_ADJ = ['Sunny', 'Cozy', 'Lucky', 'Happy', 'Golden', 'Misty', 'Merry', 'Breezy', 'Clover', 'Maple', 'Windy', 'Plucky'];
const FARM_NOUN = ['Meadow', 'Acres', 'Roost', 'Hollow', 'Barnyard', 'Hills', 'Pastures', 'Glen', 'Corner', 'Ridge', 'Valley', 'Grove'];
export function farmName(n) {
  if (n === 0) return 'Humble Henhouse Farm';
  const r = rng('egg-farm-' + n);
  const a = FARM_ADJ[Math.floor(r() * FARM_ADJ.length)], b = FARM_NOUN[Math.floor(r() * FARM_NOUN.length)];
  const round = Math.floor((n - 1) / (FARM_ADJ.length));
  return `${a} ${b}${round ? ' ' + (round + 1) : ''}`;
}

// ---- Cosmetics ----
// Every cosmetic is { id, name, cost (coins), icon }. Cost 0 means everyone owns it.
export const SLOTS = [
  { id: 'feather', label: 'Feathers', icon: '🪶' },
  { id: 'comb',    label: 'Comb',     icon: '🐓' },
  { id: 'hat',     label: 'Hats',     icon: '🎩' },
  { id: 'costume', label: 'Costumes', icon: '🧥' },
  { id: 'acc',     label: 'Accessories', icon: '🕶' },
  { id: 'theme',   label: 'Farm Themes', icon: '🏞' },
];
export const FEATHERS = [
  { id: 'classic', name: 'Classic Red',   cost: 0,  c: '#c0562e', acc: '#2e8b6a', icon: '🟠' },
  { id: 'snow',    name: 'Snow White',    cost: 0,  c: '#f4f0e6', acc: '#9ab0c8', icon: '⚪' },
  { id: 'midnight',name: 'Midnight',      cost: 15, c: '#34343f', acc: '#3aa0a0', icon: '⚫' },
  { id: 'sunny',   name: 'Sunny Yellow',  cost: 15, c: '#e8b030', acc: '#d0701a', icon: '🟡' },
  { id: 'slate',   name: 'Slate Blue',    cost: 25, c: '#6a86a8', acc: '#2a4a78', icon: '🔵' },
  { id: 'rosy',    name: 'Rosy Pink',     cost: 25, c: '#e07a9a', acc: '#a02a60', icon: '🌸' },
  { id: 'mint',    name: 'Mint',          cost: 40, c: '#6ac8a0', acc: '#2a7a6a', icon: '🟢' },
  { id: 'royal',   name: 'Royal Purple',  cost: 60, c: '#7b4fb0', acc: '#e0c040', icon: '🟣' },
];
export const COMBS = [
  { id: 'single', name: 'Classic Comb', cost: 0,  icon: '🔺' },
  { id: 'rose',   name: 'Rose Comb',    cost: 20, icon: '🌹' },
  { id: 'spiky',  name: 'Spiky Comb',   cost: 35, icon: '⚡' },
];
export const HATS = [
  { id: 'none',   name: 'No hat',      cost: 0,   icon: '🚫' },
  { id: 'straw',  name: 'Straw Hat',   cost: 20,  icon: '👒' },
  { id: 'cap',    name: 'Ball Cap',    cost: 25,  icon: '🧢' },
  { id: 'party',  name: 'Party Hat',   cost: 30,  icon: '🎉' },
  { id: 'beanie', name: 'Beanie',      cost: 30,  icon: '🧶' },
  { id: 'cowboy', name: 'Cowboy Hat',  cost: 45,  icon: '🤠' },
  { id: 'chef',   name: 'Chef Hat',    cost: 50,  icon: '👨‍🍳' },
  { id: 'pirate', name: 'Pirate Hat',  cost: 70,  icon: '🏴‍☠️' },
  { id: 'tophat', name: 'Top Hat',     cost: 80,  icon: '🎩' },
  { id: 'wizard', name: 'Wizard Hat',  cost: 90,  icon: '🧙' },
  { id: 'viking', name: 'Viking Helm', cost: 100, icon: '⚔️' },
  { id: 'crown',  name: 'Golden Crown',cost: 200, icon: '👑' },
];
export const COSTUMES = [
  { id: 'none',    name: 'Just feathers', cost: 0,   icon: '🚫' },
  { id: 'overalls',name: 'Farm Overalls', cost: 30,  icon: '👖' },
  { id: 'sweater', name: 'Cozy Sweater',  cost: 35,  icon: '🧶' },
  { id: 'hoodie',  name: 'Blue Hoodie',   cost: 50,  icon: '🧥' },
  { id: 'labcoat', name: 'Lab Coat',      cost: 60,  icon: '🥼' },
  { id: 'tuxedo',  name: 'Tuxedo',        cost: 80,  icon: '🤵' },
  { id: 'cape',    name: 'Hero Cape',     cost: 90,  icon: '🦸' },
  { id: 'pirate',  name: 'Pirate Coat',   cost: 100, icon: '🦜' },
  { id: 'armor',   name: 'Knight Armor',  cost: 150, icon: '🛡️' },
];
export const ACCS = [
  { id: 'none',     name: 'Nothing',       cost: 0,  icon: '🚫' },
  { id: 'glasses',  name: 'Round Glasses', cost: 20, icon: '👓' },
  { id: 'bandana',  name: 'Red Bandana',   cost: 25, icon: '🔴' },
  { id: 'shades',   name: 'Cool Shades',   cost: 30, icon: '🕶️' },
  { id: 'scarf',    name: 'Striped Scarf', cost: 35, icon: '🧣' },
  { id: 'monocle',  name: 'Monocle',       cost: 40, icon: '🧐' },
  { id: 'phones',   name: 'Headphones',    cost: 55, icon: '🎧' },
  { id: 'medal',    name: 'Gold Medal',    cost: 60, icon: '🥇' },
];
// Themes recolour the whole farm. fx: weather or sky particles drawn on top.
export const THEMES = [
  { id: 'meadow', name: 'Green Meadow',  cost: 0,   icon: '🌿', fx: 'none',   sky: ['#7ec8f0', '#bfe6f5'], g1: '#5fa341', g2: '#548f38', path: '#c9a063', path2: '#b08a50', fence: '#d8b878', wall: '#b98a50', roof: '#b03a2e', cwall: '#c89a5a', croof: '#a84030', flower: '#f4d03f', sun: '#fff3a0', tree: '#2f7d32' },
  { id: 'spring', name: 'Blossom Spring',cost: 90,  icon: '🌸', fx: 'petals', sky: ['#a8d8f8', '#f4e4f0'], g1: '#7ac05a', g2: '#6ab04a', path: '#d8b890', path2: '#c0a078', fence: '#f4e8e0', wall: '#e8c8a8', roof: '#d86a8a', cwall: '#f0d0b0', croof: '#e08aa0', flower: '#ff9ac0', sun: '#fff8c0', tree: '#f09ac0' },
  { id: 'autumn', name: 'Autumn Harvest',cost: 60,  icon: '🍂', fx: 'leaves', sky: ['#f0b878', '#f8dca8'], g1: '#b88a38', g2: '#a87a2e', path: '#8a6a40', path2: '#6e5230', fence: '#8a6a40', wall: '#8a5a30', roof: '#8a3a22', cwall: '#a06a38', croof: '#7a3220', flower: '#e8503a', sun: '#ffd080', tree: '#d0642a' },
  { id: 'winter', name: 'Snowy Winter',  cost: 80,  icon: '❄️', fx: 'snow',   sky: ['#aac4d8', '#dce8f0'], g1: '#e4eef4', g2: '#d0e0ea', path: '#b8a890', path2: '#a09078', fence: '#9a8a78', wall: '#9a7a58', roof: '#4a6a8a', cwall: '#a88860', croof: '#5a7a9a', flower: '#8ad0f0', sun: '#ffffff', tree: '#2f6a5f' },
  { id: 'sunset', name: 'Golden Sunset', cost: 100, icon: '🌅', fx: 'none',   sky: ['#f0705a', '#f8c070'], g1: '#6a9a4a', g2: '#5a8a3c', path: '#c08a58', path2: '#a87444', fence: '#c8905a', wall: '#b07848', roof: '#8a2a3a', cwall: '#b88050', croof: '#8a3040', flower: '#ffb040', sun: '#ffe080', tree: '#3a7a3a' },
  { id: 'desert', name: 'Desert Ranch',  cost: 110, icon: '🌵', fx: 'none',   sky: ['#7ed0f0', '#f8e8b8'], g1: '#e0c080', g2: '#d4b270', path: '#c09860', path2: '#a88048', fence: '#a07848', wall: '#d0a068', roof: '#b0583a', cwall: '#d8aa70', croof: '#a85030', flower: '#e85a8a', sun: '#fff0a0', tree: '#7a9a4a' },
  { id: 'night',  name: 'Starry Night',  cost: 120, icon: '🌙', fx: 'stars',  sky: ['#10183a', '#2a3a6a'], g1: '#2f5a3a', g2: '#274c32', path: '#6a5a48', path2: '#54463a', fence: '#6a5a48', wall: '#6a5238', roof: '#4a2a3a', cwall: '#74583c', croof: '#503038', flower: '#a0c0ff', sun: '#f0f0d8', tree: '#1f4a2f' },
  { id: 'candy',  name: 'Candy Land',    cost: 150, icon: '🍭', fx: 'petals', sky: ['#ffb0e0', '#c8f0ff'], g1: '#a8e8c0', g2: '#98d8b0', path: '#ffd0e8', path2: '#f0b8d8', fence: '#ffffff', wall: '#ffd8f0', roof: '#ff6aa8', cwall: '#fff0b8', croof: '#7ad0f0', flower: '#ff6aa8', sun: '#fff8a0', tree: '#ff9ac8' },
];
export const ITEMS = { feather: FEATHERS, comb: COMBS, hat: HATS, costume: COSTUMES, acc: ACCS, theme: THEMES };
export const itemOf = (slotId, id) => (ITEMS[slotId] || []).find((x) => x.id === id);
export const DEFAULT_LOOK = { feather: 'classic', comb: 'single', hat: 'none', costume: 'none', acc: 'none', theme: 'meadow' };
export const isFree = (slotId, id) => { const it = itemOf(slotId, id); return !!it && it.cost === 0; };

// ---- Golden eggs: a flat 1% chance each time you collect eggs by tapping a coop ----
export const GOLDEN_CHANCE = 0.01;
export const goldenValue = (farms) => 1 + farms;

// ---- Daily challenges ----
export const DAILY_TEMPLATES = [
  { id: 'eggs',    text: (n) => `Collect ${n} eggs`,                 target: (c, f) => Math.round(60 * Math.pow(2.2, c) * (1 + f)) },
  { id: 'taps',    text: (n) => `Tap coops to collect ${n} times`,   target: () => 40 },
  { id: 'hatch',   text: (n) => `Hatch ${n} chickens`,               target: (c) => 20 + 10 * c },
  { id: 'buy',     text: (n) => `Buy ${n} upgrades`,                 target: () => 5 },
  { id: 'golden',  text: (n) => `Find ${n} golden eggs`,             target: () => 1 },
  { id: 'crow',    text: (n) => `Tap the farmhouse ${n} times`,      target: () => 30 },
];

// ---- Farm backgrounds: decor placement is seeded so each theme looks the same every run ----
export const themeDef = (id) => THEMES.find((t) => t.id === id) || THEMES[0];
export const hslColor = hsl;
