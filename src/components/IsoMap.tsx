import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Polygon } from 'react-native-svg';

import type { City, CivId, GameState, Tile, Unit } from '@/game/types';
import { buildingHp, buildingMaxHp, isFlammable } from '@/game/rules';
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

/** Terrain, decorations and cities, drawn back to front in one SVG */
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

  const cells: ReactNode[] = [];
  let borderSig = '';
  for (const i of order) {
    const t = state.tiles[i];
    const p = isoPos(t.x, t.y, h);
    const cx = p.left + TW / 2;
    const cy = p.top + TH / 2;
    const sg = sight(t);
    if (sg > 0 && t.owner) borderSig += `${i}${t.owner};`;
    if (sg === 0) {
      cells.push(<TileCell key={i} t={t} sig="0" sg={0} cx={cx} cy={cy} roads={[]} me={me} />);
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
    cells.push(<TileCell key={i} t={t} sig={sig} sg={sg} cx={cx} cy={cy} ownerColor={ownerColor} city={c} cityColor={cityColor} roads={roads} me={me} />);
  }
  return (
    <Svg width={bw} height={bh} style={StyleSheet.absoluteFill}>
      {cells}
      <Borders state={state} sight={sight} sig={borderSig} />
    </Svg>
  );
});

/** Selection, movement dots and attack targets */
const Overlay = memo(function Overlay({ state, highlights }: { state: GameState; highlights: Map<string, 'move' | 'attack' | 'select'> }) {
  const { width: w, height: h } = state;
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
  return (
    <Svg width={(w + h) * (TW / 2)} height={(w + h) * (TH / 2) + PAD + DEPTH} style={StyleSheet.absoluteFill}>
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
  function UnitView({ unit, h, color, maxHp, civ }: { unit: Unit; h: number; color: string; maxHp: number; civ: CivId }) {
  const pos = isoPos(unit.x, unit.y, h);
  const cx = pos.left + TW / 2;
  const cy = pos.top + TH / 2;
  const elite = ELITE.includes(unit.type);
  const king = unit.type === 'king';
  return (
    <View style={[styles.unitWrap, { left: cx - 26, top: cy - 52, width: 52 }]}>
      <Svg width={52} height={58} viewBox="-26 -52 52 58">
        <UnitFigure type={unit.type} color={color} elite={elite} face={FACES[civ]} />
      </Svg>
      <View style={styles.unitInfo}>
        {king ? (
          <View style={[styles.kingBadge, { borderColor: color }]}>
            <KingPortrait civ={civ} size={18} />
          </View>
        ) : null}
        <HpBar hp={unit.hp} max={maxHp} width={26} />
      </View>
      {unit.name && !king ? (
        <Text style={[styles.unitName, { backgroundColor: shade(color, 0.2) }]} numberOfLines={1}>
          {unit.name}
        </Text>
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
    a.civ === b.civ,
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
              {c.owner ? <Text style={styles.cityLevel}>{c.level}</Text> : null}
            </View>
          </View>
        );
      })}
      {hurt.map((t) => {
        const pos = isoPos(t.x, t.y, h);
        const b = t.building!;
        const f = Math.max(0, Math.min(1, buildingHp(b) / buildingMaxHp(b)));
        return (
          <View key={`hp${t.x},${t.y}`} style={[styles.bHp, { left: pos.left + TW / 2 - 17, top: pos.top + TH - 6 }]}>
            <Text style={styles.bHpIcon}>{isFlammable(b.type) ? '🔥' : '💥'}</Text>
            <View style={styles.bHpBar}>
              <View style={{ width: `${f * 100}%`, height: '100%', borderRadius: 2, backgroundColor: f > 0.5 ? '#6ab04c' : f > 0.25 ? '#f0b429' : '#e74c3c' }} />
            </View>
          </View>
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
  /** Fog of war for the viewing player */
  fog?: { visible: Set<number>; explored: number[] };
}

function touchDist(e: GestureResponderEvent) {
  const [a, b] = e.nativeEvent.touches;
  if (!a || !b) return 0;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

export function IsoMap({ state, me, maxHp, highlights, onTap, focus, fog }: IsoMapProps) {
  const { width: w, height: h } = state;
  const [view, setView] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState({ x: 0, y: 0, z: 1 });
  const camRef = useRef(cam);
  const gesture = useRef({ x: 0, y: 0, z: 1, dist: 0, pinched: false });
  const placed = useRef(false);
  const viewRef = useRef(view);

  const apply = (c: { x: number; y: number; z: number }) => {
    camRef.current = c;
    setCam(c);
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
        onPanResponderGrant: (e) => {
          gesture.current = { ...camRef.current, dist: touchDist(e), pinched: false };
        },
        onPanResponderMove: (e, g) => {
          const st = gesture.current;
          if (e.nativeEvent.touches.length >= 2) {
            const d = touchDist(e);
            if (!st.dist) {
              st.dist = d;
              st.x = camRef.current.x;
              st.y = camRef.current.y;
              st.z = camRef.current.z;
              return;
            }
            st.pinched = true;
            const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, st.z * (d / st.dist)));
            const v = viewRef.current;
            apply({ x: v.w / 2 - ((v.w / 2 - st.x) * z) / st.z, y: v.h / 2 - ((v.h / 2 - st.y) * z) / st.z, z });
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
    [w, h, onTap],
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
          <View
            style={{
              pointerEvents: 'none',
              position: 'absolute',
              left: cam.x,
              top: cam.y,
              width: bw,
              height: bh,
              transformOrigin: 'top left',
              transform: [{ scale: cam.z }],
            }}
          >
            <Ground state={state} sight={sight} me={me} />
            <Overlay state={state} highlights={highlights} />
            <Pieces state={state} fog={fog} maxHp={maxHp} />
          </View>
        )}
      </View>
      <View style={styles.camButtons}>
        <Pressable style={styles.camBtn} onPress={() => zoomBy(1.25)}>
          <Text style={styles.camText}>＋</Text>
        </Pressable>
        <Pressable style={styles.camBtn} onPress={() => zoomBy(0.8)}>
          <Text style={styles.camText}>－</Text>
        </Pressable>
        <Pressable style={styles.camBtn} onPress={() => centerOn(focus[0], focus[1])}>
          <Text style={styles.camText}>🎯</Text>
        </Pressable>
      </View>
    </View>
  );
}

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
  unitName: { fontSize: 7, color: '#fff', fontWeight: '800', paddingHorizontal: 3, borderRadius: 3, overflow: 'hidden', marginTop: 1, maxWidth: 70 },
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
  bHp: { position: 'absolute', width: 34, flexDirection: 'row', alignItems: 'center', gap: 1 },
  bHpIcon: { fontSize: 8 },
  bHpBar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.6)', padding: 1 },
  camButtons: { position: 'absolute', right: 10, top: 10, gap: 8 },
  camBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(27,20,16,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  camText: { color: '#fff', fontSize: 18, fontWeight: '800' },
});
