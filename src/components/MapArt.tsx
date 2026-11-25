/**
 * Vector art for the isometric map: terrain blocks, trees, mountains,
 * animals, buildings, cities and unit tokens. Everything is plain
 * react-native-svg so it looks the same on Android, iOS and web.
 */
import type { ReactNode } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { Circle, ClipPath, Defs, Ellipse, G, Image as SvgImage, Line, Path, Polygon, Rect } from 'react-native-svg';

import type { BuildingType, City, CivId, Tile, Unit } from '@/game/types';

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

/** An open oyster with a pearl, a glint on the water */
function Pearl({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Ellipse cx={0} cy={3} rx={9} ry={2.6} fill="#0f3e66" opacity={0.35} />
      <Path d="M-8 1 Q0 7 8 1 Q0 4 -8 1 Z" fill="#c9b8a6" stroke="#5b4a3d" strokeWidth={0.8} />
      <Path d="M-8 1 Q-6 -7 0 -8 Q6 -7 8 1 Q0 -2 -8 1 Z" fill="#e7d9c9" stroke="#5b4a3d" strokeWidth={0.8} />
      <Path d="M-5 -2 L-3 -6 M0 -3 L0 -7 M5 -2 L3 -6" stroke="#b9a48f" strokeWidth={0.7} />
      <Circle cx={0} cy={1.2} r={2.6} fill="#fbfaf7" stroke="#9fb3c8" strokeWidth={0.6} />
      <Circle cx={-0.8} cy={0.4} r={0.8} fill="#ffffff" />
      <Path d="M9 -8 L10 -5 L13 -4 L10 -3 L9 0 L8 -3 L5 -4 L8 -5 Z" fill="#ffffff" opacity={0.85} />
    </G>
  );
}

/** A bazaar stall: striped awning over a counter of goods */
function Stall({ x, y, awning, s = 1 }: { x: number; y: number; awning: string; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Polygon points="-10,0 0,5 10,0 0,-5" fill="#000" opacity={0.12} />
      <Rect x={-9} y={-7} width={18} height={6} fill="#a1785a" />
      <Rect x={-9} y={-7} width={18} height={1.6} fill="#c8a07a" />
      <Path d="M-9 -7 L-9 -18 M9 -7 L9 -18" stroke="#6d4c30" strokeWidth={1.4} />
      <Path d="M-11 -17 L11 -17 L9 -12 L-9 -12 Z" fill={awning} />
      {[-7, -1, 5].map((sx) => (
        <Path key={sx} d={`M${sx} -17 L${sx + 3} -17 L${sx + 2.6} -12 L${sx - 0.4} -12 Z`} fill="#f6efe2" />
      ))}
      <Circle cx={-5} cy={-8.5} r={2} fill="#e0a43a" />
      <Circle cx={-1.5} cy={-8.8} r={1.8} fill="#c0392b" />
      <Rect x={2} y={-11} width={4} height={3.6} rx={0.8} fill="#7e9a52" />
      <Ellipse cx={7} cy={-8.6} rx={1.6} ry={2} fill="#8d6e4a" />
    </G>
  );
}

/** A camel with two sacks across its back, facing left */
function Camel({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Ellipse cx={0} cy={0} rx={8} ry={2.2} fill="#000" opacity={0.16} />
      <Path d="M-5 -1 L-5 -8 M-2 -1 L-2 -8 M3 -1 L3 -8 M6 -1 L6 -8" stroke="#8a6234" strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M-7 -8 Q-6 -15 -1 -14 Q1 -19 4 -15 Q8 -15 8 -9 L7 -7 L-6 -7 Z" fill="#c8995a" />
      <Path d="M-7 -9 L-11 -17 L-13 -17 L-14 -15 L-11 -15 L-9 -8 Z" fill="#b88a4e" />
      <Circle cx={-12} cy={-16.4} r={0.5} fill="#1d1733" />
      <Rect x={-3} y={-16} width={4.5} height={6} rx={1.2} fill="#e9b949" stroke="#8a6d3b" strokeWidth={0.5} />
      <Rect x={2.5} y={-15} width={4} height={5.5} rx={1.2} fill="#c0392b" stroke="#7b241c" strokeWidth={0.5} />
    </G>
  );
}

/** Two wooden crates and a sack */
function Crates({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Rect x={-7} y={-6} width={6} height={6} fill="#b07a45" stroke="#6d4c30" strokeWidth={0.6} />
      <Rect x={-6} y={-11} width={5} height={5} fill="#c68b4a" stroke="#6d4c30" strokeWidth={0.6} />
      <Ellipse cx={3} cy={-2} rx={3.4} ry={2.6} fill="#d8c08f" stroke="#8a6d3b" strokeWidth={0.6} />
    </G>
  );
}

/** A patterned carpet laid on the ground (isometric diamond) */
function Carpet({ x, y }: { x: number; y: number }) {
  return (
    <G>
      <Polygon points={diamond(x, y, 22)} fill="#9b2335" />
      <Polygon points={diamond(x, y, 25)} fill="#e9b949" />
      <Polygon points={diamond(x, y, 28)} fill="#1f3a93" />
    </G>
  );
}

/** A big domed caravanserai tent with a pennant */
function BazaarTent({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Polygon points="-12,0 -12,-10 0,-5 0,5" fill="#efe4cf" />
      <Polygon points="0,5 0,-5 12,-10 12,0" fill="#d4c6ab" />
      <Path d="M-14 -9 Q-8 -26 0 -28 Q8 -26 14 -9 L0 -4 Z" fill="#2a9d8f" />
      <Path d="M0 -28 Q8 -26 14 -9 L0 -4 Z" fill="#1f776d" />
      <Path d="M-4 -1 L-4 -7 Q-2 -10 0 -7 L0 0 Z" fill="#5d4037" />
      <Line x1={0} y1={-28} x2={0} y2={-38} stroke="#5d4037" strokeWidth={1.2} />
      <Polygon points="0,-38 8,-35.5 0,-33" fill="#e9b949" />
    </G>
  );
}

// ---------- painted sprites ----------

/** Painted (Nano Banana) sprites; anything not listed keeps its vector drawing */
const SPRITE = {
  hunter: { src: require('../../assets/map/hunter.png'), w: 30, h: 32.5 },
  lumber: { src: require('../../assets/map/lumber.png'), w: 30, h: 28.4 },
  quarry: { src: require('../../assets/map/quarry.png'), w: 30, h: 22 },
  goldmine: { src: require('../../assets/map/goldmine.png'), w: 32, h: 25 },
  deer: { src: require('../../assets/map/deer.png'), w: 19, h: 25.3 },
  bush: { src: require('../../assets/map/bush.png'), w: 24, h: 23 },
} as const;

/** A sprite standing with its bottom centre at (x, y) */
function Sprite({ k, x, y, s = 1 }: { k: keyof typeof SPRITE; x: number; y: number; s?: number }) {
  const sp = SPRITE[k];
  const w = sp.w * s;
  const h = sp.h * s;
  return (
    <G>
      <Ellipse cx={x} cy={y} rx={w * 0.4} ry={w * 0.12} fill="#000" opacity={0.18} />
      <SvgImage href={sp.src} x={x - w / 2} y={y - h} width={w} height={h} preserveAspectRatio="xMidYMax meet" />
    </G>
  );
}

// ---------- building parts (added as a building levels up) ----------

const Shadow = ({ x, y, r }: { x: number; y: number; r: number }) => <Ellipse cx={x} cy={y} rx={r} ry={r * 0.32} fill="#000" opacity={0.18} />;

function Haystack({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={1} r={6} />
      <Path d="M-6 1 Q-6 -9 0 -10 Q6 -9 6 1 Z" fill="#e2b545" />
      <Path d="M0 -10 Q6 -9 6 1 L1 1 Z" fill="#c9962e" />
      <Path d="M-4 -3 Q0 -5 4 -3 M-5 -6 Q0 -8 5 -6" stroke="#a87b22" strokeWidth={0.8} fill="none" />
    </G>
  );
}

function Windmill({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={1} r={7} />
      <Polygon points="-5,0 -3,-18 0,-18 0,0" fill="#efe4cf" />
      <Polygon points="0,0 0,-18 3,-18 5,0" fill="#cfc2a6" />
      <Polygon points="-4,-18 0,-23 4,-18" fill="#a0522d" />
      <Rect x={-1.5} y={-5} width={3} height={5} fill="#6d4c2f" />
      <G transform="translate(0 -19)">
        <Polygon points="0,0 -2,-13 2,-13" fill="#f5f0e6" stroke="#8d6e4a" strokeWidth={0.6} />
        <Polygon points="0,0 13,-2 13,2" fill="#f5f0e6" stroke="#8d6e4a" strokeWidth={0.6} />
        <Polygon points="0,0 2,13 -2,13" fill="#f5f0e6" stroke="#8d6e4a" strokeWidth={0.6} />
        <Polygon points="0,0 -13,2 -13,-2" fill="#f5f0e6" stroke="#8d6e4a" strokeWidth={0.6} />
        <Circle cx={0} cy={0} r={1.6} fill="#5d4037" />
      </G>
    </G>
  );
}

