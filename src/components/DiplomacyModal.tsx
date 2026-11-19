import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { RES_ICON, dealEmpty, relation, treatyAge } from '@/game/diplomacy';
import { t, useLang } from '@/i18n';
import { civKing, civShort, civTitle, dealTextT, playerName } from '@/i18n/data';
import { Sheet } from './Sheet';
import { hasMet, score } from '@/game/rules';
import type { Deal, GameState, Order, Resources, Treaty } from '@/game/types';
import { KingPortrait } from './KingPortrait';
import { theme } from './theme';
import { OfferIcon, offerKind } from './OfferIcon';

const treatyText = (r: Treaty) => (r === 'war' ? '⚔️ ' + t('Müharibə') : r === 'peace' ? '🕊️ ' + t('Sülh') : '🤝 ' + t('İttifaq'));
const RES: (keyof Resources)[] = ['food', 'wood', 'stone', 'gold'];

/** + / − counter for one resource */
function Stepper({ k, value, max, onChange }: { k: keyof Resources; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable hitSlop={6} style={styles.stepBtn} onPress={() => onChange(Math.max(0, value - 1))}>
        <Text style={styles.stepText}>−</Text>
      </Pressable>
      <Text style={styles.stepVal}>
        {RES_ICON[k]}
        {value}
      </Text>
      <Pressable hitSlop={6} style={styles.stepBtn} onPress={() => onChange(Math.min(max, value + 1))} onLongPress={() => onChange(Math.min(max, value + 5))}>
        <Text style={styles.stepText}>＋</Text>
      </Pressable>
    </View>
  );
}

/**
 * Diplomacy: relations with everyone you've met, offers waiting for your answer,
 * and a builder for trades (resources and cities) and treaties.
 */
