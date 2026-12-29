// Prints the in-app products to create in the Google Play Console and RevenueCat. Usage: node tools/products.mjs
import { PRODUCTS, COIN_PACKS, firstId, priceText, itemOf } from '../js/data.js';
const rows = [];
for (const p of COIN_PACKS) {
  rows.push([p.id, 'Consumable', priceText(p.price), `${p.coins} Skill Coins${p.bonus ? ` (+${p.bonus}%)` : ''}`]);
  rows.push([firstId(p.id), 'Consumable', priceText(p.first), `${p.coins} Skill Coins, first purchase only`]);
}
for (const p of PRODUCTS) rows.push([p.id, 'Non-consumable', priceText(p.price), itemOf(p.slot, p.item).name]);
console.log('| Product ID | Type in Play Console | Price (AUD) | Gives |\n|---|---|---|---|');
for (const r of rows) console.log(`| \`${r[0]}\` | ${r[1]} | ${r[2]} | ${r[3]} |`);
