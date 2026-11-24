import { ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/IText";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Polygon } from "react-native-svg";

import { Icon, type IconName } from "@/components/Icon";
import { ELITE, UnitFigure } from "@/components/MapArt";
import { ScreenHeader } from "@/components/ScreenHeader";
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
  "lancer",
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
  "teppo",
  "commander",
  "king",
];

/** All unit figures with their base stats */
export default function Units() {
  useLang();
  return (
    <SafeAreaView style={styles.root}>
      <ScreenHeader title={t("Vahidlər")} />
      <ScrollView contentContainerStyle={styles.grid}>
        {ORDER.map((u) => {
          const st = u === "villager" ? undefined : BASE_UNITS[u];
          return (
            <View key={u} style={styles.card}>
              <Svg width={92} height={84} viewBox="-34 -58 68 70">
                {/* a small grass tile to stand on, like on the map */}
                <Polygon points="-30,2 0,-13 30,2 0,17" fill="#7cbf5a" />
                <Polygon points="-30,2 0,17 0,22 -30,7" fill="#4f8a3a" />
                <Polygon points="30,2 0,17 0,22 30,7" fill="#5f9d45" />
                <UnitFigure type={u} color="#c0392b" elite={u !== "villager" && ELITE.includes(u)} />
              </Svg>
              <Text style={styles.name} numberOfLines={2}>
                {unitName(u)}
              </Text>
              {st ? (
                <View style={styles.stats}>
                  <Stat icon="heart" v={st.hp} />
                  <Stat icon="swords" v={st.attack} />
                  <Stat icon="shield" v={st.defense} />
                  <Stat icon="move" v={st.move} />
                  <Stat icon="bow" v={st.range} />
                </View>
              ) : (
                <Text style={styles.note}>{t("Binalarda işləyir")}</Text>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ icon, v }: { icon: IconName; v: number }) {
  return (
    <View style={styles.stat}>
      <Icon name={icon} size={15} />
      <Text style={styles.statText}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 10, paddingBottom: 30 },
  card: {
    width: "31.6%",
    backgroundColor: theme.panel,
    borderRadius: 16,
    alignItems: "center",
    paddingTop: 4,
    paddingBottom: 10,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: theme.lineSoft,
  },
  name: { color: theme.text, fontWeight: "700", fontSize: 13, textAlign: "center", minHeight: 18 },
  note: { color: theme.dim, fontSize: 11, marginTop: 4, textAlign: "center" },
  stats: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 6, rowGap: 2, marginTop: 6 },
  stat: { flexDirection: "row", alignItems: "center", gap: 2 },
  statText: { color: theme.text, fontSize: 11, fontWeight: "600" },
});
