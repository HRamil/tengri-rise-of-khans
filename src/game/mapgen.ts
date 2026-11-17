import { CIVS } from './civs';
import { claimTerritory, dist, rand, tileAt, updateExplored } from './rules';
import type { CivId, GameState, Player, Tile } from './types';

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
  const corners: [number, number][] = [
    [2, 2],
    [size - 3, size - 3],
    [size - 3, 2],
    [2, size - 3],
  ];
  opts.players.forEach((po, i) => {
    const civ = CIVS[po.civId];
    const p: Player = {
      id: `p${i}`,
      civId: po.civId,
      name: po.name ?? civ.short,
      color: civ.color,
      isAI: po.isAI,
      resources: { food: 5, wood: 4, stone: 2, gold: 4 },
      techs: [civ.startTech],
      rebellion: 0,
      alive: true,
      commandersUsed: 0,
      explored: [],
    };
    s.players.push(p);
    const [tx, ty] = corners[i % corners.length];
    const spot = landTiles
      .filter((t) => !t.cityId)
      .sort((a, b) => dist(a.x, a.y, tx, ty) - dist(b.x, b.y, tx, ty))[0];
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
    // a starting scout next to the capital (Polytopia gives one unit too)
    const near = s.tiles
      .filter((t) => dist(t.x, t.y, spot.x, spot.y) === 1 && (t.terrain === 'field' || t.terrain === 'forest'))
      .sort((a, b) => (a.terrain === 'field' ? 0 : 1) - (b.terrain === 'field' ? 0 : 1))[0];
    if (near) {
      const wid = `u${s.nextId++}`;
      s.units[wid] = {
        id: wid,
        owner: p.id,
        type: 'warrior',
        x: near.x,
        y: near.y,
        hp: 10,
        startX: near.x,
        startY: near.y,
        moved: false,
        attacked: false,
        fresh: false,
      };
    }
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
