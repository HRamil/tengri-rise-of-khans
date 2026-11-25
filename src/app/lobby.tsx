import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/IText';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/Icon';
import { KingPortrait } from '@/components/KingPortrait';
import { fonts, theme } from '@/components/theme';
import { CIVS } from '@/game/civs';
import { DIFFICULTIES, MAP_SIZES, MAP_TYPES } from '@/game/mapgen';
import { ordinalAz, t, useLang } from '@/i18n';
import { kingOf, civShort, civTitle } from '@/i18n/data';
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

  const setTeam = async (team: number | null) => {
    try {
      setG(await api.setTeam(id, team));
    } catch (e) {
      setError((e as Error).message);
    }
  };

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
      <ScreenHeader title={t('Gözləmə otağı')} onBack={() => router.replace('/online')} />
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
        {g.teams ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 10 }}>
            <Text style={styles.teamHint}>{t('İttifaq modu: {n} nəfərlik ittifaqlar. İstədiyin ittifaqa keç, ya da təsadüfi qal — oyun başlayanda yerləşdiriləcəksən. Sonda qalan ittifaq birlikdə qalib olur.', { n: g.settings.teamSize ?? 2 })}</Text>
            {Array.from({ length: g.teams }, (_, team) => {
              const members = g.seats.map((s, i) => ({ s, i })).filter(({ s }) => s.team === team);
              const mine = g.seats.find((s) => s.isYou)?.team === team;
              const full = members.length >= (g.settings.teamSize ?? 2);
              return (
                <View key={team} style={[styles.team, { borderColor: TEAM_COLORS[team % TEAM_COLORS.length] }]}>
                  <View style={styles.teamHead}>
                    <Icon name="alliance" size={20} />
                    <Text style={styles.teamTitle}>
                      {t('{ord} ittifaq', { ord: ordinalAz(team + 1), n: team + 1 })} · {members.length}/{g.settings.teamSize}
                    </Text>
                    {!mine && !full ? (
                      <Pressable style={styles.join} onPress={() => setTeam(team)}>
                        <Text style={styles.joinText}>{t('Bura keç')}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  {members.map(({ s, i }) => (
                    <SeatRow key={i} s={s} host={i === 0} />
                  ))}
                  {members.length === 0 ? <Text style={styles.dimLeft}>{t('Hələ heç kim yoxdur')}</Text> : null}
                </View>
              );
            })}
            <View style={[styles.team, { borderColor: theme.lineSoft, borderStyle: 'dashed' }]}>
              <View style={styles.teamHead}>
                <Icon name="question" size={20} />
                <Text style={styles.teamTitle}>{t('Təsadüfi')}</Text>
                {g.seats.find((s) => s.isYou)?.team !== undefined ? (
                  <Pressable style={styles.join} onPress={() => setTeam(null)}>
                    <Text style={styles.joinText}>{t('Təsadüfi qal')}</Text>
                  </Pressable>
                ) : null}
              </View>
              {g.seats.map((s, i) => (s.team === undefined ? <SeatRow key={i} s={s} host={i === 0} /> : null))}
              {Array.from({ length: g.settings.maxHumans - g.seats.length }, (_, i) => (
                <View key={`e${i}`} style={[styles.seat, { opacity: 0.4 }]}>
                  <Text style={styles.dim}>{t('Boş yer — kodla qoşulmağı gözləyir…')}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        ) : (
          <>
            {g.seats.map((s, i) => (
              <SeatRow key={i} s={s} host={i === 0} />
            ))}
            {Array.from({ length: g.settings.maxHumans - g.seats.length }, (_, i) => (
              <View key={`e${i}`} style={[styles.seat, { opacity: 0.4 }]}>
                <Text style={styles.dim}>{t('Boş yer — kodla qoşulmağı gözləyir…')}</Text>
              </View>
            ))}
          </>
        )}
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

const TEAM_COLORS = [theme.gold, theme.turq, '#d0453a', '#9b7bd8'];

function SeatRow({ s, host }: { s: GameSummary['seats'][number]; host: boolean }) {
  return (
    <View style={styles.seat}>
      <View style={[styles.mini, { backgroundColor: CIVS[s.civId].color }]}>
        <KingPortrait civ={s.civId} ruler={s.ruler} size={46} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>
          {s.name} {s.isYou ? `(${t('sən')})` : ''} {host ? '👑' : ''}
        </Text>
        <Text style={styles.dimLeft}>
          {civTitle(s.civId)} {kingOf(s)} · {civShort(s.civId)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  body: { flex: 1, padding: 14 },
  label: { color: theme.dim, textAlign: 'center' },
  code: { color: theme.gold, fontSize: 46, fontFamily: fonts.titleHeavy, letterSpacing: 10, textAlign: 'center', marginVertical: 6 },
  section: { color: theme.text, fontSize: 18, fontFamily: fonts.title, marginTop: 20, marginBottom: 8 },
  invite: { borderWidth: 2, borderColor: theme.gold, borderRadius: 12, padding: 10, alignItems: 'center', marginBottom: 10 },
  inviteText: { color: theme.gold, fontWeight: '800' },
  seat: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.panel, borderRadius: 14, padding: 10, marginBottom: 8, minHeight: 60 },
  mini: { width: 50, height: 50, borderRadius: 25, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  name: { color: theme.text, fontWeight: '800' },
  dim: { color: theme.dim, fontSize: 12, textAlign: 'center' },
  start: { backgroundColor: theme.gold, margin: 12, padding: 14, borderRadius: 12, alignItems: 'center', borderBottomWidth: 3, borderBottomColor: theme.goldDeep },
  startText: { color: theme.onGold, fontWeight: '800', fontSize: 16 },
  error: { color: '#ff8a80', textAlign: 'center', margin: 10, fontWeight: '700' },
  dimLeft: { color: theme.dim, fontSize: 12 },
  teamHint: { color: theme.dim, fontSize: 12, lineHeight: 17, marginBottom: 8 },
  team: { borderWidth: 1.5, borderRadius: 16, padding: 10, marginBottom: 10, backgroundColor: theme.bg },
  teamHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  teamTitle: { color: theme.text, fontFamily: fonts.title, fontSize: 17, flex: 1 },
  join: { backgroundColor: theme.gold, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 12, borderBottomWidth: 2, borderBottomColor: theme.goldDeep },
  joinText: { color: theme.onGold, fontWeight: '700', fontSize: 13 },
});
