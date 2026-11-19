import { memo, useMemo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { ICONS, type IconName } from './icons';

export type { IconName };

/** One icon from the Tengri set. Glyphs (g-*) take `color`; the rest carry their own colours. */
export const Icon = memo(function Icon({ name, size = 20, color = '#f3e9d2', style }: { name: IconName; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const xml = useMemo(() => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${ICONS[name]}</svg>`, [name]);
  return <SvgXml xml={xml} width={size} height={size} color={color} style={style} />;
});
