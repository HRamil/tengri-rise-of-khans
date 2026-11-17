import { CIVS } from './civs';
import { claimTerritory, dist, rand, tileAt, updateExplored } from './rules';
import type { CivId, GameState, Player, Tile } from './types';

export interface MapSize {
  id: string;
  name: string;
  size: number;
  maxRivals: number;
  defaultRivals: number;
}

/** Five map sizes (side × side tiles) */
export const MAP_SIZES: MapSize[] = [
  { id: 'small', name: 'Kiçik', size: 12, maxRivals: 3, defaultRivals: 1 },
  { id: 'medium', name: 'Orta', size: 16, maxRivals: 5, defaultRivals: 3 },
  { id: 'large', name: 'Böyük', size: 20, maxRivals: 7, defaultRivals: 4 },
  { id: 'huge', name: 'Nəhəng', size: 26, maxRivals: 11, defaultRivals: 6 },
  { id: 'massive', name: 'Massiv', size: 32, maxRivals: 15, defaultRivals: 8 },
];

export interface NewGameOptions {
  seed?: number;
  size?: number;
  maxRounds?: number;
  players: { civId: CivId; isAI: boolean; name?: string }[];
}

export function newGame(opts: NewGameOptions): GameState {
  const size = opts.size ?? 14;
  const seed = opts.seed ?? Math.floor(Math.random() * 1e9);
  const s: GameState = {
    seed,
    rngState: seed,
    width: size,
    height: size,
    tiles: [],
    cities: {},
    units: {},
    players: [],
    round: 1,
    maxRounds: opts.maxRounds ?? 30,
    nextId: 1,
    over: false,
    lastEvents: [],
  };

  // --- terrain: random land mass, smoothed ---
  let land: boolean[] = [];
  const cx = (size - 1) / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const edge = dist(x, y, cx, cx) / (size / 2);
      land.push(rand(s) > 0.25 + edge * edge * 0.55);
    }
  for (let pass = 0; pass < 3; pass++) {
    const next: boolean[] = [];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            const yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < size && yy < size && land[yy * size + xx]) n++;
          }
        next.push(n >= 5);
      }
    land = next;
  }

  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const isLandTile = land[y * size + x];
      const r = rand(s);
      const t: Tile = { x, y, terrain: 'field' };
      if (!isLandTile) {
        t.terrain = 'water';
      } else if (r < 0.3) t.terrain = 'forest';
      else if (r < 0.42) t.terrain = 'mountain';
      s.tiles.push(t);
    }
  // deep ocean = water far from land
  for (const t of s.tiles) {
    if (t.terrain !== 'water') continue;
    let near = false;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const n = tileAt(s, t.x + dx, t.y + dy);
        if (n && n.terrain !== 'water' && n.terrain !== 'ocean') near = true;
      }
    if (!near) t.terrain = 'ocean';
    else if (rand(s) < 0.25) t.resource = 'fish';
  }
  for (const t of s.tiles) {
    if (t.terrain === 'mountain' && rand(s) < 0.3) t.resource = 'gold';
    if (t.terrain === 'forest' && rand(s) < 0.3) t.resource = 'animal';
    if (t.terrain === 'field' && rand(s) < 0.2) t.resource = 'fruit';
  }

  // --- players & capitals: spread out over land ---
  const landTiles = s.tiles.filter((t) => t.terrain === 'field' || t.terrain === 'forest');
  // capitals as far apart as possible (works for 2 to 13 players)
  const spots: Tile[] = [];
  const candidates = landTiles.filter((t) => dist(t.x, t.y, cx, cx) < size / 2 - 1);
  const pool = candidates.length >= opts.players.length ? candidates : landTiles;
  for (let i = 0; i < opts.players.length; i++) {
    let best: Tile | undefined;
    let bestD = -1;
    for (const t of pool) {
      if (spots.includes(t)) continue;
      const d = spots.length ? Math.min(...spots.map((o) => dist(o.x, o.y, t.x, t.y))) : dist(t.x, t.y, 2, 2) === 0 ? 99 : 99 - dist(t.x, t.y, 2, 2);
      if (d > bestD) {
        bestD = d;
        best = t;
      }
    }
    spots.push(best!);
  }
  opts.players.forEach((po, i) => {
    const civ = CIVS[po.civId];
    const p: Player = {
      id: `p${i}`,
      civId: po.civId,
      name: po.name ?? civ.short,
      color: civ.color,
      isAI: po.isAI,
      resources: { food: 6, wood: 4, stone: 2, gold: 4 },
      techs: [civ.startTech],
      rebellion: 0,
      alive: true,
      commandersUsed: 0,
      explored: [],
      villagers: 0,
    };
    s.players.push(p);
    const spot = spots[i];
    spot.terrain = 'field';
    spot.resource = undefined;
    const id = `c${s.nextId++}`;
    s.cities[id] = {
      id,
      name: civ.cityNames[0],
      x: spot.x,
      y: spot.y,
      owner: p.id,
      level: 1,
      pop: 0,
      isCapital: true,
      commanderGiven: false,
      walls: false,
    };
    spot.cityId = id;
    claimTerritory(s, s.cities[id]);
    const kid = `u${s.nextId++}`;
    s.units[kid] = {
      id: kid,
      owner: p.id,
      type: 'king',
      name: civ.king,
      x: spot.x,
      y: spot.y,
      hp: 20,
      startX: spot.x,
      startY: spot.y,
      moved: false,
      attacked: false,
      fresh: false,
    };
    // the game starts with the king only: everything else you build yourself
  });

  // --- neutral villages, at least 3 tiles apart from any city ---
  const shuffled = [...landTiles].sort(() => rand(s) - 0.5);
  let villageNo = 1;
  for (const t of shuffled) {
    if (t.cityId) continue;
    const tooClose = Object.values(s.cities).some((c) => dist(c.x, c.y, t.x, t.y) < 3);
    if (tooClose) continue;
    t.terrain = 'field';
    t.resource = undefined;
    const id = `c${s.nextId++}`;
    s.cities[id] = {
      id,
      name: `Kənd ${villageNo++}`,
      x: t.x,
      y: t.y,
      owner: null,
      level: 1,
      pop: 0,
      isCapital: false,
      commanderGiven: false,
      walls: false,
    };
    t.cityId = id;
  }
  for (const p of s.players) updateExplored(s, p.id);
  return s;
}
