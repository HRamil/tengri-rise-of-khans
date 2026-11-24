import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/IText';
import Svg, { Circle, Line } from 'react-native-svg';

import { type Tech } from '@/game/techs';
import { t as tr } from '@/i18n';
import { branchName, techName, techText } from '@/i18n/data';
import type { CivId } from '@/game/types';
import { KingPortrait } from './KingPortrait';
import { fonts, theme } from './theme';

const RING = 100; // distance between rings (one ring per tier)
const NODE = 64; // node circle size
const CORE = 84; // centre (ruler) circle size
const PAD = 40; // empty space around the outer ring
const BRANCH_GAP = 1; // empty leaf-slots between two branches
const SKY = '#0b0f26';
const MAX_ZOOM = 2.5;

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

const BRANCH_COLOR: Record<Tech['branch'], string> = {
  economy: '#c9a227',
  riding: '#b5651d',
  forest: '#2e7d32',
  mining: '#7f8c8d',
  navy: '#1e88e5',
  state: '#8e44ad',
};
const BRANCH_ICON: Record<Tech['branch'], string> = {
  economy: '🌾',
  riding: '🐎',
  forest: '🌲',
  mining: '⛏️',
  navy: '⚓',
  state: '👑',
};

interface Placed {
  tech: Tech;
  x: number;
  y: number;
  parentX: number;
  parentY: number;
  /** a second parent (both needed), drawn as a dashed line */
  parent2?: { x: number; y: number };
}

/**
 * Radial layout: the ruler sits in the centre, each first-tier tech starts a
 * branch, and every tier is one ring further out. Each leaf gets an equal
 * slice of the circle (plus a gap between branches); a parent sits at the
 * middle angle of its leaves, so chains become straight spokes.
 */
function layout(tree: Tech[]): { nodes: Placed[]; size: number } {
  const children = (id?: string) => tree.filter((t) => t.requires === id);
  const roots = children(undefined);
  const angles = new Map<string, number>();
  const depth = new Map<string, number>();
  let slot = 0;
  let maxDepth = 1;
  const walk = (t: Tech, d: number): number => {
    depth.set(t.id, d);
    maxDepth = Math.max(maxDepth, d);
    const kids = children(t.id);
    let a: number;
    if (!kids.length) {
      a = slot;
      slot += 1;
    } else {
      const ks = kids.map((k) => walk(k, d + 1));
      a = (ks[0] + ks[ks.length - 1]) / 2;
    }
    angles.set(t.id, a);
    return a;
  };
  roots.forEach((r) => {
    walk(r, 1);
    slot += BRANCH_GAP;
  });
  const total = slot; // leaves + gaps all the way round
  // Ring radii: each ring is at least RING further out, and far enough that the
  // closest two nodes on it don't touch (crowded inner rings get pushed outwards).
  const radius = [0];
  for (let d = 1; d <= maxDepth; d++) {
    const a = tree.filter((t) => depth.get(t.id) === d).map((t) => angles.get(t.id)!).sort((x, y) => x - y);
    let gap = total;
    for (let i = 0; i < a.length; i++) gap = Math.min(gap, i + 1 < a.length ? a[i + 1] - a[i] : a[0] + total - a[i]);
    const rad = Math.min(Math.PI, (Math.max(gap, 1e-6) / total) * Math.PI * 2);
    const need = (NODE + 12) / (2 * Math.sin(rad / 2));
    radius.push(Math.max(radius[d - 1] + (d === 1 ? CORE / 2 + NODE / 2 + 24 : RING), need));
  }
  const size = Math.ceil(2 * (radius[maxDepth] + NODE / 2 + PAD));
  const c = size / 2;
  const pos = (id: string | undefined) => {
    if (!id) return { x: c, y: c };
    const a = (angles.get(id)! / total) * Math.PI * 2 - Math.PI / 2; // first branch points up
    const r = radius[depth.get(id)!];
    return { x: c + Math.cos(a) * r, y: c + Math.sin(a) * r };
  };
  const nodes = tree
    .filter((t) => angles.has(t.id))
    .map((t) => {
      const me = pos(t.id);
      const par = pos(t.requires);
      const parent2 = t.requires2 && angles.has(t.requires2) ? pos(t.requires2) : undefined;
      return { tech: t, x: me.x, y: me.y, parentX: par.x, parentY: par.y, parent2 };
    });
  return { nodes, size };
}

