/**
 * Vector art for the isometric map: terrain blocks, trees, mountains,
 * animals, buildings, cities and unit tokens. Everything is plain
 * react-native-svg so it looks the same on Android, iOS and web.
 */
import type { ReactNode } from 'react';
import { Circle, Ellipse, G, Line, Path, Polygon, Rect } from 'react-native-svg';

import type { BuildingType, City, Tile, Unit } from '@/game/types';

export const TW = 72; // tile width
export const TH = 36; // tile height (2:1)
export const DEPTH = 9; // block thickness of land tiles

// ---------- colour helpers ----------

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hex(a);
  const [r2, g2, b2] = hex(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `#${((1 << 24) | (m(r1, r2) << 16) | (m(g1, g2) << 8) | m(b1, b2)).toString(16).slice(1)}`;
}
export const shade = (c: string, t: number) => mix(c, '#000000', t);
export const tint = (c: string, t: number) => mix(c, '#ffffff', t);

const TOP: Record<Tile['terrain'], string> = {
  field: '#a5cf5e',
  forest: '#8fbf55',
  mountain: '#b9ad97',
  water: '#5cb8e8',
  ocean: '#3f92d6',
};

export function diamond(cx: number, cy: number, inset = 0): string {
  const hw = TW / 2 - inset;
  const hh = TH / 2 - inset / 2;
  return `${cx},${cy - hh} ${cx + hw},${cy} ${cx},${cy + hh} ${cx - hw},${cy}`;
}

// ---------- terrain block ----------

export function TileBlock({ t, cx, cy, ownerColor, k }: { t: Tile; cx: number; cy: number; ownerColor?: string; k: string }) {
  const land = t.terrain !== 'water' && t.terrain !== 'ocean';
  let top = TOP[t.terrain];
  if (ownerColor && land) top = mix(top, ownerColor, 0.16);
  if (!land) {
    const y = cy + 4;
    return (
      <G key={k}>
        <Polygon points={diamond(cx, y)} fill={top} />
        {t.terrain === 'water' ? (
          <Path d={`M${cx - 14} ${y + 2} q4 -3 8 0 t8 0`} stroke={tint(top, 0.35)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        ) : (
          <Path d={`M${cx - 6} ${y - 4} q3 -2 6 0`} stroke={tint(top, 0.25)} strokeWidth={1.2} fill="none" strokeLinecap="round" />
        )}
      </G>
    );
  }
  const l = `${cx - TW / 2},${cy} ${cx},${cy + TH / 2} ${cx},${cy + TH / 2 + DEPTH} ${cx - TW / 2},${cy + DEPTH}`;
  const r = `${cx},${cy + TH / 2} ${cx + TW / 2},${cy} ${cx + TW / 2},${cy + DEPTH} ${cx},${cy + TH / 2 + DEPTH}`;
  const soil = t.terrain === 'mountain' ? '#8a7d69' : '#9a6b3f';
  return (
    <G key={k}>
      <Polygon points={l} fill={shade(soil, 0.05)} />
      <Polygon points={r} fill={shade(soil, 0.25)} />
      <Polygon points={diamond(cx, cy)} fill={top} />
      <Path d={`M${cx - TW / 2} ${cy} L${cx} ${cy - TH / 2} L${cx + TW / 2} ${cy}`} stroke={tint(top, 0.25)} strokeWidth={1} fill="none" />
    </G>
  );
}

// ---------- decorations ----------

function Pine({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Ellipse cx={0} cy={1} rx={7} ry={2.5} fill="#000" opacity={0.18} />
      <Rect x={-1.5} y={-4} width={3} height={5} fill="#6d4c2f" />
      <Polygon points="0,-24 -8,-10 8,-10" fill="#2f7d3b" />
      <Polygon points="0,-18 -9,-3 9,-3" fill="#2a6e34" />
      <Polygon points="0,-24 0,-10 8,-10" fill="#256330" />
      <Polygon points="0,-18 0,-3 9,-3" fill="#215a2b" />
    </G>
  );
}

function Mountain({ x, y, gold }: { x: number; y: number; gold?: boolean }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Ellipse cx={0} cy={2} rx={20} ry={5} fill="#000" opacity={0.15} />
      <Polygon points="-20,2 -6,-22 8,2" fill="#9d9282" />
      <Polygon points="-6,-22 8,2 -2,2" fill="#7f7466" />
      <Polygon points="-2,2 10,-14 22,2" fill="#a89d8c" />
      <Polygon points="10,-14 22,2 14,2" fill="#867b6c" />
      <Polygon points="-6,-22 -10,-15 -6,-16 -3,-13 -1,-17" fill="#fbfbf8" />
      <Polygon points="10,-14 7,-9 10,-10 12,-8 13,-11" fill="#fbfbf8" />
      {gold ? (
        <G>
          <Polygon points="-4,-4 -2,-8 0,-4 -2,0" fill="#f7c948" />
          <Polygon points="6,-2 7.5,-5 9,-2 7.5,1" fill="#f7c948" />
          <Circle cx={-9} cy={-2} r={1.4} fill="#fff3b0" />
        </G>
      ) : null}
    </G>
  );
}

