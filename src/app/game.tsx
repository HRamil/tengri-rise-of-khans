import { router, useLocalSearchParams } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { DiplomacyModal } from "@/components/DiplomacyModal";
import { IsoMap } from "@/components/IsoMap";
import { KingPortrait } from "@/components/KingPortrait";
import { TechTree } from "@/components/TechTree";
import { theme } from "@/components/theme";
import { planAI } from "@/game/ai";
import { CIV_LIST, CIVS, UNIT_NAMES } from "@/game/civs";
import { describeEvent } from "@/game/describe";
import { relation } from "@/game/diplomacy";
import { newGame } from "@/game/mapgen";
import { firstFailText, planPreview } from "@/game/preview";
import {
  BUILDING_NAMES,
  LEVEL_TECH,
  MAX_BUILDING_LEVEL,
  armyCount,
  canTrainShip,
  cargoRoom,
  isLand,
  isNaval,
  navyCap,
  navyCount,
  buildingCost,
  unitCost,
  upgradeBlocker,
  upgradeCost,
  type Workplace,
  availableTechs,
  buildableHere,
  canAfford,
  citiesOf,
  buildingYield,
  cityBuildings,
  dist,
  freeVillagers,
  isWorkplace,
  totalVillagers,
  playerIncome,
  reachable,
  score,
  tileAt,
  trainableUnits,
  unitAt,
  VILLAGER_COST,
  armyCap,
  cityRoom,
  hasMet,
  ranking,
  villagerCap,
  unitStats,
  visibleTiles,
} from "@/game/rules";
import { ALL_TECHS, techCost, techTreeFor } from "@/game/techs";
import { resolveRound, type Frame } from "@/game/turn";
import { expandFrames } from "@/game/view";
import { api, subscribe } from "@/net/api";
import type { CivId, GameEvent, GameState, MapType, Order, Resources, Unit, WinMode } from "@/game/types";

/** The player whose eyes we look through (changes between players in hotseat) */
const MeCtx = createContext("p0");
const useMe = () => useContext(MeCtx);
const RES_ICON: Record<keyof Resources, string> = {
  food: "🍖",
  wood: "🪵",
  stone: "🪨",
  gold: "🪙",
};

function costText(c: Partial<Resources>): string {
  return (
    (Object.keys(c) as (keyof Resources)[])
      .map((k) => `${RES_ICON[k]}${c[k]}`)
      .join(" ") || "pulsuz"
  );
}

/** How many of this unit could be trained with current resources and free army slots */
function maxTrainable(
  state: GameState,
  cost: Partial<Resources>,
  ME: string,
  villager = false,
  naval = false,
): number {
  const p = state.players.find((pp) => pp.id === ME)!;
  const slots = villager
    ? Math.max(0, villagerCap(state, ME) - totalVillagers(state, ME))
    : naval
      ? Math.max(0, navyCap(state, ME) - navyCount(state, ME))
      : Math.max(0, armyCap(state, ME) - armyCount(state, ME));
  const byRes = (Object.keys(cost) as (keyof Resources)[]).reduce(
    (m, k) =>
      cost[k] ? Math.min(m, Math.floor(p.resources[k] / cost[k]!)) : m,
    Number.POSITIVE_INFINITY,
  );
  return Math.min(slots, byRes);
}

/** Summary line under the panel: villagers and soldiers across the empire */
function EmpireStatus({ state }: { state: GameState }) {
  const ME = useMe();
  const total = totalVillagers(state, ME);
  const free = freeVillagers(state, ME);
  const vRoom = Math.max(0, villagerCap(state, ME) - total);
  const aRoom = Math.max(0, armyCap(state, ME) - armyCount(state, ME));
  return (
    <View style={styles.status}>
      <Text style={styles.statusText}>
        👨‍🌾 Kəndli: <Text style={styles.statusStrong}>{free}</Text> boş / {total}
      </Text>
      <Text style={styles.statusText}>
        👥 Daha <Text style={styles.statusStrong}>{vRoom}</Text> kəndli və{" "}
        <Text style={styles.statusStrong}>{aRoom}</Text> əsgər çıxarmaq olar
      </Text>
    </View>
  );
}

/**
 * Population on the side of the map: villagers + soldiers out of the room
 * the cities give. The room grows as cities level up or villages are taken.
 */
function PopulationCard({ state }: { state: GameState }) {
  const ME = useMe();
  const villagersAll = totalVillagers(state, ME);
  const free = freeVillagers(state, ME);
  const working = villagersAll - free;
  const army = armyCount(state, ME);
  const vCap = villagerCap(state, ME);
  const aCap = armyCap(state, ME);
  const bar = (n: number, cap: number) => (
    <View style={styles.popBar}>
      <View
        style={[
          styles.popFill,
          {
            width: `${Math.round(Math.min(1, cap ? n / cap : 0) * 100)}%`,
            backgroundColor: n >= cap ? theme.danger : theme.ok,
          },
        ]}
      />
    </View>
  );
  return (
    <View style={styles.popCard}>
      <Text style={styles.popLine}>
        👨‍🌾 Kəndli {villagersAll}
        <Text style={styles.popSmall}>/{vCap}</Text>
      </Text>
      {bar(villagersAll, vCap)}
      <Text style={styles.popSub}>
        {working} işləyir · {free} boş
      </Text>
      <Text style={[styles.popLine, { marginTop: 6 }]}>
        ⚔️ Əsgər {army}
        <Text style={styles.popSmall}>/{aCap}</Text>
      </Text>
      {bar(army, aCap)}
    </View>
  );
}

/**
 * Polytopia-style scoreboard: everyone's place, score and city count.
 * Rivals you haven't met yet stay anonymous.
 */
