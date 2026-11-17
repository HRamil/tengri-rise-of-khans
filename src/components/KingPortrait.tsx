import { memo, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { CivId } from '@/game/types';

/**
 * Hand-drawn (vector) portraits of the rulers. Each one has its own
 * headgear, beard, robe colours and an item, so they read apart even at 36px.
 */

const SKIN = '#e9b98f';
const SKIN_SHADE = '#d39b6f';

interface Look {
  robe: string;
  trim: string;
  beard?: ReactNode;
  hat: ReactNode;
  behind?: ReactNode; // drawn behind the body (bow, banner, sword, pelt)
  front?: ReactNode; // drawn over the body (collar, buttons, armour)
  hair?: ReactNode; // drawn behind the head (braids, long hair)
  female?: boolean;
}

function Eyes({ female }: { female?: boolean }) {
  return (
    <G>
      <Ellipse cx={43.5} cy={50} rx={1.9} ry={2.3} fill="#2b1d14" />
      <Ellipse cx={56.5} cy={50} rx={1.9} ry={2.3} fill="#2b1d14" />
      <Circle cx={44.1} cy={49.3} r={0.6} fill="#fff" />
      <Circle cx={57.1} cy={49.3} r={0.6} fill="#fff" />
      {female ? (
        <Path d="M41 48 L40 46.8 M46 48 L47 46.8 M54 48 L53 46.8 M59 48 L60 46.8" stroke="#2b1d14" strokeWidth={0.9} />
      ) : null}
      <Path
        d={female ? 'M40.5 45 Q43.5 43.6 46.5 45 M53.5 45 Q56.5 43.6 59.5 45' : 'M39.5 45.8 L47 44.6 M53 44.6 L60.5 45.8'}
        stroke="#3b2a1e"
        strokeWidth={female ? 1.2 : 2}
        fill="none"
        strokeLinecap="round"
      />
    </G>
  );
}

// eagle with spread wings (Bilgə Xaqan's crown)
const EAGLE = (
  <G>
    <Path
      d="M50 17 Q44 10 36 12 Q42 13 45 17 Q40 16 37 18 Q44 18 47 20 L50 22 L53 20 Q56 18 63 18 Q60 16 55 17 Q58 13 64 12 Q56 10 50 17 Z"
      fill="#f1c40f"
      stroke="#b7950b"
      strokeWidth={0.8}
    />
    <Circle cx={50} cy={15} r={2.4} fill="#f1c40f" stroke="#b7950b" strokeWidth={0.8} />
    <Path d="M51.8 15 L54 15.8 L51.8 16.4 Z" fill="#b7950b" />
  </G>
);

const LAUREL: [number, number, number][] = [
  [35, 38, -60],
  [38, 33, -45],
  [43, 30, -25],
  [57, 30, 25],
  [62, 33, 45],
  [65, 38, 60],
];

const LOOKS: Record<CivId, Look> = {
  // Atilla — fur-trimmed red pointed cap, long drooping moustache, bow
  europeanHuns: {
    robe: '#a93226',
    trim: '#6e4b2a',
    behind: <Path d="M18 30 Q8 62 22 92" stroke="#7a4e22" strokeWidth={3.5} fill="none" />,
    hat: (
      <G>
        <Path d="M33 37 L50 6 L67 37 Z" fill="#c0392b" />
        <Path d="M50 6 L58 37 L67 37 Z" fill="#a93226" />
        <Circle cx={50} cy={7} r={3} fill="#f1c40f" />
        <Ellipse cx={50} cy={37} rx={19} ry={6} fill="#7b5a3a" />
        <Ellipse cx={50} cy={35.5} rx={17} ry={3} fill="#9a7550" />
      </G>
    ),
    beard: (
      <G>
        <Path d="M42 58 Q50 54 58 58 Q60 66 63 71 M42 58 Q40 66 37 71" stroke="#2b1d14" strokeWidth={2.8} fill="none" strokeLinecap="round" />
        <Path d="M48 64 L50 68 L52 64 Z" fill="#2b1d14" />
      </G>
    ),
    front: <Path d="M30 74 Q50 84 70 74 L70 79 Q50 89 30 79 Z" fill="#7b5a3a" />,
  },
  // Mete Xan — full wolf pelt: long snout with fangs, pelt over the shoulders
  greatHuns: {
    robe: '#6c3483',
    trim: '#d4ac0d',
    behind: <Path d="M24 92 Q20 60 32 44 L68 44 Q80 60 76 92 Z" fill="#6e7378" />,
    hat: (
      <G>
        <Path d="M31 50 Q30 28 50 26 Q70 28 69 50 Q65 38 50 37 Q35 38 31 50 Z" fill="#6e7378" />
        <Path d="M36 30 L38 20 L44 28 Z M64 30 L62 20 L56 28 Z" fill="#5a5e63" />
        <Path d="M40 30 Q50 26 60 30 L58 38 Q50 44 42 38 Z" fill="#7f858b" />
        <Path d="M43 37 Q50 46 57 37 L55 39 Q50 43 45 39 Z" fill="#3d4044" />
        <Path d="M45 39 L46 42 L47 39 M53 39 L54 42 L55 39" fill="#fff" />
        <Circle cx={50} cy={38} r={1.8} fill="#111" />
        <Path d="M42 31 L46 32 M58 31 L54 32" stroke="#f1c40f" strokeWidth={1.6} strokeLinecap="round" />
      </G>
    ),
    beard: (
      <G>
        <Path d="M36 54 Q37 75 50 77 Q63 75 64 54 Q59 64 50 64 Q41 64 36 54 Z" fill="#1e1510" />
        <Path d="M42 58 Q50 55 58 58 Q50 60 42 58 Z" fill="#1e1510" />
      </G>
    ),
    front: <Path d="M30 72 L70 72 L66 78 L34 78 Z" fill="#5a5e63" />,
  },
  // Fatih Sultan Mehmet — big white turban with red crown & plume, full beard, green kaftan
  ottoman: {
    robe: '#1e8449',
    trim: '#f4d03f',
    hat: (
      <G>
        <Ellipse cx={50} cy={34} rx={22} ry={14} fill="#fbfbf6" />
        <Path d="M30 33 Q50 27 70 33 M30 38 Q50 32 70 38 M32 28 Q50 22 68 28" stroke="#dcdcd2" strokeWidth={1.5} fill="none" />
        <Path d="M42 22 Q50 12 58 22 Z" fill="#c0392b" />
        <Path d="M50 22 Q46 8 52 2 Q53 12 50 22" fill="#f5f5f5" stroke="#d4ac0d" strokeWidth={1} />
        <Circle cx={50} cy={24} r={2.5} fill="#2e86c1" />
      </G>
    ),
    beard: <Path d="M36 52 Q37 72 50 74 Q63 72 64 52 Q60 62 50 63 Q40 62 36 52 Z M42 58 Q50 55 58 58 Q50 60 42 58 Z" fill="#5d3a1f" />,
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
    beard: <Path d="M40 59 Q45 54.5 50 57.5 Q55 54.5 60 59 Q55 59.5 50 59.5 Q45 59.5 40 59 Z" fill="#1e1510" />,
    front: <Path d="M42 72 L50 90 L58 72" stroke="#f7dc6f" strokeWidth={2.5} fill="none" />,
  },
  // Bilgə Xaqan — golden crown with an eagle, braids, blue robe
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
        <Path d="M32 38 L32 26 L38 31 L44 22 L50 28 L56 22 L62 31 L68 26 L68 38 Z" fill="#f1c40f" stroke="#b7950b" strokeWidth={1.2} />
        <Circle cx={50} cy={33} r={2.6} fill="#c0392b" />
        <Circle cx={40} cy={34} r={1.6} fill="#2e86c1" />
        <Circle cx={60} cy={34} r={1.6} fill="#2e86c1" />
        {EAGLE}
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
        <Path d="M50 8 Q58 12 64 36 L56 36 Q56 16 50 8 Z" fill="#0e6655" />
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
        <Path d="M50 6 Q66 18 66 36 L58 36 Q58 18 50 6 Z" fill="#7f8c8d" />
        <Ellipse cx={50} cy={36} rx={19} ry={6} fill="#f8f9f9" />
        <Path d="M32 36 Q50 31 68 36" stroke="#d5d8dc" strokeWidth={1.4} fill="none" />
      </G>
    ),
    beard: <Path d="M36 53 Q38 80 50 82 Q62 80 64 53 Q60 63 50 64 Q40 63 36 53 Z M42 58 Q50 55 58 58 Q50 60 42 58 Z" fill="#b3b6b7" />,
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
  // Tomris — Saka queen: tall golden pointed hat, long braids, earrings, bow
  massagetae: {
    robe: '#a04000',
    trim: '#f1c40f',
    female: true,
    behind: <Path d="M82 28 Q92 60 80 92" stroke="#7a4e22" strokeWidth={3.5} fill="none" />,
    hair: (
      <G>
        <Path d="M33 42 Q28 66 32 90" stroke="#3b2314" strokeWidth={5} fill="none" strokeLinecap="round" />
        <Path d="M67 42 Q72 66 68 90" stroke="#3b2314" strokeWidth={5} fill="none" strokeLinecap="round" />
        <Path d="M30 60 h4 M30 68 h4 M30 76 h4 M66 60 h4 M66 68 h4 M66 76 h4" stroke="#f1c40f" strokeWidth={1.5} />
      </G>
    ),
    hat: (
      <G>
        <Path d="M35 38 L50 2 L65 38 Z" fill="#1c1c1c" />
        <Path d="M38 34 L62 34 M41 26 L59 26 M44 18 L56 18 M47 10 L53 10" stroke="#f1c40f" strokeWidth={2} />
        <Path d="M50 2 L46 12 L54 12 Z" fill="#f1c40f" />
        <Ellipse cx={50} cy={38} rx={17} ry={4} fill="#f1c40f" />
      </G>
    ),
    front: (
      <G>
        <Path d="M36 76 Q50 70 64 76" stroke="#f1c40f" strokeWidth={2} fill="none" />
        <Circle cx={33.5} cy={58} r={2.2} fill="#f1c40f" />
        <Circle cx={66.5} cy={58} r={2.2} fill="#f1c40f" />
      </G>
    ),
  },
  // Kir II — Achaemenid crenellated crown, long squared curled beard, purple robe
  persia: {
    robe: '#5b2c6f',
    trim: '#f4d03f',
    hat: (
      <G>
        <Path
          d="M34 38 L34 18 L39 18 L39 14 L44 14 L44 18 L48 18 L48 12 L52 12 L52 18 L56 18 L56 14 L61 14 L61 18 L66 18 L66 38 Z"
          fill="#f1c40f"
          stroke="#b7950b"
          strokeWidth={1.2}
        />
        <Path d="M34 30 L66 30" stroke="#b7950b" strokeWidth={1.2} />
        <Circle cx={42} cy={34} r={1.5} fill="#c0392b" />
        <Circle cx={50} cy={34} r={1.5} fill="#2e86c1" />
        <Circle cx={58} cy={34} r={1.5} fill="#c0392b" />
      </G>
    ),
    beard: (
      <G>
        <Path d="M36 53 L36 76 L64 76 L64 53 Q60 63 50 64 Q40 63 36 53 Z" fill="#1e1510" />
        <Path d="M39 67 h22 M39 72 h22" stroke="#4a3526" strokeWidth={1.5} strokeDasharray="2 1.5" />
        <Path d="M42 58 Q50 55 58 58 Q50 60 42 58 Z" fill="#1e1510" />
      </G>
    ),
    front: <Path d="M30 82 L70 82" stroke="#f4d03f" strokeWidth={2.5} />,
  },
  // Makedoniyalı İsgəndər — bronze Greek helmet with tall red crest, young, wavy hair, armour
  macedon: {
    robe: '#a04000',
    trim: '#f5cba7',
    hair: <Path d="M33 46 Q30 58 35 66 M67 46 Q70 58 65 66" stroke="#b9770e" strokeWidth={5} fill="none" strokeLinecap="round" />,
    hat: (
      <G>
        <Path d="M30 22 Q50 0 70 22 Q60 14 50 14 Q40 14 30 22 Z" fill="#c0392b" />
        <Path d="M50 14 L50 21" stroke="#b7950b" strokeWidth={2} />
        <Path d="M33 44 Q31 22 50 20 Q69 22 67 44 L62 44 Q62 32 50 31 Q38 32 38 44 Z" fill="#d4a017" />
        <Path d="M36 30 Q50 24 64 30" stroke="#b7950b" strokeWidth={1.5} fill="none" />
      </G>
    ),
    front: (
      <G>
        <Path d="M30 76 Q50 70 70 76 L68 100 L32 100 Z" fill="#d4a017" />
        <Path d="M40 82 Q50 88 60 82 M42 90 Q50 95 58 90" stroke="#b7950b" strokeWidth={1.5} fill="none" />
        <Circle cx={50} cy={84} r={3} fill="#c0392b" />
      </G>
    ),
  },
  // Yuli Sezar — laurel wreath, short hair, clean-shaven, toga with purple stripe
  rome: {
    robe: '#f4f1ea',
    trim: '#7d3c98',
    hat: (
      <G>
        <Path d="M34 44 Q34 30 50 29 Q66 30 66 44 Q60 36 50 36 Q40 36 34 44 Z" fill="#6e4b2a" />
        <Path d="M33 42 Q36 30 50 28 Q64 30 67 42" stroke="#1e8449" strokeWidth={2} fill="none" />
        {LAUREL.map(([x, y, r]) => (
          <Ellipse key={x} cx={x} cy={y} rx={2.2} ry={4.5} fill="#27ae60" transform={`rotate(${r} ${x} ${y})`} />
        ))}
      </G>
    ),
    front: (
      <G>
        <Path d="M36 70 Q48 84 40 100" stroke="#7d3c98" strokeWidth={4} fill="none" />
        <Path d="M64 72 Q54 80 60 100" stroke="#e5dfd3" strokeWidth={3} fill="none" />
      </G>
    ),
  },
  // Napoleon Bonapart — black bicorne worn sideways, blue coat, gold epaulettes
  france: {
    robe: '#1f3a93',
    trim: '#f4f6f7',
    hat: (
      <G>
        <Path d="M36 42 Q37 34 46 35 Q42 39 44 43 Z" fill="#3b2314" />
        <Path d="M18 36 Q30 20 50 22 Q70 20 82 36 Q70 32 50 32 Q30 32 18 36 Z" fill="#1c1c1c" />
        <Path d="M22 35 Q50 28 78 35" stroke="#d4ac0d" strokeWidth={1.5} fill="none" />
        <Circle cx={62} cy={29} r={3.2} fill="#2e86c1" />
        <Circle cx={62} cy={29} r={2.1} fill="#fff" />
        <Circle cx={62} cy={29} r={1} fill="#c0392b" />
      </G>
    ),
    front: (
      <G>
        <Path d="M24 80 Q30 72 38 74 L36 80 Z M76 80 Q70 72 62 74 L64 80 Z" fill="#f1c40f" />
        <Path d="M44 72 L50 82 L56 72 Z" fill="#fdfefe" />
        <Path d="M46 88 L54 88 M46 94 L54 94" stroke="#d4ac0d" strokeWidth={2} />
      </G>
    ),
  },
};

