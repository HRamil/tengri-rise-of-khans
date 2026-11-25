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
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/IText";
import { SafeAreaView } from "react-native-safe-area-context";

import { DiplomacyModal } from "@/components/DiplomacyModal";
import { Sheet } from "@/components/Sheet";
import { ordinalAz, t, t as tr, useLang } from "@/i18n";
import { validRuler } from "@/game/rulers";
import { buildingName, kingOf, civShort, civTitle, engineText, playerName, setMessageState, techNameById, unitName } from "@/i18n/data";
import { IsoMap } from "@/components/IsoMap";
import { KingPortrait } from "@/components/KingPortrait";
import { TechTree } from "@/components/TechTree";
import { fonts, theme } from "@/components/theme";
import { planAI } from "@/game/ai";
import { CIV_LIST, CIVS } from "@/game/civs";
import { describeEvent } from "@/game/describe";
import { relation } from "@/game/diplomacy";
import { DIFFICULTIES, distinctColors, newGame } from "@/game/mapgen";
import { planOneMore, planPreview } from "@/game/preview";
import {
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
  upgradeBlockerInfo,
  upgradeCost,
  portLevel,
  PORT_LEVEL_TECH,
  SHIP_UPGRADE,
  shipUpgradeInfo,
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
  mappedTiles,
  intelTiles,
  isFlammable,
  raidTargets,
  buildingHp,
  buildingMaxHp,
  repairCost,
  PEARL_GOLD,
  isCoast,
  connectedToCapital,
  ROAD_LINK_GOLD,
} from "@/game/rules";
import { ALL_TECHS, techCost, techTreeFor } from "@/game/techs";
import { refloatShips, resolveRound, turnOrder, type Frame } from "@/game/turn";
import { framesFor } from "@/game/replay";
import { expandFrames } from "@/game/view";
import { api, getItem, setItem, subscribe } from "@/net/api";
import { anchorSound, attackSound, sayReady } from "@/audio/sound";
import { clearLocal, loadLocal, saveLocal } from "@/game/save";
import { Icon, type IconName } from "@/components/Icon";
import { MarketPanel } from "@/components/MarketPanel";
import { SoundSheet } from "@/components/SoundSheet";
import { OrderDraw, TurnOrderRail, TurnOrderSheet } from "@/components/TurnOrder";
import { ensureTurnOrder } from "@/game/order";
import { BuildingHpBar, RaidButtons } from "@/components/RaidChoices";
import type { City, CivId, Difficulty, GameState, MapType, Order, Resources, Tile, Unit, WinMode } from "@/game/types";

