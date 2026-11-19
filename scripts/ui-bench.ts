// What one tap costs while planning (order -> check -> preview -> fog), mid-game, big map.
// npx tsx scripts/ui-bench.ts [size] [players] [round]
import { planAI } from '../src/game/ai';
import { CIV_LIST } from '../src/game/civs';
import { newGame } from '../src/game/mapgen';
import { planOneMore, planPreview } from '../src/game/preview';
import { reachable, visibleTiles } from '../src/game/rules';
import { clone, resolveRound } from '../src/game/turn';
import type { CivId, GameState, Order } from '../src/game/types';

const size = Number(process.argv[2] ?? 32);
const n = Number(process.argv[3] ?? 9);
const upTo = Number(process.argv[4] ?? 16);
const civs = CIV_LIST.slice(0, n).map((c) => c.id as CivId);
let s: GameState = newGame({ seed: 4242, size, players: civs.map((civId) => ({ civId, isAI: true })), maxRounds: 999 });
for (let r = 1; r < upTo; r++) {
  const orders: Record<string, Order[]> = {};
  for (const p of s.players) orders[p.id] = planAI(s, p.id);
  s = resolveRound(s, orders);
}
const me = s.players[0].id;
const plan = planAI(s, me).slice(0, 15);
const time = (what: string, f: () => unknown, reps = 20) => {
  f();
  const t0 = performance.now();
  for (let i = 0; i < reps; i++) f();
  const ms = (performance.now() - t0) / reps;
  console.log(`${what.padEnd(40)} ${ms.toFixed(2)} ms`);
  return ms;
};
console.log(`state ${(JSON.stringify(s).length / 1024).toFixed(0)} KB, ${Object.keys(s.units).length} units, ${plan.length} orders`);
time('clone', () => clone(s));
time('planPreview (all orders, after undo)', () => planPreview(s, me, plan));
const pv = planPreview(s, me, plan).state;
time('planOneMore (one tap)', () => planOneMore(pv, me, plan[0]));
time('visibleTiles', () => visibleTiles(pv, me));
const u = Object.values(pv.units).find((x) => x.owner === me)!;
time('reachable (one unit)', () => reachable(pv, u));
