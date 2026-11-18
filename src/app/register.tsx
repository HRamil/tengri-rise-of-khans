import { router } from 'expo-router';
import { useEffect, useState, type ComponentProps } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { LangPicker } from '@/components/LangPicker';
import { theme } from '@/components/theme';
import { t, useLang } from '@/i18n';
import { DEFAULT_SERVER, finishReset, finishSignup, loadSession, login, saveServer, startReset, startSignup } from '@/net/api';

type Mode = 'login' | 'signup' | 'signupCode' | 'reset' | 'resetCode';

/**
 * Accounts: username + e-mail + password; the e-mail is confirmed with a code.
 * Nobody plays without an account — the menu sends here until the device is logged in.
 */
export default function Register() {
  useLang();
  const [mode, setMode] = useState<Mode>('login');
  const [loginName, setLoginName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string>();
  // hidden for players: a long press on the title opens the server address (for testing)
  const [server, setServer] = useState(DEFAULT_SERVER);
  const [showServer, setShowServer] = useState(false);

  useEffect(() => {
    loadSession().then((s) => setServer(s.server));
  }, []);

  const go = (m: Mode) => {
    setMode(m);
    setError(undefined);
    setInfo(undefined);
    setCode('');
  };

  const run = async (fn: () => Promise<void>) => {
    setError(undefined);
    setBusy(true);
    try {
      if (showServer) await saveServer(server);
      await fn();
    } catch (e) {
      setError(t((e as Error).message));
    }
    setBusy(false);
  };

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const userOk = /^[\p{L}\p{N}_.]{3,20}$/u.test(username.trim());
  const passOk = password.length >= 6;

  const doLogin = () =>
    run(async () => {
      await login(loginName.trim(), password);
      router.replace('/');
    });

  const doSignup = () =>
    run(async () => {
      if (password !== password2) throw new Error(t('Şifrələr eyni deyil'));
      const r = await startSignup(username.trim(), email.trim(), password);
      go('signupCode');
      setInfo(t('{email} ünvanına 6 rəqəmli kod göndərdik. Görmürsənsə, Spam qovluğuna bax.', { email: email.trim() }));
      if (r.devCode) setCode(r.devCode);
    });

  const doSignupCode = () =>
    run(async () => {
      await finishSignup(email.trim(), code);
      router.replace('/');
    });

  const doReset = () =>
    run(async () => {
      const r = await startReset(email.trim());
      go('resetCode');
      setPassword('');
      setPassword2('');
      setInfo(t('{email} ünvanına kod göndərdik. Kodu və yeni şifrəni yaz.', { email: email.trim() }));
      if (r.devCode) setCode(r.devCode);
    });

  const doResetCode = () =>
    run(async () => {
      if (password !== password2) throw new Error(t('Şifrələr eyni deyil'));
      await finishReset(email.trim(), code, password);
      router.replace('/');
    });

  const resend = () =>
    run(async () => {
      if (mode === 'signupCode') await startSignup(username.trim(), email.trim(), password);
      else await startReset(email.trim());
      setInfo(t('Yeni kod göndərildi.'));
    });

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <LangPicker compact />
          <Emblem />
          <Pressable onLongPress={() => setShowServer((v) => !v)} delayLongPress={1500}>
            <Text style={styles.title}>TENGRI</Text>
          </Pressable>
          <Text style={styles.subtitle}>Rise of Khans</Text>

          <View style={styles.card}>
            {mode === 'login' || mode === 'signup' ? (
              <View style={styles.tabs}>
                <Tab label={t('Daxil ol')} on={mode === 'login'} onPress={() => go('login')} />
                <Tab label={t('Qeydiyyat')} on={mode === 'signup'} onPress={() => go('signup')} />
              </View>
            ) : (
              <View style={styles.backRow}>
                <Pressable hitSlop={10} onPress={() => go(mode === 'signupCode' ? 'signup' : 'login')}>
                  <Text style={styles.back}>‹ {t('Geri')}</Text>
                </Pressable>
                <Text style={styles.cardTitle}>{mode === 'signupCode' ? t('E-poçtu təsdiqlə') : t('Şifrəni yenilə')}</Text>
              </View>
            )}

            {mode === 'login' ? (
              <>
                <Field label={t('İstifadəçi adı və ya e-poçt')} value={loginName} onChangeText={setLoginName} placeholder={t('ramil və ya ad@gmail.com')} autoCapitalize="none" autoComplete="username" />
                <PasswordField label={t('Şifrə')} value={password} onChangeText={setPassword} autoComplete="current-password" />
                <Pressable onPress={() => go('reset')} style={styles.forgot} hitSlop={8}>
                  <Text style={styles.link}>{t('Şifrəni unutmusan?')}</Text>
                </Pressable>
                <Big label={t('Daxil ol')} disabled={!loginName.trim() || !password || busy} onPress={doLogin} />
              </>
            ) : null}

            {mode === 'signup' ? (
              <>
                <Field label={t('İstifadəçi adı')} value={username} onChangeText={setUsername} placeholder={t('Məsələn: Ramil')} autoCapitalize="none" maxLength={20} autoComplete="username-new" hint={username && !userOk ? t('3–20 simvol: hərf, rəqəm, _ və ya .') : t('Oyunda bu ad görünəcək')} bad={!!username && !userOk} />
                <Field label={t('E-poçt')} value={email} onChangeText={setEmail} placeholder="ad@gmail.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" bad={!!email && !emailOk} />
                <PasswordField label={t('Şifrə')} value={password} onChangeText={setPassword} autoComplete="new-password" hint={t('Ən azı 6 simvol')} bad={!!password && !passOk} />
                <PasswordField label={t('Şifrəni təkrarla')} value={password2} onChangeText={setPassword2} autoComplete="new-password" bad={!!password2 && password2 !== password} hint={password2 && password2 !== password ? t('Şifrələr eyni deyil') : undefined} />
                <Big label={t('Davam et')} disabled={!userOk || !emailOk || !passOk || password !== password2 || busy} onPress={doSignup} />
              </>
            ) : null}

            {mode === 'reset' ? (
              <>
                <Text style={styles.info}>{t('Hesabının e-poçtunu yaz, sənə şifrəni yeniləmək üçün kod göndərək.')}</Text>
                <Field label={t('E-poçt')} value={email} onChangeText={setEmail} placeholder="ad@gmail.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
                <Big label={t('Kod göndər')} disabled={!emailOk || busy} onPress={doReset} />
              </>
            ) : null}

            {mode === 'signupCode' || mode === 'resetCode' ? (
              <>
                {info ? <Text style={styles.info}>{info}</Text> : null}
                <Text style={styles.label}>{t('Təsdiq kodu')}</Text>
                <TextInput
                  style={[styles.input, styles.code]}
                  value={code}
                  onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                  placeholder="• • • • • •"
                  placeholderTextColor={theme.dim}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  autoFocus
                />
                {mode === 'resetCode' ? (
                  <>
                    <PasswordField label={t('Yeni şifrə')} value={password} onChangeText={setPassword} autoComplete="new-password" hint={t('Ən azı 6 simvol')} bad={!!password && !passOk} />
                    <PasswordField label={t('Yeni şifrəni təkrarla')} value={password2} onChangeText={setPassword2} autoComplete="new-password" bad={!!password2 && password2 !== password} />
                  </>
                ) : null}
                <Big
                  label={mode === 'signupCode' ? t('Qeydiyyatı tamamla') : t('Şifrəni yenilə')}
                  disabled={code.length !== 6 || busy || (mode === 'resetCode' && (!passOk || password !== password2))}
                  onPress={mode === 'signupCode' ? doSignupCode : doResetCode}
                />
                <Pressable onPress={resend} style={{ alignSelf: 'center', marginTop: 14 }} hitSlop={8} disabled={busy}>
                  <Text style={styles.link}>{t('Kodu yenidən göndər')}</Text>
                </Pressable>
              </>
            ) : null}

            {busy ? <ActivityIndicator color={theme.gold} style={{ marginTop: 14 }} /> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>

          {showServer ? (
            <View style={{ width: '100%', marginTop: 18 }}>
              <Text style={styles.label}>{t('Server (test üçün)')}</Text>
              <TextInput style={styles.input} value={server} onChangeText={setServer} placeholder={DEFAULT_SERVER} placeholderTextColor={theme.dim} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Tab({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.tab, on && styles.tabOn]} onPress={onPress}>
      <Text style={[styles.tabText, on && styles.tabTextOn]}>{label}</Text>
    </Pressable>
  );
}

type InputProps = ComponentProps<typeof TextInput> & { label: string; hint?: string; bad?: boolean };

function Field({ label, hint, bad, style, ...rest }: InputProps) {
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={[styles.input, bad && styles.inputBad, style]} placeholderTextColor={theme.dim} autoCorrect={false} {...rest} />
      {hint ? <Text style={[styles.hint, bad && { color: '#ff8a80' }]}>{hint}</Text> : null}
    </>
  );
}

function PasswordField({ label, hint, bad, ...rest }: InputProps) {
  const [show, setShow] = useState(false);
  return (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.input, styles.passRow, bad && styles.inputBad]}>
        <TextInput style={styles.passInput} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} placeholder="••••••" placeholderTextColor={theme.dim} {...rest} />
        <Pressable onPress={() => setShow((v) => !v)} hitSlop={10}>
          <Text style={styles.show}>{show ? t('Gizlət') : t('Göstər')}</Text>
        </Pressable>
      </View>
      {hint ? <Text style={[styles.hint, bad && { color: '#ff8a80' }]}>{hint}</Text> : null}
    </>
  );
}

