import { BASE_UNITS, CIVS } from './civs';
import { ALL_TECHS, hasTech, techTreeFor } from './techs';
import type {
  BuildingType,
  City,
  GameState,
  Player,
  Resources,
  Tile,
  Unit,
  UnitStats,
  UnitType,
} from './types';

// ---------- costs ----------

export const UNIT_COST: Record<UnitType, Partial<Resources>> = {
  warrior: { food: 2 },
  spearman: { food: 2, wood: 1 },
  archer: { food: 2, wood: 2 },
  rider: { food: 3, gold: 1 },
  horseArcher: { food: 3, wood: 1, gold: 2 },
  catapult: { wood: 4, stone: 2, gold: 2 },
  ship: { wood: 5, gold: 2 },
  janissary: { food: 3, gold: 3 },
  qizilbash: { food: 3, gold: 3 },
  boru: { food: 3, stone: 1, gold: 3 },
  ghulam: { food: 3, gold: 3 },
  elephant: { food: 4, gold: 3 },
  kipchak: { food: 3, gold: 2 },
  legionary: { food: 3, gold: 2 },
  guard: { food: 3, gold: 3 },
  phalanx: { food: 3, gold: 2 },
  immortal: { food: 3, gold: 2 },
  sakaArcher: { food: 3, gold: 2 },
  cossack: { food: 3, gold: 2 },
  conquistador: { food: 3, gold: 3 },
  grenadier: { food: 3, gold: 3 },
  bargir: { food: 2, gold: 1 },
  longbowman: { food: 2, wood: 2, gold: 1 },
  chukonu: { food: 2, wood: 2, gold: 1 },
  keshik: { food: 3, gold: 3 },
  samurai: { food: 3, gold: 3 },
  king: {},
  commander: {},
};

export const BUILDING_COST: Record<BuildingType, Partial<Resources>> = {
  hunter: { wood: 1 },
  gatherer: { wood: 1 },
  farm: { wood: 2 },
  lumber: { food: 2 },
  quarry: { wood: 3 },
  goldmine: { wood: 3, stone: 2 },
  fishery: { wood: 2 },
  port: { wood: 3 },
  road: { wood: 1 },
  walls: { stone: 5, wood: 2 },
};

export const BUILDING_NAMES: Record<BuildingType, string> = {
  hunter: 'Ovçu daxması',
  gatherer: 'Meyvə bağı',
  farm: 'Tarla',
  lumber: 'Odunçu',
  quarry: 'Daş ocağı',
  goldmine: 'Qızıl mədəni',
  fishery: 'Balıqçılıq',
  port: 'Liman',
  road: 'Yol',
  walls: 'Divar',
};

/** Turns a farm needs to grow before the first harvest */
export const FARM_GROW_TURNS = 2;
export const REBELLION_ROUNDS = 3;
export const COMMANDER_LEVEL = 4;

// ---------- rng ----------

