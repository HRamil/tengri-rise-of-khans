import { memo, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { CivId } from '@/game/types';

/**
 * Hand-drawn (vector) portraits of the eight rulers. Each one has its own
 * headgear, beard, robe colours and an item, so they read apart even at 28px.
 */

const SKIN = '#e9b98f';
const SKIN_SHADE = '#d39b6f';

interface Look {
  robe: string;
  trim: string;
  beard: ReactNode;
  hat: ReactNode;
  behind?: ReactNode; // drawn behind the body (bow, banner, sword)
  front?: ReactNode; // drawn over the body (collar, buttons)
  hair?: ReactNode;
}

const eyes = (
  <G>
    <Ellipse cx={43.5} cy={50} rx={1.8} ry={2.2} fill="#2b1d14" />
    <Ellipse cx={56.5} cy={50} rx={1.8} ry={2.2} fill="#2b1d14" />
    <Path d="M40 45.5 Q43.5 43.5 47 45.5 M53 45.5 Q56.5 43.5 60 45.5" stroke="#3b2a1e" strokeWidth={1.6} fill="none" strokeLinecap="round" />
  </G>
);

const LOOKS: Record<CivId, Look> = {
  // Atilla — fur-trimmed red pointed cap, long drooping moustache, bow
  europeanHuns: {
    robe: '#a93226',
    trim: '#6e4b2a',
    behind: <Path d="M18 30 Q8 62 22 92" stroke="#7a4e22" strokeWidth={3.5} fill="none" />,
    hat: (
      <G>
        <Path d="M33 37 L50 6 L67 37 Z" fill="#c0392b" />
        <Circle cx={50} cy={7} r={3} fill="#f1c40f" />
        <Ellipse cx={50} cy={37} rx={19} ry={6} fill="#7b5a3a" />
        <Ellipse cx={50} cy={35.5} rx={17} ry={3} fill="#9a7550" />
      </G>
    ),
    beard: <Path d="M42 58 Q50 54 58 58 Q60 66 63 70 M42 58 Q40 66 37 70" stroke="#2b1d14" strokeWidth={2.8} fill="none" strokeLinecap="round" />,
    front: <Path d="M30 74 Q50 84 70 74 L70 79 Q50 89 30 79 Z" fill="#7b5a3a" />,
  },
  // Mete Xan — grey wolf-head hood with ears, purple robe, black beard
  greatHuns: {
    robe: '#6c3483',
    trim: '#d4ac0d',
    hat: (
      <G>
        <Path d="M30 52 Q28 26 50 24 Q72 26 70 52 L66 52 Q66 36 50 35 Q34 36 34 52 Z" fill="#8a8f96" />
        <Path d="M33 31 L36 14 L45 27 Z M67 31 L64 14 L55 27 Z" fill="#8a8f96" />
        <Path d="M36 28 L37.5 19 L42 26 Z M64 28 L62.5 19 L58 26 Z" fill="#c9a5a0" />
        <Path d="M42 30 Q50 22 58 30 L54 34 L46 34 Z" fill="#a7adb4" />
        <Circle cx={46} cy={29} r={1.4} fill="#f1c40f" />
        <Circle cx={54} cy={29} r={1.4} fill="#f1c40f" />
      </G>
    ),
    beard: (
      <G>
        <Path d="M36 54 Q37 75 50 77 Q63 75 64 54 Q59 64 50 64 Q41 64 36 54 Z" fill="#1e1510" />
        <Path d="M42 58 Q50 55 58 58 Q50 60 42 58 Z" fill="#1e1510" />
      </G>
    ),
    front: <Path d="M30 72 L70 72 L66 78 L34 78 Z" fill="#8a8f96" />,
  },
  // Fatih Sultan Mehmet — big white turban with red crown & plume, full beard, green kaftan
  ottoman: {
    robe: '#1e8449',
    trim: '#f4d03f',
    hat: (
      <G>
        <Ellipse cx={50} cy={34} rx={22} ry={14} fill="#fbfbf6" />
        <Path d="M30 33 Q50 27 70 33 M30 38 Q50 32 70 38" stroke="#dcdcd2" strokeWidth={1.5} fill="none" />
        <Path d="M42 22 Q50 12 58 22 Z" fill="#c0392b" />
        <Path d="M50 22 Q46 8 52 2 Q53 12 50 22" fill="#f5f5f5" stroke="#d4ac0d" strokeWidth={1} />
        <Circle cx={50} cy={24} r={2.5} fill="#2e86c1" />
      </G>
    ),
    beard: <Path d="M36 52 Q37 72 50 74 Q63 72 64 52 Q60 62 50 63 Q40 62 36 52 Z" fill="#5d3a1f" />,
    front: (
      <G>
        <Circle cx={50} cy={82} r={1.8} fill="#f4d03f" />
        <Circle cx={50} cy={89} r={1.8} fill="#f4d03f" />
        <Circle cx={50} cy={96} r={1.8} fill="#f4d03f" />
      </G>
    ),
  },
  // Şah İsmayıl — Qızılbaş crown: white turban with tall red baton, moustache only
  safavid: {
    robe: '#d35400',
    trim: '#f7dc6f',
    hat: (
      <G>
        <Rect x={44} y={2} width={12} height={30} rx={5} fill="#c0392b" />
        <Path d="M47 4 L47 30 M50 3 L50 30 M53 4 L53 30" stroke="#922b21" strokeWidth={1} />
        <Ellipse cx={50} cy={36} rx={20} ry={8} fill="#fbfbf6" />
        <Path d="M31 35 Q50 30 69 35 M31 39 Q50 34 69 39" stroke="#dcdcd2" strokeWidth={1.4} fill="none" />
        <Path d="M60 30 Q70 16 66 8 Q63 20 58 30 Z" fill="#1a1a1a" />
      </G>
    ),
    beard: <Path d="M41 59 Q46 55 50 58 Q54 55 59 59 Q54 59 50 60 Q46 59 41 59 Z" fill="#1e1510" />,
    front: <Path d="M42 72 L50 90 L58 72" stroke="#f7dc6f" strokeWidth={2.5} fill="none" />,
  },
  // Bilgə Xaqan — golden crown with a bird, braids, blue robe
  gokturk: {
    robe: '#2471a3',
    trim: '#f4d03f',
    hair: (
      <G>
        <Path d="M34 45 Q31 60 33 76" stroke="#1e1510" strokeWidth={4} fill="none" strokeLinecap="round" />
        <Path d="M66 45 Q69 60 67 76" stroke="#1e1510" strokeWidth={4} fill="none" strokeLinecap="round" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M32 38 L32 26 L38 31 L44 20 L50 27 L56 20 L62 31 L68 26 L68 38 Z" fill="#f1c40f" stroke="#b7950b" strokeWidth={1.2} />
        <Path d="M42 18 Q50 10 58 18 Q54 14 50 16 L52 8 L47 15 Q45 14 42 18 Z" fill="#f1c40f" stroke="#b7950b" strokeWidth={1} />
        <Circle cx={50} cy={33} r={2.6} fill="#c0392b" />
      </G>
    ),
    beard: <Path d="M41 58 Q50 54 59 58 Q55 61 50 60 Q45 61 41 58 Z" fill="#1e1510" />,
    front: <Path d="M33 74 L67 74" stroke="#f4d03f" strokeWidth={3} />,
  },
  // Alp Arslan — tall teal cap with fur trim, very long moustache, bow and quiver
  seljuk: {
    robe: '#138d75',
    trim: '#e5e7e9',
    behind: (
      <G>
        <Rect x={72} y={56} width={8} height={30} rx={2} fill="#7a4e22" transform="rotate(15 76 70)" />
        <Path d="M74 56 L72 46 M78 56 L78 45 M82 57 L84 47" stroke="#e5e7e9" strokeWidth={2} />
      </G>
    ),
    hat: (
      <G>
        <Path d="M36 36 Q38 10 50 8 Q62 10 64 36 Z" fill="#117a65" />
        <Path d="M50 8 L50 36" stroke="#0e6655" strokeWidth={1.5} />
        <Ellipse cx={50} cy={37} rx={17} ry={5} fill="#f2f3f4" />
      </G>
    ),
    beard: <Path d="M42 58 Q50 54 58 58 Q68 58 76 52 M42 58 Q32 58 24 52" stroke="#2b1d14" strokeWidth={2.6} fill="none" strokeLinecap="round" />,
  },
  // Əmir Teymur — steel helmet wrapped in a turban, grey beard, sword
  timurid: {
    robe: '#4d5656',
    trim: '#d4ac0d',
    behind: (
      <G>
        <Path d="M80 30 L84 32 L72 86 L68 85 Z" fill="#bfc9ca" />
        <Rect x={64} y={80} width={14} height={4} rx={1} fill="#7d6608" transform="rotate(12 71 82)" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M34 36 Q34 18 50 6 Q66 18 66 36 Z" fill="#95a5a6" />
        <Path d="M50 6 L50 36" stroke="#7f8c8d" strokeWidth={2} />
        <Ellipse cx={50} cy={36} rx={19} ry={6} fill="#f8f9f9" />
        <Path d="M32 36 Q50 31 68 36" stroke="#d5d8dc" strokeWidth={1.4} fill="none" />
      </G>
    ),
    beard: <Path d="M36 53 Q38 80 50 82 Q62 80 64 53 Q60 63 50 64 Q40 63 36 53 Z" fill="#b3b6b7" />,
    front: <Path d="M36 80 Q50 76 64 80" stroke="#d4ac0d" strokeWidth={2} fill="none" />,
  },
  // Batu Xan — Mongol hat with upturned brim and gold knob, yellow robe
  goldenHorde: {
    robe: '#d4ac0d',
    trim: '#784212',
    hat: (
      <G>
        <Path d="M36 34 Q37 16 50 14 Q63 16 64 34 Z" fill="#922b21" />
        <Path d="M28 36 Q30 28 40 30 L60 30 Q70 28 72 36 Q50 42 28 36 Z" fill="#3e2723" />
        <Circle cx={50} cy={12} r={3.5} fill="#f1c40f" />
        <Path d="M50 15 L50 30" stroke="#f1c40f" strokeWidth={1.2} />
      </G>
    ),
    beard: (
      <G>
        <Path d="M42 58 Q46 56 50 58 Q54 56 58 58" stroke="#1e1510" strokeWidth={2} fill="none" strokeLinecap="round" />
        <Path d="M47 63 L50 70 L53 63 Z" fill="#1e1510" />
      </G>
    ),
    front: <Path d="M50 72 L40 98 M50 72 L60 98" stroke="#784212" strokeWidth={3} />,
  },
};

export const KingPortrait = memo(function KingPortrait({ civ, size = 64 }: { civ: CivId; size?: number }) {
  const l = LOOKS[civ];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {l.behind}
      {/* robe */}
      <Path d="M22 100 Q24 76 36 70 L64 70 Q76 76 78 100 Z" fill={l.robe} />
      <Path d="M36 70 L50 80 L64 70" stroke={l.trim} strokeWidth={3} fill="none" />
      {l.front}
      {/* neck & head */}
      <Rect x={44} y={60} width={12} height={12} fill={SKIN_SHADE} />
      {l.hair}
      <Ellipse cx={50} cy={50} rx={16} ry={18} fill={SKIN} />
      <Ellipse cx={34} cy={51} rx={3} ry={4.5} fill={SKIN_SHADE} />
      <Ellipse cx={66} cy={51} rx={3} ry={4.5} fill={SKIN_SHADE} />
      {eyes}
      <Path d="M50 51 L48 56 L51 56.5" stroke={SKIN_SHADE} strokeWidth={1.5} fill="none" />
      {l.beard}
      {l.hat}
    </Svg>
  );
});
