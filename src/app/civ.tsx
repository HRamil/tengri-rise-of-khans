import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CivDetails } from '@/components/CivDetails';
import { KingPortrait } from '@/components/KingPortrait';
import { theme } from '@/components/theme';
import { CIV_LIST, CIVS } from '@/game/civs';
import { MAP_SIZES } from '@/game/mapgen';
import type { CivId } from '@/game/types';

/** Game setup: pick a ruler from the grid (❔ shows details), map size and rivals */
export default function CivSelect() {
  const [sel, setSel] = useState<CivId>('europeanHuns');
  const [info, setInfo] = useState<CivId | null>(null);
  const [sizeId, setSizeId] = useState('medium');
  const size = MAP_SIZES.find((m) => m.id === sizeId)!;
  const [rivals, setRivals] = useState(size.defaultRivals);
  const civ = CIVS[sel];

  const pickSize = (id: string) => {
    const m = MAP_SIZES.find((x) => x.id === id)!;
    setSizeId(id);
    setRivals((r) => Math.min(r, m.maxRivals));
  };

  const groups: { title: string; ids: CivId[] }[] = [
    { title: 'Türk xaqanlıqları', ids: CIV_LIST.filter((c) => c.group === 'turk').map((c) => c.id) },
    { title: 'Dünya imperiyaları', ids: CIV_LIST.filter((c) => c.group === 'world').map((c) => c.id) },
  ];

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.header}>Oyunu qur</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.section}>Hökmdarını seç</Text>
        {groups.map((g) => (
          <View key={g.title}>
            <Text style={styles.group}>{g.title}</Text>
            <View style={styles.grid}>
              {g.ids.map((id) => {
                const c = CIVS[id];
                const on = id === sel;
                return (
                  <Pressable key={id} onPress={() => setSel(id)} style={[styles.card, { borderColor: on ? c.color : 'transparent' }, on && styles.cardOn]}>
                    <View style={[styles.portrait, { backgroundColor: c.color }]}>
                      <KingPortrait civ={id} size={72} />
                    </View>
                    <Text style={styles.cardKing} numberOfLines={2}>
                      {c.king}
                    </Text>
                    <Text style={styles.cardTitle}>👑 {c.title}</Text>
                    <Text style={[styles.cardCiv, { color: c.color }]} numberOfLines={1}>
                      {c.short}
                    </Text>
                    <Pressable style={styles.help} onPress={() => setInfo(id)} hitSlop={8}>
                      <Text style={styles.helpText}>?</Text>
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        <Text style={styles.section}>Xəritə ölçüsü</Text>
        <View style={styles.pills}>
          {MAP_SIZES.map((m) => (
            <Pressable key={m.id} onPress={() => pickSize(m.id)} style={[styles.pill, m.id === sizeId && styles.pillOn]}>
              <Text style={[styles.pillText, m.id === sizeId && styles.pillTextOn]}>{m.name}</Text>
              <Text style={[styles.pillSub, m.id === sizeId && styles.pillTextOn]}>
                {m.size}×{m.size}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.section}>Rəqiblər</Text>
        <View style={styles.pills}>
          {Array.from({ length: size.maxRivals }, (_, i) => i + 1).map((n) => (
            <Pressable key={n} onPress={() => setRivals(n)} style={[styles.num, n === rivals && styles.pillOn]}>
              <Text style={[styles.pillText, n === rivals && styles.pillTextOn]}>{n}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.summary}>
          {rivals} rəqib · {size.size * size.size} xanalı xəritə
        </Text>
      </ScrollView>

      <Pressable
        style={[styles.start, { backgroundColor: civ.color }]}
        onPress={() => router.push({ pathname: '/game', params: { civ: sel, size: String(size.size), rivals: String(rivals) } })}
      >
        <Text style={styles.startText}>
          {civ.king} ilə başla
        </Text>
      </Pressable>

      <Modal visible={!!info} animationType="slide" transparent onRequestClose={() => setInfo(null)}>
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <ScrollView contentContainerStyle={{ padding: 14 }}>{info ? <CivDetails civId={info} /> : null}</ScrollView>
            <View style={styles.modalBtns}>
              <Pressable style={[styles.modalBtn, { backgroundColor: theme.panel2 }]} onPress={() => setInfo(null)}>
                <Text style={styles.startText}>Bağla</Text>
              </Pressable>
              {info ? (
                <Pressable
                  style={[styles.modalBtn, { backgroundColor: CIVS[info].color }]}
                  onPress={() => {
                    setSel(info);
                    setInfo(null);
                  }}
                >
                  <Text style={styles.startText}>Seç</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  back: { color: theme.dim, fontSize: 34, lineHeight: 36 },
  header: { color: theme.gold, fontSize: 22, fontWeight: '800' },
  body: { paddingHorizontal: 12, paddingBottom: 30 },
  section: { color: theme.text, fontSize: 17, fontWeight: '800', marginTop: 14, marginBottom: 6 },
  group: { color: theme.dim, fontSize: 12, fontWeight: '800', textTransform: 'uppercase', marginTop: 6, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { width: '31.5%', backgroundColor: theme.panel, borderRadius: 14, alignItems: 'center', paddingVertical: 8, borderWidth: 2 },
  cardOn: { backgroundColor: theme.panel2 },
  portrait: { width: 76, height: 76, borderRadius: 38, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  cardKing: { color: theme.text, fontWeight: '800', fontSize: 11, marginTop: 4, paddingHorizontal: 4, textAlign: 'center' },
  cardTitle: { color: theme.gold, fontSize: 10, fontWeight: '700' },
  cardCiv: { fontSize: 10, fontWeight: '700' },
  help: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  helpText: { color: theme.gold, fontWeight: '900', fontSize: 14 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { backgroundColor: theme.panel, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center' },
  num: { backgroundColor: theme.panel, borderRadius: 10, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  pillOn: { backgroundColor: theme.gold },
  pillText: { color: theme.text, fontWeight: '800' },
  pillSub: { color: theme.dim, fontSize: 10 },
  pillTextOn: { color: theme.bg },
  summary: { color: theme.dim, marginTop: 8 },
  start: { marginHorizontal: 12, marginBottom: 8, padding: 14, borderRadius: 12, alignItems: 'center' },
  startText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modal: { backgroundColor: theme.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '88%' },
  modalBtns: { flexDirection: 'row', gap: 10, padding: 12 },
  modalBtn: { flex: 1, padding: 12, borderRadius: 12, alignItems: 'center' },
});
