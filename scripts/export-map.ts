// Writes a game made by the TypeScript engine as JSON for the Godot client.
// The Godot prototype draws these real maps; the rules stay in one place until they are ported.
// npx tsx scripts/export-map.ts [seed] [size] [mapType] > godot/data/sample_map.json
import { newGame } from '../src/game/mapgen';
import { citiesOf, neighbors, tileAt, unitAt } from '../src/game/rules';
import { spawnUnit } from '../src/game/turn';
import type { MapType, UnitType } from '../src/game/types';

const seed = Number(process.argv[2] ?? 7);
const size = Number(process.argv[3] ?? 18);
const mapType = (process.argv[4] ?? 'continents') as MapType;

const s = newGame({
  seed,
  size,
  mapType,
  players: [
    { civId: 'gokturk', isAI: false },
    { civId: 'ottoman', isAI: true },
    { civId: 'rome', isAI: true },
    { civId: 'china', isAI: true },
  ],
});

// a few test soldiers around each capital, so walking and (later) firing can be tried
const kit: UnitType[] = ['warrior', 'rider', 'archer', 'catapult', 'spearman'];
for (const p of s.players) {
  const cap = citiesOf(s, p.id).find((c) => c.isCapital);
  if (!cap) continue;
  let k = 0;
  for (const n of neighbors(s, cap.x, cap.y)) {
    const t = tileAt(s, n.x, n.y);
    if (!t || k >= kit.length || unitAt(s, n.x, n.y) || t.cityId) continue;
    if (t.terrain !== 'field' && t.terrain !== 'forest') continue;
    spawnUnit(s, p, kit[k++], n.x, n.y);
  }
}

const out = {
  format: 1,
  seed,
  width: s.width,
  height: s.height,
  mapType,
  players: s.players.map((p) => ({ id: p.id, civ: p.civId, color: p.color, name: p.name, ai: p.isAI })),
  tiles: s.tiles.map((t) => ({
    x: t.x,
    y: t.y,
    terrain: t.terrain,
    resource: t.resource ?? null,
    building: t.building ? { type: t.building.type, level: t.building.level ?? 1 } : null,
    road: !!t.road,
    owner: t.owner ?? null,
    city: t.cityId ?? null,
  })),
  cities: Object.values(s.cities).map((c) => ({ id: c.id, name: c.name, x: c.x, y: c.y, owner: c.owner, level: c.level, capital: c.isCapital })),
  units: Object.values(s.units).map((u) => ({ id: u.id, owner: u.owner, type: u.type, x: u.x, y: u.y, hp: u.hp, name: u.name ?? null })),
};
process.stdout.write(JSON.stringify(out));
