// Every in-app product, in one list: used by tools/products.mjs (the table in MONETIZATION.md) and
// tools/play-products.mjs (creates the products in Google Play).
// type: 'consumable' (coin packs, Egg Jar: can be bought again) or 'non-consumable' (kept forever).
// title is at most 55 characters and description at most 200 (Google Play's limits).
import { treatsPerSeason, PRODUCTS, COSTUME_SETS, SEASON_PACKS, COIN_PACKS, firstId, itemOf, STARTER, JAR, SLOTS, PRO, SHOW } from '../js/data.js';

const slotLabel = (slot) => ({ feather: 'Feathers', comb: 'Comb', hat: 'Hat', costume: 'Costume', acc: 'Accessory', pet: 'Pet', theme: 'Farm theme' }[slot] || (SLOTS.find((s) => s.id === slot) || {}).label || slot);

export function catalogue() {
  const out = [];
  for (const p of COIN_PACKS) {
    const name = `${p.coins} Skill Coins`;
    out.push({ id: p.id, type: 'consumable', cents: p.price, title: name, description: `${name}${p.bonus ? ` (+${p.bonus}% bonus)` : ''} for the Skill Tree.`, gives: `${name}${p.bonus ? ` (+${p.bonus}%)` : ''}` });
    out.push({ id: firstId(p.id), type: 'consumable', cents: p.first, title: `${name} (first purchase)`, description: `${name} for the Skill Tree, 10% off the first time you buy this pack.`, gives: `${name}, first purchase only` });
  }
  out.push({ id: STARTER.id, type: 'non-consumable', cents: STARTER.price, title: 'Starter Pack',
    description: 'Egg cash x2 on every farm, forever, plus the Golden Straw Hat for your rooster. One-time purchase.',
    gives: 'Starter Pack: egg cash x2 forever, plus the Golden Straw Hat' });
  out.push({ id: JAR.id, type: 'consumable', cents: JAR.price, title: 'Egg Jar',
    description: `Opens the jar of skill coins you saved up while playing (it opens at ${JAR.min}). Each new jar holds more.`,
    gives: `Egg Jar: opens the jar of skill coins saved up while playing (needs ${JAR.min})` });
  out.push({ id: PRO.id, type: 'non-consumable', cents: PRO.price, title: 'Pro Farmer',
    description: 'Ad rewards straight away without watching the ad (the same daily limit), and time away earns double. One-time purchase.',
    gives: 'Pro Farmer: ad rewards without the ads, double earnings while away' });
  out.push({ id: SHOW.passId, type: 'consumable', cents: SHOW.passPrice, title: 'Show Pass',
    description: `The paid track of this season's County Show: extra skill coins on every tier, 3 exclusive looks and ${treatsPerSeason()} Mysterious Pet Treats. Lasts one 4-week season. Optional.`,
    gives: `Show Pass: the paid County Show track for the current 4-week season (extra skill coins, 3 season looks and ${treatsPerSeason()} Mysterious Pet Treats)` });
  for (const set of COSTUME_SETS) {
    const parts = set.grants.map(([slot, id]) => itemOf(slot, id).name);
    out.push({ id: set.id, type: 'non-consumable', cents: set.price, title: `${set.name} costume`, description: `Full ${set.name} costume for your rooster: ${parts.join(', ')}. Wear the pieces together or on their own.`, gives: `${set.name} costume: ${parts.join(', ')}` });
  }
  for (const set of SEASON_PACKS) {
    const parts = set.grants.map(([slot, id]) => itemOf(slot, id).name);
    out.push({ id: set.id, type: 'non-consumable', cents: set.price, title: `${set.name} pack`, description: `${set.name} pack: ${parts.join(', ')} (a mythical pet). On sale around the holiday each year.`, gives: `${set.name} pack: ${parts.join(', ')}` });
  }
  for (const p of PRODUCTS) {
    const name = itemOf(p.slot, p.item).name;
    out.push({ id: p.id, type: 'non-consumable', cents: p.price, title: name,
      description: (p.slot === 'theme' ? `Farm theme: ${name}. Changes the colours of your whole farm.` : `${slotLabel(p.slot)} for your rooster: ${name}.`) + (p.daily ? ' Daily shop.' : ''), gives: name });
  }
  for (const p of out) {
    if (!/^[a-z0-9][a-z0-9_.]*$/.test(p.id)) throw new Error(`bad product id ${p.id}`);
    if (p.title.length > 55 || p.description.length > 200) throw new Error(`${p.id}: title or description too long`);
  }
  return out;
}