export function DiplomacyModal({
  visible,
  onClose,
  state,
  me,
  addOrder,
}: {
  visible: boolean;
  onClose: () => void;
  state: GameState;
  me: string;
  addOrder: (o: Order) => void;
}) {
  useLang();
  const [target, setTarget] = useState<string | null>(null);
  const [give, setGive] = useState<Deal>({});
  const [want, setWant] = useState<Deal>({});
  const mine = state.players.find((p) => p.id === me);
  if (!mine) return null;
  const incoming = (state.diplomacy?.offers ?? []).filter((o) => o.to === me);
  const outgoing = (state.diplomacy?.offers ?? []).filter((o) => o.from === me);
  const others = state.players.filter((p) => p.id !== me && (hasMet(state, me, p.id) || !p.alive));
  const tg = target ? state.players.find((p) => p.id === target) : undefined;
  const rel = tg ? relation(state, me, tg.id) : 'war';

  const reset = () => {
    setGive({});
    setWant({});
  };
  const send = (treaty?: 'peace' | 'alliance') => {
    if (!tg) return;
    addOrder({ kind: 'offer', to: tg.id, give, want, treaty });
    reset();
  };
  const toggleCity = (side: 'give' | 'want', id: string) => {
    const set = side === 'give' ? setGive : setWant;
    set((d) => {
      const has = d.cities?.includes(id);
      return { ...d, cities: has ? d.cities!.filter((c) => c !== id) : [...(d.cities ?? []), id] };
    });
  };
  const myCities = Object.values(state.cities).filter((c) => c.owner === me && !c.isCapital);
  const theirCities = tg
    ? Object.values(state.cities).filter((c) => c.owner === tg.id && !c.isCapital && mine.explored[c.y * state.width + c.x])
    : [];
  const emptyDeal = dealEmpty(give) && dealEmpty(want);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ flexShrink: 1 }}>
        <View style={styles.box}>
          <View style={styles.titleRow}>
            <OfferIcon kind="ferman" size={26} />
            <Text style={styles.title}>{t('Diplomatiya')}</Text>
          </View>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingBottom: 8 }}>
            {incoming.length ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('Sənə gələn təkliflər')}</Text>
                {incoming.map((o) => {
                  const from = state.players.find((p) => p.id === o.from)!;
                  return (
                    <View key={o.id} style={[styles.offer, { borderColor: from.color }]}>
                      <View style={styles.offerHead}>
                        <View style={styles.offerBadge}>
                          <OfferIcon kind={offerKind(o.treaty)} size={24} />
                        </View>
                        <Text style={[styles.offerText, { flex: 1 }]}>
                          {o.treaty === 'peace' ? t('Sülh təklifi') : o.treaty === 'alliance' ? t('İttifaq təklifi') : t('Ticarət təklifi')} —{' '}
                          <Text style={{ color: from.color, fontWeight: '900' }}>
                            {civTitle(from.civId)} {civKing(from.civId)}
                          </Text>
                        </Text>
                      </View>
                      {!dealEmpty(o.give) ? <Text style={styles.small}>{t('Sənə verir:')} {dealTextT(o.give, state)}</Text> : null}
                      {!dealEmpty(o.want) ? <Text style={styles.small}>{t('Səndən istəyir:')} {dealTextT(o.want, state)}</Text> : null}
                      <View style={styles.row}>
                        <Pressable style={[styles.btn, styles.yes]} onPress={() => addOrder({ kind: 'respond', offerId: o.id, accept: true })}>
                          <Text style={styles.btnTextDark}>✓ {t('Qəbul et')}</Text>
                        </Pressable>
                        <Pressable style={styles.btn} onPress={() => addOrder({ kind: 'respond', offerId: o.id, accept: false })}>
                          <Text style={styles.btnText}>✕ {t('Rədd et')}</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
                <Text style={styles.hint}>{t('Cavabın tur bitəndə yerinə yetirilir.')}</Text>
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>{t('Xalqlar')}</Text>
            {others.length === 0 ? <Text style={styles.hint}>{t('Hələ heç bir xalqla qarşılaşmamısan. Kəşf et!')}</Text> : null}
            {others.map((p) => {
              const r = relation(state, me, p.id);
              const on = p.id === target;
              return (
                <Pressable
                  key={p.id}
                  disabled={!p.alive}
                  style={[styles.civ, on && { borderColor: p.color, backgroundColor: theme.panel2 }, !p.alive && { opacity: 0.45 }]}
                  onPress={() => {
                    setTarget(on ? null : p.id);
                    reset();
                  }}
                >
                  <View style={[styles.face, { backgroundColor: p.color }]}>
                    <KingPortrait civ={p.civId} size={36} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.civName} numberOfLines={1}>
                      {civShort(p.civId)} · {civKing(p.civId)}{p.isAI ? '' : ` (${playerName(p)})`}
                    </Text>
                    <Text style={styles.small}>
                      {p.alive
                        ? `${treatyText(r)}${r !== 'war' ? ` (${t('{n} tur', { n: treatyAge(state, me, p.id) })})` : ''} · ${t('{n} xal', { n: score(state, p.id) })}`
                        : '☠️ ' + t('Məğlub olub')}
                    </Text>
                  </View>
                  {p.alive ? <Text style={styles.chev}>{on ? '▾' : '▸'}</Text> : null}
                </Pressable>
              );
            })}

            {tg && tg.alive ? (
              <View style={[styles.section, { borderColor: tg.color }]}>
                <Text style={styles.sectionTitle}>
                  {civShort(tg.civId)}: {treatyText(rel)}
                </Text>
                <View style={styles.row}>
                  {rel === 'war' ? (
                    <Pressable style={[styles.btn, styles.peace]} onPress={() => send('peace')}>
                      <Text style={styles.btnTextDark}>🕊️ {t('Sülh təklif et')}{emptyDeal ? '' : ' ' + t('(+ aşağıdakı)')}</Text>
                    </Pressable>
                  ) : null}
                  {rel === 'peace' ? (
                    <Pressable style={[styles.btn, styles.peace]} onPress={() => send('alliance')}>
                      <Text style={styles.btnTextDark}>🤝 {t('İttifaq təklif et')}</Text>
                    </Pressable>
                  ) : null}
                  {rel !== 'war' ? (
                    <Pressable style={[styles.btn, styles.war]} onPress={() => addOrder({ kind: 'declareWar', target: tg.id })}>
                      <Text style={styles.btnText}>⚔️ {rel === 'alliance' ? t('İttifaqı poz, müharibə') : t('Müharibə elan et')}</Text>
                    </Pressable>
                  ) : null}
                </View>
                <Text style={styles.hint}>
                  {t('Sülhdə bir-birinizə hücum edə və şəhər tuta bilməzsiniz. Müttəfiqlər həm də bir-birinin gördüyünü görür və birlikdə qalib gəlir.')}
                </Text>

                <Text style={styles.sub}>⚖️ {t('Ticarət — sən verirsən')}</Text>
                <View style={styles.steps}>
                  {RES.map((k) => (
                    <Stepper key={k} k={k} value={give[k] ?? 0} max={mine.resources[k]} onChange={(n) => setGive((d) => ({ ...d, [k]: n }))} />
                  ))}
                </View>
                {myCities.length ? (
                  <View style={styles.row}>
                    {myCities.map((c) => (
                      <Pressable key={c.id} style={[styles.chip, give.cities?.includes(c.id) && styles.chipOn]} onPress={() => toggleCity('give', c.id)}>
                        <Text style={styles.chipText}>🏠 {c.name}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                <Text style={styles.sub}>{t('Sən istəyirsən')}</Text>
                <View style={styles.steps}>
                  {RES.map((k) => (
                    <Stepper key={k} k={k} value={want[k] ?? 0} max={999} onChange={(n) => setWant((d) => ({ ...d, [k]: n }))} />
                  ))}
                </View>
                {theirCities.length ? (
                  <View style={styles.row}>
                    {theirCities.map((c) => (
                      <Pressable key={c.id} style={[styles.chip, want.cities?.includes(c.id) && styles.chipOn]} onPress={() => toggleCity('want', c.id)}>
                        <Text style={styles.chipText}>🏠 {c.name}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                <Text style={styles.hint}>{t('Torpaq = şəhər və onun ərazisi. Paytaxtı vermək olmaz.')}</Text>
                <Pressable style={[styles.btn, styles.yes, emptyDeal && { opacity: 0.4 }]} disabled={emptyDeal} onPress={() => send()}>
                  <Text style={styles.btnTextDark}>📨 {t('Ticarət təklifi göndər')}</Text>
                </Pressable>
              </View>
            ) : null}

            {outgoing.length ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('Göndərdiyin təkliflər')}</Text>
                {outgoing.map((o) => {
                  const to = state.players.find((p) => p.id === o.to);
                  const bits = [
                    !dealEmpty(o.give) ? `${t('verirsən:')} ${dealTextT(o.give, state)}` : '',
                    !dealEmpty(o.want) ? `${t('istəyirsən:')} ${dealTextT(o.want, state)}` : '',
                  ].filter(Boolean);
                  return (
                    <View key={o.id} style={styles.outRow}>
                      <OfferIcon kind={offerKind(o.treaty)} size={16} />
                      <Text style={[styles.small, { flex: 1, marginTop: 0 }]}>
                        {to ? civShort(to.civId) : '?'} — {bits.length ? bits.join(' · ') + ' — ' : ''}
                        {t('cavab gözlənilir')}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </ScrollView>
          <Pressable style={styles.close} onPress={onClose}>
            <Text style={styles.closeText}>{t('Bağla')}</Text>
          </Pressable>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 12 },
  box: { backgroundColor: theme.panel, borderRadius: 14, padding: 14, flexShrink: 1 },
  title: { color: theme.gold, fontSize: 18, fontWeight: '900' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  offerHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  offerBadge: { width: 34, height: 34, borderRadius: 17, backgroundColor: theme.bg, borderWidth: 1, borderColor: 'rgba(232,182,76,0.45)', alignItems: 'center', justifyContent: 'center' },
  outRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  section: { borderWidth: 1, borderColor: theme.panel2, borderRadius: 12, padding: 10, marginVertical: 6 },
  sectionTitle: { color: theme.text, fontWeight: '900', fontSize: 14, marginBottom: 6, marginTop: 4 },
  sub: { color: theme.gold, fontWeight: '800', fontSize: 12, marginTop: 10 },
  offer: { borderWidth: 2, borderRadius: 10, padding: 8, marginBottom: 6, backgroundColor: theme.panel2 },
  offerText: { color: theme.text, fontSize: 13, fontWeight: '700' },
  small: { color: theme.dim, fontSize: 12, marginTop: 2 },
  hint: { color: theme.dim, fontSize: 11, marginTop: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  btn: { backgroundColor: theme.panel2, borderRadius: 8, paddingVertical: 9, paddingHorizontal: 12, marginTop: 4 },
  btnText: { color: theme.text, fontWeight: '800', fontSize: 13 },
  btnTextDark: { color: theme.bg, fontWeight: '900', fontSize: 13 },
  yes: { backgroundColor: theme.gold },
  peace: { backgroundColor: '#9ccc65' },
  war: { backgroundColor: '#b23b2e' },
  civ: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    marginBottom: 4,
  },
  face: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  civName: { color: theme.text, fontWeight: '800', fontSize: 14 },
  chev: { color: theme.dim, fontSize: 16 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.panel2, borderRadius: 8 },
  stepBtn: { paddingHorizontal: 9, paddingVertical: 6 },
  stepText: { color: theme.gold, fontSize: 16, fontWeight: '900' },
  stepVal: { color: theme.text, fontWeight: '800', fontSize: 13, minWidth: 38, textAlign: 'center' },
  chip: { backgroundColor: theme.panel2, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 9, borderWidth: 1, borderColor: 'transparent' },
  chipOn: { borderColor: theme.gold, backgroundColor: '#4a3a22' },
  chipText: { color: theme.text, fontSize: 12, fontWeight: '700' },
  close: { backgroundColor: theme.gold, borderRadius: 10, padding: 12, alignItems: 'center', marginTop: 8 },
  closeText: { color: theme.bg, fontWeight: '900', fontSize: 14 },
});
