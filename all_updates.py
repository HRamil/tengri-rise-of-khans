#!/usr/bin/env python3
"""
Tengri: War of Khans — Yekun Toplu Yenileme (Tek Skript, Python 3.8+)

Tetbiq edilen butun yenilikler:
1. Limitsiz Qisla tikmek + esgerler yalniz BOS Qisladan cixir (ustunde adam varsa cixmir)
2. Qisla tikilenden sonra da Muhafizeci (militia) seher merkezinden hemise cixa bilir (ucuz 1 erzaq)
3. Gemi limiti ve liman sayi hem sol HUD kartinda (game.gd), hem seher panelinde (tile_panel.gd) gosterilir
4. Kendlinin avtomatik ise getmesi legv olunur (game.gd)
5. Her hokmdar ucun ferdi portret yuklenmesi (res://art/portraits/<civ>_<0|1|2>.webp, yoxdursa <civ>.webp)
6. Reng temasi legv olunur (torpaqlar tebii rengde qalir), oz serhedlerin parlaq ag xetle (qonsular
   ince krem qiriq xetle) gosterilir + butun binalarda ve seherlerde dovlet bayraqlari asilir (map2d.gd, game.gd)
7. Qislalarin her seviyyesine gore (Sv 1, Sv 2, Sv 3) ferqli izometrik gorunus + zedelenmis binalarda mini can bari
8. Seher merkezinden basqa seviyyelenen butun binalarin (Tarla, Bag, Oduncu, Qisla, Meden, Liman, Baliqci,
   Ovcu, Bazar ve s.) cani her seviyyesinde artir (TS + GDScript)
9. Yukseltme telebleri (Qisla ve butun binalar) deqiq texnologiya adi ve Arasdirma qolu ile aydin gosterilir;
   shared/buildings.json -> barracksLevelTech movcud shared/techs.json ID-lerine avtomatik dogrulanir
10. shared/rulers.json (+ godot/shared/rulers.json) 51 dovletin yeni 3 hokmdar siyahisi ile yenilenir
11. Tutulan kendlerin "Kend 29" kimi adsiz qalmamasi ucun avtomatik seher adi generatoru (TS + GDScript)
12. shared/ -> godot/shared/ sinxronizasiyasi ve conformance testlerinin (games.json) avtomatik yenilenmesi

Layihənin kok qovlugunda ise sal:
    python all_updates.py
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent


def read(rel):
    return (ROOT / rel).read_text(encoding="utf-8")


def write(rel, text):
    (ROOT / rel).write_text(text, encoding="utf-8")
    print("[OK] {}".format(rel))


def sync_shared(filename):
    src = ROOT / "shared" / filename
    dst = ROOT / "godot" / "shared" / filename
    if src.exists() and dst.parent.exists():
        shutil.copy2(str(src), str(dst))
        print("[OK] godot/shared/{} (synced)".format(filename))


# ==============================================================================
# 0. shared/buildings.json — barracksLevelTech ID-lerini shared/techs.json ile dogrula
# ==============================================================================
def verify_barracks_techs():
    b_rel = "shared/buildings.json"
    t_rel = "shared/techs.json"
    if not (ROOT / b_rel).exists() or not (ROOT / t_rel).exists():
        return
    bdata = json.loads(read(b_rel))
    tdata = json.loads(read(t_rel))

    # Collect all valid tech IDs (supporting dict or list layouts)
    valid_techs = {}
    if isinstance(tdata, dict):
        for k, v in tdata.items():
            if isinstance(v, dict):
                valid_techs[k] = v
                if "id" in v:
                    valid_techs[v["id"]] = v
            elif isinstance(v, list):
                for item in v:
                    if isinstance(item, dict) and "id" in item:
                        valid_techs[item["id"]] = item
    elif isinstance(tdata, list):
        for item in tdata:
            if isinstance(item, dict) and "id" in item:
                valid_techs[item["id"]] = item

    cur = bdata.get("barracksLevelTech", ["smithing", "armor"])
    fixed = list(cur)

    # If a tech ID in barracksLevelTech is missing from techs.json, pick the real tier-2 / tier-3 war tech
    war_techs = [
        (tid, t) for tid, t in valid_techs.items()
        if isinstance(t, dict) and not t.get("unique") and str(t.get("branch", "")).lower() in ("war", "military", "army", "combat", "herbi")
    ]
    war_techs.sort(key=lambda x: int(x[1].get("tier", 1)))

    for idx, tid in enumerate(cur):
        if tid not in valid_techs:
            want_tier = idx + 2
            cand = [x[0] for x in war_techs if int(x[1].get("tier", 1)) == want_tier and x[0] not in fixed]
            if not cand:
                cand = [x[0] for x in war_techs if x[0] not in fixed]
            if cand:
                print("[FIX] barracksLevelTech[{}]: '{}' techs.json-da tapilmadi -> '{}' ile evez edildi".format(idx, tid, cand[0]))
                fixed[idx] = cand[0]

    if fixed != cur:
        bdata["barracksLevelTech"] = fixed
        write(b_rel, json.dumps(bdata, ensure_ascii=False, indent=2) + "\n")
        sync_shared("buildings.json")
    else:
        names = [valid_techs.get(tid, {}).get("name", tid) for tid in fixed]
        print("[OK] barracksLevelTech dogrulandi: {} ({})".format(fixed, names))


# ==============================================================================
# 1. src/game/rules.ts — Limitsiz Qisla, bos qisla, bina cani (seviyyeye gore)
# ==============================================================================
def patch_rules_ts():
    rel = "src/game/rules.ts"
    text = read(rel)

    if "export function freeBarracks" not in text:
        m = re.search(r"export function cityBarracksLevel\([\s\S]*?\n\}", text)
        if not m:
            raise RuntimeError("cityBarracksLevel tapilmadi (src/game/rules.ts)")
        helper = """

