import { visibleTiles } from './rules';
import type { Frame } from './turn';
import type { City, GameState, Unit } from './types';

/**
 * What one player is allowed to know (used by the online server):
 * enemy units out of sight are removed, rivals' stockpiles are hidden and
 * unexplored tiles don't reveal what is built on them.
 */
export function viewFor(s: GameState, pid: string): GameState {
  const v: GameState = JSON.parse(JSON.stringify(s));
  const me = v.players.find((p) => p.id === pid);
  const vis = visibleTiles(s, pid);
  for (const id of Object.keys(v.units)) {
    const u = v.units[id];
    if (u.owner !== pid && !vis.has(u.y * v.width + u.x)) delete v.units[id];
    else if (u.owner !== pid && u.cargo) u.cargo = u.cargo.map((c) => ({ ...c, name: undefined }));
  }
  // only the offers you sent or got
  if (v.diplomacy) {
    v.diplomacy.offers = v.diplomacy.offers.filter((o) => o.from === pid || o.to === pid);
    v.diplomacy.lastOffer = undefined;
  }
  for (const p of v.players) {
    // soldiers on rivals' ships are hidden
    if (p.id === pid) continue;
    p.resources = { food: 0, wood: 0, stone: 0, gold: 0 };
    p.explored = [];
  }
  if (me) {
    for (const t of v.tiles) {
      if (me.explored[t.y * v.width + t.x]) continue;
      t.building = undefined;
      t.road = undefined;
      t.resource = undefined;
    }
  }
  return v;
}

/** One replay step for a player: only the units they could see at that moment */
export interface CompactFrame {
  units: Record<string, Unit>;
  cities: Record<string, City>;
  events: number;
}

export function compactFrames(frames: Frame[], pid: string): CompactFrame[] {
  return frames.map((f) => {
    const vis = visibleTiles(f.state, pid);
    const units: Record<string, Unit> = {};
    for (const u of Object.values(f.state.units)) if (u.owner === pid || vis.has(u.y * f.state.width + u.x)) units[u.id] = u;
    return { units, cities: f.state.cities, events: f.events };
  });
}

/** Rebuild full frames on the client from the final view */
export function expandFrames(view: GameState, compact: CompactFrame[]): Frame[] {
  return compact.map((c) => ({ state: { ...view, units: c.units, cities: c.cities }, events: c.events }));
}
