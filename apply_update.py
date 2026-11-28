#!/usr/bin/env python3
"""
Tengri: War of Khans — Qisla (Barracks) + Baslangic Arasdirma Avto-Acilisi
Bu skripti layihenin kok qovlugunda (package.json olan yerde) ise sal:
    python apply_update.py
Skript butun shared/, godot/shared/, src/game/ ve godot/engine/ fayllarini
avtomatik yenileyir ve godot/shared/ qovlugunu sinxronlasdirir.
"""
import json
import re
import shutil
import sys
from pathlib import Path

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
ROOT = Path(__file__).resolve().parent


def read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


def write(rel: str, text: str) -> None:
    (ROOT / rel).write_text(text, encoding="utf-8")
    print(f"[OK] {rel}")


def patch_once(rel: str, old: str, new: str, guard=None) -> None:
    text = read(rel)
    if guard and guard in text:
        print(f"[SKIP] {rel} (artiq yenilenib)")
        return
    if old not in text:
        raise RuntimeError(f"Uygun hisse tapilmadi ({rel}): {old[:80]!r}")
    write(rel, text.replace(old, new, 1))


def patch_buildings_json() -> None:
    p = ROOT / "shared/buildings.json"
    d = json.loads(p.read_text(encoding="utf-8"))
    d["cost"]["barracks"] = {"wood": 3, "stone": 1}
    d["names"]["barracks"] = "Qışla"
    d["barracksLevelTech"] = ["smithing", "armor"]
    d["barracksUpgradeCost"] = [
        {"wood": 3, "stone": 2, "gold": 1},
        {"wood": 4, "stone": 3, "gold": 2},
    ]
    out = json.dumps(d, ensure_ascii=False, indent=2) + "\n"
    write("shared/buildings.json", out)


def patch_units_json() -> None:
    p = ROOT / "shared/units.json"
    d = json.loads(p.read_text(encoding="utf-8"))
    militia_stats = {"hp": 8, "attack": 1, "defense": 2, "move": 1, "range": 1}
    if isinstance(d.get("stats"), dict) and "warrior" in d["stats"]:
        d["stats"]["militia"] = militia_stats
    if isinstance(d.get("cost"), dict) and "warrior" in d["cost"]:
        d["cost"]["militia"] = {"food": 1}
    if isinstance(d.get("names"), dict) and "warrior" in d["names"]:
        d["names"]["militia"] = "Mühafizəçi"
    if isinstance(d.get("units"), dict) and "warrior" in d["units"]:
        sample = dict(d["units"]["warrior"])
        sample.update({"hp": 8, "attack": 1, "defense": 2, "move": 1, "range": 1})
        if "cost" in sample:
            sample["cost"] = {"food": 1}
        if "name" in sample:
            sample["name"] = "Mühafizəçi"
        d["units"]["militia"] = sample
    d["barracksUnitLevel"] = {
        "militia": 0,
        "warrior": 1,
        "spearman": 1,
        "archer": 1,
        "rider": 1,
        "horseArcher": 1,
        "catapult": 3,
        "grenadier": 3,
        "elephant": 3,
    }
    out = json.dumps(d, ensure_ascii=False, indent=2) + "\n"
    write("shared/units.json", out)


def sync_shared() -> None:
    src = ROOT / "shared"
    dst = ROOT / "godot/shared"
    dst.mkdir(parents=True, exist_ok=True)
    for f in src.glob("*.json"):
        shutil.copy2(f, dst / f.name)
    print("[OK] shared/*.json -> godot/shared/ sinxronlasdirildi")


def patch_types_ts() -> None:
    rel = "src/game/types.ts"
    text = read(rel)
    if "'barracks'" not in text:
        text = text.replace("| 'market'", "| 'market'\n  | 'barracks'", 1)
    if "'militia'" not in text:
        text = text.replace("'warrior'", "'militia'\n  | 'warrior'", 1)
    write(rel, text)


