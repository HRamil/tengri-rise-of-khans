import { memo, type ReactNode } from 'react';
import { Image, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { CIVS } from '@/game/civs';
import type { CivId } from '@/game/types';

import { rulerPhoto } from './rulerPortraits';

/**
 * Vector portraits of the rulers, drawn after their best-known depictions:
 * Fatih after Gentile Bellini's portrait (1480), Şah İsmayıl after the Uffizi
 * portrait, Əmir Teymur after Gerasimov's reconstruction, Bilgə Xaqan after
 * the bird crown of the Orkhon finds, İsgəndər after his marble busts,
 * Sezar after the Tusculum bust, Napoleon in his bicorne.
 */

type Jaw = 'oval' | 'square' | 'round' | 'long';
type Eyes = 'almond' | 'narrow' | 'round';
type Nose = 'straight' | 'hooked' | 'broad' | 'roman';
type Brows = 'thick' | 'fierce' | 'thin' | 'grey';

interface Face {
  skin: string;
  jaw: Jaw;
  eyes: Eyes;
  nose: Nose;
  brows: Brows;
  age?: 0 | 1 | 2;
  female?: boolean;
  cheekbones?: boolean;
}

interface Look {
  face: Face;
  robe: string;
  robeDark: string;
  trim: string;
  behind?: ReactNode;
  hairBack?: ReactNode;
  collar?: ReactNode;
  beard?: ReactNode;
  hairFront?: ReactNode;
  hat?: ReactNode;
}

function mixHex(a: string, b: string, t: number): string {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [r1, g1, b1] = p(a);
  const [r2, g2, b2] = p(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${((1 << 24) | (m(r1, r2) << 16) | (m(g1, g2) << 8) | m(b1, b2)).toString(16).slice(1)}`;
}

// ---------- face parts ----------

function headPath(jaw: Jaw): string {
  const w = jaw === 'round' ? 17 : jaw === 'long' ? 14.2 : 15.5;
  const jw = jaw === 'square' ? 13 : jaw === 'round' ? 13.5 : jaw === 'long' ? 9.5 : 11;
  const chin = jaw === 'long' ? 71 : jaw === 'round' ? 67 : 69;
  return `M50 31 C${50 + w * 0.92} 31 ${50 + w} 39 ${50 + w} 49 C${50 + w} 57 ${50 + jw} 64 50 ${chin} C${50 - jw} 64 ${50 - w} 57 ${50 - w} 49 C${50 - w} 39 ${50 - w * 0.92} 31 50 31 Z`;
}

function EyePair({ eyes, female }: { eyes: Eyes; female?: boolean }) {
  const lift = eyes === 'narrow' ? 1.6 : eyes === 'round' ? 3.2 : 2.4;
  const low = eyes === 'narrow' ? 0.8 : eyes === 'round' ? 2 : 1.4;
  const one = (cx: number, flip: number) => (
    <G key={cx}>
      <Path d={`M${cx - 4.6} 50 Q${cx} ${50 - lift - 0.6} ${cx + 4.6} 50 Q${cx} ${50 + low} ${cx - 4.6} 50 Z`} fill="#fbf7f0" />
      <Circle cx={cx + 0.3 * flip} cy={50 - (lift - low) / 4} r={eyes === 'narrow' ? 1.6 : 1.9} fill="#3b2617" />
      <Circle cx={cx + 0.3 * flip} cy={50 - (lift - low) / 4} r={0.9} fill="#120b06" />
      <Circle cx={cx + 0.8 * flip} cy={49.2 - (lift - low) / 4} r={0.45} fill="#fff" />
      <Path d={`M${cx - 5} 50.2 Q${cx} ${50 - lift - 1} ${cx + 5} 50.2`} stroke="#2a1a10" strokeWidth={female ? 1.3 : 1.1} fill="none" strokeLinecap="round" />
      {eyes === 'narrow' ? <Path d={`M${cx - 4.6} 49 Q${cx} 47 ${cx + 4.6} 49`} stroke="#000" strokeOpacity={0.2} strokeWidth={1} fill="none" /> : null}
    </G>
  );
  return (
    <G>
      {one(43, 1)}
      {one(57, -1)}
    </G>
  );
}

function BrowPair({ brows }: { brows: Brows }) {
  const col = brows === 'grey' ? '#c9c4bc' : '#24170e';
  if (brows === 'thin')
    return <Path d="M38 44.6 Q43 42.6 47.5 44.2 M52.5 44.2 Q57 42.6 62 44.6" stroke={col} strokeWidth={1.2} fill="none" strokeLinecap="round" />;
  if (brows === 'fierce') return <Path d="M37.5 42.5 L47.5 45.2 L47 46.5 L37.6 44.4 Z M62.5 42.5 L52.5 45.2 L53 46.5 L62.4 44.4 Z" fill={col} />;
  return <Path d="M37.5 44.6 Q42 41.6 47.6 44.2 L47.4 45.6 Q42 43.6 37.8 46 Z M62.5 44.6 Q58 41.6 52.4 44.2 L52.6 45.6 Q58 43.6 62.2 46 Z" fill={col} />;
}

function NoseArt({ nose, shade }: { nose: Nose; shade: string }) {
  switch (nose) {
    case 'hooked':
      return (
        <G>
          <Path d="M50.5 46 Q55.5 52 53.5 58.5 Q51.5 60 49.5 59" stroke={shade} strokeWidth={1.5} fill="none" strokeLinecap="round" />
          <Path d="M47 58.2 Q48.5 59.6 50 59" stroke={shade} strokeWidth={1.2} fill="none" />
        </G>
      );
    case 'broad':
      return (
        <G>
          <Path d="M49 48 L48 55" stroke={shade} strokeWidth={1.2} fill="none" />
          <Path d="M45.5 56.5 Q47 58.5 50 57.6 Q53 58.5 54.5 56.5" stroke={shade} strokeWidth={1.5} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'roman':
      return (
        <G>
          <Path d="M50 45.5 Q52.5 50 52.5 56.5 Q51 58.4 49 57.8" stroke={shade} strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <Path d="M46.6 57 Q48 58.6 49.6 58" stroke={shade} strokeWidth={1.1} fill="none" />
        </G>
      );
    default:
      return (
        <G>
          <Path d="M50.5 47 L51.5 55.5 Q50.5 57.4 48.6 57" stroke={shade} strokeWidth={1.3} fill="none" strokeLinecap="round" />
          <Path d="M46.5 56.4 Q47.6 57.6 48.6 57" stroke={shade} strokeWidth={1} fill="none" />
        </G>
      );
  }
}

function FaceArt({ f, id }: { f: Face; id: string }) {
  const shade = mixHex(f.skin, '#5a2e14', 0.35);
  return (
    <G>
      <Path d={headPath(f.jaw)} fill={`url(#${id}-skin)`} />
      <Ellipse cx={33.6} cy={51} rx={2.8} ry={4.6} fill={mixHex(f.skin, '#000000', 0.1)} />
      <Ellipse cx={66.4} cy={51} rx={2.8} ry={4.6} fill={mixHex(f.skin, '#000000', 0.2)} />
      {f.cheekbones ? <Path d="M37 55 Q41 58 45 57 M63 55 Q59 58 55 57" stroke={shade} strokeOpacity={0.35} strokeWidth={1.2} fill="none" /> : null}
      <EyePair eyes={f.eyes} female={f.female} />
      <BrowPair brows={f.brows} />
      <NoseArt nose={f.nose} shade={shade} />
      {f.female ? (
        <Path d="M46.2 62 Q50 60.6 53.8 62 Q50 64.6 46.2 62 Z" fill="#b5483b" />
      ) : (
        <G>
          <Path d="M46 62.2 Q50 61.4 54 62.2" stroke="#8c4a36" strokeWidth={1.3} fill="none" strokeLinecap="round" />
          <Path d="M47.6 63.8 Q50 64.6 52.4 63.8" stroke={shade} strokeOpacity={0.5} strokeWidth={0.9} fill="none" />
        </G>
      )}
      <Ellipse cx={40.5} cy={57} rx={3.2} ry={1.9} fill="#e0786a" opacity={f.female ? 0.45 : 0.18} />
      <Ellipse cx={59.5} cy={57} rx={3.2} ry={1.9} fill="#e0786a" opacity={f.female ? 0.45 : 0.18} />
      {f.age ? (
        <G stroke={shade} strokeOpacity={0.45} strokeWidth={0.8} fill="none">
          <Path d="M42 39.5 Q50 38 58 39.5" />
          {f.age > 1 ? <Path d="M43.5 37 Q50 35.8 56.5 37 M36.6 50.5 L34.8 49.6 M63.4 50.5 L65.2 49.6 M44 59 Q42 62 43 65 M56 59 Q58 62 57 65" /> : null}
        </G>
      ) : null}
    </G>
  );
}

// ---------- the rulers ----------

const LIGHT = '#eec39b';
const STEPPE = '#e2b07f';
const OLIVE = '#dcaa7c';
const PALE = '#f1cfae';

const LAUREL: [number, number, number][] = [
  [35, 39, -60],
  [38, 34, -45],
  [43, 31, -25],
  [57, 31, 25],
  [62, 34, 45],
  [65, 39, 60],
];

const LOOKS: Partial<Record<CivId, Look>> = {
  // Atilla — fur kalpak with a gold top, deep-set fierce eyes, long drooping moustache, small beard
  europeanHuns: {
    face: { skin: STEPPE, jaw: 'square', eyes: 'narrow', nose: 'broad', brows: 'fierce', cheekbones: true, age: 1 },
    robe: '#8e2a1f',
    robeDark: '#5f1a13',
    trim: '#c9a227',
    behind: <Path d="M14 24 Q2 60 16 96" stroke="#6b4423" strokeWidth={3.5} fill="none" />,
    hairBack: <Path d="M33 44 Q30 58 34 66 L38 60 Z M67 44 Q70 58 66 66 L62 60 Z" fill="#1e140c" />,
    collar: <Path d="M26 78 Q50 90 74 78 L76 86 Q50 98 24 86 Z" fill="#7a5a3a" />,
    beard: (
      <G>
        <Path d="M41.5 60.5 Q50 57 58.5 60.5 Q61 68 64 75 Q60.5 70 58 64.5 Q50 62.5 42 64.5 Q39.5 70 36 75 Q39 68 41.5 60.5 Z" fill="#1e140c" />
        <Path d="M47 65 L50 72 L53 65 Z" fill="#1e140c" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M32 38 Q34 22 50 10 Q66 22 68 38 Z" fill="#a12b20" />
        <Path d="M50 10 Q66 22 68 38 L57 38 Q57 22 50 10 Z" fill="#7f1f17" />
        <Circle cx={50} cy={10} r={3.2} fill="#e6b93c" />
        <Path d="M30 39 Q50 31 70 39 Q71 44 66 45 Q50 39 34 45 Q29 44 30 39 Z" fill="#6e4f33" />
        <Path d="M33 40 Q50 34 67 40" stroke="#8e6b46" strokeWidth={2} fill="none" strokeDasharray="1.5 2" />
      </G>
    ),
  },
  // Mete Xan — full wolf pelt over the head and shoulders, black beard
  greatHuns: {
    face: { skin: STEPPE, jaw: 'square', eyes: 'narrow', nose: 'broad', brows: 'thick', cheekbones: true },
    robe: '#5b2c6f',
    robeDark: '#3f1d4d',
    trim: '#c9a227',
    behind: <Path d="M22 96 Q18 60 31 44 L69 44 Q82 60 78 96 Z" fill="#6b7177" />,
    beard: (
      <G>
        <Path d="M36 55 Q37 76 50 78 Q63 76 64 55 Q59 65 50 65 Q41 65 36 55 Z" fill="#1b1410" />
        <Path d="M42 60 Q50 57 58 60 Q50 61.6 42 60 Z" fill="#1b1410" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M30 52 Q28 26 50 24 Q72 26 70 52 Q66 38 50 37 Q34 38 30 52 Z" fill="#6b7177" />
        <Path d="M50 24 Q72 26 70 52 Q66 38 56 37 Z" fill="#575d63" />
        <Path d="M35 30 L37 17 L45 27 Z M65 30 L63 17 L55 27 Z" fill="#575d63" />
        <Path d="M38 27 L38.6 20 L42.6 26 Z M62 27 L61.4 20 L57.4 26 Z" fill="#b48c86" />
        <Path d="M40 30 Q50 25 60 30 L58 38 Q50 44 42 38 Z" fill="#7d838a" />
        <Path d="M43 37 Q50 46 57 37 L55 39 Q50 43 45 39 Z" fill="#33373b" />
        <Path d="M45 39 L46 42 L47 39 M53 39 L54 42 L55 39" fill="#fff" />
        <Circle cx={50} cy={37.6} r={1.8} fill="#111" />
        <Path d="M42 31 L46 32 M58 31 L54 32" stroke="#f1c40f" strokeWidth={1.6} strokeLinecap="round" />
      </G>
    ),
  },
  // Fatih Sultan Mehmet — after Bellini (1480): huge white turban, red kavuk top, hooked nose, reddish beard, fur collar
  ottoman: {
    face: { skin: LIGHT, jaw: 'long', eyes: 'almond', nose: 'hooked', brows: 'thin', age: 1 },
    robe: '#8b1e1e',
    robeDark: '#5e1414',
    trim: '#d4ac0d',
    collar: <Path d="M24 80 Q30 70 40 70 L50 80 L60 70 Q70 70 76 80 L78 90 Q50 84 22 90 Z" fill="#7a5c3e" />,
    beard: <Path d="M37 54 Q37.5 76 50 79 Q62.5 76 63 54 Q59 63 50 63.5 Q41 63 37 54 Z M42.5 60.5 Q50 58 57.5 60.5 Q50 62 42.5 60.5 Z" fill="#7a4022" />,
    hat: (
      <G>
        <Ellipse cx={50} cy={31} rx={25} ry={15} fill="#fbfaf4" />
        <Path d="M26 30 Q50 21 74 30 M26 35 Q50 26 74 35 M28 25 Q50 17 72 25 M30 39 Q50 31 70 39" stroke="#dedbd0" strokeWidth={1.6} fill="none" />
        <Path d="M50 16 Q74 18 75 31 Q72 40 60 44 Q70 30 50 16 Z" fill="#000" opacity={0.06} />
        <Path d="M43 18 Q50 5 57 18 Z" fill="#b71c1c" />
        <Path d="M50 6 L50 18" stroke="#8b1414" strokeWidth={1} />
      </G>
    ),
  },
  // Şah İsmayıl — after the Uffizi portrait: Qızılbaş taj, full young face, big moustache, no beard
  safavid: {
    face: { skin: LIGHT, jaw: 'round', eyes: 'almond', nose: 'straight', brows: 'thick' },
    robe: '#b03a12',
    robeDark: '#7c280c',
    trim: '#f4d03f',
    collar: <Path d="M42 72 L50 92 L58 72" stroke="#f4d03f" strokeWidth={2.5} fill="none" />,
    beard: <Path d="M38 61.5 Q43 56 50 59 Q57 56 62 61.5 Q63.5 63.5 65 63 Q61 59.6 50 61.6 Q39 59.6 35 63 Q36.5 63.5 38 61.5 Z" fill="#1b1410" />,
    hat: (
      <G>
        <Rect x={43.5} y={0} width={13} height={33} rx={5.5} fill="#c0281f" />
        <Path d="M46.5 3 L46.5 31 M50 2 L50 31 M53.5 3 L53.5 31" stroke="#8e1a14" strokeWidth={1.1} />
        <Ellipse cx={50} cy={36} rx={21} ry={8.5} fill="#fbfaf4" />
        <Path d="M30 35 Q50 29 70 35 M30 39.5 Q50 33.5 70 39.5" stroke="#dedbd0" strokeWidth={1.5} fill="none" />
        <Path d="M61 30 Q72 15 67 6 Q64 19 58.5 30 Z" fill="#1a1a1a" />
      </G>
    ),
  },
  // Bilgə Xaqan — golden crown with a spread-winged bird (Orkhon finds), braids, thin moustache
  gokturk: {
    face: { skin: STEPPE, jaw: 'round', eyes: 'narrow', nose: 'broad', brows: 'thin', cheekbones: true },
    robe: '#1f5f8b',
    robeDark: '#154466',
    trim: '#f1c40f',
    hairBack: (
      <G>
        <Path d="M34 44 Q30 62 33 82" stroke="#1b1410" strokeWidth={4.5} fill="none" strokeLinecap="round" />
        <Path d="M66 44 Q70 62 67 82" stroke="#1b1410" strokeWidth={4.5} fill="none" strokeLinecap="round" />
      </G>
    ),
    collar: <Path d="M30 76 L70 76" stroke="#f1c40f" strokeWidth={3} />,
    beard: <Path d="M41 60.5 Q50 57.5 59 60.5 Q55 62.5 50 61.8 Q45 62.5 41 60.5 Z M48.5 66 L50 69.5 L51.5 66 Z" fill="#1b1410" />,
    hat: (
      <G>
        <Path d="M32 39 L32 27 L38 31 L44 22 L50 28 L56 22 L62 31 L68 27 L68 39 Z" fill="#f1c40f" stroke="#a67c00" strokeWidth={1.2} />
        <Path d="M32 35 L68 35" stroke="#a67c00" strokeWidth={1} />
        <Circle cx={50} cy={33} r={2.6} fill="#c0392b" />
        <Circle cx={40} cy={33.5} r={1.6} fill="#2e86c1" />
        <Circle cx={60} cy={33.5} r={1.6} fill="#2e86c1" />
        <Path
          d="M50 17 Q43 9 34 11 Q41 12.5 44.5 17 Q39 15.5 35.5 18 Q43 18 46.5 20.5 L50 23 L53.5 20.5 Q57 18 64.5 18 Q61 15.5 55.5 17 Q59 12.5 66 11 Q57 9 50 17 Z"
          fill="#f1c40f"
          stroke="#a67c00"
          strokeWidth={0.8}
        />
        <Circle cx={50} cy={14.6} r={2.4} fill="#f1c40f" stroke="#a67c00" strokeWidth={0.8} />
        <Path d="M52 14.6 L54.4 15.4 L52 16.2 Z" fill="#a67c00" />
      </G>
    ),
  },
  // Alp Arslan — tall cap with white fur, famously long moustache, bow and quiver
  seljuk: {
    face: { skin: OLIVE, jaw: 'oval', eyes: 'almond', nose: 'straight', brows: 'thick', cheekbones: true },
    robe: '#0f7a64',
    robeDark: '#0a5747',
    trim: '#ecf0f1',
    behind: (
      <G>
        <Rect x={72} y={56} width={8} height={30} rx={2} fill="#6b4423" transform="rotate(15 76 70)" />
        <Path d="M74 56 L72 46 M78 56 L78 45 M82 57 L84 47" stroke="#ecf0f1" strokeWidth={2} />
      </G>
    ),
    beard: <Path d="M42 60 Q50 56 58 60 Q66 60.5 76 54 Q68 63.5 57.6 62 Q50 60.8 42.4 62 Q32 63.5 24 54 Q34 60.5 42 60 Z" fill="#20150d" />,
    hat: (
      <G>
        <Path d="M35 37 Q37 9 50 6 Q63 9 65 37 Z" fill="#117a65" />
        <Path d="M50 6 Q63 9 65 37 L56 37 Q56 14 50 6 Z" fill="#0b5e4e" />
        <Path d="M33 37 Q50 31 67 37 Q68 42 63 42 Q50 37.5 37 42 Q32 42 33 37 Z" fill="#f2f3f4" />
      </G>
    ),
  },
  // Əmir Teymur — after Gerasimov: old, high cheekbones, grey beard, white turban over a steel cap, sword
  timurid: {
    face: { skin: STEPPE, jaw: 'square', eyes: 'narrow', nose: 'broad', brows: 'grey', cheekbones: true, age: 2 },
    robe: '#3d4f50',
    robeDark: '#2a3738',
    trim: '#d4ac0d',
    behind: (
      <G>
        <Path d="M80 28 L84 30 L72 86 L68 85 Z" fill="#c6d0d1" />
        <Rect x={64} y={80} width={14} height={4} rx={1} fill="#7d6608" transform="rotate(12 71 82)" />
      </G>
    ),
    collar: <Path d="M34 80 Q50 75 66 80" stroke="#d4ac0d" strokeWidth={2} fill="none" />,
    beard: <Path d="M36 54 Q38 82 50 84 Q62 82 64 54 Q60 64 50 65 Q40 64 36 54 Z M42 60 Q50 57 58 60 Q50 61.6 42 60 Z" fill="#d6d8d8" />,
    hat: (
      <G>
        <Path d="M35 36 Q35 17 50 7 Q65 17 65 36 Z" fill="#9aa6a7" />
        <Path d="M50 7 Q65 17 65 36 L57 36 Q57 18 50 7 Z" fill="#7f8c8d" />
        <Ellipse cx={50} cy={37} rx={20} ry={7} fill="#fbfaf4" />
        <Path d="M31 36.5 Q50 31 69 36.5 M32 40 Q50 34.5 68 40" stroke="#dedbd0" strokeWidth={1.4} fill="none" />
      </G>
    ),
  },
  // Batu Xan — Mongol: hat with an upturned brim, braids behind the ears, thin moustache and tuft
  goldenHorde: {
    face: { skin: STEPPE, jaw: 'round', eyes: 'narrow', nose: 'broad', brows: 'thin', cheekbones: true },
    robe: '#b8860b',
    robeDark: '#845f06',
    trim: '#5d3a1a',
    hairBack: <Path d="M33 47 Q29 58 33 66 M67 47 Q71 58 67 66" stroke="#1b1410" strokeWidth={4} fill="none" strokeLinecap="round" />,
    collar: <Path d="M50 72 L40 98 M50 72 L60 98" stroke="#5d3a1a" strokeWidth={3} />,
    beard: (
      <G>
        <Path d="M41.5 60 Q46 57.5 50 59.4 Q54 57.5 58.5 60" stroke="#1b1410" strokeWidth={1.8} fill="none" strokeLinecap="round" />
        <Path d="M48 65 L50 71 L52 65 Z" fill="#1b1410" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M36 35 Q37 15 50 13 Q63 15 64 35 Z" fill="#8e2a1f" />
        <Path d="M50 13 Q63 15 64 35 L56 35 Q56 17 50 13 Z" fill="#6e1f16" />
        <Path d="M27 37 Q29 28 40 30 L60 30 Q71 28 73 37 Q50 44 27 37 Z" fill="#3e2723" />
        <Circle cx={50} cy={11} r={3.6} fill="#e6b93c" />
      </G>
    ),
  },
  // Tomris — Saka queen: tall pointed golden hat (Issyk style), long braids, earrings, bow
  massagetae: {
    face: { skin: STEPPE, jaw: 'oval', eyes: 'almond', nose: 'straight', brows: 'thin', female: true, cheekbones: true },
    robe: '#8f3a0a',
    robeDark: '#622706',
    trim: '#f1c40f',
    behind: <Path d="M84 26 Q94 60 82 94" stroke="#6b4423" strokeWidth={3.5} fill="none" />,
    hairBack: (
      <G>
        <Path d="M33 42 Q27 66 31 92" stroke="#2d1a0e" strokeWidth={5.5} fill="none" strokeLinecap="round" />
        <Path d="M67 42 Q73 66 69 92" stroke="#2d1a0e" strokeWidth={5.5} fill="none" strokeLinecap="round" />
        <Path d="M29 60 h4 M29 68 h4 M29 76 h4 M67 60 h4 M67 68 h4 M67 76 h4" stroke="#f1c40f" strokeWidth={1.5} />
      </G>
    ),
    collar: (
      <G>
        <Path d="M36 76 Q50 70 64 76" stroke="#f1c40f" strokeWidth={2} fill="none" />
        <Circle cx={33.6} cy={58} r={2.2} fill="#f1c40f" />
        <Circle cx={66.4} cy={58} r={2.2} fill="#f1c40f" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M35 39 L50 0 L65 39 Z" fill="#1c1c1c" />
        <Path d="M50 0 L65 39 L56 39 Z" fill="#000" opacity={0.25} />
        <Path d="M38 35 L62 35 M41 27 L59 27 M44 19 L56 19 M47 11 L53 11" stroke="#f1c40f" strokeWidth={2} />
        <Path d="M50 0 L46 10 L54 10 Z" fill="#f1c40f" />
        <Ellipse cx={50} cy={39} rx={17} ry={4} fill="#f1c40f" />
      </G>
    ),
  },
  // Kir II — Achaemenid crenellated crown, long squared and curled beard
  persia: {
    face: { skin: OLIVE, jaw: 'oval', eyes: 'almond', nose: 'roman', brows: 'thick' },
    robe: '#4a235a',
    robeDark: '#32173d',
    trim: '#f4d03f',
    hairBack: <Path d="M33 42 Q30 60 36 68 L64 68 Q70 60 67 42 Z" fill="#1b1410" />,
    collar: <Path d="M30 84 L70 84" stroke="#f4d03f" strokeWidth={2.5} />,
    beard: (
      <G>
        <Path d="M36 54 L36 80 L64 80 L64 54 Q60 64 50 65 Q40 64 36 54 Z" fill="#1b1410" />
        <Path d="M38.5 69 h23 M38.5 74 h23" stroke="#4a3526" strokeWidth={1.6} strokeDasharray="2 1.6" />
        <Path d="M42 60 Q50 57 58 60 Q50 61.6 42 60 Z" fill="#1b1410" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M34 39 L34 18 L39 18 L39 13 L44 13 L44 18 L48 18 L48 11 L52 11 L52 18 L56 18 L56 13 L61 13 L61 18 L66 18 L66 39 Z" fill="#f1c40f" stroke="#a67c00" strokeWidth={1.2} />
        <Path d="M34 31 L66 31" stroke="#a67c00" strokeWidth={1.2} />
        <Circle cx={42} cy={35} r={1.5} fill="#c0392b" />
        <Circle cx={50} cy={35} r={1.5} fill="#2e86c1" />
        <Circle cx={58} cy={35} r={1.5} fill="#c0392b" />
      </G>
    ),
  },
  // Makedoniyalı İsgəndər — after his busts: young, clean-shaven, wavy hair with the anastole, royal diadem
  macedon: {
    face: { skin: PALE, jaw: 'oval', eyes: 'round', nose: 'roman', brows: 'thin' },
    robe: '#a8641c',
    robeDark: '#7a4812',
    trim: '#f5cba7',
    hairBack: <Path d="M31 44 Q27 64 36 72 L40 60 Z M69 44 Q73 64 64 72 L60 60 Z" fill="#a0621f" />,
    collar: (
      <G>
        <Path d="M28 78 Q50 70 72 78 L70 100 L30 100 Z" fill="#d4a017" />
        <Path d="M38 84 Q50 90 62 84 M40 92 Q50 97 60 92" stroke="#a67c00" strokeWidth={1.5} fill="none" />
        <Circle cx={50} cy={86} r={3} fill="#c0392b" />
      </G>
    ),
    hairFront: (
      <G>
        <Path d="M32 46 Q30 28 44 26 Q47 20 54 24 Q66 24 68 46 Q64 36 56 35 Q52 30 48 34 Q38 35 32 46 Z" fill="#b5722a" />
        <Path d="M46 34 Q49 26 53 30" stroke="#8a5419" strokeWidth={1.4} fill="none" />
        <Path d="M38 38 Q42 33 46 35 M56 35 Q60 33 64 38" stroke="#8a5419" strokeWidth={1.2} fill="none" />
        <Path d="M33 40 Q50 33 67 40" stroke="#f4f1ea" strokeWidth={2} fill="none" />
      </G>
    ),
  },
  // Yuli Sezar — after the Tusculum bust: lean face, receding hair, laurel wreath, toga
  rome: {
    face: { skin: PALE, jaw: 'long', eyes: 'almond', nose: 'roman', brows: 'thin', cheekbones: true, age: 1 },
    robe: '#efe9dc',
    robeDark: '#d6cdb9',
    trim: '#7d3c98',
    collar: (
      <G>
        <Path d="M36 70 Q48 84 40 100" stroke="#7d3c98" strokeWidth={4} fill="none" />
        <Path d="M64 72 Q54 80 60 100" stroke="#cfc6b2" strokeWidth={3} fill="none" />
      </G>
    ),
    hairFront: <Path d="M34 46 Q34 34 42 34 Q50 37 58 34 Q66 34 66 46 Q62 40 58 40 Q50 42 42 40 Q38 40 34 46 Z" fill="#6e4b2a" />,
    hat: (
      <G>
        <Path d="M33 43 Q36 31 50 29 Q64 31 67 43" stroke="#1e8449" strokeWidth={2} fill="none" />
        {LAUREL.map(([x, y, r]) => (
          <Ellipse key={x} cx={x} cy={y} rx={2.2} ry={4.6} fill="#27ae60" transform={`rotate(${r} ${x} ${y})`} />
        ))}
      </G>
    ),
  },
  // Napoleon Bonapart — bicorne worn sideways with cockade, forelock, blue coat, gold epaulettes
  france: {
    face: { skin: PALE, jaw: 'round', eyes: 'almond', nose: 'straight', brows: 'thick' },
    robe: '#1f3a93',
    robeDark: '#152867',
    trim: '#ecf0f1',
    collar: (
      <G>
        <Path d="M22 82 Q28 72 38 74 L36 82 Z M78 82 Q72 72 62 74 L64 82 Z" fill="#f1c40f" />
        <Path d="M44 72 L50 84 L56 72 Z" fill="#fdfefe" />
        <Path d="M38 72 L44 72 L50 84 L40 80 Z M62 72 L56 72 L50 84 L60 80 Z" fill="#c0392b" />
        <Path d="M46 90 L54 90 M46 96 L54 96" stroke="#d4ac0d" strokeWidth={2} />
      </G>
    ),
    hairFront: <Path d="M36 40 Q37 33 46 33.5 Q44 36 45.5 39 Q41 37.5 36 40 Z" fill="#3b2314" />,
    hat: (
      <G>
        <Path d="M14 37 Q28 18 50 21 Q72 18 86 37 Q72 31 50 31 Q28 31 14 37 Z" fill="#1c1c1c" />
        <Path d="M18 36 Q50 27 82 36" stroke="#d4ac0d" strokeWidth={1.5} fill="none" />
        <Circle cx={63} cy={28} r={3.4} fill="#2e86c1" />
        <Circle cx={63} cy={28} r={2.2} fill="#fff" />
        <Circle cx={63} cy={28} r={1} fill="#c0392b" />
      </G>
    ),
  },
  // Babur — Timurid-Mughal: white turban with jewel and plume, dark beard, green robe
  mughal: {
    face: { skin: OLIVE, jaw: 'oval', eyes: 'almond', nose: 'roman', brows: 'thick', cheekbones: true },
    robe: '#1e7d4f',
    robeDark: '#135536',
    trim: '#f1c40f',
    collar: <Path d="M40 72 Q50 80 60 72 L58 88 Q50 92 42 88 Z" fill="#e8d9a8" />,
    beard: <Path d="M38 55 Q39 74 50 76 Q61 74 62 55 Q58 64 50 64.5 Q42 64 38 55 Z M42.5 60.5 Q50 57.6 57.5 60.5 Q50 62 42.5 60.5 Z" fill="#1b1410" />,
    hat: (
      <G>
        <Path d="M30 40 Q30 22 50 20 Q70 22 70 40 Q50 33 30 40 Z" fill="#fbfaf4" />
        <Path d="M31 36 Q50 27 69 36 M32 31 Q50 23 68 31" stroke="#dedbd0" strokeWidth={1.5} fill="none" />
        <Circle cx={50} cy={30} r={3} fill="#c0392b" stroke="#f1c40f" strokeWidth={1} />
        <Path d="M50 27 Q46 14 52 6 Q53 16 50 27" fill="#fafafa" stroke="#d4ac0d" strokeWidth={0.8} />
      </G>
    ),
  },
  // Şivaji — saffron pagdi with jewel, pointed beard, long moustache, earrings
  maratha: {
    face: { skin: '#c98e5e', jaw: 'long', eyes: 'almond', nose: 'roman', brows: 'thick' },
    robe: '#f5f5f0',
    robeDark: '#d8d4c8',
    trim: '#ff9933',
    collar: (
      <G>
        <Path d="M40 74 Q50 84 60 74" stroke="#c0392b" strokeWidth={2} fill="none" />
        <Circle cx={33.6} cy={57} r={1.8} fill="#f1c40f" />
        <Circle cx={66.4} cy={57} r={1.8} fill="#f1c40f" />
      </G>
    ),
    beard: (
      <G>
        <Path d="M43 63 Q50 66 57 63 L50 80 Z" fill="#1b1410" />
        <Path d="M40 60.5 Q45 56.5 50 59 Q55 56.5 60 60.5 Q64 59 66 56 Q63 62.5 50 61.4 Q37 62.5 34 56 Q36 59 40 60.5 Z" fill="#1b1410" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M31 40 Q31 22 50 21 Q69 22 69 40 Q50 34 31 40 Z" fill="#ff9933" />
        <Path d="M32 35 Q50 26 68 35 M33 30 Q50 22 67 30" stroke="#e67e22" strokeWidth={1.6} fill="none" />
        <Circle cx={50} cy={29} r={2.6} fill="#2e86c1" stroke="#f1c40f" strokeWidth={1} />
        <Path d="M53 25 Q60 16 58 9" stroke="#f1c40f" strokeWidth={1.6} fill="none" />
      </G>
    ),
  },
  // I Pyotr — long dark curls, thin moustache, green Preobrazhensky coat with blue sash
  russia: {
    face: { skin: PALE, jaw: 'oval', eyes: 'round', nose: 'straight', brows: 'thick' },
    robe: '#1b5e20',
    robeDark: '#103d14',
    trim: '#c62828',
    hairBack: (
      <G>
        <Path d="M30 40 Q24 60 32 74 Q36 70 36 62 Q34 52 36 44 Z" fill="#2b1a10" />
        <Path d="M70 40 Q76 60 68 74 Q64 70 64 62 Q66 52 64 44 Z" fill="#2b1a10" />
      </G>
    ),
    hairFront: <Path d="M33 46 Q32 30 50 29 Q68 30 67 46 Q62 37 50 37 Q38 37 33 46 Z" fill="#2b1a10" />,
    collar: <Path d="M28 92 L72 76 L74 82 L30 98 Z" fill="#1e88e5" />,
    beard: <Path d="M43.5 60.4 Q47 58.6 50 59.8 Q53 58.6 56.5 60.4" stroke="#2b1a10" strokeWidth={1.4} fill="none" strokeLinecap="round" />,
  },
  // V Karl — Habsburg jaw, short beard, black cap, Golden Fleece chain
  spain: {
    face: { skin: PALE, jaw: 'long', eyes: 'almond', nose: 'roman', brows: 'thin', age: 1 },
    robe: '#1c1c1c',
    robeDark: '#000000',
    trim: '#d4ac0d',
    collar: (
      <G>
        <Path d="M34 76 Q50 88 66 76" stroke="#d4ac0d" strokeWidth={2.2} fill="none" strokeDasharray="3 1.5" />
        <Path d="M47 86 L53 86 L50 92 Z" fill="#d4ac0d" />
      </G>
    ),
    beard: <Path d="M38 56 Q39 72 50 75 Q61 72 62 56 Q58 65 50 66 Q42 65 38 56 Z M43 60.5 Q50 58 57 60.5 Q50 62 43 60.5 Z" fill="#7a5a3a" />,
    hairFront: <Path d="M34 45 Q34 36 50 35 Q66 36 66 45 Q60 40 50 40 Q40 40 34 45 Z" fill="#8a6440" />,
    hat: (
      <G>
        <Ellipse cx={50} cy={34} rx={19} ry={6} fill="#1c1c1c" />
        <Path d="M36 34 Q38 24 50 23 Q62 24 64 34 Z" fill="#262626" />
      </G>
    ),
  },
  // Böyük Fridrix — black tricorne, white powdered wig, blue Prussian coat, older
  prussia: {
    face: { skin: PALE, jaw: 'long', eyes: 'round', nose: 'roman', brows: 'thin', age: 2 },
    robe: '#1a237e',
    robeDark: '#0f1550',
    trim: '#c62828',
    hairBack: <Path d="M32 44 Q30 56 34 62 Q38 58 37 50 Z M68 44 Q70 56 66 62 Q62 58 63 50 Z" fill="#eceff1" />,
    collar: (
      <G>
        <Path d="M40 72 L50 80 L60 72 L60 76 L50 84 L40 76 Z" fill="#c62828" />
        <Path d="M60 84 L68 80 L70 86 L62 90 Z" fill="#f1c40f" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M22 36 Q34 20 50 24 Q66 20 78 36 Q64 32 50 34 Q36 32 22 36 Z" fill="#1c1c1c" />
        <Path d="M24 35 Q50 28 76 35" stroke="#eceff1" strokeWidth={1.2} fill="none" />
      </G>
    ),
  },
  // I Elizabet — red curls, pale face, crown, white ruff collar and pearls
  england: {
    face: { skin: '#f6dcc4', jaw: 'oval', eyes: 'almond', nose: 'roman', brows: 'thin', female: true },
    robe: '#5b1a1a',
    robeDark: '#3d1010',
    trim: '#f1c40f',
    hairBack: <Path d="M31 40 Q27 54 32 62 Q36 56 36 48 Z M69 40 Q73 54 68 62 Q64 56 64 48 Z" fill="#c0562a" />,
    hairFront: (
      <G>
        <Path d="M33 44 Q32 30 50 29 Q68 30 67 44 Q62 36 50 36 Q38 36 33 44 Z" fill="#c0562a" />
        <Path d="M38 36 q2 -3 4 0 q2 -3 4 0 q2 -3 4 0 q2 -3 4 0 q2 -3 4 0" stroke="#9c4220" strokeWidth={1} fill="none" />
      </G>
    ),
    collar: (
      <G>
        <Path d="M24 74 Q37 64 50 72 Q63 64 76 74 Q63 80 50 76 Q37 80 24 74 Z" fill="#fafafa" stroke="#e0e0e0" strokeWidth={1} />
        <Path d="M38 82 Q50 90 62 82" stroke="#fdfdfd" strokeWidth={2} fill="none" strokeDasharray="1.6 1.6" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M38 31 L38 23 L42 27 L46 20 L50 26 L54 20 L58 27 L62 23 L62 31 Z" fill="#f1c40f" stroke="#a67c00" strokeWidth={1} />
        <Circle cx={50} cy={28} r={1.8} fill="#c0392b" />
      </G>
    ),
  },
  // Qin Şi Huanq — mianguan crown with bead strings, black robe, moustache and goatee
  china: {
    face: { skin: '#eac8a0', jaw: 'oval', eyes: 'narrow', nose: 'straight', brows: 'thick' },
    robe: '#1c1c1c',
    robeDark: '#050505',
    trim: '#c62828',
    hairFront: <Path d="M34 44 Q34 32 50 31 Q66 32 66 44 Q60 38 50 38 Q40 38 34 44 Z" fill="#1b1410" />,
    collar: <Path d="M40 72 L56 90 M60 72 L50 82" stroke="#c62828" strokeWidth={3} fill="none" />,
    beard: (
      <G>
        <Path d="M42 60.5 Q46 58 50 59.6 Q54 58 58 60.5 Q61 63 62 66 Q58 62 50 61.6 Q42 62 38 66 Q39 63 42 60.5 Z" fill="#1b1410" />
        <Path d="M48 65 L50 73 L52 65 Z" fill="#1b1410" />
      </G>
    ),
    hat: (
      <G>
        <Rect x={44} y={22} width={12} height={10} fill="#1c1c1c" />
        <Path d="M24 22 L76 18 L76 22 L24 26 Z" fill="#1c1c1c" />
        {[28, 33, 38, 62, 67, 72].map((x) => (
          <Path key={x} d={`M${x} ${x < 50 ? 25 : 21} L${x} ${x < 50 ? 37 : 33}`} stroke="#f1c40f" strokeWidth={1.2} strokeDasharray="1.6 1.4" />
        ))}
      </G>
    ),
  },
  // Çingiz Xan — after the Yuan court portrait: white hat with fur rim, grey sparse beard, braids
  mongols: {
    face: { skin: STEPPE, jaw: 'round', eyes: 'narrow', nose: 'broad', brows: 'grey', cheekbones: true, age: 2 },
    robe: '#f5f5f0',
    robeDark: '#d6d3c6',
    trim: '#5d4037',
    hairBack: <Path d="M33 47 Q29 58 33 68 M67 47 Q71 58 67 68" stroke="#bdbdbd" strokeWidth={4} fill="none" strokeLinecap="round" />,
    collar: <Path d="M40 72 Q50 78 60 72 L64 100 M40 72 L36 100" stroke="#5d4037" strokeWidth={3} fill="none" />,
    beard: (
      <G>
        <Path d="M41.5 60 Q46 57.4 50 59.2 Q54 57.4 58.5 60" stroke="#d0d0d0" strokeWidth={1.8} fill="none" strokeLinecap="round" />
        <Path d="M44 64 Q50 66 56 64 L52 78 L50 80 L48 78 Z" fill="#d0d0d0" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M34 36 Q35 18 50 16 Q65 18 66 36 Z" fill="#fafafa" />
        <Path d="M50 16 Q65 18 66 36 L58 36 Q58 20 50 16 Z" fill="#e0e0e0" />
        <Path d="M31 38 Q50 30 69 38 Q70 43 65 43 Q50 37 35 43 Q30 43 31 38 Z" fill="#6d4c41" />
      </G>
    ),
  },
  // Oda Nobunaqa — after his portrait: black eboshi cap, thin moustache, kamishimo with wide shoulders
  japan: {
    face: { skin: '#eac8a0', jaw: 'long', eyes: 'narrow', nose: 'straight', brows: 'thin' },
    robe: '#5d4037',
    robeDark: '#3e2a24',
    trim: '#eceff1',
    behind: <Path d="M14 80 L36 70 L64 70 L86 80 L80 90 L20 90 Z" fill="#8d6e63" />,
    collar: <Path d="M42 72 L50 86 L58 72" stroke="#eceff1" strokeWidth={3} fill="none" />,
    beard: (
      <G>
        <Path d="M42.5 60.4 Q46.5 58.4 50 59.6 Q53.5 58.4 57.5 60.4" stroke="#1b1410" strokeWidth={1.3} fill="none" strokeLinecap="round" />
        <Path d="M48.6 66 L50 70 L51.4 66 Z" fill="#1b1410" />
      </G>
    ),
    hat: (
      <G>
        <Path d="M38 36 Q38 22 48 14 Q58 16 62 36 Z" fill="#1c1c1c" />
        <Path d="M48 14 Q58 16 62 36 L55 36 Q55 20 48 14 Z" fill="#000" />
        <Path d="M36 36 L64 36" stroke="#1c1c1c" strokeWidth={2.4} />
      </G>
    ),
  },
};

/** Painted portraits (Nano Banana). Rulers without one fall back to the vector drawing below. */
const PHOTO: Partial<Record<CivId, ImageSourcePropType>> = {
  europeanHuns: require('../../assets/portraits/europeanHuns.webp'),
  greatHuns: require('../../assets/portraits/greatHuns.webp'),
  ottoman: require('../../assets/portraits/ottoman.webp'),
  safavid: require('../../assets/portraits/safavid.webp'),
  gokturk: require('../../assets/portraits/gokturk.webp'),
  seljuk: require('../../assets/portraits/seljuk.webp'),
  timurid: require('../../assets/portraits/timurid.webp'),
  goldenHorde: require('../../assets/portraits/goldenHorde.webp'),
  massagetae: require('../../assets/portraits/massagetae.webp'),
  persia: require('../../assets/portraits/persia.webp'),
  macedon: require('../../assets/portraits/macedon.webp'),
  rome: require('../../assets/portraits/rome.webp'),
  france: require('../../assets/portraits/france.webp'),
  mughal: require('../../assets/portraits/mughal.webp'),
  maratha: require('../../assets/portraits/maratha.webp'),
  russia: require('../../assets/portraits/russia.webp'),
  spain: require('../../assets/portraits/spain.webp'),
  prussia: require('../../assets/portraits/prussia.webp'),
  england: require('../../assets/portraits/england.webp'),
  china: require('../../assets/portraits/china.webp'),
};

/** `ruler` = which of the state's three rulers leads (0-2); missing = the state's default king */
export const KingPortrait = memo(function KingPortrait({ civ, ruler, size = 64 }: { civ: CivId; ruler?: number; size?: number }) {
  const photo = rulerPhoto(civ, ruler) ?? PHOTO[civ];
  if (photo) return <Image source={photo} style={{ width: size, height: size }} resizeMode="contain" />;
  return <VectorPortrait civ={civ} size={size} />;
});

/**
 * Stand-in for states that have no drawing or painted portrait yet: a steppe kalpak and beard
 * for Turkic states, a gold crown for the others, robe in the state's colour.
 */
function plainLook(civ: CivId): Look {
  const c = CIVS[civ];
  const robe = c.color;
  const turk = c.group === 'turk';
  return {
    face: { skin: turk ? STEPPE : OLIVE, jaw: 'square', eyes: turk ? 'narrow' : 'round', nose: 'straight', brows: 'thick', cheekbones: turk },
    robe,
    robeDark: mixHex(robe, '#000000', 0.35),
    trim: '#c9a227',
    beard: <Path d="M38 57 Q39 74 50 76 Q61 74 62 57 Q57 65 50 65 Q43 65 38 57 Z" fill="#2b1d14" />,
    hat: turk ? (
      <G>
        <Path d="M33 40 Q34 18 50 14 Q66 18 67 40 Z" fill={mixHex(robe, '#000000', 0.15)} />
        <Path d="M30 40 Q50 32 70 40 Q71 45 66 46 Q50 40 34 46 Q29 45 30 40 Z" fill="#6e4f33" />
      </G>
    ) : (
      <G>
        <Path d="M32 40 L34 22 L41 31 L50 18 L59 31 L66 22 L68 40 Z" fill="#e6b93c" stroke="#a8801f" strokeWidth={1} />
        <Circle cx={50} cy={33} r={2.4} fill={robe} />
      </G>
    ),
  };
}

function VectorPortrait({ civ, size }: { civ: CivId; size: number }) {
  const l = LOOKS[civ] ?? plainLook(civ);
  const id = `kp-${civ}`;
  const f = l.face;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`${id}-skin`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={mixHex(f.skin, '#ffffff', 0.15)} />
          <Stop offset="0.55" stopColor={f.skin} />
          <Stop offset="1" stopColor={mixHex(f.skin, '#5a2e14', 0.28)} />
        </LinearGradient>
        <LinearGradient id={`${id}-robe`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={mixHex(l.robe, '#ffffff', 0.12)} />
          <Stop offset="0.6" stopColor={l.robe} />
          <Stop offset="1" stopColor={l.robeDark} />
        </LinearGradient>
        <RadialGradient id={`${id}-glow`} cx="50%" cy="40%" r="60%">
          <Stop offset="0" stopColor="#ffffff" stopOpacity={0.18} />
          <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={46} r={46} fill={`url(#${id}-glow)`} />
      {l.behind}
      <Path d="M18 100 Q20 78 36 71 L64 71 Q80 78 82 100 Z" fill={`url(#${id}-robe)`} />
      <Path d="M36 71 L50 81 L64 71" stroke={l.trim} strokeWidth={3} fill="none" />
      {l.collar}
      <Path d="M43.5 62 L43.5 73 Q50 77 56.5 73 L56.5 62 Z" fill={mixHex(f.skin, '#5a2e14', 0.22)} />
      {l.hairBack}
      <FaceArt f={f} id={id} />
      <Ellipse cx={50} cy={40} rx={14} ry={2.6} fill="#000" opacity={0.08} />
      {l.hairFront}
      {l.beard}
      {l.hat}
    </Svg>
  );
}