function Bush({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Ellipse cx={0} cy={2} rx={10} ry={3} fill="#000" opacity={0.15} />
      <Circle cx={-5} cy={-4} r={6} fill="#3f8f3a" />
      <Circle cx={4} cy={-5} r={6.5} fill="#378233" />
      <Circle cx={0} cy={-9} r={6} fill="#47a043" />
      <Circle cx={-4} cy={-7} r={1.8} fill="#e53935" />
      <Circle cx={3} cy={-9} r={1.8} fill="#e53935" />
      <Circle cx={5} cy={-3} r={1.8} fill="#e53935" />
      <Circle cx={-1} cy={-2} r={1.6} fill="#fbc02d" />
    </G>
  );
}

function Deer({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Ellipse cx={0} cy={1} rx={8} ry={2} fill="#000" opacity={0.18} />
      <Path d="M-6 0 L-6 -6 M-3 0 L-3 -6 M3 0 L3 -6 M6 0 L6 -6" stroke="#6b4423" strokeWidth={1.6} />
      <Ellipse cx={0} cy={-8} rx={8} ry={4} fill="#a8703f" />
      <Path d="M6 -10 L9 -17 L12 -16 L10 -10 Z" fill="#a8703f" />
      <Path d="M10 -17 L8 -22 M10 -17 L13 -21 M8 -20 L6 -21" stroke="#5d4127" strokeWidth={1.2} strokeLinecap="round" />
      <Circle cx={-7} cy={-9} r={1.6} fill="#f3e5d0" />
    </G>
  );
}

function Fish({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Ellipse cx={0} cy={0} rx={6} ry={3} fill="#e8f6ff" opacity={0.9} />
      <Polygon points="5,0 10,-3.5 10,3.5" fill="#e8f6ff" opacity={0.9} />
      <Circle cx={-3} cy={-0.5} r={0.9} fill="#2a5d88" />
      <Path d="M-14 6 q4 -3 8 0" stroke="#bfe6fb" strokeWidth={1.2} fill="none" />
    </G>
  );
}

// ---------- buildings ----------