def patch_techs_ts() -> None:
    rel = "src/game/techs.ts"
    text = read(rel)
    if "export function startingTechs" in text:
        print(f"[SKIP] {rel} (artiq yenilenib)")
        return
    old = """export function researchedCount(techs: string[], civId: CivId): number {
  return techs.filter((t) => t !== CIVS[civId].startTech).length;
}"""
    new = """/** Starting techs for a civ: its startTech + any common unit-only tech already unlocked on Turn 1. */
export function startingTechs(civId: CivId): string[] {
  const civ = CIVS[civId];
  const startId = civTechId(civId, civ.startTech);
  const out: string[] = [startId];
  const startUnits = new Set<UnitType>(ALL_TECHS[startId]?.unlocksUnits ?? []);
  if (startId !== civ.startTech) {
    for (const u of ALL_TECHS[civ.startTech]?.unlocksUnits ?? []) startUnits.add(u);
  }
  if (startUnits.size === 0) return out;
  for (const t of techTreeFor(civId)) {
    if (t.unique) continue;
    if (!t.unlocksUnits?.length || t.unlocksBuildings?.length) continue;
    if (t.unlocksUnits.every((u) => startUnits.has(u)) && !out.includes(t.id)) {
      out.push(t.id);
    }
  }
  return out;
}

export function researchedCount(techs: string[], civId: CivId): number {
  const free = new Set(startingTechs(civId));
  return techs.filter((t) => !free.has(t)).length;
}"""
    patch_once(rel, old, new, "export function startingTechs")


def patch_mapgen_ts() -> None:
    rel = "src/game/mapgen.ts"
    text = read(rel)
    if "startingTechs(" in text:
        print(f"[SKIP] {rel} (artiq yenilenib)")
        return
    if "from './techs'" in text:
        text = re.sub(
            r"import\s*\{([^}]+)\}\s*from\s*'./techs';",
            lambda m: f"import {{{m.group(1).strip()}, startingTechs }} from './techs';",
            text,
            count=1,
        )
    else:
        text = "import { startingTechs } from './techs';\n" + text
    text = text.replace("techs: [civ.startTech],", "techs: startingTechs(po.civId),", 1)
    write(rel, text)


def patch_rules_ts() -> None:
    rel = "src/game/rules.ts"
    text = read(rel)
    if "cityBarracksLevel" in text:
        print(f"[SKIP] {rel} (artiq yenilenib)")
        return

    # 1. isWorkplace
    text = re.sub(
        r"export function isWorkplace\([^)]*\): boolean \{\s*return [^;]+;\s*\}",
        """export function isWorkplace(type: BuildingType): boolean {
  return type !== 'road' && type !== 'walls' && type !== 'port' && type !== 'market' && type !== 'barracks';
}

export function cityBarracksLevel(s: GameState, cityId: string): number {
  let lvl = 0;
  for (const t of s.tiles) {
    if (t.ownerCity === cityId && t.building?.type === 'barracks') {
      lvl = Math.max(lvl, Math.min(MAX_BUILDING_LEVEL, t.building.level ?? 1));
    }
  }
  return lvl;
}

export function unitBarracksLevel(ut: UnitType): number {
  const map = (unitsJson as { barracksUnitLevel?: Record<string, number> }).barracksUnitLevel ?? {};
  return ut in map ? map[ut] : 2;
}

export function armyCap(s: GameState, pid: string): number {
  let bonus = 0;
  for (const t of s.tiles) {
    if (t.owner === pid && t.building?.type === 'barracks' && (t.building.level ?? 1) >= MAX_BUILDING_LEVEL) bonus++;
  }
  return villagerCap(s, pid) + bonus;
}""",
        text,
        count=1,
    )

    # 2. canTrainSoldier -> armyCap
    text = text.replace(
        "return armyCount(s, pid) < villagerCap(s, pid);",
        "return armyCount(s, pid) < armyCap(s, pid);",
        1,
    )

    # 3. upgradeCost -> barracks
    text = text.replace(
        "if (!b || !isWorkplace(b.type)) return null;",
        """if (b?.type === 'barracks') {
    const lvl = b.level ?? 1;
    if (lvl >= MAX_BUILDING_LEVEL) return null;
    const c = { ...(buildingsJson as { barracksUpgradeCost: Partial<Resources>[] }).barracksUpgradeCost[lvl - 1] };
    return cheaper(p, c);
  }
  if (!b || !isWorkplace(b.type)) return null;""",
        1,
    )

    # 4. upgradeBlockerInfo -> barracks
    text = text.replace(
        "!(isWorkplace(b.type) || b.type === 'port')",
        "!(isWorkplace(b.type) || b.type === 'port' || b.type === 'barracks')",
        1,
    )
    text = text.replace(
        "b.type === 'port' ? PORT_LEVEL_TECH[lvl - 1] : LEVEL_TECH[b.type][lvl - 1]",
        "b.type === 'port' ? PORT_LEVEL_TECH[lvl - 1] : b.type === 'barracks' ? (buildingsJson as { barracksLevelTech: string[] }).barracksLevelTech[lvl - 1] : LEVEL_TECH[b.type][lvl - 1]",
        1,
    )

    # 5. trainableUnits
    text = re.sub(
        r"export function trainableUnits\(s: GameState, p: Player, city: City\): UnitType\[\] \{[\s\S]*?\n\}",
        """export function trainableUnits(s: GameState, p: Player, city: City): UnitType[] {
  const bLvl = cityBarracksLevel(s, city.id);
  const list: UnitType[] = bLvl === 0 ? ['militia'] : ['warrior'];
  for (const id of p.techs) {
    for (const ut of ALL_TECHS[id]?.unlocksUnits ?? []) {
      if (!list.includes(ut)) list.push(ut);
    }
  }
  const banned: UnitType[] = p.civId === 'persia' ? ['horseArcher'] : [];
  return list.filter((ut) => {
    if (banned.includes(ut)) return false;
    if (isNaval(ut)) return !!freePort(s, city, SHIP_PORT_LEVEL[ut] ?? 1);
    if (bLvl === 0) return ut === 'militia';
    return ut !== 'militia' && unitBarracksLevel(ut) <= bLvl;
  });
}""",
        text,
        count=1,
    )

    # 6. buildableHere -> barracks
    text = re.sub(
        r"(if \(t\.terrain === 'field' && !res && unlocked\.has\('market'\)[^\n]+\n)",
        r"\1  if (t.terrain === 'field' && !res && t.ownerCity && cityBarracksLevel(s, t.ownerCity) === 0) out.push('barracks');\n",
        text,
        count=1,
    )
    write(rel, text)


