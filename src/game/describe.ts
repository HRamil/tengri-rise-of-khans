import { CIVS, UNIT_NAMES } from './civs';
import { BUILDING_NAMES } from './rules';
import { ALL_TECHS } from './techs';
import type { GameEvent, GameState, Unit } from './types';

function unitLabel(u: Unit | undefined): string {
  if (!u) return 'vahid';
  return u.name ? `${u.name}` : UNIT_NAMES[u.type];
}

/** Human-readable (Azerbaijani) line for a replay event. `before` = state before the round. */
export function describeEvent(e: GameEvent, before: GameState, after: GameState): string {
  const pname = (id: string) => after.players.find((p) => p.id === id)?.name ?? before.players.find((p) => p.id === id)?.name ?? id;
  const inCargo = (st: GameState, id: string) => {
    for (const u of Object.values(st.units)) for (const c of u.cargo ?? []) if (c.id === id) return c;
    return undefined;
  };
  const findUnit = (id: string) => after.units[id] ?? before.units[id] ?? inCargo(after, id) ?? inCargo(before, id);
  const ruler = (id: string) => {
    const p = after.players.find((pp) => pp.id === id) ?? before.players.find((pp) => pp.id === id);
    const c = p ? CIVS[p.civId] : undefined;
    return c ? `${c.title} ${c.king}` : 'Hökmdar';
  };
  switch (e.kind) {
    case 'phase':
      return `▶ ${e.text}`;
    case 'move':
      return `${pname(e.playerId)}: ${unitLabel(findUnit(e.unitId))} hərəkət etdi`;
    case 'attack': {
      const a = unitLabel(findUnit(e.unitId));
      const d = unitLabel(findUnit(e.targetId));
      let t = `⚔️ ${pname(e.playerId)}: ${a} → ${d} (−${e.damage})`;
      if (e.killed) t += `, ${d} öldü`;
      else if (e.retaliation) t += `, cavab −${e.retaliation}`;
      if (e.attackerDied) t += `, ${a} həlak oldu`;
      return t;
    }
    case 'capture':
      return `🏳️ ${pname(e.playerId)} ${after.cities[e.cityId]?.name ?? 'kəndi'} tutdu`;
    case 'trainVillager':
      return `👨‍🌾 ${pname(e.playerId)}: yeni kəndli hazırlandı`;
    case 'train':
      return `${pname(e.playerId)}: ${unitLabel(findUnit(e.unitId))} hazırlandı`;
    case 'build':
      return `${pname(e.playerId)}: ${BUILDING_NAMES[e.building]} tikildi`;
    case 'assign':
      return `👨‍🌾 ${pname(e.playerId)}: kəndli ${e.on ? 'işə göndərildi' : 'geri çağırıldı'}`;
    case 'upgrade': {
      const b = after.tiles[e.y * after.width + e.x]?.building;
      return `⏫ ${pname(e.playerId)}: ${b ? BUILDING_NAMES[b.type] : 'bina'} ${e.level}-ci səviyyəyə yüksəldi`;
    }
    case 'research':
      return `📜 ${pname(e.playerId)}: ${ALL_TECHS[e.techId]?.name} öyrənildi`;
    case 'levelUp':
      return `⬆️ ${after.cities[e.cityId]?.name} ${e.level}-ci səviyyəyə çatdı`;
    case 'commander':
      return `🎖️ ${pname(e.playerId)}: sərkərdə ${e.name} ordaya qoşuldu`;
    case 'kingDied':
      return `👑💀 ${pname(e.playerId)}: ${ruler(e.playerId)} həlak oldu! İmperiyada üsyan başladı`;
    case 'kingReturns':
      return `👑 ${pname(e.playerId)}: ${ruler(e.playerId)} ${after.cities[e.cityId]?.name} şəhərinə qayıtdı`;
    case 'rebellion':
      return `🔥 ${pname(e.playerId)}: üsyan davam edir`;
    case 'eliminated':
      return e.by ? `☠️ ${pname(e.playerId)} məğlub oldu — onu ${pname(e.by)} yıxdı` : `☠️ ${pname(e.playerId)} məğlub oldu`;
    case 'embark':
      return `⛵ ${pname(e.playerId)}: ${unitLabel(findUnit(e.unitId))} gəmiyə mindi`;
    case 'disembark':
      return `⚓ ${pname(e.playerId)}: ${unitLabel(findUnit(e.unitId))} sahilə düşdü`;
    case 'offer':
      return `📨 ${pname(e.playerId)} → ${pname(e.to)}: təklif göndərildi`;
    case 'deal': {
      const what = e.treaty === 'peace' ? 'sülh təklifini' : e.treaty === 'alliance' ? 'ittifaq təklifini' : 'ticarət təklifini';
      return e.accepted
        ? `🤝 ${pname(e.playerId)} ${pname(e.from)}-in ${what} qəbul etdi (${e.text})`
        : `✋ ${pname(e.playerId)} ${pname(e.from)}-in ${what} rədd etdi`;
    }
    case 'war':
      return `⚔️ ${pname(e.playerId)} ${pname(e.target)}-ə müharibə elan etdi!`;
    case 'fail':
      return `✖ ${pname(e.playerId)}: ${e.text}`;
  }
}
