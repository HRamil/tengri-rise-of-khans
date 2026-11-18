import { ALL_TECHS, techCost } from './techs';
import {
  armyCount,
  buildingCost,
  unitCost,
  upgradeBlocker,
  upgradeCost,
  availableTechs,
  buildableHere,
  canAfford,
  citiesOf,
  dist,
  player,
  previewCombat,
  reachable,
  trainableUnits,
  freeVillagers,
  isWorkplace,
  popCap,
  population,
  unitStats,
  unitsOf,
  visibleTiles,
} from './rules';
import { applyOrder, clone } from './turn';
import type { GameEvent, GameState, Order, UnitType } from './types';

/**
 * Simple computer opponent. It plans against a private copy of the state and
 * keeps only orders that succeed there, so its plan is always self-consistent.
 */
export function planAI(state: GameState, pid: string): Order[] {
  const s = clone(state);
  for (const u of Object.values(s.units)) {
    u.startX = u.x;
    u.startY = u.y;
    u.moved = false;
    u.attacked = false;
  }
  const p = player(s, pid);
  if (!p.alive || p.rebellion > 0) return [];
  const orders: Order[] = [];
  const tryOrder = (o: Order) => {
    const ev: GameEvent[] = [];
    applyOrder(s, p, o, ev);
    if (!ev.some((e) => e.kind === 'fail')) orders.push(o);
  };

  // 1. research the cheapest useful tech
  const techs = availableTechs(p)
    .map((id) => ALL_TECHS[id])
    .sort((a, b) => a.tier - b.tier);
  for (const t of techs) {
    if (p.resources.gold - 2 >= techCost(t, citiesOf(s, pid).length, p.civId, p.techs)) {
      tryOrder({ kind: 'research', techId: t.id });
      break;
    }
  }

  // 2. build economy on own tiles
  for (const t of s.tiles) {
    if (t.owner !== pid) continue;
    for (const b of buildableHere(s, p, t)) {
      if (b === 'road' || b === 'walls' || b === 'port') continue;
      if (canAfford(p.resources, buildingCost(p, b))) tryOrder({ kind: 'build', x: t.x, y: t.y, building: b });
      break;
    }
  }

  // 2a. one port per coastal city once ships are known
  if (p.techs.includes('sailing'))
    for (const c of citiesOf(s, pid)) {
      if (s.tiles.some((t) => t.ownerCity === c.id && t.building?.type === 'port')) continue;
      const spot = s.tiles.find((t) => t.ownerCity === c.id && buildableHere(s, p, t).includes('port'));
      if (spot && canAfford(p.resources, buildingCost(p, 'port'))) tryOrder({ kind: 'build', x: spot.x, y: spot.y, building: 'port' });
    }

  // 2b. train villagers for idle buildings (keep food for a first soldier), then put them to work
  const idleCount = s.tiles.filter((t) => t.owner === pid && t.building && !t.building.worked && isWorkplace(t.building.type)).length;
  // the first villager always comes first: without one there is no income at all
  const reserve = armyCount(s, pid) < 2 && p.villagers > 0 ? 3 : 0;
  const home = citiesOf(s, pid)[0];
  for (let i = freeVillagers(s, pid); i < idleCount && home; i++) {
    if (population(s, pid) >= popCap(s, pid) || p.resources.food - 2 < reserve) break;
    tryOrder({ kind: 'trainVillager', cityId: home.id });
  }
  for (const c of citiesOf(s, pid)) {
    const idle = s.tiles.filter((t) => t.ownerCity === c.id && t.building && !t.building.worked && isWorkplace(t.building.type));
    for (const t of idle) tryOrder({ kind: 'assign', x: t.x, y: t.y, on: true });
  }

  // 2c. raise worked buildings when the tech is known and there is something to spare
  for (const t of s.tiles) {
    if (t.owner !== pid || !t.building?.worked || upgradeBlocker(p, t)) continue;
    const cost = upgradeCost(p, t);
    if (cost && canAfford(p.resources, cost)) tryOrder({ kind: 'upgrade', x: t.x, y: t.y });
  }

  // 3. units: capture, attack, advance (the AI only knows what it has seen)
  const seen = (x: number, y: number) => p.explored[y * s.width + x] === 1;
  for (const u of unitsOf(s, pid)) {
    const vis = visibleTiles(s, pid);
    if (u.fresh) continue;
    const st = unitStats(s, u);
    const here = s.tiles[u.y * s.width + u.x];
    if (here.cityId && s.cities[here.cityId].owner !== pid) {
      tryOrder({ kind: 'capture', unitId: u.id });
      continue;
    }
    const enemies = Object.values(s.units).filter((e) => e.owner !== pid && vis.has(e.y * s.width + e.x));
    const inRange = enemies
      .filter((e) => dist(u.x, u.y, e.x, e.y) <= st.range)
      .sort((a, b) => previewCombat(s, u, b).damage - b.hp - (previewCombat(s, u, a).damage - a.hp));
    if (inRange.length) {
      const target = inRange[0];
      const c = previewCombat(s, u, target);
      if (c.damage >= target.hp || c.retaliation < u.hp - 2) {
        tryOrder({ kind: 'attack', unitId: u.id, targetId: target.id });
        continue;
      }
    }
    if (u.type === 'king') {
      // the king guards the capital but steps off the city tile so it can train units
      if (here.cityId) {
        const step = [...reachable(s, u).keys()].map((k) => k.split(',').map(Number)).find(([x, y]) => dist(x, y, u.x, u.y) === 1);
        if (step) tryOrder({ kind: 'move', unitId: u.id, x: step[0], y: step[1] });
      }
      continue;
    }
    const goals: { x: number; y: number }[] = Object.values(s.cities).filter((c) => c.owner !== pid && seen(c.x, c.y));
    if (!goals.length) {
      // nothing known yet: explore towards the nearest unexplored land
      const fog = s.tiles.filter((t) => !seen(t.x, t.y) && t.terrain !== 'ocean');
      if (!fog.length) continue;
      goals.push(fog.sort((a, b) => dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, b.x, b.y))[0]);
    }
    const goal = goals.sort((a, b) => dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, b.x, b.y))[0];
    let best: [number, number] | undefined;
    let bd = dist(u.x, u.y, goal.x, goal.y);
    for (const k of reachable(s, u).keys()) {
      const [x, y] = k.split(',').map(Number);
      const d = dist(x, y, goal.x, goal.y);
      if (d < bd) {
        bd = d;
        best = [x, y];
      }
    }
    if (best) tryOrder({ kind: 'move', unitId: u.id, x: best[0], y: best[1] });
  }

  // 4. train an army
  // early on, cheap and fast units grab villages; later the elite units fight
  const expanding = citiesOf(s, pid).length < 4 && Object.values(s.cities).some((c) => c.owner === null && p.explored[c.y * s.width + c.x]);
  const pref: UnitType[] = expanding
    ? ['bargir', 'kipchak', 'keshik', 'cossack', 'sakaArcher', 'rider', 'horseArcher', 'warrior', 'archer', 'spearman']
    : ['samurai', 'grenadier', 'conquistador', 'keshik', 'cossack', 'longbowman', 'chukonu', 'legionary', 'guard', 'phalanx', 'immortal', 'sakaArcher', 'boru', 'ghulam', 'elephant', 'kipchak', 'qizilbash', 'janissary', 'horseArcher', 'rider', 'archer', 'catapult', 'spearman', 'warrior'];
  for (const c of citiesOf(s, pid)) {
    if (population(s, pid) >= popCap(s, pid)) break;
    const can = trainableUnits(s, p, c);
    const pick = pref.find((t) => can.includes(t) && canAfford(p.resources, unitCost(p, t)));
    if (pick) tryOrder({ kind: 'train', cityId: c.id, unitType: pick });
  }
  return orders;
}