def patch_turn_ts() -> None:
    rel = "src/game/turn.ts"
    text = read(rel)
    if "cityBarracksLevel" in text:
        print(f"[SKIP] {rel} (artiq yenilenib)")
        return
    text = re.sub(
        r"import\s*\{([^}]+)\}\s*from\s*'./rules';",
        lambda m: f"import {{{m.group(1).strip()}, cityBarracksLevel, unitBarracksLevel }} from './rules';",
        text,
        count=1,
    )
    text = text.replace(
        "if (!trainableUnits(s, p, c).includes(o.unitType)) return fail(ev, p, 'Bu vahid açılmayıb');",
        """if (!naval && o.unitType !== 'militia') {
        const bLvl = cityBarracksLevel(s, c.id);
        const needB = unitBarracksLevel(o.unitType);
        if (bLvl === 0) return fail(ev, p, '{city}: bu şəhərin qışlası yoxdur – ordu üçün Qışla tik', { city: c.name });
        if (bLvl < needB) return fail(ev, p, '{city}: bu vahid üçün Qışla {n}-ci səviyyədə olmalıdır', { city: c.name, n: String(needB) });
      }
      if (!trainableUnits(s, p, c).includes(o.unitType)) return fail(ev, p, 'Bu vahid açılmayıb');""",
        1,
    )
    text = text.replace(
        "if (c && c.owner === p.id && b.type !== 'port') growCity(s, p, c, 1, ev);",
        "if (c && c.owner === p.id && b.type !== 'port' && b.type !== 'barracks') growCity(s, p, c, 1, ev);",
        1,
    )
    write(rel, text)