function Building({ type, grow, x, y }: { type: BuildingType; grow: boolean; x: number; y: number }) {
  switch (type) {
    case 'farm': {
      // a golden (or sprouting) field patch with furrows inside the tile
      const hw = TW / 2 - 12;
      const hh = TH / 2 - 6;
      const L = [x - hw, y];
      const T = [x, y - hh];
      const R = [x + hw, y];
      const B = [x, y + hh];
      const rows = [0.2, 0.4, 0.6, 0.8].map((f) => [L[0] + (T[0] - L[0]) * f, L[1] + (T[1] - L[1]) * f, B[0] + (R[0] - B[0]) * f, B[1] + (R[1] - B[1]) * f]);
      return (
        <G>
          <Polygon points={diamond(x, y, 12)} fill={grow ? '#8d6e4a' : '#e9c46a'} />
          {rows.map(([x1, y1, x2, y2], i) => (
            <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={grow ? '#7cb342' : '#c99a2e'} strokeWidth={grow ? 2 : 1.6} strokeDasharray={grow ? '2 3' : undefined} />
          ))}
        </G>
      );
    }
    case 'hunter':
      return (
        <G transform={`translate(${x + 8} ${y + 2})`}>
          <Ellipse cx={0} cy={1} rx={10} ry={3} fill="#000" opacity={0.18} />
          <Polygon points="0,-18 -10,0 10,0" fill="#b07a45" />
          <Polygon points="0,-18 0,0 10,0" fill="#8f6236" />
          <Polygon points="0,-6 -3,0 3,0" fill="#3e2a18" />
          <Path d="M0 -18 L-3 -22 M0 -18 L3 -22" stroke="#5d4127" strokeWidth={1.4} />
        </G>
      );
    case 'gatherer':
      return (
        <G transform={`translate(${x + 10} ${y + 4})`}>
          <Path d="M-8 -6 L8 -6 L6 0 L-6 0 Z" fill="#c68b4a" />
          <Path d="M-7 -4 L7 -4 M-6 -2 L6 -2" stroke="#9c6a35" strokeWidth={0.8} />
          <Circle cx={-3} cy={-8} r={2.6} fill="#e53935" />
          <Circle cx={2} cy={-8.5} r={2.6} fill="#ef5350" />
          <Circle cx={0} cy={-11} r={2.4} fill="#fbc02d" />
        </G>
      );
    case 'lumber':
      return (
        <G transform={`translate(${x + 8} ${y + 4})`}>
          <Rect x={-10} y={-6} width={16} height={4} rx={2} fill="#8d5a2b" />
          <Rect x={-8} y={-10} width={16} height={4} rx={2} fill="#a0693a" />
          <Circle cx={-10} cy={-4} r={2} fill="#e0b47c" />
          <Circle cx={-8} cy={-8} r={2} fill="#e0b47c" />
          <Path d="M10 -14 L4 -4" stroke="#6d4c2f" strokeWidth={1.6} />
          <Path d="M10 -14 L14 -12 L12 -9 Z" fill="#cfd8dc" />
        </G>
      );
    case 'quarry':
      return (
        <G transform={`translate(${x + 6} ${y + 4})`}>
          <Polygon points="-10,0 -10,-6 -2,-8 -2,-2" fill="#cfcac0" />
          <Polygon points="-2,-2 -2,-8 4,-6 4,0" fill="#a8a296" />
          <Polygon points="2,0 2,-5 10,-6 10,-1" fill="#bcb6ab" />
          <Path d="M-6 -12 L0 -16 M-3 -14 L-5 -10" stroke="#6d4c2f" strokeWidth={1.5} />
        </G>
      );
    case 'goldmine':
      return (
        <G transform={`translate(${x + 8} ${y + 4})`}>
          <Path d="M-8 0 L-8 -8 Q0 -16 8 -8 L8 0 Z" fill="#5d4037" />
          <Path d="M-5 0 L-5 -7 Q0 -12 5 -7 L5 0 Z" fill="#1b1410" />
          <Rect x={4} y={-4} width={8} height={4} fill="#8d6e63" />
          <Circle cx={6} cy={-5} r={1.5} fill="#f7c948" />
          <Circle cx={9} cy={-5.5} r={1.5} fill="#f7c948" />
        </G>
      );
    case 'fishery':
      return (
        <G transform={`translate(${x + 4} ${y + 6})`}>
          <Rect x={-12} y={-4} width={14} height={3} fill="#8d6e63" />
          <Path d="M-10 -1 L-10 3 M-2 -1 L-2 3" stroke="#5d4037" strokeWidth={1.4} />
          <Path d="M4 0 Q10 3 16 0 L14 -2 L6 -2 Z" fill="#a1887f" />
          <Path d="M10 -2 L10 -12 L15 -4 Z" fill="#fafafa" />
        </G>
      );
    default:
      return null;
  }
}

