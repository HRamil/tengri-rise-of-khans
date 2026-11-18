import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KingPortrait } from '@/components/KingPortrait';
import { theme } from '@/components/theme';
import { CIVS } from '@/game/civs';
import { MAP_SIZES, MAP_TYPES } from '@/game/mapgen';
import { api, subscribe, TURN_TIMES, type GameSummary } from '@/net/api';

/** Waiting room: shows the invite code and who has joined; the host starts the game */
export default function Lobby() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [g, setG] = useState<GameSummary | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    try {
      const s = await api.game(id);
      setG(s);
      setIsHost(s.seats[0]?.isYou ?? false);
      if (s.status !== 'lobby') router.replace({ pathname: '/game', params: { mode: 'online', id } });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const stop = subscribe((gid) => gid === id && refresh());
    const poll = setInterval(refresh, 5000);
    return () => {
      clearTimeout(first);
      stop();
      clearInterval(poll);
    };
  }, [id, refresh]);

  if (!g) {
    return (
      <SafeAreaView style={[styles.root, { justifyContent: 'center' }]}>
        {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator color={theme.gold} />}
      </SafeAreaView>
    );
  }

  const size = MAP_SIZES.find((m) => m.id === g.settings.sizeId);
  const time = TURN_TIMES.find((t) => t.seconds === g.settings.turnSeconds)?.label ?? `${g.settings.turnSeconds} san`;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.replace('/online')} hitSlop={10}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.header}>Gözləmə otağı</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.label}>Dəvət kodu — dostlarına göndər</Text>
        <Text style={styles.code}>{g.code}</Text>
        <Text style={styles.dim}>
          {size?.name} xəritə ({size?.size}×{size?.size}) · tur vaxtı: {time} · {g.settings.aiCount} kompüter rəqib
        </Text>
        <Text style={styles.dim}>
          {MAP_TYPES.find((m) => m.id === g.settings.mapType)?.name ?? 'Pangeya'} ·{' '}
          {g.settings.winMode === 'conquest' ? 'Qələbə: fəth' : `Qələbə: 🏆 ${g.settings.scoreLimit ?? 5000} xal`}
        </Text>

        <Text style={styles.section}>
          Oyunçular {g.seats.length}/{g.settings.maxHumans}
        </Text>
        {g.seats.map((s, i) => (
          <View key={i} style={styles.seat}>
            <View style={[styles.mini, { backgroundColor: CIVS[s.civId].color }]}>
              <KingPortrait civ={s.civId} size={46} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                {s.name} {s.isYou ? '(sən)' : ''} {i === 0 ? '👑' : ''}
              </Text>
              <Text style={styles.dim}>
                {CIVS[s.civId].title} {CIVS[s.civId].king} · {CIVS[s.civId].short}
              </Text>
            </View>
          </View>
        ))}
        {Array.from({ length: g.settings.maxHumans - g.seats.length }, (_, i) => (
          <View key={`e${i}`} style={[styles.seat, { opacity: 0.4 }]}>
            <Text style={styles.dim}>Boş yer — kodla qoşulmağı gözləyir…</Text>
          </View>
        ))}
      </View>
      {isHost ? (
        <Pressable
          style={[styles.start, g.seats.length < 2 && g.settings.aiCount === 0 && { opacity: 0.4 }]}
          onPress={async () => {
            try {
              await api.start(id);
              router.replace({ pathname: '/game', params: { mode: 'online', id } });
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <Text style={styles.startText}>Oyunu başlat ({g.seats.length} oyunçu)</Text>
        </Pressable>
      ) : (
        <Text style={[styles.dim, { textAlign: 'center', marginBottom: 16 }]}>Oyunu yaradan başladanda oyun avtomatik açılacaq</Text>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  back: { color: theme.dim, fontSize: 34, lineHeight: 36 },
  header: { color: theme.gold, fontSize: 22, fontWeight: '800' },
  body: { flex: 1, padding: 14 },
  label: { color: theme.dim, textAlign: 'center' },
  code: { color: theme.gold, fontSize: 46, fontWeight: '900', letterSpacing: 10, textAlign: 'center', marginVertical: 6 },
  section: { color: theme.text, fontSize: 15, fontWeight: '800', marginTop: 20, marginBottom: 8 },
  seat: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.panel, borderRadius: 12, padding: 10, marginBottom: 8, minHeight: 60 },
  mini: { width: 50, height: 50, borderRadius: 25, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  name: { color: theme.text, fontWeight: '800' },
  dim: { color: theme.dim, fontSize: 12, textAlign: 'center' },
  start: { backgroundColor: theme.gold, margin: 12, padding: 14, borderRadius: 12, alignItems: 'center' },
  startText: { color: theme.bg, fontWeight: '900', fontSize: 16 },
  error: { color: '#ff8a80', textAlign: 'center', margin: 10, fontWeight: '700' },
});