function Big({ label, disabled, onPress }: { label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.big, disabled && styles.off, pressed && { transform: [{ scale: 0.98 }] }]} disabled={disabled} onPress={onPress}>
      <Text style={styles.bigText}>{label}</Text>
    </Pressable>
  );
}

/** A gold sun disc with a running wolf — the Tengri emblem */
function Emblem() {
  return (
    <Svg width={96} height={96} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="em-sun" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffd77a" />
          <Stop offset="1" stopColor="#b8862b" />
        </LinearGradient>
      </Defs>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return <Rect key={i} x={49} y={2} width={2} height={10} fill="#e8b64c" opacity={0.7} transform={`rotate(${(a * 180) / Math.PI} 50 50)`} />;
      })}
      <Circle cx={50} cy={50} r={34} fill="url(#em-sun)" stroke="#7a5414" strokeWidth={2} />
      <Path
        d="M24 60 L32 52 L40 50 L52 49 L60 44 L64 36 L67 41 L72 40 L76 45 L72 48 L66 50 L64 56 L70 64 L65 65 L58 58 L48 58 L42 64 L37 65 L40 57 L33 58 L28 64 Z"
        fill="#2a1a0e"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  body: { padding: 20, paddingBottom: 40, alignItems: 'center' },
  title: { fontSize: 40, fontWeight: '900', color: theme.gold, letterSpacing: 10, marginTop: 6 },
  subtitle: { fontSize: 16, color: theme.dim, marginBottom: 20, letterSpacing: 2 },
  card: { width: '100%', backgroundColor: theme.panel, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: '#4a3828' },
  tabs: { flexDirection: 'row', backgroundColor: theme.bg, borderRadius: 12, padding: 4, marginBottom: 6 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabOn: { backgroundColor: theme.gold },
  tabText: { color: theme.dim, fontWeight: '800', fontSize: 15 },
  tabTextOn: { color: theme.bg },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  back: { color: theme.dim, fontSize: 15, fontWeight: '700' },
  cardTitle: { color: theme.text, fontSize: 18, fontWeight: '900' },
  label: { color: theme.text, fontSize: 14, fontWeight: '800', marginTop: 14, marginBottom: 6 },
  input: { width: '100%', backgroundColor: theme.bg, color: theme.text, borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, fontSize: 16, borderWidth: 1, borderColor: '#4a3828' },
  inputBad: { borderColor: '#c0574b' },
  passRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 0 },
  passInput: { flex: 1, color: theme.text, fontSize: 16, paddingVertical: 12 },
  show: { color: theme.gold, fontWeight: '800', fontSize: 13 },
  hint: { color: theme.dim, fontSize: 12, marginTop: 4 },
  code: { letterSpacing: 10, fontSize: 24, textAlign: 'center', fontWeight: '800' },
  forgot: { alignSelf: 'flex-end', marginTop: 10 },
  big: { width: '100%', backgroundColor: theme.gold, borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 18 },
  bigText: { color: theme.bg, fontWeight: '900', fontSize: 17 },
  off: { opacity: 0.4 },
  info: { color: theme.dim, fontSize: 13, marginTop: 8, lineHeight: 19 },
  link: { color: theme.gold, fontWeight: '700' },
  error: { color: '#ff8a80', marginTop: 14, fontWeight: '700', textAlign: 'center' },
});