def patch_ai_ts() -> None:
    rel = "src/game/ai.ts"
    text = read(rel)
    if "'barracks'" in text:
        print(f"[SKIP] {rel} (artiq yenilenib)")
        return
    text = text.replace(
        "  // 2. one market per city once it is known (trade and caravans)",
        """  // 1b. one barracks per city so AI can train an army
  if (canAfford(p.resources, buildingCost(p, 'barracks')))
    for (const c of citiesOf(s, pid)) {
      const spot = s.tiles.find((t) => t.ownerCity === c.id && buildableHere(s, p, t).includes('barracks'));
      if (spot && tryOrder({ kind: 'build', x: spot.x, y: spot.y, building: 'barracks' })) break;
    }

  // 2. one market per city once it is known (trade and caravans)""",
        1,
    )
    text = text.replace(
        "  // 2d. ports: raise them once the sea techs allow (more ship places, bigger ships)",
        """  // 2c. barracks: raise them when smithing / armor are ready
  for (const t of s.tiles) {
    if (t.owner !== pid || t.building?.type !== 'barracks' || upgradeBlocker(p, t)) continue;
    const cost = upgradeCost(p, t);
    if (cost && canAfford(p.resources, cost)) tryOrder({ kind: 'upgrade', x: t.x, y: t.y });
  }

  // 2d. ports: raise them once the sea techs allow (more ship places, bigger ships)""",
        1,
    )
    text = text.replace("'spearman']", "'spearman', 'militia']")
    write(rel, text)


def patch_data_gd() -> None:
    rel = "godot/engine/data.gd"
    old = """static func researched_count(techs_list: Array, civ_id: String) -> int:
\tvar start: String = civs[civ_id].startTech
\tvar n := 0
\tfor t in techs_list:
\t\tif t != start:
\t\t\tn += 1
\treturn n"""
    new = """static func starting_techs(civ_id: String) -> Array:
\tensure()
\tvar c: Dictionary = civs[civ_id]
\tvar start_id := civ_tech_id(civ_id, c.startTech)
\tvar out: Array = [start_id]
\tvar start_units := {}
\tvar st = all_techs.get(start_id)
\tif st != null:
\t\tfor u in st.get("unlocksUnits", []):
\t\t\tstart_units[u] = true
\tif start_id != c.startTech:
\t\tvar raw_st = all_techs.get(c.startTech)
\t\tif raw_st != null:
\t\t\tfor u in raw_st.get("unlocksUnits", []):
\t\t\t\tstart_units[u] = true
\tif start_units.is_empty():
\t\treturn out
\tfor t in tree_for(civ_id):
\t\tif t.get("unique", false):
\t\t\tcontinue
\t\tvar uu: Array = t.get("unlocksUnits", [])
\t\tvar ub: Array = t.get("unlocksBuildings", [])
\t\tif uu.is_empty() or not ub.is_empty():
\t\t\tcontinue
\t\tvar all_known := true
\t\tfor u in uu:
\t\t\tif not start_units.has(u):
\t\t\t\tall_known = false
\t\t\t\tbreak
\t\tif all_known and not out.has(t.id):
\t\t\tout.append(t.id)
\treturn out


static func researched_count(techs_list: Array, civ_id: String) -> int:
\tvar free := starting_techs(civ_id)
\tvar n := 0
\tfor t in techs_list:
\t\tif not free.has(t):
\t\t\tn += 1
\treturn n"""
    patch_once(rel, old, new, "static func starting_techs")


def patch_mapgen_gd() -> None:
    patch_once(
        "godot/engine/mapgen.gd",
        '"techs": [civ.startTech],',
        '"techs": Data.starting_techs(po.civId),',
        "Data.starting_techs",
    )