/** The player whose eyes we look through (changes between players in hotseat) */
const MeCtx = createContext("p0");
const useMe = () => useContext(MeCtx);
const RES_ICON_NAME: Record<keyof Resources, IconName> = { food: "food", wood: "wood", stone: "stone", gold: "gold" };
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
        👨‍🌾 {villagersAll}
        <Text style={styles.popSmall}>/{vCap}</Text>
      </Text>
      {bar(villagersAll, vCap)}
      <Text style={styles.popSub}>
        {t("{w} işləyir · {f} boş", { w: working, f: free })}
      </Text>
      <Text style={[styles.popLine, { marginTop: 6 }]}>
        ⚔️ {army}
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
function RankCard({ state, room }: { state: GameState; room: number }) {
  const ME = useMe();
  const [open, setOpen] = useState(false);
  const rows = ranking(state);
  const mine = rows.find((r) => r.id === ME);
  return (
    <Pressable style={[styles.popCard, open && { width: 190 }]} onPress={() => setOpen((v) => !v)}>
      <Text style={styles.popLine}>
        🏆 {mine?.place ?? "-"}
        <Text style={styles.popSmall}>/{rows.length}</Text>
      </Text>
      <Text style={styles.popSub}>{t("{n} xal", { n: mine?.score ?? 0 })}</Text>
      {open ? (
        // with many states the list scrolls inside the map instead of running off the screen
        <ScrollView style={{ maxHeight: Math.max(120, room) }} nestedScrollEnabled showsVerticalScrollIndicator>
        {rows.map((r) => {
            const pl = state.players.find((p) => p.id === r.id)!;
            // a fallen kingdom's name is no secret any more
            const known = hasMet(state, ME, r.id) || !pl.alive;
            const killer = pl.eliminatedBy ? state.players.find((p) => p.id === pl.eliminatedBy) : undefined;
            const cities = citiesOf(state, r.id).length;
            return (
              <View key={r.id} style={[styles.rankRow, !pl.alive && { opacity: 0.55 }]}>
                <Text style={styles.rankPlace}>{r.place}.</Text>
                <View style={[styles.rankDot, { backgroundColor: known ? pl.color : "#5a6088" }]} />
                <Text
                  style={[styles.rankName, r.id === ME && { color: theme.gold }]}
                  numberOfLines={1}
                >
                  {r.id === ME ? t("Sən") : known ? civShort(pl.civId) : t("❓ Naməlum")}
                  {pl.alive ? "" : " ☠️"}
                </Text>
                <Text style={styles.rankInfo}>
                  {pl.alive
                    ? `🏠${cities} · ${r.score}`
                    : killer
                      ? `🗡 ${killer.id === ME ? t("Sən") : civShort(killer.civId)}`
                      : t("məğlub")}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      ) : null}
      {open ? (
        <Text style={styles.popSub}>
          {state.winMode === "score" && state.scoreLimit ? t("Hədəf: {n} xal.", { n: state.scoreLimit }) + " " : state.winMode === "conquest" ? t("Hədəf: bütün şəhərləri fəth et.") + " " : ""}
          {state.difficulty && state.players.some((p) => p.isAI) ? t("Çətinlik: {name}", { name: t(DIFFICULTIES.find((d) => d.id === state.difficulty)?.name ?? "Normal") }) + ". " : ""}
          {t("Qarşılaşmadığın xalqların adı gizlidir")}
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
  /** indices of the events this player could see */
  seen: Set<number>;
}

/** Short notices after a round: fallen kingdoms, wars, answers to my offers */
function roundNotices(s: GameState, me: string): string[] {
  const name = (id?: string) => {
    if (!id) return "?";
    if (id === me) return t("Sən");
    const p = s.players.find((pp) => pp.id === id);
    return p ? `${civShort(p.civId)} (${kingOf(p)})` : id;
  };
  const out: string[] = [];
  for (const e of s.lastEvents) {
    if (e.kind === "eliminated")
      out.push(
        e.by
          ? "☠️ " + t("{a} məğlub oldu — onu {b} öldürdü", { a: name(e.playerId), b: name(e.by) })
          : "☠️ " + t("{a} məğlub oldu", { a: name(e.playerId) }),
      );
    if (e.kind === "war" && (e.target === me || e.playerId === me)) out.push("⚔️ " + t("{a} → {b}: müharibə elan olundu", { a: name(e.playerId), b: name(e.target) }));
    if (e.kind === "deal" && e.from === me)
      out.push(
        e.accepted
          ? "🤝 " + t("{a} təklifini qəbul etdi", { a: name(e.playerId) }) + (e.treaty === "peace" ? " — " + t("sülh bağlandı") : e.treaty === "alliance" ? " — " + t("indi müttəfiqsiniz") : "")
          : "✋ " + t("{a} təklifini rədd etdi", { a: name(e.playerId) }),
      );
    if (e.kind === "raid" && e.tileOwner === me && (e.destroyed || e.target === "villager"))
      out.push(
        e.target === "villager"
          ? "🗡️ " + t("{a} kəndlini öldürdü ({b})", { a: name(e.playerId), b: buildingName(e.building) })
          : (isFlammable(e.building) ? "🔥 " : "💥 ") + t("{a} binanı dağıtdı: {b}", { a: name(e.playerId), b: buildingName(e.building) }),
      );
    if (e.kind === "commander" && e.playerId === me) {
      const civ = s.players.find((pp) => pp.id === me)?.civId;
      out.push("🎖️ " + t("Yeni sərkərdə: {name}", { name: unitName("commander", civ) }));
    }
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
  // chosen rulers: "ruler" for one player, "rulers" (same order as "civs") on one phone
  const rulers = (mode === "hotseat" ? params.rulers ?? "" : params.ruler ?? "").split(",").map(validRuler);
  return newGame({
    seed: params.seed ? Number(params.seed) : undefined,
    size: params.size ? Number(params.size) : 16,
    mapType: (params.mapType as MapType) || undefined,
    winMode: (params.winMode as WinMode) || undefined,
    scoreLimit: params.scoreLimit ? Number(params.scoreLimit) : undefined,
    difficulty: (params.difficulty as Difficulty) || undefined,
    players: [
      ...humans.map((c, i) => ({
        civId: c,
        isAI: false,
        ruler: rulers[i],
        name: humans.length > 1 ? `Oyunçu ${i + 1}` : "Sən", // shown translated by playerName()
      })),
      ...CIV_LIST.filter((c) => !humans.includes(c.id))
        .sort(() => Math.random() - 0.5)
        .slice(0, params.rivals !== undefined ? Number(params.rivals) : 3)
        .map((c) => ({ civId: c.id, isAI: true })),
    ],
  });
}

export default function Game() {
  useLang();
  const params = useLocalSearchParams<{
    mode?: string;
    civ?: string;
    civs?: string;
    /** the chosen ruler (0-2); "rulers" = one per civ in "civs" */
    ruler?: string;
    rulers?: string;
    seed?: string;
    reveal?: string;
    size?: string;
    rivals?: string;
    id?: string;
    mapType?: string;
    winMode?: string;
    scoreLimit?: string;
    difficulty?: string;
    /** continue the saved offline game */
    resume?: string;
  }>();
  const mode: Mode =
    params.mode === "hotseat"
      ? "hotseat"
      : params.mode === "online"
        ? "online"
        : "ai";

  const resume = mode !== "online" && params.resume === "1";
  const [game, setGame] = useState<GameState | null>(() =>
    mode === "online" || resume ? null : localGame(mode, params),
  );
  const [ME, setMe] = useState("p0");
  const [orders, setOrders] = useState<Order[]>([]);
  const [sel, setSel] = useState<Selection>(null);
  const [toast, setToast] = useState<string>();
  const [showTech, setShowTech] = useState(false);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [showDip, setShowDip] = useState(false);
  const [unload, setUnload] = useState<{ shipId: string; unitId: string } | null>(null);
  /** an archer picked an enemy building: choose what to shoot */
  const [raidPick, setRaidPick] = useState<{ unitId: string; x: number; y: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  /** in-game settings (sound) */
  const [showSound, setShowSound] = useState(false);
  /** the full turn order list */
  const [showOrder, setShowOrder] = useState(false);
  /** the opening draw for the turn order: a new local game shows it at once, online games once per game */
  const [lot, setLot] = useState(() => mode !== "online" && !resume);
  /** height of the map area, so the order panel folds on small screens */
  const [mapH, setMapH] = useState(400);
  /** "{name} left" notices the player closed */
  const [awayClosed, setAwayClosed] = useState<string[]>([]);
  const dipShown = useRef<Set<string>>(new Set());
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // hotseat: whose turn it is to take the phone, and orders collected so far this round
  const [cover, setCover] = useState<string | null>(() =>
    mode === "hotseat" ? "p0" : null,
  );
  const pending = useRef<Record<string, Order[]>>({});

  // offline games: pick up the saved one, and keep saving as the game goes on
  const [loaded, setLoaded] = useState(!resume);
  useEffect(() => {
    if (!resume) return;
    loadLocal().then((sv) => {
      if (!sv) return router.replace("/");
      pending.current = sv.pending ?? {};
      setMe(sv.me);
      setOrders(sv.orders ?? []);
      if (sv.mode === "hotseat") setCover(sv.me);
      refloatShips(sv.game);
      distinctColors(sv.game.players);
      ensureTurnOrder(sv.game);
      setGame(sv.game);
      setLoaded(true);
    });
  }, [resume]);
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
    /** people who seem to have left (their seat can go to the computer) */
    away?: string[];
  } | null>(null);
  const lotChecked = useRef(false);
  const seenRound = useRef(0);
  const lastView = useRef("");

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
      // polls usually bring the same board back: keep the old object so nothing is redrawn
      const sig = JSON.stringify(r.view);
      const same = sig === lastView.current;
      lastView.current = sig;
      setGame((old) => {
        if (same && old) return old;
        // a new round arrived: show what happened
        if (
          r.replay &&
          r.replay.round > seenRound.current &&
          (!old || old.round < r.view.round)
        ) {
          seenRound.current = r.replay.round;
          const fs = framesFor(expandFrames(r.view, r.replay.frames), r.view.lastEvents, r.me);
          setReplay({
            frames: fs.frames,
            seen: fs.seen,
            index: 0,
            before: r.replay.before,
            after: r.view,
          });
          setOrders([]);
        }
        return r.view;
      });
      const away = r.away ?? [];
      setOnline((o) =>
        o && !o.error && o.submitted === r.submitted && o.deadline === r.deadline && o.waitingFor.join("|") === r.waitingFor.join("|") && (o.away ?? []).join("|") === away.join("|")
          ? o
          : { submitted: r.submitted, waitingFor: r.waitingFor, deadline: r.deadline, away },
      );
      // the opening draw: once per online game, in its first round
      if (!lotChecked.current) {
        lotChecked.current = true;
        const k = `tengri_lot_${params.id}`;
        if (r.view.round === 1 && r.view.turnDraw && !(await getItem(k))) {
          setLot(true);
          setItem(k, "1");
        }
      }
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
    const stop = subscribe(
      (gid) => gid === params.id && loadOnline(),
      undefined,
      (n) => {
        if (n.id !== params.id) return;
        flash(n.bot ? t("{name} xalqını artıq kompüter idarə edir", { name: n.name }) : t("{name} idarəni geri aldı", { name: n.name }));
        loadOnline();
      },
    );
    const poll = setInterval(loadOnline, 15000);
    return () => {
      stop();
      clearInterval(poll);
    };
  }, [mode, params.id, loadOnline]);

  const base = game ?? EMPTY;
  // the board after my planned orders; a new order is added on top of the last one (no full replay per tap)
  const [planned, setPlanned] = useState<{ game: GameState; orders: Order[]; me: string; state: GameState } | null>(null);
  const preview = useMemo(
    () =>
      !game
        ? EMPTY
        : planned && planned.game === game && planned.orders === orders && planned.me === ME
          ? planned.state
          : planPreview(game, ME, orders).state,
    [game, ME, orders, planned],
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
          t("{title} həlak olub — imperiya üsyandadır", { title: civTitle(realMe.civId) }),
        );
      if (online?.submitted)
        return flash(t("Əmrlər artıq göndərilib — rəqiblər gözlənilir"));
      const next = [...orders, o];
      const r = planOneMore(preview, ME, o);
      if (r.fail) return flash(engineText(r.fail.text, r.fail.params));
      setPlanned({ game, orders: next, me: ME, state: r.state });
      setOrders(next);
      if (o.kind === "attack" || o.kind === "raid") {
        const u = preview.units[o.unitId];
        if (u) attackSound(u.type, unitStats(preview, u).range);
      }
      // a ship that reaches a pearl bed drops anchor
      if (o.kind === "move") {
        const u = preview.units[o.unitId];
        const to = tileAt(preview, o.x, o.y);
        if (u && isNaval(u.type) && to?.resource === "pearl" && !isCoast(preview, to)) anchorSound();
      }
    },
    [orders, game, rebel, realMe.civId, ME, online?.submitted, preview],
  );

  // fog of war from my point of view (preview while planning, frame during replay)
  const fog = useMemo(() => {
    const p = shown.players.find((pp) => pp.id === ME);
    // Böyük xəritə: rival land kept up to date without its units (and counted as explored at once);
    // eye marks on tiles seen only through spies
    const mapped = p ? mappedTiles(shown, ME) : new Set<number>();
    let explored = p?.explored ?? [];
    if (mapped.size) {
      explored = [...explored];
      for (const i of mapped) explored[i] = 1;
    }
    return {
      visible: p ? visibleTiles(shown, ME) : new Set<number>(),
      explored,
      mapped,
      intel: p ? intelTiles(shown, ME) : new Set<number>(),
    };
  }, [shown, ME]);
  // Fog memory: tiles and cities out of sight look the way this player last saw them
  // (a rival's new farm or a captured town far away stays unknown until you go and look).
  const memory = useRef(new Map<string, { tiles: Map<number, Tile>; cities: Map<string, City> }>());
  const display = useMemo(() => {
    if (params.reveal) return shown;
    let mem = memory.current.get(ME);
    if (!mem) memory.current.set(ME, (mem = { tiles: new Map(), cities: new Map() }));
    const w = shown.width;
    const known = (i: number) => fog.visible.has(i) || fog.mapped.has(i);
    for (const i of fog.visible) mem.tiles.set(i, shown.tiles[i]);
    for (const i of fog.mapped) mem.tiles.set(i, shown.tiles[i]);
    for (const c of Object.values(shown.cities)) if (known(c.y * w + c.x)) mem.cities.set(c.id, c);
    let changed = false;
    const tiles = shown.tiles.map((t, i) => {
      if (known(i)) return t;
      const old = mem!.tiles.get(i);
      if (old && old !== t) changed = true;
      return old ?? t;
    });
    const cities: Record<string, City> = {};
    for (const [id, c] of Object.entries(shown.cities)) {
      const seen = known(c.y * w + c.x);
      const old = mem.cities.get(id);
      if (!seen && old && old !== c) changed = true;
      cities[id] = seen ? c : (old ?? c);
    }
    return changed ? { ...shown, tiles, cities } : shown;
  }, [shown, fog, ME, params.reveal]);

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
        // archers and siege can also shoot enemy buildings and the villagers in them
        if (r >= 2)
          for (let yy = selUnit.y - r; yy <= selUnit.y + r; yy++)
            for (let xx = selUnit.x - r; xx <= selUnit.x + r; xx++)
              if (canSee(xx, yy) && raidTargets(preview, selUnit, xx, yy).length) m.set(`${xx},${yy}`, "attack");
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
        return flash(t("Bu yer hələ kəşf olunmayıb"));
      if (unload) {
        const ship = preview.units[unload.shipId];
        setUnload(null);
        if (ship && dist(ship.x, ship.y, x, y) === 1) {
          addOrder({ kind: "disembark", shipId: unload.shipId, unitId: unload.unitId, x, y });
          return;
        }
        return flash(t("Endirmə ləğv olundu"));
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
          return flash(t("Bu xalqla sülh var — hücum üçün əvvəl müharibə elan et (🤝)"));
        }
        if (target && target.owner !== ME && !selUnit.attacked) {
          addOrder({ kind: "attack", unitId: selUnit.id, targetId: target.id });
          return;
        }
        // an enemy building in an archer's range: ask what to shoot (the villager or the building)
        if (
          !target &&
          !selUnit.attacked &&
          unitStats(preview, selUnit).range >= 2 &&
          canSee(x, y) &&
          raidTargets(preview, selUnit, x, y).length
        ) {
          setRaidPick({ unitId: selUnit.id, x, y });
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
      if (target && !(selUnit && selUnit.id === target.id)) {
        setSel({ kind: "unit", id: target.id });
        // idle soldiers answer; the ruler gives orders, he does not take them.
        // A soldier already carrying out an order this round (or just trained) stays quiet,
        // so the player can tell by ear who is still free.
        if (
          target.owner === ME &&
          target.type !== "king" &&
          !target.fresh &&
          !orders.some((o) => "unitId" in o && o.unitId === target.id)
        )
          sayReady();
      } else setSel({ kind: "tile", x, y });
    },
    [preview, selUnit, addOrder, replay, canSee, fog, game, ME, unload, setRaidPick, orders],
  );

  const showRoundReplay = (pid: string) => {
    const r = roundReplay.current;
    if (!r || seenReplay.current.has(pid)) return;
    seenReplay.current.add(pid);
    const fs = framesFor(r.frames, r.after.lastEvents, pid);
    setReplay({ frames: fs.frames, seen: fs.seen, index: 0, before: r.before, after: r.after });
  };

  // ---- take an online turn back (pressed "Göndər" by mistake) ----
  const unsend = async () => {
    if (!game || busy) return;
    try {
      const r = await api.withdrawOrders(params.id!, game.round);
      setOrders(r.orders ?? []);
      setOnline((o) => (o ? { ...o, submitted: false } : o));
      flash(t("Əmrlər geri alındı — dəyişib yenidən göndər"));
    } catch (e) {
      flash(t((e as Error).message));
    }
    loadOnline();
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
        flash(t((e as Error).message));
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
      setBusy(t("Rəqiblər düşünür… {i}/{n}", { i: i + 1, n: ais.length }));
      await tick();
      all[ais[i].id] = planAI(game, ais[i].id);
    }
    setBusy(t("Tur hesablanır…"));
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

  // save the offline game a moment after each change (orders, turns, rounds)
  useEffect(() => {
    if (mode === "online" || !game || !loaded) return;
    if (game.over) {
      clearLocal();
      return;
    }
    const id = setTimeout(() => {
      saveLocal({ mode, game, me: ME, orders, pending: pending.current });
    }, 600);
    return () => clearTimeout(id);
  }, [mode, game, ME, orders, loaded]);

  // the replay plays the sound of each fight the player can see
  const heard = useRef(0);
  useEffect(() => {
    if (!replay) {
      heard.current = 0;
      return;
    }
    const upTo = replay.frames[replay.index].events;
    const evs = replay.after.lastEvents;
    for (let i = heard.current; i < upTo; i++) {
      const e = evs[i];
      if (!replay.seen.has(i) || (e.kind !== "attack" && e.kind !== "raid")) continue;
      const st = replay.frames[Math.max(0, replay.index - 1)].state;
      const u = st.units[e.unitId] ?? replay.before.units[e.unitId];
      if (u) attackSound(u.type, unitStats(st, u).range, 0.8);
      break; // one sound per step, or they pile up
    }
    heard.current = upTo;
  }, [replay]);

  const maxHp = useCallback((u: Unit) => unitStats(shown, u).hp, [shown]);
  setMessageState(shown);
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
  // only what happened in this player's sight (and their own actions)
  const seenEvents = replay ? shownEvents.filter((_, i) => replay.seen.has(i)) : [];
  const logLines = replay ? seenEvents.slice(-3).map((e) => describeEvent(e, replay.before, replay.after)) : [];
  // whose visible action is playing now (rivals out of sight are never named)
  const lastSeen = seenEvents[seenEvents.length - 1];
  const phaseEv = lastSeen ? ({ kind: lastSeen.playerId === ME ? "phase" : lastSeen.kind, playerId: lastSeen.playerId } as const) : undefined;
  const phasePlayer = phaseEv ? replay?.after.players.find((p) => p.id === phaseEv.playerId) : undefined;
  const phaseText = phasePlayer
    ? phasePlayer.id === ME
      ? t("Sənin əmrlərin icra olunur")
      : `${civShort(phasePlayer.civId)} · ${kingOf(phasePlayer)} ${phaseEv?.kind === "rebellion" ? "— " + t("üsyan davam edir") : t("hərəkət edir")}`
    : t("Tur başlayır");
  const coverPlayer = cover
    ? game.players.find((p) => p.id === cover)
    : undefined;
  const winnerName = game.winner
    ? game.players.find((p) => p.id === game.winner)?.name
    : undefined;
  // the order panel's gold frame: who acts now in the replay, who holds the phone (hotseat), else who acts first
  const orderCurrent = replay ? phasePlayer?.id : mode === "hotseat" ? ME : turnOrder(game)[0]?.id;
  // online: the computer plays my empire / someone else seems to have left
  const botMe = mode === "online" && realMe.controlledBy === "bot";
  const awayPlayer = (online?.away ?? [])
    .filter((id) => !awayClosed.includes(id))
    .map((id) => game.players.find((p) => p.id === id))
    .find((p) => !!p && p.alive && p.controlledBy !== "bot");
  const handToBot = async (pid: string) => {
    try {
      await api.replaceWithBot(params.id!, pid);
      setAwayClosed((l) => [...l, pid]);
      loadOnline();
    } catch (e) {
      flash(t((e as Error).message));
    }
  };
  const takeBack = async () => {
    try {
      await api.takeBack(params.id!);
      loadOnline();
    } catch (e) {
      flash(t((e as Error).message));
    }
  };

  return (
    <MeCtx.Provider value={ME}>
      <SafeAreaView
        style={styles.root}
        edges={["top", "left", "right", "bottom"]}
      >
        {/* top bar: resources, then the round and the goal */}
        <View style={styles.top}>
          <View style={styles.resRow}>
            {(Object.keys(RES_ICON) as (keyof Resources)[]).map((k) => (
              <View key={k} style={styles.resChip}>
                <Icon name={RES_ICON_NAME[k]} size={22} />
                <Text style={styles.resVal}>{me.resources[k]}</Text>
                <Text style={styles.resInc}>+{income[k]}</Text>
              </View>
            ))}
          </View>
          <View style={styles.metaRow}>
            {mode === "hotseat" ? (
              <Text style={[styles.metaText, { color: me.color }]} numberOfLines={1}>
                {playerName(me)}
              </Text>
            ) : null}
            <View style={styles.metaChip}>
              <Icon name="hourglass" size={14} />
              <Text style={styles.metaText}>
                {game.winMode && game.winMode !== "rounds"
                  ? t("Tur {n}", { n: game.round })
                  : t("Tur {n}", { n: `${Math.min(game.round, game.maxRounds)}/${game.maxRounds}` })}
                <Countdown deadline={online?.deadline} />
              </Text>
            </View>
            {game.winMode === "score" && game.scoreLimit ? (
              <View style={styles.metaChip}>
                <Icon name="trophy" size={14} />
                <Text style={styles.metaText}>
                  {score(preview, ME)}
                  <Text style={styles.metaDim}>/{game.scoreLimit}</Text>
                </Text>
              </View>
            ) : game.winMode === "conquest" ? (
              <View style={styles.metaChip}>
                <Icon name="castle" size={14} />
                <Text style={styles.metaText}>{t("fəth")}</Text>
              </View>
            ) : null}
            <Pressable style={styles.gear} onPress={() => setShowSound(true)} hitSlop={8} accessibilityLabel={t("Ayarlar")}>
              <Icon name="g-gear" size={18} color={theme.text} />
            </Pressable>
          </View>
        </View>

        {rebel && !replay ? (
          <View style={styles.rebel}>
            <Text style={styles.rebelText}>
              👑💀 {t("{title} {king} həlak oldu! İmperiya üsyandadır: {n} tur heç nə idarə edə bilməzsən, qazanc yoxdur.", { title: civTitle(realMe.civId), king: kingOf(realMe), n: realMe.rebellion })}
            </Text>
          </View>
        ) : null}

        <View style={{ flex: 1 }} onLayout={(e) => setMapH(e.nativeEvent.layout.height)}>
          <IsoMap
            state={display}
            maxHp={maxHp}
            highlights={highlights}
            me={ME}
            fog={params.reveal ? undefined : fog}
            onTap={onTap}
            focus={capital ? [capital.x, capital.y] : [0, 0]}
          />
          <View style={styles.leftCol} pointerEvents="box-none">
            <PopulationCard state={shown} />
            <RankCard state={shown} room={mapH - 190} />
          </View>
          <TurnOrderRail state={shown} current={replay ? orderCurrent : undefined} me={ME} onPress={() => setShowOrder(true)} />
          {botMe && !replay ? (
            <View style={styles.awayWrap}>
              <View style={styles.awayCard}>
                <Text style={styles.awayText}>🤖 {t("Xalqını indi kompüter idarə edir.")}</Text>
                <Pressable style={styles.awayBtn} onPress={takeBack}>
                  <Text style={styles.awayBtnText}>{t("İdarəni geri al")}</Text>
                </Pressable>
              </View>
            </View>
          ) : awayPlayer && !replay && !game.over ? (
            <View style={styles.awayWrap}>
              <View style={styles.awayCard}>
                <View style={styles.awayHead}>
                  <Text style={[styles.awayText, { flex: 1 }]}>🚪 {t("{name} oyundan çıxıb", { name: playerName(awayPlayer) })}</Text>
                  <Pressable onPress={() => setAwayClosed((l) => [...l, awayPlayer.id])} hitSlop={10} accessibilityLabel={t("Bağla")}>
                    <Icon name="g-close" size={16} color={theme.dim} />
                  </Pressable>
                </View>
                <Pressable style={styles.awayBtn} onPress={() => handToBot(awayPlayer.id)}>
                  <Text style={styles.awayBtnText}>{t("Yerini kompüterə ver")}</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
          {replay ? (
            <View style={styles.phaseWrap} pointerEvents="none">
              <View style={[styles.phase, { borderColor: phasePlayer?.color ?? theme.gold }]}>
                {phasePlayer ? (
                  <View style={[styles.phaseFace, { backgroundColor: phasePlayer.color }]}>
                    <KingPortrait civ={phasePlayer.civId} ruler={phasePlayer.ruler} size={30} />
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
                <Text style={styles.phaseText}>⚓ {t("Əsgəri endirmək üçün sahildə işarəli xanaya toxun")}</Text>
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
                  {t("Tur {n} nəticəsi", { n: replay.after.round - 1 })}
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
                <Text style={styles.replayLog}>{t("Gözə görünən hadisə yoxdur…")}</Text>
              )}
              <Pressable style={styles.btnSmall} onPress={finishReplay}>
                <Text style={styles.btnText}>{t("Keç")}</Text>
                <Icon name="g-next" size={16} color={theme.text} />
              </Pressable>
            </View>
          ) : (
            <>
              <Panel state={replay ? preview : display} sel={sel} addOrder={addOrder} onUnload={(shipId, unitId) => setUnload({ shipId, unitId })} />
              <View style={styles.actions}>
                <Pressable style={styles.actBtn} onPress={() => setShowTech(true)} accessibilityLabel={t("Araşdırma")}>
                  <Icon name="book" size={24} />
                  <Text style={styles.actText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{t("Araşdırma")}</Text>
                </Pressable>
                <Pressable style={styles.actBtn} onPress={() => setShowDip(true)} accessibilityLabel={t("Diplomatiya")}>
                  <Icon name="ferman" size={24} />
                  <Text style={styles.actText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{t("Diplomatiya")}</Text>
                  {incoming ? (
                    <View style={styles.dipCount}>
                      <Text style={styles.dipCountText}>{incoming}</Text>
                    </View>
                  ) : null}
                </Pressable>
                <Pressable
                  style={[styles.actBtn, !orders.length && styles.disabled]}
                  onPress={() => setOrders(orders.slice(0, -1))}
                  disabled={!orders.length}
                  accessibilityLabel={t("Geri")}
                >
                  <Icon name="g-undo" size={22} color={theme.text} />
                  <Text style={styles.actText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                    {t("Geri")}
                    {orders.length ? ` · ${orders.length}` : ""}
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.btnEnd, (online?.submitted || !!busy || botMe) && styles.disabled]}
                  onPress={endTurn}
                  disabled={!!online?.submitted || !!busy || botMe}
                >
                  <Text style={styles.btnEndText} numberOfLines={2}>
                    {mode === "online" ? (online?.submitted ? t("Göndərildi") : t("Göndər")) : t("Turu bitir")}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>

        {(() => {
          const ru = raidPick ? preview.units[raidPick.unitId] : undefined;
          const rt = raidPick ? tileAt(preview, raidPick.x, raidPick.y) : undefined;
          const canWalk = !!ru && !ru.moved && !!raidPick && reachable(preview, ru).has(`${raidPick.x},${raidPick.y}`);
          return (
            <Sheet visible={!!ru && !!rt?.building && !replay} onClose={() => setRaidPick(null)} animation="fade">
              {ru && rt?.building && raidPick ? (
                <View style={styles.raidBox}>
                  <Text style={styles.panelTitle}>
                    🎯 {buildingName(rt.building.type)}
                    {rt.owner ? (
                      <Text style={{ color: preview.players.find((pp) => pp.id === rt.owner)?.color }}>
                        {" "}· {playerName(preview.players.find((pp) => pp.id === rt.owner)!)}
                      </Text>
                    ) : null}
                  </Text>
                  <Text style={styles.small}>
                    {rt.building.worked ? "👨‍🌾 " + t("Burada kəndli işləyir") : "💤 " + t("Burada kəndli yoxdur")}
                  </Text>
                  <RaidButtons
                    state={preview}
                    unit={ru}
                    x={raidPick.x}
                    y={raidPick.y}
                    onOrder={(o) => {
                      setRaidPick(null);
                      addOrder(o);
                    }}
                  />
                  <View style={styles.row}>
                    {canWalk ? (
                      <Pressable
                        style={styles.btnSmall}
                        onPress={() => {
                          setRaidPick(null);
                          addOrder({ kind: "move", unitId: ru.id, x: raidPick.x, y: raidPick.y });
                        }}
                      >
                        <Text style={styles.btnText}>👣 {t("Ora get")}</Text>
                      </Pressable>
                    ) : null}
                    <Pressable style={styles.btnSmall} onPress={() => setRaidPick(null)}>
                      <Text style={styles.btnText}>{t("Bağla")}</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </Sheet>
          );
        })()}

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

        <Sheet visible={game.over && !replay} animation="fade">
          <View>
            <View style={styles.modal}>
              <Text style={styles.panelTitle}>
                {game.winner === ME
                  ? "🏆 " + t("Qələbə! Sən xaqansan!")
                  : game.winners?.includes(ME)
                    ? "🤝 " + t("Müttəfiqlərinlə birlikdə qalib gəldin!")
                    : mode === "hotseat" && winnerName
                      ? "🏆 " + t("{name} qalib gəldi!", { name: winnerName })
                      : "⚔️ " + t("Oyun bitdi")}
              </Text>
              <Text style={styles.small}>
                {game.players.filter((p) => p.alive).length <= 1
                  ? t("Bütün rəqib şəhərlər fəth olundu.")
                  : (game.winners?.length ?? 0) > 1 && game.players.filter((p) => p.alive).length === game.winners!.length
                    ? t("Qalan bütün xalqlar müttəfiqdir — birlikdə qələbə.")
                    : game.winMode === "score" && game.scoreLimit && game.winner && score(game, game.winner) >= game.scoreLimit
                      ? t("{n} xal limitinə çatıldı.", { n: game.scoreLimit })
                      : t("Tur limiti bitdi — ən çox xal qazanan qalibdir.")}
              </Text>
              {game.players
                .slice()
                .sort((a, b) => score(game, b.id) - score(game, a.id))
                .map((p) => (
                  <Text key={p.id} style={[styles.log, { color: p.color }]}>
                    {playerName(p)} ({civShort(p.civId)}) — {t("{n} xal", { n: score(game, p.id) })}{" "}
                    {p.alive ? "" : "☠️"}
                  </Text>
                ))}
              <Pressable
                style={styles.btnEnd}
                onPress={() => router.replace("/")}
              >
                <Text style={styles.btnEndText}>{t("Menyuya qayıt")}</Text>
              </Pressable>
            </View>
          </View>
        </Sheet>
        {online?.submitted && !replay && !game.over ? (
          <View style={styles.waiting}>
            <ActivityIndicator color={theme.gold} />
            <Text style={styles.waitingText}>
              {t("Əmrlərin göndərildi. Gözlənilir:")}{" "}
              {online.waitingFor.join(", ") || t("tur həll olunur…")}
              <Countdown deadline={online?.deadline} />
            </Text>
            <Pressable style={styles.unsend} onPress={unsend} hitSlop={6}>
              <Text style={styles.unsendText}>↩ {t("Geri al")}</Text>
            </Pressable>
          </View>
        ) : null}

        <SoundSheet visible={showSound} onClose={() => setShowSound(false)} online={mode === "online"} />
        <TurnOrderSheet
          visible={showOrder}
          onClose={() => setShowOrder(false)}
          state={shown}
          current={orderCurrent}
          me={ME}
          waiting={mode === "online" ? online?.waitingFor : undefined}
        />
        {lot && !game.over ? <OrderDraw state={game} me={mode === "hotseat" ? "" : ME} onDone={() => setLot(false)} /> : null}

        <Sheet visible={!!coverPlayer && !game.over && !lot} animation="fade" full>
          {coverPlayer ? (
            <View style={styles.cover}>
              <View
                style={[
                  styles.coverPortrait,
                  { backgroundColor: coverPlayer.color },
                ]}
              >
                <KingPortrait civ={coverPlayer.civId} ruler={coverPlayer.ruler} size={160} />
              </View>
              <Text style={styles.coverTitle}>{playerName(coverPlayer)}</Text>
              <Text style={styles.coverSub}>
                {civTitle(coverPlayer.civId)} {kingOf(coverPlayer)} ·{" "}
                {civShort(coverPlayer.civId)}
              </Text>
              <Text style={styles.coverHint}>
                {t("Telefonu bu oyunçuya ver. Başqaları baxmasın")} 🙈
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
                <Text style={styles.btnEndText}>{t("Hazıram")}</Text>
              </Pressable>
            </View>
          ) : null}
        </Sheet>
      </SafeAreaView>
    </MeCtx.Provider>
  );
}

// ---------------- context panel ----------------

/** "Gəmini böyüt": a boat becomes a war ship, a war ship a big ship, in its own port */
function ShipUpgradeRow({ state, u, addOrder }: { state: GameState; u: Unit; addOrder: (o: Order) => void }) {
  const info = shipUpgradeInfo(state, u);
  const p = state.players.find((pp) => pp.id === u.owner)!;
  if ("text" in info) {
    return (
      <Text style={styles.small}>
        ⏫ {tr("Gəmini böyüt")}: {info.params?.tech ? tr(info.text, { tech: techNameById(info.params.tech.replace("@tech:", "")) }) : tr(info.text, info.params)}
      </Text>
    );
  }
  const busy = u.moved || u.attacked;
  return (
    <Pressable
      style={[styles.btnSmall, { alignSelf: "flex-start" }, (busy || !canAfford(p.resources, info.cost)) && styles.disabled]}
      onPress={() => addOrder({ kind: "upgradeShip", unitId: u.id })}
    >
      <Text style={styles.btnText}>
        ⏫ {tr("Gəmini böyüt")} → {unitName(info.to)} · {costText(info.cost)}
      </Text>
    </Pressable>
  );
}

/** A port: its level (Körpü / Liman / Tərsanə), ship places, and the next level */
function PortRow({ state, t, addOrder }: { state: GameState; t: Tile; addOrder: (o: Order) => void }) {
  const ME = useMe();
  const lvl = portLevel(t);
  const names = [tr("Körpü"), tr("Liman"), tr("Tərsanə")];
  const mine = t.owner === ME;
  const p = state.players.find((pp) => pp.id === ME)!;
  const cost = mine ? upgradeCost(p, t) : undefined;
  const why = mine ? upgradeBlockerInfo(p, t) : undefined;
  return (
    <View>
      <Text style={styles.small}>
        ⚓ {names[lvl - 1]} · {tr("{n} gəmi yeri", { n: lvl })}
        {t.building?.hp !== undefined ? " · " + tr("zədələnib — gəmi qurmaq olmur") : ""}
      </Text>
      {mine && lvl < MAX_BUILDING_LEVEL ? (
        why ? (
          <Text style={styles.small}>
            ⏫ {names[lvl]}: {tr("{tech} araşdırması lazımdır", { tech: techNameById(PORT_LEVEL_TECH[lvl - 1]) })}
          </Text>
        ) : (
          <Pressable style={[styles.btnSmall, cost && !canAfford(p.resources, cost) && styles.disabled]} onPress={() => addOrder({ kind: "upgrade", x: t.x, y: t.y })}>
            <Text style={styles.btnText}>
              ⏫ {names[lvl]} · {cost ? costText(cost) : ""}
            </Text>
          </Pressable>
        )
      ) : null}
    </View>
  );
}

/** "Dağıt" asks first: the building goes and its city loses growth (1 per level) */
function DemolishButton({ state, t, addOrder }: { state: GameState; t: Tile; addOrder: (o: Order) => void }) {
  const [ask, setAsk] = useState(false);
  const b = t.building!;
  const c = t.ownerCity ? state.cities[t.ownerCity] : undefined;
  if (!ask)
    return (
      <Pressable style={[styles.btnSmall, { alignSelf: "flex-start", marginTop: 4, backgroundColor: theme.danger }]} onPress={() => setAsk(true)}>
        <Text style={[styles.btnText, { color: theme.text }]}>🔨 {tr("Dağıt")}</Text>
      </Pressable>
    );
  return (
    <View style={{ marginTop: 6, padding: 8, borderRadius: 10, borderWidth: 1, borderColor: theme.danger }}>
      <Text style={[styles.panelTitle, { color: "#ff8a80" }]}>{tr("Əminsən?")}</Text>
      <Text style={styles.small}>
        {tr("{b} dağıdılacaq.", { b: buildingName(b.type) })}
        {c ? " " + tr("{city} şəhəri −{n} inkişaf itirəcək.", { city: c.name, n: b.level ?? 1 }) : ""}
      </Text>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
        <Pressable style={styles.btnSmall} onPress={() => setAsk(false)}>
          <Text style={styles.btnText}>{tr("Ləğv et")}</Text>
        </Pressable>
        <Pressable
          style={[styles.btnSmall, { backgroundColor: theme.danger }]}
          onPress={() => {
            setAsk(false);
            addOrder({ kind: "demolish", x: t.x, y: t.y });
          }}
        >
          <Text style={[styles.btnText, { color: theme.text }]}>🔨 {tr("Bəli, dağıt")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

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
        {tr("Vahidə və ya şəhərə toxun. Xəritəni barmaqla sürüşdür.")}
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
            <KingPortrait civ={owner.civId} ruler={owner.ruler} size={72} />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text style={styles.panelTitle}>
            {u.name ? `${u.name} · ` : ""}
            {u.type === "king" ? civTitle(owner.civId) : unitName(u.type, owner.civId)}{" "}
            <Text style={{ color: owner.color }}>({playerName(owner)})</Text>
          </Text>
          <Text style={styles.log}>
            ❤️ {u.hp}/{st.hp} · ⚔️ {st.attack} · 🛡 {st.defense} · 👣 {st.move} ·
            🎯 {st.range}
            {u.owner === ME
              ? u.fresh
                ? " · " + tr("yeni hazırlanıb")
                : u.moved
                  ? " · " + tr("hərəkət edib")
                  : " · " + tr("hazırdır")
              : ""}
          </Text>
          {u.type === "king" ? (
            <Text style={styles.small}>
              {tr("{title} həlak olsa, 3 tur üsyan olur və heç nə idarə edə bilməzsən.", { title: civTitle(owner.civId) })}
            </Text>
          ) : null}
          {u.type === "commander" ? (
            <Text style={styles.small}>{tr("Sərkərdə ölsə, geri qayıtmır.")}</Text>
          ) : null}
          {isNaval(u.type) ? (
            <View>
              <Text style={styles.small}>
                ⛵ {tr("Yük: {a}/{b} əsgər", { a: u.cargo?.length ?? 0, b: (u.cargo?.length ?? 0) + cargoRoom(u) })}
                {u.owner === ME && cargoRoom(u) > 0 ? " · " + tr("əsgəri gəminin yanına gətir, seç və gəmiyə toxun") : ""}
              </Text>
              {u.owner === ME ? (
                <View style={styles.row}>
                  {(u.cargo ?? []).map((c) => (
                    <Pressable key={c.id} style={styles.chip} onPress={() => onUnload(u.id, c.id)}>
                      <Text style={styles.chipText}>⬇ {tr("{name} endir", { name: c.name ?? unitName(c.type, owner.civId) })}</Text>
                      <Text style={styles.chipCost}>❤️ {c.hp}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {u.owner === ME && u.cargo?.length ? (
                <Text style={styles.small}>{tr("Gəmini sahilə yaxınlaşdır, sonra əsgəri endir (o, bu tur hərəkət etməyəcək).")}</Text>
              ) : null}
              {u.owner === ME && SHIP_UPGRADE[u.type] ? <ShipUpgradeRow state={state} u={u} addOrder={addOrder} /> : null}
            </View>
          ) : null}
          {u.owner !== ME ? (
            <Text style={styles.small}>
              {relation(state, ME, u.owner) === "war" ? "⚔️ " + tr("Müharibədəsiniz") : relation(state, ME, u.owner) === "peace" ? "🕊️ " + tr("Sülh var — hücum etmək olmaz") : "🤝 " + tr("Müttəfiqdir")}
            </Text>
          ) : null}
          {city && city.owner === ME ? (
            <Text style={styles.small}>
              {tr("Şəhəri açmaq üçün yenidən toxun. Əsgər hazırlamaq üçün şəhər xanası boş olmalıdır.")}
            </Text>
          ) : null}
          {isNaval(u.type) && tileAt(state, u.x, u.y)?.resource === "pearl" && !isCoast(state, tileAt(state, u.x, u.y)!) ? (
            <Text style={[styles.small, { color: theme.gold }]}>
              🪙 {tr("Mirvari yığır: hər tur +{g} qızıl. Burada qaldıqca qazanır.", { g: PEARL_GOLD })}
            </Text>
          ) : null}
          {u.owner === ME ? <RaidButtons state={state} unit={u} x={u.x} y={u.y} onOrder={addOrder} /> : null}
          {canCapture ? (
            <Pressable
              style={styles.btnSmall}
              onPress={() => addOrder({ kind: "capture", unitId: u.id })}
            >
              <Text style={styles.btnText}>🏳️ {tr("{city} tut", { city: city!.name })}</Text>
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
          {city.name} · {tr("səviyyə {n}", { n: city.level })} ({city.pop}/{city.level + 1})
        </Text>
        <Text style={styles.small}>
          👥 {tr("Bu şəhər {n} kəndli və {n} əsgər yeri verir (səviyyə {lvl} + 1) · binalar: {b}", { n: cityRoom(city), lvl: city.level, b: blds.length })}
          {city.walls ? " · 🧱 " + tr("divar") : ""}
        </Text>
        <Text style={styles.small}>
          {tr("Hər səviyyə +1 kəndli və +1 əsgər yeri verir. Kəndli binalardan az olur — hansı binada işləyəcəyini sən seçirsən.")}
        </Text>
        {city.owner === ME && !city.isCapital ? (
          <Text style={[styles.small, connectedToCapital(state, city) && { color: theme.gold }]}>
            {connectedToCapital(state, city)
              ? "🔗 " + tr("Paytaxta yolla bağlıdır: hər tur +{g} qızıl", { g: ROAD_LINK_GOLD })
              : tr("Paytaxta yol çək: bağlı şəhər hər tur +{g} qızıl verir", { g: ROAD_LINK_GOLD })}
          </Text>
        ) : null}
        {freeVillagers(state, ME) > 0 &&
        blds.some((b) => !b.building!.worked) ? (
          <Text style={styles.small}>
            💤 {tr("Boş binalar var: binaya toxunub kəndli göndər.")}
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
            <Text style={styles.chipText}>👨‍🌾 {tr("Kəndli")}</Text>
            <Text style={styles.chipCost}>{costText(VILLAGER_COST)}</Text>
            <Text style={styles.chipCount}>
              ×{maxTrainable(state, VILLAGER_COST, ME, true)} {tr("mümkün")}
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
                  {unitName(ut, p.civId)}
                </Text>
                <Text style={styles.chipCost}>{costText(unitCost(p, ut))}</Text>
                <Text style={styles.chipCount}>
                  ×{maxTrainable(state, unitCost(p, ut), ME, false, naval)} {tr("mümkün")}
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
              <Text style={styles.chipText}>{buildingName(b)}</Text>
              <Text style={styles.chipCost}>{costText(buildingCost(p, b))}</Text>
            </Pressable>
          ))}
        </View>
        {vFull || aFull ? (
          <Text style={styles.small}>
            {vFull && aFull
              ? tr("Kəndli və əsgər limiti doludur")
              : vFull
                ? tr("Kəndli limiti doludur")
                : tr("Əsgər limiti doludur")}{" "}
            — {tr("şəhərləri böyüt və ya kənd tut.")}
          </Text>
        ) : null}
        {units.some(isNaval) ? (
          <Text style={styles.small}>
            ⛵ {tr("Gəmilər əsgər limitinə daxil deyil: hər liman 1 gəmi yeri verir ({a}/{b}). Kiçik qayıq 1, döyüş gəmisi 2, böyük gəmi 3 əsgər daşıyır.", { a: navyCount(state, ME), b: navyCap(state, ME) })}
          </Text>
        ) : null}
        {!aFull && unitAt(state, city.x, city.y) ? (
          <Text style={styles.small}>
            ⚠️ {tr("Şəhər xanasında vahid dayanır — yeni əsgər üçün əvvəl onu çıxar (kəndli hazırlamaq olar).")}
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
          ? `${city.name} (${owner ? playerName(owner) : ""}) · ${tr("səviyyə {n}", { n: city.level })}`
          : `${city.name} — ${tr('boş kənd. Əsgəri bura apar, növbəti tur "Tut" bas.')}`}
      </Text>
    );
  }
  const opts = buildableHere(state, p, t);
  const names: Record<string, string> = {
    field: tr("Çöl"),
    forest: tr("Meşə"),
    mountain: tr("Dağ"),
    water: tr("Dayaz su"),
    ocean: tr("Okean"),
  };
  const resNames: Record<string, string> = {
    fruit: tr("meyvə"),
    animal: tr("heyvan"),
    fish: tr("balıq"),
    gold: tr("qızıl damarı"),
    pearl: tr("mirvari"),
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
          ? ` · ${buildingName(t.building.type)}${producing ? ` · ${tr("səviyyə {n}", { n: level })}` : ""}${t.building.growIn ? ` (${tr("{n} tura yetişir", { n: t.building.growIn })})` : ""}`
          : ""}
        {t.road ? " · yol" : ""}
      </Text>
      {producing && b!.hp !== undefined ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
          <Text style={styles.small}>
            ❤️ {buildingHp(b!)}/{buildingMaxHp(b!)}
          </Text>
          <BuildingHpBar hp={buildingHp(b!)} max={buildingMaxHp(b!)} width={80} />
          <Text style={styles.small}>{t.owner === ME ? tr("düşmən vurub — hər tur +2 bərpa olur") : tr("zədələnib")}</Text>
        </View>
      ) : null}
      {producing && b!.hp !== undefined && t.owner === ME ? (
        <Pressable style={[styles.btnSmall, { alignSelf: "flex-start", marginTop: 4 }]} onPress={() => addOrder({ kind: "repair", x: t.x, y: t.y })}>
          <Text style={styles.btnText}>
            🔨 {tr("Təmir et")} · {costText(repairCost(b!)!)}
          </Text>
        </Pressable>
      ) : null}
      {b && t.owner === ME ? <DemolishButton state={state} t={t} addOrder={addOrder} /> : null}
      {t.resource === "pearl" ? (
        <Text style={styles.small}>
          🪙 {tr("Mirvari yatağı: gəmin burada dayandıqca hər tur +{g} qızıl. Düşmən gəmisi gəlib tuta bilər.", { g: PEARL_GOLD })}
        </Text>
      ) : t.resource && !b ? (
        <Text style={styles.small}>
          {tr("Burada {res} var. Qazanc üçün bina tik və ora kəndli göndər.", { res: resNames[t.resource] })}
        </Text>
      ) : null}
      {producing && t.owner === ME && workCity ? (
        <View>
          <Text style={styles.small}>
            {b!.worked
              ? "👨‍🌾 " + tr("Kəndli işləyir: hər tur +{y}", { y: yieldText })
              : "💤 " + tr("Kəndli yoxdur — heç nə vermir (kəndli ilə: +{y})", { y: yieldText })}
            {b!.growIn ? " · " + tr("{n} tura yetişir", { n: b!.growIn }) : ""}
          </Text>
          <Text style={styles.small}>
            {tr("İmperiyada boş kəndli:")} {freeVillagers(state, ME)}/
            {totalVillagers(state, ME)}
          </Text>
          <Pressable
            style={styles.btnSmall}
            onPress={() =>
              addOrder({ kind: "assign", x: t.x, y: t.y, on: !b!.worked })
            }
          >
            <Text style={styles.btnText}>
              {b!.worked ? "↩ " + tr("Kəndlini geri çağır") : "👨‍🌾 " + tr("Kəndli göndər")}
            </Text>
          </Pressable>
          {level < MAX_BUILDING_LEVEL ? (
            upWhy ? (
              <Text style={styles.small}>
                ⏫ {tr("{ord} səviyyə", { ord: ordinalAz(level + 1), n: level + 1 })} (+{nextYield}):{" "}
                {tr("{tech} araşdırması lazımdır", { tech: techNameById(LEVEL_TECH[b!.type as Workplace][level - 1]) })}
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
                  ⏫ {tr("{ord} səviyyə", { ord: ordinalAz(level + 1), n: level + 1 })}: {tr("hər tur +{y}", { y: nextYield })} ·{" "}
                  {upCost ? costText(upCost) : ""}
                </Text>
              </Pressable>
            )
          ) : (
            <Text style={styles.small}>⭐ {tr("Ən yüksək səviyyə")}</Text>
          )}
        </View>
      ) : null}
      {t.owner !== ME ? (
        <Text style={styles.small}>{tr("Bu torpaq sənin deyil.")}</Text>
      ) : null}
      {t.owner === ME && !opts.length && !b && !t.cityId ? (
        <Text style={styles.small}>
          {t.terrain === "water"
            ? tr("Liman (gəmi yeri) üçün Balıqçılıq, gəmi üçün Gəmiçilik araşdırması lazımdır.")
            : tr("Burada tikmək üçün araşdırma lazımdır.")}
        </Text>
      ) : null}
      {b?.type === "port" ? <PortRow state={state} t={t} addOrder={addOrder} /> : null}
      {b?.type === "market" && t.owner === ME ? <MarketPanel state={state} me={ME} tile={t} onOrder={addOrder} /> : null}
      {b?.type === "port" ? (
        <Text style={styles.small}>
          ⚓ {tr("Liman: bu şəhərdə gəmi hazırlamaq olar (Balıqçılıq — qayıq, Gəmiçilik — döyüş gəmisi).")}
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
            <Text style={styles.chipText}>{buildingName(b)}</Text>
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
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ flex: 1 }}>
        <View style={[styles.modal, { flex: 1 }]}>
          <View style={styles.sheetHead}>
            <Icon name="book" size={26} />
            <Text style={[styles.panelTitle, { marginBottom: 0, flex: 1 }]}>{t("Araşdırma")}</Text>
            <View style={styles.goldPill}>
              <Icon name="gold" size={18} />
              <Text style={styles.goldPillText}>{p.resources.gold}</Text>
            </View>
            <Pressable style={styles.closeBtn} onPress={onClose} accessibilityLabel={t("Bağla")} hitSlop={8}>
              <Icon name="g-close" size={18} color={theme.text} />
            </Pressable>
          </View>
          <TechTree
            tree={tree}
            civ={p.civId}
            known={p.techs}
            available={avail}
            gold={p.resources.gold}
            cost={(x) => techCost(ALL_TECHS[x.id], cities, p.civId, p.techs)}
            onResearch={(x) => addOrder({ kind: "research", techId: x.id })}
          />
        </View>
      </View>
    </Sheet>
  );
}

// overlays on the map share one glass: deep lapis, a hairline of gold
const GLASS = "rgba(18,23,51,0.9)";

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  gear: { marginLeft: "auto", width: 30, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.lineSoft },
  // online: "{name} left" / "the computer plays for you"
  awayWrap: { position: "absolute", top: 10, left: 128, right: 60, alignItems: "center" },
  awayCard: { backgroundColor: GLASS, borderRadius: 14, borderWidth: 1, borderColor: theme.gold, padding: 10, gap: 8, maxWidth: 320, width: "100%" },
  awayHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  awayText: { color: theme.text, fontSize: 13, fontWeight: "600", lineHeight: 18 },
  awayBtn: { backgroundColor: theme.gold, borderRadius: 10, paddingVertical: 8, alignItems: "center" },
  awayBtnText: { color: theme.onGold, fontSize: 14, fontWeight: "800" },
  unsend: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, backgroundColor: theme.gold },
  unsendText: { color: theme.onGold, fontWeight: "800", fontSize: 13 },
  waiting: {
    position: "absolute",
    left: 12,
    right: 12,
    top: 110,
    backgroundColor: GLASS,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  waitingText: { color: theme.text, flex: 1, fontWeight: "500", lineHeight: 20 },
  cover: { flex: 1, backgroundColor: theme.bg, alignItems: "center", justifyContent: "center", padding: 24, gap: 10 },
  coverPortrait: { width: 170, height: 170, borderRadius: 85, overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: theme.gold },
  coverTitle: { color: theme.gold, fontSize: 30, fontFamily: fonts.title },
  coverSub: { color: theme.text, fontSize: 15 },
  coverHint: { color: theme.dim, textAlign: "center", marginVertical: 12, lineHeight: 20 },
  portrait: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2.5,
    backgroundColor: "#fdf6e3",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },

  // top bar
  top: { paddingHorizontal: 10, paddingTop: 6, paddingBottom: 8, backgroundColor: theme.panel, borderBottomWidth: 1, borderBottomColor: theme.line, gap: 6 },
  resRow: { flexDirection: "row", gap: 6 },
  resChip: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: theme.bg, borderRadius: 10, paddingVertical: 5, paddingHorizontal: 6 },
  resVal: { color: theme.text, fontSize: 16, fontWeight: "700" },
  resInc: { color: theme.turq, fontSize: 11, fontWeight: "600", marginLeft: "auto" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaChip: { flexDirection: "row", alignItems: "center", gap: 5 },
  metaText: { color: theme.text, fontSize: 12, fontWeight: "500" },
  metaDim: { color: theme.dim, fontWeight: "400" },

  rebel: { backgroundColor: theme.danger, padding: 8 },
  rebelText: { color: "#fff", fontWeight: "600", fontSize: 12, lineHeight: 17 },
  toast: {
    position: "absolute",
    top: 96,
    left: 24,
    right: 24,
    alignItems: "center",
    backgroundColor: GLASS,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.gold,
  },
  toastText: { color: theme.text, fontSize: 14, fontWeight: "500", textAlign: "center", lineHeight: 20 },
  phaseWrap: { position: "absolute", top: 10, left: 128, right: 58, alignItems: "center" },
  phase: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: GLASS,
    borderRadius: 22,
    borderWidth: 2,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 14,
    maxWidth: "100%",
  },
  phaseFace: { width: 32, height: 32, borderRadius: 16, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  phaseText: { color: theme.text, fontWeight: "600", fontSize: 13, lineHeight: 17, flexShrink: 1 },
  notices: {
    position: "absolute",
    bottom: 10,
    left: 12,
    right: 12,
    backgroundColor: GLASS,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.line,
    padding: 12,
    gap: 6,
  },
  noticeText: { color: theme.text, fontSize: 13, fontWeight: "500", lineHeight: 19 },
  busy: {
    position: "absolute",
    alignSelf: "center",
    top: "40%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: GLASS,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.line,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  busyText: { color: theme.text, fontWeight: "600", fontSize: 14 },
  replayHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  replayCount: { color: theme.dim, fontSize: 12, fontWeight: "600" },
  replayBar: { height: 4, borderRadius: 2, backgroundColor: theme.panel2, overflow: "hidden", marginBottom: 8 },
  replayFill: { height: 4, backgroundColor: theme.gold },
  replayLog: { color: theme.text, fontSize: 13, lineHeight: 19, marginVertical: 1 },
  raidBox: { backgroundColor: theme.panel, borderRadius: 18, padding: 16, margin: 16, borderWidth: 1, borderColor: theme.line },

  // bottom panel
  bottom: {
    backgroundColor: theme.panel,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 10,
    minHeight: 150,
    borderTopWidth: 1,
    borderTopColor: theme.line,
  },
  panelTitle: { color: theme.gold, fontFamily: fonts.title, fontSize: 18, marginBottom: 4 },
  hint: { color: theme.dim, marginBottom: 6, lineHeight: 20 },
  small: { color: theme.dim, fontSize: 12, marginVertical: 2, lineHeight: 17 },
  log: { color: theme.text, fontSize: 12, marginVertical: 1 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  chip: {
    backgroundColor: theme.panel2,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: theme.lineSoft,
  },
  chipText: { color: theme.text, fontSize: 13, fontWeight: "600" },
  chipCost: { color: theme.dim, fontSize: 11, marginTop: 1 },
  chipCount: { color: theme.gold, fontSize: 10, fontWeight: "700" },

  // cards over the map
  leftCol: { position: "absolute", left: 8, top: 8, gap: 6, alignItems: "flex-start" },
  rankRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 5 },
  rankPlace: { color: theme.dim, fontSize: 11, fontWeight: "600", width: 16 },
  rankDot: { width: 8, height: 8, borderRadius: 4 },
  rankName: { color: theme.text, fontSize: 12, fontWeight: "500", flex: 1 },
  rankInfo: { color: theme.dim, fontSize: 11 },
  popCard: {
    width: 116,
    backgroundColor: GLASS,
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: theme.line,
  },
  popSmall: { color: theme.dim, fontSize: 12, fontWeight: "400" },
  popBar: { height: 4, borderRadius: 2, backgroundColor: theme.panel2, marginTop: 4, marginBottom: 2, overflow: "hidden" },
  popFill: { height: 4, borderRadius: 2 },
  popLine: { color: theme.text, fontSize: 15, fontWeight: "700", marginTop: 2 },
  popSub: { color: theme.dim, fontSize: 11 },

  disabled: { opacity: 0.35 },
  actions: { flexDirection: "row", gap: 6, marginTop: 12, alignItems: "stretch" },
  // secondary actions: an icon over a short label, all the same width
  actBtn: {
    width: 66,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 1,
    borderRadius: 14,
    backgroundColor: theme.panel2,
    borderWidth: 1,
    borderColor: theme.lineSoft,
  },
  actText: { color: theme.dim, fontSize: 10, fontWeight: "600", letterSpacing: -0.2 },
  actCount: { color: theme.text, fontSize: 13, fontWeight: "700" },
  dipCount: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: theme.danger,
    borderWidth: 2,
    borderColor: theme.panel,
    alignItems: "center",
    justifyContent: "center",
  },
  dipCountText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  btnSmall: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.panel2,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.lineSoft,
    marginTop: 6,
    alignSelf: "flex-start",
  },
  btnText: { color: theme.text, fontWeight: "600", fontSize: 14 },
  btnEnd: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    height: 56,
    paddingHorizontal: 10,
    backgroundColor: theme.gold,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 3,
    borderBottomColor: theme.goldDeep,
  },
  btnEndText: { color: theme.onGold, fontWeight: "800", fontSize: 15, lineHeight: 18, textAlign: "center", flexShrink: 1 },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  goldPill: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: theme.bg, borderRadius: 14, paddingVertical: 4, paddingHorizontal: 10 },
  goldPillText: { color: theme.text, fontSize: 15, fontWeight: "700" },
  closeBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.panel2, alignItems: "center", justifyContent: "center" },
  modal: { backgroundColor: theme.panel, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: theme.line },
});

/** Time left in an online round. Ticks by itself so the whole screen doesn't re-render every second. */
function Countdown({ deadline }: { deadline?: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!deadline) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [deadline]);
  if (!deadline) return null;
  const left = Math.max(0, Math.round((deadline - now) / 1000));
  return (
    <Text>
      {left > 3600 ? ` · ⏳ ${Math.ceil(left / 3600)} saat` : ` · ⏳ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
    </Text>
  );
}
