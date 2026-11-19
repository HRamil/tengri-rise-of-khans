import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { Text } from './IText';
import { fonts, theme } from './theme';

/** Back button + screen title, the same on every inner screen */
export function ScreenHeader({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <View style={styles.head}>
      <Pressable style={({ pressed }) => [styles.back, pressed && { opacity: 0.7 }]} onPress={onBack ?? (() => router.back())} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
        <Icon name="g-back" size={20} color={theme.text} />
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.lineSoft, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: theme.gold, fontSize: 24, fontFamily: fonts.title },
});
