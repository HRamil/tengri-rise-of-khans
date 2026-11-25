import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/IText";
import { ScreenHeader } from "@/components/ScreenHeader";
import { SafeAreaView } from "react-native-safe-area-context";

import { CivDetails } from "@/components/CivDetails";
import { FLAGS } from "@/components/flags";
import { Icon } from "@/components/Icon";
import { fonts, theme } from "@/components/theme";
import { CIV_LIST, CIVS } from "@/game/civs";
import { DIFFICULTIES, MAP_SIZES, MAP_TYPES, SCORE_LIMITS, WIN_MODES } from "@/game/mapgen";
import type { CivId, Difficulty, MapType, WinMode } from "@/game/types";
import { t as tr, useLang } from "@/i18n";
import { rulerTitle, rulersOf } from "@/game/rulers";
import { civName, civShort } from "@/i18n/data";
import { Sheet } from "@/components/Sheet";
import { api, TURN_TIMES } from "@/net/api";

type Mode = "ai" | "hotseat" | "create" | "join";

/** A state starts with its strongest ruler, the third one */
function defaultRuler(_id: CivId): number {
  return 2;
}

/**
 * Game setup in two steps: first the game settings (map, victory, rivals…), then the state:
 * a grid of flags; tapping one shows its three rulers (❔ shows the details).
 * Modes: vs computer, several players on one phone (hotseat), create or join an online game.
 */
