// AI vs AI simulation: checks the engine runs a full game without errors.
import { planAI } from '../src/game/ai';
import { newGame } from '../src/game/mapgen';
import { citiesOf, score, unitsOf } from '../src/game/rules';
import { resolveRound } from '../src/game/turn';
import type { Order } from '../src/game/types';

let kings = 0, rebels = 0, commanders = 0, captures = 0, attacks = 0, fails = 0;
for (let seed = 1; seed <= 20; seed++) {
  let s = newGame({ seed, players: [
    { civId: 'europeanHuns', isAI: true }, { civId: 'ottoman', isAI: true },
    { civId: 'safavid', isAI: true }, { civId: 'greatHuns', isAI: true }] });
  while (!s.over) {
    const orders: Record<string, Order[]> = {};
    for (const p of s.players) orders[p.id] = planAI(s, p.id);
    s = resolveRound(s, orders);
    for (const e of s.lastEvents) {
      if (e.kind === 'kingDied') kings++;
      if (e.kind === 'rebellion') rebels++;
      if (e.kind === 'commander') commanders++;
      if (e.kind === 'capture') captures++;
      if (e.kind === 'attack') attacks++;
      if (e.kind === 'fail') fails++;
    }
    // invariants
    const pos = new Set<string>();
    for (const u of Object.values(s.units)) {
      const k = `${u.x},${u.y}`;
      if (pos.has(k)) throw new Error(`two units on ${k} seed ${seed} round ${s.round}`);
      pos.add(k);
      if (u.hp <= 0) throw new Error('dead unit alive');
    }
  }
  const w = s.players.find((p) => p.id === s.winner);
  console.log(`seed ${seed}: round ${s.round - 1}, winner ${w?.name}`,
    s.players.map((p) => `${p.name}:${citiesOf(s, p.id).length}c/${unitsOf(s, p.id).length}u/${score(s, p.id)}`).join(' '));
}
console.log({ kings, rebels, commanders, captures, attacks, fails });
