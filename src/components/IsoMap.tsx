import { memo, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import type { CivId, GameState, Tile, Unit } from '@/game/types';
import { KingPortrait } from './KingPortrait';
import { theme } from './theme';

export const TW = 72; // tile width on screen
export const TH = 36; // tile height on screen (2:1 isometric)
const DIAMOND = TW / Math.SQRT2;

const TERRAIN_COLOR: Record<Tile['terrain'], string> = {
  field: '#8fbf5a',
  forest: '#4f8a3c',
  mountain: '#9a8f80',
  water: '#4aa3d8',
  ocean: '#2a6fa8',
};
const TERRAIN_ICON: Partial<Record<Tile['terrain'], string>> = { forest: '🌲', mountain: '⛰️' };
const RESOURCE_ICON: Record<NonNullable<Tile['resource']>, string> = { fruit: '🍎', animal: '🦌', fish: '🐟', gold: '✨' };
const BUILDING_ICON: Record<string, string> = {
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
  // inverse of isoPos (pointer measured from board origin)
  const a = (px - (h - 1) * (TW / 2) - TW / 2) / (TW / 2);
  const b = (py - TH / 2) / (TH / 2);
  const x = Math.round((a + b) / 2);
  const y = Math.round((b - a) / 2);
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  return [x, y];
}

interface TileProps {
  tile: Tile;
  h: number;
  ownerColor?: string;
  cityLabel?: string;
  cityIcon?: string;
  cityColor?: string;
  highlight?: 'move' | 'attack' | 'select';
  /** 0 = never seen (cloud), 1 = seen before (dimmed), 2 = visible now */
  sight: 0 | 1 | 2;
}

const TileView = memo(function TileView({ tile, h, ownerColor, cityLabel, cityIcon, cityColor, highlight, sight }: TileProps) {
  const pos = isoPos(tile.x, tile.y, h);
  if (sight === 0) {
    return (
      <View style={[styles.tile, pos, { pointerEvents: 'none' }]}>
        <View style={[styles.diamond, styles.cloud]} />
      </View>
    );
  }
  const b = tile.building;
  const icon = tile.cityId
    ? undefined
    : b
      ? b.type === 'farm' && b.growIn > 0
        ? '🌱'
        : BUILDING_ICON[b.type]
      : tile.resource
        ? RESOURCE_ICON[tile.resource]
        : TERRAIN_ICON[tile.terrain];
  return (
    <View style={[styles.tile, pos, { pointerEvents: "none" }]}>
      <View
        style={[
          styles.diamond,
          { backgroundColor: TERRAIN_COLOR[tile.terrain] },
          ownerColor ? { borderColor: ownerColor, borderWidth: 2 } : null,
        ]}
      />
      {tile.road && !tile.cityId ? <View style={styles.road} /> : null}
      {highlight ? (
        <View
          style={[
            styles.diamond,
            {
              backgroundColor:
                highlight === 'move' ? 'rgba(255,255,255,0.35)' : highlight === 'attack' ? 'rgba(220,40,40,0.5)' : 'rgba(255,215,0,0.45)',
            },
          ]}
        />
      ) : null}
      {sight === 1 ? <View style={[styles.diamond, styles.dim]} /> : null}
      {icon ? <Text style={styles.icon}>{icon}</Text> : null}
      {cityIcon ? (
        <>
          <Text style={styles.city}>{cityIcon}</Text>
          <Text style={[styles.cityLabel, { backgroundColor: cityColor ?? '#555' }]} numberOfLines={1}>
            {cityLabel}
          </Text>
        </>
      ) : null}
    </View>
  );
});

const UnitView = memo(function UnitView({ unit, h, color, maxHp, civ }: { unit: Unit; h: number; color: string; maxHp: number; civ: CivId }) {
  const pos = isoPos(unit.x, unit.y, h);
  if (unit.type === 'king') {
    return (
      <View style={[styles.unitWrap, { left: pos.left + TW / 2 - 16, top: pos.top - 22, pointerEvents: 'none' }]}>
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
    <View style={[styles.unitWrap, { left: pos.left + TW / 2 - 16, top: pos.top - 14, pointerEvents: "none" }]}>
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
  maxHp: (u: Unit) => number;
  highlights: Map<string, 'move' | 'attack' | 'select'>;
  onTap: (x: number, y: number) => void;
  focus: [number, number];
  /** Fog of war for the viewing player */
  fog?: { visible: Set<number>; explored: number[] };
}

export function IsoMap({ state, maxHp, highlights, onTap, focus, fog }: IsoMapProps) {
  const { width: w, height: h } = state;
  const [view, setView] = useState({ w: 0, h: 0 });
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null);
  const start = useRef({ x: 0, y: 0 });
  const offRef = useRef({ x: 0, y: 0 });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setView({ w: width, h: height });
    if (!offset) {
      const p = isoPos(focus[0], focus[1], h);
      const o = { x: width / 2 - p.left - TW / 2, y: height / 2 - p.top - TH / 2 };
      offRef.current = o;
      setOffset(o);
    }
  };

  // PanResponder handlers only read refs inside gesture callbacks, never during render.
  /* eslint-disable react-hooks/refs */
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          start.current = { ...offRef.current };
        },
        onPanResponderMove: (_, g) => {
          const o = { x: start.current.x + g.dx, y: start.current.y + g.dy };
          offRef.current = o;
          setOffset(o);
        },
        onPanResponderRelease: (e, g) => {
          if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) {
            // children ignore touches, so locationX/Y are relative to the container
            const px = e.nativeEvent.locationX - offRef.current.x;
            const py = e.nativeEvent.locationY - offRef.current.y;
            const t = screenToTile(px, py, w, h);
            if (t) onTap(t[0], t[1]);
          }
        },
      }),
    [w, h, onTap],
  );
  /* eslint-enable react-hooks/refs */

  const ordered = useMemo(() => [...state.tiles].sort((a, b) => a.x + a.y - (b.x + b.y)), [state.tiles]);
  const units = useMemo(
    () =>
      Object.values(state.units)
        .filter((u) => !fog || fog.visible.has(u.y * w + u.x))
        .sort((a, b) => a.x + a.y - (b.x + b.y)),
    [state.units, fog, w],
  );
  const sightOf = (t: Tile): 0 | 1 | 2 => {
    if (!fog) return 2;
    const i = t.y * w + t.x;
    return fog.visible.has(i) ? 2 : fog.explored[i] ? 1 : 0;
  };
  const colorOf = (pid?: string | null) => state.players.find((p) => p.id === pid)?.color;
  const o = offset ?? { x: 0, y: 0 };

  return (
    <View style={styles.container} onLayout={onLayout} {...pan.panHandlers}>
      {view.w > 0 && (
        <View style={{ pointerEvents: "none", position: 'absolute', left: o.x, top: o.y, width: (w + h) * (TW / 2), height: (w + h) * (TH / 2) }}>
          {ordered.map((t) => {
            const c = t.cityId ? state.cities[t.cityId] : undefined;
            return (
              <TileView
                key={`${t.x},${t.y}`}
                tile={t}
                h={h}
                ownerColor={colorOf(t.owner)}
                cityIcon={c ? (c.owner ? (c.isCapital ? '🏰' : '🏠') : '🛖') : undefined}
                cityLabel={c ? `${c.name}${c.owner ? ` ·${c.level}` : ''}${c.walls ? ' 🧱' : ''}` : undefined}
                cityColor={c?.owner ? colorOf(c.owner) : '#666'}
                highlight={highlights.get(`${t.x},${t.y}`)}
                sight={sightOf(t)}
              />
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
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden', backgroundColor: theme.sea },
  tile: { position: 'absolute', width: TW, height: TH, alignItems: 'center', justifyContent: 'center' },
  diamond: {
    position: 'absolute',
    width: DIAMOND,
    height: DIAMOND,
    left: (TW - DIAMOND) / 2,
    top: (TH - DIAMOND) / 2,
    transform: [{ scaleY: 0.5 }, { rotate: '45deg' }],
  },
  cloud: { backgroundColor: '#e8e4dc', borderWidth: 1, borderColor: '#d6d0c4' },
  dim: { backgroundColor: 'rgba(20,15,10,0.35)' },
  road: { position: 'absolute', width: 26, height: 6, borderRadius: 3, backgroundColor: '#8b6b3e', top: TH / 2 + 4 },
  icon: { fontSize: 16, marginTop: -6 },
  city: { fontSize: 22, marginTop: -12 },
  cityLabel: {
    position: 'absolute',
    top: TH - 6,
    fontSize: 9,
    color: '#fff',
    paddingHorizontal: 3,
    borderRadius: 3,
    overflow: 'hidden',
    maxWidth: TW + 20,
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
  unitIcon: { fontSize: 16 },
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
  hp: { fontSize: 8, color: '#fff', paddingHorizontal: 2, borderRadius: 3, overflow: 'hidden', marginTop: 1 },
});