function Fence({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  const posts = [0, 0.25, 0.5, 0.75, 1].map((f) => [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f]);
  return (
    <G>
      <Line x1={x1} y1={y1 - 3} x2={x2} y2={y2 - 3} stroke="#8d6e4a" strokeWidth={1.2} />
      <Line x1={x1} y1={y1 - 1} x2={x2} y2={y2 - 1} stroke="#8d6e4a" strokeWidth={1.2} />
      {posts.map(([px, py], i) => (
        <Line key={i} x1={px} y1={py} x2={px} y2={py - 5} stroke="#6d4c2f" strokeWidth={1.6} />
      ))}
    </G>
  );
}

function FruitTree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow x={0} y={1} r={6} />
      <Rect x={-1.2} y={-6} width={2.4} height={7} fill="#6d4c2f" />
      <Circle cx={0} cy={-11} r={6.5} fill="#43a047" />
      <Circle cx={2.5} cy={-12} r={4.5} fill="#4caf50" />
      <Circle cx={-2.5} cy={-12} r={1.4} fill="#e53935" />
      <Circle cx={2} cy={-9} r={1.4} fill="#e53935" />
      <Circle cx={3} cy={-14} r={1.3} fill="#fbc02d" />
    </G>
  );
}

function Shed({ x, y, roof = '#a0522d', s = 1 }: { x: number; y: number; roof?: string; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Shadow x={0} y={1} r={9} />
      <Polygon points="-8,0 -8,-8 0,-4 0,4" fill="#d9b98c" />
      <Polygon points="0,4 0,-4 8,-8 8,0" fill="#b8956a" />
      <Polygon points="-9,-7 -1,-15 1,-3" fill={roof} />
      <Polygon points="-1,-15 9,-9 1,-3" fill={shade(roof, 0.25)} />
      <Rect x={2} y={-4} width={3} height={5} fill="#5d4037" transform="skewY(-26)" />
    </G>
  );
}

function Rack({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={1} r={7} />
      <Line x1={-6} y1={0} x2={-6} y2={-12} stroke="#6d4c2f" strokeWidth={1.6} />
      <Line x1={6} y1={0} x2={6} y2={-12} stroke="#6d4c2f" strokeWidth={1.6} />
      <Line x1={-7} y1={-11} x2={7} y2={-11} stroke="#6d4c2f" strokeWidth={1.4} />
      <Path d="M-5 -11 L-5 -4 L-1 -3 L-1 -11 Z" fill="#a1683a" />
      <Path d="M1 -11 L1 -5 L5 -4 L5 -11 Z" fill="#c08a52" />
    </G>
  );
}

function Watchtower({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={1} r={7} />
      <Line x1={-5} y1={0} x2={-3} y2={-18} stroke="#6d4c2f" strokeWidth={1.8} />
      <Line x1={5} y1={0} x2={3} y2={-18} stroke="#6d4c2f" strokeWidth={1.8} />
      <Line x1={-4} y1={-6} x2={4} y2={-12} stroke="#8d6e4a" strokeWidth={1} />
      <Line x1={4} y1={-6} x2={-4} y2={-12} stroke="#8d6e4a" strokeWidth={1} />
      <Rect x={-6} y={-21} width={12} height={4} fill="#a1785a" />
      <Polygon points="-7,-21 0,-28 7,-21" fill="#7b4a2a" />
    </G>
  );
}

function Hound({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={1} r={5} />
      <Path d="M-5 -3 Q0 -5 4 -3 L4 0 M-4 -3 L-4 0 M3 -3 L3 0" stroke="#5d5047" strokeWidth={1.4} fill="none" />
      <Ellipse cx={-0.5} cy={-3.5} rx={4.5} ry={2} fill="#8a7a6d" />
      <Circle cx={5} cy={-5} r={2} fill="#8a7a6d" />
      <Path d="M-5 -4 L-7 -7" stroke="#8a7a6d" strokeWidth={1.2} />
    </G>
  );
}

function LogPile({ x, y }: { x: number; y: number }) {
  const logs: [number, number][] = [
    [-4, 0],
    [0, 0],
    [4, 0],
    [-2, -3.6],
    [2, -3.6],
    [0, -7.2],
  ];
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={2} r={7} />
      {logs.map(([lx, ly], i) => (
        <G key={i}>
          <Circle cx={lx} cy={ly} r={2.1} fill="#a1683a" stroke="#6d4c2f" strokeWidth={0.7} />
          <Circle cx={lx} cy={ly} r={0.8} fill="#d7a76b" />
        </G>
      ))}
    </G>
  );
}

function SawShed({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={1} r={9} />
      <Line x1={-8} y1={0} x2={-8} y2={-10} stroke="#6d4c2f" strokeWidth={1.6} />
      <Line x1={8} y1={0} x2={8} y2={-10} stroke="#6d4c2f" strokeWidth={1.6} />
      <Polygon points="-10,-9 0,-15 10,-9 0,-5" fill="#8d5a3a" />
      <Rect x={-6} y={-3} width={12} height={2.5} fill="#c08a52" />
      <Circle cx={0} cy={-4.5} r={3.4} fill="#cfd8dc" stroke="#78909c" strokeWidth={0.8} />
      <Circle cx={0} cy={-4.5} r={0.9} fill="#546e7a" />
    </G>
  );
}

function Blocks({ x, y, n = 3 }: { x: number; y: number; n?: number }) {
  const spots: [number, number][] = [
    [-4, 0],
    [4, 0],
    [0, -5],
    [8, -4],
    [-8, -4],
  ];
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={2} r={8} />
      {spots.slice(0, n).map(([bx, by], i) => (
        <G key={i} transform={`translate(${bx} ${by})`}>
          <Polygon points="-3.5,-2 0,-4 3.5,-2 0,0" fill="#d6d2c8" />
          <Polygon points="-3.5,-2 0,0 0,4 -3.5,2" fill="#b2ada2" />
          <Polygon points="0,0 3.5,-2 3.5,2 0,4" fill="#97928a" />
        </G>
      ))}
    </G>
  );
}

function Crane({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={1} r={7} />
      <Line x1={-5} y1={0} x2={0} y2={-20} stroke="#6d4c2f" strokeWidth={1.8} />
      <Line x1={5} y1={0} x2={0} y2={-20} stroke="#6d4c2f" strokeWidth={1.8} />
      <Line x1={0} y1={-20} x2={13} y2={-16} stroke="#8d6e4a" strokeWidth={1.6} />
      <Line x1={12} y1={-16} x2={12} y2={-7} stroke="#4e4e4e" strokeWidth={0.7} />
      <Polygon points="9.5,-7 12,-8.5 14.5,-7 12,-5.5" fill="#d6d2c8" />
      <Polygon points="9.5,-7 12,-5.5 12,-3 9.5,-4.5" fill="#b2ada2" />
      <Polygon points="12,-5.5 14.5,-7 14.5,-4.5 12,-3" fill="#97928a" />
    </G>
  );
}

function Cart({ x, y, rails }: { x: number; y: number; rails?: boolean }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      {rails ? (
        <G>
          <Line x1={-14} y1={4} x2={10} y2={-8} stroke="#5d5047" strokeWidth={1} />
          <Line x1={-10} y1={6} x2={14} y2={-6} stroke="#5d5047" strokeWidth={1} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Line key={i} x1={-13 + i * 6} y1={6 - i * 3} x2={-9 + i * 6} y2={7.5 - i * 3} stroke="#7b5a3a" strokeWidth={1.4} />
          ))}
        </G>
      ) : null}
      <Shadow x={0} y={2} r={6} />
      <Polygon points="-6,-6 6,-6 5,0 -5,0" fill="#6d5b4b" />
      <Circle cx={-3.5} cy={0.8} r={1.8} fill="#3e3a36" />
      <Circle cx={3.5} cy={0.8} r={1.8} fill="#3e3a36" />
      <Polygon points="-4,-6 -2,-9 0,-6" fill="#f7c948" />
      <Polygon points="0,-6 2.5,-10 4.5,-6" fill="#ffd95a" />
      <Circle cx={-0.5} cy={-8} r={1.2} fill="#fff3b0" />
    </G>
  );
}

function Headframe({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Shadow x={0} y={1} r={8} />
      <Line x1={-7} y1={0} x2={-1} y2={-22} stroke="#5d4037" strokeWidth={2} />
      <Line x1={7} y1={0} x2={1} y2={-22} stroke="#5d4037" strokeWidth={2} />
      <Line x1={-5} y1={-7} x2={5} y2={-7} stroke="#795548" strokeWidth={1.2} />
      <Line x1={-3.5} y1={-14} x2={3.5} y2={-14} stroke="#795548" strokeWidth={1.2} />
      <Circle cx={0} cy={-23} r={4} fill="none" stroke="#3e2723" strokeWidth={1.4} />
      <Line x1={-4} y1={-23} x2={4} y2={-23} stroke="#3e2723" strokeWidth={0.8} />
      <Line x1={0} y1={-27} x2={0} y2={-19} stroke="#3e2723" strokeWidth={0.8} />
      <Circle cx={6} cy={-10} r={1.6} fill="#ffcc4d" />
      <Circle cx={6} cy={-10} r={3.4} fill="#ffcc4d" opacity={0.25} />
    </G>
  );
}

function FishBoat({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Path d="M-7 0 Q0 4 7 0 L5 -2 L-5 -2 Z" fill="#a1887f" />
      <Path d="M0 -2 L0 -12 L6 -4 Z" fill="#fafafa" />
    </G>
  );
}

