import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/IText';

import { KingPortrait } from '@/components/KingPortrait';
import { fonts, theme } from '@/components/theme';
import { BASE_UNITS, CIVS } from '@/game/civs';
import { BRANCH_NAMES, techTreeFor, type Branch } from '@/game/techs';
import type { CivId, UnitStats, UnitType } from '@/game/types';
import { ordinalAz, t, useLang } from '@/i18n';
import { branchName, civKing, civLevels, civName, civDoctrine, civStrengths, civTitle, civWeakness, techName, techNameById, techText, unitName } from '@/i18n/data';

const SHOWN: UnitType[] = ['warrior', 'spearman', 'archer', 'rider', 'horseArcher', 'catapult', 'boat', 'ship', 'bigShip'];
const UNIQUE_UNITS: UnitType[] = ['janissary', 'qizilbash', 'boru', 'ghulam', 'elephant', 'kipchak', 'legionary', 'guard', 'phalanx', 'immortal', 'sakaArcher', 'cossack', 'conquistador', 'grenadier', 'bargir', 'longbowman', 'chukonu', 'keshik', 'samurai', 'teppo'];
const STAT_LABEL: [keyof UnitStats, string][] = [
  ['hp', 'Can'],
  ['attack', 'Hücum'],
  ['defense', 'Müdafiə'],
  ['move', 'Hərəkət'],
  ['range', 'Məsafə'],
];

/** Everything about one civ: ruler, strengths, army stats, research, levels, commanders */
export function CivDetails({ civId }: { civId: CivId }) {
  useLang();
  const civ = CIVS[civId];
  const sel = civId;
  const tree = techTreeFor(sel);
  const uniqueUnits = UNIQUE_UNITS.filter((u) => tree.some((x) => x.unlocksUnits?.includes(u)));
  return (
    <View>
        <View style={styles.heroRow}>
          <View style={[styles.portrait, { borderColor: civ.color }]}>
            <KingPortrait civ={civ.id} size={110} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.civName, { color: civ.color }]}>{civName(civ.id)}</Text>
            <Text style={styles.king}>👑 {civTitle(civ.id)}: {civKing(civ.id)}</Text>
          </View>
        </View>

        <Text style={styles.section}>{t('Güclü tərəflər')}</Text>
        {civStrengths(civ.id).map((s) => (
          <Text key={s} style={styles.line}>✅ {s}</Text>
        ))}
        <Text style={styles.line}>❌ {civWeakness(civ.id)}</Text>

        {civDoctrine(civ.id) && (
          <>
            <Text style={styles.section}>{t('Doktrina')}</Text>
            <Text style={styles.line}>➕ {civDoctrine(civ.id)![0]}</Text>
            <Text style={styles.line}>➖ {civDoctrine(civ.id)![1]}</Text>
          </>
        )}

        <Text style={styles.section}>{t('Ordu (normal ilə müqayisə)')}</Text>
        {[...uniqueUnits, ...SHOWN].map((ut) => {
          const over = civ.units[ut] ?? {};
          const st = { ...BASE_UNITS[ut], ...over };
          return (
            <View key={ut} style={styles.statRow}>
              <Text style={styles.statName}>
                {uniqueUnits.includes(ut) ? '⭐ ' : ''}
                {unitName(ut, civ.id)}
              </Text>
              <View style={styles.stats}>
                {STAT_LABEL.map(([k, label]) => {
                  const v = st[k] as number;
                  const base = BASE_UNITS[ut][k] as number;
                  const color = v > base ? '#7ddc7d' : v < base ? '#ff8a80' : theme.dim;
                  return (
                    <Text key={k} style={[styles.stat, { color }]}>
                      {t(label)} {v}
                    </Text>
                  );
                })}
              </View>
            </View>
          );
        })}

        <Text style={styles.section}>{t('Araşdırma ağacı')}</Text>
        <Text style={styles.small}>{t('Başlanğıc: {tech}. ⭐ — bu xalqın öz araşdırması', { tech: techNameById(civ.startTech) })}</Text>
        {(Object.keys(BRANCH_NAMES) as Branch[]).map((b) => (
          <View key={b} style={styles.branch}>
            <Text style={styles.branchName}>{branchName(b)}</Text>
            <View style={styles.techs}>
              {tree
                .filter((x) => x.branch === b)
                .map((x) => (
                  <View key={x.id} style={[styles.tech, x.unique && { borderColor: theme.gold }]}>
                    <Text style={styles.techName}>
                      {x.unique ? '⭐ ' : ''}
                      {techName(x)}
                    </Text>
                    <Text style={styles.techText}>{techText(x)}</Text>
                  </View>
                ))}
            </View>
          </View>
        ))}

        <Text style={styles.section}>{t('Səviyyələr')}</Text>
        {civLevels(civ.id).map((l) => (
          <View key={l.level} style={styles.level}>
            <Text style={styles.levelTitle}>
              {t('{ord} səviyyə: {title}', { ord: ordinalAz(l.level), n: l.level, title: l.title })} {l.level > 1 ? '🔒' : ''}
            </Text>
            <Text style={styles.small}>
              {l.hero} — {l.text}
            </Text>
          </View>
        ))}

        <Text style={styles.section}>{t('Sərkərdələr ({n})', { n: civ.commanders.length })}</Text>
        <Text style={styles.small}>{civ.commanders.join(', ')}</Text>
        <Text style={styles.small}>{t('Şəhər 4-cü səviyyədən sonra hər yeni səviyyədə bir sərkərdə gəlir. Ölən sərkərdə geri qayıtmır.')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  header: { color: theme.gold, fontSize: 22, fontWeight: '800', padding: 12 },
  tabs: { flexGrow: 0, flexShrink: 0, minHeight: 44, marginBottom: 8 },
  tab: { borderWidth: 2, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 14 },
  group: { color: theme.dim, fontSize: 12, fontFamily: fonts.title },
  tabText: { color: theme.text, fontWeight: '700' },
  body: { padding: 14, paddingBottom: 40 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  portrait: { width: 116, height: 116, borderRadius: 16, borderWidth: 3, backgroundColor: '#fdf6e3', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  civName: { fontSize: 24, fontFamily: fonts.title },
  king: { color: theme.text, marginTop: 4, fontSize: 15 },
  section: { color: theme.gold, fontSize: 19, fontFamily: fonts.title, marginTop: 20, marginBottom: 8 },
  line: { color: theme.text, marginVertical: 2, lineHeight: 20 },
  small: { color: theme.dim, fontSize: 12, marginVertical: 2 },
  statRow: { backgroundColor: theme.panel, borderRadius: 12, padding: 10, marginBottom: 6 },
  statName: { color: theme.text, fontWeight: '700', marginBottom: 2 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { fontSize: 12 },
  branch: { marginBottom: 8 },
  branchName: { color: theme.text, fontWeight: '700', marginBottom: 4 },
  techs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tech: { backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.lineSoft, borderRadius: 12, padding: 8, width: '48%' },
  techName: { color: theme.text, fontWeight: '700', fontSize: 12 },
  techText: { color: theme.dim, fontSize: 11 },
  level: { backgroundColor: theme.panel, borderRadius: 12, padding: 10, marginBottom: 6 },
  levelTitle: { color: theme.text, fontWeight: '700' },
  start: { margin: 12, padding: 14, borderRadius: 12, alignItems: 'center' },
  startText: { color: theme.onGold, fontSize: 17, fontWeight: '800' },
});