export function rand(state: GameState): number {
  // mulberry32
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- helpers ----------

export function tileAt(s: GameState, x: number, y: number): Tile | undefined {
  if (x < 0 || y < 0 || x >= s.width || y >= s.height) return undefined;
  return s.tiles[y * s.width + x];
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

export function unitAt(s: GameState, x: number, y: number): Unit | undefined {
  for (const id in s.units) {
    const u = s.units[id];
    if (u.x === x && u.y === y) return u;
  }
  return undefined;
}

export function cityAt(s: GameState, x: number, y: number): City | undefined {
  const t = tileAt(s, x, y);
  return t?.cityId ? s.cities[t.cityId] : undefined;
}

export function player(s: GameState, id: string): Player {
  const p = s.players.find((pp) => pp.id === id);
  if (!p) throw new Error('no player ' + id);
  return p;
}

export function citiesOf(s: GameState, pid: string): City[] {
  return Object.values(s.cities).filter((c) => c.owner === pid);
}

export function unitsOf(s: GameState, pid: string): Unit[] {
  return Object.values(s.units).filter((u) => u.owner === pid);
}

export function isLand(t: Tile): boolean {
  return t.terrain !== 'water' && t.terrain !== 'ocean';
}

export function canAfford(r: Resources, cost: Partial<Resources>): boolean {
  return (Object.keys(cost) as (keyof Resources)[]).every((k) => r[k] >= (cost[k] ?? 0));
}

export function pay(r: Resources, cost: Partial<Resources>): void {
  (Object.keys(cost) as (keyof Resources)[]).forEach((k) => (r[k] -= cost[k] ?? 0));
}

export function newId(s: GameState, prefix: string): string {
  return `${prefix}${s.nextId++}`;
}

// ---------- fog of war ----------

/** Tiles a player sees right now: around units (mountain = farther) and city territory. */
export function visibleTiles(s: GameState, pid: string): Set<number> {
  const vis = new Set<number>();
  const reveal = (cx: number, cy: number, r: number) => {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const t = tileAt(s, cx + dx, cy + dy);
        if (t) vis.add(t.y * s.width + t.x);
      }
  };
  for (const u of unitsOf(s, pid)) reveal(u.x, u.y, tileAt(s, u.x, u.y)?.terrain === 'mountain' ? 2 : 1);
  for (const c of citiesOf(s, pid)) reveal(c.x, c.y, c.level >= 3 ? 3 : 2);
  return vis;
}

export function updateExplored(s: GameState, pid: string): void {
  const p = s.players.find((pp) => pp.id === pid);
  if (!p || !p.alive) return;
  if (p.explored.length !== s.tiles.length) p.explored = new Array(s.tiles.length).fill(0);
  for (const i of visibleTiles(s, pid)) p.explored[i] = 1;
}

// ---------- stats ----------

export function unitStats(s: GameState, u: Pick<Unit, 'type' | 'owner'>): UnitStats {
  const p = player(s, u.owner);
  const civ = CIVS[p.civId];
  const st: UnitStats = { ...BASE_UNITS[u.type], ...(civ.units[u.type] ?? {}) };
  const t = p.techs;
  if (!st.naval && u.type !== 'king' && u.type !== 'commander' && hasTech(t, p.civId, 'armor')) st.defense += 1;
  if (u.type === 'archer' && t.includes('whistlingArrow')) st.attack += 1;
  if ((u.type === 'king' || u.type === 'commander') && t.includes('orkhonOath')) st.hp += 5;
  if (t.includes('goldenArmor') && ['rider', 'horseArcher', 'sakaArcher'].includes(u.type)) st.hp += 2;
  if (u.type === 'catapult') {
    if (t.includes('shahiCannon') || t.includes('artilleryCorps') || t.includes('mughalArtillery')) st.attack += 3;
    else if (t.includes('gunpowder') || t.includes('tanegashima')) st.attack += 2;
    if (t.includes('siegeEngineers')) st.attack += 2;
  }
  if (st.naval) {
    if (t.includes('navigation')) st.move += 1;
    if (t.includes('cannonShips')) st.attack += 1;
    if (t.includes('balticFleet')) st.hp += 2;
    if (t.includes('armada')) {
      st.attack += 1;
      st.hp += 1;
    }
    if (t.includes('royalNavy')) {
      st.move += 1;
      st.attack += 1;
    }
  }
  if (u.type === 'grenadier' && t.includes('obliqueOrder')) st.attack += 1;
  return st;
}

export function unitMaxHp(s: GameState, u: Unit): number {
  return unitStats(s, u).hp;
}

/** Unit types this player may train now */
export function trainableUnits(s: GameState, p: Player, city: City): UnitType[] {
  const list: UnitType[] = ['warrior'];
  for (const id of p.techs) {
    const tech = ALL_TECHS[id];
    tech?.unlocksUnits?.forEach((ut) => {
      if (!list.includes(ut)) list.push(ut);
    });
  }
  // ships are launched from a port in the city's land
  return list.filter((ut) => (ut === 'ship' ? !!freePort(s, city) : true));
}

/** Buildings that need a villager to produce (roads, walls and ports don't) */
export function isWorkplace(type: BuildingType): boolean {
  return type !== 'road' && type !== 'walls' && type !== 'port';
}

/** A port tile of this city with nobody standing on it */
export function freePort(s: GameState, city: City): Tile | undefined {
  return s.tiles.find((t) => t.ownerCity === city.id && t.building?.type === 'port' && !unitAt(s, t.x, t.y));
}

export function buildableHere(s: GameState, p: Player, t: Tile): BuildingType[] {
  if (t.owner !== p.id) return [];
  const out: BuildingType[] = [];
  // hunting and gathering need no research (Polytopia-like start)
  const unlocked = new Set<BuildingType>(['hunter', 'gatherer']);
  for (const id of p.techs) ALL_TECHS[id]?.unlocksBuildings?.forEach((b) => unlocked.add(b));
  if (t.cityId) {
    const c = s.cities[t.cityId];
    if (unlocked.has('walls') && !c.walls) out.push('walls');
    return out;
  }
  if (isLand(t) && !t.road && unlocked.has('road')) out.push('road');
  if (t.building) return out;
  if (t.terrain === 'field' && t.resource === 'fruit') out.push('gatherer');
  if (t.terrain === 'forest' && t.resource === 'animal') out.push('hunter');
  if (t.terrain === 'field' && unlocked.has('farm')) out.push('farm');
  if (t.terrain === 'forest' && unlocked.has('lumber')) out.push('lumber');
  if (t.terrain === 'mountain' && t.resource === 'gold' && unlocked.has('goldmine')) out.push('goldmine');
  else if (t.terrain === 'mountain' && unlocked.has('quarry')) out.push('quarry');
  if (t.terrain === 'water' && t.resource === 'fish' && unlocked.has('fishery')) out.push('fishery');
  // a port goes on shallow water next to your own land
  if (t.terrain === 'water' && unlocked.has('port') && neighbors(s, t.x, t.y).some((n) => isLand(n) && n.owner === p.id)) out.push('port');
  return out;
}

export function availableTechs(p: Player): string[] {
  return techTreeFor(p.civId)
    .filter((t) => !p.techs.includes(t.id))
    .filter((t) => !t.requires || p.techs.includes(t.requires) || hasTech(p.techs, p.civId, t.requires))
    .map((t) => t.id);
}

// ---------- unit cap (Polytopia-like) ----------

/** Population room: every city gives level × 4 */
export const POP_PER_LEVEL = 4;
export const VILLAGER_COST: Partial<Resources> = { food: 2 };

export function popCap(s: GameState, pid: string): number {
  return citiesOf(s, pid).reduce((sum, c) => sum + c.level * POP_PER_LEVEL, 0);
}

/** Villagers + soldiers (the king and commanders don't count) */
export function population(s: GameState, pid: string): number {
  const p = s.players.find((pp) => pp.id === pid);
  return (p?.villagers ?? 0) + armyCount(s, pid);
}

/** @deprecated kept for older callers: room left for anyone = popCap - population */
export function unitCap(s: GameState, pid: string): number {
  return popCap(s, pid) - (s.players.find((pp) => pp.id === pid)?.villagers ?? 0);
}

export function armyCount(s: GameState, pid: string): number {
  return unitsOf(s, pid).filter((u) => u.type !== 'king' && u.type !== 'commander').length;
}

// ---------- map ----------

export function neighbors(s: GameState, x: number, y: number): Tile[] {
  const out: Tile[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const t = tileAt(s, x + dx, y + dy);
      if (t) out.push(t);
    }
  return out;
}

export function canEnter(s: GameState, u: Unit, t: Tile): boolean {
  const st = unitStats(s, u);
  if (st.naval) return !isLand(t) || (!!t.cityId && s.cities[t.cityId].owner === u.owner);
  return isLand(t);
}

function enemyAdjacent(s: GameState, u: Unit, x: number, y: number): boolean {
  return neighbors(s, x, y).some((t) => {
    const o = unitAt(s, t.x, t.y);
    return !!o && o.owner !== u.owner;
  });
}

/**
 * Reachable tiles (Polytopia-like): 8 directions, forest/mountain stop movement,
 * roads cost half, entering a tile next to an enemy stops (zone of control).
 */
export function reachable(s: GameState, u: Unit): Map<string, number> {
  const st = unitStats(s, u);
  const p = player(s, u.owner);
  const nomad = p.techs.includes('nomadMarch');
  const best = new Map<string, number>();
  const key = (x: number, y: number) => `${x},${y}`;
  best.set(key(u.x, u.y), st.move);
  const queue: [number, number, number][] = [[u.x, u.y, st.move]];
  while (queue.length) {
    queue.sort((a, b) => b[2] - a[2]);
    const [x, y, left] = queue.shift()!;
    const from = tileAt(s, x, y)!;
    for (const t of neighbors(s, x, y)) {
      if (!canEnter(s, u, t)) continue;
      const occ = unitAt(s, t.x, t.y);
      if (occ) continue;
      const roadish = (tt: Tile) => tt.road || !!tt.cityId || (nomad && tt.terrain === 'field' && !st.naval && (u.type === 'rider' || u.type === 'horseArcher'));
      let cost = roadish(from) && roadish(t) ? 0.5 : 1;
      let remain = left - cost;
      if (remain < 0) continue;
      if (!st.naval && (t.terrain === 'forest' || t.terrain === 'mountain') && !t.road) remain = 0;
      if (enemyAdjacent(s, u, t.x, t.y)) remain = 0;
      const k = key(t.x, t.y);
      if ((best.get(k) ?? -1) >= remain) continue;
      best.set(k, remain);
      if (remain > 0) queue.push([t.x, t.y, remain]);
    }
  }
  best.delete(key(u.x, u.y));
  return best;
}

// ---------- combat (Polytopia formula) ----------

const CAVALRY: UnitType[] = ['rider', 'horseArcher', 'qizilbash', 'boru', 'ghulam', 'kipchak', 'elephant', 'sakaArcher', 'cossack', 'conquistador', 'bargir', 'keshik'];
const MELEE_CAVALRY: UnitType[] = ['rider', 'qizilbash', 'boru', 'ghulam', 'kipchak', 'cossack', 'conquistador', 'bargir'];
const FOOT: UnitType[] = ['warrior', 'spearman', 'janissary', 'legionary', 'phalanx', 'guard', 'grenadier', 'samurai'];
const ARCHERS: UnitType[] = ['archer', 'horseArcher', 'sakaArcher', 'immortal', 'longbowman', 'chukonu', 'keshik'];
const PIKES: UnitType[] = ['spearman', 'janissary', 'phalanx', 'guard'];

function typeBonus(att: UnitType, def: UnitType): number {
  if (PIKES.includes(att) && CAVALRY.includes(def)) return 2;
  if (att === 'elephant' && MELEE_CAVALRY.includes(def)) return 1.5;
  if (MELEE_CAVALRY.includes(att) && ARCHERS.includes(def)) return 1.5;
  if (ARCHERS.includes(att) && FOOT.includes(def)) return def === 'legionary' ? 1 : 1.5; // legion shields (testudo)
  return 1;
}

function defenseBonus(s: GameState, d: Unit, attacker: Unit): number {
  const t = tileAt(s, d.x, d.y)!;
  let b = 1;
  if (t.cityId) {
    const c = s.cities[t.cityId];
    if (c.owner === d.owner) {
      const owner = player(s, d.owner);
      b = c.walls ? (owner.techs.includes('greatWall') ? 4 : 3) : 1.5;
      if (owner.techs.includes('hillForts')) b += 0.5;
    }
    if (attacker.type === 'catapult') b /= player(s, attacker.owner).techs.includes('shahiCannon') ? 3 : 2;
  } else if (t.terrain === 'mountain' || t.terrain === 'forest') b = 1.25;
  return Math.max(b, 0.5);
}

function decimalBonus(s: GameState, u: Unit): number {
  const p = player(s, u.owner);
  if (!p.techs.includes('decimalArmy')) return 0;
  const friends = neighbors(s, u.x, u.y).filter((t) => {
    const o = unitAt(s, t.x, t.y);
    return o && o.owner === u.owner;
  }).length;
  return friends >= 2 ? 1 : 0;
}

export interface CombatResult {
  damage: number;
  retaliation: number;
}

export function previewCombat(s: GameState, a: Unit, d: Unit): CombatResult {
  const as = unitStats(s, a);
  const ds = unitStats(s, d);
  const dTile = tileAt(s, d.x, d.y);
  const malazgird = CIVS[player(s, a.owner).civId].enemyLandAttack && !!dTile?.owner && dTile.owner !== a.owner ? 1 : 0;
  const kingHunt = CIVS[player(s, a.owner).civId].kingHunter && d.type === 'king' ? 2 : 0;
  const aAtk = (as.attack + decimalBonus(s, a) + malazgird + kingHunt) * typeBonus(a.type, d.type);
  const dDef = (ds.defense + decimalBonus(s, d)) * typeBonus(d.type, a.type);
  const aForce = aAtk * (a.hp / as.hp);
  const dForce = dDef * (d.hp / ds.hp) * defenseBonus(s, d, a);
  const total = aForce + dForce || 1;
  const damage = Math.max(1, Math.round((aForce / total) * aAtk * 4.5));
  const inRange = dist(a.x, a.y, d.x, d.y) <= ds.range;
  const retaliation = d.hp - damage > 0 && inRange ? Math.round((dForce / total) * dDef * 4.5) : 0;
  return { damage, retaliation };
}

// ---------- territory & cities ----------

export function claimTerritory(s: GameState, c: City): void {
  const r = c.level >= 3 ? 2 : 1;
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const t = tileAt(s, c.x + dx, c.y + dy);
      if (!t) continue;
      if (t.ownerCity && t.ownerCity !== c.id && s.cities[t.ownerCity]?.owner) continue; // already someone's
      t.owner = c.owner ?? undefined;
      t.ownerCity = c.id;
    }
}

