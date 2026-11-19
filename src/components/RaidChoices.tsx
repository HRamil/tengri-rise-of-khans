import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/IText';

import { buildingHp, buildingMaxHp, raidDamage, raidTargets, tileAt, unitStats, type RaidTarget } from '@/game/rules';
import type { BuildingType, GameState, Order, Unit } from '@/game/types';
import { t } from '@/i18n';
import { theme } from './theme';

/** Button text for each raid: melee burns / tears down, archers and siege shoot */
export function raidLabel(type: BuildingType, target: RaidTarget, ranged: boolean): string {
  if (target === 'villager') return ranged ? '🏹 ' + t('Kəndlini vur') : '🗡️ ' + t('Kəndlini öldür');
  if (ranged) {
    switch (type) {
      case 'farm':
        return '🏹 ' + t('Tarlanı vur');
      case 'gatherer':
        return '🏹 ' + t('Bağı vur');
      case 'hunter':
        return '🏹 ' + t('Ovçu daxmasını vur');
      case 'lumber':
        return '🏹 ' + t('Odunçunu vur');
      case 'quarry':
        return '🏹 ' + t('Daş ocağını vur');
      case 'goldmine':
        return '🏹 ' + t('Mədəni vur');
      default:
        return '🏹 ' + t('Balıqçılığı vur');
    }
  }
  switch (type) {
    case 'farm':
      return '🔥 ' + t('Tarlanı yandır');
    case 'gatherer':
      return '🔥 ' + t('Bağı yandır');
    case 'hunter':
      return '🔥 ' + t('Ovçu daxmasını yandır');
    case 'lumber':
      return '🔥 ' + t('Odunçunu yandır');
    case 'quarry':
      return '💥 ' + t('Daş ocağını dağıt');
    case 'goldmine':
      return '💥 ' + t('Mədəni dağıt');
    default:
      return '💥 ' + t('Balıqçılığı dağıt');
  }
}

/** Health bar of a building (shown once it has been hit) */
export function BuildingHpBar({ hp, max, width = 120 }: { hp: number; max: number; width?: number }) {
  const f = Math.max(0, Math.min(1, hp / max));
  return (
    <View style={[styles.bar, { width }]}>
      <View style={[styles.fill, { width: `${f * 100}%`, backgroundColor: f > 0.5 ? '#6ab04c' : f > 0.25 ? '#f0b429' : '#e74c3c' }]} />
    </View>
  );
}

/** The raid choices this unit has on that tile, as buttons. Nothing when there are none. */
export function RaidButtons({ state, unit, x, y, onOrder }: { state: GameState; unit: Unit; x: number; y: number; onOrder: (o: Order) => void }) {
  const opts = unit.attacked || unit.fresh ? [] : raidTargets(state, unit, x, y);
  const b = tileAt(state, x, y)?.building;
  if (!opts.length || !b) return null;
  const ranged = unitStats(state, unit).range >= 2;
  const hp = buildingHp(b);
  const max = buildingMaxHp(b);
  const dmg = raidDamage(state, unit, b);
  return (
    <View style={styles.box}>
      <View style={styles.hpRow}>
        <Text style={styles.hpText}>
          ❤️ {hp}/{max}
        </Text>
        <BuildingHpBar hp={hp} max={max} width={90} />
      </View>
      <View style={styles.row}>
        {opts.map((o) => (
          <Pressable key={o} style={[styles.btn, o === 'villager' && styles.btnDanger]} onPress={() => onOrder({ kind: 'raid', unitId: unit.id, x, y, target: o })}>
            <Text style={styles.btnText}>{raidLabel(b.type, o, ranged)}</Text>
            <Text style={styles.sub}>
              {o === 'villager' ? t('rəqib bir kəndli itirir') : dmg >= hp ? t('tam dağılacaq') : `−${dmg} ❤️`}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 6, gap: 4 },
  hpRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hpText: { color: theme.text, fontSize: 13, fontWeight: '600' },
  bar: { height: 7, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.55)', padding: 1, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  btn: { backgroundColor: '#4a2a2a', borderWidth: 1, borderColor: '#d06a3a', paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12 },
  btnDanger: { backgroundColor: '#4a1f2e', borderColor: theme.danger },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  sub: { color: '#f2c9a8', fontSize: 11, fontWeight: '500', marginTop: 2 },
});
