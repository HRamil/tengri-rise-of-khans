import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IsoMap } from '@/components/IsoMap';
import { KingPortrait } from '@/components/KingPortrait';
import { theme } from '@/components/theme';
import { planAI } from '@/game/ai';
import { CIV_LIST, CIVS, UNIT_NAMES } from '@/game/civs';
import { describeEvent } from '@/game/describe';
import { newGame } from '@/game/mapgen';
import { firstFailText, planPreview } from '@/game/preview';
import {
  BUILDING_COST,
  BUILDING_NAMES,
  UNIT_COST,
  armyCount,
  availableTechs,
  buildableHere,
  canAfford,
  citiesOf,
  buildingYield,
  cityBuildings,
  dist,
  freeVillagers,
  totalVillagers,
  playerIncome,
  reachable,
  score,
  tileAt,
  trainableUnits,
  unitAt,
  VILLAGER_COST,
  cityRoom,
  popCap,
  population,
  unitStats,
  visibleTiles,
} from '@/game/rules';
import { ALL_TECHS, BRANCH_NAMES, techCost, techTreeFor, type Branch } from '@/game/techs';
import { resolveRound, type Frame } from '@/game/turn';
import type { CivId, GameState, Order, Resources, Unit } from '@/game/types';

const ME = 'p0';
const RES_ICON: Record<keyof Resources, string> = { food: '🍖', wood: '🪵', stone: '🪨', gold: '🪙' };

function costText(c: Partial<Resources>): string {
  return (Object.keys(c) as (keyof Resources)[]).map((k) => `${RES_ICON[k]}${c[k]}`).join(' ') || 'pulsuz';
}

/** How many of this unit could be trained with current resources and free army slots */
function maxTrainable(state: GameState, cost: Partial<Resources>): number {
  const p = state.players.find((pp) => pp.id === ME)!;
  const slots = Math.max(0, popCap(state, ME) - population(state, ME));
  const byRes = (Object.keys(cost) as (keyof Resources)[]).reduce(
    (m, k) => (cost[k] ? Math.min(m, Math.floor(p.resources[k] / cost[k]!)) : m),
    Number.POSITIVE_INFINITY,
  );
  return Math.min(slots, byRes);
}

/** Summary line under the panel: villagers and soldiers across the empire */
function EmpireStatus({ state }: { state: GameState }) {
  const total = totalVillagers(state, ME);
  const free = freeVillagers(state, ME);
  const room = Math.max(0, popCap(state, ME) - population(state, ME));
  return (
    <View style={styles.status}>
      <Text style={styles.statusText}>
        👨‍🌾 Kəndli: <Text style={styles.statusStrong}>{free}</Text> boş / {total}
      </Text>
      <Text style={styles.statusText}>
        👥 Daha <Text style={styles.statusStrong}>{room}</Text> kəndli və ya əsgər çıxarmaq olar
      </Text>
    </View>
  );
}

/**
 * Population on the side of the map: villagers + soldiers out of the room
 * the cities give. The room grows as cities level up or villages are taken.
 */
function PopulationCard({ state }: { state: GameState }) {
  const villagersAll = totalVillagers(state, ME);
  const free = freeVillagers(state, ME);
  const working = villagersAll - free;
  const army = armyCount(state, ME);
  const pop = population(state, ME);
  const room = popCap(state, ME);
  const fill = room ? pop / room : 0;
  return (
    <View style={styles.popCard}>
      <Text style={styles.popTitle}>👥 Nüfus</Text>
      <Text style={styles.popBig}>
        {pop}
        <Text style={styles.popSmall}>/{room}</Text>
      </Text>
      <View style={styles.popBar}>
        <View style={[styles.popFill, { width: `${Math.round(fill * 100)}%`, backgroundColor: fill >= 1 ? theme.danger : theme.ok }]} />
      </View>
      <Text style={styles.popLine}>👨‍🌾 {villagersAll} kəndli</Text>
      <Text style={styles.popSub}>
        {working} işləyir · {free} boş
      </Text>
      <Text style={styles.popLine}>⚔️ {army} əsgər</Text>
      <Text style={styles.popSub}>{Math.round(fill * 100)}% dolu</Text>
    </View>
  );
}