export function freeBarracks(s: GameState, city: City, minLevel = 1): Tile | undefined {
  return s.tiles.find(
    (t) =>
      t.ownerCity === city.id &&
      t.building?.type === 'barracks' &&
      Math.min(MAX_BUILDING_LEVEL, t.building.level ?? 1) >= minLevel &&
      !unitAt(s, t.x, t.y),
  );
}"""
        text = text[:m.end()] + helper + text[m.end():]

    text = re.sub(
        r"if \(t\.terrain === 'field' && (!t\.resource|!res) && t\.ownerCity && cityBarracksLevel\(s, t\.ownerCity\) === 0\) out\.push\('barracks'\);",
        r"if (t.terrain === 'field' && \1 && t.ownerCity) out.push('barracks');",
        text,
        count=1,
    )

    m = re.search(r"export function trainableUnits\(s: GameState, p: Player, city: City\): UnitType\[\] \{[\s\S]*?\n\}", text)
    if not m:
        raise RuntimeError("trainableUnits tapilmadi (src/game/rules.ts)")
    new_fn = """export function trainableUnits(s: GameState, p: Player, city: City): UnitType[] {
  const bLvl = cityBarracksLevel(s, city.id);
  const list: UnitType[] = bLvl === 0 ? ['militia'] : ['militia', 'warrior'];
  for (const id of p.techs) {
    for (const ut of ALL_TECHS[id]?.unlocksUnits ?? []) {
      if (!list.includes(ut)) list.push(ut);
    }
  }
  const banned: UnitType[] = p.civId === 'persia' ? ['horseArcher'] : [];
  return list.filter((ut) => {
    if (banned.includes(ut)) return false;
    if (isNaval(ut)) return !!freePort(s, city, SHIP_PORT_LEVEL[ut] ?? 1);
    if (ut === 'militia') return true;
    return bLvl > 0 && !!freeBarracks(s, city, unitBarracksLevel(ut));
  });
}"""
    text = text[:m.start()] + new_fn + text[m.end():]

    # buildingMaxHp scales with building level for ALL non-city-center buildings
    if "// TENGRI_SCALED_BUILDING_HP" not in text:
        m_hp = re.search(
            r"(export function buildingMaxHp\s*\(([^)]+)\)\s*(?::\s*number\s*)?\{)([\s\S]*?)(\n\})",
            text,
        )
        if m_hp:
            param_name = m_hp.group(2).split(":")[0].strip()
            body = m_hp.group(3)
            ret_matches = list(re.finditer(r"return\s+([^;]+);", body))
            if ret_matches:
                last_ret = ret_matches[-1]
                base_expr = last_ret.group(1).strip()
                scaled_ret = (
                    "// TENGRI_SCALED_BUILDING_HP\n"
                    "  const _baseHp = ({base});\n"
                    "  const _lvl = Math.max(1, Math.min(MAX_BUILDING_LEVEL, ({p}?.level ?? 1)));\n"
                    "  const _isBar = {p}?.type === 'barracks';\n"
                    "  const _bonus = _lvl === 1 ? (_isBar ? 4 : 2) : _lvl === 2 ? (_isBar ? 6 : 3) : (_isBar ? 10 : 5);\n"
                    "  return _baseHp * _lvl + _bonus;"
                ).format(base=base_expr, p=param_name)
                new_body = body[:last_ret.start()] + scaled_ret + body[last_ret.end():]
                text = text[:m_hp.start(3)] + new_body + text[m_hp.end(3):]
                print("[OK] src/game/rules.ts -> buildingMaxHp seviyyeye gore artirildi")

    write(rel, text)


# ==============================================================================
# 2. src/game/turn.ts — Bos qisladan spawn, upgrade zamani HP artimi, kend adi
# ==============================================================================
def patch_turn_ts():
    rel = "src/game/turn.ts"
    text = read(rel)

    if "freeBarracks" not in text:
        text = text.replace(
            "cityBarracksLevel, unitBarracksLevel",
            "cityBarracksLevel, unitBarracksLevel, freeBarracks",
            1,
        )

    old_block = """      if (!naval && unitAt(s, c.x, c.y)) return fail(ev, p, '{city}: şəhər xanası doludur', { city: c.name });
      if (!naval && o.unitType !== 'militia') {
        const bLvl = cityBarracksLevel(s, c.id);
        const needB = unitBarracksLevel(o.unitType);
        if (bLvl === 0) return fail(ev, p, '{city}: bu şəhərin qışlası yoxdur – ordu üçün Qışla tik', { city: c.name });
        if (bLvl < needB) return fail(ev, p, '{city}: bu vahid üçün Qışla {n}-ci səviyyədə olmalıdır', { city: c.name, n: String(needB) });
      }"""
    new_block = """      const isMilitia = o.unitType === 'militia';
      const bar = !naval && !isMilitia ? freeBarracks(s, c, unitBarracksLevel(o.unitType)) : undefined;
      if (!naval && isMilitia && unitAt(s, c.x, c.y)) return fail(ev, p, '{city}: şəhər xanası doludur', { city: c.name });
      if (!naval && !isMilitia) {
        const bLvl = cityBarracksLevel(s, c.id);
        const needB = unitBarracksLevel(o.unitType);
        if (bLvl === 0) return fail(ev, p, '{city}: bu şəhərin qışlası yoxdur – ordu üçün Qışla tik', { city: c.name });
        if (bLvl < needB) return fail(ev, p, '{city}: bu vahid üçün Qışla {n}-ci səviyyədə olmalıdır', { city: c.name, n: String(needB) });
        if (!bar) return fail(ev, p, '{city}: boş qışla yoxdur – əsgəri qışladan çək və ya yeni qışla tik', { city: c.name });
      }"""
    if "const bar = !naval" not in text:
        if old_block not in text:
            raise RuntimeError("train bloku tapilmadi (src/game/turn.ts)")
        text = text.replace(old_block, new_block, 1)

    text = text.replace(
        "port ? port.x : c.x, port ? port.y : c.y",
        "port ? port.x : bar ? bar.x : c.x, port ? port.y : bar ? bar.y : c.y",
        1,
    )

    if "// TENGRI_UPGRADE_HP_BUMP" not in text:
        m_up = re.search(r"(\bb\.level\s*=\s*(?:\(b\.level\s*\?\?\s*1\)|b\.level)\s*\+\s*1\s*;)", text)
        if m_up:
            bump = (
                "\n      // TENGRI_UPGRADE_HP_BUMP\n"
                "      if (b.hp != null) {\n"
                "        const _prevMax = buildingMaxHp({ ...b, level: Math.max(1, (b.level ?? 2) - 1) });\n"
                "        const _nextMax = buildingMaxHp(b);\n"
                "        b.hp = Math.min(_nextMax, b.hp + Math.max(0, _nextMax - _prevMax));\n"
                "      }"
            )
            text = text[:m_up.end()] + bump + text[m_up.end():]
            print("[OK] src/game/turn.ts -> bina yukseldilende movcud can da artir")

    if "function nextFallbackCityName" not in text:
        fallback_fn = """
const _CITY_PREFIXES = ['Yeni ', 'Şərqi ', 'Qərbi ', 'Yuxarı ', 'Aşağı ', 'Böyük ', 'Kiçik ', 'Qala '];
function nextFallbackCityName(s: GameState, civCityNames: string[]): string {
  const used = new Set(s.cities.map((cc) => cc.name));
  for (const nm of civCityNames) {
    if (!used.has(nm)) return nm;
  }
  for (const pre of _CITY_PREFIXES) {
    for (const nm of civCityNames) {
      const cand = pre + nm;
      if (!used.has(cand)) return cand;
    }
  }
  return (civCityNames[0] ?? 'Şəhər') + ' ' + String(s.cities.length + 1);
}
"""
        imp_end = 0
        for m_imp in re.finditer(r"^import\s+.*?;\s*$", text, re.MULTILINE):
            imp_end = m_imp.end()
        if imp_end > 0:
            text = text[:imp_end] + "\n" + fallback_fn + text[imp_end:]

        pat = r"(civ\.cityNames\.find\(\(n\)\s*=>\s*!s\.cities\.some\(\([^)]+\)\s*=>\s*[^)]+\)\))"
        if re.search(pat, text):
            text = re.sub(pat, r"(\1 ?? nextFallbackCityName(s, civ.cityNames))", text, count=1)
            print("[OK] src/game/turn.ts -> adsiz kendler ucun avtomatik seher adi elave edildi")

    write(rel, text)


# ==============================================================================
# 3. src/game/ai.ts — AI artiq limitsiz qisla tikmir
# ==============================================================================
def patch_ai_ts():
    rel = "src/game/ai.ts"
    text = read(rel)
    old_ai_b = "const spot = s.tiles.find((t) => t.ownerCity === c.id && buildableHere(s, p, t).includes('barracks'));"
    new_ai_b = "if (cityBarracksLevel(s, c.id) > 0) continue;\n      const spot = s.tiles.find((t) => t.ownerCity === c.id && buildableHere(s, p, t).includes('barracks'));"
    if "cityBarracksLevel(s, c.id) > 0" not in text:
        if "cityBarracksLevel" not in text:
            text = re.sub(
                r"import\s*\{([^}]+)\}\s*from\s*'./rules';",
                lambda m: "import {" + m.group(1).rstrip().rstrip(",") + ", cityBarracksLevel } from './rules';",
                text,
                count=1,
            )
        text = text.replace(old_ai_b, new_ai_b, 1)

    text = text.replace(
        "if (b === 'road' || b === 'walls' || b === 'port') continue;",
        "if (b === 'road' || b === 'walls' || b === 'port' || b === 'barracks') continue;",
        1,
    )
    write(rel, text)


# ==============================================================================
# 4. godot/engine/rules.gd — Limitsiz Qisla, bos qisla, bina cani (seviyyeye gore)
# ==============================================================================
def patch_rules_gd():
    rel = "godot/engine/rules.gd"
    text = read(rel)

    if "static func free_barracks" not in text:
        m = re.search(r"static func city_barracks_level\([\s\S]*?\n\treturn lvl", text)
        if not m:
            raise RuntimeError("city_barracks_level tapilmadi (godot/engine/rules.gd)")
        helper = """


