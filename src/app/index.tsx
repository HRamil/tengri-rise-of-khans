import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '@/components/theme';

export default function Menu() {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <Text style={styles.wolf}>🐺</Text>
        <Text style={styles.title}>TENGRI</Text>
        <Text style={styles.subtitle}>Rise of Khans</Text>
        <Text style={styles.az}>Xaqanların Yüksəlişi</Text>
        <Pressable style={styles.button} onPress={() => router.push('/civ')}>
          <Text style={styles.buttonText}>Yeni oyun</Text>
        </Pressable>
        <Pressable style={styles.button2} onPress={() => router.push('/units')}>
          <Text style={styles.button2Text}>Vahidlər</Text>
        </Pressable>
        <Text style={styles.note}>Kompüterə qarşı · 22 xalq · 30 tur</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  wolf: { fontSize: 72 },
  title: { fontSize: 48, fontWeight: '900', color: theme.gold, letterSpacing: 8 },
  subtitle: { fontSize: 20, color: theme.text, marginTop: 4 },
  az: { fontSize: 14, color: theme.dim, marginTop: 2, marginBottom: 40 },
  button: { backgroundColor: theme.gold, paddingVertical: 14, paddingHorizontal: 48, borderRadius: 12 },
  buttonText: { fontSize: 18, fontWeight: '800', color: theme.bg },
  button2: { marginTop: 12, paddingVertical: 10, paddingHorizontal: 40, borderRadius: 12, borderWidth: 2, borderColor: theme.gold },
  button2Text: { fontSize: 16, fontWeight: '800', color: theme.gold },
  note: { color: theme.dim, marginTop: 16, fontSize: 12 },
});
