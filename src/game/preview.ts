import { player } from './rules';
import { applyOrder, clone } from './turn';
import type { GameEvent, GameState, Order } from './types';

/**
 * What the board looks like for one player after their own planned orders
 * (rivals' plans stay hidden until the round is resolved).
 */
export function planPreview(state: GameState, pid: string, orders: Order[]): { state: GameState; failed: number[] } {
  const s = clone(state);
  for (const u of Object.values(s.units)) {
    u.startX = u.x;
    u.startY = u.y;
    u.moved = false;
    u.attacked = false;
  }
  const p = player(s, pid);
  const failed: number[] = [];
  orders.forEach((o, i) => {
    const ev: GameEvent[] = [];
    applyOrder(s, p, o, ev);
    if (ev.some((e) => e.kind === 'fail')) failed.push(i);
  });
  return { state: s, failed };
}

export function firstFailText(state: GameState, pid: string, orders: Order[]): string | undefined {
  const s = planPreview(state, pid, orders.slice(0, -1)).state;
  const ev: GameEvent[] = [];
  applyOrder(s, player(s, pid), orders[orders.length - 1], ev);
  const f = ev.find((e) => e.kind === 'fail');
  return f && f.kind === 'fail' ? f.text : undefined;
}
