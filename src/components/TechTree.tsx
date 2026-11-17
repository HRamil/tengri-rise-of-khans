import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BRANCH_NAMES, type Tech } from '@/game/techs';
import { theme } from './theme';

const COL = 92; // width of one leaf column
const ROW = 100; // distance between levels
const NODE = 68; // node circle size
const TOP = 20;

const BRANCH_COLOR: Record<Tech['branch'], string> = {
  economy: '#c9a227',
  riding: '#b5651d',
  forest: '#2e7d32',
  mining: '#7f8c8d',
  navy: '#1e88e5',
};
const BRANCH_ICON: Record<Tech['branch'], string> = {
  economy: '🌾',
  riding: '🐎',
  forest: '🌲',
  mining: '⛏️',
  navy: '⚓',
};

interface Placed {
  tech?: Tech;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
}

/** Lay the tree out: each node sits above the middle of its leaves */
function layout(tree: Tech[]): { nodes: Placed[]; width: number; height: number } {
  const children = (id?: string) => tree.filter((t) => t.requires === id);
  const nodes: Placed[] = [];
  let leaf = 0;
  let maxDepth = 0;
  const place = (t: Tech | undefined, depth: number, parent?: Placed): Placed => {
    maxDepth = Math.max(maxDepth, depth);
    const kids = children(t?.id);
    const me: Placed = { tech: t, x: 0, y: TOP + depth * ROW + NODE / 2 };
    nodes.push(me);
    if (!kids.length) {
      me.x = leaf * COL + COL / 2;
      leaf++;
    } else {
      const placed = kids.map((k) => place(k, depth + 1, me));
      me.x = (placed[0].x + placed[placed.length - 1].x) / 2;
    }
    if (parent) {
      me.parentX = parent.x;
      me.parentY = parent.y;
    }
    return me;
  };
  const root = place(undefined, 0);
  // parent coordinates are known only after the parent is placed: fix them up
  for (const n of nodes) {
    if (!n.tech) continue;
    const parent = n.tech.requires ? nodes.find((m) => m.tech?.id === n.tech!.requires) : root;
    n.parentX = parent?.x;
    n.parentY = parent?.y;
  }
  return { nodes, width: leaf * COL, height: TOP * 2 + maxDepth * ROW + NODE };
}

export function TechTree({
  tree,
  known,
  available,
  cost,
  gold,
  onResearch,
}: {
  tree: Tech[];
  known: string[];
  available: string[];
  cost: (t: Tech) => number;
  gold: number;
  onResearch: (t: Tech) => void;
}) {
  const { nodes, width, height } = useMemo(() => layout(tree), [tree]);
  const [picked, setPicked] = useState<Tech | null>(null);
  const hScroll = useRef<ComponentRef<typeof ScrollView>>(null);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={hScroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        onLayout={(e) => hScroll.current?.scrollTo({ x: Math.max(0, (width - e.nativeEvent.layout.width) / 2), animated: false })}
      >
        <ScrollView contentContainerStyle={{ width, height }}>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            {nodes
              .filter((n) => n.parentX !== undefined)
              .map((n) => {
                const done = n.tech && known.includes(n.tech.id);
                const my = (n.parentY! + n.y) / 2;
                return (
                  <Path
                    key={n.tech!.id}
                    d={`M${n.parentX} ${n.parentY! + NODE / 2 - 4} C${n.parentX} ${my} ${n.x} ${my} ${n.x} ${n.y - NODE / 2 + 4}`}
                    stroke={done ? BRANCH_COLOR[n.tech!.branch] : '#5b4a3c'}
                    strokeWidth={done ? 5 : 3}
                    fill="none"
                  />
                );
              })}
          </Svg>
          {nodes.map((n) => {
            if (!n.tech) {
              return (
                <View key="root" style={[styles.node, styles.root, { left: n.x - NODE / 2, top: n.y - NODE / 2 }]}>
                  <Text style={styles.rootIcon}>🐺</Text>
                  <Text style={styles.rootText}>Qəbilə</Text>
                </View>
              );
            }
            const t = n.tech;
            const done = known.includes(t.id);
            const open = available.includes(t.id);
            const col = BRANCH_COLOR[t.branch];
            return (
              <Pressable
                key={t.id}
                onPress={() => setPicked(t)}
                style={[
                  styles.node,
                  { left: n.x - NODE / 2, top: n.y - NODE / 2, borderColor: col },
                  done && { backgroundColor: col },
                  !done && !open && styles.locked,
                  picked?.id === t.id && styles.picked,
                ]}
              >
                <Text style={styles.icon}>{t.unique ? '⭐' : BRANCH_ICON[t.branch]}</Text>
                <Text style={styles.name} numberOfLines={2}>
                  {t.name}
                </Text>
                {open ? <Text style={styles.cost}>🪙{cost(t)}</Text> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </ScrollView>
      <View style={styles.info}>
        {picked ? (
          <>
            <Text style={styles.infoTitle}>
              {picked.unique ? '⭐ ' : ''}
              {picked.name} <Text style={styles.infoBranch}>· {BRANCH_NAMES[picked.branch]}</Text>
            </Text>
            <Text style={styles.infoText}>{picked.text}</Text>
            {known.includes(picked.id) ? (
              <Text style={styles.infoState}>✅ Öyrənilib</Text>
            ) : available.includes(picked.id) ? (
              <Pressable
                style={[styles.learn, gold < cost(picked) && { opacity: 0.4 }]}
                onPress={() => {
                  onResearch(picked);
                  setPicked(null);
                }}
              >
                <Text style={styles.learnText}>Öyrən · 🪙{cost(picked)}</Text>
              </Pressable>
            ) : (
              <Text style={styles.infoState}>🔒 Əvvəl {tree.find((x) => x.id === picked.requires)?.name ?? 'əvvəlki'} öyrənilməlidir</Text>
            )}
          </>
        ) : (
          <Text style={styles.infoText}>Ağac kökdən budaqlanır: bir araşdırma açılanda onun budaqları açılır. Toxun, oxu, öyrən.</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  root: { borderColor: theme.gold, backgroundColor: theme.panel2 },
  rootIcon: { fontSize: 22 },
  rootText: { color: theme.gold, fontSize: 10, fontWeight: '800' },
  locked: { opacity: 0.45 },
  picked: { transform: [{ scale: 1.08 }], borderColor: '#fff' },
  icon: { fontSize: 16 },
  name: { color: '#fff', fontSize: 9, fontWeight: '800', textAlign: 'center' },
  cost: { color: theme.gold, fontSize: 9, fontWeight: '800' },
  info: { backgroundColor: theme.panel2, borderRadius: 12, padding: 10, marginTop: 8, minHeight: 86 },
  infoTitle: { color: theme.gold, fontWeight: '800', fontSize: 15 },
  infoBranch: { color: theme.dim, fontWeight: '600', fontSize: 12 },
  infoText: { color: theme.text, fontSize: 12, marginTop: 4 },
  infoState: { color: theme.dim, fontSize: 12, marginTop: 6 },
  learn: { backgroundColor: theme.gold, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 14, alignSelf: 'flex-start', marginTop: 6 },
  learnText: { color: theme.bg, fontWeight: '900' },
});
