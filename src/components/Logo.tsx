import { Image } from 'react-native';

const LOGO = require('../../assets/logo.webp');

/** The game logo: sun and wolf over "Tengri: War of Khans" (the image is 720×728) */
export function Logo({ size = 240 }: { size?: number }) {
  return <Image source={LOGO} style={{ width: size, height: Math.round(size * 1.011) }} resizeMode="contain" accessibilityLabel="Tengri: War of Khans" />;
}
