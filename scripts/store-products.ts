// Writes store/play-products.csv: every Google Play one-time product with its title and prices.
//   npx tsx scripts/store-products.ts
// Create these in Play Console → Monetize → Products → One-time products. Prices: the "USD (world)"
// column is the default price; set Azerbaijan to the "USD (AZ)" column (country price override).
import fs from 'node:fs';
import { CIVS } from '../src/game/civs';
import { RULERS } from '../src/game/rulers';
import { allProducts, listPrice } from '../src/game/store';
import type { CivId } from '../src/game/types';
import en from '../shared/i18n/en.json';

const enShort = (id: string) => ((en as any).data.civs[id]?.[1] as string) ?? id;

const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
const rows = ['product_id,title_az,title_en,levels,price_usd_world,price_usd_az'];
for (const p of allProducts()) {
  const civ = CIVS[p.civId as CivId];
  const az = RULERS[p.civId as CivId].az;
  const enR = RULERS[p.civId as CivId].en;
  const titleAz = p.levels.length === 1 ? `${civ.short}: ${az[p.levels[0] - 1]}` : p.levels.length === 3 ? `${civ.short}: bütün hökmdarlar` : `${civ.short}: 2-ci və 3-cü hökmdar`;
  const titleEn = p.levels.length === 1 ? `${enShort(p.civId)}: ${enR[p.levels[0] - 1]}` : p.levels.length === 3 ? `${enShort(p.civId)}: all rulers` : `${enShort(p.civId)}: rulers 2 and 3`;
  rows.push([p.id, q(titleAz), q(titleEn), p.levels.join('+'), listPrice(p, 'world').toFixed(2), listPrice(p, 'az').toFixed(2)].join(','));
}
fs.mkdirSync('store', { recursive: true });
fs.writeFileSync('store/play-products.csv', rows.join('\n') + '\n');
console.log(`${rows.length - 1} products → store/play-products.csv`);