def patch_rules_gd() -> None:
    rel = "godot/engine/rules.gd"
    text = read(rel)
    if "city_barracks_level" in text:
        print(f"[SKIP] {rel} (artiq yenilenib)")
        return

    text = text.replace(
        'static func is_workplace(type: String) -> bool:\n\treturn type != "road" and type != "walls" and type != "port" and type != "market"',
        '''static func is_workplace(type: String) -> bool:
\treturn type != "road" and type != "walls" and type != "port" and type != "market" and type != "barracks"


static func city_barracks_level(s: Dictionary, city_id: String) -> int:
\tvar lvl := 0
\tfor t in s.tiles:
\t\tvar b = t.get("building")
\t\tif t.get("ownerCity") == city_id and b != null and b.type == "barracks":
\t\t\tlvl = maxi(lvl, clampi(int(b.get("level", 1)), 1, max_level()))
\treturn lvl


static func unit_barracks_level(ut: String) -> int:
\tData.ensure()
\tvar m: Dictionary = Data.units.get("barracksUnitLevel", {})
\tif m.has(ut):
\t\treturn int(m[ut])
\treturn 2


static func army_cap(s: Dictionary, pid: String) -> int:
\tvar bonus := 0
\tfor t in s.tiles:
\t\tvar b = t.get("building")
\t\tif t.get("owner") == pid and b != null and b.type == "barracks" and int(b.get("level", 1)) >= max_level():
\t\t\tbonus += 1
\treturn villager_cap(s, pid) + bonus''',
        1,
    )

    text = text.replace(
        "return army_count(s, pid) < villager_cap(s, pid)",
        "return army_count(s, pid) < army_cap(s, pid)",
        1,
    )

    text = text.replace(
        "\tif b == null or not is_workplace(b.type):",
        '''\tif b != null and b.type == "barracks":
\t\tvar blvl: int = b.get("level", 1)
\t\tif blvl >= max_level():
\t\t\treturn null
\t\tvar bc: Dictionary = Data.buildings.barracksUpgradeCost[blvl - 1].duplicate()
\t\treturn cheaper(p, bc)
\tif b == null or not is_workplace(b.type):''',
        1,
    )

    text = text.replace(
        'not (is_workplace(b.type) or b.type == "port")',
        'not (is_workplace(b.type) or b.type == "port" or b.type == "barracks")',
        1,
    )
    text = text.replace(
        'var tech: String = Data.buildings.portLevelTech[lvl - 1] if b.type == "port" else Data.buildings.levelTech[b.type][lvl - 1]',
        'var tech: String = Data.buildings.portLevelTech[lvl - 1] if b.type == "port" else (Data.buildings.barracksLevelTech[lvl - 1] if b.type == "barracks" else Data.buildings.levelTech[b.type][lvl - 1])',
        1,
    )

    old_trainable = '''static func trainable_units(s: Dictionary, p: Dictionary, city: Dictionary) -> Array:
\tData.ensure()
\tvar list := ["warrior"]
\tfor id in p.techs:
\t\tvar tech = Data.all_techs.get(id)
\t\tif tech == null:
\t\t\tcontinue
\t\tfor ut in tech.get("unlocksUnits", []):
\t\t\tif not list.has(ut):
\t\t\t\tlist.append(ut)
\tvar banned := ["horseArcher"] if p.civId == "persia" else []
\tvar out := []
\tfor ut in list:
\t\tif banned.has(ut):
\t\t\tcontinue
\t\tif is_naval(ut) and free_port(s, city, int(Data.units.shipPortLevel.get(ut, 1))) == null:
\t\t\tcontinue
\t\tout.append(ut)
\treturn out'''
    new_trainable = '''static func trainable_units(s: Dictionary, p: Dictionary, city: Dictionary) -> Array:
\tData.ensure()
\tvar b_lvl := city_barracks_level(s, city.id)
\tvar list := ["militia"] if b_lvl == 0 else ["warrior"]
\tfor id in p.techs:
\t\tvar tech = Data.all_techs.get(id)
\t\tif tech == null:
\t\t\tcontinue
\t\tfor ut in tech.get("unlocksUnits", []):
\t\t\tif not list.has(ut):
\t\t\t\tlist.append(ut)
\tvar banned := ["horseArcher"] if p.civId == "persia" else []
\tvar out := []
\tfor ut in list:
\t\tif banned.has(ut):
\t\t\tcontinue
\t\tif is_naval(ut):
\t\t\tif free_port(s, city, int(Data.units.shipPortLevel.get(ut, 1))) != null:
\t\t\t\tout.append(ut)
\t\t\tcontinue
\t\tif b_lvl == 0:
\t\t\tif ut == "militia":
\t\t\t\tout.append(ut)
\t\telif ut != "militia" and unit_barracks_level(ut) <= b_lvl:
\t\t\tout.append(ut)
\treturn out'''
    if old_trainable not in text:
        raise RuntimeError("trainable_units bloku tapilmadi (godot/engine/rules.gd)")
    text = text.replace(old_trainable, new_trainable, 1)

    text = text.replace(
        '\tif t.terrain == "field" and res == null and unlocked.has("market") and t.get("ownerCity") and not city_has_market(s, t.ownerCity):\n\t\tout.append("market")',
        '\tif t.terrain == "field" and res == null and unlocked.has("market") and t.get("ownerCity") and not city_has_market(s, t.ownerCity):\n\t\tout.append("market")\n\tif t.terrain == "field" and res == null and t.get("ownerCity") and city_barracks_level(s, t.ownerCity) == 0:\n\t\tout.append("barracks")',
        1,
    )
    write(rel, text)


