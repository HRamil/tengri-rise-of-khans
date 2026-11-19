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

/** Why the last order would fail: an Azerbaijani template and its params (the app translates) */
export function firstFail(state: GameState, pid: string, orders: Order[]): { text: string; params?: Record<string, string | number> } | undefined {
  const s = planPreview(state, pid, orders.slice(0, -1)).state;
  const ev: GameEvent[] = [];
  applyOrder(s, player(s, pid), orders[orders.length - 1], ev);
  const f = ev.find((e) => e.kind === 'fail');
  return f && f.kind === 'fail' ? { text: f.text, params: f.params } : undefined;
}

/**
 * Add one order on top of an already planned board (one copy + one order,
 * instead of replaying every order twice on each tap).
 */
export function planOneMore(planned: GameState, pid: string, o: Order): { state: GameState; fail?: { text: string; params?: Record<string, string | number> } } {
  const s = clone(planned);
  const ev: GameEvent[] = [];
  applyOrder(s, player(s, pid), o, ev);
  const f = ev.find((e) => e.kind === 'fail');
  return f && f.kind === 'fail' ? { state: planned, fail: { text: f.text, params: f.params } } : { state: s };
}
