import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '@/components/theme';
import { t, useLang } from '@/i18n';
import { api, subscribe, type Friend, type FriendsReply } from '@/net/api';

function seen(f: Friend): string {
  if (f.online) return '🟢 ' + t('onlayn');
  if (!f.lastSeen) return '⚪ ' + t('oflayn');
  const min = Math.round((Date.now() - f.lastSeen) / 60000);
  if (min < 60) return '⚪ ' + t('{n} dəq əvvəl', { n: min });
  const h = Math.round(min / 60);
  if (h < 48) return '⚪ ' + t('{n} saat əvvəl', { n: h });
  return '⚪ ' + t('{n} gün əvvəl', { n: Math.round(h / 24) });
}

/**
 * Friends: add by username, answer requests, see who's online,
 * accept game invitations — and, from a lobby (?invite=gameId), invite friends.
 */
export default function Friends() {
  useLang();
  const { invite } = useLocalSearchParams<{ invite?: string }>();
  const [data, setData] = useState<FriendsReply | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [invited, setInvited] = useState<Set<string>>(new Set());

  const refresh = useCallback(async () => {
    try {
      setData(await api.friends());
      setError(undefined);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );
  useEffect(() => subscribe(() => {}, refresh), [refresh]);

  const act = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    setError(undefined);
    setInfo(undefined);
    try {
      await fn();
      if (done) setInfo(done);
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.header}>{invite ? t('Dostu oyuna dəvət et') : t('Dostlar')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {!invite ? (
          <>
            <Text style={styles.section}>{t('Dost əlavə et')}</Text>
            <View style={styles.addRow}>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder={t('İstifadəçi adı')}
                placeholderTextColor={theme.dim}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Pressable
                style={[styles.btn, (!name.trim() || busy) && { opacity: 0.4 }]}
                disabled={!name.trim() || busy}
                onPress={() =>
                  act(async () => {
                    await api.addFriend(name.trim());
                    setName('');
                  }, t('İstək göndərildi'))
                }
              >
                <Text style={styles.btnText}>{t('Əlavə et')}</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <Text style={styles.dim}>{t('Dəvət dostunun "Dostlar" səhifəsində görünəcək, o bir toxunuşla oyuna qoşula bilər.')}</Text>
        )}
        {info ? <Text style={styles.ok}>{info}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!data && !error ? <ActivityIndicator color={theme.gold} style={{ marginTop: 16 }} /> : null}

        {!invite && data?.invites.length ? (
          <>
            <Text style={styles.section}>🎮 {t('Oyun dəvətləri')}</Text>
            {data.invites.map((iv) => (
              <View key={iv.gameId} style={[styles.item, { borderColor: theme.gold }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{t('{name} səni oyuna çağırır', { name: iv.from })}</Text>
                  <Text style={styles.dim}>
                    #{iv.code} · {t('{a}/{b} oyunçu', { a: iv.seats, b: iv.maxHumans })}
                  </Text>
                </View>
                <Pressable style={styles.btn} onPress={() => router.push({ pathname: '/civ', params: { mode: 'join', code: iv.code } })}>
                  <Text style={styles.btnText}>{t('Qoşul')}</Text>
                </Pressable>
                <Pressable style={styles.small} onPress={() => act(() => api.dismissInvite(iv.gameId))}>
                  <Text style={styles.smallText}>✕</Text>
                </Pressable>
              </View>
            ))}
          </>
        ) : null}

        {!invite && data?.incoming.length ? (
          <>
            <Text style={styles.section}>📨 {t('Dostluq istəkləri')}</Text>
            {data.incoming.map((f) => (
              <View key={f.id} style={styles.item}>
                <Text style={[styles.name, { flex: 1 }]}>{f.name}</Text>
                <Pressable style={styles.btn} onPress={() => act(() => api.acceptFriend(f.id))}>
                  <Text style={styles.btnText}>{t('Qəbul et')}</Text>
                </Pressable>
                <Pressable style={styles.small} onPress={() => act(() => api.removeFriend(f.id))}>
                  <Text style={styles.smallText}>✕</Text>
                </Pressable>
              </View>
            ))}
          </>
        ) : null}

        {data ? (
          <>
            <Text style={styles.section}>
              👥 {t('Dostlarım')} ({data.friends.length})
            </Text>
            {data.friends.length === 0 ? <Text style={styles.dim}>{t('Hələ dostun yoxdur. Yuxarıda istifadəçi adını yazıb əlavə et.')}</Text> : null}
            {data.friends.map((f) => (
              <View key={f.id} style={styles.item}>
                <View style={[styles.avatar, f.online && { borderColor: '#4caf50' }]}>
                  <Text style={styles.avatarText}>{(f.name[0] ?? '?').toUpperCase()}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{f.name}</Text>
                  <Text style={styles.dim}>{seen(f)}</Text>
                </View>
                {invite ? (
                  <Pressable
                    style={[styles.btn, invited.has(f.id) && { opacity: 0.5 }]}
                    disabled={invited.has(f.id)}
                    onPress={() =>
                      act(async () => {
                        await api.invite(invite, f.id);
                        setInvited((s) => new Set(s).add(f.id));
                      }, t('{name} dəvət olundu', { name: f.name }))
                    }
                  >
                    <Text style={styles.btnText}>{invited.has(f.id) ? '✓' : t('Dəvət et')}</Text>
                  </Pressable>
                ) : (
                  <Pressable style={styles.small} onPress={() => act(() => api.removeFriend(f.id))}>
                    <Text style={styles.smallText}>{t('Sil')}</Text>
                  </Pressable>
                )}
              </View>
            ))}
          </>
        ) : null}

        {!invite && data?.outgoing.length ? (
          <>
            <Text style={styles.section}>⏳ {t('Cavab gözləyən istəklər')}</Text>
            {data.outgoing.map((f) => (
              <View key={f.id} style={styles.item}>
                <Text style={[styles.name, { flex: 1 }]}>{f.name}</Text>
                <Pressable style={styles.small} onPress={() => act(() => api.removeFriend(f.id))}>
                  <Text style={styles.smallText}>{t('Ləğv et')}</Text>
                </Pressable>
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  back: { color: theme.dim, fontSize: 34, lineHeight: 36 },
  header: { color: theme.gold, fontSize: 22, fontWeight: '800', flexShrink: 1 },
  body: { padding: 14, paddingBottom: 40 },
  section: { color: theme.text, fontSize: 15, fontWeight: '800', marginTop: 18, marginBottom: 8 },
  addRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, backgroundColor: theme.panel, color: theme.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  btn: { backgroundColor: theme.gold, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14 },
  btnText: { color: theme.bg, fontWeight: '900' },
  small: { paddingVertical: 10, paddingHorizontal: 10 },
  smallText: { color: theme.dim, fontWeight: '800' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.panel, borderRadius: 12, padding: 10, marginBottom: 8, borderWidth: 2, borderColor: 'transparent' },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: theme.panel2, borderWidth: 2, borderColor: theme.panel2, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.gold, fontWeight: '900', fontSize: 16 },
  name: { color: theme.text, fontWeight: '800', fontSize: 15 },
  dim: { color: theme.dim, fontSize: 12 },
  ok: { color: '#9ccc65', marginTop: 10, fontWeight: '700' },
  error: { color: '#ff8a80', marginTop: 10, fontWeight: '700' },
});
