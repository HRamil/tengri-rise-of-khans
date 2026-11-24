import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { setSoundSetting, useSoundSettings } from '@/audio/sound';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/IText';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LangPicker } from '@/components/LangPicker';
import { Sheet } from '@/components/Sheet';
import { fonts, theme } from '@/components/theme';
import { getLang, t, useLang } from '@/i18n';
import { api, loadSession, logout, type Me } from '@/net/api';

/** One sound switch, saved on the phone */
function SoundRow({ k, label }: { k: 'sfx' | 'voice'; label: string }) {
  // the same switches as in the game's settings: a change in one shows in the other
  const on = useSoundSettings()[k];
  return (
    <View style={styles.row}>
      <Text style={styles.rowText}>{label}</Text>
      <Switch
        value={on}
        onValueChange={(v) => setSoundSetting(k, v)}
        trackColor={{ false: theme.panel2, true: theme.turqDeep }}
        thumbColor={on ? theme.gold : theme.dim}
      />
    </View>
  );
}

/** Profile: who you are, your online record, language, friends, log out, delete account */
export default function Profile() {
  useLang();
  const [me, setMe] = useState<Me | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const [deleting, setDeleting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadSession().then((s) => {
        if (!s.token) return router.replace('/register');
        setName(s.name ?? '');
        api
          .me()
          .then((m) => {
            setMe(m);
            setError(undefined);
          })
          .catch((e) => setError((e as Error).message));
      });
    }, []),
  );

  const st = me?.stats;
  const since = me?.createdAt ? new Date(me.createdAt).toLocaleDateString(getLang() === 'az' ? 'az-AZ' : getLang()) : undefined;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title={t('Profil')} />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(name[0] ?? '?').toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{me?.name ?? name}</Text>
            {me?.email ? <Text style={styles.dim}>{me.email}</Text> : null}
            {since ? <Text style={styles.dim}>{t('Qeydiyyat: {date}', { date: since })}</Text> : null}
          </View>
        </View>

        <Text style={styles.section}>{t('Online statistika')}</Text>
        {st ? (
          <View style={styles.stats}>
            <Stat n={st.played} label={t('Bitən oyun')} />
            <Stat n={st.won} label={t('Qələbə')} />
            <Stat n={st.playing} label={t('Davam edən')} />
            <Stat n={st.friends} label={t('Dost')} />
          </View>
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : (
          <ActivityIndicator color={theme.gold} />
        )}

        <Pressable style={styles.row} onPress={() => router.push('/friends')}>
          <Text style={styles.rowText}>👥 {t('Dostlar')}</Text>
          <Icon name="g-next" size={18} color={theme.dim} />
        </Pressable>

        <Text style={styles.section}>🌐 {t('Dil')}</Text>
        <LangPicker />

        <Text style={styles.section}>{t('Səs')}</Text>
        <SoundRow k="sfx" label={t('Döyüş səsləri')} />
        <SoundRow k="voice" label={t('Əsgərlərin cavabı ("Əmrə hazırıq!")')} />

        <Text style={styles.section}>{t('Hesab')}</Text>
        <Pressable
          style={styles.row}
          onPress={async () => {
            await logout();
            router.replace('/register');
          }}
        >
          <Text style={styles.rowText}>🚪 {t('Çıxış')}</Text>
        </Pressable>
        <Pressable style={styles.row} onPress={() => setDeleting(true)}>
          <Text style={[styles.rowText, { color: '#ff8a80' }]}>🗑 {t('Hesabı sil')}</Text>
        </Pressable>
      </ScrollView>
      <DeleteAccount visible={deleting} onClose={() => setDeleting(false)} />
    </SafeAreaView>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statN}>{n}</Text>
      <Text style={styles.statL} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** Google Play: an account made in the app must be deletable from the app */
function DeleteAccount({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => {
    setPassword('');
    setError('');
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={close} animation="fade">
      <View style={styles.modal}>
        <Text style={styles.modalTitle}>{t('Hesabı həmişəlik sil')}</Text>
        <Text style={styles.modalText}>
          {t('İstifadəçi adın, e-poçtun və şifrən serverdən silinəcək. Davam edən online oyunlarda imperiyan kompüterə veriləcək. Bu geri qaytarılmır.')}
        </Text>
        <TextInput
          style={styles.input}
          placeholder={t('Şifrə')}
          placeholderTextColor={theme.dim}
          secureTextEntry
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            setError('');
          }}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.modalRow}>
          <Pressable style={styles.cancel} onPress={close}>
            <Text style={styles.cancelText}>{t('İmtina')}</Text>
          </Pressable>
          <Pressable
            style={[styles.danger, (busy || !password) && { opacity: 0.5 }]}
            disabled={busy || !password}
            onPress={async () => {
              setBusy(true);
              try {
                await api.deleteAccount(password);
                await logout();
                close();
                router.replace('/register');
              } catch (e) {
                setError(e instanceof Error ? e.message : t('Xəta'));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Text style={styles.dangerText}>{busy ? '…' : t('Sil')}</Text>
          </Pressable>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  body: { padding: 14, paddingBottom: 40 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: theme.panel, borderRadius: 14, padding: 14 },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: theme.gold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.onGold, fontSize: 28, fontWeight: '800' },
  name: { color: theme.text, fontSize: 22, fontFamily: fonts.title },
  dim: { color: theme.dim, fontSize: 12, marginTop: 2 },
  section: { color: theme.gold, fontSize: 18, fontFamily: fonts.title, marginTop: 20, marginBottom: 8 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, backgroundColor: theme.panel, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  statN: { color: theme.gold, fontSize: 24, fontFamily: fonts.title },
  statL: { color: theme.dim, fontSize: 11, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.panel, borderRadius: 14, padding: 14, marginTop: 8 },
  rowText: { color: theme.text, fontWeight: '800', fontSize: 15, flex: 1 },
  chev: { color: theme.dim, fontSize: 22 },
  error: { color: '#ff8a80', fontWeight: '700' },
  modal: { backgroundColor: theme.panel, borderRadius: 14, padding: 18 },
  modalTitle: { color: theme.danger, fontSize: 20, fontFamily: fonts.title },
  modalText: { color: theme.text, marginTop: 8, fontSize: 13 },
  input: { backgroundColor: theme.panel2, color: theme.text, borderRadius: 12, padding: 12, marginTop: 14, fontFamily: fonts.regular, borderWidth: 1, borderColor: theme.lineSoft },
  modalRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancel: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 12, borderWidth: 2, borderColor: theme.gold },
  cancelText: { fontSize: 16, fontWeight: '800', color: theme.gold },
  danger: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 12, backgroundColor: theme.danger },
  dangerText: { color: '#fff', fontWeight: '800' },
});
