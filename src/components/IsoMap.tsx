import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Icon } from '@/components/Icon';
import { caravanLinks, connectedToCapital, isCoast, isNaval, PEARL_GOLD, tileAt } from '@/game/rules';
import { theme } from '@/components/theme';
import { Text } from '@/components/IText';
import Svg, { Circle, Ellipse, G, Line, Polygon } from 'react-native-svg';

import type { City, CivId, GameState, Tile, Unit } from '@/game/types';
import { KingPortrait } from './KingPortrait';

import { FACES } from './faces';
import { CityArt, Cloud, DEPTH, ELITE, TH, TileBlock, TileDecor, TW, UnitFigure, diamond, shade } from './MapArt';

export { TH, TW };
const PAD = 44; // room above the first row for trees, towers and units
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 1.8;

export function isoPos(x: number, y: number, h: number) {
  return { left: (x - y + h - 1) * (TW / 2), top: (x + y) * (TH / 2) + PAD };
}

export function screenToTile(px: number, py: number, w: number, h: number): [number, number] | null {
  // inverse of isoPos (pointer measured from board origin, unscaled)
  const a = (px - (h - 1) * (TW / 2) - TW / 2) / (TW / 2);
  const b = (py - PAD - TH / 2) / (TH / 2);
  const x = Math.round((a + b) / 2);
  const y = Math.round((b - a) / 2);
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  return [x, y];
}

type Sight = 0 | 1 | 2;

type Sightf = (t: Tile) => Sight;

/**
 * One tile: terrain block, roads, dimming, city or decorations.
 * Memoised by a short signature, so after an order only the tiles that really
 * changed are drawn again (redrawing a 32×32 map on every tap made the game lag).
 */
const TileCell = memo(
  function TileCell({ t, sg, cx, cy, ownerColor, city, cityColor, roads, me }: {
    t: Tile;
    sig: string;
    sg: Sight;
    cx: number;
    cy: number;
    ownerColor?: string;
    city?: City;
    cityColor?: string;
    roads: [number, number][];
    me: string;
  }) {
    const k = `${t.x},${t.y}`;
    if (sg === 0) return <Cloud cx={cx} cy={cy} k={`c${k}`} />;
    return (
      <G>
        <TileBlock k={`t${k}`} t={t} cx={cx} cy={cy} ownerColor={ownerColor} />
        {roads.map(([mx, my], i) => (
          <Line key={i} x1={cx} y1={cy} x2={mx} y2={my} stroke="#c7a46d" strokeWidth={6} strokeLinecap="round" />
        ))}
        {sg === 1 ? <Polygon points={diamond(cx, cy)} fill="#140f0a" opacity={0.28} /> : null}
        {city ? <CityArt c={city} cx={cx} cy={cy} color={cityColor} /> : <TileDecor t={t} cx={cx} cy={cy} me={me} />}
      </G>
    );
  },
  (a, b) => a.sig === b.sig,
);