/** Little villager badge: worked (green) or idle (grey, "z") */
function Worker({ x, y, worked }: { x: number; y: number; worked: boolean }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Circle cx={0} cy={0} r={6.5} fill={worked ? '#2e7d32' : '#757575'} stroke="#fff" strokeWidth={1.4} />
      {worked ? (
        <G>
          <Circle cx={0} cy={-2} r={2} fill="#f1c9a0" />
          <Path d="M-3 3.5 Q0 -0.5 3 3.5 Z" fill="#fff" />
        </G>
      ) : (
        <Path d="M-2.5 -2.5 L2.5 -2.5 L-2.5 2.5 L2.5 2.5" stroke="#fff" strokeWidth={1.4} fill="none" />
      )}
    </G>
  );
}

// ---------- cities ----------

function House({ x, y, roof, s = 1 }: { x: number; y: number; roof: string; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Polygon points="-8,0 -8,-9 0,-5 0,4" fill="#efe4cf" />
      <Polygon points="0,4 0,-5 8,-9 8,0" fill="#d4c6ab" />
      <Polygon points="-9,-8 -1,-17 1,-4 " fill={roof} />
      <Polygon points="-1,-17 9,-10 1,-4" fill={shade(roof, 0.25)} />
      <Rect x={-5} y={-4} width={3} height={4} fill="#5d4037" transform="skewY(26)" />
    </G>
  );
}

function Tower({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Rect x={-5} y={-26} width={5} height={26} fill="#e6dcc8" />
      <Rect x={0} y={-26} width={5} height={26} fill="#c9bda6" />
      <Polygon points="-7,-26 0,-36 7,-26" fill={color} />
      <Polygon points="0,-36 7,-26 0,-26" fill={shade(color, 0.25)} />
      <Line x1={0} y1={-36} x2={0} y2={-46} stroke="#5d4037" strokeWidth={1.2} />
      <Polygon points="0,-46 9,-43 0,-40" fill={color} />
    </G>
  );
}

export function CityArt({ c, cx, cy, color }: { c: City; cx: number; cy: number; color?: string }) {
  if (!c.owner) {
    // neutral village: thatched huts and smoke
    return (
      <G>
        <Ellipse cx={cx} cy={cy + 2} rx={20} ry={6} fill="#000" opacity={0.12} />
        <G transform={`translate(${cx - 8} ${cy + 2})`}>
          <Rect x={-6} y={-8} width={12} height={8} fill="#d7c29a" />
          <Polygon points="-9,-7 0,-17 9,-7" fill="#b8913e" />
        </G>
        <G transform={`translate(${cx + 9} ${cy + 5})`}>
          <Rect x={-5} y={-7} width={10} height={7} fill="#cdb68b" />
          <Polygon points="-8,-6 0,-15 8,-6" fill="#a98232" />
        </G>
        <Circle cx={cx - 4} cy={cy - 20} r={3} fill="#ffffff" opacity={0.6} />
        <Circle cx={cx - 1} cy={cy - 26} r={4} fill="#ffffff" opacity={0.45} />
      </G>
    );
  }
  const roof = color ?? '#c0392b';
  const parts: ReactNode[] = [];
  parts.push(<Ellipse key="sh" cx={cx} cy={cy + 3} rx={26} ry={8} fill="#000" opacity={0.14} />);
  if (c.walls) {
    parts.push(
      <Polygon key="w" points={diamond(cx, cy + 2, 8)} fill="none" stroke="#9e9e9e" strokeWidth={5} strokeLinejoin="round" />,
      <Polygon key="w2" points={diamond(cx, cy, 8)} fill="none" stroke="#cfcfcf" strokeWidth={3} strokeLinejoin="round" />,
    );
  }
  const spots: [number, number][] = [
    [-10, 2],
    [10, 4],
    [0, 10],
    [-16, -4],
    [16, -2],
  ];
  const houses = Math.min(spots.length, c.level + 1);
  for (let i = houses - 1; i >= 0; i--) {
    const [dx, dy] = spots[i];
    parts.push(<House key={`h${i}`} x={cx + dx} y={cy + dy} roof={roof} s={0.95} />);
  }
  if (c.isCapital || c.level >= 3) parts.push(<Tower key="t" x={cx + 2} y={cy - 2} color={roof} />);
  return <G>{parts}</G>;
}