/** A fixed, seeded scatter of stars so the sky doesn't flicker between renders */
function stars(size: number) {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: Math.round(size / 6) }, () => ({ x: rnd() * size, y: rnd() * size, r: 0.6 + rnd() * 1.4, o: 0.3 + rnd() * 0.6 }));
}

/** Point where a line from (x1,y1) towards (x2,y2) leaves a circle of radius r around (x1,y1) */
function edge(x1: number, y1: number, x2: number, y2: number, r: number) {
  const d = Math.hypot(x2 - x1, y2 - y1) || 1;
  return { x: x1 + ((x2 - x1) / d) * r, y: y1 + ((y2 - y1) / d) * r };
}

export function TechTree({
  tree,
  civ,
  known,
  available,
  cost,
  gold,
  onResearch,
}: {
  tree: Tech[];
  civ: CivId;
  known: string[];
  available: string[];
  cost: (t: Tech) => number;
  gold: number;
  onResearch: (t: Tech) => void;
}) {
  const { nodes, size } = useMemo(() => layout(tree), [tree]);
  const sky = useMemo(() => stars(size), [size]);
  const [picked, setPicked] = useState<Tech | null>(null);
  const c = size / 2;

  // camera: drag to move, pinch (around the fingers) or +/- to zoom. The camera lives in native
  // animated values, so moving it never re-renders the nodes (that made pinching stutter on phones).
  const [view, setView] = useState({ w: 0, h: 0 });
  const camRef = useRef({ x: 0, y: 0, z: 1 });
  const [camX] = useState(() => new Animated.Value(0));
  const [camY] = useState(() => new Animated.Value(0));
  const [camZ] = useState(() => new Animated.Value(1));
  const viewRef = useRef(view);
  const gesture = useRef({ x: 0, y: 0, z: 1, dist: 0, fx: 0, fy: 0, pinched: false });
  const placed = useRef(false);
  const minZoom = () => Math.min(0.6, Math.max(0.2, (Math.min(viewRef.current.w, viewRef.current.h) / size) * 0.95));
  const clampZ = (z: number) => Math.min(MAX_ZOOM, Math.max(minZoom(), z));
  const apply = (k: { x: number; y: number; z: number }) => {
    camRef.current = k;
    camX.setValue(k.x);
    camY.setValue(k.y);
    camZ.setValue(k.z);
  };
  const center = (z: number) => {
    const v = viewRef.current;
    apply({ x: v.w / 2 - c * z, y: v.h / 2 - c * z, z });
  };
  /** zoom so that the screen point (fx, fy) stays over the same spot of the tree */
  const zoomAt = (from: { x: number; y: number; z: number }, z: number, fx: number, fy: number) => {
    apply({ x: fx - ((fx - from.x) * z) / from.z, y: fy - ((fy - from.y) * z) / from.z, z });
  };
  const zoomBy = (f: number) => zoomAt(camRef.current, clampZ(camRef.current.z * f), viewRef.current.w / 2, viewRef.current.h / 2);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    viewRef.current = { w: width, h: height };
    setView({ w: width, h: height });
    if (!placed.current) {
      placed.current = true;
      center(1);
    }
  };
  const tapAt = (sx: number, sy: number) => {
    const k = camRef.current;
    const x = (sx - k.x) / k.z;
    const y = (sy - k.y) / k.z;
    let best: Placed | undefined;
    let bd = (NODE / 2 + 8) ** 2;
    for (const n of nodes) {
      const d = (n.x - x) ** 2 + (n.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = n;
      }
    }
    setPicked(best ? best.tech : null);
  };

  /* eslint-disable react-hooks/refs */
  // PanResponder handlers only read refs inside gesture callbacks, never during render.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        // keep the gesture: nothing above (the sheet) may take a pinch away
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderGrant: (e) => {
          const [fx, fy] = touchMid(e);
          gesture.current = { ...camRef.current, dist: touchDist(e), fx, fy, pinched: false };
        },
        onPanResponderMove: (e, g) => {
          const st = gesture.current;
          if (e.nativeEvent.touches.length >= 2) {
            const d = touchDist(e);
            if (!st.dist) {
              // the second finger just landed: start the pinch from here
              const [fx, fy] = touchMid(e);
              Object.assign(st, camRef.current, { dist: d, fx, fy });
              return;
            }
            st.pinched = true;
            zoomAt(st, clampZ(st.z * (d / st.dist)), st.fx, st.fy);
            return;
          }
          if (st.pinched) return;
          apply({ x: st.x + g.dx, y: st.y + g.dy, z: st.z });
        },
        onPanResponderRelease: (e, g) => {
          if (!gesture.current.pinched && Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8) tapAt(e.nativeEvent.locationX, e.nativeEvent.locationY);
        },
      }),
    [nodes], // eslint-disable-line react-hooks/exhaustive-deps
  );
  /* eslint-enable react-hooks/refs */

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.sky} onLayout={onLayout}>
        <View style={StyleSheet.absoluteFill} {...pan.panHandlers}>
          {view.w > 0 && (
            <Animated.View
              style={{
                pointerEvents: 'none',
                position: 'absolute',
                left: 0,
                top: 0,
                width: size,
                height: size,
                transformOrigin: 'top left',
                transform: [{ translateX: camX }, { translateY: camY }, { scale: camZ }],
              }}
            >
              <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
                {sky.map((st, i) => (
                  <Circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#ffffff" opacity={st.o} />
                ))}
                {nodes
                  .filter((n) => n.parent2)
                  .map((n) => {
                    const done = known.includes(n.tech.id);
                    const a = edge(n.parent2!.x, n.parent2!.y, n.x, n.y, NODE / 2);
                    const b = edge(n.x, n.y, n.parent2!.x, n.parent2!.y, NODE / 2);
                    return (
                      <Line
                        key={n.tech.id + '-2'}
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={done ? BRANCH_COLOR[n.tech.branch] : '#3a4170'}
                        strokeWidth={done ? 4 : 2.5}
                        strokeDasharray="6 5"
                        strokeLinecap="round"
                      />
                    );
                  })}
                {nodes.map((n) => {
                  const done = known.includes(n.tech.id);
                  const fromR = n.tech.requires ? NODE / 2 : CORE / 2;
                  const a = edge(n.parentX, n.parentY, n.x, n.y, fromR);
                  const b = edge(n.x, n.y, n.parentX, n.parentY, NODE / 2);
                  return (
                    <Line
                      key={n.tech.id}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={done ? BRANCH_COLOR[n.tech.branch] : '#3a4170'}
                      strokeWidth={done ? 5 : 3}
                      strokeLinecap="round"
                    />
                  );
                })}
              </Svg>
              <View style={[styles.core, { left: c - CORE / 2, top: c - CORE / 2 }]}>
                <KingPortrait civ={civ} size={CORE - 6} />
              </View>
              {nodes.map((n) => {
                const t = n.tech;
                const done = known.includes(t.id);
                const open = available.includes(t.id);
                const col = BRANCH_COLOR[t.branch];
                // the other side of a research fork, closed for good by the player's choice
                const forked = !done && !!t.excludes && known.includes(t.excludes);
                return (
                  <View
                    key={t.id}
                    style={[
                      styles.node,
                      { left: n.x - NODE / 2, top: n.y - NODE / 2, borderColor: col },
                      done && { backgroundColor: col },
                      open && styles.open,
                      !done && !open && styles.locked,
                      picked?.id === t.id && styles.picked,
                    ]}
                  >
                    <Text style={styles.icon}>{t.unique ? '⭐' : BRANCH_ICON[t.branch]}</Text>
                    <Text style={styles.name} numberOfLines={2}>
                      {techName(t)}
                    </Text>
                    {open ? <Text style={styles.cost}>🪙{cost(t)}</Text> : null}
                    {forked ? <Text style={styles.forkLock}>🔒</Text> : null}
                    {t.excludes && done ? <Text style={styles.forkMine}>✔</Text> : null}
                  </View>
                );
              })}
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
          <Pressable style={styles.camBtn} onPress={() => center(Math.max(minZoom(), Math.min(1, camRef.current.z)))}>
            <Icon name="g-center" size={20} color={theme.text} />
          </Pressable>
        </View>
      </View>
      <View style={styles.info}>
        {picked ? (
          <>
            <Text style={styles.infoTitle}>
              {picked.unique ? '⭐ ' : ''}
              {techName(picked)} <Text style={styles.infoBranch}>· {branchName(picked.branch)}</Text>
            </Text>
            <Text style={styles.infoText}>{techText(picked)}</Text>
            {picked.excludes && !known.includes(picked.id) && !known.includes(picked.excludes) ? (
              <Text style={styles.forkWarn}>
                ⚖️ {tr('Seçim: bunu öyrənsən "{tech}" oyunun sonuna qədər bağlanır', { tech: (() => { const r = tree.find((x) => x.id === picked.excludes); return r ? techName(r) : '…'; })() })}
              </Text>
            ) : null}
            {picked.excludes && known.includes(picked.excludes) && !known.includes(picked.id) ? (
              <Text style={styles.infoState}>
                🔒 {tr('Bu yol bağlanıb — seçimin: "{tech}"', { tech: (() => { const r = tree.find((x) => x.id === picked.excludes); return r ? techName(r) : '…'; })() })}
              </Text>
            ) : known.includes(picked.id) ? (
              <Text style={styles.infoState}>✅ {tr('Öyrənilib')}</Text>
            ) : available.includes(picked.id) ? (
              <Pressable
                style={[styles.learn, gold < cost(picked) && { opacity: 0.4 }]}
                onPress={() => {
                  onResearch(picked);
                  setPicked(null);
                }}
              >
                <Text style={styles.learnText}>{tr('Öyrən')} · 🪙{cost(picked)}</Text>
              </Pressable>
            ) : (
              <Text style={styles.infoState}>🔒 {tr('Əvvəl "{tech}" öyrənilməlidir', { tech: (() => { const miss = [picked.requires, picked.requires2].find((id) => id && !known.includes(id)) ?? picked.requires; const r = tree.find((x) => x.id === miss); return r ? techName(r) : '…'; })() })}</Text>
            )}
          </>
        ) : (
          <Text style={styles.infoText}>{tr('Ağac hökmdardan altı tərəfə budaqlanır: bir araşdırma açılanda onun budaqları açılır. Sürüşdür, iki barmaqla böyüt-kiçilt, toxun, öyrən.')}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  forkLock: { position: 'absolute', top: -6, right: -6, fontSize: 14 },
  forkMine: { position: 'absolute', top: -6, right: -4, fontSize: 12, color: '#ffffff', fontWeight: '900' },
  forkWarn: { color: '#e9b949', fontSize: 12, marginTop: 4 },
  sky: { flex: 1, backgroundColor: SKY, borderRadius: 14, overflow: 'hidden' },
  node: {
    position: 'absolute',
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 3,
    backgroundColor: theme.panel,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  core: {
    position: 'absolute',
    width: CORE,
    height: CORE,
    borderRadius: CORE / 2,
    borderWidth: 3,
    borderColor: theme.gold,
    backgroundColor: theme.panel2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  open: { borderWidth: 4, shadowColor: theme.gold, shadowOpacity: 0.7, shadowRadius: 8, elevation: 6 },
  locked: { opacity: 0.4 },
  picked: { transform: [{ scale: 1.08 }], borderColor: '#fff' },
  icon: { fontSize: 17, lineHeight: 22 },
  name: { color: theme.text, fontSize: 9.5, fontWeight: '600', textAlign: 'center', lineHeight: 11 },
  cost: { color: theme.gold, fontSize: 10, fontWeight: '700' },
  info: { backgroundColor: theme.bg, borderRadius: 14, padding: 12, marginTop: 10, minHeight: 92, borderWidth: 1, borderColor: theme.lineSoft },
  infoTitle: { color: theme.gold, fontFamily: fonts.title, fontSize: 18 },
  infoBranch: { color: theme.dim, fontFamily: fonts.medium, fontSize: 12 },
  infoText: { color: theme.text, fontSize: 13, marginTop: 4, lineHeight: 19 },
  infoState: { color: theme.dim, fontSize: 12, marginTop: 6 },
  learn: { backgroundColor: theme.gold, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16, alignSelf: 'flex-start', marginTop: 8, borderBottomWidth: 3, borderBottomColor: theme.goldDeep },
  learnText: { color: theme.onGold, fontWeight: '800', fontSize: 14 },
  camButtons: { position: 'absolute', right: 10, top: 10, gap: 8 },
  camBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(18,23,51,0.88)', borderWidth: 1, borderColor: theme.line, alignItems: 'center', justifyContent: 'center' },
});
