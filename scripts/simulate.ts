// AI vs AI simulation: checks the engine runs full games and shows civ balance.
import { planAI } from '../src/game/ai';
import { CIV_LIST } from '../src/game/civs';
import { newGame } from '../src/game/mapgen';
import { resolveRound } from '../src/game/turn';
import type { CivId, GameState, Order } from '../src/game/types';

const GAMES = Number(process.argv[2] ?? 80);
const wins: Record<string, number> = {};
const played: Record<string, number> = {};
const stats = { kingDied: 0, commander: 0, capture: 0, attack: 0, upgrade: 0, research: 0 };
let rng = 12345;
const r = () => ((rng = (rng * 1103515245 + 12345) % 2147483648) / 2147483648);

for (let g = 1; g <= GAMES; g++) {
  const civs = [...CIV_LIST].sort(() => r() - 0.5).slice(0, 4).map((c) => c.id as CivId);
  let s: GameState = newGame({ seed: g * 7919, players: civs.map((civId) => ({ civId, isAI: true })) });
  civs.forEach((c) => (played[c] = (played[c] ?? 0) + 1));
  while (!s.over) {
    const orders: Record<string, Order[]> = {};
    for (const p of s.players) orders[p.id] = planAI(s, p.id);
    s = resolveRound(s, orders);
    for (const e of s.lastEvents) if (e.kind in stats) stats[e.kind as keyof typeof stats]++;
    const pos = new Set<string>();
    for (const u of Object.values(s.units)) {
      const k = `${u.x},${u.y}`;
      if (pos.has(k)) throw new Error(`two units on ${k} game ${g}`);
      pos.add(k);
      if (u.hp <= 0) throw new Error('dead unit alive');
    }
  }
  const w = s.players.find((p) => p.id === s.winner)!;
  wins[w.civId] = (wins[w.civId] ?? 0) + 1;
}
console.log(`${GAMES} games`, stats);
for (const c of CIV_LIST)
  console.log(c.short.padEnd(12), `wins ${wins[c.id] ?? 0}/${played[c.id] ?? 0}`, `${Math.round((100 * (wins[c.id] ?? 0)) / (played[c.id] || 1))}%`);
