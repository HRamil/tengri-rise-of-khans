import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import { theme } from './theme';

/**
 * Hand-drawn diplomacy icons (instead of emoji, which look different and
 * cartoonish on every phone):
 * - ferman: a sealed decree scroll — the diplomacy button and offers
 * - peace: an olive branch
 * - alliance: two linked rings
 * - trade: a balance
 */
export type OfferIconKind = 'ferman' | 'peace' | 'alliance' | 'trade';

const INK = '#2a1a0e';
const PARCHMENT = '#f3dfb1';
const PARCHMENT_DARK = '#d7b97a';
const SEAL = '#b3261e';
const LEAF = '#7fae4c';

export function OfferIcon({ kind, size = 22 }: { kind: OfferIconKind; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {kind === 'ferman' ? <Ferman /> : kind === 'peace' ? <Peace /> : kind === 'alliance' ? <Alliance /> : <Trade />}
    </Svg>
  );
}

function Ferman() {
  return (
    <G>
      {/* sheet */}
      <Rect x={5} y={4.5} width={14} height={15} rx={1} fill={PARCHMENT} stroke={INK} strokeWidth={1.1} />
      {/* rolled top and bottom */}
      <Rect x={3.5} y={2.5} width={17} height={3.2} rx={1.6} fill={PARCHMENT_DARK} stroke={INK} strokeWidth={1.1} />
      <Rect x={3.5} y={18.3} width={17} height={3.2} rx={1.6} fill={PARCHMENT_DARK} stroke={INK} strokeWidth={1.1} />
      {/* writing */}
      <Line x1={7.5} y1={8.5} x2={16.5} y2={8.5} stroke={INK} strokeWidth={1} strokeLinecap="round" opacity={0.7} />
      <Line x1={7.5} y1={11} x2={13.5} y2={11} stroke={INK} strokeWidth={1} strokeLinecap="round" opacity={0.7} />
      {/* ribbon + wax seal */}
      <Path d="M14.2 15.5 L13.2 19.6 L14.9 18.8 L15.9 20.2 L16.4 15.8 Z" fill={theme.gold} stroke={INK} strokeWidth={0.6} />
      <Circle cx={15.6} cy={14.4} r={2.6} fill={SEAL} stroke={INK} strokeWidth={0.9} />
      <Circle cx={15.6} cy={14.4} r={1.2} fill="none" stroke="#f0a49c" strokeWidth={0.7} />
    </G>
  );
}

function Peace() {
  const leaves: [number, number, number][] = [
    [8, 15.5, -50],
    [10.5, 12.2, -35],
    [13.6, 9.6, -20],
    [11.2, 17.2, 35],
    [14.2, 14, 25],
    [16.8, 11, 15],
  ];
  return (
    <G>
      <Path d="M4.5 20 C 9 16, 14 11, 19.5 5" fill="none" stroke="#6b4a26" strokeWidth={1.4} strokeLinecap="round" />
      {leaves.map(([x, y, r], i) => (
        <Ellipse key={i} cx={x} cy={y} rx={2.6} ry={1.15} fill={LEAF} stroke={INK} strokeWidth={0.6} rotation={r} origin={`${x}, ${y}`} />
      ))}
      <Circle cx={18.4} cy={7.6} r={1.3} fill="#3f5b2a" stroke={INK} strokeWidth={0.5} />
    </G>
  );
}

function Alliance() {
  return (
    <G>
      <Circle cx={9} cy={12} r={5.6} fill="none" stroke={INK} strokeWidth={3.4} />
      <Circle cx={15} cy={12} r={5.6} fill="none" stroke={INK} strokeWidth={3.4} />
      <Circle cx={9} cy={12} r={5.6} fill="none" stroke={theme.gold} strokeWidth={2} />
      <Circle cx={15} cy={12} r={5.6} fill="none" stroke="#c7d0d8" strokeWidth={2} />
      {/* weave: the gold ring passes over the silver one at the top */}
      <Path d="M10.45 6.59 A 5.6 5.6 0 0 1 13.29 8.4" fill="none" stroke={INK} strokeWidth={3.4} />
      <Path d="M10.45 6.59 A 5.6 5.6 0 0 1 13.29 8.4" fill="none" stroke={theme.gold} strokeWidth={2} />
    </G>
  );
}

function Trade() {
  return (
    <G>
      <Line x1={12} y1={4} x2={12} y2={19} stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
      <Line x1={12} y1={4} x2={12} y2={19} stroke={theme.gold} strokeWidth={1.4} strokeLinecap="round" />
      <Line x1={4.5} y1={7} x2={19.5} y2={7} stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      <Line x1={4.5} y1={7} x2={19.5} y2={7} stroke={theme.gold} strokeWidth={1.2} strokeLinecap="round" />
      <Line x1={5} y1={7} x2={3} y2={13} stroke={INK} strokeWidth={0.7} />
      <Line x1={5} y1={7} x2={7} y2={13} stroke={INK} strokeWidth={0.7} />
      <Line x1={19} y1={7} x2={17} y2={13} stroke={INK} strokeWidth={0.7} />
      <Line x1={19} y1={7} x2={21} y2={13} stroke={INK} strokeWidth={0.7} />
      <Path d="M2.3 13 H7.7 A 2.7 2.4 0 0 1 2.3 13 Z" fill={theme.gold} stroke={INK} strokeWidth={0.8} />
      <Path d="M16.3 13 H21.7 A 2.7 2.4 0 0 1 16.3 13 Z" fill={theme.gold} stroke={INK} strokeWidth={0.8} />
      <Rect x={8.5} y={18.6} width={7} height={2.2} rx={1} fill={theme.gold} stroke={INK} strokeWidth={0.8} />
      <Circle cx={12} cy={3.6} r={1.3} fill={theme.gold} stroke={INK} strokeWidth={0.7} />
    </G>
  );
}

export function offerKind(treaty?: 'peace' | 'alliance'): OfferIconKind {
  return treaty === 'peace' ? 'peace' : treaty === 'alliance' ? 'alliance' : 'trade';
}
