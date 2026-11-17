import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KingPortrait } from '@/components/KingPortrait';
import { theme } from '@/components/theme';
import { BASE_UNITS, CIV_LIST, UNIT_NAMES } from '@/game/civs';
import { ALL_TECHS, BRANCH_NAMES, techTreeFor, type Branch } from '@/game/techs';
import type { CivId, UnitStats, UnitType } from '@/game/types';

const SHOWN: UnitType[] = ['warrior', 'spearman', 'archer', 'rider', 'horseArcher', 'catapult', 'ship'];
const UNIQUE_UNITS: UnitType[] = ['janissary', 'qizilbash', 'boru', 'ghulam', 'elephant', 'kipchak', 'legionary', 'guard', 'phalanx', 'immortal', 'sakaArcher'];
const STAT_LABEL: [keyof UnitStats, string][] = [
  ['hp', 'Can'],
  ['attack', 'Hücum'],
  ['defense', 'Müdafiə'],
  ['move', 'Hərəkət'],
  ['range', 'Məsafə'],
];

export default function CivSelect() {
  const [sel, setSel] = useState<CivId>('europeanHuns');
  const civ = CIV_LIST.find((c) => c.id === sel)!;
  const tree = techTreeFor(sel);
  const uniqueUnits = UNIQUE_UNITS.filter((u) => tree.some((t) => t.unlocksUnits?.includes(u)));

  return (
    <SafeAreaView style={styles.root}>
      <Text style={styles.header}>Xalqını seç</Text>
      <ScrollView horizontal style={styles.tabs} contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingVertical: 4, alignItems: 'center' }} showsHorizontalScrollIndicator={false}>
        {CIV_LIST.map((c, i) => [
          i === 0 || CIV_LIST[i - 1].group !== c.group ? (
            <Text key={`g-${c.group}`} style={styles.group}>
              {c.group === 'turk' ? 'Türk' : 'Dünya'}
            </Text>
          ) : null,
          <Pressable key={c.id} onPress={() => setSel(c.id)} style={[styles.tab, { borderColor: c.color }, sel === c.id && { backgroundColor: c.color }]}>
            <Text style={styles.tabText}>{c.short}</Text>
          </Pressable>,
        ])}
      </ScrollView>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.heroRow}>
          <View style={[styles.portrait, { borderColor: civ.color }]}>
            <KingPortrait civ={civ.id} size={110} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.civName, { color: civ.color }]}>{civ.name}</Text>
            <Text style={styles.king}>👑 Kral: {civ.king}</Text>
          </View>
        </View>

        <Text style={styles.section}>Güclü tərəflər</Text>
        {civ.strengths.map((s) => (
          <Text key={s} style={styles.line}>✅ {s}</Text>
        ))}
        <Text style={styles.line}>❌ {civ.weakness}</Text>

        <Text style={styles.section}>Ordu (normal ilə müqayisə)</Text>
        {[...uniqueUnits, ...SHOWN].map((ut) => {
          const over = civ.units[ut] ?? {};
          const st = { ...BASE_UNITS[ut], ...over };
          return (
            <View key={ut} style={styles.statRow}>
              <Text style={styles.statName}>
                {uniqueUnits.includes(ut) ? '⭐ ' : ''}
                {ut === 'ship' ? civ.shipName : UNIT_NAMES[ut]}
              </Text>
              <View style={styles.stats}>
                {STAT_LABEL.map(([k, label]) => {
                  const v = st[k] as number;
                  const base = BASE_UNITS[ut][k] as number;
                  const color = v > base ? '#7ddc7d' : v < base ? '#ff8a80' : theme.dim;
                  return (
                    <Text key={k} style={[styles.stat, { color }]}>
                      {label} {v}
                    </Text>
                  );
                })}
              </View>
            </View>
          );
        })}

        <Text style={styles.section}>Araşdırma ağacı</Text>
        <Text style={styles.small}>Başlanğıc: {ALL_TECHS[civ.startTech].name}. ⭐ — bu xalqın öz araşdırması</Text>
        {(Object.keys(BRANCH_NAMES) as Branch[]).map((b) => (
          <View key={b} style={styles.branch}>
            <Text style={styles.branchName}>{BRANCH_NAMES[b]}</Text>
            <View style={styles.techs}>
              {tree
                .filter((t) => t.branch === b)
                .map((t) => (
                  <View key={t.id} style={[styles.tech, t.unique && { borderColor: theme.gold }]}>
                    <Text style={styles.techName}>
                      {t.unique ? '⭐ ' : ''}
                      {t.name}
                    </Text>
                    <Text style={styles.techText}>{t.text}</Text>
                  </View>
                ))}
            </View>
          </View>
        ))}

        <Text style={styles.section}>Səviyyələr</Text>
        {civ.levels.map((l) => (
          <View key={l.level} style={styles.level}>
            <Text style={styles.levelTitle}>
              {l.level}-ci səviyyə: {l.title} {l.level > 1 ? '🔒' : ''}
            </Text>
            <Text style={styles.small}>
              {l.hero} — {l.text}
            </Text>
          </View>
        ))}

        <Text style={styles.section}>Sərkərdələr ({civ.commanders.length})</Text>
        <Text style={styles.small}>{civ.commanders.join(', ')}</Text>
        <Text style={styles.small}>Şəhər 4-cü səviyyəyə çatanda bir sərkərdə gəlir. Ölən sərkərdə geri qayıtmır.</Text>
      </ScrollView>
      <Pressable style={[styles.start, { backgroundColor: civ.color }]} onPress={() => router.push({ pathname: '/game', params: { civ: sel } })}>
        <Text style={styles.startText}>{civ.short} ilə başla</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  header: { color: theme.gold, fontSize: 22, fontWeight: '800', padding: 12 },
  tabs: { flexGrow: 0, flexShrink: 0, minHeight: 44, marginBottom: 8 },
  tab: { borderWidth: 2, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
  group: { color: theme.dim, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  tabText: { color: theme.text, fontWeight: '700' },
  body: { padding: 14, paddingBottom: 40 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  portrait: { width: 116, height: 116, borderRadius: 16, borderWidth: 3, backgroundColor: '#fdf6e3', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  civName: { fontSize: 22, fontWeight: '800' },
  king: { color: theme.text, marginTop: 4, fontSize: 15 },
  section: { color: theme.gold, fontSize: 16, fontWeight: '800', marginTop: 18, marginBottom: 6 },
  line: { color: theme.text, marginVertical: 2 },
  small: { color: theme.dim, fontSize: 12, marginVertical: 2 },
  statRow: { backgroundColor: theme.panel, borderRadius: 8, padding: 8, marginBottom: 6 },
  statName: { color: theme.text, fontWeight: '700', marginBottom: 2 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { fontSize: 12 },
  branch: { marginBottom: 8 },
  branchName: { color: theme.text, fontWeight: '700', marginBottom: 4 },
  techs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tech: { backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.panel2, borderRadius: 8, padding: 6, width: '48%' },
  techName: { color: theme.text, fontWeight: '700', fontSize: 12 },
  techText: { color: theme.dim, fontSize: 11 },
  level: { backgroundColor: theme.panel, borderRadius: 8, padding: 8, marginBottom: 6 },
  levelTitle: { color: theme.text, fontWeight: '700' },
  start: { margin: 12, padding: 14, borderRadius: 12, alignItems: 'center' },
  startText: { color: '#fff', fontSize: 17, fontWeight: '800' },
});
