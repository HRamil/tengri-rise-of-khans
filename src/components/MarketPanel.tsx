import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CARAVAN_GOLD, CARAVAN_MAX, caravanLinks, exchangeRate } from '@/game/rules';
import type { GameState, Order, ResourceKind, Tile } from '@/game/types';
import { t } from '@/i18n';
import { Icon, type IconName } from './Icon';
import { Text } from './IText';
import { theme } from './theme';

const RES: ResourceKind[] = ['food', 'wood', 'stone', 'gold'];
const ICON: Record<ResourceKind, IconName> = { food: 'food', wood: 'wood', stone: 'stone', gold: 'gold' };

/** A market tile of mine: caravans it runs and the 3 → 1 exchange */
export function MarketPanel({ state, me, tile, onOrder }: { state: GameState; me: string; tile: Tile; onOrder: (o: Order) => void }) {
  const p = state.players.find((x) => x.id === me)!;
  const [give, setGive] = useState<ResourceKind>(() => RES.reduce((a, k) => (p.resources[k] > p.resources[a] ? k : a), 'food'));
  const [get, setGet] = useState<ResourceKind>(give === 'gold' ? 'wood' : 'gold');
  const partners = caravanLinks(state, me).get(`${tile.x},${tile.y}`) ?? [];
  const gold = CARAVAN_GOLD * Math.min(CARAVAN_MAX, partners.length);
  const can = give !== get && p.resources[give] >= exchangeRate(p);
  return (
    <View style={styles.box}>
      <View style={styles.caravan}>
        <Icon name="horse" size={22} />
        <Text style={styles.text}>
          {partners.length
            ? t('Karvan: yolla {n} bazara bağlıdır, hər tur +{g} qızıl', { n: partners.length, g: gold })
            : t('Karvan yoxdur: bu bazarı yol ilə başqa bazara (öz və ya müttəfiq) bağla, hər bağlantı +{g} qızıl', { g: CARAVAN_GOLD })}
        </Text>
      </View>
      <Text style={styles.label}>{t('Mübadilə: {n} ver → 1 al', { n: exchangeRate(p) })}</Text>
      <View style={styles.pickRow}>
        <Text style={styles.side}>{t('Ver')}</Text>
        {RES.map((k) => (
          <Pressable key={k} style={[styles.res, give === k && styles.resOn]} onPress={() => setGive(k)}>
            <Icon name={ICON[k]} size={20} />
            <Text style={styles.resN}>{p.resources[k]}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.pickRow}>
        <Text style={styles.side}>{t('Al')}</Text>
        {RES.map((k) => (
          <Pressable key={k} style={[styles.res, get === k && styles.resOnGet, k === give && styles.off]} disabled={k === give} onPress={() => setGet(k)}>
            <Icon name={ICON[k]} size={20} />
          </Pressable>
        ))}
      </View>
      <Pressable style={[styles.btn, !can && styles.off]} disabled={!can} onPress={() => onOrder({ kind: 'exchange', give, get })}>
        <Icon name={ICON[give]} size={18} />
        <Text style={styles.btnText}>{exchangeRate(p)}</Text>
        <Icon name="g-next" size={16} color={theme.onGold} />
        <Icon name={ICON[get]} size={18} />
        <Text style={styles.btnText}>1 · {t('Dəyiş')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 6, gap: 6 },
  caravan: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.bg, borderRadius: 12, padding: 8 },
  text: { color: theme.text, fontSize: 12, flex: 1, lineHeight: 17 },
  label: { color: theme.gold, fontSize: 13, fontWeight: '600', marginTop: 2 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  side: { color: theme.dim, fontSize: 12, width: 28 },
  res: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: theme.panel2, borderRadius: 10, paddingVertical: 5, paddingHorizontal: 8, borderWidth: 1.5, borderColor: 'transparent' },
  resOn: { borderColor: theme.gold },
  resOnGet: { borderColor: theme.turq },
  resN: { color: theme.text, fontSize: 12, fontWeight: '600' },
  off: { opacity: 0.35 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: theme.gold, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 3, borderBottomColor: theme.goldDeep },
  btnText: { color: theme.onGold, fontWeight: '700', fontSize: 14 },
});
