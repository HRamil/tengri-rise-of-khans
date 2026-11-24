import { memo, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { isBot } from '@/game/order';
import type { GameState, Player } from '@/game/types';
import { t } from '@/i18n';
import { civShort, playerName } from '@/i18n/data';

import { Icon } from './Icon';
import { Text } from './IText';
import { KingPortrait } from './KingPortrait';
import { Sheet } from './Sheet';
import { fonts, theme } from './theme';

/** The fixed order, with knocked-out rulers at the end (they keep their roll for the list) */
function ordered(s: GameState): { p: Player; place?: number }[] {
  const ids = s.turnOrder ?? s.players.map((p) => p.id);
  const live = ids.map((id) => s.players.find((p) => p.id === id)).filter((p): p is Player => !!p && p.alive);
  for (const p of s.players) if (p.alive && !live.includes(p)) live.push(p);
  const out: { p: Player; place?: number }[] = live.map((p, i) => ({ p, place: i + 1 }));
  for (const p of s.players) if (!p.alive) out.push({ p });
  return out;
}

const statusOf = (p: Player) =>
  !p.alive ? '☠️ ' + t('məğlub') : p.controlledBy === 'bot' ? '🤖 ' + t('bot idarə edir') : p.rebellion > 0 ? t('üsyanda') : t('oynayır');

/** Name column: people by their name, computer rivals as "Kompüter" */
const whoOf = (p: Player) => (p.isAI ? t('Kompüter') : playerName(p));

// ---------- a drawn number ----------

/** The number a ruler drew, in a gold coin; `undefined` = not drawn yet (an empty, dashed coin) */
export const LotChip = memo(function LotChip({ value, size = 28, on }: { value?: number; size?: number; on?: boolean }) {
  return (
    <View style={[styles.chip, { width: size, height: size, borderRadius: size / 2 }, value === undefined && styles.chipEmpty, on && styles.chipOn]}>
      <Text style={[styles.chipText, { fontSize: size * 0.5, lineHeight: size * 0.62 }, value === undefined && { color: theme.dim }]}>{value ?? '?'}</Text>
    </View>
  );
});

// ---------- the panel on the right of the map ----------

/**
 * Small portraits down the right side of the map, in turn order.
 * `current` gets the gold frame; a computer-played seat shows a bot badge.
 * `room` = height available (px), so a long list folds into "+N" on small screens.
 */
export function TurnOrderRail({ state, current, me, room, onPress }: { state: GameState; current?: string; me: string; room: number; onPress: () => void }) {
  const list = ordered(state).filter((x) => x.p.alive);
  const size = list.length > 5 ? 28 : 32;
  const fit = Math.max(2, Math.floor((room - 8) / (size + 6)));
  const shown = list.length > fit ? list.slice(0, fit - 1) : list;
  const extra = list.length - shown.length;
  return (
    <Pressable style={styles.rail} onPress={onPress} accessibilityLabel={t('Oyun sırası')} hitSlop={6}>
      {shown.map(({ p, place }) => {
        const on = p.id === current;
        return (
          <View key={p.id} style={[styles.railItem, { width: size + 4, height: size + 4, borderRadius: (size + 4) / 2, borderColor: on ? theme.gold : p.id === me ? theme.turq : 'transparent' }, on && styles.railOn]}>
            <View style={[styles.railFace, { width: size, height: size, borderRadius: size / 2, backgroundColor: p.color }]}>
              <KingPortrait civ={p.civId} size={size} />
            </View>
            <Text style={styles.railPlace}>{place}</Text>
            {isBot(p) && !p.isAI ? <Text style={styles.railBot}>🤖</Text> : null}
          </View>
        );
      })}
      {extra > 0 ? <Text style={styles.railMore}>+{extra}</Text> : null}
    </Pressable>
  );
}

/** The whole order: place, nation, player, the opening die, status */
export function TurnOrderSheet({ visible, onClose, state, current, me, waiting }: { visible: boolean; onClose: () => void; state: GameState; current?: string; me: string; waiting?: string[] }) {
  const rows = ordered(state);
  const small = rows.length > 8;
  return (
    <Sheet visible={visible} onClose={onClose} animation="fade">
      <View style={[styles.box, { maxHeight: '100%' }]}>
        <View style={styles.head}>
          <Text style={styles.title}>{t('Oyun sırası')}</Text>
          <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityLabel={t('Bağla')}>
            <Icon name="g-close" size={20} color={theme.text} />
          </Pressable>
        </View>
        <Text style={styles.hint}>{t('Sıra oyunun əvvəlində püşklə (1–{n}) təyin olundu və oyunun sonuna qədər dəyişmir.', { n: state.players.length })}</Text>
        <ScrollView style={{ flexGrow: 0 }} showsVerticalScrollIndicator={false}>
          {rows.map(({ p, place }) => {
            const on = p.id === current;
            return (
              <View key={p.id} style={[styles.row, small && styles.rowSmall, on && styles.rowOn, !p.alive && { opacity: 0.55 }]}>
                <Text style={styles.place}>{place ?? '–'}</Text>
                <View style={[styles.face, small && styles.faceSmall, { backgroundColor: p.color, borderColor: on ? theme.gold : 'transparent' }]}>
                  <KingPortrait civ={p.civId} size={small ? 26 : 34} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.civ, small && { fontSize: 14 }]} numberOfLines={1}>
                    {civShort(p.civId)}
                    {p.id === me && p.name !== 'Sən' ? <Text style={styles.you}> · {t('Sən')}</Text> : null}
                  </Text>
                  <Text style={styles.who} numberOfLines={1}>
                    {whoOf(p)} · {statusOf(p)}
                    {waiting?.includes(p.name) && p.alive && !isBot(p) ? ' · ⏳' : ''}
                  </Text>
                </View>
                <LotChip value={state.turnDraw?.[p.id]} size={small ? 24 : 28} />
              </View>
            );
          })}
        </ScrollView>
      </View>
    </Sheet>
  );
}

