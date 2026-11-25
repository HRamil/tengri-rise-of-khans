import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Icon } from '@/components/Icon';
import { caravanLinks, isCoast, isNaval, neighbors, PEARL_GOLD, tileAt } from '@/game/rules';
import { theme } from '@/components/theme';
import { Text } from '@/components/IText';
import Svg, { Circle, Ellipse, G, Line, Polygon, Rect } from 'react-native-svg';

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
  function TileCell({ t, sg, cx, cy, ownerColor, city, cityColor, roads, me, links = 0 }: {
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
    links?: number;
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
        {city ? <CityArt c={city} cx={cx} cy={cy} color={cityColor} /> : <TileDecor t={t} cx={cx} cy={cy} me={me} links={links} />}
      </G>
    );
  },
  (a, b) => a.sig === b.sig,
);

/** rows of x+y per strip, and the width of a chunk (board pixels) inside a strip */
const BAND = 8;
const CW = 5 * TW;

/** A visible part of the board (board pixels, before zoom) */
export type Win = { x0: number; y0: number; x1: number; y1: number };

/**
 * One piece of the map in its own small SVG.
 *
 * react-native-svg on Android paints every <Svg> into a bitmap of its full size in
 * device pixels. A board-sized SVG (borders, eye marks), full-width strips and one
 * SVG per soldier came to ~200 MB of bitmaps in a long game, rebuilt after every
 * change — the game froze. The board is now cut into chunks (a strip of x+y rows ×
 * a screen column) and only the chunks near the screen are mounted.
 *
 * A tile (or unit) whose art reaches into two columns is drawn in both chunks; each
 * SVG clips to its own column, so seams never overlap and depth stays right.
 * Strips still go back to front, as before.
 */
const Chunk = memo(
  function Chunk({ children, left, top, width, height }: { children: ReactNode; sig: string; left: number; top: number; width: number; height: number }) {
    return (
      <Svg width={width} height={height} viewBox={`${left} ${top} ${width} ${height}`} style={{ position: 'absolute', left, top }} pointerEvents="none">
        {children}
      </Svg>
    );
  },
  (a, b) => a.sig === b.sig && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height,
);

type Box = { key: string; order: number; x0: number; y0: number; x1: number; y1: number };

/** The chunks that art spanning [l0, l1) × [t0, t1) on strip `bi` falls into, created on demand and grown to fit vertically */
function place<T extends Box>(map: Map<string, T>, make: (b: Box) => T, bi: number, l0: number, l1: number, t0: number, t1: number, bw: number): T[] {
  const out: T[] = [];
  // each chunk reaches 1px into the next column, so no hairline shows at the seams
  for (let ci = Math.max(0, Math.floor((l0 - 1) / CW)); ci * CW < Math.min(l1, bw); ci++) {
    const key = `${bi}:${ci}`;
    let ch = map.get(key);
    if (!ch) map.set(key, (ch = make({ key, order: bi * 10000 + ci, x0: ci * CW, x1: Math.min(bw, (ci + 1) * CW + 1), y0: t0, y1: t1 })));
    ch.y0 = Math.min(ch.y0, t0);
    ch.y1 = Math.max(ch.y1, t1);
    out.push(ch);
  }
  return out;
}

const meets = (b: { x0: number; y0: number; x1: number; y1: number }, win: Win) => b.x0 < win.x1 && b.x1 > win.x0 && b.y0 < win.y1 && b.y1 > win.y0;