type Selection = { kind: 'unit'; id: string } | { kind: 'tile'; x: number; y: number } | null;

interface Replay {
  frames: Frame[];
  index: number;
  before: GameState;
  after: GameState;
}

export default function Game() {
  const params = useLocalSearchParams<{ civ?: string; seed?: string; reveal?: string }>();
  const myCiv = (params.civ && params.civ in CIVS ? params.civ : 'europeanHuns') as CivId;

  const [game, setGame] = useState<GameState>(() =>
    newGame({
      seed: params.seed ? Number(params.seed) : undefined,
      players: [
        { civId: myCiv, isAI: false, name: 'Sən' },
        // 3 random rivals from the other khanates
        ...CIV_LIST.filter((c) => c.id !== myCiv)
          .sort(() => Math.random() - 0.5)
          .slice(0, 3)
          .map((c) => ({ civId: c.id, isAI: true })),
      ],
    }),
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [sel, setSel] = useState<Selection>(null);
  const [toast, setToast] = useState<string>();
  const [showTech, setShowTech] = useState(false);
  const [replay, setReplay] = useState<Replay | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const preview = useMemo(() => planPreview(game, ME, orders).state, [game, orders]);
  const shown = replay ? replay.frames[replay.index].state : preview;
  const me = shown.players.find((p) => p.id === ME)!;
  const realMe = game.players.find((p) => p.id === ME)!;
  const rebel = realMe.rebellion > 0;

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(undefined), 2200);
  };

  const addOrder = useCallback(
    (o: Order) => {
      if (rebel) return flash('Kral öldü — imperiya üsyandadır');
      const next = [...orders, o];
      const err = firstFailText(game, ME, next);
      if (err) return flash(err);
      setOrders(next);
    },
    [orders, game, rebel],
  );

  // fog of war from my point of view (preview while planning, frame during replay)
  const fog = useMemo(() => {
    const p = shown.players.find((pp) => pp.id === ME)!;
    return { visible: visibleTiles(shown, ME), explored: p.explored };
  }, [shown]);
  const canSee = useCallback((x: number, y: number) => fog.visible.has(y * preview.width + x), [fog, preview.width]);

  const selUnitRaw: Unit | undefined = sel?.kind === 'unit' ? preview.units[sel.id] : undefined;
  const selUnit = selUnitRaw && (selUnitRaw.owner === ME || canSee(selUnitRaw.x, selUnitRaw.y)) ? selUnitRaw : undefined;

  const highlights = useMemo(() => {
    const m = new Map<string, 'move' | 'attack' | 'select'>();
    if (replay) return m;
    if (selUnit && selUnit.owner === ME && !selUnit.fresh) {
      if (!selUnit.moved) for (const k of reachable(preview, selUnit).keys()) m.set(k, 'move');
      if (!selUnit.attacked) {
        const r = unitStats(preview, selUnit).range;
        for (const e of Object.values(preview.units))
          if (e.owner !== ME && canSee(e.x, e.y) && dist(e.x, e.y, selUnit.x, selUnit.y) <= r) m.set(`${e.x},${e.y}`, 'attack');
      }
      m.set(`${selUnit.x},${selUnit.y}`, 'select');
    } else if (sel?.kind === 'tile') m.set(`${sel.x},${sel.y}`, 'select');
    return m;
  }, [sel, selUnit, preview, replay, canSee]);

  const onTap = useCallback(
    (x: number, y: number) => {
      if (replay) return;
      const seenUnit = unitAt(preview, x, y);
      const target = seenUnit && (seenUnit.owner === ME || canSee(x, y)) ? seenUnit : undefined;
      if (!fog.explored[y * preview.width + x]) return flash('Bu yer hələ kəşf olunmayıb');
      if (selUnit && selUnit.owner === ME && !selUnit.fresh) {
        if (target && target.owner !== ME && !selUnit.attacked) {
          addOrder({ kind: 'attack', unitId: selUnit.id, targetId: target.id });
          return;
        }
        if (!target && !selUnit.moved && reachable(preview, selUnit).has(`${x},${y}`)) {
          addOrder({ kind: 'move', unitId: selUnit.id, x, y });
          return;
        }
      }
      // tapping the selected unit again opens the tile/city under it
      if (target && !(selUnit && selUnit.id === target.id)) setSel({ kind: 'unit', id: target.id });
      else setSel({ kind: 'tile', x, y });
    },
    [preview, selUnit, addOrder, replay, canSee, fog],
  );

  // ---- end turn & replay ----
  const endTurn = () => {
    const all: Record<string, Order[]> = { [ME]: rebel ? [] : orders };
    for (const p of game.players) if (p.isAI && p.alive) all[p.id] = planAI(game, p.id);
    const frames: Frame[] = [{ state: game, events: 0 }];
    const after = resolveRound(game, all, frames);
    setSel(null);
    setReplay({ frames, index: 0, before: game, after });
  };

  const finishReplay = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setReplay((r) => {
      if (r) {
        setGame(r.after);
        setOrders([]);
      }
      return null;
    });
  }, []);

  useEffect(() => {
    if (!replay) return;
    timer.current = setInterval(() => {
      setReplay((r) => {
        if (!r) return r;
        if (r.index >= r.frames.length - 1) {
          setTimeout(finishReplay, 0);
          return r;
        }
        return { ...r, index: r.index + 1 };
      });
    }, 450);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [replay?.after, finishReplay]); // eslint-disable-line react-hooks/exhaustive-deps

  const capital = citiesOf(game, ME).find((c) => c.isCapital) ?? citiesOf(game, ME)[0];
  const income = playerIncome(preview, me);
  const logLines = replay
    ? replay.after.lastEvents
        .slice(0, replay.frames[replay.index].events)
        // rivals' quiet actions stay hidden; battles, captures and kings are news for everyone
        .filter((e) => e.playerId === ME || ['attack', 'capture', 'kingDied', 'kingReturns', 'rebellion', 'eliminated', 'phase'].includes(e.kind))
        .slice(-4)
        .map((e) => describeEvent(e, replay.before, replay.after))
    : [];

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
      {/* top bar */}
      <View style={styles.top}>
        <Text style={styles.res}>
          {(Object.keys(RES_ICON) as (keyof Resources)[]).map((k) => `${RES_ICON[k]}${me.resources[k]}(+${income[k]}) `)}
        </Text>
        <Text style={styles.round}>
          Tur {Math.min(game.round, game.maxRounds)}/{game.maxRounds} · 👥 {population(preview, ME)}/{popCap(preview, ME)}
        </Text>
      </View>

      {rebel && !replay ? (
        <View style={styles.rebel}>
          <Text style={styles.rebelText}>
            👑💀 Kral öldü! İmperiya üsyandadır: {realMe.rebellion} tur heç nə idarə edə bilməzsən, qazanc yoxdur.
          </Text>
        </View>
      ) : null}

      <View style={{ flex: 1 }}>
        <IsoMap
          state={shown}
          maxHp={(u) => unitStats(shown, u).hp}
          highlights={highlights}
          me={ME}
          fog={params.reveal ? undefined : fog}
          onTap={onTap}
          focus={capital ? [capital.x, capital.y] : [0, 0]}
        />
        <PopulationCard state={shown} />
      </View>

      {toast ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      {/* bottom panel */}
      <View style={styles.bottom}>
        {replay ? (
          <View>
            <Text style={styles.panelTitle}>Tur nəticəsi ({replay.index + 1}/{replay.frames.length})</Text>
            {logLines.map((l, i) => (
              <Text key={i} style={styles.log} numberOfLines={1}>
                {l}
              </Text>
            ))}
            <Pressable style={styles.btnSmall} onPress={finishReplay}>
              <Text style={styles.btnText}>Keç ⏭</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Panel state={preview} sel={sel} addOrder={addOrder} />
            <EmpireStatus state={preview} />
            <View style={styles.actions}>
              <Pressable style={styles.btnSmall} onPress={() => setShowTech(true)}>
                <Text style={styles.btnText}>📜 Araşdırma</Text>
              </Pressable>
              <Pressable style={[styles.btnSmall, !orders.length && styles.disabled]} onPress={() => setOrders(orders.slice(0, -1))}>
                <Text style={styles.btnText}>↩ Geri ({orders.length})</Text>
              </Pressable>
              <Pressable style={styles.btnEnd} onPress={endTurn}>
                <Text style={styles.btnEndText}>Turu bitir ✓</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>

      <TechModal visible={showTech} onClose={() => setShowTech(false)} state={preview} addOrder={addOrder} />

      <Modal visible={game.over && !replay} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.panelTitle}>{game.winner === ME ? '🏆 Qələbə! Sən xaqansan!' : '⚔️ Oyun bitdi'}</Text>
            {game.players
              .slice()
              .sort((a, b) => score(game, b.id) - score(game, a.id))
              .map((p) => (
                <Text key={p.id} style={[styles.log, { color: p.color }]}>
                  {p.name} ({CIVS[p.civId].short}) — {score(game, p.id)} xal {p.alive ? '' : '☠️'}
                </Text>
              ))}
            <Pressable style={styles.btnEnd} onPress={() => router.replace('/')}>
              <Text style={styles.btnEndText}>Menyuya qayıt</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ---------------- context panel ----------------

function Panel({ state, sel, addOrder }: { state: GameState; sel: Selection; addOrder: (o: Order) => void }) {
  const p = state.players.find((pp) => pp.id === ME)!;
  if (!sel) return <Text style={styles.hint}>Vahidə və ya şəhərə toxun. Xəritəni barmaqla sürüşdür.</Text>;

  if (sel.kind === 'unit') {
    const u = state.units[sel.id];
    if (!u) return <Text style={styles.hint}>Vahid yoxdur</Text>;
    const st = unitStats(state, u);
    const owner = state.players.find((pp) => pp.id === u.owner)!;
    const t = tileAt(state, u.x, u.y)!;
    const city = t.cityId ? state.cities[t.cityId] : undefined;
    const canCapture = u.owner === ME && city && city.owner !== ME && !u.attacked;
    return (
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {u.type === 'king' ? (
          <View style={[styles.portrait, { borderColor: owner.color }]}>
            <KingPortrait civ={owner.civId} size={72} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
        <Text style={styles.panelTitle}>
          {u.name ? `${u.name} · ` : ''}
          {u.type === 'ship' ? CIVS[owner.civId].shipName : UNIT_NAMES[u.type]}{' '}
          <Text style={{ color: owner.color }}>({owner.name})</Text>
        </Text>
        <Text style={styles.log}>
          ❤️ {u.hp}/{st.hp} · ⚔️ {st.attack} · 🛡 {st.defense} · 👣 {st.move} · 🎯 {st.range}
          {u.owner === ME ? (u.fresh ? ' · yeni hazırlanıb' : u.moved ? ' · hərəkət edib' : ' · hazırdır') : ''}
        </Text>
        {u.type === 'king' ? <Text style={styles.small}>Kral ölsə, 3 tur üsyan olur və heç nə idarə edə bilməzsən.</Text> : null}
        {u.type === 'commander' ? <Text style={styles.small}>Sərkərdə ölsə, geri qayıtmır.</Text> : null}
        {city && city.owner === ME ? <Text style={styles.small}>Şəhəri açmaq üçün yenidən toxun. Əsgər hazırlamaq üçün şəhər xanası boş olmalıdır.</Text> : null}
        {canCapture ? (
          <Pressable style={styles.btnSmall} onPress={() => addOrder({ kind: 'capture', unitId: u.id })}>
            <Text style={styles.btnText}>🏳️ {city!.name} tut</Text>
          </Pressable>
        ) : null}
        </View>
      </View>
    );
  }

  const t = tileAt(state, sel.x, sel.y)!;
  const city = t.cityId ? state.cities[t.cityId] : undefined;
  if (city && city.owner === ME) {
    const units = trainableUnits(state, p, city);
    const full = population(state, ME) >= popCap(state, ME);
    const blds = cityBuildings(state, city);
    return (
      <ScrollView style={{ maxHeight: 170 }}>
        <Text style={styles.panelTitle}>
          {city.isCapital ? '🏰 ' : '🏠 '}
          {city.name} · səviyyə {city.level} ({city.pop}/{city.level + 1})
        </Text>
        <Text style={styles.small}>
          👥 Bu şəhər nüfusa {cityRoom(city)} yer verir (səviyyə {city.level} × 4) · binalar: {blds.length}
          {city.walls ? ' · 🧱 divar' : ''}
        </Text>
        <Text style={styles.small}>
          Kəndli və əsgər eyni nüfus yerini tutur. Şəhər böyüdükcə hər səviyyə +4 yer verir.
        </Text>
        {freeVillagers(state, ME) > 0 && blds.some((b) => !b.building!.worked) ? (
          <Text style={styles.small}>💤 Boş binalar var: binaya toxunub kəndli göndər.</Text>
        ) : null}
        <View style={styles.row}>
          <Pressable
            style={[styles.chip, (full || !canAfford(p.resources, VILLAGER_COST)) && styles.disabled]}
            onPress={() => addOrder({ kind: 'trainVillager', cityId: city.id })}
          >
            <Text style={styles.chipText}>👨‍🌾 Kəndli</Text>
            <Text style={styles.chipCost}>{costText(VILLAGER_COST)}</Text>
            <Text style={styles.chipCount}>×{maxTrainable(state, VILLAGER_COST)} mümkün</Text>
          </Pressable>
          {units.map((ut) => {
            const ok = !full && canAfford(p.resources, UNIT_COST[ut]) && !unitAt(state, city.x, city.y);
            return (
              <Pressable key={ut} style={[styles.chip, !ok && styles.disabled]} onPress={() => addOrder({ kind: 'train', cityId: city.id, unitType: ut })}>
                <Text style={styles.chipText}>{ut === 'ship' ? CIVS[p.civId].shipName : UNIT_NAMES[ut]}</Text>
                <Text style={styles.chipCost}>{costText(UNIT_COST[ut])}</Text>
                <Text style={styles.chipCount}>×{maxTrainable(state, UNIT_COST[ut])} mümkün</Text>
              </Pressable>
            );
          })}
          {buildableHere(state, p, t).map((b) => (
            <Pressable key={b} style={[styles.chip, !canAfford(p.resources, BUILDING_COST[b]) && styles.disabled]} onPress={() => addOrder({ kind: 'build', x: t.x, y: t.y, building: b })}>
              <Text style={styles.chipText}>{BUILDING_NAMES[b]}</Text>
              <Text style={styles.chipCost}>{costText(BUILDING_COST[b])}</Text>
            </Pressable>
          ))}
        </View>
        {full ? <Text style={styles.small}>Nüfus doludur — şəhərləri böyüt və ya kənd tut.</Text> : null}
        {!full && unitAt(state, city.x, city.y) ? (
          <Text style={styles.small}>⚠️ Şəhər xanasında vahid dayanır — yeni əsgər üçün əvvəl onu çıxar (kəndli hazırlamaq olar).</Text>
        ) : null}
      </ScrollView>
    );
  }
  if (city) {
    const owner = state.players.find((pp) => pp.id === city.owner);
    return (
      <Text style={styles.hint}>
        {city.owner ? `${city.name} (${owner?.name}) · səviyyə ${city.level}` : `${city.name} — boş kənd. Əsgəri bura apar, növbəti tur "Tut" bas.`}
      </Text>
    );
  }
  const opts = buildableHere(state, p, t);
  const names: Record<string, string> = { field: 'Çöl', forest: 'Meşə', mountain: 'Dağ', water: 'Dayaz su', ocean: 'Okean' };
  const resNames: Record<string, string> = { fruit: 'meyvə', animal: 'heyvan', fish: 'balıq', gold: 'qızıl damarı' };
  const b = t.building;
  const workCity = t.ownerCity ? state.cities[t.ownerCity] : undefined;
  const producing = b && b.type !== 'road' && b.type !== 'walls';
  const yieldText = b ? costText(buildingYield(p, b.type)).replace('pulsuz', '') : '';
  return (
    <View>
      <Text style={styles.panelTitle}>
        {names[t.terrain]}
        {t.building ? ` · ${BUILDING_NAMES[t.building.type]}${t.building.growIn ? ` (${t.building.growIn} tura yetişir)` : ''}` : ''}
        {t.road ? ' · yol' : ''}
      </Text>
      {t.resource && !b ? (
        <Text style={styles.small}>
          Burada {resNames[t.resource]} var. Qazanc üçün bina tik və ora kəndli göndər.
        </Text>
      ) : null}
      {producing && t.owner === ME && workCity ? (
        <View>
          <Text style={styles.small}>
            {b!.worked ? `👨‍🌾 Kəndli işləyir: hər tur +${yieldText}` : `💤 Kəndli yoxdur — heç nə vermir (kəndli ilə: +${yieldText})`}
            {b!.growIn ? ` · ${b!.growIn} tura yetişir` : ''}
          </Text>
          <Text style={styles.small}>
            İmperiyada boş kəndli: {freeVillagers(state, ME)}/{totalVillagers(state, ME)}
          </Text>
          <Pressable style={styles.btnSmall} onPress={() => addOrder({ kind: 'assign', x: t.x, y: t.y, on: !b!.worked })}>
            <Text style={styles.btnText}>{b!.worked ? '↩ Kəndlini geri çağır' : '👨‍🌾 Kəndli göndər'}</Text>
          </Pressable>
        </View>
      ) : null}
      {t.owner !== ME ? <Text style={styles.small}>Bu torpaq sənin deyil.</Text> : null}
      {t.owner === ME && !opts.length && !b && !t.cityId ? <Text style={styles.small}>Burada tikmək üçün araşdırma lazımdır.</Text> : null}
      <View style={styles.row}>
        {opts.map((b) => (
          <Pressable key={b} style={[styles.chip, !canAfford(p.resources, BUILDING_COST[b]) && styles.disabled]} onPress={() => addOrder({ kind: 'build', x: t.x, y: t.y, building: b })}>
            <Text style={styles.chipText}>{BUILDING_NAMES[b]}</Text>
            <Text style={styles.chipCost}>{costText(BUILDING_COST[b])}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ---------------- research ----------------

function TechModal({ visible, onClose, state, addOrder }: { visible: boolean; onClose: () => void; state: GameState; addOrder: (o: Order) => void }) {
  const p = state.players.find((pp) => pp.id === ME)!;
  const tree = techTreeFor(p.civId);
  const avail = availableTechs(p);
  const cities = citiesOf(state, ME).length;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBg}>
        <View style={[styles.modal, { maxHeight: '85%' }]}>
          <Text style={styles.panelTitle}>📜 Araşdırma · 🪙 {p.resources.gold}</Text>
          <ScrollView>
            {(Object.keys(BRANCH_NAMES) as Branch[]).map((b) => (
              <View key={b} style={{ marginBottom: 10 }}>
                <Text style={styles.branch}>{BRANCH_NAMES[b]}</Text>
                {tree
                  .filter((t) => t.branch === b)
                  .map((t) => {
                    const done = p.techs.includes(t.id);
                    const open = avail.includes(t.id);
                    const cost = techCost(ALL_TECHS[t.id], cities, p.civId);
                    return (
                      <Pressable
                        key={t.id}
                        disabled={!open}
                        onPress={() => addOrder({ kind: 'research', techId: t.id })}
                        style={[styles.tech, done && { borderColor: theme.ok }, !open && !done && styles.disabled]}
                      >
                        <Text style={styles.chipText}>
                          {done ? '✅ ' : t.unique ? '⭐ ' : ''}
                          {t.name} {open ? `· 🪙${cost}` : ''}
                        </Text>
                        <Text style={styles.chipCost}>{t.text}</Text>
                      </Pressable>
                    );
                  })}
              </View>
            ))}
          </ScrollView>
          <Pressable style={styles.btnEnd} onPress={onClose}>
            <Text style={styles.btnEndText}>Bağla</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  portrait: { width: 78, height: 78, borderRadius: 12, borderWidth: 3, backgroundColor: '#fdf6e3', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  top: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: theme.panel },
  res: { color: theme.text, fontSize: 13, fontWeight: '600' },
  round: { color: theme.dim, fontSize: 12, marginTop: 2 },
  rebel: { backgroundColor: theme.danger, padding: 8 },
  rebelText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  toast: { position: 'absolute', top: 90, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.8)', padding: 10, borderRadius: 8 },
  toastText: { color: '#fff' },
  bottom: { backgroundColor: theme.panel, padding: 10, paddingBottom: 12, minHeight: 150 },
  panelTitle: { color: theme.gold, fontWeight: '800', fontSize: 15, marginBottom: 4 },
  hint: { color: theme.dim, marginBottom: 6 },
  small: { color: theme.dim, fontSize: 11, marginVertical: 2 },
  log: { color: theme.text, fontSize: 12, marginVertical: 1 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: { backgroundColor: theme.panel2, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 8 },
  chipText: { color: theme.text, fontSize: 12, fontWeight: '700' },
  popCard: {
    position: 'absolute',
    left: 8,
    top: 8,
    width: 112,
    backgroundColor: 'rgba(27,20,16,0.82)',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(232,182,76,0.4)',
  },
  popTitle: { color: theme.dim, fontSize: 11, fontWeight: '700' },
  popBig: { color: theme.gold, fontSize: 22, fontWeight: '900' },
  popSmall: { color: theme.dim, fontSize: 14, fontWeight: '700' },
  popBar: { height: 6, borderRadius: 3, backgroundColor: theme.panel2, marginVertical: 4, overflow: 'hidden' },
  popFill: { height: 6, borderRadius: 3 },
  popLine: { color: theme.text, fontSize: 11, fontWeight: '700', marginTop: 2 },
  popSub: { color: theme.dim, fontSize: 10 },
  chipCount: { color: theme.gold, fontSize: 10, fontWeight: '800' },
  status: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 2, marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: theme.panel2 },
  statusText: { color: theme.dim, fontSize: 12 },
  statusStrong: { color: theme.gold, fontWeight: '800' },
  chipCost: { color: theme.dim, fontSize: 11 },
  disabled: { opacity: 0.4 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' },
  btnSmall: { backgroundColor: theme.panel2, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, marginTop: 6, alignSelf: 'flex-start' },
  btnText: { color: theme.text, fontWeight: '700', fontSize: 13 },
  btnEnd: { backgroundColor: theme.gold, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, marginLeft: 'auto', marginTop: 6, alignItems: 'center' },
  btnEndText: { color: theme.bg, fontWeight: '900', fontSize: 14 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 16 },
  modal: { backgroundColor: theme.panel, borderRadius: 14, padding: 16 },
  branch: { color: theme.text, fontWeight: '800', marginBottom: 4 },
  tech: { backgroundColor: theme.panel2, borderRadius: 8, padding: 8, marginBottom: 4, borderWidth: 1, borderColor: 'transparent' },
});