export default function CivSelect() {
  const lang = useLang();
  const params = useLocalSearchParams<{ mode?: string; code?: string }>();
  const mode = (
    ["hotseat", "create", "join"].includes(params.mode ?? "")
      ? params.mode
      : "ai"
  ) as Mode;
  const [sel, setSel] = useState<CivId>("europeanHuns");
  const [picked, setPicked] = useState<CivId[]>(["europeanHuns"]);
  /** the ruler picked for each state (missing = its best-known ruler) */
  const [rulerPick, setRulerPick] = useState<Partial<Record<CivId, number>>>({});
  const [humans, setHumans] = useState(2);
  /** online team mode: players per alliance, 0 = everyone for themselves */
  const [teamSize, setTeamSize] = useState(0);
  const [turnSeconds, setTurnSeconds] = useState(180);
  const [busy, setBusy] = useState(false);
  /** 0 = game settings, 1 = choose the state (joining skips the settings: the host made them) */
  const [step, setStep] = useState<0 | 1>(params.mode === "join" ? 1 : 0);
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<CivId | null>(null);
  const [sizeId, setSizeId] = useState("medium");
  const [mapType, setMapType] = useState<MapType>("pangea");
  const [winMode, setWinMode] = useState<WinMode>("score");
  const [scoreLimit, setScoreLimit] = useState(5000);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const size = MAP_SIZES.find((m) => m.id === sizeId)!;
  const [rivals, setRivals] = useState(mode === "ai" ? size.defaultRivals : 0);
  const civ = CIVS[sel];
  const rulerOf = (id: CivId) => rulerPick[id] ?? defaultRuler(id);
  const ruler = rulerOf(sel);
  const rulerName = rulersOf(sel, lang)[ruler];
  // an alliance size works if it fits the players, and one single alliance needs computer rivals
  const teamOk = (n: number) => n >= 2 && n <= humans && (Math.ceil(humans / n) > 1 || rivals > 0);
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
    setSel(id); // the rulers panel shows the last tapped state
    if (mode !== "hotseat") return;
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
        params: { civ: sel, ruler: String(ruler), size: String(size.size), rivals: String(rivals), mapType, winMode, scoreLimit: String(scoreLimit), difficulty },
      });
    } else if (mode === "hotseat") {
      if (picked.length < 2)
        return setError(tr("Ən azı 2 oyunçu seç (hökmdarlara toxun)"));
      router.push({
        pathname: "/game",
        params: {
          mode: "hotseat",
          civs: picked.join(","),
          rulers: picked.map(rulerOf).join(","),
          size: String(size.size),
          rivals: String(rivals),
          mapType,
          winMode,
          scoreLimit: String(scoreLimit),
          difficulty,
        },
      });
    } else {
      setBusy(true);
      try {
        const g =
          mode === "create"
            ? await api.createGame({
                civId: sel,
                ruler,
                sizeId,
                aiCount: rivals,
                maxHumans: humans,
                turnSeconds,
                mapType,
                winMode,
                scoreLimit,
                difficulty,
                teamSize: teamOk(teamSize) ? teamSize : undefined,
              })
            : await api.joinGame(params.code ?? "", sel, ruler);
        router.replace({ pathname: "/lobby", params: { id: g.id } });
      } catch (e) {
        setError(tr((e as Error).message));
      } finally {
        setBusy(false);
      }
    }
  };

  const titles: Record<Mode, string> = {
    ai: tr("Oyunu qur"),
    hotseat: tr("Bir telefonda"),
    create: tr("Online oyun yarat"),
    join: tr("Oyuna qoşul"),
  };
  const startText: Record<Mode, string> = {
    ai: tr("{king} ilə başla", { king: rulerName }),
    hotseat: tr("{n} oyunçu ilə başla", { n: picked.length }),
    create: tr("Oyunu yarat"),
    join: tr("{king} ilə qoşul", { king: rulerName }),
  };

  const groups: { title: string; ids: CivId[] }[] = [
    {
      title: tr("Türk xaqanlıqları"),
      ids: CIV_LIST.filter((c) => c.group === "turk").map((c) => c.id),
    },
    {
      title: tr("Dünya imperiyaları"),
      ids: CIV_LIST.filter((c) => c.group === "world").map((c) => c.id),
    },
  ];

  return (
    <SafeAreaView
      style={styles.root}
      edges={["top", "left", "right", "bottom"]}
    >
      <ScreenHeader title={titles[mode]} onBack={step === 1 && mode !== "join" ? () => setStep(0) : undefined} />
      <ScrollView contentContainerStyle={styles.body}>
        {step === 1 ? (
        <>
        <Text style={styles.section}>
          {mode === "hotseat"
            ? tr("Oyunçuların dövlətlərinə ardıcıllıqla toxun")
            : tr("Dövlətini seç")}
        </Text>
        {mode === "join" ? (
          <Text style={styles.summary}>{tr("Kod: {code}", { code: params.code ?? "" })}</Text>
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
                    <Image source={FLAGS[id]} style={styles.flag} />
                    <Text
                      style={[styles.cardCiv, { color: on ? c.color : theme.text }]}
                      numberOfLines={2}
                    >
                      {civShort(id)}
                    </Text>
                    <Pressable
                      style={styles.help}
                      onPress={() => setInfo(id)}
                      hitSlop={8}
                    >
                      <Icon name="question" size={22} />
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        </>
        ) : null}

        {step === 1 || mode === "join" ? null : (
          <>
            {mode === "create" ? (
              <>
                <Text style={styles.section}>{tr("Neçə nəfər oynayacaq (insan)")}</Text>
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
                <Text style={styles.section}>{tr("İttifaq modu")}</Text>
                <View style={styles.pills}>
                  {[0, 2, 3, 4].map((n) => (
                    <Pressable
                      key={n}
                      disabled={!!n && !teamOk(n)}
                      onPress={() => setTeamSize(n)}
                      style={[styles.pill, (teamOk(teamSize) ? teamSize : 0) === n && styles.pillOn, !!n && !teamOk(n) && { opacity: 0.35 }]}
                    >
                      <Text style={[styles.pillText, (teamOk(teamSize) ? teamSize : 0) === n && styles.pillTextOn]}>
                        {n ? tr("{n} nəfərlik", { n }) : tr("Yox")}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.summary}>
                  {teamOk(teamSize)
                    ? Math.ceil(humans / teamSize) > 1
                      ? tr("{k} ittifaq, hər biri {n} nəfər. Gözləmə otağında hər kəs istədiyi ittifaqa keçir, qalanları oyun təsadüfi bölür. Sonda qalan ittifaq birlikdə qalib olur.", { k: Math.ceil(humans / teamSize), n: teamSize })
                      : tr("Hamınız bir ittifaqsınız: birlikdə kompüterə qarşı.")
                    : tr("Hər kəs özü üçün oynayır.")}
                </Text>
                <Text style={styles.section}>{tr("Tur vaxtı")}</Text>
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
                        {tr(t.label)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
            <Text style={styles.section}>{tr("Xəritə ölçüsü")}</Text>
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
                    {tr(m.name)}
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

            <Text style={styles.section}>{tr("Xəritə tipi")}</Text>
            <View style={styles.pills}>
              {MAP_TYPES.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => setMapType(m.id)}
                  style={[styles.pill, m.id === mapType && styles.pillOn]}
                >
                  <Text style={[styles.pillText, m.id === mapType && styles.pillTextOn]}>{tr(m.name)}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.summary}>{tr(MAP_TYPES.find((m) => m.id === mapType)?.text ?? "")}</Text>

            <Text style={styles.section}>{tr("Qələbə")}</Text>
            <View style={styles.pills}>
              {WIN_MODES.map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => setWinMode(m.id)}
                  style={[styles.pill, m.id === winMode && styles.pillOn]}
                >
                  <Text style={[styles.pillText, m.id === winMode && styles.pillTextOn]}>{tr(m.name)}</Text>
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
              {tr(WIN_MODES.find((m) => m.id === winMode)?.text ?? "")}. {tr("Müttəfiqlər birlikdə qalib gəlir.")}
            </Text>

            <Text style={styles.section}>
              {mode === "ai" ? tr("Rəqiblər") : tr("Kompüter rəqiblər")}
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
            {rivals > 0 ? (
              <>
                <Text style={styles.section}>{tr("Kompüterin çətinliyi")}</Text>
                <View style={styles.pills}>
                  {DIFFICULTIES.map((d) => (
                    <Pressable
                      key={d.id}
                      onPress={() => setDifficulty(d.id)}
                      style={[styles.pill, d.id === difficulty && styles.pillOn]}
                    >
                      <Text style={[styles.pillText, d.id === difficulty && styles.pillTextOn]}>
                        {{ easy: "🙂", normal: "⚔️", hard: "🔥", khagan: "👑" }[d.id]} {tr(d.name)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.summary}>{tr(DIFFICULTIES.find((d) => d.id === difficulty)?.text ?? "")}</Text>
              </>
            ) : null}
            <Text style={styles.summary}>
              {mode === "ai"
                ? tr("{n} rəqib", { n: rivals })
                : tr("{a} oyunçu + {b} kompüter", { a: seats, b: rivals })}{" "}
              · {tr("{n} xanalı xəritə", { n: size.size * size.size })}
            </Text>
          </>
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      {step === 1 ? (
        <View style={styles.rulers}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rulersCiv, { color: civ.color }]} numberOfLines={1}>{civName(civ.id)}</Text>
            <Text style={styles.rulerHint}>{tr("Hökmdarını seç")}</Text>
            <View style={styles.rulerRow}>
              {rulersOf(civ.id, lang).map((name, i) => {
                const on = i === ruler;
                return (
                  <Pressable
                    key={i}
                    onPress={() => setRulerPick((m) => ({ ...m, [civ.id]: i }))}
                    style={[styles.rulerChip, on && { backgroundColor: theme.gold, borderColor: theme.gold }]}
                  >
                    <Text style={[styles.rulerChipText, on && { color: theme.onGold }]} numberOfLines={2}>
                      {name}
                      {rulerTitle(civ.id, i, lang) ? `\n${rulerTitle(civ.id, i, lang)}` : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Pressable style={styles.rulersHelp} onPress={() => setInfo(civ.id)} hitSlop={8}>
            <Icon name="question" size={26} />
          </Pressable>
        </View>
      ) : null}

      <Pressable
        style={[
          styles.start,
        ]}
        onPress={step === 0 ? () => setStep(1) : start}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color={theme.onGold} />
        ) : (
          <Text style={styles.startText}>{step === 0 ? tr("Davam et") : startText[mode]}</Text>
        )}
      </Pressable>

      <Sheet visible={!!info} onClose={() => setInfo(null)} center={false} style={{ justifyContent: "flex-end" }}>
        <View style={styles.modal}>
            <ScrollView contentContainerStyle={{ padding: 14 }}>
              {info ? <CivDetails civId={info} /> : null}
            </ScrollView>
            <View style={styles.modalBtns}>
              <Pressable
                style={[styles.modalBtn, { backgroundColor: theme.panel2 }]}
                onPress={() => setInfo(null)}
              >
                <Text style={styles.modalBtnText}>{tr("Bağla")}</Text>
              </Pressable>
              {info ? (
                <Pressable
                  style={[styles.modalBtn, { backgroundColor: theme.gold }]}
                  onPress={() => {
                    tapCiv(info);
                    setInfo(null);
                  }}
                >
                  <Text style={styles.startText}>{tr("Seç")}</Text>
                </Pressable>
              ) : null}
            </View>
        </View>
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  body: { paddingHorizontal: 12, paddingBottom: 30 },
  section: { color: theme.text, fontSize: 19, fontFamily: fonts.title, marginTop: 18, marginBottom: 8 },
  group: { color: theme.dim, fontSize: 14, fontFamily: fonts.title, marginTop: 8, marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  card: {
    width: "23.2%",
    backgroundColor: theme.panel,
    borderRadius: 16,
    alignItems: "center",
    paddingTop: 10,
    paddingBottom: 8,
    borderWidth: 2,
  },
  cardOn: { backgroundColor: theme.panel2 },
  flag: { width: 64, height: 64, borderRadius: 32 },
  cardCiv: { fontSize: 12, fontWeight: "700", marginTop: 6, paddingHorizontal: 4, textAlign: "center", lineHeight: 15 },
  rulers: { flexDirection: "row", alignItems: "center", marginHorizontal: 12, marginBottom: 8, padding: 12, borderRadius: 16, backgroundColor: theme.panel, borderWidth: 1, borderColor: theme.lineSoft },
  rulersCiv: { fontSize: 16, fontFamily: fonts.title, marginBottom: 4 },
  rulerHint: { color: theme.dim, fontSize: 12, marginBottom: 6 },
  rulerRow: { flexDirection: "row", gap: 6 },
  rulerChip: { flex: 1, minHeight: 44, borderRadius: 12, paddingHorizontal: 6, paddingVertical: 6, alignItems: "center", justifyContent: "center", backgroundColor: theme.panel2, borderWidth: 1, borderColor: theme.lineSoft },
  rulerChipText: { color: theme.text, fontSize: 13, fontWeight: "700", textAlign: "center", lineHeight: 16 },
  rulersHelp: { paddingLeft: 10 },
  badge: { position: "absolute", top: 6, left: 6, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", zIndex: 2, borderWidth: 2, borderColor: theme.panel },
  badgeText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  error: { color: "#ff8a80", marginTop: 10, fontWeight: "600" },
  help: { position: "absolute", top: 5, right: 5 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: { backgroundColor: theme.panel, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, alignItems: "center", borderWidth: 1, borderColor: theme.lineSoft },
  num: { backgroundColor: theme.panel, borderRadius: 12, width: 42, height: 42, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.lineSoft },
  pillOn: { backgroundColor: theme.gold, borderColor: theme.gold },
  pillText: { color: theme.text, fontWeight: "600" },
  pillSub: { color: theme.dim, fontSize: 10 },
  pillTextOn: { color: theme.onGold },
  summary: { color: theme.dim, marginTop: 8, lineHeight: 19 },
  start: {
    marginHorizontal: 12,
    marginBottom: 8,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.gold,
    borderBottomWidth: 4,
    borderBottomColor: theme.goldDeep,
  },
  startText: { color: theme.onGold, fontSize: 17, fontWeight: "800" },
  modal: { backgroundColor: theme.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, flexShrink: 1, maxHeight: "100%", overflow: "hidden", borderWidth: 1, borderColor: theme.line },
  modalBtns: { flexDirection: "row", gap: 10, padding: 12 },
  modalBtn: { flex: 1, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  modalBtnText: { color: theme.text, fontSize: 16, fontWeight: "700" },
});