/** Transfer a city and all its territory to a new owner */
export function setCityOwner(s: GameState, c: City, owner: string | null): void {
  c.owner = owner;
  c.isCapital = false;
  for (const t of s.tiles)
    if (t.ownerCity === c.id) {
      t.owner = owner ?? undefined;
      if (t.building) t.building.worked = false; // the old owner's villagers go home
    }
  claimTerritory(s, c);
}

export function strongestCity(s: GameState, pid: string): City | undefined {
  return citiesOf(s, pid).sort((a, b) => b.level - a.level || b.pop - a.pop)[0];
}

export function connectedToCapital(s: GameState, c: City): boolean {
  if (!c.owner) return false;
  const cap = citiesOf(s, c.owner).find((cc) => cc.isCapital);
  if (!cap || cap.id === c.id) return false;
  const seen = new Set<string>([`${c.x},${c.y}`]);
  const q: [number, number][] = [[c.x, c.y]];
  while (q.length) {
    const [x, y] = q.shift()!;
    if (x === cap.x && y === cap.y) return true;
    for (const t of neighbors(s, x, y)) {
      const k = `${t.x},${t.y}`;
      if (seen.has(k)) continue;
      if (!(t.road || t.cityId) || t.owner !== c.owner) continue;
      seen.add(k);
      q.push([t.x, t.y]);
    }
  }
  return false;
}

