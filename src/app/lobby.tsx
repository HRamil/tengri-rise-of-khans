import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KingPortrait } from '@/components/KingPortrait';
import { theme } from '@/components/theme';
import { CIVS } from '@/game/civs';
import { DIFFICULTIES, MAP_SIZES, MAP_TYPES } from '@/game/mapgen';
import { t, useLang } from '@/i18n';
import { civKing, civShort, civTitle } from '@/i18n/data';
import { api, subscribe, TURN_TIMES, type GameSummary } from '@/net/api';

/** Waiting room: shows the invite code and who has joined; the host starts the game */
export default function Lobby() {
  useLang();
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
  const tt = TURN_TIMES.find((x) => x.seconds === g.settings.turnSeconds);
  const time = tt ? t(tt.label) : `${g.settings.turnSeconds}s`;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.head}>
        <Pressable onPress={() => router.replace('/online')} hitSlop={10}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.header}>{t('Gözləmə otağı')}</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.label}>{t('Dəvət kodu — dostlarına göndər')}</Text>
        <Text style={styles.code}>{g.code}</Text>
        <Text style={styles.dim}>
          {t('{size} xəritə ({n}×{n}) · tur vaxtı: {time} · {ai} kompüter rəqib', { size: t(size?.name ?? ''), n: size?.size ?? 0, time, ai: g.settings.aiCount })}
        </Text>
        <Text style={styles.dim}>
          {t(MAP_TYPES.find((m) => m.id === g.settings.mapType)?.name ?? 'Pangeya')} ·{' '}
          {g.settings.winMode === 'conquest' ? t('Qələbə: fəth') : t('Qələbə: 🏆 {n} xal', { n: g.settings.scoreLimit ?? 5000 })}
          {g.settings.aiCount > 0 ? ` · ${t('Çətinlik: {name}', { name: t(DIFFICULTIES.find((d) => d.id === g.settings.difficulty)?.name ?? 'Normal') })}` : ''}
        </Text>

        <Text style={styles.section}>
          {t('Oyunçular')} {g.seats.length}/{g.settings.maxHumans}
        </Text>
        {g.seats.length < g.settings.maxHumans ? (
          <Pressable style={styles.invite} onPress={() => router.push({ pathname: '/friends', params: { invite: id } })}>
            <Text style={styles.inviteText}>👥 {t('Dostu oyuna dəvət et')}</Text>
          </Pressable>
        ) : null}
        {g.seats.map((s, i) => (
          <View key={i} style={styles.seat}>
            <View style={[styles.mini, { backgroundColor: CIVS[s.civId].color }]}>
              <KingPortrait civ={s.civId} size={46} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                {s.name} {s.isYou ? `(${t('sən')})` : ''} {i === 0 ? '👑' : ''}
              </Text>
              <Text style={styles.dim}>
                {civTitle(s.civId)} {civKing(s.civId)} · {civShort(s.civId)}
              </Text>
            </View>
          </View>
        ))}
        {Array.from({ length: g.settings.maxHumans - g.seats.length }, (_, i) => (
          <View key={`e${i}`} style={[styles.seat, { opacity: 0.4 }]}>
            <Text style={styles.dim}>{t('Boş yer — kodla qoşulmağı gözləyir…')}</Text>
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
          <Text style={styles.startText}>{t('Oyunu başlat ({n} oyunçu)', { n: g.seats.length })}</Text>
        </Pressable>
      ) : (
        <Text style={[styles.dim, { textAlign: 'center', marginBottom: 16 }]}>{t('Oyunu yaradan başladanda oyun avtomatik açılacaq')}</Text>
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
  invite: { borderWidth: 2, borderColor: theme.gold, borderRadius: 12, padding: 10, alignItems: 'center', marginBottom: 10 },
  inviteText: { color: theme.gold, fontWeight: '900' },
  seat: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.panel, borderRadius: 12, padding: 10, marginBottom: 8, minHeight: 60 },
  mini: { width: 50, height: 50, borderRadius: 25, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  name: { color: theme.text, fontWeight: '800' },
  dim: { color: theme.dim, fontSize: 12, textAlign: 'center' },
  start: { backgroundColor: theme.gold, margin: 12, padding: 14, borderRadius: 12, alignItems: 'center' },
  startText: { color: theme.bg, fontWeight: '900', fontSize: 16 },
  error: { color: '#ff8a80', textAlign: 'center', margin: 10, fontWeight: '700' },
});
