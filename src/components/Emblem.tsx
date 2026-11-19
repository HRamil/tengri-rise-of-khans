import { View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { theme } from './theme';

/** A gold sun disc with a running wolf — the Tengri emblem */
export function Emblem({ size = 96 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="em-sun" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffd77a" />
          <Stop offset="1" stopColor={theme.goldDeep} />
        </LinearGradient>
      </Defs>
      {Array.from({ length: 16 }, (_, i) => (
        <Rect key={i} x={49} y={2} width={2} height={i % 2 ? 7 : 11} fill={theme.gold} opacity={0.75} transform={`rotate(${(i / 16) * 360} 50 50)`} />
      ))}
      <Circle cx={50} cy={50} r={34} fill="url(#em-sun)" stroke="#7a5414" strokeWidth={2} />
      <Path
        d="M24 60 L32 52 L40 50 L52 49 L60 44 L64 36 L67 41 L72 40 L76 45 L72 48 L66 50 L64 56 L70 64 L65 65 L58 58 L48 58 L42 64 L37 65 L40 57 L33 58 L28 64 Z"
        fill={theme.ink}
      />
    </Svg>
  );
}

/**
 * The steppe at night along the bottom of a screen: two ridges of hills and a few yurts.
 * Pure decoration behind content; ignores touches.
 */
export function Steppe({ height = 150 }: { height?: number }) {
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height, pointerEvents: 'none' }}>
      <Svg width="100%" height={height} viewBox="0 0 400 150" preserveAspectRatio="xMidYMax slice">
        <Path d="M0 70 C60 40 110 55 160 62 C220 70 260 30 330 42 C365 48 385 58 400 52 V150 H0 Z" fill="#1a2148" />
        <Path d="M0 100 C50 84 100 92 150 98 C210 106 250 78 310 84 C350 88 380 98 400 94 V150 H0 Z" fill={theme.panel} />
        {[
          [70, 92, 1],
          [96, 95, 0.75],
          [292, 84, 0.9],
        ].map(([x, y, s], i) => (
          <Path
            key={i}
            d={`M${x - 14 * s} ${y} C${x - 14 * s} ${y - 12 * s} ${x - 6 * s} ${y - 17 * s} ${x} ${y - 17 * s} C${x + 6 * s} ${y - 17 * s} ${x + 14 * s} ${y - 12 * s} ${x + 14 * s} ${y} Z`}
            fill="#2b3466"
          />
        ))}
      </Svg>
    </View>
  );
}
