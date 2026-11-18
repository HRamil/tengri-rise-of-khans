// Speed check: how long the computer's planning and one round take on big maps.
// npx tsx scripts/bench.ts [size] [players] [rounds]
import { planAI } from '../src/game/ai';
import { CIV_LIST } from '../src/game/civs';
import { newGame } from '../src/game/mapgen';
import { score } from '../src/game/rules';
import { resolveRound, type Frame } from '../src/game/turn';
import type { CivId, GameState, Order } from '../src/game/types';

const size = Number(process.argv[2] ?? 32);
const n = Number(process.argv[3] ?? 9);
const rounds = Number(process.argv[4] ?? 40);
const civs = CIV_LIST.slice(0, n).map((c) => c.id as CivId);
let s: GameState = newGame({ seed: 4242, size, players: civs.map((civId) => ({ civId, isAI: true })), maxRounds: 999 });
let planMs = 0;
let resolveMs = 0;
let worst = 0;
let frames = 0;
for (let r = 1; r <= rounds && !s.over; r++) {
  const t0 = performance.now();
  const orders: Record<string, Order[]> = {};
  for (const p of s.players) orders[p.id] = planAI(s, p.id);
  const t1 = performance.now();
  const f: Frame[] = [{ state: s, events: 0 }];
  s = resolveRound(s, orders, f);
  const t2 = performance.now();
  planMs += t1 - t0;
  resolveMs += t2 - t1;
  worst = Math.max(worst, t2 - t0);
  frames += f.length;
  if (r % 10 === 0) {
    const sc = s.players.filter((p) => p.alive).map((p) => score(s, p.id)).sort((a, b) => b - a);
    console.log(`round ${r}: scores ${sc.join(' ')}`);
  }
}
console.log(
  `${size}x${size}, ${n} players, ${s.round - 1} rounds: plan ${(planMs / (s.round - 1)).toFixed(1)} ms/round, resolve ${(resolveMs / (s.round - 1)).toFixed(1)} ms/round, worst round ${worst.toFixed(0)} ms, ${Math.round(frames / (s.round - 1))} frames/round`,
);
