import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { setAllSound, setSoundSetting, useSoundSettings } from '@/audio/sound';
import { t } from '@/i18n';

import { Icon } from './Icon';
import { Text } from './IText';
import { Sheet } from './Sheet';
import { fonts, theme } from './theme';

function Row({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowText}>{label}</Text>
      <Switch value={on} onValueChange={set} trackColor={{ false: theme.panel2, true: theme.turqDeep }} thumbColor={on ? theme.gold : theme.dim} />
    </View>
  );
}

/**
 * Settings inside the game: sound switches. The same values as Profile → Sound,
 * so a change here shows there too and is heard at once. Opening it pauses nothing:
 * in an online game the round timer keeps running.
 */
export function SoundSheet({ visible, onClose, online }: { visible: boolean; onClose: () => void; online?: boolean }) {
  const s = useSoundSettings();
  const any = s.sfx || s.voice;
  return (
    <Sheet visible={visible} onClose={onClose} animation="fade">
      <View style={styles.box}>
        <View style={styles.head}>
          <Icon name="g-gear" size={20} color={theme.gold} />
          <Text style={styles.title}>{t('Ayarlar')}</Text>
          <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityLabel={t('Bağla')}>
            <Icon name="g-close" size={20} color={theme.text} />
          </Pressable>
        </View>
        <Text style={styles.section}>{t('Səs')}</Text>
        <Row label={t('Döyüş səsləri')} on={s.sfx} set={(v) => setSoundSetting('sfx', v)} />
        <Row label={t('Əsgərlərin cavabı ("Əmrə hazırıq!")')} on={s.voice} set={(v) => setSoundSetting('voice', v)} />
        <Pressable style={[styles.all, !any && styles.allOff]} onPress={() => setAllSound(!any)}>
          <Text style={[styles.allText, !any && { color: theme.onGold }]}>{any ? '🔇 ' + t('Bütün səsləri söndür') : '🔊 ' + t('Bütün səsləri aç')}</Text>
        </Pressable>
        <Text style={styles.hint}>
          {t('Profildəki səs ayarları ilə eynidir.')}
          {online ? ' ' + t('Oyun dayanmır: tur vaxtı işləyir.') : ''}
        </Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: theme.panel, borderRadius: 18, borderWidth: 1, borderColor: theme.line, padding: 16, gap: 4, maxWidth: 420, width: '100%', alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  title: { color: theme.gold, fontSize: 22, fontFamily: fonts.title, flex: 1 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.panel2 },
  section: { color: theme.dim, fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 6 },
  rowText: { color: theme.text, fontSize: 15, flex: 1 },
  all: { marginTop: 8, borderRadius: 12, paddingVertical: 11, alignItems: 'center', backgroundColor: theme.panel2, borderWidth: 1, borderColor: theme.line },
  allOff: { backgroundColor: theme.gold, borderColor: theme.gold },
  allText: { color: theme.text, fontSize: 15, fontWeight: '700' },
  hint: { color: theme.dim, fontSize: 12, marginTop: 8, lineHeight: 17 },
});