// ---------- tile decorations ----------

export function TileDecor({ t, cx, cy, me }: { t: Tile; cx: number; cy: number; me: string }) {
  const out: ReactNode[] = [];
  const b = t.building;
  const k = `${t.x},${t.y}`;
  if (t.cityId) return null;
  if (t.terrain === 'forest' && b?.type !== 'lumber') {
    out.push(<Pine key="p1" x={cx - 14} y={cy - 1} s={0.9} />, <Pine key="p2" x={cx + 4} y={cy - 6} s={0.8} />, <Pine key="p3" x={cx + 12} y={cy + 4} />);
  }
  if (t.terrain === 'forest' && b?.type === 'lumber') out.push(<Pine key="p1" x={cx - 14} y={cy} s={0.8} />);
  if (t.terrain === 'mountain') out.push(<Mountain key="m" x={cx - 2} y={cy + 4} gold={t.resource === 'gold'} />);
  if (t.resource === 'fruit' && b?.type !== 'farm') out.push(<Bush key="f" x={cx - 4} y={cy + 4} />);
  if (t.resource === 'animal' && !b) out.push(<Deer key="d" x={cx - 2} y={cy + 6} />);
  if (t.resource === 'fish' && !b) out.push(<Fish key="fi" x={cx} y={cy + 4} />);
  if (b && b.type !== 'road' && b.type !== 'walls') {
    out.push(<Building key="b" type={b.type} grow={b.growIn > 0} x={cx} y={cy} />);
    if (t.owner === me) out.push(<Worker key="w" x={cx + 20} y={cy + 8} worked={b.worked} />);
  }
  return out.length ? <G key={`dec${k}`}>{out}</G> : null;
}

// ---------- fog ----------

export function Cloud({ cx, cy, k }: { cx: number; cy: number; k: string }) {
  return (
    <G key={k}>
      <Polygon points={diamond(cx, cy - 2)} fill="#f4f1ea" />
      <Circle cx={cx - 14} cy={cy - 2} r={10} fill="#fbfaf6" />
      <Circle cx={cx + 2} cy={cy - 8} r={13} fill="#ffffff" />
      <Circle cx={cx + 16} cy={cy - 1} r={9} fill="#f8f6f0" />
    </G>
  );
}

// ---------- unit tokens ----------

type Emblem = 'sword' | 'spear' | 'bow' | 'horse' | 'horsebow' | 'cannon' | 'ship' | 'elephant' | 'star' | 'shield' | 'musket' | 'wolf';

export const UNIT_EMBLEM: Record<Unit['type'], Emblem> = {
  warrior: 'sword',
  spearman: 'spear',
  archer: 'bow',
  rider: 'horse',
  horseArcher: 'horsebow',
  catapult: 'cannon',
  ship: 'ship',
  janissary: 'musket',
  qizilbash: 'horse',
  boru: 'wolf',
  ghulam: 'shield',
  elephant: 'elephant',
  kipchak: 'horse',
  legionary: 'shield',
  guard: 'musket',
  phalanx: 'spear',
  immortal: 'bow',
  sakaArcher: 'horsebow',
  king: 'star',
  commander: 'star',
};

export const ELITE: Unit['type'][] = ['janissary', 'qizilbash', 'boru', 'ghulam', 'elephant', 'kipchak', 'legionary', 'guard', 'phalanx', 'immortal', 'sakaArcher', 'commander'];

