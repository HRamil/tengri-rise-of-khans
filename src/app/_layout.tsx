import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { loadLang } from '@/components/LangPicker';
import { theme } from '@/components/theme';
import { useLang } from '@/i18n';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  useLang();
  useEffect(() => {
    loadLang().finally(() => setReady(true));
  }, []);
  if (!ready) return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} />
    </>
  );
}