/** Villagers per city = level + 1. Each worked building produces every round. */
/** Population room one city gives */
export function cityRoom(c: City): number {
  return c.level * POP_PER_LEVEL;
}

export function cityBuildings(s: GameState, c: City): Tile[] {
  return s.tiles.filter((t) => t.ownerCity === c.id && t.building && isWorkplace(t.building.type));
}

export function workedCount(s: GameState, c: City): number {
  return cityBuildings(s, c).filter((t) => t.building!.worked).length;
}

/**
 * Villagers are one pool for the whole empire: you train them in cities,
 * and any free villager can work any building on your land.
 */
export function totalVillagers(s: GameState, pid: string): number {
  return s.players.find((p) => p.id === pid)?.villagers ?? 0;
}

export function workedBuildings(s: GameState, pid: string): Tile[] {
  return s.tiles.filter((t) => t.owner === pid && t.building?.worked && isWorkplace(t.building.type));
}

export function freeVillagers(s: GameState, pid: string): number {
  return totalVillagers(s, pid) - workedBuildings(s, pid).length;
}

/** What a building yields per round when a villager works it */
export function buildingYield(p: Player, type: BuildingType): Partial<Resources> {
  switch (type) {
    case 'hunter':
      return { food: 2 };
    case 'gatherer':
      return { food: 1 };
    case 'farm':
      return { food: 2 + (p.techs.includes('irrigation') ? 1 : 0) };
    case 'fishery':
      return { food: 2 };
    case 'lumber':
      return { wood: 2 };
    case 'quarry':
      return { stone: 2 };
    case 'goldmine':
      return { gold: 3 };
    default:
      return {};
  }
}