function RankCard({ state }: { state: GameState }) {
  const ME = useMe();
  const [open, setOpen] = useState(false);
  const rows = ranking(state);
  const mine = rows.find((r) => r.id === ME);
  return (
    <Pressable style={[styles.popCard, open && { width: 190 }]} onPress={() => setOpen((v) => !v)}>
      <Text style={styles.popLine}>
        🏆 {mine?.place ?? "-"}
        <Text style={styles.popSmall}>/{rows.length}</Text>
        <Text style={styles.popSub}> · {mine?.score ?? 0} xal</Text>
      </Text>
      {open
        ? rows.map((r) => {
            const pl = state.players.find((p) => p.id === r.id)!;
            // a fallen kingdom's name is no secret any more
            const known = hasMet(state, ME, r.id) || !pl.alive;
            const killer = pl.eliminatedBy ? state.players.find((p) => p.id === pl.eliminatedBy) : undefined;
            const cities = citiesOf(state, r.id).length;
            return (
              <View key={r.id} style={[styles.rankRow, !pl.alive && { opacity: 0.55 }]}>
                <Text style={styles.rankPlace}>{r.place}.</Text>
                <View style={[styles.rankDot, { backgroundColor: known ? pl.color : "#6b6158" }]} />
                <Text
                  style={[styles.rankName, r.id === ME && { color: theme.gold }]}
                  numberOfLines={1}
                >
                  {r.id === ME ? "Sən" : known ? CIVS[pl.civId].short : "❓ Naməlum"}
                  {pl.alive ? "" : " ☠️"}
                </Text>
                <Text style={styles.rankInfo}>
                  {pl.alive
                    ? `🏠${cities} · ${r.score}`
                    : killer
                      ? `🗡 ${killer.id === ME ? "Sən" : CIVS[killer.civId].short}`
                      : "məğlub"}
                </Text>
              </View>
            );
          })
        : null}
      {open ? (
        <Text style={styles.popSub}>
          {state.winMode === "score" && state.scoreLimit ? `Hədəf: ${state.scoreLimit} xal. ` : state.winMode === "conquest" ? "Hədəf: bütün şəhərləri fəth et. " : ""}
          Qarşılaşmadığın xalqların adı gizlidir
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Placeholder while an online game is loading */
const EMPTY: GameState = {
  seed: 0,
  rngState: 0,
  width: 1,
  height: 1,
  tiles: [{ x: 0, y: 0, terrain: "ocean" }],
  cities: {},
  units: {},
  players: [
    {
      id: "p0",
      civId: "europeanHuns",
      name: "",
      color: "#000000",
      isAI: false,
      resources: { food: 0, wood: 0, stone: 0, gold: 0 },
      techs: [],
      rebellion: 0,
      alive: true,
      commandersUsed: 0,
      explored: [0],
      villagers: 0,
    },
  ],
  round: 1,
  maxRounds: 30,
  nextId: 1,
  over: false,
  lastEvents: [],
};

type Selection =
  { kind: "unit"; id: string } | { kind: "tile"; x: number; y: number } | null;

interface Replay {
  frames: Frame[];
  index: number;
  before: GameState;
  after: GameState;
}

/** News everyone hears about, wherever it happens */
const NEWS: GameEvent["kind"][] = ["attack", "capture", "kingDied", "kingReturns", "rebellion", "eliminated", "phase", "war"];

function eventVisible(e: GameEvent, me: string, f: Frame, prev: Frame): boolean {
  if (e.playerId === me) return true;
  if (e.kind === "offer") return e.to === me;
  if (e.kind === "deal") return e.from === me;
  if (NEWS.includes(e.kind) && e.kind !== "phase") return true;
  if (e.kind === "move") {
    const vis = visibleTiles(f.state, me);
    const pv = visibleTiles(prev.state, me);
    const w = f.state.width;
    return vis.has(e.to[1] * w + e.to[0]) || pv.has(e.from[1] * w + e.from[0]);
  }
  return false;
}

/**
 * Keep only the replay steps this player can actually see: rivals' quiet
 * building and research behind the fog used to make the replay crawl for a minute.
 */
function framesFor(frames: Frame[], events: GameEvent[], me: string): Frame[] {
  if (frames.length <= 2) return frames;
  const out: Frame[] = [frames[0]];
  for (let i = 1; i < frames.length - 1; i++) {
    const f = frames[i];
    const from = frames[i - 1].events;
    const evs = events.slice(from, f.events);
    if (evs.some((e) => eventVisible(e, me, f, frames[i - 1]))) out.push(f);
  }
  out.push(frames[frames.length - 1]);
  return out;
}

/** Short notices after a round: fallen kingdoms, wars, answers to my offers */
function roundNotices(s: GameState, me: string): string[] {
  const name = (id?: string) => {
    if (!id) return "?";
    if (id === me) return "Sən";
    const p = s.players.find((pp) => pp.id === id);
    return p ? `${CIVS[p.civId].short} (${CIVS[p.civId].king})` : id;
  };
  const out: string[] = [];
  for (const e of s.lastEvents) {
    if (e.kind === "eliminated")
      out.push(
        e.by
          ? `☠️ ${name(e.playerId)} məğlub oldu — onu ${name(e.by)} öldürdü`
          : `☠️ ${name(e.playerId)} məğlub oldu`,
      );
    if (e.kind === "war" && (e.target === me || e.playerId === me)) out.push(`⚔️ ${name(e.playerId)} ${name(e.target)}-ə müharibə elan etdi`);
    if (e.kind === "deal" && e.from === me)
      out.push(
        e.accepted
          ? `🤝 ${name(e.playerId)} təklifini qəbul etdi${e.treaty === "peace" ? " — sülh bağlandı" : e.treaty === "alliance" ? " — indi müttəfiqsiniz" : ""}`
          : `✋ ${name(e.playerId)} təklifini rədd etdi`,
      );
    if (e.kind === "commander" && e.playerId === me) out.push(`🎖️ Yeni sərkərdə: ${e.name}`);
  }
  return out;
}

type Mode = "ai" | "hotseat" | "online";

function localGame(
  mode: Mode,
  params: Record<string, string | undefined>,
): GameState {
  const humans: CivId[] =
    mode === "hotseat"
      ? (params.civs ?? "").split(",").filter((c): c is CivId => c in CIVS)
      : [
          (params.civ && params.civ in CIVS
            ? params.civ
            : "europeanHuns") as CivId,
        ];
  return newGame({
    seed: params.seed ? Number(params.seed) : undefined,
    size: params.size ? Number(params.size) : 16,
    mapType: (params.mapType as MapType) || undefined,
    winMode: (params.winMode as WinMode) || undefined,
    scoreLimit: params.scoreLimit ? Number(params.scoreLimit) : undefined,
    players: [
      ...humans.map((c, i) => ({
        civId: c,
        isAI: false,
        name: humans.length > 1 ? `Oyunçu ${i + 1}` : "Sən",
      })),
      ...CIV_LIST.filter((c) => !humans.includes(c.id))
        .sort(() => Math.random() - 0.5)
        .slice(0, params.rivals !== undefined ? Number(params.rivals) : 3)
        .map((c) => ({ civId: c.id, isAI: true })),
    ],
  });
}

export default function Game() {
  const params = useLocalSearchParams<{
    mode?: string;
    civ?: string;
    civs?: string;
    seed?: string;
    reveal?: string;
    size?: string;
    rivals?: string;
    id?: string;
    mapType?: string;
    winMode?: string;
    scoreLimit?: string;
  }>();
  const mode: Mode =
    params.mode === "hotseat"
      ? "hotseat"
      : params.mode === "online"
        ? "online"
        : "ai";

  const [game, setGame] = useState<GameState | null>(() =>
    mode === "online" ? null : localGame(mode, params),
  );
  const [ME, setMe] = useState("p0");
  const [orders, setOrders] = useState<Order[]>([]);
  const [sel, setSel] = useState<Selection>(null);
  const [toast, setToast] = useState<string>();
  const [showTech, setShowTech] = useState(false);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [showDip, setShowDip] = useState(false);
  const [unload, setUnload] = useState<{ shipId: string; unitId: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const dipShown = useRef<Set<string>>(new Set());
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // hotseat: whose turn it is to take the phone, and orders collected so far this round
  const [cover, setCover] = useState<string | null>(() =>
    mode === "hotseat" ? "p0" : null,
  );
  const pending = useRef<Record<string, Order[]>>({});
  const roundReplay = useRef<{
    frames: Frame[];
    before: GameState;
    after: GameState;
  } | null>(null);
  const seenReplay = useRef<Set<string>>(new Set());

  // online: what the server told us
  const [online, setOnline] = useState<{
    submitted: boolean;
    waitingFor: string[];
    deadline?: number;
    error?: string;
  } | null>(null);
  const seenRound = useRef(0);
  const [now, setNow] = useState(Date.now());

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(undefined), 2600);
  };
  const notify = useCallback((list: string[]) => {
    if (!list.length) return;
    setNotices(list.slice(0, 4));
    setTimeout(() => setNotices([]), 6000);
  }, []);

  // ---- online: load the fogged view from the server ----
  const loadOnline = useCallback(async () => {
    if (mode !== "online" || !params.id) return;
    try {
      const r = await api.state(params.id, seenRound.current + 1);
      setMe(r.me);
      setGame((old) => {
        // a new round arrived: show what happened
        if (
          r.replay &&
          r.replay.round > seenRound.current &&
          (!old || old.round < r.view.round)
        ) {
          seenRound.current = r.replay.round;
          const frames = framesFor(expandFrames(r.view, r.replay.frames), r.view.lastEvents, r.me);
          setReplay({
            frames,
            index: 0,
            before: r.replay.before,
            after: r.view,
          });
          setOrders([]);
        }
        return r.view;
      });
      setOnline({
        submitted: r.submitted,
        waitingFor: r.waitingFor,
        deadline: r.deadline,
      });
    } catch (e) {
      setOnline((o) => ({
        submitted: o?.submitted ?? false,
        waitingFor: o?.waitingFor ?? [],
        error: (e as Error).message,
      }));
    }
  }, [mode, params.id]);

  useEffect(() => {
    if (mode !== "online") return;
    loadOnline();
    const stop = subscribe((gid) => gid === params.id && loadOnline());
    const poll = setInterval(loadOnline, 15000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      stop();
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [mode, params.id, loadOnline]);

  const base = game ?? EMPTY;
  const preview = useMemo(
    () => (game ? planPreview(game, ME, orders).state : EMPTY),
    [game, ME, orders],
  );
  const shown = replay ? replay.frames[replay.index].state : preview;
  const me = shown.players.find((p) => p.id === ME) ?? EMPTY.players[0];
  const realMe = base.players.find((p) => p.id === ME) ?? EMPTY.players[0];
  const rebel = realMe.rebellion > 0;

  const addOrder = useCallback(
    (o: Order) => {
      if (!game) return;
      if (rebel)
        return flash(
          `${CIVS[realMe.civId].title} həlak olub — imperiya üsyandadır`,
        );
      if (online?.submitted)
        return flash("Əmrlər artıq göndərilib — rəqiblər gözlənilir");
      const next = [...orders, o];
      const err = firstFailText(game, ME, next);
      if (err) return flash(err);
      setOrders(next);
    },
    [orders, game, rebel, realMe.civId, ME, online?.submitted],
  );

  // fog of war from my point of view (preview while planning, frame during replay)
  const fog = useMemo(() => {
    const p = shown.players.find((pp) => pp.id === ME);
    return {
      visible: p ? visibleTiles(shown, ME) : new Set<number>(),
      explored: p?.explored ?? [],
    };
  }, [shown, ME]);
  const canSee = useCallback(
    (x: number, y: number) => fog.visible.has(y * preview.width + x),
    [fog, preview.width],
  );

  const selUnitRaw: Unit | undefined =
    sel?.kind === "unit" ? preview.units[sel.id] : undefined;
  const selUnit =
    selUnitRaw &&
    (selUnitRaw.owner === ME || canSee(selUnitRaw.x, selUnitRaw.y))
      ? selUnitRaw
      : undefined;

  const highlights = useMemo(() => {
    const m = new Map<string, "move" | "attack" | "select">();
    if (replay) return m;
    if (unload) {
      const ship = preview.units[unload.shipId];
      if (ship) {
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const t = tileAt(preview, ship.x + dx, ship.y + dy);
            if (t && (dx || dy) && (isLand(t) || t.road) && !unitAt(preview, t.x, t.y)) m.set(`${t.x},${t.y}`, "move");
          }
        m.set(`${ship.x},${ship.y}`, "select");
      }
      return m;
    }
    if (selUnit && selUnit.owner === ME && !selUnit.fresh) {
      if (!selUnit.moved)
        for (const k of reachable(preview, selUnit).keys()) m.set(k, "move");
      // ships next to a soldier: tap to board
      if (!selUnit.moved && !isNaval(selUnit.type))
        for (const sh of Object.values(preview.units))
          if (sh.owner === ME && isNaval(sh.type) && cargoRoom(sh) > 0 && dist(sh.x, sh.y, selUnit.x, selUnit.y) <= 1) m.set(`${sh.x},${sh.y}`, "move");
      if (!selUnit.attacked) {
        const r = unitStats(preview, selUnit).range;
        for (const e of Object.values(preview.units))
          if (
            e.owner !== ME &&
            relation(preview, ME, e.owner) === "war" &&
            canSee(e.x, e.y) &&
            dist(e.x, e.y, selUnit.x, selUnit.y) <= r
          )
            m.set(`${e.x},${e.y}`, "attack");
      }
      m.set(`${selUnit.x},${selUnit.y}`, "select");
    } else if (sel?.kind === "tile") m.set(`${sel.x},${sel.y}`, "select");
    return m;
  }, [sel, selUnit, preview, replay, canSee, ME, unload]);

  const onTap = useCallback(
    (x: number, y: number) => {
      if (replay || !game) return;
      const seenUnit = unitAt(preview, x, y);
      const target =
        seenUnit && (seenUnit.owner === ME || canSee(x, y))
          ? seenUnit
          : undefined;
      if (!fog.explored[y * preview.width + x])
        return flash("Bu yer hələ kəşf olunmayıb");
      if (unload) {
        const ship = preview.units[unload.shipId];
        setUnload(null);
        if (ship && dist(ship.x, ship.y, x, y) === 1) {
          addOrder({ kind: "disembark", shipId: unload.shipId, unitId: unload.unitId, x, y });
          return;
        }
        return flash("Endirmə ləğv olundu");
      }
      if (selUnit && selUnit.owner === ME && !selUnit.fresh) {
        if (
          target &&
          target.owner === ME &&
          isNaval(target.type) &&
          !isNaval(selUnit.type) &&
          !selUnit.moved &&
          cargoRoom(target) > 0 &&
          dist(target.x, target.y, selUnit.x, selUnit.y) <= 1
        ) {
          addOrder({ kind: "embark", unitId: selUnit.id, shipId: target.id });
          setSel({ kind: "unit", id: target.id });
          return;
        }
        if (target && target.owner !== ME && relation(preview, ME, target.owner) !== "war") {
          setSel({ kind: "unit", id: target.id });
          return flash("Bu xalqla sülh var — hücum üçün əvvəl müharibə elan et (🤝)");
        }
        if (target && target.owner !== ME && !selUnit.attacked) {
          addOrder({ kind: "attack", unitId: selUnit.id, targetId: target.id });
          return;
        }
        if (
          !target &&
          !selUnit.moved &&
          reachable(preview, selUnit).has(`${x},${y}`)
        ) {
          addOrder({ kind: "move", unitId: selUnit.id, x, y });
          return;
        }
      }
      // tapping the selected unit again opens the tile/city under it
      if (target && !(selUnit && selUnit.id === target.id))
        setSel({ kind: "unit", id: target.id });
      else setSel({ kind: "tile", x, y });
    },
    [preview, selUnit, addOrder, replay, canSee, fog, game, ME, unload],
  );

  const showRoundReplay = (pid: string) => {
    const r = roundReplay.current;
    if (!r || seenReplay.current.has(pid)) return;
    seenReplay.current.add(pid);
    setReplay({ frames: framesFor(r.frames, r.after.lastEvents, pid), index: 0, before: r.before, after: r.after });
  };

  // ---- end turn ----
  const endTurn = async () => {
    if (!game || busy) return;
    setSel(null);
    setUnload(null);
    if (mode === "online") {
      try {
        await api.sendOrders(params.id!, game.round, rebel ? [] : orders);
        setOnline((o) => ({
          submitted: true,
          waitingFor: o?.waitingFor ?? [],
          deadline: o?.deadline,
        }));
        setOrders([]);
        loadOnline();
      } catch (e) {
        flash((e as Error).message);
        loadOnline();
      }
      return;
    }
    // local: collect this player's orders, hand over or resolve the round
    pending.current[ME] = rebel ? [] : orders;
    setOrders([]);
    const humans = game.players.filter((p) => !p.isAI && p.alive);
    const next = humans[humans.findIndex((p) => p.id === ME) + 1];
    if (next) {
      setMe(next.id);
      setCover(next.id);
      return;
    }
    // the round is worked out in small steps (one ruler at a time) so the screen never freezes
    const all: Record<string, Order[]> = { ...pending.current };
    const ais = game.players.filter((p) => p.isAI && p.alive);
    const tick = () => new Promise<void>((r) => setTimeout(r, 0));
    for (let i = 0; i < ais.length; i++) {
      setBusy(`Rəqiblər düşünür… ${i + 1}/${ais.length}`);
      await tick();
      all[ais[i].id] = planAI(game, ais[i].id);
    }
    setBusy("Tur hesablanır…");
    await tick();
    pending.current = {};
    const frames: Frame[] = [{ state: game, events: 0 }];
    const after = resolveRound(game, all, frames);
    setBusy(null);
    roundReplay.current = { frames, before: game, after };
    seenReplay.current = new Set();
    setGame(after);
    const first = after.players.find((p) => !p.isAI && p.alive) ?? humans[0];
    setMe(first.id);
    if (mode === "hotseat" && humans.length > 1) setCover(first.id);
    else showRoundReplay(first.id);
  };

  const finishReplay = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setReplay((r) => {
      if (r) setTimeout(() => notify(roundNotices(r.after, ME)), 0);
      return null;
    });
  }, [notify, ME]);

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
    }, 340);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [replay?.after, finishReplay]); // eslint-disable-line react-hooks/exhaustive-deps

  const maxHp = useCallback((u: Unit) => unitStats(shown, u).hp, [shown]);
  const incoming = (preview.diplomacy?.offers ?? []).filter((o) => o.to === ME).length;
  // offers waiting for me: open diplomacy once per round when the board is mine
  useEffect(() => {
    if (!game || replay || cover || game.over) return;
    const k = `${game.round}:${ME}`;
    if (dipShown.current.has(k)) return;
    if ((game.diplomacy?.offers ?? []).some((o) => o.to === ME)) {
      dipShown.current.add(k);
      setShowDip(true);
    }
  }, [game, replay, cover, ME]);

  if (!game) {
    return (
      <SafeAreaView
        style={[
          styles.root,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        {online?.error ? (
          <Text style={styles.toastText}>{online.error}</Text>
        ) : (
          <ActivityIndicator color={theme.gold} />
        )}
      </SafeAreaView>
    );
  }

  const capital =
    citiesOf(game, ME).find((c) => c.isCapital) ?? citiesOf(game, ME)[0];
  const income = playerIncome(preview, me);
  const shownEvents = replay ? replay.after.lastEvents.slice(0, replay.frames[replay.index].events) : [];
  const logLines = replay
    ? shownEvents
        // rivals' quiet actions stay hidden; battles, captures and rulers are news for everyone
        .filter(
          (e) =>
            e.kind !== "phase" &&
            (e.playerId === ME ||
              (e.kind === "offer" && e.to === ME) ||
              (e.kind === "deal" && e.from === ME) ||
              NEWS.includes(e.kind)),
        )
        .slice(-3)
        .map((e) => describeEvent(e, replay.before, replay.after))
    : [];
  // whose part of the round is playing now
  const phaseEv = [...shownEvents].reverse().find((e) => e.kind === "phase" || e.kind === "rebellion");
  const phasePlayer = phaseEv ? replay?.after.players.find((p) => p.id === phaseEv.playerId) : undefined;
  const phaseText = phasePlayer
    ? phasePlayer.id === ME
      ? "Sənin əmrlərin icra olunur"
      : `${CIVS[phasePlayer.civId].short} · ${CIVS[phasePlayer.civId].king} ${phaseEv?.kind === "rebellion" ? "— üsyan davam edir" : "hərəkət edir"}`
    : "Tur başlayır";
  const coverPlayer = cover
    ? game.players.find((p) => p.id === cover)
    : undefined;
  const left = online?.deadline
    ? Math.max(0, Math.round((online.deadline - now) / 1000))
    : undefined;
  const leftText =
    left === undefined
      ? ""
      : left > 3600
        ? ` · ⏳ ${Math.ceil(left / 3600)} saat`
        : ` · ⏳ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const winnerName = game.winner
    ? game.players.find((p) => p.id === game.winner)?.name
    : undefined;

  return (
    <MeCtx.Provider value={ME}>
      <SafeAreaView
        style={styles.root}
        edges={["top", "left", "right", "bottom"]}
      >
        {/* top bar */}
        <View style={styles.top}>
          <Text style={styles.res}>
            {(Object.keys(RES_ICON) as (keyof Resources)[]).map(
              (k) => `${RES_ICON[k]}${me.resources[k]}(+${income[k]}) `,
            )}
          </Text>
          <Text style={styles.round}>
            {mode === "hotseat"
              ? `${me.name} (${CIVS[me.civId].short}) · `
              : ""}
            {game.winMode && game.winMode !== "rounds"
              ? `Tur ${game.round}${game.winMode === "score" && game.scoreLimit ? ` · 🏆 ${score(preview, ME)}/${game.scoreLimit}` : " · 🏰 fəth"}`
              : `Tur ${Math.min(game.round, game.maxRounds)}/${game.maxRounds}`}{" "}
            · 👨‍🌾{" "}
            {totalVillagers(preview, ME)}/{villagerCap(preview, ME)} · ⚔️{" "}
            {armyCount(preview, ME)}/{armyCap(preview, ME)}
            {leftText}
          </Text>
        </View>

        {rebel && !replay ? (
          <View style={styles.rebel}>
            <Text style={styles.rebelText}>
              👑💀 {CIVS[realMe.civId].title} {CIVS[realMe.civId].king} həlak
              oldu! İmperiya üsyandadır: {realMe.rebellion} tur heç nə idarə edə
              bilməzsən, qazanc yoxdur.
            </Text>
          </View>
        ) : null}

        <View style={{ flex: 1 }}>
          <IsoMap
            state={shown}
            maxHp={maxHp}
            highlights={highlights}
            me={ME}
            fog={params.reveal ? undefined : fog}
            onTap={onTap}
            focus={capital ? [capital.x, capital.y] : [0, 0]}
          />
          <View style={styles.leftCol} pointerEvents="box-none">
            <PopulationCard state={shown} />
            <RankCard state={shown} />
          </View>
          {replay ? (
            <View style={styles.phaseWrap} pointerEvents="none">
              <View style={[styles.phase, { borderColor: phasePlayer?.color ?? theme.gold }]}>
                {phasePlayer ? (
                  <View style={[styles.phaseFace, { backgroundColor: phasePlayer.color }]}>
                    <KingPortrait civ={phasePlayer.civId} size={30} />
                  </View>
                ) : null}
                <Text style={styles.phaseText} numberOfLines={2}>
                  {phaseText}
                </Text>
              </View>
            </View>
          ) : null}
          {unload && !replay ? (
            <View style={styles.phaseWrap} pointerEvents="none">
              <View style={[styles.phase, { borderColor: theme.gold }]}>
                <Text style={styles.phaseText}>⚓ Əsgəri endirmək üçün sahildə işarəli xanaya toxun</Text>
              </View>
            </View>
          ) : null}
          {notices.length && !replay ? (
            <Pressable style={styles.notices} onPress={() => setNotices([])}>
              {notices.map((n, i) => (
                <Text key={i} style={styles.noticeText}>
                  {n}
                </Text>
              ))}
            </Pressable>
          ) : null}
          {busy ? (
            <View style={styles.busy}>
              <ActivityIndicator color={theme.gold} />
              <Text style={styles.busyText}>{busy}</Text>
            </View>
          ) : null}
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
              <View style={styles.replayHead}>
                <Text style={styles.panelTitle}>
                  Tur {replay.after.round - 1} nəticəsi
                </Text>
                <Text style={styles.replayCount}>
                  {replay.index + 1}/{replay.frames.length}
                </Text>
              </View>
              <View style={styles.replayBar}>
                <View style={[styles.replayFill, { width: `${Math.round(((replay.index + 1) / replay.frames.length) * 100)}%` }]} />
              </View>
              {logLines.length ? (
                logLines.map((l, i) => (
                  <Text key={i} style={styles.replayLog} numberOfLines={2}>
                    {l}
                  </Text>
                ))
              ) : (
                <Text style={styles.replayLog}>Gözə görünən hadisə yoxdur…</Text>
              )}
              <Pressable style={styles.btnSmall} onPress={finishReplay}>
                <Text style={styles.btnText}>Keç ⏭</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Panel state={preview} sel={sel} addOrder={addOrder} onUnload={(shipId, unitId) => setUnload({ shipId, unitId })} />
              <EmpireStatus state={preview} />
              <View style={styles.actions}>
                <Pressable
                  style={styles.btnSmall}
                  onPress={() => setShowTech(true)}
                >
                  <Text style={styles.btnText}>📜 Araşdırma</Text>
                </Pressable>
                <Pressable style={styles.btnSmall} onPress={() => setShowDip(true)}>
                  <Text style={styles.btnText}>🤝{incoming ? ` ${incoming}` : ""}</Text>
                  {incoming ? <View style={styles.badge} /> : null}
                </Pressable>
                <Pressable
                  style={[styles.btnSmall, !orders.length && styles.disabled]}
                  onPress={() => setOrders(orders.slice(0, -1))}
                >
                  <Text style={styles.btnText}>↩ Geri ({orders.length})</Text>
                </Pressable>
                <Pressable
                  style={[styles.btnEnd, (online?.submitted || !!busy) && styles.disabled]}
                  onPress={endTurn}
                  disabled={!!online?.submitted || !!busy}
                >
                  <Text style={styles.btnEndText}>
                    {mode === "online"
                      ? online?.submitted
                        ? "Göndərildi ✓"
                        : "Göndər ✓"
                      : "Turu bitir ✓"}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>

        <DiplomacyModal
          visible={showDip && !replay && !cover}
          onClose={() => setShowDip(false)}
          state={preview}
          me={ME}
          addOrder={addOrder}
        />

        <TechModal
          visible={showTech}
          onClose={() => setShowTech(false)}
          state={preview}
          addOrder={addOrder}
        />

        <Modal visible={game.over && !replay} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={styles.modal}>
              <Text style={styles.panelTitle}>
                {game.winner === ME
                  ? "🏆 Qələbə! Sən xaqansan!"
                  : game.winners?.includes(ME)
                    ? "🤝 Müttəfiqlərinlə birlikdə qalib gəldin!"
                    : mode === "hotseat" && winnerName
                      ? `🏆 ${winnerName} qalib gəldi!`
                      : "⚔️ Oyun bitdi"}
              </Text>
              <Text style={styles.small}>
                {game.players.filter((p) => p.alive).length <= 1
                  ? "Bütün rəqib şəhərlər fəth olundu."
                  : (game.winners?.length ?? 0) > 1 && game.players.filter((p) => p.alive).length === game.winners!.length
                    ? "Qalan bütün xalqlar müttəfiqdir — birlikdə qələbə."
                    : game.winMode === "score" && game.scoreLimit && game.winner && score(game, game.winner) >= game.scoreLimit
                      ? `${game.scoreLimit} xal limitinə çatıldı.`
                      : "Tur limiti bitdi — ən çox xal qazanan qalibdir."}
              </Text>
              {game.players
                .slice()
                .sort((a, b) => score(game, b.id) - score(game, a.id))
                .map((p) => (
                  <Text key={p.id} style={[styles.log, { color: p.color }]}>
                    {p.name} ({CIVS[p.civId].short}) — {score(game, p.id)} xal{" "}
                    {p.alive ? "" : "☠️"}
                  </Text>
                ))}
              <Pressable
                style={styles.btnEnd}
                onPress={() => router.replace("/")}
              >
                <Text style={styles.btnEndText}>Menyuya qayıt</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
        {online?.submitted && !replay && !game.over ? (
          <View style={styles.waiting}>
            <ActivityIndicator color={theme.gold} />
            <Text style={styles.waitingText}>
              Əmrlərin göndərildi. Gözlənilir:{" "}
              {online.waitingFor.join(", ") || "tur həll olunur…"}
              {leftText}
            </Text>
          </View>
        ) : null}

        <Modal visible={!!coverPlayer && !game.over} animationType="fade">
          {coverPlayer ? (
            <View style={styles.cover}>
              <View
                style={[
                  styles.coverPortrait,
                  { backgroundColor: CIVS[coverPlayer.civId].color },
                ]}
              >
                <KingPortrait civ={coverPlayer.civId} size={160} />
              </View>
              <Text style={styles.coverTitle}>{coverPlayer.name}</Text>
              <Text style={styles.coverSub}>
                {CIVS[coverPlayer.civId].title} {CIVS[coverPlayer.civId].king} ·{" "}
                {CIVS[coverPlayer.civId].short}
              </Text>
              <Text style={styles.coverHint}>
                Telefonu bu oyunçuya ver. Başqaları baxmasın 🙈
              </Text>
              <Pressable
                style={[
                  styles.btnEnd,
                  { marginLeft: 0, paddingHorizontal: 40 },
                ]}
                onPress={() => {
                  setCover(null);
                  showRoundReplay(coverPlayer.id);
                }}
              >
                <Text style={styles.btnEndText}>Hazıram</Text>
              </Pressable>
            </View>
          ) : null}
        </Modal>
      </SafeAreaView>
    </MeCtx.Provider>
  );
}

// ---------------- context panel ----------------

function Panel({
  state,
  sel,
  addOrder,
  onUnload,
}: {
  state: GameState;
  sel: Selection;
  addOrder: (o: Order) => void;
  onUnload: (shipId: string, unitId: string) => void;
}) {
  const ME = useMe();
  const p = state.players.find((pp) => pp.id === ME)!;
  if (!sel)
    return (
      <Text style={styles.hint}>
        Vahidə və ya şəhərə toxun. Xəritəni barmaqla sürüşdür.
      </Text>
    );

  if (sel.kind === "unit") {
    const u = state.units[sel.id];
    if (!u) return <Text style={styles.hint}>Vahid yoxdur</Text>;
    const st = unitStats(state, u);
    const owner = state.players.find((pp) => pp.id === u.owner)!;
    const t = tileAt(state, u.x, u.y)!;
    const city = t.cityId ? state.cities[t.cityId] : undefined;
    const canCapture =
      u.owner === ME && city && city.owner !== ME && !u.attacked;
    return (
      <View style={{ flexDirection: "row", gap: 10 }}>
        {u.type === "king" ? (
          <View style={[styles.portrait, { borderColor: owner.color }]}>
            <KingPortrait civ={owner.civId} size={72} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.panelTitle}>
            {u.name ? `${u.name} · ` : ""}
            {u.type === "ship"
              ? CIVS[owner.civId].shipName
              : u.type === "king"
                ? CIVS[owner.civId].title
                : UNIT_NAMES[u.type]}{" "}
            <Text style={{ color: owner.color }}>({owner.name})</Text>
          </Text>
          <Text style={styles.log}>
            ❤️ {u.hp}/{st.hp} · ⚔️ {st.attack} · 🛡 {st.defense} · 👣 {st.move} ·
            🎯 {st.range}
            {u.owner === ME
              ? u.fresh
                ? " · yeni hazırlanıb"
                : u.moved
                  ? " · hərəkət edib"
                  : " · hazırdır"
              : ""}
          </Text>
          {u.type === "king" ? (
            <Text style={styles.small}>
              {CIVS[owner.civId].title} həlak olsa, 3 tur üsyan olur və heç nə
              idarə edə bilməzsən.
            </Text>
          ) : null}
          {u.type === "commander" ? (
            <Text style={styles.small}>Sərkərdə ölsə, geri qayıtmır.</Text>
          ) : null}
          {isNaval(u.type) ? (
            <View>
              <Text style={styles.small}>
                ⛵ Yük: {u.cargo?.length ?? 0}/{(u.cargo?.length ?? 0) + cargoRoom(u)} əsgər
                {u.owner === ME && cargoRoom(u) > 0 ? " · əsgəri gəminin yanına gətir, seç və gəmiyə toxun" : ""}
              </Text>
              {u.owner === ME ? (
                <View style={styles.row}>
                  {(u.cargo ?? []).map((c) => (
                    <Pressable key={c.id} style={styles.chip} onPress={() => onUnload(u.id, c.id)}>
                      <Text style={styles.chipText}>⬇ {c.name ?? UNIT_NAMES[c.type]} endir</Text>
                      <Text style={styles.chipCost}>❤️ {c.hp}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {u.owner === ME && u.cargo?.length ? (
                <Text style={styles.small}>Gəmini sahilə yaxınlaşdır, sonra əsgəri endir (o, bu tur hərəkət etməyəcək).</Text>
              ) : null}
            </View>
          ) : null}
          {u.owner !== ME ? (
            <Text style={styles.small}>
              {relation(state, ME, u.owner) === "war" ? "⚔️ Müharibədəsiniz" : relation(state, ME, u.owner) === "peace" ? "🕊️ Sülh var — hücum etmək olmaz" : "🤝 Müttəfiqdir"}
            </Text>
          ) : null}
          {city && city.owner === ME ? (
            <Text style={styles.small}>
              Şəhəri açmaq üçün yenidən toxun. Əsgər hazırlamaq üçün şəhər
              xanası boş olmalıdır.
            </Text>
          ) : null}
          {canCapture ? (
            <Pressable
              style={styles.btnSmall}
              onPress={() => addOrder({ kind: "capture", unitId: u.id })}
            >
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
    const vFull = totalVillagers(state, ME) >= villagerCap(state, ME);
    const aFull = armyCount(state, ME) >= armyCap(state, ME);
    const blds = cityBuildings(state, city);
    return (
      <ScrollView style={{ maxHeight: 170 }}>
        <Text style={styles.panelTitle}>
          {city.isCapital ? "🏰 " : "🏠 "}
          {city.name} · səviyyə {city.level} ({city.pop}/{city.level + 1})
        </Text>
        <Text style={styles.small}>
          👥 Bu şəhər {cityRoom(city)} kəndli və {cityRoom(city)} əsgər yeri
          verir (səviyyə {city.level} + 1) · binalar: {blds.length}
          {city.walls ? " · 🧱 divar" : ""}
        </Text>
        <Text style={styles.small}>
          Hər səviyyə +1 kəndli və +1 əsgər yeri verir. Kəndli binalardan az
          olur — hansı binada işləyəcəyini sən seçirsən.
        </Text>
        {freeVillagers(state, ME) > 0 &&
        blds.some((b) => !b.building!.worked) ? (
          <Text style={styles.small}>
            💤 Boş binalar var: binaya toxunub kəndli göndər.
          </Text>
        ) : null}
        <View style={styles.row}>
          <Pressable
            style={[
              styles.chip,
              (vFull || !canAfford(p.resources, VILLAGER_COST)) &&
                styles.disabled,
            ]}
            onPress={() => addOrder({ kind: "trainVillager", cityId: city.id })}
          >
            <Text style={styles.chipText}>👨‍🌾 Kəndli</Text>
            <Text style={styles.chipCost}>{costText(VILLAGER_COST)}</Text>
            <Text style={styles.chipCount}>
              ×{maxTrainable(state, VILLAGER_COST, ME, true)} mümkün
            </Text>
          </Pressable>
          {units.map((ut) => {
            const naval = isNaval(ut);
            const ok =
              (naval ? canTrainShip(state, ME) : !aFull) &&
              canAfford(p.resources, unitCost(p, ut)) &&
              (naval || !unitAt(state, city.x, city.y));
            return (
              <Pressable
                key={ut}
                style={[styles.chip, !ok && styles.disabled]}
                onPress={() =>
                  addOrder({ kind: "train", cityId: city.id, unitType: ut })
                }
              >
                <Text style={styles.chipText}>
                  {ut === "ship" ? CIVS[p.civId].shipName : UNIT_NAMES[ut]}
                </Text>
                <Text style={styles.chipCost}>{costText(unitCost(p, ut))}</Text>
                <Text style={styles.chipCount}>
                  ×{maxTrainable(state, unitCost(p, ut), ME, false, naval)} mümkün
                  {naval ? ` · ⚔️${{ boat: 1, ship: 2, bigShip: 3 }[ut as "boat"] ?? 0}` : ""}
                </Text>
              </Pressable>
            );
          })}
          {buildableHere(state, p, t).map((b) => (
            <Pressable
              key={b}
              style={[
                styles.chip,
                !canAfford(p.resources, buildingCost(p, b)) && styles.disabled,
              ]}
              onPress={() =>
                addOrder({ kind: "build", x: t.x, y: t.y, building: b })
              }
            >
              <Text style={styles.chipText}>{BUILDING_NAMES[b]}</Text>
              <Text style={styles.chipCost}>{costText(buildingCost(p, b))}</Text>
            </Pressable>
          ))}
        </View>
        {vFull || aFull ? (
          <Text style={styles.small}>
            {vFull && aFull
              ? "Kəndli və əsgər limiti doludur"
              : vFull
                ? "Kəndli limiti doludur"
                : "Əsgər limiti doludur"}{" "}
            — şəhərləri böyüt və ya kənd tut.
          </Text>
        ) : null}
        {units.some(isNaval) ? (
          <Text style={styles.small}>
            ⛵ Gəmilər əsgər limitinə daxil deyil: hər liman 1 gəmi yeri verir ({navyCount(state, ME)}/{navyCap(state, ME)}). Kiçik qayıq 1, döyüş gəmisi 2, böyük gəmi 3 əsgər daşıyır.
          </Text>
        ) : null}
        {!aFull && unitAt(state, city.x, city.y) ? (
          <Text style={styles.small}>
            ⚠️ Şəhər xanasında vahid dayanır — yeni əsgər üçün əvvəl onu çıxar
            (kəndli hazırlamaq olar).
          </Text>
        ) : null}
      </ScrollView>
    );
  }
  if (city) {
    const owner = state.players.find((pp) => pp.id === city.owner);
    return (
      <Text style={styles.hint}>
        {city.owner
          ? `${city.name} (${owner?.name}) · səviyyə ${city.level}`
          : `${city.name} — boş kənd. Əsgəri bura apar, növbəti tur "Tut" bas.`}
      </Text>
    );
  }
  const opts = buildableHere(state, p, t);
  const names: Record<string, string> = {
    field: "Çöl",
    forest: "Meşə",
    mountain: "Dağ",
    water: "Dayaz su",
    ocean: "Okean",
  };
  const resNames: Record<string, string> = {
    fruit: "meyvə",
    animal: "heyvan",
    fish: "balıq",
    gold: "qızıl damarı",
  };
  const b = t.building;
  const workCity = t.ownerCity ? state.cities[t.ownerCity] : undefined;
  const producing = b && isWorkplace(b.type);
  const level = b?.level ?? 1;
  const yieldText = b
    ? costText(buildingYield(p, b.type, level)).replace("pulsuz", "")
    : "";
  const upCost = producing && t.owner === ME ? upgradeCost(p, t) : undefined;
  const upWhy = producing && t.owner === ME ? upgradeBlocker(p, t) : undefined;
  const nextYield =
    producing && level < MAX_BUILDING_LEVEL
      ? costText(buildingYield(p, b!.type, level + 1)).replace("pulsuz", "")
      : "";
  return (
    <View>
      <Text style={styles.panelTitle}>
        {names[t.terrain]}
        {t.building
          ? ` · ${BUILDING_NAMES[t.building.type]}${producing ? ` ${"★".repeat(level)}` : ""}${t.building.growIn ? ` (${t.building.growIn} tura yetişir)` : ""}`
          : ""}
        {t.road ? " · yol" : ""}
      </Text>
      {t.resource && !b ? (
        <Text style={styles.small}>
          Burada {resNames[t.resource]} var. Qazanc üçün bina tik və ora kəndli
          göndər.
        </Text>
      ) : null}
      {producing && t.owner === ME && workCity ? (
        <View>
          <Text style={styles.small}>
            {b!.worked
              ? `👨‍🌾 Kəndli işləyir: hər tur +${yieldText}`
              : `💤 Kəndli yoxdur — heç nə vermir (kəndli ilə: +${yieldText})`}
            {b!.growIn ? ` · ${b!.growIn} tura yetişir` : ""}
          </Text>
          <Text style={styles.small}>
            İmperiyada boş kəndli: {freeVillagers(state, ME)}/
            {totalVillagers(state, ME)}
          </Text>
          <Pressable
            style={styles.btnSmall}
            onPress={() =>
              addOrder({ kind: "assign", x: t.x, y: t.y, on: !b!.worked })
            }
          >
            <Text style={styles.btnText}>
              {b!.worked ? "↩ Kəndlini geri çağır" : "👨‍🌾 Kəndli göndər"}
            </Text>
          </Pressable>
          {level < MAX_BUILDING_LEVEL ? (
            upWhy ? (
              <Text style={styles.small}>
                ⏫ {level + 1}-ci səviyyə (+{nextYield}):{" "}
                {ALL_TECHS[LEVEL_TECH[b!.type as Workplace][level - 1]]?.name}{" "}
                araşdırması lazımdır
              </Text>
            ) : (
              <Pressable
                style={[
                  styles.btnSmall,
                  upCost && !canAfford(p.resources, upCost) && styles.disabled,
                ]}
                onPress={() => addOrder({ kind: "upgrade", x: t.x, y: t.y })}
              >
                <Text style={styles.btnText}>
                  ⏫ {level + 1}-ci səviyyə: hər tur +{nextYield} ·{" "}
                  {upCost ? costText(upCost) : ""}
                </Text>
              </Pressable>
            )
          ) : (
            <Text style={styles.small}>⭐ Ən yüksək səviyyə</Text>
          )}
        </View>
      ) : null}
      {t.owner !== ME ? (
        <Text style={styles.small}>Bu torpaq sənin deyil.</Text>
      ) : null}
      {t.owner === ME && !opts.length && !b && !t.cityId ? (
        <Text style={styles.small}>
          {t.terrain === "water"
            ? "Liman (gəmi yeri) üçün Balıqçılıq, gəmi üçün Gəmiçilik araşdırması lazımdır."
            : "Burada tikmək üçün araşdırma lazımdır."}
        </Text>
      ) : null}
      {b?.type === "port" ? (
        <Text style={styles.small}>
          ⚓ Liman: bu şəhərdə döyüş gəmisi hazırlamaq olar (Gəmiçilik
          lazımdır).
        </Text>
      ) : null}
      <View style={styles.row}>
        {opts.map((b) => (
          <Pressable
            key={b}
            style={[
              styles.chip,
              !canAfford(p.resources, buildingCost(p, b)) && styles.disabled,
            ]}
            onPress={() =>
              addOrder({ kind: "build", x: t.x, y: t.y, building: b })
            }
          >
            <Text style={styles.chipText}>{BUILDING_NAMES[b]}</Text>
            <Text style={styles.chipCost}>{costText(buildingCost(p, b))}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ---------------- research ----------------

function TechModal({
  visible,
  onClose,
  state,
  addOrder,
}: {
  visible: boolean;
  onClose: () => void;
  state: GameState;
  addOrder: (o: Order) => void;
}) {
  const ME = useMe();
  const p = state.players.find((pp) => pp.id === ME)!;
  const tree = techTreeFor(p.civId);
  const avail = availableTechs(p);
  const cities = citiesOf(state, ME).length;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalBg}>
        <View style={[styles.modal, { height: "88%" }]}>
          <Text style={styles.panelTitle}>
            📜 Araşdırma · 🪙 {p.resources.gold}
          </Text>
          <TechTree
            tree={tree}
            civ={p.civId}
            known={p.techs}
            available={avail}
            gold={p.resources.gold}
            cost={(t) => techCost(ALL_TECHS[t.id], cities, p.civId, p.techs)}
            onResearch={(t) => addOrder({ kind: "research", techId: t.id })}
          />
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
  waiting: {
    position: "absolute",
    left: 12,
    right: 12,
    top: 110,
    backgroundColor: "rgba(27,20,16,0.9)",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  waitingText: { color: theme.text, flex: 1, fontWeight: "700" },
  cover: {
    flex: 1,
    backgroundColor: theme.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  coverPortrait: {
    width: 170,
    height: 170,
    borderRadius: 85,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  coverTitle: { color: theme.gold, fontSize: 28, fontWeight: "900" },
  coverSub: { color: theme.text, fontSize: 15 },
  coverHint: { color: theme.dim, textAlign: "center", marginVertical: 12 },
  portrait: {
    width: 78,
    height: 78,
    borderRadius: 12,
    borderWidth: 3,
    backgroundColor: "#fdf6e3",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  top: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: theme.panel,
  },
  res: { color: theme.text, fontSize: 13, fontWeight: "600" },
  round: { color: theme.dim, fontSize: 12, marginTop: 2 },
  rebel: { backgroundColor: theme.danger, padding: 8 },
  rebelText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  toast: {
    position: "absolute",
    top: 96,
    left: 24,
    right: 24,
    alignItems: "center",
    backgroundColor: "rgba(20,14,10,0.94)",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(232,182,76,0.6)",
  },
  toastText: { color: "#fff", fontSize: 14, fontWeight: "700", textAlign: "center", lineHeight: 19 },
  phaseWrap: { position: "absolute", top: 10, left: 128, right: 58, alignItems: "center" },
  phase: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(20,14,10,0.92)",
    borderRadius: 22,
    borderWidth: 2,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 14,
    maxWidth: "100%",
  },
  phaseFace: { width: 32, height: 32, borderRadius: 16, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  phaseText: { color: "#fff", fontWeight: "800", fontSize: 13, lineHeight: 17, flexShrink: 1 },
  notices: {
    position: "absolute",
    bottom: 10,
    left: 12,
    right: 12,
    backgroundColor: "rgba(20,14,10,0.94)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(232,182,76,0.6)",
    padding: 10,
    gap: 4,
  },
  noticeText: { color: theme.text, fontSize: 13, fontWeight: "700", lineHeight: 18 },
  busy: {
    position: "absolute",
    alignSelf: "center",
    top: "40%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(20,14,10,0.92)",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  busyText: { color: theme.text, fontWeight: "800", fontSize: 14 },
  replayHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  replayCount: { color: theme.dim, fontSize: 12, fontWeight: "700" },
  replayBar: { height: 4, borderRadius: 2, backgroundColor: theme.panel2, overflow: "hidden", marginBottom: 6 },
  replayFill: { height: 4, backgroundColor: theme.gold },
  replayLog: { color: theme.text, fontSize: 13, lineHeight: 18, marginVertical: 1 },
  badge: { position: "absolute", top: 4, right: 4, width: 8, height: 8, borderRadius: 4, backgroundColor: theme.danger },
  bottom: {
    backgroundColor: theme.panel,
    padding: 10,
    paddingBottom: 12,
    minHeight: 150,
  },
  panelTitle: {
    color: theme.gold,
    fontWeight: "800",
    fontSize: 15,
    marginBottom: 4,
  },
  hint: { color: theme.dim, marginBottom: 6 },
  small: { color: theme.dim, fontSize: 11, marginVertical: 2 },
  log: { color: theme.text, fontSize: 12, marginVertical: 1 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  chip: {
    backgroundColor: theme.panel2,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  chipText: { color: theme.text, fontSize: 12, fontWeight: "700" },
  leftCol: { position: "absolute", left: 8, top: 8, gap: 6, alignItems: "flex-start" },
  rankRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  rankPlace: { color: theme.dim, fontSize: 11, fontWeight: "800", width: 16 },
  rankDot: { width: 8, height: 8, borderRadius: 4 },
  rankName: { color: theme.text, fontSize: 11, fontWeight: "700", flex: 1 },
  rankInfo: { color: theme.dim, fontSize: 10 },
  popCard: {
    width: 112,
    backgroundColor: "rgba(27,20,16,0.82)",
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(232,182,76,0.4)",
  },
  popTitle: { color: theme.dim, fontSize: 11, fontWeight: "700" },
  popBig: { color: theme.gold, fontSize: 22, fontWeight: "900" },
  popSmall: { color: theme.dim, fontSize: 14, fontWeight: "700" },
  popBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.panel2,
    marginVertical: 4,
    overflow: "hidden",
  },
  popFill: { height: 6, borderRadius: 3 },
  popLine: { color: theme.text, fontSize: 11, fontWeight: "700", marginTop: 2 },
  popSub: { color: theme.dim, fontSize: 10 },
  chipCount: { color: theme.gold, fontSize: 10, fontWeight: "800" },
  status: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 12,
    rowGap: 2,
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: theme.panel2,
  },
  statusText: { color: theme.dim, fontSize: 12 },
  statusStrong: { color: theme.gold, fontWeight: "800" },
  chipCost: { color: theme.dim, fontSize: 11 },
  disabled: { opacity: 0.4 },
  actions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
    alignItems: "center",
  },
  btnSmall: {
    backgroundColor: theme.panel2,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginTop: 6,
    alignSelf: "flex-start",
  },
  btnText: { color: theme.text, fontWeight: "700", fontSize: 13 },
  btnEnd: {
    backgroundColor: theme.gold,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginLeft: "auto",
    marginTop: 6,
    alignItems: "center",
  },
  btnEndText: { color: theme.bg, fontWeight: "900", fontSize: 14 },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    padding: 16,
  },
  modal: { backgroundColor: theme.panel, borderRadius: 14, padding: 16 },
  branch: { color: theme.text, fontWeight: "800", marginBottom: 4 },
  tech: {
    backgroundColor: theme.panel2,
    borderRadius: 8,
    padding: 8,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: "transparent",
  },
});
