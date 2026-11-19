import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/IText';

import { getItem, setItem } from '@/net/api';
import { LANGS, deviceLang, setLang, useLang, type Lang } from '@/i18n';
import { theme } from './theme';

const KEY = 'tengri_lang';

/** Load the saved language (or the phone's) once at start-up */
export async function loadLang() {
  const v = (await getItem(KEY)) as Lang | null;
  setLang(v && LANGS.some((l) => l.id === v) ? v : deviceLang());
}

export async function chooseLang(l: Lang) {
  setLang(l);
  await setItem(KEY, l);
}

/** Language buttons: flags in a row (compact) or a full list with names */
export function LangPicker({ compact }: { compact?: boolean }) {
  const lang = useLang();
  return (
    <View style={[styles.row, compact && styles.compact]}>
      {LANGS.map((l) => {
        const on = l.id === lang;
        return (
          <Pressable key={l.id} onPress={() => chooseLang(l.id)} style={[compact ? styles.flag : styles.item, on && styles.on]} hitSlop={4}>
            <Text style={compact ? styles.flagText : styles.itemFlag}>{l.flag}</Text>
            {compact ? null : <Text style={[styles.itemName, on && { color: theme.bg }]}>{l.name}</Text>}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  compact: { alignSelf: 'flex-end', marginBottom: 4 },
  flag: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 8, borderWidth: 1, borderColor: 'transparent' },
  flagText: { fontSize: 20 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.panel2, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, minWidth: '46%' },
  itemFlag: { fontSize: 20 },
  itemName: { color: theme.text, fontWeight: '600', fontSize: 14 },
  on: { backgroundColor: theme.gold, borderColor: theme.gold },
});
