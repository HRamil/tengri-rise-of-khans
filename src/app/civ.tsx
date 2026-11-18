import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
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

import { CivDetails } from "@/components/CivDetails";
import { KingPortrait } from "@/components/KingPortrait";
import { theme } from "@/components/theme";
import { CIV_LIST, CIVS } from "@/game/civs";
import { MAP_SIZES, MAP_TYPES, SCORE_LIMITS, WIN_MODES } from "@/game/mapgen";
import type { CivId, MapType, WinMode } from "@/game/types";
import { api, TURN_TIMES } from "@/net/api";

type Mode = "ai" | "hotseat" | "create" | "join";

/**
 * Game setup: pick a ruler from the grid (❔ shows details), map size and rivals.
 * Modes: vs computer, several players on one phone (hotseat), create or join an online game.
 */
export default function CivSelect() {
  const params = useLocalSearchParams<{ mode?: string; code?: string }>();
  const mode = (
    ["hotseat", "create", "join"].includes(params.mode ?? "")
      ? params.mode
      : "ai"
  ) as Mode;
  const [sel, setSel] = useState<CivId>("europeanHuns");
  const [picked, setPicked] = useState<CivId[]>(["europeanHuns"]);
  const [humans, setHumans] = useState(2);
  const [turnSeconds, setTurnSeconds] = useState(180);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<CivId | null>(null);
  const [sizeId, setSizeId] = useState("medium");
  const [mapType, setMapType] = useState<MapType>("pangea");
  const [winMode, setWinMode] = useState<WinMode>("score");
  const [scoreLimit, setScoreLimit] = useState(5000);
  const size = MAP_SIZES.find((m) => m.id === sizeId)!;
  const [rivals, setRivals] = useState(mode === "ai" ? size.defaultRivals : 0);
  const civ = CIVS[sel];
  // human seats on this map: hotseat players or online seats
  const seats =
    mode === "hotseat" ? picked.length : mode === "create" ? humans : 1;
  const maxAI = Math.max(0, size.maxRivals + 1 - seats);
  const minAI = mode === "ai" ? 1 : 0;

  const pickSize = (id: string) => {
    const m = MAP_SIZES.find((x) => x.id === id)!;
    setSizeId(id);
    // bigger maps hold more cities, so a higher score target fits them
    setScoreLimit(m.size <= 12 ? 3000 : m.size <= 16 ? 5000 : m.size <= 20 ? 8000 : 12000);
    setRivals((r) => Math.min(r, Math.max(0, m.maxRivals + 1 - seats)));
  };

  const tapCiv = (id: CivId) => {
    if (mode !== "hotseat") return setSel(id);
    setPicked((p) => {
      const next = p.includes(id)
        ? p.filter((x) => x !== id)
        : p.length < 8
          ? [...p, id]
          : p;
      setRivals((r) =>
        Math.min(r, Math.max(0, size.maxRivals + 1 - next.length)),
      );
      return next;
    });
  };

  const start = async () => {
    setError(undefined);
    if (mode === "ai") {
      router.push({
        pathname: "/game",
        params: { civ: sel, size: String(size.size), rivals: String(rivals), mapType, winMode, scoreLimit: String(scoreLimit) },
      });
    } else if (mode === "hotseat") {
      if (picked.length < 2)
        return setError("Ən azı 2 oyunçu seç (hökmdarlara toxun)");
      router.push({
        pathname: "/game",
        params: {
          mode: "hotseat",
          civs: picked.join(","),
          size: String(size.size),
          rivals: String(rivals),
          mapType,
          winMode,
          scoreLimit: String(scoreLimit),
        },
      });
    } else {
      setBusy(true);
      try {
        const g =
          mode === "create"
            ? await api.createGame({
                civId: sel,
                sizeId,
                aiCount: rivals,
                maxHumans: humans,
                turnSeconds,
                mapType,
                winMode,
                scoreLimit,
              })
            : await api.joinGame(params.code ?? "", sel);
        router.replace({ pathname: "/lobby", params: { id: g.id } });
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    }
  };

  const titles: Record<Mode, string> = {
    ai: "Oyunu qur",
    hotseat: "Bir telefonda",
    create: "Online oyun yarat",
    join: "Oyuna qoşul",
  };
  const startText: Record<Mode, string> = {
    ai: `${civ.king} ilə başla`,
    hotseat: `${picked.length} oyunçu ilə başla`,
    create: "Oyunu yarat",
    join: `${civ.king} ilə qoşul`,
  };

  const groups: { title: string; ids: CivId[] }[] = [
    {
      title: "Türk xaqanlıqları",
      ids: CIV_LIST.filter((c) => c.group === "turk").map((c) => c.id),
    },
    {
      title: "Dünya imperiyaları",
      ids: CIV_LIST.filter((c) => c.group === "world").map((c) => c.id),
    },
  ];

  return (
    <SafeAreaView
      style={styles.root}
      edges={["top", "left", "right", "bottom"]}
    >
      <View style={styles.head}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.header}>{titles[mode]}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.section}>
          {mode === "hotseat"
            ? "Oyunçuların hökmdarlarına ardıcıllıqla toxun"
            : "Hökmdarını seç"}
        </Text>
        {mode === "join" ? (
          <Text style={styles.summary}>Kod: {params.code}</Text>
        ) : null}
        {groups.map((g) => (
          <View key={g.title}>
            <Text style={styles.group}>{g.title}</Text>
            <View style={styles.grid}>
              {g.ids.map((id) => {
                const c = CIVS[id];
                const order = picked.indexOf(id);
                const on = mode === "hotseat" ? order >= 0 : id === sel;
                return (
                  <Pressable
                    key={id}
                    onPress={() => tapCiv(id)}
                    style={[
                      styles.card,
                      { borderColor: on ? c.color : "transparent" },
                      on && styles.cardOn,
                    ]}
                  >
                    {mode === "hotseat" && order >= 0 ? (
                      <View
                        style={[styles.badge, { backgroundColor: c.color }]}
                      >
                        <Text style={styles.badgeText}>{order + 1}</Text>
                      </View>
                    ) : null}
                    <View
                      style={[styles.portrait, { backgroundColor: c.color }]}
                    >
                      <KingPortrait civ={id} size={72} />
                    </View>
                    <Text style={styles.cardKing} numberOfLines={2}>
                      {c.king}
                    </Text>
                    <Text style={styles.cardTitle}>👑 {c.title}</Text>
                    <Text
                      style={[styles.cardCiv, { color: c.color }]}
                      numberOfLines={1}
                    >
                      {c.short}
                    </Text>
                    <Pressable
                      style={styles.help}
                      onPress={() => setInfo(id)}
                      hitSlop={8}
                    >
                      <Text style={styles.helpText}>?</Text>
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}

        {mode === "join" ? null : (
          <>
            {mode === "create" ? (
              <>
                <Text style={styles.section}>Neçə nəfər oynayacaq (insan)</Text>
                <View style={styles.pills}>
                  {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <Pressable
                      key={n}
                      onPress={() => {
                        setHumans(n);
                        setRivals((r) =>
                          Math.min(r, Math.max(0, size.maxRivals + 1 - n)),
                        );
                      }}
                      style={[styles.num, n === humans && styles.pillOn]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          n === humans && styles.pillTextOn,
                        ]}
                      >
                        {n}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.section}>Tur vaxtı</Text>
                <View style={styles.pills}>
                  {TURN_TIMES.map((t) => (
                    <Pressable
                      key={t.seconds}
                      onPress={() => setTurnSeconds(t.seconds)}
                      style={[
                        styles.pill,
                        t.seconds === turnSeconds && styles.pillOn,
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          t.seconds === turnSeconds && styles.pillTextOn,
                        ]}
                      >
                        {t.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
            <Text style={styles.section}>Xəritə ölçüsü</Text>
            <View style={styles.pills}>
              {MAP_SIZES.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => pickSize(m.id)}
                  style={[styles.pill, m.id === sizeId && styles.pillOn]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      m.id === sizeId && styles.pillTextOn,
                    ]}
                  >
                    {m.name}
                  </Text>
                  <Text
                    style={[
                      styles.pillSub,
                      m.id === sizeId && styles.pillTextOn,
                    ]}
                  >
                    {m.size}×{m.size}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.section}>Xəritə tipi</Text>
            <View style={styles.pills}>
              {MAP_TYPES.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => setMapType(m.id)}
                  style={[styles.pill, m.id === mapType && styles.pillOn]}
                >
                  <Text style={[styles.pillText, m.id === mapType && styles.pillTextOn]}>{m.name}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.summary}>{MAP_TYPES.find((m) => m.id === mapType)?.text}</Text>

            <Text style={styles.section}>Qələbə</Text>
            <View style={styles.pills}>
              {WIN_MODES.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => setWinMode(m.id)}
                  style={[styles.pill, m.id === winMode && styles.pillOn]}
                >
                  <Text style={[styles.pillText, m.id === winMode && styles.pillTextOn]}>{m.name}</Text>
                </Pressable>
              ))}
            </View>
            {winMode === "score" ? (
              <View style={[styles.pills, { marginTop: 6 }]}>
                {SCORE_LIMITS.map((n) => (
                  <Pressable
                    key={n}
                    onPress={() => setScoreLimit(n)}
                    style={[styles.pill, n === scoreLimit && styles.pillOn]}
                  >
                    <Text style={[styles.pillText, n === scoreLimit && styles.pillTextOn]}>🏆 {n}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Text style={styles.summary}>
              {WIN_MODES.find((m) => m.id === winMode)?.text}. Müttəfiqlər birlikdə qalib gəlir.
            </Text>

            <Text style={styles.section}>
              {mode === "ai" ? "Rəqiblər" : "Kompüter rəqiblər"}
            </Text>
            <View style={styles.pills}>
              {Array.from(
                { length: maxAI - minAI + 1 },
                (_, i) => i + minAI,
              ).map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setRivals(n)}
                  style={[styles.num, n === rivals && styles.pillOn]}
                >
                  <Text
                    style={[styles.pillText, n === rivals && styles.pillTextOn]}
                  >
                    {n}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.summary}>
              {mode === "ai"
                ? `${rivals} rəqib`
                : `${seats} oyunçu + ${rivals} kompüter`}{" "}
              · {size.size * size.size} xanalı xəritə
            </Text>
          </>
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <Pressable
        style={[
          styles.start,
          { backgroundColor: mode === "hotseat" ? theme.gold : civ.color },
        ]}
        onPress={start}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.startText}>{startText[mode]}</Text>
        )}
      </Pressable>

      <Modal
        visible={!!info}
        animationType="slide"
        transparent
        onRequestClose={() => setInfo(null)}
      >
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <ScrollView contentContainerStyle={{ padding: 14 }}>
              {info ? <CivDetails civId={info} /> : null}
            </ScrollView>
            <View style={styles.modalBtns}>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: theme.panel2 }]}
                onPress={() => setInfo(null)}
              >
                <Text style={styles.startText}>Bağla</Text>
              </Pressable>
              {info ? (
                <Pressable
                  style={[
                    styles.modalBtn,
                    { backgroundColor: CIVS[info].color },
                  ]}
                  onPress={() => {
                    tapCiv(info);
                    setInfo(null);
                  }}
                >
                  <Text style={styles.startText}>Seç</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  back: { color: theme.dim, fontSize: 34, lineHeight: 36 },
  header: { color: theme.gold, fontSize: 22, fontWeight: "800" },
  body: { paddingHorizontal: 12, paddingBottom: 30 },
  section: {
    color: theme.text,
    fontSize: 17,
    fontWeight: "800",
    marginTop: 14,
    marginBottom: 6,
  },
  group: {
    color: theme.dim,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    marginTop: 6,
    marginBottom: 6,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: {
    width: "31.5%",
    backgroundColor: theme.panel,
    borderRadius: 14,
    alignItems: "center",
    paddingVertical: 8,
    borderWidth: 2,
  },
  cardOn: { backgroundColor: theme.panel2 },
  portrait: {
    width: 76,
    height: 76,
    borderRadius: 38,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  cardKing: {
    color: theme.text,
    fontWeight: "800",
    fontSize: 11,
    marginTop: 4,
    paddingHorizontal: 4,
    textAlign: "center",
  },
  cardTitle: { color: theme.gold, fontSize: 10, fontWeight: "700" },
  cardCiv: { fontSize: 10, fontWeight: "700" },
  badge: {
    position: "absolute",
    top: 4,
    left: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  badgeText: { color: "#fff", fontWeight: "900" },
  error: { color: "#ff8a80", marginTop: 10, fontWeight: "700" },
  help: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  helpText: { color: theme.gold, fontWeight: "900", fontSize: 14 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: {
    backgroundColor: theme.panel,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  num: {
    backgroundColor: theme.panel,
    borderRadius: 10,
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  pillOn: { backgroundColor: theme.gold },
  pillText: { color: theme.text, fontWeight: "800" },
  pillSub: { color: theme.dim, fontSize: 10 },
  pillTextOn: { color: theme.bg },
  summary: { color: theme.dim, marginTop: 8 },
  start: {
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  startText: { color: "#fff", fontSize: 16, fontWeight: "800" },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modal: {
    backgroundColor: theme.bg,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: "88%",
  },
  modalBtns: { flexDirection: "row", gap: 10, padding: 12 },
  modalBtn: { flex: 1, padding: 12, borderRadius: 12, alignItems: "center" },
});
