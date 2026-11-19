import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/IText';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Emblem, Steppe } from '@/components/Emblem';
import { Icon } from '@/components/Icon';
import { fonts, theme } from '@/components/theme';
import { t, useLang } from '@/i18n';
import { api, checkLogin, loadSession, subscribe } from '@/net/api';

export default function Menu() {
  useLang();
  // nobody plays without a login confirmed by an e-mail code
  const [me, setMe] = useState<string | null>(null);
  const [badge, setBadge] = useState(0);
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
        <Text style={styles.subtitle}>{t('Xaqanların Yüksəlişi')}</Text>
        <View style={styles.menu}>
          <Pressable style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={() => router.push('/civ')}>
            <Icon name="crown" size={24} />
            <Text style={styles.buttonText}>{t('Kompüterə qarşı')}</Text>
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
  button2Text: { fontSize: 16, fontWeight: '700', color: theme.text },
  link: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', height: 44 },
  linkText: { fontSize: 15, fontWeight: '600', color: theme.gold },
  pressed: { transform: [{ scale: 0.98 }], opacity: 0.9 },
  note: { color: theme.dim, marginTop: 14, fontSize: 12 },
});
