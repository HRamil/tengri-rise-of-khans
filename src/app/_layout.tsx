import { Alegreya_700Bold, Alegreya_800ExtraBold } from '@expo-google-fonts/alegreya';
import {
  Commissioner_400Regular,
  Commissioner_500Medium,
  Commissioner_600SemiBold,
  Commissioner_700Bold,
  Commissioner_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/commissioner';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { initSound } from '@/audio/sound';
import { loadLang } from '@/components/LangPicker';
import { theme } from '@/components/theme';
import { useLang } from '@/i18n';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    Commissioner_400Regular,
    Commissioner_500Medium,
    Commissioner_600SemiBold,
    Commissioner_700Bold,
    Commissioner_800ExtraBold,
    Alegreya_700Bold,
    Alegreya_800ExtraBold,
  });
  useLang();
  useEffect(() => {
    loadLang().finally(() => setReady(true));
    initSound();
  }, []);
  // without the fonts the app still works (system font), it just waits for them first
  if (!ready || (!fontsLoaded && !fontError)) return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} />
    </>
  );
}
