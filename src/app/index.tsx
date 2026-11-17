import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '@/components/theme';
import { checkLogin, loadSession, logout } from '@/net/api';

export default function Menu() {
  // nobody plays without a login confirmed by an e-mail code
  const [me, setMe] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      loadSession().then((s) => {
        if (!live) return;
        if (!s.token) return router.replace('/register');
        setMe(s.name ?? '');
        checkLogin().then((r) => {
          if (live && r === 'invalid') router.replace('/register');
        });
      });
      return () => {
        live = false;
      };
    }, []),
  );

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
      <View style={styles.user}>
        <Text style={styles.userName}>👋 {me}</Text>
        <Pressable
          hitSlop={10}
          onPress={async () => {
            await logout();
            router.replace('/register');
          }}
        >
          <Text style={styles.userOut}>Çıxış</Text>
        </Pressable>
      </View>
      <View style={styles.center}>
        <Text style={styles.wolf}>🐺</Text>
        <Text style={styles.title}>TENGRI</Text>
        <Text style={styles.subtitle}>Rise of Khans</Text>
        <Text style={styles.az}>Xaqanların Yüksəlişi</Text>
        <Pressable style={styles.button} onPress={() => router.push('/civ')}>
          <Text style={styles.buttonText}>Kompüterə qarşı</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.buttonGap]} onPress={() => router.push({ pathname: '/civ', params: { mode: 'hotseat' } })}>
          <Text style={styles.buttonText}>Bir telefonda</Text>
        </Pressable>
        <Pressable style={[styles.button, styles.buttonGap]} onPress={() => router.push('/online')}>
          <Text style={styles.buttonText}>Online</Text>
        </Pressable>
        <Pressable style={styles.button2} onPress={() => router.push('/units')}>
          <Text style={styles.button2Text}>Vahidlər</Text>
        </Pressable>
        <Text style={styles.note}>22 xalq · kompüter, bir telefonda və ya online</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  user: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingTop: 8 },
  userName: { color: theme.text, fontWeight: '800' },
  userOut: { color: theme.dim, textDecorationLine: 'underline' },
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