export interface Income {
  resources: Resources;
}

export function playerIncome(s: GameState, p: Player): Resources {
  const r: Resources = { food: 0, wood: 0, stone: 0, gold: 0 };
  if (p.rebellion > 0) return r;
  for (const c of citiesOf(s, p.id)) {
    r.gold += 1 + Math.floor(c.level / 2);
    if (hasTech(p.techs, p.civId, 'market')) r.gold += 1;
    if (p.techs.includes('registan')) r.gold += 1;
    if (connectedToCapital(s, c)) {
      if (p.techs.includes('silkRoad')) r.gold += 2;
      else if (hasTech(p.techs, p.civId, 'trade')) r.gold += 1;
      if (p.techs.includes('romanRoads')) r.gold += 1;
    }
    // only buildings with a villager produce anything
    for (const t of cityBuildings(s, c)) {
      const b = t.building!;
      if (!b.worked || b.growIn > 0) continue;
      const y = buildingYield(p, b.type);
      (Object.keys(y) as (keyof Resources)[]).forEach((k) => (r[k] += y[k] ?? 0));
    }
  }
  return r;
}

export function score(s: GameState, pid: string): number {
  const p = player(s, pid);
  const cs = citiesOf(s, pid);
  return (
    cs.length * 100 +
    cs.reduce((a, c) => a + c.level * 40, 0) +
    p.villagers * 5 +
    p.techs.length * 30 +
    unitsOf(s, pid).length * 10 +
    s.tiles.filter((t) => t.owner === pid).length * 5
  );
}