function Pier({ x, y, len }: { x: number; y: number; len: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Polygon points={`0,0 ${len},${-len / 2} ${len + 4},${-len / 2 + 2} 4,2`} fill="#a1785a" />
      {Array.from({ length: Math.floor(len / 5) + 1 }, (_, i) => (
        <Line key={i} x1={i * 5 + 2} y1={-i * 2.5 + 1} x2={i * 5 + 2} y2={-i * 2.5 + 5} stroke="#5d4037" strokeWidth={1.2} />
      ))}
    </G>
  );
}

function NetRack({ x, y }: { x: number; y: number }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Line x1={-5} y1={0} x2={-5} y2={-9} stroke="#5d4037" strokeWidth={1.3} />
      <Line x1={5} y1={0} x2={5} y2={-9} stroke="#5d4037" strokeWidth={1.3} />
      <Path d="M-5 -9 Q0 -3 5 -9 M-5 -6 Q0 0 5 -6 M-3 -8 L-2 -2 M0 -7 L0 -1 M3 -8 L2 -2" stroke="#e0d6c0" strokeWidth={0.7} fill="none" />
    </G>
  );
}

// ---------- buildings ----------

/**
 * Economic buildings look different at every level: level 1 is the plain
 * building, level 2 adds a workshop or store, level 3 is a full estate.
 */
function Building({ type, grow, level = 1, x, y }: { type: BuildingType; grow: boolean; level?: number; x: number; y: number }) {
  const lv = Math.max(1, Math.min(3, level));
  switch (type) {
    case 'farm': {
      // a golden (or sprouting) field: bigger every level, a haystack, then a windmill
      const inset = lv === 1 ? 12 : lv === 2 ? 7 : 3;
      const hw = TW / 2 - inset;
      const hh = TH / 2 - inset / 2;
      const L = [x - hw, y];
      const T = [x, y - hh];
      const R = [x + hw, y];
      const B = [x, y + hh];
      const n = lv === 1 ? 4 : lv === 2 ? 6 : 8;
      const rows = Array.from({ length: n }, (_, i) => (i + 1) / (n + 1)).map((f) => [L[0] + (T[0] - L[0]) * f, L[1] + (T[1] - L[1]) * f, B[0] + (R[0] - B[0]) * f, B[1] + (R[1] - B[1]) * f]);
      const field = grow ? '#8d6e4a' : lv === 3 ? '#f0cc5a' : '#e9c46a';
      return (
        <G>
          <Polygon points={diamond(x, y, inset)} fill={field} />
          {lv === 3 && !grow ? <Polygon points={diamond(x + 8, y + 4, 22)} fill="#d9a93a" opacity={0.6} /> : null}
          {rows.map(([x1, y1, x2, y2], i) => (
            <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={grow ? '#7cb342' : '#c99a2e'} strokeWidth={grow ? 2 : 1.6} strokeDasharray={grow ? '2 3' : undefined} />
          ))}
          {lv >= 2 ? <Fence x1={x - hw} y1={y} x2={x} y2={y + hh} /> : null}
          {lv === 3 ? <Windmill x={x - 8} y={y - 2} /> : null}
          {lv >= 2 && !grow ? <Haystack x={x + (lv === 3 ? 12 : -12)} y={y + (lv === 3 ? -2 : 2)} /> : null}
          {lv === 3 && !grow ? <Haystack x={x + 18} y={y + 3} /> : null}
        </G>
      );
    }
    case 'gatherer':
      // fruit trees only (no basket): two trees → a row of four → a fenced orchard with a barn
      return (
        <G>
          {lv === 3 ? <Shed x={x - 16} y={y - 4} roof="#8e2f2f" s={0.9} /> : null}
          {lv >= 2 ? <FruitTree x={x + 2} y={y - 8} s={0.9} /> : null}
          {lv >= 2 ? <FruitTree x={x - 12} y={y + 1} s={0.95} /> : null}
          <FruitTree x={x + 12} y={y - 1} />
          <FruitTree x={x} y={y + 7} s={1.05} />
          {lv === 3 ? <FruitTree x={x + 16} y={y + 8} s={0.9} /> : null}
          {lv === 3 ? <Fence x1={x - 26} y1={y + 2} x2={x - 8} y2={y + 12} /> : null}
        </G>
      );
    case 'hunter':
      // a hut → a hut with hides drying → a hunting lodge with a lookout and hounds
      return (
        <G>
          {lv === 3 ? <Watchtower x={x - 12} y={y - 4} /> : null}
          {lv >= 2 ? <Rack x={x - (lv === 3 ? 20 : 14)} y={y + 4} /> : null}
          <Sprite k="hunter" x={x + 8} y={y + 6} s={lv === 3 ? 1.15 : 1} />
          {lv === 3 ? <Hound x={x - 4} y={y + 11} /> : null}
        </G>
      );
    case 'lumber':
      // a camp → logs stacked → a saw shed with more logs
      return (
        <G>
          {lv === 3 ? <SawShed x={x - 14} y={y - 2} /> : null}
          <Sprite k="lumber" x={x + 8} y={y + 6} s={lv === 3 ? 1.1 : 1} />
          {lv >= 2 ? <LogPile x={x - (lv === 3 ? 4 : 12)} y={y + 9} /> : null}
          {lv === 3 ? <LogPile x={x - 20} y={y + 6} /> : null}
        </G>
      );
    case 'quarry':
      // a pit → cut blocks → a crane over a big stack
      return (
        <G>
          {lv === 3 ? <Crane x={x - 16} y={y} /> : null}
          <Sprite k="quarry" x={x + 8} y={y + 6} s={lv === 3 ? 1.1 : 1} />
          {lv >= 2 ? <Blocks x={x - (lv === 3 ? 4 : 12)} y={y + 8} n={lv === 3 ? 5 : 3} /> : null}
        </G>
      );
    case 'goldmine':
      // a mine → rails and a loaded cart → a shaft headframe with lanterns
      return (
        <G>
          {lv === 3 ? <Headframe x={x - 14} y={y - 2} /> : null}
          <Sprite k="goldmine" x={x + 8} y={y + 6} s={lv === 3 ? 1.1 : 1} />
          {lv >= 2 ? <Cart x={x - (lv === 3 ? 2 : 10)} y={y + 8} rails={lv === 3} /> : null}
        </G>
      );
    case 'fishery':
      // a boat at a jetty → a longer pier with nets → a fishing harbour with a hut and two boats
      return (
        <G transform={`translate(${x} ${y})`}>
          <Pier x={-14} y={6} len={lv === 1 ? 10 : lv === 2 ? 16 : 22} />
          {lv >= 2 ? <NetRack x={-8} y={1} /> : null}
          {lv === 3 ? <Shed x={-16} y={2} roof="#455a64" s={0.75} /> : null}
          <FishBoat x={8} y={6} s={lv === 3 ? 1.1 : 1} />
          {lv === 3 ? <FishBoat x={-2} y={12} s={0.85} /> : null}
        </G>
      );
    case 'market':
      // grows with its caravan partners (no line on the map):
      // 1 = two stalls and sacks · 2 = a loaded camel and crates · 3 = a caravanserai tent, carpet, two camels
      return (
        <G>
          <Ellipse cx={x} cy={y + 4} rx={lv === 3 ? 27 : 22} ry={lv === 3 ? 9 : 7} fill="#c9a66b" opacity={0.55} />
          {lv === 3 ? <Carpet x={x + 2} y={y + 3} /> : null}
          {lv === 3 ? <BazaarTent x={x + 1} y={y - 9} s={0.8} /> : null}
          <Stall x={x - (lv === 3 ? 15 : 9)} y={y + (lv === 3 ? 4 : 1)} awning="#c0392b" s={lv === 3 ? 0.9 : 1} />
          <Stall x={x + (lv === 3 ? 6 : 10)} y={y + (lv === 3 ? 9 : 6)} awning="#2a9d8f" s={0.9} />
          {lv >= 2 ? <Crates x={x - (lv === 3 ? 6 : 2)} y={y + (lv === 3 ? 15 : 12)} /> : (
            <>
              <Ellipse cx={x - 2} cy={y + 10} rx={3.4} ry={2.4} fill="#d8c08f" stroke="#8a6d3b" strokeWidth={0.6} />
              <Ellipse cx={x + 2} cy={y + 11.5} rx={3} ry={2.2} fill="#cdb27d" stroke="#8a6d3b" strokeWidth={0.6} />
            </>
          )}
          {lv >= 2 ? <Camel x={x + 20} y={y + (lv === 3 ? -4 : 0)} /> : null}
          {lv === 3 ? <Camel x={x + 25} y={y + 9} s={0.8} /> : null}
        </G>
      );
    case 'port':
      return (
        <G transform={`translate(${x} ${y + 4})`}>
          <Polygon points={diamond(0, 0, 14)} fill="#a1785a" />
          <Path d="M-14 0 L0 -7 L14 0" stroke="#7b5a3a" strokeWidth={2} fill="none" />
          <Path d="M-12 2 L-12 8 M-4 6 L-4 12 M4 6 L4 12 M12 2 L12 8" stroke="#5d4037" strokeWidth={2} />
          <Path d="M-4 -4 L-4 -22" stroke="#5d4037" strokeWidth={1.6} />
          <Path d="M-4 -22 L6 -18 L-4 -14 Z" fill="#c0392b" />
          <Rect x={4} y={-8} width={7} height={5} fill="#c68b4a" />
          <Rect x={6} y={-12} width={5} height={4} fill="#b07a45" />
        </G>
      );
    default:
      return null;
  }
}