/** White emblem drawn in a 24x24 box centred at 0,0 */
export function EmblemArt({ e }: { e: Emblem }) {
  const W = '#ffffff';
  switch (e) {
    case 'sword':
      return (
        <G>
          <Path d="M-7 7 L6 -6" stroke={W} strokeWidth={2.6} strokeLinecap="round" />
          <Path d="M6 -6 L8 -8" stroke={W} strokeWidth={2} strokeLinecap="round" />
          <Path d="M-6 2 L-2 6" stroke={W} strokeWidth={2.2} strokeLinecap="round" />
        </G>
      );
    case 'spear':
      return (
        <G>
          <Path d="M-7 8 L5 -4" stroke={W} strokeWidth={2} strokeLinecap="round" />
          <Polygon points="9,-8 2,-5 5,-2" fill={W} />
        </G>
      );
    case 'bow':
      return (
        <G>
          <Path d="M-4 -9 Q8 0 -4 9" stroke={W} strokeWidth={2.2} fill="none" />
          <Path d="M-4 -9 L-4 9" stroke={W} strokeWidth={1} />
          <Path d="M-8 0 L7 0" stroke={W} strokeWidth={1.6} />
          <Polygon points="9,0 5,-2.5 5,2.5" fill={W} />
        </G>
      );
    case 'horse':
    case 'horsebow':
      return (
        <G>
          <Path d="M-7 8 L-5 0 Q-6 -5 -1 -8 L2 -10 L3 -7 Q8 -5 8 -1 L6 1 L2 -1 L1 3 L3 8 Z" fill={W} />
          {e === 'horsebow' ? <Path d="M-9 -6 Q-12 0 -9 6" stroke={W} strokeWidth={1.6} fill="none" /> : null}
        </G>
      );
    case 'wolf':
      return <Path d="M-8 6 L-6 -2 L-8 -9 L-3 -5 L3 -5 L8 -9 L6 -2 L9 2 L3 3 L0 8 L-3 3 Z" fill={W} />;
    case 'cannon':
      return (
        <G>
          <Path d="M-7 2 L7 -5" stroke={W} strokeWidth={4.5} strokeLinecap="round" />
          <Circle cx={-2} cy={5} r={4} fill="none" stroke={W} strokeWidth={2} />
        </G>
      );
    case 'ship':
      return (
        <G>
          <Path d="M-9 3 L9 3 L6 8 L-6 8 Z" fill={W} />
          <Path d="M0 2 L0 -10" stroke={W} strokeWidth={1.4} />
          <Path d="M1 -9 L8 0 L1 0 Z" fill={W} />
          <Path d="M-1 -7 L-7 0 L-1 0 Z" fill={W} />
        </G>
      );
    case 'elephant':
      return (
        <G>
          <Ellipse cx={1} cy={0} rx={8} ry={6} fill={W} />
          <Path d="M-6 -1 Q-11 4 -8 9" stroke={W} strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <Path d="M-3 5 L-3 9 M5 5 L5 9" stroke={W} strokeWidth={2.4} />
        </G>
      );
    case 'shield':
      return (
        <G>
          <Path d="M-7 -8 L7 -8 L7 1 Q7 7 0 10 Q-7 7 -7 1 Z" fill={W} />
          <Path d="M0 -8 L0 10 M-7 -1 L7 -1" stroke="#999" strokeWidth={1} />
        </G>
      );
    case 'musket':
      return (
        <G>
          <Path d="M-8 7 L7 -8" stroke={W} strokeWidth={2} strokeLinecap="round" />
          <Path d="M-8 7 L-5 9 L-2 5" fill={W} stroke={W} strokeWidth={1.5} />
          <Path d="M5 -9 L9 -5" stroke={W} strokeWidth={1.4} />
        </G>
      );
    case 'star':
      return <Polygon points="0,-9 2.6,-3 9,-2.8 4,1.4 5.6,8 0,4.4 -5.6,8 -4,1.4 -9,-2.8 -2.6,-3" fill={W} />;
  }
}