// ---------- the opening draw ----------

/** How long the drum spins for one ruler: the whole draw takes about 5–9 s, whatever the number of players */
const perRuler = (n: number) => Math.max(420, Math.min(1100, 6000 / Math.max(1, n)));

/**
 * Shown once when a game starts. A number drum in the middle spins through 1…N for each
 * ruler in turn and stops on the number they drew; that number is marked next to them.
 * At the end the list lines up by number. "Ötür" skips straight to the result.
 * Mount it only while it is shown: every mount draws once.
 */
export function OrderDraw({ state, me, onDone }: { state: GameState; me: string; onDone: () => void }) {
  const n = state.players.length;
  const ids = useMemo(() => state.players.map((p) => p.id), [state.players]);
  const drawn = useMemo(() => {
    const order = state.turnOrder ?? ids;
    return Object.fromEntries(ids.map((id) => [id, state.turnDraw?.[id] ?? order.indexOf(id) + 1]));
  }, [state.turnDraw, state.turnOrder, ids]);

  const [cur, setCur] = useState(-1);
  const [shown, setShown] = useState<number | null>(null);
  const [got, setGot] = useState<Record<string, number>>({});
  const [done, setDone] = useState(false);
  const [slide] = useState(() => new Animated.Value(1));
  const [pop] = useState(() => new Animated.Value(1));
  const [timers] = useState(() => ({ list: [] as ReturnType<typeof setTimeout>[] }));

  useEffect(() => {
    const later = (ms: number, f: () => void) => timers.list.push(setTimeout(f, ms));
    const per = perRuler(ids.length);
    const tick = (ms: number) => {
      slide.setValue(0);
      Animated.timing(slide, { toValue: 1, duration: Math.min(110, ms), easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    };
    const taken = new Set<number>();
    let at = 350;
    ids.forEach((id, k) => {
      const final = drawn[id];
      const free = ids.map((_, i) => i + 1).filter((x) => !taken.has(x));
      later(at, () => setCur(k));
      // the numbers flick past, slowing down…
      let gap = 45;
      let spent = 0;
      while (spent + gap < per * 0.7) {
        spent += gap;
        const x = free.length > 1 ? free[Math.floor(Math.random() * free.length)] : final;
        const g = gap;
        later(at + spent, () => {
          setShown(x);
          tick(g);
        });
        gap *= 1.16;
      }
      // …and stop on the ruler's number
      spent += gap;
      later(at + spent, () => {
        setShown(final);
        tick(gap);
        pop.setValue(1.18);
        Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: true }).start();
        setGot((g) => ({ ...g, [id]: final }));
      });
      taken.add(final);
      at += spent + per * 0.35;
    });
    later(at, () => {
      setCur(-1);
      setDone(true);
    });
    const list = timers.list;
    return () => list.forEach(clearTimeout);
  }, [ids, drawn, slide, pop, timers]);

  const skip = () => {
    timers.list.forEach(clearTimeout);
    setGot(drawn);
    setCur(-1);
    setDone(true);
  };

  const drawer = cur >= 0 ? state.players[cur] : undefined;
  // while drawing: the players as listed; at the end: lined up by number
  const list = done ? [...state.players].sort((a, b) => drawn[a.id] - drawn[b.id]) : state.players;
  const two = n > 6;
  const small = n > 8;
  const cols = two ? [list.slice(0, Math.ceil(n / 2)), list.slice(Math.ceil(n / 2))] : [list];
  const drum = small ? 64 : 84;

  return (
    <Sheet visible onClose={done ? onDone : skip} animation="fade">
      <View style={[styles.box, { maxHeight: '100%' }]}>
        <Text style={[styles.title, { textAlign: 'center', flex: 0 }]}>{t('Sıra püşklə təyin olunur')}</Text>
        <Text style={[styles.hint, { textAlign: 'center' }]}>
          {done ? t('Hər kəs öz sırasını bildi. Bu sıra oyunun sonuna qədər qalır.') : t('Hər hökmdar 1-dən {n}-ə qədər bir rəqəm çəkir. 1 birinci oynayır.', { n })}
        </Text>

        <View style={styles.stage}>
          <Text style={styles.stageWho} numberOfLines={1}>
            {drawer ? t('{name} çəkir…', { name: civShort(drawer.civId) }) : done ? t('Püşk bitdi') : ' '}
          </Text>
          <Animated.View style={[styles.drum, { width: drum, height: drum, borderRadius: drum / 2, borderColor: drawer?.color ?? theme.gold, transform: [{ scale: pop }] }]}>
            <Animated.Text
              style={[
                styles.drumNum,
                { fontSize: drum * 0.55, lineHeight: drum * 0.7 },
                { opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }), transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [-drum * 0.3, 0] }) }] },
              ]}
            >
              {done ? '✓' : (shown ?? '?')}
            </Animated.Text>
          </Animated.View>
        </View>

        <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} showsVerticalScrollIndicator={false}>
          <View style={styles.cols}>
            {cols.map((col, c) => (
              <View key={c} style={{ flex: 1, gap: small ? 2 : 4 }}>
                {col.map((p) => {
                  const on = drawer?.id === p.id;
                  const mine = p.id === me;
                  return (
                    <View key={p.id} style={[styles.cell, small && styles.cellSmall, on && styles.rowOn, mine && !on && styles.cellMine]}>
                      <View style={[styles.face, small && styles.faceSmall, { backgroundColor: p.color, borderColor: 'transparent' }]}>
                        <KingPortrait civ={p.civId} size={small ? 26 : 34} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.civ, two && { fontSize: 13 }]} numberOfLines={1}>
                          {civShort(p.civId)}
                        </Text>
                        <Text style={[styles.who, two && { fontSize: 11 }]} numberOfLines={1}>
                          {mine ? t('Sən') : whoOf(p)}
                        </Text>
                      </View>
                      <LotChip value={got[p.id]} size={small ? 24 : 28} on={on && got[p.id] !== undefined} />
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>

        <Pressable style={styles.go} onPress={done ? onDone : skip}>
          <Text style={styles.goText}>{done ? t('Oyuna başla') : t('Ötür')}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  chip: { backgroundColor: theme.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: theme.goldDeep },
  chipEmpty: { backgroundColor: 'transparent', borderStyle: 'dashed', borderColor: theme.dim },
  chipOn: { borderColor: '#fff', transform: [{ scale: 1.12 }] },
  chipText: { color: theme.onGold, fontFamily: fonts.titleHeavy, textAlign: 'center' },
  stage: { alignItems: 'center', gap: 12, marginVertical: 6 },
  stageWho: { color: theme.text, fontSize: 14, fontWeight: '600' },
  drum: { backgroundColor: theme.bg, borderWidth: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', shadowColor: theme.gold, shadowOpacity: 0.6, shadowRadius: 10, elevation: 6 },
  drumNum: { color: theme.gold, fontFamily: fonts.titleHeavy, textAlign: 'center' },
  cols: { flexDirection: 'row', gap: 6 },
  cell: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 5, borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  cellSmall: { paddingVertical: 2 },
  cellMine: { borderColor: theme.turqDeep },
  rowSmall: { paddingVertical: 2 },
  faceSmall: { width: 30, height: 30, borderRadius: 15 },
  rail: { position: 'absolute', right: 10, top: 160, alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 2, backgroundColor: 'rgba(18,23,51,0.72)', borderRadius: 22, borderWidth: 1, borderColor: theme.line },
  railItem: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  railOn: { shadowColor: theme.gold, shadowOpacity: 0.8, shadowRadius: 6, elevation: 4 },
  railFace: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  railPlace: { position: 'absolute', left: -4, top: -4, minWidth: 15, height: 15, borderRadius: 8, overflow: 'hidden', backgroundColor: theme.panel, color: theme.gold, fontSize: 9, fontWeight: '800', textAlign: 'center', lineHeight: 15 },
  railBot: { position: 'absolute', right: -5, bottom: -5, fontSize: 12 },
  railMore: { color: theme.dim, fontSize: 11, fontWeight: '700', paddingBottom: 2 },
  box: { backgroundColor: theme.panel, borderRadius: 18, borderWidth: 1, borderColor: theme.line, padding: 14, gap: 6, maxWidth: 440, width: '100%', alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: theme.gold, fontSize: 22, fontFamily: fonts.title, flex: 1 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.panel2 },
  hint: { color: theme.dim, fontSize: 12, lineHeight: 17, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingHorizontal: 6, borderRadius: 12, borderWidth: 1, borderColor: 'transparent' },
  rowOn: { borderColor: theme.gold, backgroundColor: 'rgba(233,185,73,0.08)' },
  place: { color: theme.gold, fontSize: 16, fontFamily: fonts.title, width: 18, textAlign: 'center' },
  face: { width: 38, height: 38, borderRadius: 19, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  civ: { color: theme.text, fontSize: 15, fontWeight: '700' },
  you: { color: theme.turq, fontSize: 13, fontWeight: '600' },
  who: { color: theme.dim, fontSize: 12 },
  go: { marginTop: 8, backgroundColor: theme.gold, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  goText: { color: theme.onGold, fontSize: 16, fontWeight: '800' },
});