/** Territory borders on edges where the owner changes — redrawn only when borders move */
const Borders = memo(
  function Borders({ state, sight }: { state: GameState; sight: Sightf; sig: string }) {
    const { width: w, height: h } = state;
    const colorOf = (pid?: string | null) => state.players.find((p) => p.id === pid)?.color;
    const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? state.tiles[y * w + x] : undefined);
    const out: ReactNode[] = [];
    for (const t of state.tiles) {
      if (!t.owner || sight(t) === 0) continue; // no borders on unexplored land
      const p = isoPos(t.x, t.y, h);
      const cx = p.left + TW / 2;
      const cy = p.top + TH / 2;
      const col = shade(colorOf(t.owner) ?? '#000', 0.1);
      const edges: [number, number, number, number, number, number][] = [
        [0, -1, cx, cy - TH / 2, cx + TW / 2, cy],
        [1, 0, cx + TW / 2, cy, cx, cy + TH / 2],
        [0, 1, cx, cy + TH / 2, cx - TW / 2, cy],
        [-1, 0, cx - TW / 2, cy, cx, cy - TH / 2],
      ];
      for (const [dx, dy, x1, y1, x2, y2] of edges) {
        const n = at(t.x + dx, t.y + dy);
        if (n && n.owner === t.owner) continue;
        out.push(<Line key={`b${t.x},${t.y}${dx}${dy}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={3} strokeLinecap="round" opacity={0.9} />);
      }
    }
    return <G>{out}</G>;
  },
  (a, b) => a.sig === b.sig,
);

/**
 * One diagonal band of the map (a few rows of x+y) in its own small SVG.
 * The old single board-sized SVG was redrawn whole after every order, replay
 * frame and poll — the main cause of the game freezing on phones. Now only the
 * band whose tiles really changed is drawn again.
 */
const Band = memo(
  function Band({ cells, left, top, width, height }: { cells: ReactNode[]; sig: string; left: number; top: number; width: number; height: number }) {
    return (
      <Svg width={width} height={height} viewBox={`${left} ${top} ${width} ${height}`} style={{ position: 'absolute', left, top }}>
        {cells}
      </Svg>
    );
  },
  (a, b) => a.sig === b.sig && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height,
);

/** rows of x+y per band */
const BAND = 4;

/** Terrain, decorations and cities, drawn back to front in diagonal bands */
const Ground = memo(function Ground({ state, sight, me }: { state: GameState; sight: Sightf; me: string }) {
  const { width: w, height: h } = state;
  const bw = (w + h) * (TW / 2);
  const bh = (w + h) * (TH / 2) + PAD + DEPTH;
  const colorOf = (pid?: string | null) => state.players.find((p) => p.id === pid)?.color;
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? state.tiles[y * w + x] : undefined);
  // back-to-front order never changes for a map size
  const order = useMemo(() => {
    const idx = Array.from({ length: w * h }, (_, i) => i);
    return idx.sort((a, b) => (a % w) + Math.floor(a / w) - ((b % w) + Math.floor(b / w)) || (a % w) - (b % w));
  }, [w, h]);

  const bands: { cells: ReactNode[]; sig: string[]; minL: number; maxL: number; d0: number; d1: number }[] = [];
  let borderSig = '';
  for (const i of order) {
    const t = state.tiles[i];
    const d = t.x + t.y;
    const bi = Math.floor(d / BAND);
    const band = (bands[bi] ??= { cells: [], sig: [], minL: Infinity, maxL: -Infinity, d0: d, d1: d });
    const p = isoPos(t.x, t.y, h);
    band.minL = Math.min(band.minL, p.left);
    band.maxL = Math.max(band.maxL, p.left);
    band.d0 = Math.min(band.d0, d);
    band.d1 = Math.max(band.d1, d);
    const cx = p.left + TW / 2;
    const cy = p.top + TH / 2;
    const sg = sight(t);
    if (sg > 0 && t.owner) borderSig += `${i}${t.owner};`;
    if (sg === 0) {
      band.cells.push(<TileCell key={i} t={t} sig="0" sg={0} cx={cx} cy={cy} roads={[]} me={me} />);
      band.sig.push('0');
      continue;
    }
    const roads: [number, number][] = [];
    if ((t.road || t.cityId) && t.terrain !== 'water' && t.terrain !== 'ocean') {
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]) {
        const n = at(t.x + dx, t.y + dy);
        if (!n || !(n.road || n.cityId) || !(t.road || n.road)) continue;
        const np = isoPos(n.x, n.y, h);
        roads.push([(cx + np.left + TW / 2) / 2, (cy + np.top + TH / 2) / 2]);
      }
    }
    const c = t.cityId ? state.cities[t.cityId] : undefined;
    const b = t.building;
    const ownerColor = colorOf(t.owner) ?? undefined;
    const cityColor = c ? colorOf(c.owner) ?? undefined : undefined;
    const sig = [
      sg,
      t.terrain,
      t.resource ?? '',
      ownerColor ?? '',
      t.road ? 'r' : '',
      roads.length ? roads.map((r) => r.join('/')).join('|') : '',
      b ? `${b.type}${b.level ?? 1}${b.worked ? 'w' : ''}${b.growIn > 0 ? 'g' : ''}` : '',
      t.owner === me ? 'm' : '',
      c ? `${c.owner}${c.level}${c.walls ? 'W' : ''}${c.isCapital ? 'C' : ''}${cityColor}` : '',
    ].join(':');
    band.cells.push(<TileCell key={i} t={t} sig={sig} sg={sg} cx={cx} cy={cy} ownerColor={ownerColor} city={c} cityColor={cityColor} roads={roads} me={me} />);
    band.sig.push(sig);
  }
  return (
    <View style={[StyleSheet.absoluteFill, { width: bw, height: bh }]}>
      {bands.map((band, bi) => {
        // tall art (trees, towers, clouds) reaches up to PAD above its tile; land blocks hang DEPTH below
        const top = Math.max(0, band.d0 * (TH / 2) - 14);
        const bottom = Math.min(bh, band.d1 * (TH / 2) + PAD + TH + DEPTH + 4);
        const left = Math.max(0, band.minL - 8);
        const right = Math.min(bw, band.maxL + TW + 8);
        return <Band key={bi} cells={band.cells} sig={band.sig.join('~')} left={left} top={top} width={right - left} height={bottom - top} />;
      })}
      <Svg width={bw} height={bh} style={StyleSheet.absoluteFill}>
        <Borders state={state} sight={sight} sig={borderSig} />
      </Svg>
    </View>
  );
});

/**
 * Caravan routes: a gold dashed line between my markets and the markets they trade with
 * (joined by road through my or my allies' land).
 */
const Routes = memo(function Routes({ state, me }: { state: GameState; me: string }) {
  const { height: h } = state;
  const links = caravanLinks(state, me);
  const pairs = new Map<string, [number, number, number, number]>();
  for (const [a, partners] of links)
    for (const b of partners) {
      const key = [a, b].sort().join('|');
      if (pairs.has(key)) continue;
      const [ax, ay] = a.split(',').map(Number);
      const [bx, by] = b.split(',').map(Number);
      const pa = isoPos(ax, ay, h);
      const pb = isoPos(bx, by, h);
      pairs.set(key, [pa.left + TW / 2, pa.top + TH / 2, pb.left + TW / 2, pb.top + TH / 2]);
    }
  if (!pairs.size) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [ax, ay, bx, by] of pairs.values()) {
    x0 = Math.min(x0, ax, bx);
    y0 = Math.min(y0, ay, by);
    x1 = Math.max(x1, ax, bx);
    y1 = Math.max(y1, ay, by);
  }
  x0 -= 10;
  y0 -= 10;
  const w = x1 - x0 + 20;
  const hh = y1 - y0 + 20;
  return (
    <Svg width={w} height={hh} viewBox={`${x0} ${y0} ${w} ${hh}`} style={{ position: 'absolute', left: x0, top: y0 }}>
      {[...pairs.entries()].map(([k, [ax, ay, bx, by]]) => (
        <G key={k}>
          <Line x1={ax} y1={ay} x2={bx} y2={by} stroke="#1d1733" strokeWidth={5} strokeLinecap="round" opacity={0.45} />
          <Line x1={ax} y1={ay} x2={bx} y2={by} stroke="#e9b949" strokeWidth={2.6} strokeDasharray="7 6" strokeLinecap="round" />
          <Circle cx={ax} cy={ay} r={4} fill="#e9b949" stroke="#1d1733" strokeWidth={1.2} />
          <Circle cx={bx} cy={by} r={4} fill="#e9b949" stroke="#1d1733" strokeWidth={1.2} />
        </G>
      ))}
    </Svg>
  );
});

/** Selection, movement dots and attack targets */
const Overlay = memo(function Overlay({ state, highlights }: { state: GameState; highlights: Map<string, 'move' | 'attack' | 'select'> }) {
  const { height: h } = state;
  const els: ReactNode[] = [];
  for (const [k, kind] of highlights) {
    const [x, y] = k.split(',').map(Number);
    const p = isoPos(x, y, h);
    const cx = p.left + TW / 2;
    const cy = p.top + TH / 2;
    if (kind === 'move') {
      els.push(<Circle key={k} cx={cx} cy={cy} r={6} fill="#ffffff" opacity={0.85} stroke="#2b2b2b" strokeWidth={1} strokeOpacity={0.25} />);
    } else if (kind === 'attack') {
      els.push(<Polygon key={k} points={diamond(cx, cy, 4)} fill="#e53935" opacity={0.25} stroke="#e53935" strokeWidth={3} />);
    } else {
      els.push(<Polygon key={k} points={diamond(cx, cy, 2)} fill="#ffd54f" opacity={0.25} stroke="#ffd54f" strokeWidth={3} />);
    }
  }
  if (!els.length) return null;
  // a small SVG around the highlights instead of a board-sized one (that cost a full redraw per tap)
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const k of highlights.keys()) {
    const [x, y] = k.split(',').map(Number);
    const p = isoPos(x, y, h);
    x0 = Math.min(x0, p.left);
    y0 = Math.min(y0, p.top);
    x1 = Math.max(x1, p.left + TW);
    y1 = Math.max(y1, p.top + TH);
  }
  x0 -= 6;
  y0 -= 6;
  const ow = x1 - x0 + 12;
  const oh = y1 - y0 + 12;
  return (
    <Svg width={ow} height={oh} viewBox={`${x0} ${y0} ${ow} ${oh}`} style={{ position: 'absolute', left: x0, top: y0 }}>
      {els}
    </Svg>
  );
});

/** A small eye on tiles known only through spies (Kəşfiyyat), so the player knows why they see them */
const IntelMarks = memo(function IntelMarks({ state, intel }: { state: GameState; intel: Set<number> }) {
  const { width: w, height: h } = state;
  const els: ReactNode[] = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const i of intel) {
    const p = isoPos(i % w, Math.floor(i / w), h);
    const cx = p.left + TW / 2;
    const cy = p.top + TH / 2 - 2;
    x0 = Math.min(x0, p.left);
    y0 = Math.min(y0, p.top);
    x1 = Math.max(x1, p.left + TW);
    y1 = Math.max(y1, p.top + TH);
    els.push(
      <G key={i} opacity={0.75}>
        <Ellipse cx={cx} cy={cy} rx={5} ry={2.8} fill="#f3ead8" stroke="#5b2c6f" strokeWidth={0.8} />
        <Circle cx={cx} cy={cy} r={1.5} fill="#5b2c6f" />
      </G>,
    );
  }
  if (!els.length) return null;
  const ow = x1 - x0;
  const oh = y1 - y0;
  return (
    <Svg width={ow} height={oh} viewBox={`${x0} ${y0} ${ow} ${oh}`} style={{ position: 'absolute', left: x0, top: y0 }} pointerEvents="none">
      {els}
    </Svg>
  );
});

function HpBar({ hp, max, width }: { hp: number; max: number; width: number }) {
  const r = Math.max(0, Math.min(1, hp / max));
  const col = r > 0.6 ? '#43a047' : r > 0.3 ? '#fbc02d' : '#e53935';
  return (
    <View style={[styles.hpBar, { width }]}>
      <View style={{ width: Math.max(2, (width - 2) * r), height: 4, borderRadius: 2, backgroundColor: col }} />
    </View>
  );
}

const UnitView = memo(
  function UnitView({ unit, h, color, maxHp, civ, pearl }: { unit: Unit; h: number; color: string; maxHp: number; civ: CivId; pearl?: boolean }) {
  const pos = isoPos(unit.x, unit.y, h);
  const cx = pos.left + TW / 2;
  const cy = pos.top + TH / 2;
  const elite = ELITE.includes(unit.type);
  const king = unit.type === 'king';
  return (
    <View style={[styles.unitWrap, { left: cx - 26, top: cy - 52, width: 52 }]}>
      <Svg width={52} height={58} viewBox="-26 -52 52 58">
        <UnitFigure type={unit.type} color={color} elite={elite} face={FACES[civ]} civ={civ} />
      </Svg>
      <View style={styles.unitInfo}>
        {king ? (
          <View style={[styles.kingBadge, { borderColor: color }]}>
            <KingPortrait civ={civ} size={18} />
          </View>
        ) : null}
        {/* health bar only on wounded units: a full bar on every figure made big armies hard to read */}
        {unit.hp < maxHp ? <HpBar hp={unit.hp} max={maxHp} width={26} /> : null}
      </View>
      {/* names (commanders and others) show in the panel when the unit is tapped, not on the map */}
      {pearl ? (
        <View style={styles.pearl}>
          <Icon name="gold" size={12} />
          <Text style={styles.pearlText}>+{PEARL_GOLD}</Text>
        </View>
      ) : null}
      {unit.cargo?.length ? (
        <Text style={[styles.cargo, { backgroundColor: shade(color, 0.25) }]}>⚔️×{unit.cargo.length}</Text>
      ) : null}
    </View>
  );
  },
  (a, b) =>
    a.unit.x === b.unit.x &&
    a.unit.y === b.unit.y &&
    a.unit.hp === b.unit.hp &&
    a.unit.type === b.unit.type &&
    a.unit.name === b.unit.name &&
    (a.unit.cargo?.length ?? 0) === (b.unit.cargo?.length ?? 0) &&
    a.h === b.h &&
    a.color === b.color &&
    a.maxHp === b.maxHp &&
    a.civ === b.civ &&
    a.pearl === b.pearl,
);

/** City name plates and units — memoised so panning the map doesn't redraw them */
const Pieces = memo(function Pieces({
  state,
  fog,
  maxHp,
}: {
  state: GameState;
  fog?: { visible: Set<number>; explored: number[] };
  maxHp: (u: Unit) => number;
}) {
  const { width: w, height: h } = state;
  const colorOf = (pid?: string | null) => state.players.find((p) => p.id === pid)?.color;
  const cities = Object.values(state.cities).filter((c) => !fog || fog.explored[c.y * w + c.x]);
  // buildings show their health only once hit (and only while we can see them)
  const hurt = state.tiles.filter((t) => t.building?.hp !== undefined && (!fog || fog.visible.has(t.y * w + t.x)));
  const units = Object.values(state.units)
    .filter((u) => !fog || fog.visible.has(u.y * w + u.x))
    .sort((a, b) => a.x + a.y - (b.x + b.y));
  return (
    <>
      {cities.map((c) => {
        const pos = isoPos(c.x, c.y, h);
        const col = c.owner ? colorOf(c.owner) ?? '#555' : '#6d5c45';
        return (
          <View key={c.id} style={[styles.labelWrap, { left: pos.left - 14, top: pos.top + TH - 2 }]}>
            <View style={[styles.cityLabel, { backgroundColor: col }]}>
              {c.isCapital ? <Text style={styles.crown}>★</Text> : null}
              <Text style={styles.cityName} numberOfLines={1}>
                {c.name}
              </Text>
              {c.owner && connectedToCapital(state, c) ? <Icon name="link" size={11} /> : null}
              {c.owner ? <Text style={styles.cityLevel}>{c.level}</Text> : null}
            </View>
          </View>
        );
      })}
      {hurt.map((t) => {
        // only a flame on the map; the health shows when the tile is tapped
        const pos = isoPos(t.x, t.y, h);
        return (
          <Text key={`hp${t.x},${t.y}`} style={[styles.flame, { left: pos.left + TW / 2 - 9, top: pos.top - 4 }]}>
            🔥
          </Text>
        );
      })}
      {units.map((u) => (
        <UnitView
          key={u.id}
          unit={u}
          h={h}
          color={colorOf(u.owner) ?? '#000'}
          maxHp={maxHp(u)}
          civ={state.players.find((p) => p.id === u.owner)?.civId ?? 'europeanHuns'}
          pearl={isNaval(u.type) && tileAt(state, u.x, u.y)?.resource === 'pearl' && !isCoast(state, tileAt(state, u.x, u.y)!)}
        />
      ))}
    </>
  );
});

export interface IsoMapProps {
  state: GameState;
  me: string;
  maxHp: (u: Unit) => number;
  highlights: Map<string, 'move' | 'attack' | 'select'>;
  onTap: (x: number, y: number) => void;
  focus: [number, number];
  /** Fog of war for the viewing player; `intel` = tiles seen only through spies (eye mark) */
  fog?: { visible: Set<number>; explored: number[]; intel?: Set<number> };
}

/** the point between two fingers (or the one finger), in the container's coordinates */
function touchMid(e: GestureResponderEvent): [number, number] {
  const [a, b] = e.nativeEvent.touches;
  if (!a) return [e.nativeEvent.locationX, e.nativeEvent.locationY];
  if (!b) return [a.locationX, a.locationY];
  return [(a.locationX + b.locationX) / 2, (a.locationY + b.locationY) / 2];
}

function touchDist(e: GestureResponderEvent) {
  const [a, b] = e.nativeEvent.touches;
  if (!a || !b) return 0;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

function IsoMapView({ state, me, maxHp, highlights, onTap, focus, fog }: IsoMapProps) {
  const { width: w, height: h } = state;
  const [view, setView] = useState({ w: 0, h: 0 });
  // the camera lives in native animated values: moving the map no longer re-renders React on every finger move
  const camRef = useRef({ x: 0, y: 0, z: 1 });
  const [camX] = useState(() => new Animated.Value(0));
  const [camY] = useState(() => new Animated.Value(0));
  const [camZ] = useState(() => new Animated.Value(1));
  const gesture = useRef({ x: 0, y: 0, z: 1, dist: 0, fx: 0, fy: 0, pinched: false });
  const placed = useRef(false);
  const viewRef = useRef(view);

  const apply = (c: { x: number; y: number; z: number }) => {
    camRef.current = c;
    camX.setValue(c.x);
    camY.setValue(c.y);
    camZ.setValue(c.z);
  };

  const centerOn = (fx: number, fy: number, z = camRef.current.z) => {
    const p = isoPos(fx, fy, h);
    const v = viewRef.current;
    apply({ x: v.w / 2 - (p.left + TW / 2) * z, y: v.h / 2 - (p.top + TH / 2) * z, z });
  };

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    viewRef.current = { w: width, h: height };
    setView({ w: width, h: height });
    if (!placed.current) {
      placed.current = true;
      centerOn(focus[0], focus[1], 1.3);
    }
  };

  // re-centre when the viewer's focus city changes (e.g. capital lost)
  const focusKey = `${focus[0]},${focus[1]}`;
  useEffect(() => {
    if (placed.current) centerOn(focus[0], focus[1]);
  }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomBy = (factor: number) => {
    const c = camRef.current;
    const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, c.z * factor));
    const v = viewRef.current;
    // keep the screen centre fixed
    apply({ x: v.w / 2 - ((v.w / 2 - c.x) * z) / c.z, y: v.h / 2 - ((v.h / 2 - c.y) * z) / c.z, z });
  };

  /* eslint-disable react-hooks/refs */
  // PanResponder handlers only read refs inside gesture callbacks, never during render.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          const [fx, fy] = touchMid(e);
          gesture.current = { ...camRef.current, dist: touchDist(e), fx, fy, pinched: false };
        },
        onPanResponderMove: (e, g) => {
          const st = gesture.current;
          if (e.nativeEvent.touches.length >= 2) {
            const d = touchDist(e);
            if (!st.dist) {
              const [fx, fy] = touchMid(e);
              Object.assign(st, camRef.current, { dist: d, fx, fy });
              return;
            }
            st.pinched = true;
            // zoom around the point between the fingers
            const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, st.z * (d / st.dist)));
            apply({ x: st.fx - ((st.fx - st.x) * z) / st.z, y: st.fy - ((st.fy - st.y) * z) / st.z, z });
            return;
          }
          if (st.pinched) return;
          apply({ x: st.x + g.dx, y: st.y + g.dy, z: st.z });
        },
        onPanResponderRelease: (e, g) => {
          if (!gesture.current.pinched && Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8) {
            // children ignore touches, so locationX/Y are relative to the container
            const c = camRef.current;
            const t = screenToTile((e.nativeEvent.locationX - c.x) / c.z, (e.nativeEvent.locationY - c.y) / c.z, w, h);
            if (t) onTap(t[0], t[1]);
          }
        },
      }),
    [w, h, onTap], // eslint-disable-line react-hooks/exhaustive-deps -- apply only touches refs and animated values
  );
  /* eslint-enable react-hooks/refs */

  const sight = useMemo(() => {
    return (t: Tile): Sight => {
      if (!fog) return 2;
      const i = t.y * w + t.x;
      return fog.visible.has(i) ? 2 : fog.explored[i] ? 1 : 0;
    };
  }, [fog, w]);

  const bw = (w + h) * (TW / 2);
  const bh = (w + h) * (TH / 2) + PAD + DEPTH;

  return (
    <View style={styles.container} onLayout={onLayout}>
      <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
        {view.w > 0 && (
          <Animated.View
            style={{
              pointerEvents: 'none',
              position: 'absolute',
              left: 0,
              top: 0,
              width: bw,
              height: bh,
              transformOrigin: 'top left',
              transform: [{ translateX: camX }, { translateY: camY }, { scale: camZ }],
            }}
          >
            <Ground state={state} sight={sight} me={me} />
            <Routes state={state} me={me} />
            <Overlay state={state} highlights={highlights} />
            {fog?.intel?.size ? <IntelMarks state={state} intel={fog.intel} /> : null}
            <Pieces state={state} fog={fog} maxHp={maxHp} />
          </Animated.View>
        )}
      </View>
      <View style={styles.camButtons}>
        <Pressable style={styles.camBtn} onPress={() => zoomBy(1.25)}>
          <Icon name="g-plus" size={20} color={theme.text} />
        </Pressable>
        <Pressable style={styles.camBtn} onPress={() => zoomBy(0.8)}>
          <Icon name="g-minus" size={20} color={theme.text} />
        </Pressable>
        <Pressable style={styles.camBtn} onPress={() => centerOn(focus[0], focus[1])}>
          <Icon name="g-center" size={20} color={theme.text} />
        </Pressable>
      </View>
    </View>
  );
}

/** Skips re-rendering when the screen re-renders for unrelated reasons (toasts, panels, timers) */
export const IsoMap = memo(
  IsoMapView,
  (a, b) =>
    a.state === b.state &&
    a.me === b.me &&
    a.maxHp === b.maxHp &&
    a.highlights === b.highlights &&
    a.onTap === b.onTap &&
    a.fog === b.fog &&
    a.focus[0] === b.focus[0] &&
    a.focus[1] === b.focus[1],
);

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden', backgroundColor: '#2c6fae' },
  labelWrap: { position: 'absolute', width: TW + 28, alignItems: 'center' },
  cityLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    maxWidth: TW + 28,
  },
  crown: { color: '#ffe082', fontSize: 9, fontWeight: '900' },
  cityName: { color: '#fff', fontSize: 9, fontWeight: '800', flexShrink: 1 },
  cityLevel: {
    color: '#1b1410',
    backgroundColor: '#ffe082',
    fontSize: 8,
    fontWeight: '900',
    paddingHorizontal: 3,
    borderRadius: 5,
    overflow: 'hidden',
  },
  unitInfo: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: -6 },
  kingBadge: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, backgroundColor: '#fdf6e3', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  hpBar: { height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.55)', padding: 1 },
  unitWrap: { position: 'absolute', width: 32, alignItems: 'center' },
  cargo: { fontSize: 8, color: '#fff', fontWeight: '900', paddingHorizontal: 3, borderRadius: 3, overflow: 'hidden', marginTop: 1 },
  king: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 3,
    backgroundColor: '#fdf6e3',
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  flame: { position: 'absolute', fontSize: 16 },
  // a ship gathering pearls: gold it earns each round
  pearl: { position: 'absolute', top: -6, flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: '#1d1733', borderRadius: 9, paddingHorizontal: 5, paddingVertical: 1, borderWidth: 1, borderColor: theme.gold },
  pearlText: { color: theme.gold, fontSize: 10, fontWeight: '700' },
  camButtons: { position: 'absolute', right: 10, top: 10, gap: 8 },
  camBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(18,23,51,0.88)',
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
