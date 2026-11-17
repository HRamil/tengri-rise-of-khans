import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KingPortrait } from '@/components/KingPortrait';
import { theme } from '@/components/theme';
import { CIVS } from '@/game/civs';
import { api, checkServer, loadSession, logout, register, saveServer, sendEmailCode, subscribe, verifyEmailCode, type GameSummary } from '@/net/api';

/** Online home: server address, player name, create / join by code, my games */
export default function Online() {
  const [server, setServer] = useState('');
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [name, setName] = useState('');
  const [me, setMe] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [games, setGames] = useState<GameSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // e-mail login
  const [emailAuth, setEmailAuth] = useState(false);
  const [email, setEmail] = useState('');
  const [emailCode, setEmailCode] = useState('');
  const [codeSent, setCodeSent] = useState<{ isNew: boolean } | null>(null);

  const refresh = useCallback(async () => {
    const s = await loadSession();
    setServer((v) => v || s.server);
    setMe(s.token ? s.name : null);
    if (s.server && !s.token) {
      const c = await checkServer(s.server);
      setServerOk(c.ok);
      setEmailAuth(c.emailAuth);
    }
    if (s.server && s.token) {
      try {
        setGames(await api.myGames());
        setServerOk(true);
      } catch (e) {
        setError((e as Error).message);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );
  useEffect(() => subscribe(() => refresh()), [refresh]);

  const connect = async () => {
    setError(undefined);
    setBusy(true);
    const { ok, emailAuth: ea } = await checkServer(server);
    setServerOk(ok);
    setEmailAuth(ea);
    if (ok) await saveServer(server);
    else setError('Server cavab vermir. Ünvan belə olmalıdır: http://SERVER_IP:3000');
    setBusy(false);
  };

  const signUp = async () => {
    setError(undefined);
    setBusy(true);
    try {
      const u = await register(name);
      setMe(u.name);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const askCode = async () => {
    setError(undefined);
    setBusy(true);
    try {
      const r = await sendEmailCode(email);
      setCodeSent({ isNew: r.isNew });
      if (r.devCode) setEmailCode(r.devCode);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const confirmCode = async () => {
    setError(undefined);
    setBusy(true);
    try {
      const u = await verifyEmailCode(email, emailCode, name);
      setMe(u.name);
      setCodeSent(null);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const status = (g: GameSummary) =>
    g.status === 'lobby' ? 'Oyunçular gözlənilir' : g.status === 'over' ? 'Bitib' : g.yourTurn ? '⚔️ Sənin növbən!' : `Tur ${g.round} · rəqiblər oynayır`;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.header}>Online</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.section}>Server ünvanı</Text>
        <View style={styles.row}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={server}
            onChangeText={(t) => {
              setServer(t);
              setServerOk(null);
            }}
            placeholder="http://SERVER_IP:3000"
            placeholderTextColor={theme.dim}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <Pressable style={styles.btn} onPress={connect}>
            <Text style={styles.btnText}>{serverOk ? '✓' : 'Qoşul'}</Text>
          </Pressable>
        </View>

        {serverOk && !me && emailAuth ? (
          <>
            <Text style={styles.section}>E-poçtun</Text>
            <View style={styles.row}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={email}
                onChangeText={(t) => {
                  setEmail(t);
                  setCodeSent(null);
                }}
                placeholder="ad@gmail.com"
                placeholderTextColor={theme.dim}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
              />
              <Pressable style={styles.btn} onPress={askCode}>
                <Text style={styles.btnText}>{codeSent ? 'Yenidən' : 'Kod göndər'}</Text>
              </Pressable>
            </View>
            {codeSent ? (
              <>
                <Text style={styles.dim}>📧 {email} ünvanına 6 rəqəmli kod göndərildi (Spam qovluğuna da bax).</Text>
                <Text style={styles.section}>Təsdiq kodu</Text>
                <TextInput
                  style={[styles.input, { letterSpacing: 6, fontSize: 20, textAlign: 'center' }]}
                  value={emailCode}
                  onChangeText={(t) => setEmailCode(t.replace(/\D/g, '').slice(0, 6))}
                  placeholder="______"
                  placeholderTextColor={theme.dim}
                  keyboardType="number-pad"
                />
                {codeSent.isNew ? (
                  <>
                    <Text style={styles.section}>Oyunda görünəcək adın</Text>
                    <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Məsələn: Ramil" placeholderTextColor={theme.dim} maxLength={20} />
                  </>
                ) : null}
                <Pressable style={[styles.big, emailCode.length !== 6 && { opacity: 0.4 }]} disabled={emailCode.length !== 6} onPress={confirmCode}>
                  <Text style={styles.bigText}>Təsdiqlə</Text>
                </Pressable>
              </>
            ) : null}
          </>
        ) : null}

        {serverOk && !me && !emailAuth ? (
          <>
            <Text style={styles.section}>Adın</Text>
            <View style={styles.row}>
              <TextInput style={[styles.input, { flex: 1 }]} value={name} onChangeText={setName} placeholder="Məsələn: Ramil" placeholderTextColor={theme.dim} maxLength={20} />
              <Pressable style={styles.btn} onPress={signUp}>
                <Text style={styles.btnText}>Davam</Text>
              </Pressable>
            </View>
          </>
        ) : null}

        {me ? (
          <>
            <View style={[styles.row, { marginTop: 10 }]}>
              <Text style={styles.hello}>👋 {me}</Text>
              <Pressable
                onPress={async () => {
                  await logout();
                  setMe(null);
                  setGames([]);
                }}
              >
                <Text style={styles.link}>Çıxış</Text>
              </Pressable>
            </View>
            <Pressable style={styles.big} onPress={() => router.push({ pathname: '/civ', params: { mode: 'create' } })}>
              <Text style={styles.bigText}>➕ Oyun yarat</Text>
            </Pressable>
            <Text style={styles.section}>Dostunun kodu ilə qoşul</Text>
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
                <Text style={styles.btnText}>Qoşul</Text>
              </Pressable>
            </View>

            <Text style={styles.section}>Oyunlarım</Text>
            {games.length === 0 ? <Text style={styles.dim}>Hələ oyun yoxdur.</Text> : null}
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
