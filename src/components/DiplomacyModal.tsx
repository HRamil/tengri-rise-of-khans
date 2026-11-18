import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CIVS } from '@/game/civs';
import { RES_ICON, TREATY_TEXT, dealEmpty, dealText, offerText, relation, treatyAge } from '@/game/diplomacy';
import { hasMet, score } from '@/game/rules';
import type { Deal, GameState, Order, Resources } from '@/game/types';
import { KingPortrait } from './KingPortrait';
import { theme } from './theme';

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
  const [target, setTarget] = useState<string | null>(null);
  const [give, setGive] = useState<Deal>({});
  const [want, setWant] = useState<Deal>({});
  const mine = state.players.find((p) => p.id === me);
  if (!mine) return null;
  const incoming = (state.diplomacy?.offers ?? []).filter((o) => o.to === me);
  const outgoing = (state.diplomacy?.offers ?? []).filter((o) => o.from === me);
  const others = state.players.filter((p) => p.id !== me && (hasMet(state, me, p.id) || !p.alive));
  const t = target ? state.players.find((p) => p.id === target) : undefined;
  const rel = t ? relation(state, me, t.id) : 'war';

  const reset = () => {
    setGive({});
    setWant({});
  };
  const send = (treaty?: 'peace' | 'alliance') => {
    if (!t) return;
    addOrder({ kind: 'offer', to: t.id, give, want, treaty });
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
  const theirCities = t
    ? Object.values(state.cities).filter((c) => c.owner === t.id && !c.isCapital && mine.explored[c.y * state.width + c.x])
    : [];
  const emptyDeal = dealEmpty(give) && dealEmpty(want);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.bg}>
        <View style={styles.box}>
          <Text style={styles.title}>🤝 Diplomatiya</Text>
          <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingBottom: 8 }}>
            {incoming.length ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>📨 Sənə gələn təkliflər</Text>
                {incoming.map((o) => {
                  const from = state.players.find((p) => p.id === o.from)!;
                  return (
                    <View key={o.id} style={[styles.offer, { borderColor: from.color }]}>
                      <Text style={styles.offerText}>
                        {o.treaty === 'peace' ? '🕊️ Sülh təklifi' : o.treaty === 'alliance' ? '🤝 İttifaq təklifi' : '⚖️ Ticarət təklifi'} —{' '}
                        <Text style={{ color: from.color, fontWeight: '900' }}>
                          {CIVS[from.civId].title} {CIVS[from.civId].king}
                        </Text>
                      </Text>
                      {!dealEmpty(o.give) ? <Text style={styles.small}>Sənə verir: {dealText(state, o.give)}</Text> : null}
                      {!dealEmpty(o.want) ? <Text style={styles.small}>Səndən istəyir: {dealText(state, o.want)}</Text> : null}
                      <View style={styles.row}>
                        <Pressable style={[styles.btn, styles.yes]} onPress={() => addOrder({ kind: 'respond', offerId: o.id, accept: true })}>
                          <Text style={styles.btnTextDark}>✓ Qəbul et</Text>
                        </Pressable>
                        <Pressable style={styles.btn} onPress={() => addOrder({ kind: 'respond', offerId: o.id, accept: false })}>
                          <Text style={styles.btnText}>✕ Rədd et</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
                <Text style={styles.hint}>Cavabın tur bitəndə yerinə yetirilir.</Text>
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Xalqlar</Text>
            {others.length === 0 ? <Text style={styles.hint}>Hələ heç bir xalqla qarşılaşmamısan. Kəşf et!</Text> : null}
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
                      {CIVS[p.civId].short} · {CIVS[p.civId].king}
                    </Text>
                    <Text style={styles.small}>
                      {p.alive ? `${TREATY_TEXT[r]}${r !== 'war' ? ` (${treatyAge(state, me, p.id)} tur)` : ''} · ${score(state, p.id)} xal` : '☠️ Məğlub olub'}
                    </Text>
                  </View>
                  {p.alive ? <Text style={styles.chev}>{on ? '▾' : '▸'}</Text> : null}
                </Pressable>
              );
            })}

            {t && t.alive ? (
              <View style={[styles.section, { borderColor: t.color }]}>
                <Text style={styles.sectionTitle}>
                  {CIVS[t.civId].short} ilə: {TREATY_TEXT[rel]}
                </Text>
                <View style={styles.row}>
                  {rel === 'war' ? (
                    <Pressable style={[styles.btn, styles.peace]} onPress={() => send('peace')}>
                      <Text style={styles.btnTextDark}>🕊️ Sülh təklif et{emptyDeal ? '' : ' (+ aşağıdakı)'}</Text>
                    </Pressable>
                  ) : null}
                  {rel === 'peace' ? (
                    <Pressable style={[styles.btn, styles.peace]} onPress={() => send('alliance')}>
                      <Text style={styles.btnTextDark}>🤝 İttifaq təklif et</Text>
                    </Pressable>
                  ) : null}
                  {rel !== 'war' ? (
                    <Pressable style={[styles.btn, styles.war]} onPress={() => addOrder({ kind: 'declareWar', target: t.id })}>
                      <Text style={styles.btnText}>⚔️ {rel === 'alliance' ? 'İttifaqı poz, müharibə' : 'Müharibə elan et'}</Text>
                    </Pressable>
                  ) : null}
                </View>
                <Text style={styles.hint}>
                  Sülhdə bir-birinizə hücum edə və şəhər tuta bilməzsiniz. Müttəfiqlər həm də bir-birinin gördüyünü görür və birlikdə qalib gəlir.
                </Text>

                <Text style={styles.sub}>⚖️ Ticarət — sən verirsən</Text>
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
                <Text style={styles.sub}>Sən istəyirsən</Text>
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
                <Text style={styles.hint}>Torpaq = şəhər və onun ərazisi. Paytaxtı vermək olmaz.</Text>
                <Pressable style={[styles.btn, styles.yes, emptyDeal && { opacity: 0.4 }]} disabled={emptyDeal} onPress={() => send()}>
                  <Text style={styles.btnTextDark}>📨 Ticarət təklifi göndər</Text>
                </Pressable>
              </View>
            ) : null}

            {outgoing.length ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>📤 Göndərdiyin təkliflər</Text>
                {outgoing.map((o) => (
                  <Text key={o.id} style={styles.small}>
                    • {offerText(state, o)} — cavab gözlənilir
                  </Text>
                ))}
              </View>
            ) : null}
          </ScrollView>
          <Pressable style={styles.close} onPress={onClose}>
            <Text style={styles.closeText}>Bağla</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 12 },
  box: { backgroundColor: theme.panel, borderRadius: 14, padding: 14, maxHeight: '92%' },
  title: { color: theme.gold, fontSize: 18, fontWeight: '900', marginBottom: 8 },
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
