import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KingPortrait } from '@/components/KingPortrait';
import { theme } from '@/components/theme';
import { CIVS } from '@/game/civs';
import { t, useLang } from '@/i18n';
import { ApiError, api, loadSession, logout, subscribe, type GameSummary } from '@/net/api';

/** Online home: server address, player name, create / join by code, my games */
export default function Online() {
  useLang();
  const [me, setMe] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [games, setGames] = useState<GameSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    const s = await loadSession();
    if (!s.token) return void router.replace('/register');
    setMe(s.name);
    setBusy(true);
    try {
      setGames(await api.myGames());
      setError(undefined);
    } catch (e) {
      const msg = (e as Error).message;
      if ((e as ApiError).status === 401) {
        await logout();
        return void router.replace('/register');
      }
      setError(msg);
    }
    setBusy(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );
  useEffect(() => subscribe(() => refresh()), [refresh]);

  const status = (g: GameSummary) =>
    g.status === 'lobby' ? t('Oyunçular gözlənilir') : g.status === 'over' ? t('Bitib') : g.yourTurn ? '⚔️ ' + t('Sənin növbən!') : t('Tur {n} · rəqiblər oynayır', { n: g.round ?? 1 });

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.header}>{t('Online')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {me ? (
          <>
            <View style={[styles.row, { marginTop: 10 }]}>
              <Text style={styles.hello}>👋 {me}</Text>
              <Pressable onPress={() => router.push('/friends')}>
                <Text style={styles.link}>👥 {t('Dostlar')}</Text>
              </Pressable>
            </View>
            <Pressable style={styles.big} onPress={() => router.push({ pathname: '/civ', params: { mode: 'create' } })}>
              <Text style={styles.bigText}>➕ {t('Oyun yarat')}</Text>
            </Pressable>
            <Text style={styles.section}>{t('Dostunun kodu ilə qoşul')}</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 1, letterSpacing: 6, fontSize: 20, textAlign: 'center' }]}
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                placeholderTextColor={theme.dim}
                keyboardType="number-pad"
              />
              <Pressable
                style={[styles.btn, code.length !== 6 && { opacity: 0.4 }]}
                disabled={code.length !== 6}
                onPress={() => router.push({ pathname: '/civ', params: { mode: 'join', code } })}
              >
                <Text style={styles.btnText}>{t('Qoşul')}</Text>
              </Pressable>
            </View>

            <Text style={styles.section}>{t('Oyunlarım')}</Text>
            {games.length === 0 ? <Text style={styles.dim}>{t('Hələ oyun yoxdur.')}</Text> : null}
            {games.map((g) => {
              const mine = g.seats.find((s) => s.isYou);
              return (
                <Pressable
                  key={g.id}
                  style={[styles.game, g.yourTurn && { borderColor: theme.gold }]}
                  onPress={() => router.push({ pathname: g.status === 'lobby' ? '/lobby' : '/game', params: { id: g.id, mode: 'online' } })}
                >
                  {mine ? (
                    <View style={[styles.mini, { backgroundColor: CIVS[mine.civId].color }]}>
                      <KingPortrait civ={mine.civId} size={40} />
                    </View>
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.gameTitle}>{g.seats.map((s) => s.name).join(', ')}</Text>
                    <Text style={[styles.dim, g.yourTurn && { color: theme.gold, fontWeight: '800' }]}>{status(g)}</Text>
                  </View>
                  <Text style={styles.dim}>#{g.code}</Text>
                </Pressable>
              );
            })}
          </>
        ) : null}
        {busy ? <ActivityIndicator color={theme.gold} style={{ marginTop: 12 }} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  back: { color: theme.dim, fontSize: 34, lineHeight: 36 },
  header: { color: theme.gold, fontSize: 22, fontWeight: '800' },
  body: { padding: 14, paddingBottom: 40 },
  section: { color: theme.text, fontSize: 15, fontWeight: '800', marginTop: 16, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { backgroundColor: theme.panel, color: theme.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  btn: { backgroundColor: theme.gold, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 14 },
  btnText: { color: theme.bg, fontWeight: '900' },
  hello: { color: theme.text, fontSize: 16, fontWeight: '800', flex: 1 },
  link: { color: theme.dim, textDecorationLine: 'underline' },
  big: { backgroundColor: theme.gold, borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 12 },
  bigText: { color: theme.bg, fontWeight: '900', fontSize: 16 },
  game: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.panel, borderRadius: 12, padding: 10, marginBottom: 8, borderWidth: 2, borderColor: 'transparent' },
  mini: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  gameTitle: { color: theme.text, fontWeight: '800' },
  dim: { color: theme.dim, fontSize: 12 },
  error: { color: '#ff8a80', marginTop: 12, fontWeight: '700' },
});
