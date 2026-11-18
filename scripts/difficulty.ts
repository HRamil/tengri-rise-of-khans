// How often a "human" (played by the normal computer) beats 3 rivals at each difficulty.
// npx tsx scripts/difficulty.ts [games]
import { planAI } from '../src/game/ai';
import { CIV_LIST } from '../src/game/civs';
import { DIFFICULTIES, newGame } from '../src/game/mapgen';
import { score } from '../src/game/rules';
import { resolveRound } from '../src/game/turn';
import type { GameState, Order } from '../src/game/types';

const GAMES = Number(process.argv[2] ?? 24);
for (const d of DIFFICULTIES) {
  let wins = 0;
  let place = 0;
  for (let g = 1; g <= GAMES; g++) {
    const civs = CIV_LIST.map((c) => c.id);
    const pick = [0, 1, 2, 3].map((i) => civs[(g * 7 + i * 5) % civs.length]);
    let s: GameState = newGame({ seed: g * 131, size: 16, difficulty: d.id, players: pick.map((civId, i) => ({ civId, isAI: i > 0 })) });
    while (!s.over) {
      const o: Record<string, Order[]> = {};
      for (const p of s.players) o[p.id] = planAI(s, p.id);
      s = resolveRound(s, o);
    }
    if (s.winner === 'p0' || s.winners?.includes('p0')) wins++;
    const ranks = s.players.map((p) => ({ id: p.id, sc: p.alive ? score(s, p.id) : -1 })).sort((a, b) => b.sc - a.sc);
    place += ranks.findIndex((r) => r.id === 'p0') + 1;
  }
  console.log(`${d.id.padEnd(7)} human wins ${wins}/${GAMES} (${Math.round((100 * wins) / GAMES)}%), average place ${(place / GAMES).toFixed(2)}`);
}
