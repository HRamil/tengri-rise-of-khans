import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { theme } from '@/components/theme';
import { DEFAULT_SERVER, checkServer, loadSession, saveServer, sendEmailCode, verifyEmailCode } from '@/net/api';

/**
 * Registration / login with an e-mail code. Nobody plays without it:
 * the menu sends here until the device holds a confirmed login.
 */
export default function Register() {
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [showServer, setShowServer] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState<{ isNew: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    loadSession().then((s) => setServer(s.server));
  }, []);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const askCode = async () => {
    setError(undefined);
    setBusy(true);
    try {
      const c = await checkServer(server);
      if (!c.ok) throw new Error('Server cavab vermir. İnterneti yoxla və bir az sonra yenidən cəhd et.');
      if (!c.emailAuth) throw new Error('Serverdə e-poçt təsdiqi hələ qurulmayıb.');
      await saveServer(server);
      const r = await sendEmailCode(email.trim());
      setSent({ isNew: r.isNew });
      if (r.devCode) setCode(r.devCode);
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const confirm = async () => {
    setError(undefined);
    setBusy(true);
    try {
      await verifyEmailCode(email.trim(), code, name);
      router.replace('/');
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const canConfirm = code.length === 6 && (!sent?.isNew || name.trim().length >= 2);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={styles.wolf}>🐺</Text>
          <Text style={styles.title}>TENGRI</Text>
          <Text style={styles.subtitle}>Rise of Khans</Text>

          <Text style={styles.heading}>{sent?.isNew ? 'Qeydiyyat' : sent ? 'Daxil ol' : 'Qeydiyyat / Daxil ol'}</Text>
          <Text style={styles.dim}>Oynamaq üçün e-poçtunu təsdiqlə. Kod məktubla gələcək.</Text>

          <Text style={styles.label}>E-poçt</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={(t) => {
              setEmail(t);
              setSent(null);
              setCode('');
            }}
            placeholder="ad@gmail.com"
            placeholderTextColor={theme.dim}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            editable={!busy}
          />
          <Pressable style={[styles.btn, (!emailOk || busy) && styles.off]} disabled={!emailOk || busy} onPress={askCode}>
            <Text style={styles.btnText}>{sent ? 'Kodu yenidən göndər' : 'Kod göndər'}</Text>
          </Pressable>

          {sent ? (
            <>
              <Text style={styles.note}>📧 {email.trim()} ünvanına 6 rəqəmli kod göndərildi. Görmürsənsə, Spam qovluğuna bax.</Text>
              {sent.isNew ? (
                <>
                  <Text style={styles.label}>Oyunda görünəcək adın</Text>
                  <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Məsələn: Ramil" placeholderTextColor={theme.dim} maxLength={20} />
                </>
              ) : null}
              <Text style={styles.label}>Təsdiq kodu</Text>
              <TextInput
                style={[styles.input, styles.code]}
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                placeholder="______"
                placeholderTextColor={theme.dim}
                keyboardType="number-pad"
                autoComplete="one-time-code"
              />
              <Pressable style={[styles.big, (!canConfirm || busy) && styles.off]} disabled={!canConfirm || busy} onPress={confirm}>
                <Text style={styles.bigText}>{sent.isNew ? 'Qeydiyyatdan keç' : 'Daxil ol'}</Text>
              </Pressable>
            </>
          ) : null}

          {busy ? <ActivityIndicator color={theme.gold} style={{ marginTop: 14 }} /> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable onPress={() => setShowServer((v) => !v)} style={{ marginTop: 28 }}>
            <Text style={styles.link}>Server ayarı</Text>
          </Pressable>
          {showServer ? (
            <View style={{ width: '100%' }}>
              <TextInput
                style={styles.input}
                value={server}
                onChangeText={(t) => {
                  setServer(t);
                  setSent(null);
                }}
                placeholder={DEFAULT_SERVER}
                placeholderTextColor={theme.dim}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  body: { padding: 22, paddingBottom: 40, alignItems: 'center' },
  wolf: { fontSize: 56, marginTop: 12 },
  title: { fontSize: 40, fontWeight: '900', color: theme.gold, letterSpacing: 8 },
  subtitle: { fontSize: 18, color: theme.text, marginBottom: 22 },
  heading: { color: theme.text, fontSize: 22, fontWeight: '900', alignSelf: 'flex-start' },
  label: { color: theme.text, fontSize: 15, fontWeight: '800', marginTop: 16, marginBottom: 6, alignSelf: 'flex-start' },
  input: { width: '100%', backgroundColor: theme.panel, color: theme.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 16 },
  code: { letterSpacing: 8, fontSize: 22, textAlign: 'center' },
  btn: { width: '100%', backgroundColor: theme.gold, borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginTop: 10 },
  btnText: { color: theme.bg, fontWeight: '900', fontSize: 15 },
  big: { width: '100%', backgroundColor: theme.gold, borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 16 },
  bigText: { color: theme.bg, fontWeight: '900', fontSize: 17 },
  off: { opacity: 0.4 },
  dim: { color: theme.dim, fontSize: 13, alignSelf: 'flex-start', marginTop: 4 },
  note: { color: theme.dim, fontSize: 13, marginTop: 10, alignSelf: 'flex-start' },
  link: { color: theme.dim, textDecorationLine: 'underline' },
  error: { color: '#ff8a80', marginTop: 14, fontWeight: '700', textAlign: 'center' },
});
