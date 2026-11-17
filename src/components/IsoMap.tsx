import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Polygon } from 'react-native-svg';

import type { CivId, GameState, Tile, Unit } from '@/game/types';
import { KingPortrait } from './KingPortrait';
import { theme } from './theme';

export const TW = 72; // tile width on screen
export const TH = 36; // tile height on screen (2:1 isometric)
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 1.8;

const TERRAIN_COLOR: Record<Tile['terrain'], string> = {
  field: '#8fbf5a',
  forest: '#5c9a45',
  mountain: '#a39888',
  water: '#4aa3d8',
  ocean: '#2a6fa8',
};
const TERRAIN_EDGE: Record<Tile['terrain'], string> = {
  field: '#7aa84b',
  forest: '#4b833a',
  mountain: '#8c8273',
  water: '#3f92c4',
  ocean: '#24619a',
};
const TERRAIN_ICON: Partial<Record<Tile['terrain'], string>> = { forest: '🌲', mountain: '⛰️' };
const RESOURCE_ICON: Record<NonNullable<Tile['resource']>, string> = { fruit: '🍎', animal: '🦌', fish: '🐟', gold: '✨' };
const BUILDING_ICON: Record<string, string> = {
  hunter: '🏕️',
  gatherer: '🧺',
  farm: '🌾',
  lumber: '🪓',
  quarry: '⛏️',
  goldmine: '💰',
  fishery: '🎣',
};
const UNIT_ICON: Record<Unit['type'], string> = {
  warrior: '🗡️',
  spearman: '🔱',
  archer: '🏹',
  rider: '🐎',
  horseArcher: '🏇',
  catapult: '💣',
  ship: '⛵',
  janissary: '💂',
  qizilbash: '🐎',
  boru: '🐺',
  ghulam: '🛡️',
  elephant: '🐘',
  kipchak: '🐎',
  legionary: '🛡️',
  guard: '💂',
  phalanx: '🔱',
  immortal: '🏹',
  sakaArcher: '🏇',
  king: '👑',
  commander: '🎖️',
};

export function isoPos(x: number, y: number, h: number) {
  return { left: (x - y + h - 1) * (TW / 2), top: (x + y) * (TH / 2) };
}

export function screenToTile(px: number, py: number, w: number, h: number): [number, number] | null {
  // inverse of isoPos (pointer measured from board origin, unscaled)
  const a = (px - (h - 1) * (TW / 2) - TW / 2) / (TW / 2);
  const b = (py - TH / 2) / (TH / 2);
  const x = Math.round((a + b) / 2);
  const y = Math.round((b - a) / 2);
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  return [x, y];
}

function diamond(cx: number, cy: number, inset = 0) {
  const hw = TW / 2 - inset;
  const hh = TH / 2 - inset / 2;
  return `${cx},${cy - hh} ${cx + hw},${cy} ${cx},${cy + hh} ${cx - hw},${cy}`;
}

type Sight = 0 | 1 | 2;

