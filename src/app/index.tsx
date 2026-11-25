import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/IText';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Emblem, Steppe } from '@/components/Emblem';
import { Icon } from '@/components/Icon';
import { KingPortrait } from '@/components/KingPortrait';
import { civShort } from '@/i18n/data';
import { loadLocal, type LocalSave } from '@/game/save';
import { fonts, theme } from '@/components/theme';
import { t, useLang } from '@/i18n';
import { api, checkLogin, DEFAULT_SERVER, loadSession, subscribe } from '@/net/api';

/** The old Windows app (Electron around this web build) */
const IN_ELECTRON = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Electron/.test(navigator.userAgent);

export default function Menu() {
  useLang();
  // nobody plays without a login confirmed by an e-mail code
  const [me, setMe] = useState<string | null>(null);
  const [badge, setBadge] = useState(0);
  const [saved, setSaved] = useState<LocalSave | null>(null);
  // the human ruler of the saved offline game (the first one in hotseat)
  const savedHuman = saved?.game.players.find((p) => p.id === saved.me && !p.isAI) ?? saved?.game.players.find((p) => !p.isAI);
  const refreshBadge = useCallback(() => {
    api
      .friends()
      .then((f) => setBadge(f.incoming.length + f.invites.length))
      .catch(() => {});
  }, []);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadSession().then((s) => {
        if (!live) return;
        if (!s.token) return router.replace('/register');
        loadLocal().then((sv) => live && setSaved(sv));
        setMe(s.name ?? '');
        checkLogin().then((r) => {
          if (live && r === 'invalid') router.replace('/register');
          if (live && r === 'ok') refreshBadge();
        });
      });
      return () => {
        live = false;
      };
    }, [refreshBadge]),
  );
  useEffect(() => subscribe(() => {}, refreshBadge), [refreshBadge]);
  // the old Windows app: point to the new (Godot) Windows game once its installer is on the server
  const [newWindows, setNewWindows] = useState(false);
  useEffect(() => {
    if (!IN_ELECTRON) return;
    fetch(`${DEFAULT_SERVER}/desktop/godot/version.json`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => setNewWindows(!!v?.installer))
      .catch(() => {});
  }, []);

  if (me === null)
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.gold} />
        </View>
      </SafeAreaView>
    );

  return (
    <SafeAreaView style={styles.root}>
      <Steppe height={170} />
      {newWindows ? (
        <View style={styles.newWin}>
          <Text style={styles.newWinText}>✨ {t('Tengri-nin yeni Windows versiyası hazırdır')}</Text>
          <Pressable style={({ pressed }) => [styles.newWinBtn, pressed && styles.pressed]} onPress={() => Linking.openURL(`${DEFAULT_SERVER}/windows`)}>
            <Text style={styles.newWinBtnText}>{t('Yüklə')}</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.top}>
        <Pressable style={styles.chip} onPress={() => router.push('/friends')} hitSlop={6}>
          <Icon name="people" size={20} />
          <Text style={styles.chipText}>{t('Dostlar')}</Text>
          {badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable style={styles.chip} onPress={() => router.push('/profile')} hitSlop={6}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(me[0] ?? '?').toUpperCase()}</Text>
          </View>
          <Text style={styles.chipText} numberOfLines={1}>
            {me}
          </Text>
        </Pressable>
      </View>
      <View style={styles.center}>
        <Emblem size={128} />
        <Text style={styles.title}>Tengri</Text>
        <Text style={styles.subtitle}>{t('Xaqanların Savaşı')}</Text>
        <View style={styles.menu}>
          {savedHuman ? (
            <Pressable
              style={({ pressed }) => [styles.resume, pressed && styles.pressed]}
              onPress={() => router.push({ pathname: '/game', params: { resume: '1', mode: saved!.mode } })}
            >
              <View style={[styles.resumeFace, { backgroundColor: savedHuman.color }]}>
                <KingPortrait civ={savedHuman.civId} size={40} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.buttonText}>{t('Davam et')}</Text>
                <Text style={styles.resumeSub} numberOfLines={1}>
                  {saved!.mode === 'hotseat' ? t('Bir telefonda') : civShort(savedHuman.civId)} · {t('Tur {n}', { n: saved!.game.round })}
                </Text>
              </View>
              <Icon name="g-next" size={20} color={theme.onGold} />
            </Pressable>
          ) : null}
          <Pressable style={({ pressed }) => [savedHuman ? styles.button2 : styles.button, pressed && styles.pressed]} onPress={() => router.push('/civ')}>
            <Icon name="crown" size={24} />
            <Text style={savedHuman ? styles.button2Text : styles.buttonText}>{savedHuman ? t('Yeni oyun: kompüterə qarşı') : t('Kompüterə qarşı')}</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.button2, pressed && styles.pressed]} onPress={() => router.push({ pathname: '/civ', params: { mode: 'hotseat' } })}>
            <Icon name="people" size={22} />
            <Text style={styles.button2Text}>{t('Bir telefonda')}</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.button2, pressed && styles.pressed]} onPress={() => router.push('/online')}>
            <Icon name="globe" size={22} />
            <Text style={styles.button2Text}>{t('Online')}</Text>
          </Pressable>
          <Pressable style={({ pressed }) => [styles.link, pressed && styles.pressed]} onPress={() => router.push('/units')}>
            <Icon name="swords" size={20} />
            <Text style={styles.linkText}>{t('Vahidlər')}</Text>
          </Pressable>
        </View>
        <Text style={styles.note}>{t('22 xalq · kompüter, bir telefonda və ya online')}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  newWin: { flexDirection: 'row', alignItems: 'center', gap: 12, margin: 10, marginBottom: 0, paddingVertical: 8, paddingLeft: 16, paddingRight: 8, borderRadius: 14, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.gold },
  newWinText: { flex: 1, color: theme.text, fontWeight: '700' },
  newWinBtn: { backgroundColor: theme.gold, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14 },
  newWinBtnText: { color: theme.onGold, fontWeight: '800' },
  top: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.panel, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12, maxWidth: 200, borderWidth: 1, borderColor: theme.lineSoft },
  chipText: { color: theme.text, fontWeight: '600', flexShrink: 1 },
  avatar: { width: 26, height: 26, borderRadius: 13, backgroundColor: theme.gold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.onGold, fontWeight: '800' },
  badge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: theme.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, paddingBottom: 90 },
  title: { fontSize: 56, fontFamily: fonts.titleHeavy, color: theme.gold, marginTop: 6, lineHeight: 64 },
  subtitle: { fontSize: 17, fontFamily: fonts.title, color: theme.text, marginBottom: 36 },
  menu: { width: 260, gap: 10 },
  button: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: theme.gold,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderBottomWidth: 4,
    borderBottomColor: theme.goldDeep,
  },
  buttonText: { fontSize: 18, fontWeight: '800', color: theme.onGold },
  button2: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: theme.panel2,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
  },
  button2Text: { fontSize: 16, fontWeight: '700', color: theme.text, textAlign: 'center', flexShrink: 1 },
  link: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', height: 44 },
  linkText: { fontSize: 15, fontWeight: '600', color: theme.gold },
  resume: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.gold,
    minHeight: 64,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderBottomWidth: 4,
    borderBottomColor: theme.goldDeep,
  },
  resumeFace: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.onGold },
  resumeSub: { color: theme.onGold, fontSize: 12, fontWeight: '500', opacity: 0.8 },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  note: { color: theme.dim, marginTop: 14, fontSize: 12 },
});