static func free_barracks(s: Dictionary, city: Dictionary, min_level := 1):
\tfor t in s.tiles:
\t\tvar b = t.get("building")
\t\tif t.get("ownerCity") == city.id and b != null and b.type == "barracks" and clampi(int(b.get("level", 1)), 1, max_level()) >= min_level and unit_at(s, t.x, t.y) == null:
\t\t\treturn t
\treturn null"""
        text = text[:m.end()] + helper + text[m.end():]

    text = text.replace(
        '\tif t.terrain == "field" and res == null and t.get("ownerCity") and city_barracks_level(s, t.ownerCity) == 0:\n\t\tout.append("barracks")',
        '\tif t.terrain == "field" and res == null and t.get("ownerCity"):\n\t\tout.append("barracks")',
        1,
    )

    m = re.search(r"static func trainable_units\(s: Dictionary, p: Dictionary, city: Dictionary\) -> Array:[\s\S]*?\n\treturn out", text)
    if not m:
        raise RuntimeError("trainable_units tapilmadi (godot/engine/rules.gd)")
    new_gd_fn = '''static func trainable_units(s: Dictionary, p: Dictionary, city: Dictionary) -> Array:
\tData.ensure()
\tvar b_lvl := city_barracks_level(s, city.id)
\tvar list := ["militia"] if b_lvl == 0 else ["militia", "warrior"]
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
\t\tif ut == "militia":
\t\t\tout.append(ut)
\t\telif b_lvl > 0 and free_barracks(s, city, unit_barracks_level(ut)) != null:
\t\t\tout.append(ut)
\treturn out'''
    text = text[:m.start()] + new_gd_fn + text[m.end():]

    if "# TENGRI_SCALED_BUILDING_HP" not in text:
        m_hp = re.search(
            r"(static func building_max_hp\s*\(([^)]+)\)\s*(?:->\s*int\s*)?:)([\s\S]*?)(?=\nstatic func |\nfunc |\Z)",
            text,
        )
        if m_hp:
            param_name = m_hp.group(2).split(":")[0].strip()
            body = m_hp.group(3)
            ret_matches = list(re.finditer(r"^\treturn\s+(.+)$", body, re.MULTILINE))
            if ret_matches:
                last_ret = ret_matches[-1]
                base_expr = last_ret.group(1).strip()
                scaled_ret = (
                    "\t# TENGRI_SCALED_BUILDING_HP\n"
                    "\tvar _base_hp: int = int({base})\n"
                    "\tvar _lvl: int = clampi(int({p}.get(\"level\", 1)) if {p} != null else 1, 1, max_level())\n"
                    "\tvar _is_bar: bool = ({p} != null and str({p}.get(\"type\", \"\")) == \"barracks\")\n"
                    "\tvar _bonus: int = (4 if _is_bar else 2) if _lvl == 1 else ((6 if _is_bar else 3) if _lvl == 2 else (10 if _is_bar else 5))\n"
                    "\treturn _base_hp * _lvl + _bonus"
                ).format(base=base_expr, p=param_name)
                new_body = body[:last_ret.start()] + scaled_ret + body[last_ret.end():]
                text = text[:m_hp.start(3)] + new_body + text[m_hp.end(3):]
                print("[OK] godot/engine/rules.gd -> building_max_hp seviyyeye gore artirildi")

    write(rel, text)


# ==============================================================================
# 5. godot/engine/turn.gd — Bos qisladan spawn, upgrade zamani HP artimi, kend adi
# ==============================================================================
def patch_turn_gd():
    rel = "godot/engine/turn.gd"
    text = read(rel)

    old_gd = '''\t\t\tif not naval and Rules.unit_at(s, c.x, c.y) != null:
\t\t\t\treturn _fail(ev, p, "{city}: şəhər xanası doludur", {"city": c.name})
\t\t\tif not naval and o.unitType != "militia":
\t\t\t\tvar b_lvl := Rules.city_barracks_level(s, c.id)
\t\t\t\tvar need_b := Rules.unit_barracks_level(o.unitType)
\t\t\t\tif b_lvl == 0:
\t\t\t\t\treturn _fail(ev, p, "{city}: bu şəhərin qışlası yoxdur – ordu üçün Qışla tik", {"city": c.name})
\t\t\t\tif b_lvl < need_b:
\t\t\t\t\treturn _fail(ev, p, "{city}: bu vahid üçün Qışla {n}-ci səviyyədə olmalıdır", {"city": c.name, "n": str(need_b)})'''
    new_gd = '''\t\t\tvar is_militia: bool = o.unitType == "militia"
\t\t\tvar bar = Rules.free_barracks(s, c, Rules.unit_barracks_level(o.unitType)) if (not naval and not is_militia) else null
\t\t\tif not naval and is_militia and Rules.unit_at(s, c.x, c.y) != null:
\t\t\t\treturn _fail(ev, p, "{city}: şəhər xanası doludur", {"city": c.name})
\t\t\tif not naval and not is_militia:
\t\t\t\tvar b_lvl := Rules.city_barracks_level(s, c.id)
\t\t\t\tvar need_b := Rules.unit_barracks_level(o.unitType)
\t\t\t\tif b_lvl == 0:
\t\t\t\t\treturn _fail(ev, p, "{city}: bu şəhərin qışlası yoxdur – ordu üçün Qışla tik", {"city": c.name})
\t\t\t\tif b_lvl < need_b:
\t\t\t\t\treturn _fail(ev, p, "{city}: bu vahid üçün Qışla {n}-ci səviyyədə olmalıdır", {"city": c.name, "n": str(need_b)})
\t\t\t\tif bar == null:
\t\t\t\t\treturn _fail(ev, p, "{city}: boş qışla yoxdur – əsgəri qışladan çək və ya yeni qışla tik", {"city": c.name})'''
    if "var bar = Rules.free_barracks" not in text:
        if old_gd not in text:
            raise RuntimeError("train bloku tapilmadi (godot/engine/turn.gd)")
        text = text.replace(old_gd, new_gd, 1)

    text = text.replace(
        "var u: Dictionary = spawn_unit(s, p, o.unitType, port.x, port.y) if port != null else spawn_unit(s, p, o.unitType, c.x, c.y)",
        "var sx: int = port.x if port != null else (bar.x if bar != null else c.x)\n\t\t\tvar sy: int = port.y if port != null else (bar.y if bar != null else c.y)\n\t\t\tvar u: Dictionary = spawn_unit(s, p, o.unitType, sx, sy)",
        1,
    )

    if "# TENGRI_UPGRADE_HP_BUMP" not in text:
        m_up = re.search(r"^(\t+)b\.level\s*=\s*(?:int\(b\.get\(\"level\",\s*1\)\)|b\.level)\s*\+\s*1\s*$", text, re.MULTILINE)
        if m_up:
            ind = m_up.group(1)
            bump = (
                "\n{i}# TENGRI_UPGRADE_HP_BUMP\n"
                "{i}if b.get(\"hp\") != null:\n"
                "{i}\tvar _prev_b: Dictionary = b.duplicate()\n"
                "{i}\t_prev_b[\"level\"] = maxi(1, int(b.get(\"level\", 2)) - 1)\n"
                "{i}\tvar _prev_max: int = Rules.building_max_hp(_prev_b)\n"
                "{i}\tvar _next_max: int = Rules.building_max_hp(b)\n"
                "{i}\tb[\"hp\"] = mini(_next_max, int(b.hp) + maxi(0, _next_max - _prev_max))"
            ).format(i=ind)
            text = text[:m_up.end()] + bump + text[m_up.end():]
            print("[OK] godot/engine/turn.gd -> bina yukseldilende movcud can da artir")

    if "static func _next_fallback_city_name" not in text:
        helper_gd = '''

static func _next_fallback_city_name(s: Dictionary, civ_city_names: Array) -> String:
\tvar used := {}
\tfor cc in s.cities:
\t\tused[str(cc.get("name", ""))] = true
\tfor nm in civ_city_names:
\t\tif not used.has(str(nm)):
\t\t\treturn str(nm)
\tfor pre in ["Yeni ", "Şərqi ", "Qərbi ", "Yuxarı ", "Aşağı ", "Böyük ", "Kiçik ", "Qala "]:
\t\tfor nm in civ_city_names:
\t\t\tvar cand: String = pre + str(nm)
\t\t\tif not used.has(cand):
\t\t\t\treturn cand
\tvar base: String = str(civ_city_names[0]) if civ_city_names.size() > 0 else "Şəhər"
\treturn "%s %d" % [base, s.cities.size() + 1]
'''
        text = text.rstrip() + "\n" + helper_gd

    write(rel, text)


# ==============================================================================
# 6. godot/engine/ai.gd — AI artiq limitsiz qisla tikmir
# ==============================================================================
def patch_ai_gd():
    rel = "godot/engine/ai.gd"
    text = read(rel)

    old_b = '''\t\tfor c in Rules.cities_of(s, pid):
\t\t\tvar spot = null'''
    new_b = '''\t\tfor c in Rules.cities_of(s, pid):
\t\t\tif Rules.city_barracks_level(s, c.id) > 0:
\t\t\t\tcontinue
\t\t\tvar spot = null'''
    if "Rules.city_barracks_level(s, c.id) > 0" not in text:
        text = text.replace(old_b, new_b, 1)

    text = text.replace(
        '\t\t\tif b == "road" or b == "walls" or b == "port":',
        '\t\t\tif b == "road" or b == "walls" or b == "port" or b == "barracks":',
        1,
    )
    write(rel, text)


# ==============================================================================
# 7. godot/scripts/game.gd — Kendli auto-assign legvi + Gemi/Liman HUD
# ==============================================================================
def patch_game_gd():
    rel = "godot/scripts/game.gd"
    text = read(rel)

    old_tv = '''func train_villager(city_id: String) -> void:
\tif order({"kind": "trainVillager", "cityId": city_id}):
\t\t# put the new villager to work right away on an idle building
\t\tfor t in plan.tiles:
\t\t\tvar b = t.get("building")
\t\t\tif t.get("owner") == ME and b != null and not b.worked and Rules.is_workplace(b.type):
\t\t\t\torder({"kind": "assign", "x": t.x, "y": t.y, "on": true})
\t\t\t\tbreak'''
    if old_tv in text:
        text = text.replace(
            old_tv,
            'func train_villager(city_id: String) -> void:\n\torder({"kind": "trainVillager", "cityId": city_id})',
            1,
        )

    old_hud = '''\tv.add_child(_card_line("swords", army, cap))
\tv.add_child(_card_bar(army, cap))'''
    new_hud = '''\tvar acap := Rules.army_cap(plan, ME)
\tv.add_child(_card_line("swords", army, acap))
\tv.add_child(_card_bar(army, acap))
\tvar ships := 0
\tfor u in Rules.units_of(plan, ME):
\t\tif Rules.is_naval(u.type):
\t\t\tships += 1
\tvar ports := 0
\tvar scap := 0
\tfor t in plan.tiles:
\t\tvar b = t.get("building")
\t\tif t.get("owner") == ME and b != null and b.type == "port":
\t\t\tports += 1
\t\t\tscap += Rules.port_level(t)
\tif ports > 0 or ships > 0:
\t\tvar gap2 := Control.new()
\t\tgap2.custom_minimum_size.y = 4
\t\tv.add_child(gap2)
\t\tv.add_child(_card_line("ship", ships, scap))
\t\tv.add_child(_card_bar(ships, scap))
\t\tv.add_child(UiKit.label(I18n.t("{p} liman · gəmi limiti", {"p": ports}), 13, UiKit.DIM))'''
    if "var scap := 0" not in text and old_hud in text:
        text = text.replace(old_hud, new_hud, 1)

    if "map.viewer_id = ME" not in text:
        text = text.replace(
            "map.load_data(StateView.to_map(plan, ME))",
            "map.viewer_id = ME\n\tmap.load_data(StateView.to_map(plan, ME))",
        )
        text = text.replace(
            "map.load_data(StateView.to_map(fs, ME))",
            "map.viewer_id = ME\n\t\t\tmap.load_data(StateView.to_map(fs, ME))",
        )

    write(rel, text)


# ==============================================================================
# 8. godot/scripts/ui/tile_panel.gd — Gemi limiti, bos qisla, ferdi portretler,
#    aydin arasdirma qolu + bina cani gosterici
# ==============================================================================
CLEAR_UPGRADE_HELPER = '''

static func _branch_label(branch: String) -> String:
\tmatch branch.to_lower():
\t\t"war", "military", "army", "combat": return I18n.t("Hərbi qol")
\t\t"economy", "econ", "farm", "food", "trade": return I18n.t("İqtisadiyyat qolu")
\t\t"sea", "naval", "water": return I18n.t("Dənizçilik qolu")
\t\t"craft", "industry", "build", "stone": return I18n.t("Sənətkarlıq qolu")
\t\t"science", "knowledge", "civic", "state": return I18n.t("Dövlət və Elm qolu")
\t\t_: return I18n.t("Araşdırma ağacı")


static func _clear_upgrade_hint(b: Dictionary, lvl: int, why: Dictionary) -> String:
\tvar next_lv := lvl + 1
\tvar btype := str(b.get("type", ""))
\tvar tech_id := ""
\tif btype == "port":
\t\tvar arr: Array = Data.buildings.get("portLevelTech", [])
\t\tif lvl - 1 >= 0 and lvl - 1 < arr.size():
\t\t\ttech_id = str(arr[lvl - 1])
\telif btype == "barracks":
\t\tvar arr2: Array = Data.buildings.get("barracksLevelTech", [])
\t\tif lvl - 1 >= 0 and lvl - 1 < arr2.size():
\t\t\ttech_id = str(arr2[lvl - 1])
\telse:
\t\tvar lt: Dictionary = Data.buildings.get("levelTech", {})
\t\tvar arr3: Array = lt.get(btype, [])
\t\tif lvl - 1 >= 0 and lvl - 1 < arr3.size():
\t\t\ttech_id = str(arr3[lvl - 1])
\tif tech_id != "" and Data.all_techs.has(tech_id):
\t\tvar td: Dictionary = Data.all_techs[tech_id]
\t\tvar tname := str(td.get("name", tech_id))
\t\tvar bname := _branch_label(str(td.get("branch", "")))
\t\tvar extra := ""
\t\tif btype == "barracks":
\t\t\textra = " · " + (I18n.t("Elit ordu və yüksək bina canı açılır") if next_lv == 2 else I18n.t("Ağır/mühasirə ordusu, +1 əsgər limiti və maksimum can açılır"))
\t\treturn I18n.t("Sv {n} üçün Araşdırma → «{t}» ({b}) açılmalıdır{e}", {"n": next_lv, "t": tname, "b": bname, "e": extra})
\treturn I18n.t(why.text, why.get("params", {}))
'''


def patch_tile_panel_gd():
    rel = "godot/scripts/ui/tile_panel.gd"
    text = read(rel)

    old_room = 'var room := "%s %d/%d · %s %d/%d" % [I18n.t("Əsgər"), Rules.army_count(s, g.ME), Rules.army_cap(s, g.ME), I18n.t("Kəndli"), me.villagers, Rules.villager_cap(s, g.ME)]'
    new_room = '''var ships := 0
\tfor u in Rules.units_of(s, g.ME):
\t\tif Rules.is_naval(u.type):
\t\t\tships += 1
\tvar ports := 0
\tvar scap := 0
\tfor tt in s.tiles:
\t\tvar bb = tt.get("building")
\t\tif tt.get("owner") == g.ME and bb != null and bb.type == "port":
\t\t\tports += 1
\t\t\tscap += Rules.port_level(tt)
\tvar ship_str := (" · %s %d/%d (%d %s)" % [I18n.t("Gəmi"), ships, scap, ports, I18n.t("liman")]) if (ports > 0 or ships > 0) else ""
\tvar room := "%s %d/%d · %s %d/%d%s" % [I18n.t("Əsgər"), Rules.army_count(s, g.ME), Rules.army_cap(s, g.ME), I18n.t("Kəndli"), me.villagers, Rules.villager_cap(s, g.ME), ship_str]'''
    if "var ship_str :=" not in text and old_room in text:
        text = text.replace(old_room, new_room, 1)

    old_ok = "var ok: bool = Rules.can_afford(me.resources, cost) and (Rules.can_train_ship(s, g.ME) if naval else (Rules.can_train_soldier(s, g.ME) and free_tile))"
    new_ok = 'var has_spot: bool = free_tile if String(ut) == "militia" else (Rules.free_barracks(s, city, Rules.unit_barracks_level(String(ut))) != null)\n\t\tvar ok: bool = Rules.can_afford(me.resources, cost) and (Rules.can_train_ship(s, g.ME) if naval else (Rules.can_train_soldier(s, g.ME) and has_spot))'
    if "var has_spot: bool" not in text and old_ok in text:
        text = text.replace(old_ok, new_ok, 1)

    old_warn = '\tif not free_tile:\n\t\tbox.add_child(UiKit.label(I18n.t("Şəhər xanası doludur – əsgər hazırlamaq üçün oranı boşalt"), 15, UiKit.GOLD))'
    new_warn = '''\tif b_lvl > 0 and Rules.free_barracks(s, city, 1) == null:
\t\tbox.add_child(UiKit.label(I18n.t("Bütün qışlalar doludur – əsgəri qışladan çək və ya yeni qışla tik."), 15, UiKit.GOLD))
\tif not free_tile:
\t\tbox.add_child(UiKit.label(I18n.t("Şəhər xanası doludur – mühafizəçi üçün oranı boşalt"), 15, UiKit.DIM))'''
    if old_warn in text:
        text = text.replace(old_warn, new_warn, 1)

    # Show building max HP clearly on every upgradeable building header
    old_line = '\t\tvar line := "%s · %s" % [I18n.building_name(b.type), I18n.t("səviyyə {n}", {"n": lvl})]'
    new_line = '\t\tvar max_hp: int = Rules.building_max_hp(b)\n\t\tvar cur_hp: int = int(b.get("hp", max_hp)) if b.get("hp") != null else max_hp\n\t\tvar line := "%s · %s · Can %d/%d" % [I18n.building_name(b.type), I18n.t("səviyyə {n}", {"n": lvl}), cur_hp, max_hp]'
    if "var max_hp: int" not in text and old_line in text:
        text = text.replace(old_line, new_line, 1)

    # Clear, exact research requirement message (tech name + branch)
    old_why = '\t\t\telif lvl < Rules.max_level():\n\t\t\t\tbox.add_child(UiKit.label(I18n.t(why.text, why.get("params", {})), 15, UiKit.DIM))'
    new_why = '\t\t\telif lvl < Rules.max_level():\n\t\t\t\tbox.add_child(UiKit.label(_clear_upgrade_hint(b, lvl, why), 15, UiKit.GOLD))'
    if "_clear_upgrade_hint" not in text and old_why in text:
        text = text.replace(old_why, new_why, 1)
        text = text.rstrip() + "\n" + CLEAR_UPGRADE_HELPER

    # Per-ruler portrait loading
    old_port = "\tvar pic := MapArt.portrait(p.civId)"
    new_port = '\tvar ridx: int = int(p.get("ruler", 2))\n\tvar rpath := "res://art/portraits/%s_%d.webp" % [p.civId, ridx]\n\tvar pic: Texture2D = load(rpath) if ResourceLoader.exists(rpath) else MapArt.portrait(p.civId)'
    if "rpath :=" not in text and old_port in text:
        text = text.replace(old_port, new_port, 1)

    write(rel, text)


# ==============================================================================
# 9. godot/scripts/map2d.gd — Reng temasi legvi, bayraq sistemi, Qisla Sv 1-3,
#    zedelenmis bina can bari
# ==============================================================================
MAP2D_EXTRAS_GD = '''

var viewer_id: String = ""
var _flag_tex := {}


func _civ_of_owner(owner: Variant) -> String:
\tif owner == null or not players.has(owner):
\t\treturn ""
\treturn str(players[owner].get("civ", players[owner].get("civId", "")))


func _flag_picture(civ_id: String) -> Texture2D:
\tif civ_id == "":
\t\treturn null
\tif not _flag_tex.has(civ_id):
\t\tvar p_png := "res://art/flags/%s.png" % civ_id
\t\tvar p_webp := "res://art/flags/%s.webp" % civ_id
\t\tif ResourceLoader.exists(p_png):
\t\t\t_flag_tex[civ_id] = load(p_png)
\t\telif ResourceLoader.exists(p_webp):
\t\t\t_flag_tex[civ_id] = load(p_webp)
\t\telse:
\t\t\t_flag_tex[civ_id] = null
\treturn _flag_tex[civ_id]


## Draw a crisp civ flag on a wooden flagpole (falls back to clean banner if PNG not yet placed)
func _draw_civ_flag(base_pos: Vector2, owner: Variant, pole_h := 22.0, flag_w := 14.0, flag_h := 9.0, triangular := false) -> void:
\tif owner == null:
\t\treturn
\tvar civ_id := _civ_of_owner(owner)
\tvar col := _owner_color(owner)
\tif col.a < 0.1:
\t\tcol = Color("c94a38")
\tvar top_pos := base_pos + Vector2(0, -pole_h)
\tdraw_line(base_pos, top_pos, Color("5a391e"), 1.8, true)
\tdraw_circle(top_pos + Vector2(0, -1), 1.6, Color("d8b24c"))
\tvar tex := _flag_picture(civ_id)
\tif tex != null and not triangular:
\t\tdraw_texture_rect(tex, Rect2(top_pos + Vector2(1, 0), Vector2(flag_w, flag_h)), false)
\t\tdraw_rect(Rect2(top_pos + Vector2(1, 0), Vector2(flag_w, flag_h)), Color(0.15, 0.12, 0.1, 0.45), false, 0.8)
\telif triangular:
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\ttop_pos + Vector2(1, 0),
\t\t\ttop_pos + Vector2(1 + flag_w, flag_h * 0.5),
\t\t\ttop_pos + Vector2(1, flag_h),
\t\t]), col)
\telse:
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\ttop_pos + Vector2(1, 0),
\t\t\ttop_pos + Vector2(1 + flag_w, 1),
\t\t\ttop_pos + Vector2(1 + flag_w, flag_h + 1),
\t\t\ttop_pos + Vector2(1, flag_h),
\t\t]), col)
\t\tdraw_rect(Rect2(top_pos + Vector2(1, 0), Vector2(flag_w, flag_h)), Color("e6c86e"), false, 0.8)


## Mini HP bar under damaged buildings so higher-level durability is visible on the map
func _draw_building_hp(p: Vector2, b: Dictionary) -> void:
\tif b == null or b.get("hp") == null:
\t\treturn
\tvar mhp: int = maxi(1, Rules.building_max_hp(b))
\tvar chp: int = clampi(int(b.hp), 0, mhp)
\tif chp >= mhp:
\t\treturn
\tvar w := 24.0
\tvar h := 3.5
\tvar pos := p + Vector2(-w * 0.5, 11.0)
\tdraw_rect(Rect2(pos - Vector2(1, 1), Vector2(w + 2, h + 2)), Color(0.08, 0.08, 0.08, 0.75))
\tvar ratio := float(chp) / float(mhp)
\tvar bar_col := Color("59c257") if ratio > 0.5 else (Color("e6b83c") if ratio > 0.25 else Color("d9453a"))
\tdraw_rect(Rect2(pos, Vector2(w * ratio, h)), bar_col)


## Isometric 3D-style Barracks (Qışla) with distinct visuals for Level 1, 2, and 3
func _barracks(p: Vector2, lv: int, owner: Variant) -> void:
\tvar col := _owner_color(owner)
\tvar flag_col := col if col.a > 0.1 else Color("c94a38")
\tvar shadow := Color(0.06, 0.08, 0.06, 0.34)
\tdraw_colored_polygon(PackedVector2Array([
\t\tp + Vector2(-22, 2), p + Vector2(0, -8), p + Vector2(22, 2), p + Vector2(0, 12)
\t]), shadow)

\tif lv <= 1:
\t\t# Level 1: Wooden timber palisade barracks with pitched roof
\t\tvar wall_l := Color("a67442")
\t\tvar wall_r := Color("7d542d")
\t\tvar roof_l := Color("6e4422")
\t\tvar roof_r := Color("4f2f16")
\t\tvar door := Color("2e1d10")
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-15, 1), p + Vector2(0, 8), p + Vector2(0, -4), p + Vector2(-15, -11)
\t\t]), wall_l)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(0, 8), p + Vector2(15, 1), p + Vector2(15, -11), p + Vector2(0, -4)
\t\t]), wall_r)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-17, -10), p + Vector2(0, -3), p + Vector2(0, -19), p + Vector2(-11, -21)
\t\t]), roof_l)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(0, -3), p + Vector2(17, -10), p + Vector2(11, -21), p + Vector2(0, -19)
\t\t]), roof_r)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-8, 4), p + Vector2(-3, 6), p + Vector2(-3, -1), p + Vector2(-8, -3)
\t\t]), door)
\t\t_draw_civ_flag(p + Vector2(12, -2), owner, 22.0, 12.0, 8.0, false)

\telif lv == 2:
\t\t# Level 2: Fortified stone bastion + timber upper barracks + terracotta tiled roof
\t\tvar stone_l := Color("a6a094")
\t\tvar stone_r := Color("7d786e")
\t\tvar upper_l := Color("9c6c3b")
\t\tvar upper_r := Color("754e28")
\t\tvar roof_l := Color("9e3d2d")
\t\tvar roof_r := Color("73291d")
\t\tvar gate := Color("2b2017")
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-18, 2), p + Vector2(0, 10), p + Vector2(0, 0), p + Vector2(-18, -8)
\t\t]), stone_l)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(0, 10), p + Vector2(18, 2), p + Vector2(18, -8), p + Vector2(0, 0)
\t\t]), stone_r)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-14, -6), p + Vector2(0, 0), p + Vector2(0, -10), p + Vector2(-14, -16)
\t\t]), upper_l)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(0, 0), p + Vector2(14, -6), p + Vector2(14, -16), p + Vector2(0, -10)
\t\t]), upper_r)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-16, -15), p + Vector2(0, -9), p + Vector2(0, -24), p + Vector2(-11, -25)
\t\t]), roof_l)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(0, -9), p + Vector2(16, -15), p + Vector2(11, -25), p + Vector2(0, -24)
\t\t]), roof_r)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-10, 5), p + Vector2(-3, 8), p + Vector2(-3, 0), p + Vector2(-10, -3)
\t\t]), gate)
\t\tdraw_circle(p + Vector2(7, 2), 2.8, Color("c49b3b"))
\t\tdraw_circle(p + Vector2(13, -1), 2.8, Color("c49b3b"))
\t\t_draw_civ_flag(p + Vector2(15, -4), owner, 26.0, 14.0, 9.0, false)

\telse:
\t\t# Level 3: Grand stone citadel-barracks with twin watchtowers, battlements & royal banner
\t\tvar stone_l := Color("bdb7ab")
\t\tvar stone_r := Color("8c877c")
\t\tvar roof_dark := Color("434852")
\t\tvar gold := Color("e3b84c")
\t\tvar keep_roof := Color("7d2b22")
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-20, 2), p + Vector2(0, 11), p + Vector2(0, -3), p + Vector2(-20, -12)
\t\t]), stone_l)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(0, 11), p + Vector2(20, 2), p + Vector2(20, -12), p + Vector2(0, -3)
\t\t]), stone_r)
\t\tdraw_polyline(PackedVector2Array([
\t\t\tp + Vector2(-20, -12), p + Vector2(0, -3), p + Vector2(20, -12)
\t\t]), Color("d9d4c7"), 2.5, true)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-21, -8), p + Vector2(-13, -5), p + Vector2(-13, -22), p + Vector2(-21, -25)
\t\t]), stone_l)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-23, -24), p + Vector2(-17, -33), p + Vector2(-11, -22)
\t\t]), roof_dark)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(13, -5), p + Vector2(21, -8), p + Vector2(21, -25), p + Vector2(13, -22)
\t\t]), stone_r)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(11, -22), p + Vector2(17, -33), p + Vector2(23, -24)
\t\t]), roof_dark)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-11, -8), p + Vector2(0, -3), p + Vector2(0, -18), p + Vector2(-11, -23)
\t\t]), stone_l)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(0, -3), p + Vector2(11, -8), p + Vector2(11, -23), p + Vector2(0, -18)
\t\t]), stone_r)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-13, -22), p + Vector2(0, -17), p + Vector2(13, -22), p + Vector2(0, -32)
\t\t]), keep_roof)
\t\tdraw_polyline(PackedVector2Array([
\t\t\tp + Vector2(-13, -22), p + Vector2(0, -32), p + Vector2(13, -22)
\t\t]), gold, 1.8, true)
\t\tdraw_colored_polygon(PackedVector2Array([
\t\t\tp + Vector2(-11, 6), p + Vector2(-3, 9), p + Vector2(-3, 0), p + Vector2(-11, -3)
\t\t]), Color("252930"))
\t\tdraw_line(p + Vector2(-7, 7), p + Vector2(-7, -1), Color("68707d"), 1.2, true)
\t\tdraw_circle(p + Vector2(-7, -5), 2.2, gold)
\t\t_draw_civ_flag(p + Vector2(0, -31), owner, 18.0, 16.0, 10.0, false)
'''


def patch_map2d_gd():
    rel = "godot/scripts/map2d.gd"
    text = read(rel)

    # 1. Remove flat team-color tinting from terrain tiles (natural colors only)
    old_tint = '''\tvar own := _owner_color(t.get("owner"))
\tif own.a > 0.0 and land:
\t\ttop = top.lerp(own, 0.16)'''
    if old_tint in text:
        text = text.replace(old_tint, "\t# Natural terrain colors (ownership shown by flags)", 1)

    # 2. Own borders in crisp bright ivory-white (with thin dark shadow); neighbor borders in subtle pale-cream dashed line
    new_borders_fn = """func _borders(t: Dictionary) -> void:
\tvar own = t.get("owner")
\tif own == null or t.terrain == "fog":
\t\treturn
\tvar c := Vector2i(int(t.x), int(t.y))
\tvar p := to_px(c)
\tvar is_me := (str(own) == viewer_id) if viewer_id != "" else (str(own) == str(data.get("viewer", data.get("me", "p0"))))
\tvar hw := TW * 0.5
\tvar hh := TH * 0.5
\tvar sides := [
\t\t[Vector2i(0, -1), p + Vector2(0, -hh), p + Vector2(hw, 0)],
\t\t[Vector2i(1, 0), p + Vector2(hw, 0), p + Vector2(0, hh)],
\t\t[Vector2i(0, 1), p + Vector2(0, hh), p + Vector2(-hw, 0)],
\t\t[Vector2i(-1, 0), p + Vector2(-hw, 0), p + Vector2(0, -hh)],
\t]
\tfor s in sides:
\t\tvar n := _tile(c + s[0])
\t\tif not n.is_empty() and n.get("owner") == own:
\t\t\tcontinue
\t\tif is_me:
\t\t\tvar sh := Color(0.06, 0.08, 0.10, 0.50)
\t\t\tvar wcol := Color(0.99, 0.99, 0.96, 0.96)
\t\t\tdraw_line(s[1], s[2], sh, 4.6, true)
\t\t\tdraw_line(s[1], s[2], wcol, 2.6, true)
\t\t\tdraw_circle(s[1], 1.4, wcol)
\t\t\tdraw_circle(s[2], 1.4, wcol)
\t\telse:
\t\t\tvar ocol := Color(0.95, 0.90, 0.72, 0.62)
\t\t\tdraw_dashed_line(s[1], s[2], ocol, 1.6, 5.0, true)
"""
    if "var is_me :=" not in text:
        text = re.sub(
            r"func _borders\(t: Dictionary\) -> void:[\s\S]*?(?=\n\nfunc _eye\()",
            new_borders_fn.rstrip(),
            text,
            count=1,
        )

    # 3. Barracks Lv 1-3 visuals + civ flags on all owned buildings + building HP bar
    hook = '\tvar key := "b_%s_%d%s" % [bt, lv, "_grow" if bt == "farm" and b.get("grow", false) else ""]\n\tMapArt.piece(self, key, p)'
    replacement = '''\tif bt == "barracks":
\t\t_barracks(p, lv, t.get("owner"))
\t\t_draw_building_hp(p, b)
\t\treturn
\tvar key := "b_%s_%d%s" % [bt, lv, "_grow" if bt == "farm" and b.get("grow", false) else ""]
\tMapArt.piece(self, key, p)
\tif t.get("owner") != null:
\t\t_draw_civ_flag(p + Vector2(12, -2), t.get("owner"), 18.0, 12.0, 8.0, false)
\t_draw_building_hp(p, b)'''
    if 'if bt == "barracks":' not in text and hook in text:
        text = text.replace(hook, replacement, 1)

    # 4. Fly civ flag on owned cities too
    old_town_end = '\t\tdraw_texture_rect(pic, Rect2(p - sz * 0.5 - Vector2(0, sz.y * 0.12), sz), false)\n\t\treturn'
    new_town_end = '\t\tdraw_texture_rect(pic, Rect2(p - sz * 0.5 - Vector2(0, sz.y * 0.12), sz), false)\n\t\t_draw_civ_flag(p + Vector2(14, -14), city.owner, 24.0, 16.0, 10.0, false)\n\t\treturn'
    if "_draw_civ_flag(p + Vector2(14, -14)" not in text and old_town_end in text:
        text = text.replace(old_town_end, new_town_end, 1)

    old_town_fb = '\tMapArt.team(self, key, p, _owner_color(city.owner))'
    new_town_fb = '\tMapArt.piece(self, key, p)\n\t_draw_civ_flag(p + Vector2(14, -12), city.owner, 24.0, 16.0, 10.0, false)'
    if old_town_fb in text:
        text = text.replace(old_town_fb, new_town_fb, 1)

    if "func _barracks(" not in text:
        text = text.rstrip() + "\n" + MAP2D_EXTRAS_GD

    write(rel, text)


# ==============================================================================
# 10. shared/rulers.json — 51 dovletin yeni 3 hokmdar siyahisi (PDF-den)
# ==============================================================================
PDF_RULERS_BY_AZ_NAME = {
    "osmanli": ["Yavuz Sultan Səlim", "Fatih Sultan Mehmed", "Qanuni Sultan Süleyman"],
    "boyukselcuqlu": ["Toğrul bəy", "Alp Arslan", "Məlikşah"],
    "selcuqlu": ["Toğrul bəy", "Alp Arslan", "Məlikşah"],
    "sefevi": ["Şah Təhmasib", "Şah İsmayıl", "Şah Abbas"],
    "goyturk": ["Bumın Xaqan", "Bilgə Xaqan", "Mugan Xaqan"],
    "boyukhun": ["Teoman", "Kiyuk (Laoşan)", "Mete Xan"],
    "avropahunlari": ["Uldin", "Rua", "Atilla"],
    "avropahunu": ["Uldin", "Rua", "Atilla"],
    "teymuriler": ["Uluğ bəy", "Şahrux", "Əmir Teymur"],
    "qizilorda": ["Toxtamış", "Özbək xan", "Batu xan"],
    "monqollar": ["Ögedey", "Xubilay", "Çingiz Xan"],
    "baburlular": ["Babur", "Övrəngzib", "Əkbər"],
    "agqoyunlu": ["Sultan Yaqub", "Qara Yuluq Osman", "Uzun Həsən"],
    "qaraqoyunlu": ["İsgəndər bəy", "Qara Yusif", "Cahan şah"],
    "qezneliler": ["I Məsud", "Səbüktəkin", "Qəznəli Mahmud"],
    "xezerler": ["Yosef Xaqan", "Xaqan Bulan", "Barjik Xaqan"],
    "uygurxaqanligi": ["Qutluq Bilgə Kül Xaqan", "Moyun Çor", "Bögü Xaqan"],
    "uygur": ["Qutluq Bilgə Kül Xaqan", "Moyun Çor", "Bögü Xaqan"],
    "qaraxaniler": ["Satuq Buğra xan", "Tamğac Buğra xan", "Yusif Qədir xan"],
    "xarezmsahlar": ["Atsız", "Cəlaləddin Məngüberdi", "Əlaəddin Təkiş"],
    "memlukler": ["Qutuz", "Qalavun", "Sultan Baybars"],
    "efsarlar": ["Şahrux şah", "Adil şah", "Nadir şah"],
    "aghunlar": ["Mihirakula", "Toramana", "Axşunvar"],
    "eldenizler": ["Qızıl Arslan", "Şəmsəddin Eldəniz", "Məhəmməd Cahan Pəhləvan"],
    "roma": ["Sezar", "Avqust", "Trayan"],
    "makedoniya": ["II Antiqon Qonat", "II Filipp", "Böyük İsgəndər"],
    "ehemeniler": ["Kserks", "II Kir", "I Dara"],
    "massagetler": ["Spargapis", "Alp Ər Tonqa", "Tomris"],
    "fransa": ["XIV Lüdovik", "Şarlman", "Napoleon"],
    "ingiltere": ["Böyük Alfred", "I Elizabet", "Viktoriya"],
    "rusiya": ["IV İvan", "II Yekaterina", "I Pyotr"],
    "ispaniya": ["İzabella I", "II Filipp", "V Karl"],
    "prussiya": ["Fridrix Vilhelm I", "I Vilhelm", "Böyük Fridrix"],
    "cin": ["Qin Şi Huanq", "Han Vudi", "Kansi"],
    "yaponiya": ["Oda Nobunaqa", "Toyotomi Hideyoşi", "Tokuqava İeyasu"],
    "maratha": ["Sambhaji", "Şivaji", "I Baji Rao"],
    "qedimmisir": ["Xufu", "II Ramses", "III Tutmos"],
    "misir": ["Xufu", "II Ramses", "III Tutmos"],
    "lehistan": ["I Boleslav", "III Yan Sobieski", "II Vladislav Yagello"],
    "macaristan": ["I İştvan", "Böyük Layoş", "Matyaş Korvin"],
    "eyyubiler": ["əl-Kamil", "əl-Adil", "Səlahəddin"],
    "hititler": ["I Murşili", "II Muvatalli", "I Şuppiluliuma"],
    "portuqaliya": ["I Afonso", "II Juan", "I Manuel"],
    "hollandiya": ["Susqun Vilhelm", "Oranjlı Moris", "III Vilhelm"],
    "gurcustan": ["V Georgi", "IV David Quruculu", "Kraliça Tamara"],
    "zulukralligi": ["Dingane", "Setşivayo", "Şaka Zulu"],
    "zulu": ["Dingane", "Setşivayo", "Şaka Zulu"],
    "bizans": ["I Herakli", "II Vasili", "I Yustinian"],
    "sasaniler": ["I Ərdəşir", "I Şapur", "I Xosrov Ənuşirəvan"],
    "babil": ["Nabopalassar", "Hammurapi", "II Navuxodonosor"],
    "assuriya": ["II Sarqon", "III Tiqlatpalasar", "Aşşurbanipal"],
    "avstriya": ["I Maksimilian", "I Leopold", "Mariya Tereza"],
    "habsburq": ["I Maksimilian", "I Leopold", "Mariya Tereza"],
    "isvec": ["XII Karl", "X Karl Qustav", "Qustav Adolf"],
    "mali": ["Mansa Süleyman", "Sundiata Keyta", "Mansa Musa"],
    "inka": ["Huayna Kapak", "Paçakuti", "Tupak İnka Yupanki"],
    "astek": ["İtskoatl", "I Montesuma", "Ahuitsotl"],
    "spartalilar": ["Likurq", "Pavsani", "I Leonid"],
    "vikinqler": ["Ragnar Lodbrok", "Sümüksüz İvar", "Harald Hardrada"],
}


def _norm(s):
    rep = {
        "ə": "e", "Ə": "e", "ı": "i", "İ": "i", "ö": "o", "Ö": "o",
        "ü": "u", "Ü": "u", "ş": "s", "Ş": "s", "ç": "c", "Ç": "c",
        "ğ": "g", "Ğ": "g",
    }
    out = []
    for ch in str(s):
        ch = rep.get(ch, ch).lower()
        if ch.isalnum():
            out.append(ch)
    return "".join(out)


def patch_rulers_json():
    rel = "shared/rulers.json"
    civs_rel = "shared/civs.json"
    if not (ROOT / rel).exists() or not (ROOT / civs_rel).exists():
        print("[INFO] shared/rulers.json ve ya shared/civs.json tapilmadi")
        return

    rulers = json.loads(read(rel))
    civs_raw = json.loads(read(civs_rel))
    civ_list = civs_raw if isinstance(civs_raw, list) else list(civs_raw.values())

    updated = 0
    for c in civ_list:
        cid = c.get("id")
        if not cid or cid not in rulers:
            continue
        keys_to_try = [_norm(c.get("name", "")), _norm(c.get("short", "")), _norm(cid)]
        matched = None
        for k in keys_to_try:
            if k in PDF_RULERS_BY_AZ_NAME:
                matched = PDF_RULERS_BY_AZ_NAME[k]
                break
        if not matched:
            continue
        cur = rulers[cid]
        if isinstance(cur, dict):
            cur["az"] = matched
        else:
            rulers[cid] = matched
        updated += 1

    write(rel, json.dumps(rulers, ensure_ascii=False, indent=2) + "\n")
    sync_shared("rulers.json")
    print("[OK] shared/rulers.json -> {} dovletin 3 hokmdar siyahisi yenilendi".format(updated))


# ==============================================================================
# 11. Conformance testlerini yenile
# ==============================================================================
def regen_conformance():
    res = subprocess.run(
        ["npx", "--yes", "tsx", "scripts/conformance.ts"],
        cwd=str(ROOT),
        shell=(sys.platform == "win32"),
    )
    if res.returncode != 0:
        sys.exit(res.returncode)
    games = json.loads((ROOT / "godot/tests/conformance/games.json").read_text(encoding="utf-8"))
    print("[OK] godot/tests/conformance/games.json ({} oyun)".format(len(games)))


def main():
    verify_barracks_techs()
    patch_rules_ts()
    patch_turn_ts()
    patch_ai_ts()
    patch_rules_gd()
    patch_turn_gd()
    patch_ai_gd()
    patch_game_gd()
    patch_tile_panel_gd()
    patch_map2d_gd()
    patch_rulers_json()
    regen_conformance()
    print("\nButun yenilikler bir defe ile ugurla tetbiq edildi!")


if __name__ == "__main__":
    main()