/** Ground layer: every tile as an SVG diamond (works the same on Android, iOS and web) */
const Ground = memo(function Ground({
  state,
  sight,
  highlights,
}: {
  state: GameState;
  sight: (t: Tile) => Sight;
  highlights: Map<string, 'move' | 'attack' | 'select'>;
}) {
  const { width: w, height: h } = state;
  const bw = (w + h) * (TW / 2);
  const bh = (w + h) * (TH / 2);
  const colorOf = (pid?: string) => state.players.find((p) => p.id === pid)?.color;
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? state.tiles[y * w + x] : undefined);

  const polys: ReactNode[] = [];
  const lines: ReactNode[] = [];
  for (const t of state.tiles) {
    const p = isoPos(t.x, t.y, h);
    const cx = p.left + TW / 2;
    const cy = p.top + TH / 2;
    const sg = sight(t);
    const k = `${t.x},${t.y}`;
    if (sg === 0) {
      polys.push(<Polygon key={k} points={diamond(cx, cy)} fill="#ebe7df" stroke="#d9d3c7" strokeWidth={1} />);
      continue;
    }
    polys.push(<Polygon key={k} points={diamond(cx, cy)} fill={TERRAIN_COLOR[t.terrain]} stroke={TERRAIN_EDGE[t.terrain]} strokeWidth={1} />);
    // roads: from the centre towards neighbouring road/city tiles
    if ((t.road || t.cityId) && t.terrain !== 'water' && t.terrain !== 'ocean') {
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [1, 1],
        [1, -1],
      ]) {
        const n = at(t.x + dx, t.y + dy);
        if (!n || !(n.road || n.cityId) || !(t.road || n.road)) continue;
        const np = isoPos(n.x, n.y, h);
        lines.push(
          <Line key={`r${k}-${dx}${dy}`} x1={cx} y1={cy} x2={np.left + TW / 2} y2={np.top + TH / 2} stroke="#9b7a4c" strokeWidth={5} strokeLinecap="round" />,
        );
      }
    }
    // territory border on edges where the owner changes
    if (t.owner) {
      const col = colorOf(t.owner) ?? '#000';
      const edges: [number, number, number, number, number, number][] = [
        [0, -1, cx, cy - TH / 2, cx + TW / 2, cy],
        [1, 0, cx + TW / 2, cy, cx, cy + TH / 2],
        [0, 1, cx, cy + TH / 2, cx - TW / 2, cy],
        [-1, 0, cx - TW / 2, cy, cx, cy - TH / 2],
      ];
      for (const [dx, dy, x1, y1, x2, y2] of edges) {
        const n = at(t.x + dx, t.y + dy);
        if (n && n.owner === t.owner) continue;
        lines.push(<Line key={`b${k}${dx}${dy}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={3} strokeLinecap="round" />);
      }
    }
    if (sg === 1) polys.push(<Polygon key={`d${k}`} points={diamond(cx, cy)} fill="#140f0a" opacity={0.35} />);
    const hl = highlights.get(k);
    if (hl)
      polys.push(
        <Polygon
          key={`h${k}`}
          points={diamond(cx, cy, 3)}
          fill={hl === 'move' ? '#ffffff' : hl === 'attack' ? '#e74c3c' : '#ffd700'}
          opacity={hl === 'move' ? 0.35 : 0.55}
        />,
      );
  }
  return (
    <Svg width={bw} height={bh} style={StyleSheet.absoluteFill}>
      {polys}
      {lines}
    </Svg>
  );
});

const UnitView = memo(function UnitView({ unit, h, color, maxHp, civ }: { unit: Unit; h: number; color: string; maxHp: number; civ: CivId }) {
  const pos = isoPos(unit.x, unit.y, h);
  if (unit.type === 'king') {
    return (
      <View style={[styles.unitWrap, { left: pos.left + TW / 2 - 19, top: pos.top - 24, width: 38 }]}>
        <View style={[styles.king, { borderColor: color }]}>
          <KingPortrait civ={civ} size={36} />
        </View>
        <Text style={[styles.hp, { backgroundColor: color }]}>
          {unit.hp}/{maxHp}
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.unitWrap, { left: pos.left + TW / 2 - 16, top: pos.top - 16 }]}>
      <View style={[styles.unit, { borderColor: color }]}>
        <Text style={styles.unitIcon}>{UNIT_ICON[unit.type]}</Text>
      </View>
      <Text style={[styles.hp, { backgroundColor: color }]}>
        {unit.hp}/{maxHp}
      </Text>
    </View>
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
      centerOn(focus[0], focus[1], 1);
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

  const ordered = useMemo(() => [...state.tiles].sort((a, b) => a.x + a.y - (b.x + b.y)), [state.tiles]);
  const units = useMemo(
    () =>
      Object.values(state.units)
        .filter((u) => !fog || fog.visible.has(u.y * w + u.x))
        .sort((a, b) => a.x + a.y - (b.x + b.y)),
    [state.units, fog, w],
  );
  const colorOf = (pid?: string | null) => state.players.find((p) => p.id === pid)?.color;
  const bw = (w + h) * (TW / 2);
  const bh = (w + h) * (TH / 2);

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
            <Ground state={state} sight={sight} highlights={highlights} />
            {ordered.map((t) => {
              const sg = sight(t);
              if (sg === 0) return null;
              const pos = isoPos(t.x, t.y, h);
              const c = t.cityId ? state.cities[t.cityId] : undefined;
              const b = t.building;
              const icon = c
                ? undefined
                : b
                  ? b.type === 'farm' && b.growIn > 0
                    ? '🌱'
                    : BUILDING_ICON[b.type]
                  : t.resource
                    ? RESOURCE_ICON[t.resource]
                    : TERRAIN_ICON[t.terrain];
              if (!icon && !c) return null;
              const showWorker = b && BUILDING_ICON[b.type] && t.owner === me;
              return (
                <View key={`${t.x},${t.y}`} style={[styles.tile, pos]}>
                  {icon ? <Text style={styles.icon}>{icon}</Text> : null}
                  {showWorker ? (
                    <Text style={[styles.worker, !b!.worked && styles.workerIdle]}>{b!.worked ? '👨‍🌾' : '💤'}</Text>
                  ) : null}
                  {c ? (
                    <>
                      <Text style={styles.city}>{c.owner ? (c.isCapital ? '🏰' : '🏠') : '🛖'}</Text>
                      <Text style={[styles.cityLabel, { backgroundColor: c.owner ? colorOf(c.owner) : '#666' }]} numberOfLines={1}>
                        {c.name}
                        {c.owner ? ` ·${c.level}` : ''}
                        {c.walls ? ' 🧱' : ''}
                      </Text>
                    </>
                  ) : null}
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
  container: { flex: 1, overflow: 'hidden', backgroundColor: theme.sea },
  tile: { position: 'absolute', width: TW, height: TH, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 17, marginTop: -8 },
  worker: { position: 'absolute', right: 10, bottom: -4, fontSize: 11 },
  workerIdle: { opacity: 0.8 },
  city: { fontSize: 24, marginTop: -14 },
  cityLabel: {
    position: 'absolute',
    top: TH - 4,
    fontSize: 9,
    fontWeight: '700',
    color: '#fff',
    paddingHorizontal: 4,
    borderRadius: 4,
    overflow: 'hidden',
    maxWidth: TW + 24,
  },
  unitWrap: { position: 'absolute', width: 32, alignItems: 'center' },
  unit: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 3,
    backgroundColor: '#fdf6e3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitIcon: { fontSize: 15 },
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
  hp: { fontSize: 8, fontWeight: '700', color: '#fff', paddingHorizontal: 3, borderRadius: 3, overflow: 'hidden', marginTop: 1 },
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
