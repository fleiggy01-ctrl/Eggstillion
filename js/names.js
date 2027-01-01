// Game names that can appear inside sentences (upgrades, skills, achievements, looks, farms), so the
// translator can swap each one in as a single piece: "Unlocks Golden Comb" and "Unlocks Top Hat" share one key.
import { COOP_UPG, HOUSE_UPG, SKILLS, ACHIEVEMENTS, ITEMS, SHOW_ITEMS, SHOW_LOOKS, GEN_PERKS, GEN_THEME, SHOW_WEEKS, BREED_TABLE, BREEDS, farmName, COOP_TECH, CO_ADJ, CO_NAMES, CO_GROUP, CO_OUTFITS } from './data.js';
export function gameNames() {
  const out = [];
  // (branch names like "Hens" or "Market" are left out: they are everyday words inside sentences)
  for (const x of [...COOP_UPG, ...HOUSE_UPG, ...SKILLS, ...ACHIEVEMENTS, ...COOP_TECH]) out.push(x.name);
  for (const list of Object.values(ITEMS)) for (const it of list) out.push(it.name);
  for (const list of Object.values(SHOW_ITEMS)) for (const it of list) out.push(it.name);
  out.push(GEN_THEME.name);   // (the Generation looks are left out: "Generation 2 Feathers" is one key with the number in it)
  for (const p of GEN_PERKS) out.push(p.name);
  for (const l of SHOW_LOOKS) out.push(l.name);
  for (const w of SHOW_WEEKS) out.push(w.name);
  for (const b of Object.values(BREED_TABLE)) out.push(b.name);
  for (const st of BREEDS.sets) out.push(st.name);
  out.push(farmName(0));
  // Collective players and groups (made from word lists, so every possible one is known)
  for (const a of CO_ADJ) { for (const n of CO_NAMES) out.push(`${a} ${n}`); for (const g of CO_GROUP) out.push(`The ${a} ${g}`); }
  for (const o of CO_OUTFITS) out.push(o.name);
  return out;
}
