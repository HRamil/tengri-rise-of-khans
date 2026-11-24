// Plays fixed AI-vs-AI games and prints one hash per game.
// The output must not change when only the place of the data changes (TS tables → shared/*.json).
// npx tsx scripts/engine-fingerprint.ts
import crypto from 'node:crypto';

import { planAI } from '../src/game/ai';
import { CIV_LIST } from '../src/game/civs';
import { newGame } from '../src/game/mapgen';
import { resolveRound } from '../src/game/turn';
import type { CivId, GameState, MapType, Order } from '../src/game/types';

const TYPES: MapType[] = ['pangea', 'continents', 'archipelago', 'lakes', 'drylands', 'waterWorld'];
const ids = CIV_LIST.map((c) => c.id as CivId);

let all = '';
for (let g = 0; g < 12; g++) {
  const civs = Array.from({ length: 4 + (g % 5) }, (_, i) => ids[(g * 7 + i * 11) % ids.length]);
  let s: GameState = newGame({ seed: 1000 + g, size: 12 + (g % 4) * 4, mapType: TYPES[g % TYPES.length], players: civs.map((civId) => ({ civId, isAI: true })) });
  for (let r = 0; r < 25 && !s.over; r++) {
    const orders: Record<string, Order[]> = {};
    for (const p of s.players) if (p.alive) orders[p.id] = planAI(s, p.id);
    s = resolveRound(s, orders);
  }
  const h = crypto.createHash('sha256').update(JSON.stringify(s)).digest('hex').slice(0, 16);
  all += h;
  console.log(`game ${g}: round ${s.round} ${h}`);
}
console.log('all', crypto.createHash('sha256').update(all).digest('hex').slice(0, 16));
