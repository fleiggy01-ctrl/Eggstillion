// Game names that can appear inside sentences (upgrades, skills, achievements, looks, farms), so the
// translator can swap each one in as a single piece: "Unlocks Golden Comb" and "Unlocks Top Hat" share one key.
import { COOP_UPG, HOUSE_UPG, SKILLS, ACHIEVEMENTS, ITEMS, farmName, COOP_TECH, CO_ADJ, CO_NAMES, CO_GROUP, CO_OUTFITS } from './data.js';
export function gameNames() {
  const out = [];
  // (branch names like "Hens" or "Market" are left out: they are everyday words inside sentences)
  for (const x of [...COOP_UPG, ...HOUSE_UPG, ...SKILLS, ...ACHIEVEMENTS, ...COOP_TECH]) out.push(x.name);
  for (const list of Object.values(ITEMS)) for (const it of list) out.push(it.name);
  out.push(farmName(0));
  // Collective players and groups (made from word lists, so every possible one is known)
  for (const a of CO_ADJ) { for (const n of CO_NAMES) out.push(`${a} ${n}`); for (const g of CO_GROUP) out.push(`The ${a} ${g}`); }
  for (const o of CO_OUTFITS) out.push(o.name);
  return out;
}
