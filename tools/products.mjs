// Prints the in-app products as the table in MONETIZATION.md. Usage: node tools/products.mjs
// To create them in Google Play, use tools/play-products.mjs (or the "Play products" GitHub Action).
import { priceText } from '../js/data.js';
import { catalogue } from './catalogue.mjs';
console.log('| Product ID | Type in Play Console | Price (AUD) | Gives |\n|---|---|---|---|');
for (const p of catalogue()) console.log(`| \`${p.id}\` | ${p.type === 'consumable' ? 'Consumable' : 'Non-consumable'} | ${priceText(p.cents)} | ${p.gives} |`);