def patch_turn_gd() -> None:
    rel = "godot/engine/turn.gd"
    text = read(rel)
    if "city_barracks_level" in text:
        print(f"[SKIP] {rel} (artiq yenilenib)")
        return
    text = text.replace(
        "\t\t\tif not Rules.trainable_units(s, p, c).has(o.unitType):",
        '''\t\t\tif not naval and o.unitType != "militia":
\t\t\t\tvar b_lvl := Rules.city_barracks_level(s, c.id)
\t\t\t\tvar need_b := Rules.unit_barracks_level(o.unitType)
\t\t\t\tif b_lvl == 0:
\t\t\t\t\treturn _fail(ev, p, "{city}: bu şəhərin qışlası yoxdur – ordu üçün Qışla tik", {"city": c.name})
\t\t\t\tif b_lvl < need_b:
\t\t\t\t\treturn _fail(ev, p, "{city}: bu vahid üçün Qışla {n}-ci səviyyədə olmalıdır", {"city": c.name, "n": str(need_b)})
\t\t\tif not Rules.trainable_units(s, p, c).has(o.unitType):''',
        1,
    )
    text = text.replace(
        'if c != null and c.get("owner") == p.id and b.type != "port":',
        'if c != null and c.get("owner") == p.id and b.type != "port" and b.type != "barracks":',
        1,
    )
    write(rel, text)


def patch_ai_gd() -> None:
    rel = "godot/engine/ai.gd"
    text = read(rel)
    if '"barracks"' in text:
        print(f"[SKIP] {rel} (artiq yenilenib)")
        return
    text = text.replace(
        "\t# 2. one market per city",
        '''\t# 1b. one barracks per city
\tif Rules.can_afford(p.resources, Rules.building_cost(p, "barracks")):
\t\tfor c in Rules.cities_of(s, pid):
\t\t\tvar spot = null
\t\t\tfor t in s.tiles:
\t\t\t\tif t.get("ownerCity") == c.id and Rules.buildable_here(s, p, t).has("barracks"):
\t\t\t\t\tspot = t
\t\t\t\t\tbreak
\t\t\tif spot != null and try_order.call({"kind": "build", "x": spot.x, "y": spot.y, "building": "barracks"}):
\t\t\t\tbreak

\t# 2. one market per city''',
        1,
    )
    text = text.replace(
        "\t# 2d. ports",
        '''\t# 2c. barracks upgrade
\tfor t in s.tiles:
\t\tvar b = t.get("building")
\t\tif t.get("owner") != pid or b == null or b.type != "barracks" or Rules.upgrade_blocker(p, t) != null:
\t\t\tcontinue
\t\tvar cost = Rules.upgrade_cost(p, t)
\t\tif cost != null and Rules.can_afford(p.resources, cost):
\t\t\ttry_order.call({"kind": "upgrade", "x": t.x, "y": t.y})

\t# 2d. ports''',
        1,
    )
    text = text.replace('"spearman"]', '"spearman", "militia"]')
    write(rel, text)


def main() -> None:
    patch_buildings_json()
    patch_units_json()
    sync_shared()
    patch_types_ts()
    patch_techs_ts()
    patch_mapgen_ts()
    patch_rules_ts()
    patch_turn_ts()
    patch_ai_ts()
    patch_data_gd()
    patch_mapgen_gd()
    patch_rules_gd()
    patch_turn_gd()
    patch_ai_gd()
    print("\nHamisi ugurla yenilendi! Indi git add -A && git commit && git push ede bilersen.")


if __name__ == "__main__":
    main()