/**
 * An empty building of mine: a dashed amber frame around the tile and a "worker wanted"
 * badge (a hat over an empty outline), so idle buildings stand out on the map.
 */
function Idle({ cx, cy }: { cx: number; cy: number }) {
  return (
    <G>
      <Polygon points={diamond(cx, cy, 4)} fill="none" stroke="#f2a33a" strokeWidth={2} strokeDasharray="5 4" strokeLinejoin="round" opacity={0.95} />
      <G transform={`translate(${cx + 18} ${cy + 4})`}>
        <Circle cx={0} cy={0} r={8} fill="#f2a33a" stroke="#1d1733" strokeWidth={1.4} />
        <Circle cx={0} cy={-1.4} r={2.2} fill="none" stroke="#1d1733" strokeWidth={1.2} strokeDasharray="1.6 1.2" />
        <Path d="M-3.6 4.6 Q0 0.8 3.6 4.6" fill="none" stroke="#1d1733" strokeWidth={1.2} strokeDasharray="1.6 1.2" />
        <Path d="M-4.6 -3.2 L0 -6.6 L4.6 -3.2 Z" fill="#fff3c4" stroke="#1d1733" strokeWidth={0.9} strokeLinejoin="round" />
      </G>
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

/** buildings that need a villager (not roads, walls, ports, markets) */
function isWorkplaceType(type: BuildingType): boolean {
  return type !== 'road' && type !== 'walls' && type !== 'port' && type !== 'market';
}

export function TileDecor({ t, cx, cy, me, links = 0 }: { t: Tile; cx: number; cy: number; me: string; links?: number }) {
  const out: ReactNode[] = [];
  const b = t.building;
  const k = `${t.x},${t.y}`;
  if (t.cityId) return null;
  if (t.terrain === 'forest' && b?.type !== 'lumber') {
    out.push(<Pine key="p1" x={cx - 14} y={cy - 1} s={0.9} />, <Pine key="p2" x={cx + 4} y={cy - 6} s={0.8} />, <Pine key="p3" x={cx + 12} y={cy + 4} />);
  }
  if (t.terrain === 'forest' && b?.type === 'lumber') out.push(<Pine key="p1" x={cx - 14} y={cy} s={0.8} />);
  if (t.terrain === 'mountain') out.push(<Mountain key="m" x={cx - 2} y={cy + 4} gold={t.resource === 'gold'} />);
  if (t.resource === 'fruit' && !b) out.push(<Sprite key="f" k="bush" x={cx - 4} y={cy + 6} />);
  else if (t.resource === 'fruit' && b?.type !== 'farm' && b?.type !== 'gatherer') out.push(<Bush key="f" x={cx - 4} y={cy + 4} />);
  if (t.resource === 'animal' && !b) out.push(<Sprite key="d" k="deer" x={cx - 2} y={cy + 7} />);
  if (t.resource === 'fish' && !b) out.push(<Fish key="fi" x={cx} y={cy + 4} />);
  if (t.resource === 'pearl') out.push(<Pearl key="pe" x={cx} y={cy + 2} />);
  if (b && b.type === 'port') out.push(<Building key="b" type="port" grow={false} x={cx} y={cy} />);
  if (b && b.type !== 'road' && b.type !== 'walls' && b.type !== 'port') {
    // the level shows in the building itself (no stars under it)
    out.push(<Building key="b" type={b.type} grow={b.growIn > 0} level={b.type === 'market' ? 1 + Math.min(2, links) : b.level ?? 1} x={cx} y={cy} />);
    // a worked building needs no extra figure (dozens of tiny villagers cluttered the map); only empty ones are marked
    if (!b.worked && t.owner === me && isWorkplaceType(b.type)) out.push(<Idle key="w" cx={cx} cy={cy} />);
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
  boat: 'ship',
  ship: 'ship',
  bigShip: 'ship',
  janissary: 'musket',
  qizilbash: 'horse',
  boru: 'wolf',
  ghulam: 'shield',
  elephant: 'elephant',
  kipchak: 'horse',
  lancer: 'spear',
  teppo: 'musket',
  legionary: 'shield',
  guard: 'musket',
  phalanx: 'spear',
  immortal: 'bow',
  sakaArcher: 'horsebow',
  cossack: 'horse',
  conquistador: 'horse',
  grenadier: 'musket',
  bargir: 'horse',
  longbowman: 'bow',
  chukonu: 'bow',
  keshik: 'horsebow',
  samurai: 'sword',
  king: 'star',
  commander: 'star',
};

export const ELITE: Unit['type'][] = [
  'janissary', 'qizilbash', 'boru', 'ghulam', 'elephant', 'kipchak', 'legionary', 'guard', 'phalanx', 'immortal', 'sakaArcher',
  'cossack', 'conquistador', 'grenadier', 'bargir', 'longbowman', 'chukonu', 'keshik', 'samurai', 'teppo', 'commander',
];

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

// ---------- 3D-looking unit figures (Polytopia-like) ----------

const SKIN_F = '#f0c49a';
const DARK = '#3b2a1e';

type Hat =
  | 'helmet'
  | 'crest'
  | 'hood'
  | 'bork'
  | 'bicorne'
  | 'qizilbash'
  | 'wolf'
  | 'spike'
  | 'fur'
  | 'tiara'
  | 'plume'
  | 'crown'
  | 'straw'
  | 'morion'
  | 'mitre'
  | 'turban'
  | 'kasa'
  | 'kabuto'
  | 'papakha';
type Weapon = 'sword' | 'spear' | 'bow' | 'musket' | 'hoe' | 'banner' | 'flag' | 'none';

function HatArt({ hat, color }: { hat: Hat; color: string }) {
  switch (hat) {
    case 'helmet':
      return (
        <G>
          <Path d="M-5.5 -26 Q0 -34 5.5 -26 Z" fill="#9aa3ab" />
          <Path d="M0 -33 Q5.5 -31 5.5 -26 L0 -26 Z" fill="#7b848c" />
          <Rect x={-0.6} y={-27} width={1.2} height={4} fill="#7b848c" />
        </G>
      );
    case 'crest':
      return (
        <G>
          <Path d="M-5.5 -25 Q0 -34 5.5 -25 Z" fill="#c9a227" />
          <Path d="M0 -33 Q5.5 -31 5.5 -25 L0 -25 Z" fill="#a8861c" />
          <Path d="M-6 -33 Q0 -40 6 -33 Q0 -36 -6 -33 Z" fill="#c62828" />
        </G>
      );
    case 'hood':
      return <Path d="M-6 -22 Q-7 -33 0 -33 Q7 -33 6 -22 L4 -24 Q4 -30 0 -30 Q-4 -30 -4 -24 Z" fill={shade(color, 0.3)} />;
    case 'bork':
      return (
        <G>
          <Path d="M-4.5 -28 L-3 -40 Q2 -44 6 -38 L4.5 -28 Z" fill="#f5f5f0" />
          <Path d="M2 -42 Q6 -40 6 -38 L4.5 -28 L1 -28 Z" fill="#dcdcd2" />
          <Rect x={-5} y={-29} width={10} height={3} fill="#c9a227" />
        </G>
      );
    case 'bicorne':
      return (
        <G>
          <Path d="M-10 -27 Q0 -36 10 -27 Q0 -30 -10 -27 Z" fill="#1c1c1c" />
          <Circle cx={4} cy={-30} r={1.4} fill="#2e86c1" />
        </G>
      );
    case 'qizilbash':
      return (
        <G>
          <Ellipse cx={0} cy={-28} rx={6} ry={2.6} fill="#fafafa" />
          <Rect x={-2} y={-40} width={4} height={12} rx={1.8} fill="#c62828" />
          <Rect x={0} y={-40} width={2} height={12} rx={1} fill="#9e1f1f" />
        </G>
      );
    case 'wolf':
      return (
        <G>
          <Path d="M-6 -22 Q-7 -33 0 -33 Q7 -33 6 -22 L4 -25 Q3 -30 0 -30 Q-3 -30 -4 -25 Z" fill="#7d838a" />
          <Path d="M-5 -31 L-4 -37 L-1 -32 Z M5 -31 L4 -37 L1 -32 Z" fill="#62676d" />
          <Path d="M-2 -30 L0 -27 L2 -30 Z" fill="#3d4044" />
        </G>
      );
    case 'spike':
      return (
        <G>
          <Path d="M-5.5 -26 Q-5 -32 0 -33 Q5 -32 5.5 -26 Z" fill="#9aa3ab" />
          <Path d="M0 -33 L0 -38" stroke="#7b848c" strokeWidth={1.4} />
          <Path d="M-5.5 -26 L-6 -21 M5.5 -26 L6 -21" stroke="#b0b8bf" strokeWidth={1.6} />
        </G>
      );
    case 'fur':
      return (
        <G>
          <Path d="M-5 -27 L0 -37 L5 -27 Z" fill={color} />
          <Path d="M0 -37 L5 -27 L1 -27 Z" fill={shade(color, 0.2)} />
          <Ellipse cx={0} cy={-27} rx={6.5} ry={2.2} fill="#8d6e4a" />
        </G>
      );
    case 'tiara':
      return (
        <G>
          <Rect x={-5} y={-30} width={10} height={3} fill="#f1c40f" />
          <Path d="M-5 -30 L-3 -33 L-1 -30 L1 -33 L3 -30 L5 -33 L5 -30 Z" fill="#f1c40f" />
        </G>
      );
    case 'plume':
      return (
        <G>
          <Path d="M-5.5 -26 Q0 -34 5.5 -26 Z" fill="#d4ac0d" />
          <Path d="M0 -33 Q5.5 -31 5.5 -26 L0 -26 Z" fill="#b7950b" />
          <Path d="M0 -33 Q6 -42 10 -38 Q5 -36 0 -33" fill="#fafafa" />
        </G>
      );
    case 'crown':
      return (
        <G>
          <Path d="M-5.5 -28 L-5.5 -34 L-3 -31 L0 -36 L3 -31 L5.5 -34 L5.5 -28 Z" fill="#f1c40f" stroke="#b7950b" strokeWidth={0.8} />
          <Circle cx={0} cy={-30} r={1.1} fill="#c62828" />
        </G>
      );
    case 'morion':
      return (
        <G>
          <Path d="M-8 -26 Q0 -24 8 -26 Q6 -29 4 -29 Q2 -36 0 -36 Q-2 -36 -4 -29 Q-6 -29 -8 -26 Z" fill="#b0bec5" />
          <Path d="M0 -36 L0 -29" stroke="#78909c" strokeWidth={1.2} />
        </G>
      );
    case 'mitre':
      return (
        <G>
          <Path d="M-5 -28 L-3 -42 Q0 -44 3 -42 L5 -28 Z" fill={color} />
          <Path d="M-3.6 -38 L3.6 -38 L4.4 -32 L-4.4 -32 Z" fill="#f1c40f" />
          <Rect x={-5.5} y={-29} width={11} height={2.4} fill="#f5f5f0" />
        </G>
      );
    case 'turban':
      return (
        <G>
          <Ellipse cx={0} cy={-29} rx={6.5} ry={4} fill="#ff9933" />
          <Path d="M-6 -29 Q0 -32 6 -29 M-5.5 -27 Q0 -30 5.5 -27" stroke="#e67e22" strokeWidth={0.8} fill="none" />
          <Circle cx={0} cy={-31} r={1.2} fill="#f1c40f" />
        </G>
      );
    case 'kasa':
      return <Path d="M-10 -26 L0 -34 L10 -26 Z" fill="#d7b46a" stroke="#a88a4a" strokeWidth={0.6} />;
    case 'kabuto':
      return (
        <G>
          <Path d="M-6 -25 Q-6 -33 0 -33 Q6 -33 6 -25 Z" fill="#263238" />
          <Path d="M-9 -24 Q0 -21 9 -24 L7 -26 L-7 -26 Z" fill="#37474f" />
          <Path d="M-4 -33 L-7 -39 M4 -33 L7 -39" stroke="#f1c40f" strokeWidth={1.6} strokeLinecap="round" />
        </G>
      );
    case 'papakha':
      return (
        <G>
          <Rect x={-5.5} y={-34} width={11} height={8} rx={2} fill="#3e2723" />
          <Path d="M-5 -33 h10 M-5 -30.5 h10 M-5 -28 h10" stroke="#5d4037" strokeWidth={0.8} />
          <Rect x={-3} y={-35} width={6} height={2} rx={1} fill={color} />
        </G>
      );
    case 'straw':
      return (
        <G>
          <Ellipse cx={0} cy={-27} rx={8.5} ry={2.4} fill="#e6c36a" />
          <Path d="M-4 -27 Q0 -34 4 -27 Z" fill="#d9b052" />
        </G>
      );
  }
}

/**
 * Every ruler's own flag (16×11, top-left at the pole). Simple shapes so it reads at map size;
 * a thin rim in the player's colour still tells the armies apart.
 */
export type FlagSpec = {
  field: string;
  mark:
    | 'crescent' | 'sun' | 'disc' | 'eagle' | 'bird' | 'wolf' | 'rings' | 'tamga' | 'cross' | 'saltire' | 'lily' | 'dragon' | 'tricolor' | 'band' | 'flame' | 'lion'
    | 'alem' | 'flower' | 'crown' | 'swords' | 'arrows' | 'rose' | 'pattee' | 'shield' | 'bicolor' | 'tug' | 'wingsun' | 'arch' | 'none';
  ink: string;
  fork?: boolean;
};
// Historical banners and emblems only: no state flies a flag that looks like a country's flag today
// (the round flags are made by scripts/make-flags.py from the same designs).
const FLAGS: Record<CivId, FlagSpec> = {
  europeanHuns: { field: '#b71c1c', mark: 'bird', ink: '#f1c40f' },
  greatHuns: { field: '#5e35b1', mark: 'sun', ink: '#f1c40f' },
  ottoman: { field: '#9b1b1b', mark: 'alem', ink: '#f1c40f' },
  safavid: { field: '#2e7d32', mark: 'lion', ink: '#f1c40f' },
  gokturk: { field: '#29b6f6', mark: 'wolf', ink: '#f1c40f' },
  seljuk: { field: '#00695c', mark: 'eagle', ink: '#f1c40f' },
  timurid: { field: '#212121', mark: 'rings', ink: '#e53935' },
  goldenHorde: { field: '#f9a825', mark: 'tamga', ink: '#b71c1c' },
  massagetae: { field: '#d7b377', mark: 'band', ink: '#8d2b0b' },
  persia: { field: '#7b1f3a', mark: 'bird', ink: '#f1c40f' },
  macedon: { field: '#7f0000', mark: 'shield', ink: '#f1c40f' },
  rome: { field: '#8e1b1b', mark: 'eagle', ink: '#ffd54f' },
  france: { field: '#1f3a93', mark: 'lily', ink: '#f1c40f' },
  mughal: { field: '#1b5e20', mark: 'rings', ink: '#f1c40f' },
  maratha: { field: '#ff8f00', mark: 'none', ink: '#ff8f00', fork: true },
  russia: { field: '#1c1c1c', mark: 'eagle', ink: '#f1c40f' },
  spain: { field: '#ffffff', mark: 'saltire', ink: '#c62828' },
  prussia: { field: '#ffffff', mark: 'eagle', ink: '#212121' },
  england: { field: '#f3ead2', mark: 'rose', ink: '#c62828' },
  china: { field: '#f9d71c', mark: 'dragon', ink: '#1565c0' },
  mongols: { field: '#0d47a1', mark: 'tug', ink: '#ffffff' },
  japan: { field: '#1a2a5e', mark: 'flower', ink: '#f5f5f5' },
  akkoyunlu: { field: '#f5f0e1', mark: 'tamga', ink: '#8d6e63' },
  karakoyunlu: { field: '#212121', mark: 'crescent', ink: '#eceff1' },
  afshar: { field: '#00695c', mark: 'sun', ink: '#ffd54f' },
  ghaznavid: { field: '#4a148c', mark: 'crescent', ink: '#ffd54f' },
  khazar: { field: '#3e2723', mark: 'tamga', ink: '#ffca28' },
  uyghur: { field: '#0277bd', mark: 'bird', ink: '#ffffff' },
  karakhanid: { field: '#e65100', mark: 'crescent', ink: '#fff3e0' },
  khwarazm: { field: '#0d47a1', mark: 'lion', ink: '#ffd54f' },
  mamluk: { field: '#f57f17', mark: 'eagle', ink: '#3e2723' },
  hephthalite: { field: '#455a64', mark: 'arch', ink: '#eceff1' },
  eldiguzid: { field: '#b71c1c', mark: 'lion', ink: '#ffd54f' },
  egypt: { field: '#e3b23c', mark: 'wingsun', ink: '#173a7a' },
  poland: { field: '#7f1d1d', mark: 'crown', ink: '#f1c40f' },
  hungary: { field: '#2e7d32', mark: 'cross', ink: '#ffffff' },
  ayyubid: { field: '#fdd835', mark: 'eagle', ink: '#5d4037' },
  byzantium: { field: '#6a1b9a', mark: 'eagle', ink: '#ffd54f' },
  sassanid: { field: '#4e342e', mark: 'sun', ink: '#ffd54f' },
  babylon: { field: '#1a237e', mark: 'lion', ink: '#ffca28' },
  assyria: { field: '#5d4037', mark: 'bird', ink: '#ffca28' },
  hittite: { field: '#6d4c41', mark: 'sun', ink: '#ffe082' },
  austria: { field: '#f1c40f', mark: 'bicolor', ink: '#1c1c1c' },
  sweden: { field: '#123f7a', mark: 'swords', ink: '#f1c40f' },
  portugal: { field: '#0d3b75', mark: 'pattee', ink: '#c62828' },
  netherlands: { field: '#e8740c', mark: 'arrows', ink: '#ffffff' },
  georgia: { field: '#5d0f2a', mark: 'pattee', ink: '#f1c40f' },
  zulu: { field: '#212121', mark: 'band', ink: '#fdd835' },
  mali: { field: '#f9a825', mark: 'disc', ink: '#2e7d32' },
  inca: { field: '#e64a19', mark: 'sun', ink: '#ffeb3b' },
  aztec: { field: '#00796b', mark: 'eagle', ink: '#ffca28' },
};

export function FlagMark({ f }: { f: FlagSpec }) {
  const c = f.ink;
  switch (f.mark) {
    case 'crescent':
      return (
        <G>
          <Circle cx={6.5} cy={5.5} r={3.4} fill={c} />
          <Circle cx={7.7} cy={5.5} r={2.8} fill={f.field} />
          <Circle cx={11.8} cy={5.5} r={1} fill={c} />
        </G>
      );
    case 'sun':
      return (
        <G>
          {[0, 45, 90, 135].map((a) => (
            <Rect key={a} x={7.5} y={1.6} width={1} height={7.8} fill={c} transform={`rotate(${a} 8 5.5)`} />
          ))}
          <Circle cx={8} cy={5.5} r={2.2} fill={c} />
        </G>
      );
    case 'disc':
      return <Circle cx={8} cy={5.5} r={3} fill={c} />;
    case 'eagle':
      return <Path d="M8 2.5 L9.5 4 L13 3 L11 6 L9 6.5 L9.5 9 L8 8 L6.5 9 L7 6.5 L5 6 L3 3 L6.5 4 Z" fill={c} />;
    case 'bird':
      return <Path d="M2.5 4 Q6 3 8 6 Q10 3 13.5 4 Q10 5 8.6 8.5 L7.4 8.5 Q6 5 2.5 4 Z" fill={c} />;
    case 'lion':
      return (
        <G>
          <Circle cx={10.5} cy={3.6} r={1.8} fill={c} />
          <Path d="M3 8.5 Q4 5.5 7 6 L10.5 6 L11 8.5 L9.6 8.5 L9.4 7.4 L5.5 7.4 L4.8 8.5 Z" fill={c} />
        </G>
      );
    case 'wolf':
      return <Path d="M4 8.5 L5 3.5 L6.5 5 L9.5 5 L11 3.5 L12 8.5 L8 9.5 Z" fill={c} />;
    case 'rings':
      return (
        <G fill="none" stroke={c} strokeWidth={1.2}>
          <Circle cx={5.5} cy={4} r={1.6} />
          <Circle cx={10.5} cy={4} r={1.6} />
          <Circle cx={8} cy={8} r={1.6} />
        </G>
      );
    case 'tamga':
      return <Path d="M5 3 L5 8.5 M5 5.5 L11 5.5 M11 3 L11 8.5 M8 5.5 L8 9" stroke={c} strokeWidth={1.4} strokeLinecap="round" />;
    case 'cross':
      return (
        <G fill={c}>
          <Rect x={6.6} y={0} width={2.8} height={11} />
          <Rect x={0} y={4.1} width={16} height={2.8} />
        </G>
      );
    case 'saltire':
      return <Path d="M2 1 L14 10 M14 1 L2 10" stroke={c} strokeWidth={1.8} strokeLinecap="round" />;
    case 'lily':
      return (
        <G fill={c}>
          <Path d="M8 2 Q9.6 4.5 8 7 Q6.4 4.5 8 2 Z" />
          <Path d="M7.6 6 Q4.5 3.5 4.5 6.5 Q6 6.2 7.6 7 Z" />
          <Path d="M8.4 6 Q11.5 3.5 11.5 6.5 Q10 6.2 8.4 7 Z" />
          <Rect x={6} y={7.2} width={4} height={1} />
        </G>
      );
    case 'dragon':
      return <Path d="M2.5 7 Q4.5 3 6.5 6 T10.5 6 T13.5 4" stroke={c} strokeWidth={1.6} fill="none" strokeLinecap="round" />;
    case 'tricolor':
      return (
        <G>
          <Rect x={0} y={3.67} width={16} height={3.67} fill={c} />
          <Rect x={0} y={7.33} width={16} height={3.67} fill="#d32f2f" />
        </G>
      );
    case 'band':
      return <Rect x={0} y={4} width={16} height={3} fill={c} />;
    case 'flame':
      return (
        <G fill={c}>
          <Path d="M8 1.5 Q10 4 8 6 Q6 4 8 1.5 Z" />
          <Circle cx={8} cy={7.5} r={1.5} />
        </G>
      );
    case 'alem':
      // the upturned crescent on top of Ottoman banners
      return (
        <G>
          <Circle cx={8} cy={5} r={3.4} fill={c} />
          <Circle cx={8} cy={3.9} r={2.8} fill={f.field} />
          <Rect x={7.5} y={8.2} width={1} height={2.8} fill={c} />
        </G>
      );
    case 'flower':
      return (
        <G fill={c}>
          {[0, 72, 144, 216, 288].map((a) => (
            <Circle key={a} cx={8 + 2 * Math.sin((a * Math.PI) / 180)} cy={5.5 - 2 * Math.cos((a * Math.PI) / 180)} r={1.4} />
          ))}
        </G>
      );
    case 'crown':
      return <Path d="M4.5 8 L4.5 4 L6.3 5.8 L8 3 L9.7 5.8 L11.5 4 L11.5 8 Z" fill={c} />;
    case 'swords':
      return <Path d="M4.5 1.5 L11.5 9.5 M11.5 1.5 L4.5 9.5" stroke={c} strokeWidth={1} strokeLinecap="round" />;
    case 'arrows':
      return <Path d="M8 9 L4 2 M8 9 L6 1.5 M8 9 L8 1.2 M8 9 L10 1.5 M8 9 L12 2" stroke={c} strokeWidth={0.8} strokeLinecap="round" />;
    case 'rose':
      return (
        <G>
          <Circle cx={8} cy={5.5} r={3.4} fill={c} />
          <Circle cx={8} cy={5.5} r={2} fill="#f5f5f5" />
          <Circle cx={8} cy={5.5} r={0.8} fill="#f1c40f" />
        </G>
      );
    case 'pattee':
      return <Path d="M6.6 1 L9.4 1 L8.6 4.7 L12.5 3.8 L12.5 7.2 L8.6 6.3 L9.4 10 L6.6 10 L7.4 6.3 L3.5 7.2 L3.5 3.8 L7.4 4.7 Z" fill={c} />;
    case 'shield':
      return (
        <G>
          <Circle cx={8} cy={5.5} r={3.6} fill="none" stroke={c} strokeWidth={0.9} />
          <Circle cx={8} cy={5.5} r={1.6} fill={c} />
        </G>
      );
    case 'bicolor':
      return <Rect x={0} y={0} width={16} height={5.5} fill={c} />;
    case 'tug':
      return (
        <G fill={c}>
          <Rect x={7.6} y={1.5} width={0.8} height={8.5} />
          <Path d="M8 0.6 L8.8 2 L7.2 2 Z M8 3 Q6.2 4.5 6.6 7.5 Q8 6.4 9.4 7.5 Q9.8 4.5 8 3 Z" />
        </G>
      );
    case 'wingsun':
      return (
        <G>
          <Path d="M7 5.5 Q4.5 4 1.5 4.2 Q3 5.5 1.8 6.6 Q4.5 7 7 6 Z M9 5.5 Q11.5 4 14.5 4.2 Q13 5.5 14.2 6.6 Q11.5 7 9 6 Z" fill={c} />
          <Circle cx={8} cy={5.6} r={1.4} fill="#b71c1c" />
        </G>
      );
    case 'arch':
      return <Path d="M5 8.5 L5 5 Q5 2.5 8 2.5 Q11 2.5 11 5 L11 8.5 M8 4.5 L8 9.5 M4 9.5 L12 9.5" stroke={c} strokeWidth={1} fill="none" />;
    case 'none':
      return null;
  }
}

function CivFlag({ civ, color }: { civ?: CivId; color?: string }) {
  const f = (civ && FLAGS[civ]) || { field: color ?? '#c62828', mark: 'sun' as const, ink: '#f1c40f' };
  const shape = f.fork ? 'M0 0 L16 0 L12 5.5 L16 11 L0 11 Z' : 'M0 0 L16 0 L16 11 L0 11 Z';
  return (
    <G>
      <Defs>
        <ClipPath id={`flag-${civ ?? 'x'}`}>
          <Path d={shape} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#flag-${civ ?? 'x'})`}>
        <Path d={shape} fill={f.field} />
        <FlagMark f={f} />
      </G>
      <Path d={shape} fill="none" stroke={color ?? '#333'} strokeWidth={1.2} strokeLinejoin="round" />
    </G>
  );
}

function WeaponArt({ w, color, civ }: { w: Weapon; color?: string; civ?: CivId }) {
  switch (w) {
    case 'sword':
      return (
        <G>
          <Path d="M7 -12 L13 -22" stroke="#dfe6ea" strokeWidth={2} strokeLinecap="round" />
          <Path d="M5.5 -13 L9 -11" stroke="#8d6e4a" strokeWidth={1.6} />
        </G>
      );
    case 'spear':
      return (
        <G>
          <Path d="M8 0 L8 -38" stroke="#8d6e4a" strokeWidth={1.4} />
          <Polygon points="8,-43 6,-37 10,-37" fill="#cfd8dc" />
        </G>
      );
    case 'bow':
      return (
        <G>
          <Path d="M8 -26 Q14 -17 8 -8" stroke="#6d4c2f" strokeWidth={1.6} fill="none" />
          <Path d="M8 -26 L8 -8" stroke="#eee" strokeWidth={0.6} />
        </G>
      );
    case 'musket':
      return (
        <G>
          <Path d="M3 -8 L12 -30" stroke="#4e342e" strokeWidth={2} strokeLinecap="round" />
          <Path d="M10 -25 L12.5 -31" stroke="#9e9e9e" strokeWidth={1.2} />
        </G>
      );
    case 'hoe':
      return (
        <G>
          <Path d="M7 -4 L10 -24" stroke="#8d6e4a" strokeWidth={1.4} />
          <Path d="M9 -24 L13 -22" stroke="#9e9e9e" strokeWidth={2} />
        </G>
      );
    case 'banner':
      // sancaq (commanders): a spear-tipped pole with a horsetail and a forked pennant in the army's colour
      return (
        <G>
          <Path d="M8 0 L8 -44" stroke="#6d4c2f" strokeWidth={1.4} />
          <Path d="M8 -49 L9.8 -44 L6.2 -44 Z" fill="#e0b84a" />
          <Path d="M8 -44 Q5 -40 6 -35 Q8 -39 10 -35 Q11 -40 8 -44 Z" fill="#2b211b" />
          <Path d="M8 -42 L21 -40 L16 -37 L21 -34 L8 -32 Z" fill={color ?? '#c62828'} stroke="#ffffff" strokeWidth={0.8} strokeLinejoin="round" />
        </G>
      );
    case 'flag':
      // bayraq (kings): a tall pole with the ruler's own flag
      return (
        <G>
          <Path d="M8 0 L8 -46" stroke="#5d4037" strokeWidth={1.6} />
          <Circle cx={8} cy={-47} r={1.6} fill="#f1c40f" />
          <G transform="translate(8 -45)">
            <CivFlag civ={civ} color={color} />
          </G>
        </G>
      );
    case 'none':
      return null;
  }
}

/** A little person: legs, tunic shaded left/right, arms, head, hat and weapon */
function Person({
  color,
  hat,
  weapon,
  shield,
  cape,
  face,
  civ,
  clipId = 'face',
}: {
  color: string;
  hat: Hat;
  weapon: Weapon;
  shield?: 'round' | 'rect';
  cape?: boolean;
  civ?: CivId;
  /** the ruler's painted face instead of the drawn one */
  face?: ImageSourcePropType;
  /** unique clip id when many figures share one SVG */
  clipId?: string;
}) {
  return (
    <G>
      {cape ? <Path d="M-6 -21 L-9 -4 L9 -4 L6 -21 Z" fill={shade(color, 0.35)} /> : null}
      <Rect x={-4} y={-8} width={3} height={8} rx={1} fill={DARK} />
      <Rect x={1} y={-8} width={3} height={8} rx={1} fill={shade(DARK, 0.2)} />
      <Path d="M-6 -20 L0 -21 L0 -6 L-7 -6 Z" fill={tint(color, 0.12)} />
      <Path d="M0 -21 L6 -20 L7 -6 L0 -6 Z" fill={shade(color, 0.18)} />
      <Path d="M-6 -20 L0 -21 L6 -20 L7 -6 L-7 -6 Z" fill="none" stroke={shade(color, 0.55)} strokeOpacity={0.5} strokeWidth={0.6} />
      <Path d="M-3 -20.6 L0 -17 L3 -20.6" stroke={tint(color, 0.45)} strokeWidth={1} fill="none" />
      <Rect x={-7} y={-10} width={14} height={2} fill={shade(color, 0.45)} />
      <Rect x={-9} y={-19} width={3} height={9} rx={1.5} fill={tint(color, 0.05)} />
      <Rect x={6} y={-19} width={3} height={9} rx={1.5} fill={shade(color, 0.25)} />
      {face ? (
        <G>
          <Defs>
            <ClipPath id={clipId}>
              <Circle cx={0} cy={-25} r={6} />
            </ClipPath>
          </Defs>
          <Circle cx={0} cy={-25} r={6} fill={SKIN_F} />
          <SvgImage href={face} x={-6} y={-31} width={12} height={12} clipPath={`url(#${clipId})`} preserveAspectRatio="xMidYMid slice" />
          <Circle cx={0} cy={-25} r={6} fill="none" stroke="#7a4b2a" strokeOpacity={0.45} strokeWidth={0.6} />
        </G>
      ) : (
        <G>
          <Circle cx={0} cy={-25} r={5} fill={SKIN_F} stroke="#7a4b2a" strokeOpacity={0.35} strokeWidth={0.6} />
          <Path d="M0 -30 A5 5 0 0 1 0 -20 Z" fill="#dba77c" />
          <Circle cx={-1.8} cy={-25.5} r={0.7} fill={DARK} />
          <Circle cx={1.8} cy={-25.5} r={0.7} fill={DARK} />
        </G>
      )}
      <HatArt hat={hat} color={color} />
      <WeaponArt w={weapon} color={color} civ={civ} />
      {shield === 'round' ? (
        <G>
          <Circle cx={-8} cy={-13} r={5} fill={shade(color, 0.25)} stroke="#c9a227" strokeWidth={1.2} />
          <Circle cx={-8} cy={-13} r={1.4} fill="#c9a227" />
        </G>
      ) : null}
      {shield === 'rect' ? (
        <G>
          <Rect x={-12} y={-20} width={8} height={13} rx={1.5} fill="#b71c1c" stroke="#f1c40f" strokeWidth={1} />
          <Circle cx={-8} cy={-13.5} r={1.4} fill="#f1c40f" />
        </G>
      ) : null}
    </G>
  );
}

/** Horse coats: [coat, shadow, highlight] */
const COATS: Record<string, [string, string, string]> = {
  bay: ['#8a5a33', '#5a3820', '#a8764a'],
  chestnut: ['#9b4f2a', '#62301a', '#b96c43'],
  dun: ['#c9a77c', '#8f6d46', '#e0c39b'],
  black: ['#3b3029', '#1f1712', '#5b4b40'],
  grey: ['#b8b4ad', '#7d7973', '#d6d2cb'],
};
/** which coat each cavalry unit rides */
const UNIT_COAT: Partial<Record<Unit['type'], keyof typeof COATS>> = {
  rider: 'bay',
  horseArcher: 'dun',
  qizilbash: 'chestnut',
  boru: 'grey',
  ghulam: 'black',
  kipchak: 'dun',
  lancer: 'grey',
  sakaArcher: 'chestnut',
  cossack: 'black',
  conquistador: 'grey',
  bargir: 'chestnut',
  keshik: 'bay',
};

/** A horse in profile facing right: arched neck, mane, tail, bent legs, a saddle cloth in the player's colour */
function Horse({ color, coat = 'bay' }: { color: string; coat?: keyof typeof COATS }) {
  const [c, dark, light] = COATS[coat];
  const ink = '#3a2414';
  return (
    <G>
      {/* far legs */}
      <Path d="M6.5 -8.5 C7.2 -5.5 7.6 -3.5 6.8 -0.6" stroke={dark} strokeWidth={2.3} fill="none" strokeLinecap="round" />
      <Path d="M-7.5 -8.5 C-9.6 -6 -9.4 -3.4 -8.2 -0.6" stroke={dark} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Rect x={5.6} y={-1.4} width={2.6} height={1.6} rx={0.5} fill={ink} />
      <Rect x={-9.4} y={-1.4} width={2.6} height={1.6} rx={0.5} fill={ink} />
      {/* tail */}
      <Path d="M-13 -14.5 C-17.5 -14 -19 -9 -17 -3.5 C-16.2 -6.5 -15 -9.5 -13.2 -11" fill={dark} />
      {/* body */}
      <Path d="M-13.4 -12 C-14 -16.6 -9.6 -18.8 -3.4 -18.2 C1.6 -17.8 5.4 -18.6 9 -17 C12.4 -15.4 13.2 -11.2 10.6 -8.6 C7 -6.6 -5.6 -6.6 -10 -7.6 C-12.6 -8.3 -13.7 -9.8 -13.4 -12 Z" fill={c} />
      <Path d="M-10 -7.6 C-5.6 -6.6 7 -6.6 10.6 -8.6 C9.8 -7.6 9 -7.3 8 -7 C3 -6.2 -5.5 -6.2 -10 -7.6 Z" fill={dark} opacity={0.5} />
      <Path d="M-12.6 -13.5 C-11.5 -16.4 -7.5 -17.6 -3 -17.2" stroke={light} strokeWidth={1.3} fill="none" strokeLinecap="round" opacity={0.8} />
      {/* neck, mane, head */}
      <Path d="M4.5 -17.2 C6.6 -21.6 9 -25.6 12.2 -27.8 L15.6 -26.4 C14.8 -22 13.6 -16.8 11.2 -11.4 C9.5 -13.6 7 -15.8 4.5 -17.2 Z" fill={c} />
      <Path d="M11.4 -28.4 C8.4 -25.6 6.2 -21.6 4 -17.6 L6.8 -17 C8.4 -20.6 10.4 -24.2 13 -27.2 Z" fill={dark} />
      <Path d="M12.2 -29.2 L10.4 -31 L11 -28 Z" fill={dark} />
      <Path d="M11.2 -28.4 C12.8 -30.6 16 -30.2 17.8 -28 L22.4 -22.8 C23.4 -21.4 22.4 -19.6 20.7 -20 L15.4 -22.4 C13 -23.4 11 -25.4 11.2 -28.4 Z" fill={c} />
      <Path d="M19.4 -21 L22.4 -22.8 C23.4 -21.4 22.4 -19.6 20.7 -20 Z" fill={dark} opacity={0.6} />
      <Path d="M12.6 -28.6 L12.9 -32.4 L14.9 -29.2 Z" fill={c} />
      <Path d="M13.2 -29 L13.3 -31 L14.2 -29.4 Z" fill={dark} />
      <Circle cx={15.9} cy={-26.2} r={0.85} fill={ink} />
      <Circle cx={21.2} cy={-21.6} r={0.55} fill={ink} />
      {/* reins from the muzzle to the rider */}
      <Path d="M19.6 -21.8 C14 -21 8 -20.6 3.5 -21.5" stroke={ink} strokeWidth={0.7} fill="none" />
      {/* saddle cloth in the player's colour */}
      <Path d="M-5.6 -18.4 C-2 -18.9 2.4 -19 4.6 -18.4 L4 -10.8 C0.6 -10.2 -2.6 -10.2 -5.2 -10.8 Z" fill={color} />
      <Path d="M-5.2 -11.6 C-2.6 -11 0.6 -11 4.1 -11.6" stroke="#f7c948" strokeWidth={1} fill="none" />
      <Path d="M-4 -19.4 C-1.4 -20.6 2 -20.4 3.4 -19.2 L3.2 -17.8 L-3.8 -17.8 Z" fill="#4a2f1b" />
      {/* near legs */}
      <Path d="M9.4 -8.8 C10.6 -5.6 11 -3.4 10.2 -0.6" stroke={c} strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Path d="M-10.6 -8.8 C-13 -6.4 -12.8 -3.4 -11.2 -0.6" stroke={c} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      <Rect x={8.9} y={-1.4} width={2.7} height={1.6} rx={0.5} fill={ink} />
      <Rect x={-12.6} y={-1.4} width={2.7} height={1.6} rx={0.5} fill={ink} />
    </G>
  );
}

function Elephant({ color }: { color: string }) {
  return (
    <G>
      <Path d="M-11 0 L-11 -9 M-5 0 L-5 -9 M5 0 L5 -9 M11 0 L11 -9" stroke="#6f757b" strokeWidth={4} strokeLinecap="round" />
      <Ellipse cx={0} cy={-14} rx={14} ry={9} fill="#9aa1a8" />
      <Path d="M0 -23 Q14 -22 14 -14 Q14 -6 0 -5 Z" fill="#848b92" />
      <Ellipse cx={14} cy={-17} rx={6} ry={6.5} fill="#9aa1a8" />
      <Path d="M18 -14 Q22 -6 19 0" stroke="#8a9198" strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M17 -12 L22 -11" stroke="#fffaf0" strokeWidth={1.6} strokeLinecap="round" />
      <Ellipse cx={10} cy={-17} rx={4} ry={5} fill="#b3b9bf" />
      <Rect x={-7} y={-26} width={12} height={5} rx={1.5} fill={color} />
    </G>
  );
}

function Catapult({ color }: { color: string }) {
  return (
    <G>
      <Path d="M-12 -4 L12 -4 L10 -8 L-10 -8 Z" fill="#8d5a2b" />
      <Path d="M-6 -8 L-2 -22 L2 -22 L6 -8" stroke="#6d4421" strokeWidth={2} fill="none" />
      <Path d="M-10 -18 L10 -26" stroke="#a0693a" strokeWidth={2.4} strokeLinecap="round" />
      <Circle cx={-10} cy={-18} r={3} fill="#757575" />
      <Circle cx={-8} cy={-3} r={3.5} fill="#5d4037" stroke="#3e2723" strokeWidth={1} />
      <Circle cx={8} cy={-3} r={3.5} fill="#5d4037" stroke="#3e2723" strokeWidth={1} />
      <Rect x={-3} y={-12} width={6} height={4} fill={color} />
    </G>
  );
}

function Boat({ color }: { color: string }) {
  return (
    <G>
      <Path d="M-15 -6 L15 -6 L10 2 L-11 2 Z" fill="#8d5a2b" />
      <Path d="M0 -6 L15 -6 L10 2 L0 2 Z" fill="#6d4421" />
      <Path d="M0 -6 L0 -36" stroke="#5d4037" strokeWidth={1.6} />
      <Path d="M1 -34 Q13 -24 1 -10 Z" fill={tint(color, 0.15)} />
      <Path d="M-1 -30 Q-10 -22 -1 -12 Z" fill={shade(color, 0.15)} />
      <Path d="M0 -36 L8 -38 L0 -40 Z" fill="#fafafa" />
    </G>
  );
}

interface FigureSpec {
  mount?: 'horse' | 'elephant';
  machine?: 'catapult' | 'boat';
  /** size of the machine (small boat / big ship) */
  scale?: number;
  hat: Hat;
  weapon: Weapon;
  shield?: 'round' | 'rect';
  cape?: boolean;
}

export const FIGURES: Record<Unit['type'] | 'villager', FigureSpec> = {
  warrior: { hat: 'helmet', weapon: 'sword', shield: 'round' },
  spearman: { hat: 'helmet', weapon: 'spear', shield: 'round' },
  archer: { hat: 'hood', weapon: 'bow' },
  rider: { mount: 'horse', hat: 'fur', weapon: 'spear' },
  horseArcher: { mount: 'horse', hat: 'fur', weapon: 'bow' },
  catapult: { machine: 'catapult', hat: 'helmet', weapon: 'none' },
  boat: { machine: 'boat', hat: 'helmet', weapon: 'none', scale: 0.75 },
  ship: { machine: 'boat', hat: 'helmet', weapon: 'none' },
  bigShip: { machine: 'boat', hat: 'helmet', weapon: 'none', scale: 1.3 },
  janissary: { hat: 'bork', weapon: 'musket' },
  qizilbash: { mount: 'horse', hat: 'qizilbash', weapon: 'sword' },
  boru: { mount: 'horse', hat: 'wolf', weapon: 'spear' },
  ghulam: { mount: 'horse', hat: 'spike', weapon: 'sword', shield: 'round' },
  elephant: { mount: 'elephant', hat: 'fur', weapon: 'spear' },
  kipchak: { mount: 'horse', hat: 'fur', weapon: 'sword' },
  lancer: { mount: 'horse', hat: 'helmet', weapon: 'spear', shield: 'round' },
  teppo: { hat: 'helmet', weapon: 'musket' },
  legionary: { hat: 'crest', weapon: 'sword', shield: 'rect' },
  guard: { hat: 'bicorne', weapon: 'musket' },
  phalanx: { hat: 'crest', weapon: 'spear', shield: 'round' },
  immortal: { hat: 'tiara', weapon: 'bow' },
  sakaArcher: { mount: 'horse', hat: 'fur', weapon: 'bow' },
  cossack: { mount: 'horse', hat: 'papakha', weapon: 'sword' },
  conquistador: { mount: 'horse', hat: 'morion', weapon: 'spear' },
  grenadier: { hat: 'mitre', weapon: 'musket' },
  bargir: { mount: 'horse', hat: 'turban', weapon: 'spear' },
  longbowman: { hat: 'hood', weapon: 'bow' },
  chukonu: { hat: 'kasa', weapon: 'bow' },
  keshik: { mount: 'horse', hat: 'spike', weapon: 'bow' },
  samurai: { hat: 'kabuto', weapon: 'sword' },
  king: { hat: 'crown', weapon: 'flag', cape: true },
  commander: { hat: 'plume', weapon: 'banner', cape: true },
  villager: { hat: 'straw', weapon: 'hoe' },
};

/** A unit standing on its tile, feet at (0,0). Draws inside an SVG <G>. */
export function UnitFigure({
  type,
  color,
  elite,
  face,
  civ,
  clipId,
}: {
  type: Unit['type'] | 'villager';
  color: string;
  elite?: boolean;
  face?: ImageSourcePropType;
  /** whose flag a king carries */
  civ?: CivId;
  clipId?: string;
}) {
  const f = FIGURES[type];
  const person = <Person color={color} hat={f.hat} weapon={f.weapon} shield={f.shield} cape={f.cape} face={face} civ={civ} clipId={clipId} />;
  return (
    <G>
      <Ellipse cx={0} cy={0} rx={13} ry={4.5} fill="#000" opacity={0.22} />
      <Ellipse cx={0} cy={-0.5} rx={11} ry={3.6} fill={color} stroke={elite ? '#f7c948' : '#ffffff'} strokeWidth={elite ? 1.8 : 1} />
      {f.machine === 'catapult' ? <Catapult color={color} /> : null}
      {f.machine === 'boat' ? (
        f.scale ? (
          <G transform={`scale(${f.scale})`}>
            <Boat color={color} />
          </G>
        ) : (
          <Boat color={color} />
        )
      ) : null}
      {f.mount === 'horse' ? (
        <G>
          <G transform="translate(-2 -11) scale(0.82)">{person}</G>
          <Horse color={color} coat={type === 'villager' ? 'bay' : UNIT_COAT[type]} />
        </G>
      ) : null}
      {f.mount === 'elephant' ? (
        <G>
          <G transform="translate(-1 -20) scale(0.75)">{person}</G>
          <Elephant color={color} />
        </G>
      ) : null}
      {!f.mount && !f.machine ? person : null}
    </G>
  );
}
