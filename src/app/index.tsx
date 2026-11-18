import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '@/components/theme';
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
      <View style={styles.top}>
        <Pressable style={styles.chip} onPress={() => router.push('/friends')} hitSlop={6}>
          <Text style={styles.chipText}>👥 {t('Dostlar')}</Text>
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
        <Text style={styles.wolf}>🐺</Text>
        <Text style={styles.title}>TENGRI</Text>
        <Text style={styles.subtitle}>Rise of Khans</Text>
        <Text style={styles.az}>{t('Xaqanların Yüksəlişi')}</Text>
        <Pressable style={styles.button} onPress={() => router.push('/civ')}>
          <Text style={styles.buttonText}>{t('Kompüterə qarşı')}</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.buttonGap]} onPress={() => router.push({ pathname: '/civ', params: { mode: 'hotseat' } })}>
          <Text style={styles.buttonText}>{t('Bir telefonda')}</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.buttonGap]} onPress={() => router.push('/online')}>
          <Text style={styles.buttonText}>{t('Online')}</Text>
        </Pressable>
        <Pressable style={styles.button2} onPress={() => router.push('/units')}>
          <Text style={styles.button2Text}>{t('Vahidlər')}</Text>
        </Pressable>
        <Text style={styles.note}>{t('22 xalq · kompüter, bir telefonda və ya online')}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  top: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.panel, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12, maxWidth: 200 },
  chipText: { color: theme.text, fontWeight: '800', flexShrink: 1 },
  avatar: { width: 26, height: 26, borderRadius: 13, backgroundColor: theme.gold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: theme.bg, fontWeight: '900' },
  badge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: theme.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  wolf: { fontSize: 72 },
  title: { fontSize: 48, fontWeight: '900', color: theme.gold, letterSpacing: 8 },
  subtitle: { fontSize: 20, color: theme.text, marginTop: 4 },
  az: { fontSize: 14, color: theme.dim, marginTop: 2, marginBottom: 40 },
  button: { backgroundColor: theme.gold, paddingVertical: 14, width: 240, alignItems: 'center', borderRadius: 12 },
  buttonGap: { marginTop: 12 },
  buttonText: { fontSize: 18, fontWeight: '800', color: theme.bg },
  button2: { marginTop: 12, paddingVertical: 10, width: 240, alignItems: 'center', borderRadius: 12, borderWidth: 2, borderColor: theme.gold },
  button2Text: { fontSize: 16, fontWeight: '800', color: theme.gold },
  note: { color: theme.dim, marginTop: 16, fontSize: 12 },
});