export const KingPortrait = memo(function KingPortrait({ civ, size = 64 }: { civ: CivId; size?: number }) {
  const l = LOOKS[civ];
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {l.behind}
      {/* robe with a light fold */}
      <Path d="M22 100 Q24 76 36 70 L64 70 Q76 76 78 100 Z" fill={l.robe} />
      <Path d="M64 70 Q76 76 78 100 L66 100 Q66 80 60 72 Z" fill="#000" opacity={0.12} />
      <Path d="M36 70 L50 80 L64 70" stroke={l.trim} strokeWidth={3} fill="none" />
      {l.front}
      {/* neck & head */}
      <Rect x={44} y={60} width={12} height={12} fill={SKIN_SHADE} />
      {l.hair}
      <Ellipse cx={50} cy={50} rx={16} ry={18} fill={SKIN} />
      <Ellipse cx={34} cy={51} rx={3} ry={4.5} fill={SKIN_SHADE} />
      <Ellipse cx={66} cy={51} rx={3} ry={4.5} fill={SKIN_SHADE} />
      {/* soft shadow under the headgear */}
      <Ellipse cx={50} cy={39} rx={14} ry={3} fill="#000" opacity={0.1} />
      <Eyes female={l.female} />
      <Path d="M50 51 L48 56 L51 56.5" stroke={SKIN_SHADE} strokeWidth={1.5} fill="none" />
      <Ellipse cx={41} cy={56} rx={3} ry={1.8} fill="#e8846b" opacity={l.female ? 0.45 : 0.25} />
      <Ellipse cx={59} cy={56} rx={3} ry={1.8} fill="#e8846b" opacity={l.female ? 0.45 : 0.25} />
      {l.female ? (
        <Path d="M46.5 60.5 Q50 59 53.5 60.5 Q50 63 46.5 60.5 Z" fill="#b03a2e" />
      ) : (
        <Path d="M46.5 61 Q50 62.5 53.5 61" stroke="#9c5b43" strokeWidth={1.4} fill="none" strokeLinecap="round" />
      )}
      {l.beard}
      {l.hat}
    </Svg>
  );
});