/** Terrain, decorations, cities, borders and spy eyes, chunk by chunk */
const Ground = memo(function Ground({ state, sight, me, intel, win }: { state: GameState; sight: Sightf; me: string; intel?: Set<number>; win: Win }) {
  const { width: w, height: h } = state;
  const bw = (w + h) * (TW / 2);
  const bh = (w + h) * (TH / 2) + PAD + DEPTH;
  // caravan partners of every market (any owner) → the market grows on the map instead of a line
  const trade = useMemo(() => {
    const out = new Map<string, number>();
    const owners = new Set(state.tiles.filter((t) => t.building?.type === 'market' && t.owner).map((t) => t.owner!));
    for (const pid of owners) for (const [k, partners] of caravanLinks(state, pid)) out.set(k, partners.length);
    return out;
  }, [state]);
  // back-to-front order never changes for a map size
  const order = useMemo(() => {
    const idx = Array.from({ length: w * h }, (_, i) => i);
    return idx.sort((a, b) => (a % w) + Math.floor(a / w) - ((b % w) + Math.floor(b / w)) || (a % w) - (b % w));
  }, [w, h]);

  // every chunk with its elements and signature; rebuilt only when the board changes, not when the camera moves
  const chunks = useMemo(() => {
    const colors = new Map(state.players.map((p) => [p.id, p.color]));
    const colorOf = (pid?: string | null) => (pid ? colors.get(pid) : undefined);
    const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < w && y < h ? state.tiles[y * w + x] : undefined);
    type GroundChunk = Box & { cells: ReactNode[]; lines: ReactNode[]; eyes: ReactNode[]; sig: string[] };
    const map = new Map<string, GroundChunk>();
    const make = (b: Box): GroundChunk => ({ ...b, cells: [], lines: [], eyes: [], sig: [] });
    for (const i of order) {
      const t = state.tiles[i];
      const p = isoPos(t.x, t.y, h);
      // tall art (trees, towers, clouds) reaches up to PAD above its tile; land blocks hang DEPTH below
      const chs = place(map, make, Math.floor((t.x + t.y) / BAND), p.left - 8, p.left + TW + 8, Math.max(0, p.top - PAD - 14), Math.min(bh, p.top + TH + DEPTH + 4), bw);
      const cx = p.left + TW / 2;
      const cy = p.top + TH / 2;
      const sg = sight(t);
      if (sg === 0) {
        for (const ch of chs) {
          ch.cells.push(<TileCell key={i} t={t} sig="0" sg={0} cx={cx} cy={cy} roads={[]} me={me} />);
          ch.sig.push(`${i}`);
        }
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
      const ownerColor = colorOf(t.owner);
      const cityColor = c ? colorOf(c.owner) : undefined;
      const links = b?.type === 'market' ? trade.get(`${t.x},${t.y}`) ?? 0 : 0;
      const sig = [
        sg,
        links,
        t.terrain,
        t.resource ?? '',
        ownerColor ?? '',
        t.road ? 'r' : '',
        roads.length ? roads.map((r) => r.join('/')).join('|') : '',
        b ? `${b.type}${b.level ?? 1}${b.worked ? 'w' : ''}${b.growIn > 0 ? 'g' : ''}` : '',
        t.owner === me ? 'm' : '',
        c ? `${c.owner}${c.level}${c.walls ? 'W' : ''}${c.isCapital ? 'C' : ''}${cityColor}` : '',
      ].join(':');
      const cell = <TileCell key={i} t={t} sig={sig} sg={sg} cx={cx} cy={cy} ownerColor={ownerColor} city={c} cityColor={cityColor} roads={roads} me={me} links={links} />;
      // territory border on the edges where the owner changes
      const lines: ReactNode[] = [];
      let edges = '';
      if (t.owner) {
        const col = shade(ownerColor ?? '#000', 0.1);
        const sides: [number, number, number, number, number, number][] = [
          [0, -1, cx, cy - TH / 2, cx + TW / 2, cy],
          [1, 0, cx + TW / 2, cy, cx, cy + TH / 2],
          [0, 1, cx, cy + TH / 2, cx - TW / 2, cy],
          [-1, 0, cx - TW / 2, cy, cx, cy - TH / 2],
        ];
        for (const [dx, dy, x1, y1, x2, y2] of sides) {
          const n = at(t.x + dx, t.y + dy);
          if (n && n.owner === t.owner) continue;
          edges += `${dx}${dy}`;
          lines.push(<Line key={`b${i}${dx}${dy}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={3} strokeLinecap="round" opacity={0.9} />);
        }
      }
      // a small eye on tiles known only through spies (Kəşfiyyat), so the player knows why they see them
      const eye = intel?.has(i);
      for (const ch of chs) {
        ch.cells.push(cell);
        ch.lines.push(...lines);
        if (eye)
          ch.eyes.push(
            <G key={`e${i}`} opacity={0.75}>
              <Ellipse cx={cx} cy={cy - 2} rx={5} ry={2.8} fill="#f3ead8" stroke="#5b2c6f" strokeWidth={0.8} />
              <Circle cx={cx} cy={cy - 2} r={1.5} fill="#5b2c6f" />
            </G>,
          );
        ch.sig.push(`${i}:${sig}:${edges}${eye ? 'e' : ''}`);
      }
    }
    return [...map.values()].sort((a, b) => a.order - b.order).map((ch) => ({ ...ch, sigStr: ch.sig.join('~') }));
  }, [state, sight, me, intel, order, trade, w, h, bw, bh]);

  return (
    <View style={[StyleSheet.absoluteFill, { width: bw, height: bh }]} pointerEvents="none">
      {chunks.map((ch) =>
        meets(ch, win) ? (
          <Chunk key={ch.key} sig={ch.sigStr} left={ch.x0} top={ch.y0} width={ch.x1 - ch.x0} height={ch.y1 - ch.y0}>
            {ch.cells}
            {ch.lines.length ? <G>{ch.lines}</G> : null}
            {ch.eyes.length ? <G>{ch.eyes}</G> : null}
          </Chunk>
        ) : null,
      )}
    </View>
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

/** Cities linked to their capital by road, for every owner at once (one flood per capital instead of one per city per frame) */
function capitalLinked(s: GameState): Set<string> {
  const out = new Set<string>();
  for (const cap of Object.values(s.cities)) {
    if (!cap.isCapital || !cap.owner) continue;
    const seen = new Set<number>([cap.y * s.width + cap.x]);
    const q: Tile[] = [];
    const start = tileAt(s, cap.x, cap.y);
    if (start) q.push(start);
    for (let qi = 0; qi < q.length; qi++) {
      const t = q[qi];
      if (t.cityId && t.cityId !== cap.id) out.add(t.cityId);
      for (const n of neighbors(s, t.x, t.y)) {
        const k = n.y * s.width + n.x;
        if (seen.has(k) || !(n.road || n.cityId) || n.owner !== cap.owner) continue;
        seen.add(k);
        q.push(n);
      }
    }
  }
  return out;
}

function hpColor(r: number) {
  return r > 0.6 ? '#43a047' : r > 0.3 ? '#fbc02d' : '#e53935';
}

type UnitDraw = { u: Unit; cx: number; cy: number; color: string; civ: CivId; maxHp: number };

/** One unit drawn straight into its chunk's SVG (no native view per unit) */
const UnitArt = memo(
  function UnitArt({ d }: { d: UnitDraw; sig: string }) {
    const { u, cx, cy, color, civ, maxHp } = d;
    const r = Math.max(0, Math.min(1, u.hp / maxHp));
    // the king's portrait badge sits under him, so his bar goes to the right
    const bx = u.type === 'king' ? cx + 11 : cx - 13;
    return (
      <G>
        <G transform={`translate(${cx} ${cy})`}>
          <UnitFigure type={u.type} color={color} elite={ELITE.includes(u.type)} face={FACES[civ]} civ={civ} clipId={`f${u.id}`} />
        </G>
        {/* health bar only on wounded units: a full bar on every figure made big armies hard to read */}
        {u.hp < maxHp ? (
          <G>
            <Rect x={bx} y={cy + 1} width={26} height={6} rx={3} fill="#000" opacity={0.55} />
            <Rect x={bx + 1} y={cy + 2} width={Math.max(2, 24 * r)} height={4} rx={2} fill={hpColor(r)} />
          </G>
        ) : null}
      </G>
    );
  },
  (a, b) => a.sig === b.sig,
);

/** City name plates and units — chunked like the ground; only chunks near the screen are mounted */
const Pieces = memo(function Pieces({
  state,
  fog,
  maxHp,
  win,
}: {
  state: GameState;
  fog?: { visible: Set<number>; explored: number[] };
  maxHp: (u: Unit) => number;
  win: Win;
}) {
  const { width: w, height: h } = state;
  const bw = (w + h) * (TW / 2);
  const data = useMemo(() => {
    const colors = new Map(state.players.map((p) => [p.id, p.color]));
    const civs = new Map(state.players.map((p) => [p.id, p.civId]));
    const linked = capitalLinked(state);
    const cities = Object.values(state.cities)
      .filter((c) => !fog || fog.explored[c.y * w + c.x])
      .map((c) => ({ c, pos: isoPos(c.x, c.y, h), linked: linked.has(c.id), col: c.owner ? colors.get(c.owner) ?? '#555' : '#6d5c45' }));
    // buildings show their health only once hit (and only while we can see them)
    const hurt = state.tiles.filter((t) => t.building?.hp !== undefined && (!fog || fog.visible.has(t.y * w + t.x))).map((t) => ({ t, pos: isoPos(t.x, t.y, h) }));
    const units = Object.values(state.units)
      .filter((u) => !fog || fog.visible.has(u.y * w + u.x))
      .sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);
    type UnitChunk = Box & { arts: ReactNode[]; sig: string[] };
    const map = new Map<string, UnitChunk>();
    const make = (b: Box): UnitChunk => ({ ...b, arts: [], sig: [] });
    const extras: { u: Unit; cx: number; cy: number; color: string; civ: CivId; pearl: boolean }[] = [];
    for (const u of units) {
      const pos = isoPos(u.x, u.y, h);
      const cx = pos.left + TW / 2;
      const cy = pos.top + TH / 2;
      const color = colors.get(u.owner) ?? '#000';
      const civ = civs.get(u.owner) ?? 'europeanHuns';
      const mh = maxHp(u);
      const sig = `${u.id}:${u.x},${u.y}:${u.type}:${u.hp}/${mh}:${color}:${civ}`;
      const art = <UnitArt key={u.id} sig={sig} d={{ u, cx, cy, color, civ, maxHp: mh }} />;
      for (const ch of place(map, make, Math.floor((u.x + u.y) / BAND), cx - 28, cx + 40, cy - 54, cy + 9, bw)) {
        ch.arts.push(art);
        ch.sig.push(sig);
      }
      const tile = tileAt(state, u.x, u.y);
      const pearl = isNaval(u.type) && tile?.resource === 'pearl' && !isCoast(state, tile);
      if (u.type === 'king' || pearl || u.cargo?.length) extras.push({ u, cx, cy, color, civ, pearl });
    }
    const chunks = [...map.values()].sort((a, b) => a.order - b.order).map((ch) => ({ ...ch, sigStr: ch.sig.join('~') }));
    return { cities, hurt, chunks, extras };
  }, [state, fog, maxHp, w, h, bw]);

  return (
    <>
      {data.chunks.map((ch) =>
        meets(ch, win) ? (
          <Chunk key={ch.key} sig={ch.sigStr} left={ch.x0} top={ch.y0} width={ch.x1 - ch.x0} height={ch.y1 - ch.y0}>
            {ch.arts}
          </Chunk>
        ) : null,
      )}
      {data.extras.map(({ u, cx, cy, color, civ, pearl }) =>
        cx + 40 > win.x0 && cx - 40 < win.x1 && cy + 30 > win.y0 && cy - 70 < win.y1 ? (
          <View key={`x${u.id}`} style={[styles.unitWrap, { left: cx - 26, top: cy - 52, width: 52 }]}>
            {pearl ? (
              <View style={styles.pearl}>
                <Icon name="gold" size={12} />
                <Text style={styles.pearlText}>+{PEARL_GOLD}</Text>
              </View>
            ) : null}
            <View style={{ height: 52 }} />
            {u.type === 'king' ? (
              <View style={[styles.kingBadge, { borderColor: color }]}>
                <KingPortrait civ={civ} size={18} />
              </View>
            ) : null}
            {u.cargo?.length ? <Text style={[styles.cargo, { backgroundColor: shade(color, 0.25) }]}>⚔️×{u.cargo.length}</Text> : null}
          </View>
        ) : null,
      )}
      {data.cities.map(({ c, pos, linked, col }) =>
        meets({ x0: pos.left - 14, y0: pos.top + TH - 2, x1: pos.left + TW + 14, y1: pos.top + TH + 18 }, win) ? (
          <View key={c.id} style={[styles.labelWrap, { left: pos.left - 14, top: pos.top + TH - 2 }]}>
            <View style={[styles.cityLabel, { backgroundColor: col }]}>
              {c.isCapital ? <Text style={styles.crown}>★</Text> : null}
              <Text style={styles.cityName} numberOfLines={1}>
                {c.name}
              </Text>
              {c.owner && linked ? <Icon name="link" size={11} /> : null}
              {c.owner ? <Text style={styles.cityLevel}>{c.level}</Text> : null}
            </View>
          </View>
        ) : null,
      )}
      {data.hurt.map(({ t, pos }) =>
        // only a flame on the map; the health shows when the tile is tapped
        meets({ x0: pos.left, y0: pos.top - 4, x1: pos.left + TW, y1: pos.top + 20 }, win) ? (
          <Text key={`hp${t.x},${t.y}`} style={[styles.flame, { left: pos.left + TW / 2 - 9, top: pos.top - 4 }]}>
            🔥
          </Text>
        ) : null,
      )}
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

  // the part of the board that is mounted: what the screen shows plus half a screen around it.
  // It is re-cut only when the camera gets close to its edge, not on every finger move.
  const [win, setWin] = useState<Win | null>(null);
  const winRef = useRef<Win | null>(null);
  const fitWin = (c: { x: number; y: number; z: number }) => {
    const v = viewRef.current;
    if (!v.w) return;
    const x0 = -c.x / c.z;
    const y0 = -c.y / c.z;
    const x1 = (v.w - c.x) / c.z;
    const y1 = (v.h - c.y) / c.z;
    const cur = winRef.current;
    if (cur && x0 >= cur.x0 && y0 >= cur.y0 && x1 <= cur.x1 && y1 <= cur.y1) return;
    const mx = (x1 - x0) * 0.25;
    const my = (y1 - y0) * 0.25;
    const next = { x0: x0 - mx, y0: y0 - my, x1: x1 + mx, y1: y1 + my };
    winRef.current = next;
    setWin(next);
  };

  const apply = (c: { x: number; y: number; z: number }) => {
    camRef.current = c;
    camX.setValue(c.x);
    camY.setValue(c.y);
    camZ.setValue(c.z);
    fitWin(c);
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
    winRef.current = null; // the screen size changed: cut the window again
    if (!placed.current) {
      placed.current = true;
      centerOn(focus[0], focus[1], 1.3);
    } else fitWin(camRef.current);
  };

  // re-centre when the viewer's focus city changes (e.g. capital lost)
  const focusKey = `${focus[0]},${focus[1]}`;
  useEffect(() => {
    if (placed.current) centerOn(focus[0], focus[1]);
  }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps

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
        {view.w > 0 && win && (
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
            <Ground state={state} sight={sight} me={me} intel={fog?.intel} win={win} />
            <Overlay state={state} highlights={highlights} />
            <Pieces state={state} fog={fog} maxHp={maxHp} win={win} />
          </Animated.View>
        )}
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
});
