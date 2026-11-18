// AI vs AI simulation: checks the engine runs full games and shows civ balance.
import { planAI } from '../src/game/ai';
import { CIV_LIST } from '../src/game/civs';
import { MAP_TYPES, newGame } from '../src/game/mapgen';
import { resolveRound } from '../src/game/turn';
import { score } from '../src/game/rules';
import type { CivId, GameState, Order } from '../src/game/types';

const GAMES = Number(process.argv[2] ?? 80);
const wins: Record<string, number> = {};
const played: Record<string, number> = {};
const stats = { kingDied: 0, commander: 0, capture: 0, attack: 0, upgrade: 0, research: 0, offer: 0, deal: 0, war: 0, embark: 0, disembark: 0, eliminated: 0 };
const accepted = { yes: 0, no: 0 };
const ends: Record<string, number> = {};
let rng = 12345;
const r = () => ((rng = (rng * 1103515245 + 12345) % 2147483648) / 2147483648);

for (let g = 1; g <= GAMES; g++) {
  const civs = [...CIV_LIST].sort(() => r() - 0.5).slice(0, 4).map((c) => c.id as CivId);
  const mapType = MAP_TYPES[g % MAP_TYPES.length].id;
  let s: GameState = newGame({ seed: g * 7919, mapType, players: civs.map((civId) => ({ civId, isAI: true })) });
  civs.forEach((c) => (played[c] = (played[c] ?? 0) + 1));
  while (!s.over) {
    const orders: Record<string, Order[]> = {};
    for (const p of s.players) orders[p.id] = planAI(s, p.id);
    s = resolveRound(s, orders);
    for (const e of s.lastEvents) {
      if (e.kind in stats) stats[e.kind as keyof typeof stats]++;
      if (e.kind === 'deal') accepted[e.accepted ? 'yes' : 'no']++;
    }
    const pos = new Set<string>();
    for (const u of Object.values(s.units)) {
      for (const c of u.cargo ?? []) if (s.units[c.id]) throw new Error('unit both on ship and on map');
      const k = `${u.x},${u.y}`;
      if (pos.has(k)) throw new Error(`two units on ${k} game ${g}`);
      pos.add(k);
      if (u.hp <= 0) throw new Error('dead unit alive');
    }
  }
  const w = s.players.find((p) => p.id === s.winner)!;
  const how = `${mapType}:${s.players.filter((p) => p.alive).length <= 1 ? 'conquest' : (s.winners?.length ?? 1) > 1 && s.players.filter((p) => p.alive).length === s.winners!.length ? 'alliance' : s.round > s.maxRounds ? 'rounds' : 'score'}@${s.round - 1}`;
  if (process.env.V) console.log(how, s.players.map((p) => (p.alive ? score(s, p.id) : "x")).join(" "), JSON.stringify(s.diplomacy?.relations));
  ends[how.split('@')[0]] = (ends[how.split('@')[0]] ?? 0) + 1;
  wins[w.civId] = (wins[w.civId] ?? 0) + 1;
}
console.log(`${GAMES} games`, stats, accepted);
console.log(ends);
for (const c of CIV_LIST)
  console.log(c.short.padEnd(12), `wins ${wins[c.id] ?? 0}/${played[c.id] ?? 0}`, `${Math.round((100 * (wins[c.id] ?? 0)) / (played[c.id] || 1))}%`);
