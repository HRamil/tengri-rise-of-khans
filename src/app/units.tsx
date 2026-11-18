import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg from "react-native-svg";

import { ELITE, UnitFigure } from "@/components/MapArt";
import { theme } from "@/components/theme";
import { BASE_UNITS } from "@/game/civs";
import { t, useLang } from "@/i18n";
import { unitName } from "@/i18n/data";
import type { UnitType } from "@/game/types";

const ORDER: (UnitType | "villager")[] = [
  "villager",
  "warrior",
  "spearman",
  "archer",
  "rider",
  "horseArcher",
  "catapult",
  "boat",
  "ship",
  "bigShip",
  "janissary",
  "qizilbash",
  "boru",
  "ghulam",
  "elephant",
  "kipchak",
  "legionary",
  "guard",
  "phalanx",
  "immortal",
  "sakaArcher",
  "cossack",
  "conquistador",
  "grenadier",
  "bargir",
  "longbowman",
  "chukonu",
  "keshik",
  "samurai",
  "commander",
  "king",
];

/** All unit figures with their base stats */
export default function Units() {
  useLang();
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.head}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹ {t("Geri")}</Text>
        </Pressable>
        <Text style={styles.title}>{t("Vahidlər")}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.grid}>
        {ORDER.map((u) => {
          const st = u === "villager" ? undefined : BASE_UNITS[u];
          return (
            <View key={u} style={styles.card}>
              <Svg width={84} height={84} viewBox="-30 -58 60 64">
                <UnitFigure
                  type={u}
                  color="#c0392b"
                  elite={u !== "villager" && ELITE.includes(u)}
                />
              </Svg>
              <Text style={styles.name}>
                {unitName(u)}
              </Text>
              <Text style={styles.stats}>
                {st
                  ? `❤️${st.hp} ⚔️${st.attack} 🛡${st.defense} 👣${st.move} 🎯${st.range}`
                  : t("Binalarda işləyir")}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  head: { flexDirection: "row", alignItems: "center", gap: 16, padding: 12 },
  back: { color: theme.dim, fontSize: 16 },
  title: { color: theme.gold, fontSize: 22, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 10 },
  card: {
    width: "31%",
    backgroundColor: "#6aa84f",
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 6,
  },
  name: { color: "#fff", fontWeight: "800", fontSize: 12 },
  stats: { color: "#f1f8e9", fontSize: 9, marginTop: 2 },
});
