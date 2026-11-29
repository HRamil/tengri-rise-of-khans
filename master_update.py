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
    python master_update.py
"""
import json
import math
import re
import shutil
import struct
import subprocess
import sys
import zlib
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

    anchor = "const bar = !naval && !isMilitia ? freeBarracks("
    idx_b = text.find(anchor)
    if idx_b != -1:
        win = text[idx_b : idx_b + 1500]
        m_sp = re.search(r"spawnUnit\s*\(\s*s\s*,\s*p\s*,\s*o\.unitType\s*,[^)]+\)", win)
        if m_sp:
            new_call = "spawnUnit(s, p, o.unitType, (port ?? bar ?? c).x, (port ?? bar ?? c).y)"
            if m_sp.group(0) != new_call:
                text = text[: idx_b + m_sp.start()] + new_call + text[idx_b + m_sp.end() :]
                print("[OK] src/game/turn.ts -> spawnUnit (port ?? bar ?? c) baglandi")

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
# 11. 53 Dovlet Bayragi PNG Generatoru + unit2d.gd (Esger/Serkerde/Gemi)
# ==============================================================================
W, H = 96, 64


# ==============================================================================
# 1. Pure-Python 96x64 RGBA Canvas & PNG Writer (Zero external dependencies)
# ==============================================================================
def hex_rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


class Canvas:
    def __init__(self, w=W, h=H, bg="#882222"):
        self.w = w
        self.h = h
        r, g, b = hex_rgb(bg)
        self.px = bytearray([r, g, b, 255] * (w * h))

    def set_px(self, x, y, rgb, a=255):
        if 0 <= x < self.w and 0 <= y < self.h:
            i = (y * self.w + x) * 4
            if a >= 255:
                self.px[i] = rgb[0]
                self.px[i + 1] = rgb[1]
                self.px[i + 2] = rgb[2]
                self.px[i + 3] = 255
            else:
                fa = a / 255.0
                ia = 1.0 - fa
                self.px[i] = int(rgb[0] * fa + self.px[i] * ia)
                self.px[i + 1] = int(rgb[1] * fa + self.px[i + 1] * ia)
                self.px[i + 2] = int(rgb[2] * fa + self.px[i + 2] * ia)
                self.px[i + 3] = 255

    def rect(self, x0, y0, x1, y1, col):
        rgb = hex_rgb(col)
        for y in range(max(0, int(y0)), min(self.h, int(y1))):
            for x in range(max(0, int(x0)), min(self.w, int(x1))):
                self.set_px(x, y, rgb)

    def hstripes(self, cols):
        n = len(cols)
        for i, c in enumerate(cols):
            self.rect(0, round(i * self.h / n), self.w, round((i + 1) * self.h / n), c)

    def vstripes(self, cols):
        n = len(cols)
        for i, c in enumerate(cols):
            self.rect(round(i * self.w / n), 0, round((i + 1) * self.w / n), self.h, c)

    def border(self, col, t=4):
        self.rect(0, 0, self.w, t, col)
        self.rect(0, self.h - t, self.w, self.h, col)
        self.rect(0, 0, t, self.h, col)
        self.rect(self.w - t, 0, self.w, self.h, col)

    def circle(self, cx, cy, r, col):
        rgb = hex_rgb(col)
        r2 = r * r
        for y in range(max(0, int(cy - r - 1)), min(self.h, int(cy + r + 2))):
            for x in range(max(0, int(cx - r - 1)), min(self.w, int(cx + r + 2))):
                d2 = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2
                if d2 <= r2:
                    self.set_px(x, y, rgb)

    def ring(self, cx, cy, r_out, r_in, col):
        rgb = hex_rgb(col)
        ro2, ri2 = r_out * r_out, r_in * r_in
        for y in range(max(0, int(cy - r_out - 1)), min(self.h, int(cy + r_out + 2))):
            for x in range(max(0, int(cx - r_out - 1)), min(self.w, int(cx + r_out + 2))):
                d2 = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2
                if ri2 <= d2 <= ro2:
                    self.set_px(x, y, rgb)

    def crescent(self, cx, cy, r, col, bg_col, dx=5.0):
        self.circle(cx, cy, r, col)
        self.circle(cx + dx, cy, r * 0.80, bg_col)

    def poly(self, pts, col):
        rgb = hex_rgb(col)
        ys = [p[1] for p in pts]
        xs = [p[0] for p in pts]
        y0, y1 = max(0, int(min(ys))), min(self.h - 1, int(max(ys)) + 1)
        x0, x1 = max(0, int(min(xs))), min(self.w - 1, int(max(xs)) + 1)
        n = len(pts)
        for y in range(y0, y1 + 1):
            py = y + 0.5
            for x in range(x0, x1 + 1):
                px = x + 0.5
                inside = False
                j = n - 1
                for i in range(n):
                    xi, yi = pts[i]
                    xj, yj = pts[j]
                    if ((yi > py) != (yj > py)) and (px < (xj - xi) * (py - yi) / (yj - yi + 1e-9) + xi):
                        inside = not inside
                    j = i
                if inside:
                    self.set_px(x, y, rgb)

    def star(self, cx, cy, r_out, r_in, points, col, rot=-math.pi / 2):
        pts = []
        for i in range(points * 2):
            ang = rot + i * math.pi / points
            r = r_out if i % 2 == 0 else r_in
            pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
        self.poly(pts, col)

    def line(self, x0, y0, x1, y1, col, width=3.0):
        rgb = hex_rgb(col)
        dx, dy = x1 - x0, y1 - y0
        l2 = dx * dx + dy * dy + 1e-9
        hw = width * 0.5
        xmin = max(0, int(min(x0, x1) - hw - 1))
        xmax = min(self.w, int(max(x0, x1) + hw + 2))
        ymin = max(0, int(min(y0, y1) - hw - 1))
        ymax = min(self.h, int(max(y0, y1) + hw + 2))
        for y in range(ymin, ymax):
            for x in range(xmin, xmax):
                t = max(0.0, min(1.0, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / l2))
                px, py = x0 + t * dx, y0 + t * dy
                if (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 <= hw * hw:
                    self.set_px(x, y, rgb)

    def cross(self, cx, cy, thickness, col):
        self.rect(cx - thickness / 2, 0, cx + thickness / 2, self.h, col)
        self.rect(0, cy - thickness / 2, self.w, cy + thickness / 2, col)

    def saltire(self, col, width=9.0):
        self.line(0, 0, self.w, self.h, col, width)
        self.line(self.w, 0, 0, self.h, col, width)

    def eagle_emblem(self, cx, cy, col, double_head=True):
        # Stylized heraldic eagle silhouette (clean at 96x64)
        self.poly([(cx - 5, cy - 8), (cx + 5, cy - 8), (cx + 7, cy + 8), (cx, cy + 16), (cx - 7, cy + 8)], col)
        self.poly([(cx - 4, cy - 6), (cx - 22, cy - 12), (cx - 18, cy + 4), (cx - 5, cy + 4)], col)
        self.poly([(cx + 4, cy - 6), (cx + 22, cy - 12), (cx + 18, cy + 4), (cx + 5, cy + 4)], col)
        if double_head:
            self.circle(cx - 5, cy - 12, 3.8, col)
            self.circle(cx + 5, cy - 12, 3.8, col)
        else:
            self.circle(cx, cy - 13, 4.2, col)

    def sun_disc(self, cx, cy, r, col, rays=12):
        self.star(cx, cy, r * 1.45, r * 0.85, rays, col)
        self.circle(cx, cy, r * 0.72, col)

    def subtle_fabric_shade(self):
        # Very light vertical sheen so flags look crisp on the 2D isometric map
        for x in range(self.w):
            wave = int(math.sin(x / self.w * math.pi * 2.5) * 8)
            for y in range(self.h):
                i = (y * self.w + x) * 4
                self.px[i] = max(0, min(255, self.px[i] + wave))
                self.px[i + 1] = max(0, min(255, self.px[i + 1] + wave))
                self.px[i + 2] = max(0, min(255, self.px[i + 2] + wave))

    def to_png_bytes(self):
        def chunk(tag, data):
            return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

        raw = bytearray()
        stride = self.w * 4
        for y in range(self.h):
            raw.append(0)
            raw.extend(self.px[y * stride : (y + 1) * stride])
        ihdr = struct.pack(">IIBBBBB", self.w, self.h, 8, 6, 0, 0, 0)
        return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")


def _norm(s):
    rep = {
        "ə": "e", "Ə": "e", "ı": "i", "İ": "i", "ö": "o", "Ö": "o",
        "ü": "u", "Ü": "u", "ş": "s", "Ş": "s", "ç": "c", "Ç": "c",
        "ğ": "g", "Ğ": "g",
    }
    return "".join(rep.get(ch, ch).lower() for ch in str(s) if rep.get(ch, ch).isalnum())


# ==============================================================================
# 2. All 53 Historical Flag Designs
# ==============================================================================
def draw_flag_for(key, fallback_hex="#b5332a"):
    # 1. Ottoman (Osmanlı)
    if key in ("osmanli", "ottoman", "ottomans", "turkey"):
        c = Canvas(bg="#c8102e")
        c.crescent(40, 32, 16, "#ffffff", "#c8102e", dx=5.0)
        c.star(62, 32, 8.5, 3.4, 5, "#ffffff")
        return c

    # 2. Seljuk (Böyük Səlcuqlu)
    if key in ("boyukselcuqlu", "selcuqlu", "seljuk", "seljuks"):
        c = Canvas(bg="#198ca8")
        c.eagle_emblem(48, 34, "#f2e8cf", double_head=True)
        c.line(30, 50, 66, 50, "#f2c94c", 2.5)
        return c

    # 3. Safavid (Səfəvi)
    if key in ("sefevi", "safavid", "safavids"):
        c = Canvas(bg="#166b38")
        c.sun_disc(48, 25, 11, "#f2c138", rays=12)
        c.poly([(32, 46), (62, 46), (66, 36), (58, 30), (36, 34)], "#e5a928")
        c.line(38, 36, 60, 22, "#f5f5f0", 2.2)
        return c

    # 4. Göytürk
    if key in ("goyturk", "gokturk", "gokturks"):
        c = Canvas(bg="#36a3d9")
        c.poly([(34, 46), (38, 22), (46, 16), (52, 24), (62, 22), (60, 34), (68, 38), (56, 46)], "#f2c94c")
        c.circle(52, 29, 2.2, "#1c2833")
        return c

    # 5. Great Hun (Böyük Hun)
    if key in ("boyukhun", "hun", "xiongnu", "greathun"):
        c = Canvas(bg="#c9972c")
        c.sun_disc(48, 32, 13, "#8b1e1e", rays=10)
        c.ring(48, 32, 22, 19, "#8b1e1e")
        return c

    # 6. European Huns (Avropa Hunları)
    if key in ("avropahunlari", "avropahunu", "europeanhun", "attila"):
        c = Canvas(bg="#f0ece1")
        c.eagle_emblem(48, 34, "#c49a2c", double_head=False)
        c.circle(48, 17, 3.5, "#b82929")
        return c

    # 7. Timurids (Teymurilər)
    if key in ("teymuriler", "timurid", "timurids"):
        c = Canvas(bg="#18181c")
        c.circle(40, 24, 7.5, "#e5b83b")
        c.circle(40, 40, 7.5, "#e5b83b")
        c.circle(55, 32, 7.5, "#e5b83b")
        return c

    # 8. Golden Horde (Qızıl Orda)
    if key in ("qizilorda", "goldenhorde"):
        c = Canvas(bg="#e8c24c")
        c.crescent(48, 34, 15, "#1d1d22", "#e8c24c", dx=0)
        c.circle(48, 28, 12, "#e8c24c")
        c.line(48, 16, 48, 48, "#1d1d22", 3.5)
        c.line(36, 26, 60, 26, "#1d1d22", 3.5)
        return c

    # 9. Mongols (Monqollar)
    if key in ("monqollar", "mongol", "mongols"):
        c = Canvas(bg="#1b4d89")
        c.circle(48, 36, 11, "#f2c94c")
        c.circle(48, 32, 9, "#1b4d89")
        c.circle(48, 28, 6.5, "#f2c94c")
        c.poly([(48, 10), (54, 21), (42, 21)], "#e63946")
        return c

    # 10. Mughals (Babürlülər)
    if key in ("baburlular", "mughal", "mughals"):
        c = Canvas(bg="#17613a")
        c.sun_disc(48, 30, 12, "#f2c94c", rays=14)
        c.poly([(32, 46), (64, 46), (60, 38), (36, 38)], "#d99b26")
        return c

    # 11. Aq Qoyunlu (Ağqoyunlu)
    if key in ("agqoyunlu", "aqqoyunlu"):
        c = Canvas(bg="#276ca8")
        c.poly([(34, 44), (36, 28), (58, 28), (62, 44), (56, 44), (54, 38), (40, 38), (38, 44)], "#f5f5f0")
        c.circle(32, 27, 5, "#f5f5f0")
        return c

    # 12. Qara Qoyunlu (Qaraqoyunlu)
    if key in ("qaraqoyunlu", "karaqoyunlu"):
        c = Canvas(bg="#c29c38")
        c.poly([(34, 44), (36, 28), (58, 28), (62, 44), (56, 44), (54, 38), (40, 38), (38, 44)], "#1c1c20")
        c.circle(32, 27, 5, "#1c1c20")
        return c

    # 13. Ghaznavids (Qəznəlilər)
    if key in ("qezneliler", "ghaznavid", "ghaznavids"):
        c = Canvas(bg="#1c7a43")
        c.crescent(46, 32, 15, "#f2c94c", "#1c7a43", dx=5.0)
        c.circle(60, 32, 5.5, "#f2c94c")
        return c

    # 14. Khazars (Xəzərlər)
    if key in ("xezerler", "khazar", "khazars"):
        c = Canvas(bg="#1e4d8c")
        c.star(48, 32, 17, 9, 6, "#f2c94c")
        c.star(48, 32, 11, 6, 6, "#1e4d8c")
        return c

    # 15. Uyghur Khaganate (Uyğur)
    if key in ("uygurxaqanligi", "uygur", "uyghur"):
        c = Canvas(bg="#e8b828")
        c.circle(48, 32, 17, "#b82424")
        c.circle(48, 32, 11, "#e8b828")
        c.circle(44, 30, 3, "#1c1c20")
        c.circle(52, 30, 3, "#1c1c20")
        return c

    # 16. Kara-Khanids (Qaraxanilər)
    if key in ("qaraxaniler", "karakhanid", "karakhanids"):
        c = Canvas(bg="#e67e22")
        c.line(26, 44, 70, 20, "#1c1c20", 4.0)
        c.line(26, 20, 70, 44, "#1c1c20", 4.0)
        c.circle(48, 32, 7, "#f2c94c")
        return c

    # 17. Khwarazmians (Xarəzmşahlar)
    if key in ("xarezmsahlar", "khwarazm", "khwarazmian"):
        c = Canvas(bg="#1b1b20")
        c.border("#d9a932", 4)
        c.crescent(48, 32, 14, "#d9a932", "#1b1b20", dx=5.0)
        return c

    # 18. Mamluks (Məmlüklər)
    if key in ("memlukler", "mamluk", "mamluks"):
        c = Canvas(bg="#e5b82e")
        c.crescent(48, 32, 15, "#ffffff", "#e5b82e", dx=5.5)
        return c

    # 19. Afsharids (Əfşarlar)
    if key in ("efsarlar", "afsharid", "afsharids"):
        c = Canvas(bg="#f5f4ee")
        c.hstripes(["#c82333", "#1e63a8", "#f5f4ee", "#1f7a3e"])
        c.sun_disc(48, 32, 9, "#e6b830", rays=10)
        return c

    # 20. White Huns / Hephthalites (Ağ Hunlar)
    if key in ("aghunlar", "hephthalite", "whitehun"):
        c = Canvas(bg="#f4f2eb")
        c.circle(32, 32, 6, "#d4a024")
        c.circle(48, 32, 6, "#d4a024")
        c.circle(64, 32, 6, "#d4a024")
        c.border("#d4a024", 3)
        return c

    # 21. Eldiguzids / Atabegs of Azerbaijan (Eldənizlər)
    if key in ("eldenizler", "eldiguzid", "azerbaijan", "atabegs"):
        c = Canvas(bg="#9e1b24")
        c.border("#e5b83b", 4)
        c.crescent(42, 32, 14, "#e5b83b", "#9e1b24", dx=4.5)
        c.star(60, 32, 8, 3.5, 8, "#e5b83b")
        return c

    # 22. Rome (Roma)
    if key in ("roma", "rome", "roman"):
        c = Canvas(bg="#8f141b")
        c.border("#e5b83b", 4)
        c.eagle_emblem(48, 30, "#e5b83b", double_head=False)
        c.rect(34, 48, 62, 53, "#e5b83b")
        return c

    # 23. Macedonia (Makedoniya)
    if key in ("makedoniya", "macedon", "macedonia"):
        c = Canvas(bg="#a6192e")
        c.sun_disc(48, 32, 14, "#f2c94c", rays=16)
        return c

    # 24. Achaemenid Persia (Əhəmənilər)
    if key in ("ehemeniler", "persia", "achaemenid"):
        c = Canvas(bg="#8c1d2c")
        c.border("#e8be4a", 5)
        c.eagle_emblem(48, 34, "#e8be4a", double_head=False)
        return c

    # 25. Massagetae (Massagetlər)
    if key in ("massagetler", "massagetae", "scythia"):
        c = Canvas(bg="#a83226")
        c.sun_disc(48, 32, 13, "#f2c138", rays=12)
        c.ring(48, 32, 22, 20, "#f2c138")
        return c

    # 26. France (Fransa)
    if key in ("fransa", "france"):
        c = Canvas(bg="#153878")
        for (fx, fy) in [(32, 24), (64, 24), (48, 42)]:
            c.circle(fx, fy - 4, 4, "#f2c94c")
            c.circle(fx - 4, fy + 1, 3.5, "#f2c94c")
            c.circle(fx + 4, fy + 1, 3.5, "#f2c94c")
            c.rect(fx - 2, fy - 6, fx + 2, fy + 7, "#f2c94c")
        return c

    # 27. England (İngiltərə)
    if key in ("ingiltere", "england", "britain"):
        c = Canvas(bg="#f7f7f5")
        c.cross(48, 32, 12, "#c8102e")
        return c

    # 28. Russia (Rusiya)
    if key in ("rusiya", "russia"):
        c = Canvas(bg="#f5f5f5")
        c.hstripes(["#f5f5f5", "#1c4da1", "#c82333"])
        return c

    # 29. Spain (İspaniya)
    if key in ("ispaniya", "spain"):
        c = Canvas(bg="#f7f5f0")
        c.saltire("#b81d24", 10.0)
        return c

    # 30. Prussia (Prussiya)
    if key in ("prussiya", "prussia"):
        c = Canvas(bg="#f5f5f2")
        c.rect(0, 0, W, 10, "#18181c")
        c.rect(0, H - 10, W, H, "#18181c")
        c.eagle_emblem(48, 33, "#18181c", double_head=False)
        return c

    # 31. China (Çin)
    if key in ("cin", "china"):
        c = Canvas(bg="#f0c420")
        c.line(22, 46, 44, 24, "#1a4e8a", 6.0)
        c.line(44, 24, 62, 38, "#1a4e8a", 6.0)
        c.line(62, 38, 76, 22, "#1a4e8a", 5.0)
        c.circle(26, 20, 6.5, "#c81d25")
        return c

    # 32. Japan (Yaponiya)
    if key in ("yaponiya", "japan"):
        c = Canvas(bg="#f7f7f5")
        c.circle(48, 32, 16, "#bc002d")
        return c

    # 33. Maratha
    if key in ("maratha", "india"):
        c = Canvas(bg="#e86f1c")
        c.sun_disc(48, 32, 12, "#f7e07e", rays=12)
        return c

    # 34. Ancient Egypt (Qədim Misir)
    if key in ("qedimmisir", "misir", "egypt"):
        c = Canvas(bg="#19428a")
        c.border("#e5b83b", 4)
        c.ring(48, 30, 11, 7, "#e5b83b")
        c.circle(48, 30, 4.5, "#e5b83b")
        c.line(30, 22, 66, 22, "#e5b83b", 3.0)
        c.line(48, 41, 48, 52, "#e5b83b", 3.0)
        c.line(54, 39, 64, 50, "#e5b83b", 2.5)
        return c

    # 35. Poland / Lehistan
    if key in ("lehistan", "poland"):
        c = Canvas(bg="#c8102e")
        c.hstripes(["#f7f7f5", "#c8102e"])
        c.eagle_emblem(48, 32, "#e5b83b", double_head=False)
        return c

    # 36. Hungary (Macarıstan)
    if key in ("macaristan", "hungary"):
        c = Canvas(bg="#c8102e")
        c.hstripes(["#c8102e", "#f7f7f5", "#1c7a43"])
        return c

    # 37. Ayyubids (Əyyubilər — Saladin's yellow flag with red eagle)
    if key in ("eyyubiler", "ayyubid", "ayyubids"):
        c = Canvas(bg="#f2c400")
        c.eagle_emblem(48, 34, "#a61111", double_head=True)
        return c

    # 38. Hittites (Hititlər — terracotta + Alacahöyük golden sun disc)
    if key in ("hititler", "hittite", "hittites"):
        c = Canvas(bg="#9c3a24")
        c.border("#e5b83b", 4)
        c.ring(48, 32, 16, 12, "#e5b83b")
        c.sun_disc(48, 32, 8, "#e5b83b", rays=8)
        return c

    # 39. Portugal (Portuqaliya)
    if key in ("portuqaliya", "portugal"):
        c = Canvas(bg="#f7f7f5")
        c.cross(48, 32, 14, "#1a4e8a")
        c.circle(48, 32, 4, "#f7f7f5")
        c.circle(48, 18, 4, "#f7f7f5")
        c.circle(48, 46, 4, "#f7f7f5")
        c.circle(34, 32, 4, "#f7f7f5")
        c.circle(62, 32, 4, "#f7f7f5")
        return c

    # 40. Netherlands (Hollandiya — Prince's Flag: orange, white, blue)
    if key in ("hollandiya", "netherlands", "dutch"):
        c = Canvas(bg="#f7f7f5")
        c.hstripes(["#f08c00", "#f7f7f5", "#1668d4"])
        return c

    # 41. Georgia (Gürcüstan — Queen Tamar's red-black quartered banner)
    if key in ("gurcustan", "georgia"):
        c = Canvas(bg="#141418")
        c.rect(0, 0, W // 2, H // 2, "#a80d0d")
        c.rect(W // 2, H // 2, W, H, "#a80d0d")
        return c

    # 42. Zulu Kingdom (Zulu Krallığı)
    if key in ("zulukralligi", "zulu"):
        c = Canvas(bg="#2b2118")
        c.border("#d99b26", 4)
        c.poly([(48, 12), (62, 32), (48, 52), (34, 32)], "#f2efe9")
        c.line(26, 48, 70, 16, "#d99b26", 3.0)
        c.line(26, 16, 70, 48, "#d99b26", 3.0)
        return c

    # 43. Byzantium (Bizans — crimson with golden Chi-Rho)
    if key in ("bizans", "byzantium", "byzantine"):
        c = Canvas(bg="#a60d0d")
        c.line(48, 12, 48, 52, "#e8b838", 5.0)
        c.line(30, 18, 66, 46, "#e8b838", 4.5)
        c.line(66, 18, 30, 46, "#e8b838", 4.5)
        c.ring(54, 20, 7, 3.5, "#e8b838")
        return c

    # 44. Sassanids (Sasanilər — Derafsh Kaviani purple/red/gold)
    if key in ("sasaniler", "sassanid", "sassanids"):
        c = Canvas(bg="#5c2483")
        c.border("#d91e18", 8)
        c.line(24, 16, 72, 48, "#f2d624", 6.0)
        c.line(72, 16, 24, 48, "#f2d624", 6.0)
        c.circle(48, 32, 6.5, "#f2d624")
        c.circle(48, 16, 3.5, "#f2d624")
        c.circle(48, 48, 3.5, "#f2d624")
        c.circle(26, 32, 3.5, "#f2d624")
        c.circle(70, 32, 3.5, "#f2d624")
        return c

    # 45. Babylon (Babil — cobalt blue with golden 8-pointed Star of Ishtar)
    if key in ("babil", "babylon", "babylonia"):
        c = Canvas(bg="#153c78")
        c.border("#e5b83b", 4)
        c.star(48, 32, 18, 7, 8, "#f2c94c")
        c.circle(48, 32, 5.5, "#f2c94c")
        return c

    # 46. Assyria (Assuriya — maroon with golden 4-pointed Star of Shamash)
    if key in ("assuriya", "assyria"):
        c = Canvas(bg="#6e1620")
        c.border("#e5b83b", 4)
        c.star(48, 32, 20, 6, 4, "#f2c94c")
        c.circle(48, 32, 6, "#f2c94c")
        return c

    # 47. Austria / Habsburgs (Avstriya — Imperial gold with black double eagle + red-white-red shield)
    if key in ("avstriya", "habsburq", "austria", "habsburg"):
        c = Canvas(bg="#f2c400")
        c.eagle_emblem(48, 34, "#18181c", double_head=True)
        c.rect(42, 26, 54, 40, "#c8102e")
        c.rect(42, 31, 54, 35, "#f7f7f5")
        return c

    # 48. Sweden (İsveç — Royal blue with yellow Nordic cross)
    if key in ("isvec", "sweden"):
        c = Canvas(bg="#1d65a6")
        c.cross(36, 32, 12, "#f2d024")
        return c

    # 49. Mali Empire (Mali — crimson with golden rectangle)
    if key in ("mali",):
        c = Canvas(bg="#cc0e38")
        c.rect(18, 13, W - 18, H - 13, "#f2c400")
        return c

    # 50. Inca Empire (İnka — Rainbow stripes with golden sun)
    if key in ("inka", "inca"):
        c = Canvas(bg="#f7f7f5")
        c.hstripes(["#d62828", "#f77f00", "#fcbf49", "#2a9d8f", "#219ebc", "#1d3557", "#6a4c93"])
        c.sun_disc(48, 32, 8, "#f2c94c", rays=10)
        return c

    # 51. Aztec Empire (Astek — jade green with golden Sun Stone)
    if key in ("astek", "aztec"):
        c = Canvas(bg="#186b4a")
        c.border("#e5b83b", 4)
        c.sun_disc(48, 32, 13, "#f2c94c", rays=12)
        c.ring(48, 32, 18, 15, "#f2c94c")
        return c

    # 52. Sparta (Spartalılar — deep crimson with golden Lambda Λ)
    if key in ("spartalilar", "sparta", "spartans"):
        c = Canvas(bg="#8f1118")
        c.border("#e5b83b", 4)
        c.line(30, 50, 48, 14, "#f2c94c", 7.0)
        c.line(48, 14, 66, 50, "#f2c94c", 7.0)
        return c

    # 53. Vikings (Vikinqlər — deep navy/crimson Raven Banner)
    if key in ("vikinqler", "vikings", "viking", "norway"):
        c = Canvas(bg="#f2ede0")
        c.border("#8f141b", 5)
        c.eagle_emblem(48, 34, "#1a1a20", double_head=False)
        return c

    # Fallback for any custom/extra civ in civs.json
    c = Canvas(bg=fallback_hex)
    c.border("#e5b83b", 4)
    c.star(48, 32, 14, 6, 6, "#f7f5eb")
    return c


def generate_all_flags():
    civs_path = ROOT / "shared" / "civs.json"
    out_dir = ROOT / "godot" / "art" / "flags"
    out_dir.mkdir(parents=True, exist_ok=True)

    if not civs_path.exists():
        raise RuntimeError("shared/civs.json tapilmadi!")

    raw = json.loads(civs_path.read_text(encoding="utf-8"))
    civ_list = raw if isinstance(raw, list) else list(raw.values())

    count = 0
    for civ in civ_list:
        cid = str(civ.get("id", "")).strip()
        if not cid:
            continue
        col = str(civ.get("color", "#b5332a"))
        keys = [_norm(civ.get("name", "")), _norm(civ.get("short", "")), _norm(cid)]
        chosen = None
        for k in keys:
            if k:
                # Try matching specific known key first
                test_c = draw_flag_for(k, fallback_hex=col)
                # Prefer first key that hits an explicit design
                if k in KNOWN_KEYS:
                    chosen = test_c
                    break
        if chosen is None:
            chosen = draw_flag_for(_norm(cid), fallback_hex=col)
        chosen.subtle_fabric_shade()
        (out_dir / "{}.png".format(cid)).write_bytes(chosen.to_png_bytes())
        count += 1

    print("[OK] godot/art/flags/ -> {} dovlet bayragi PNG yaradildi!".format(count))


KNOWN_KEYS = {
    "osmanli", "ottoman", "ottomans", "turkey",
    "boyukselcuqlu", "selcuqlu", "seljuk", "seljuks",
    "sefevi", "safavid", "safavids",
    "goyturk", "gokturk", "gokturks",
    "boyukhun", "hun", "xiongnu", "greathun",
    "avropahunlari", "avropahunu", "europeanhun", "attila",
    "teymuriler", "timurid", "timurids",
    "qizilorda", "goldenhorde",
    "monqollar", "mongol", "mongols",
    "baburlular", "mughal", "mughals",
    "agqoyunlu", "aqqoyunlu",
    "qaraqoyunlu", "karaqoyunlu",
    "qezneliler", "ghaznavid", "ghaznavids",
    "xezerler", "khazar", "khazars",
    "uygurxaqanligi", "uygur", "uyghur",
    "qaraxaniler", "karakhanid", "karakhanids",
    "xarezmsahlar", "khwarazm", "khwarazmian",
    "memlukler", "mamluk", "mamluks",
    "efsarlar", "afsharid", "afsharids",
    "aghunlar", "hephthalite", "whitehun",
    "eldenizler", "eldiguzid", "azerbaijan", "atabegs",
    "roma", "rome", "roman",
    "makedoniya", "macedon", "macedonia",
    "ehemeniler", "persia", "achaemenid",
    "massagetler", "massagetae", "scythia",
    "fransa", "france",
    "ingiltere", "england", "britain",
    "rusiya", "russia",
    "ispaniya", "spain",
    "prussiya", "prussia",
    "cin", "china",
    "yaponiya", "japan",
    "maratha", "india",
    "qedimmisir", "misir", "egypt",
    "lehistan", "poland",
    "macaristan", "hungary",
    "eyyubiler", "ayyubid", "ayyubids",
    "hititler", "hittite", "hittites",
    "portuqaliya", "portugal",
    "hollandiya", "netherlands", "dutch",
    "gurcustan", "georgia",
    "zulukralligi", "zulu",
    "bizans", "byzantium", "byzantine",
    "sasaniler", "sassanid", "sassanids",
    "babil", "babylon", "babylonia",
    "assuriya", "assyria",
    "avstriya", "habsburq", "austria", "habsburg",
    "isvec", "sweden",
    "mali",
    "inka", "inca",
    "astek", "aztec",
    "spartalilar", "sparta", "spartans",
    "vikinqler", "vikings", "viking", "norway",
}


# ==============================================================================
# 3. Patch godot/scripts/unit2d.gd — Esger (ucbucaq), Serkerde/Kral (boyuk), Gemi bayragi
# ==============================================================================
UNIT_FLAG_HELPER = '''

static var _unit_flag_cache := {}


func _load_unit_flag(cid: String) -> Texture2D:
\tif cid == "":
\t\treturn null
\tif not _unit_flag_cache.has(cid):
\t\tvar p_png := "res://art/flags/%s.png" % cid
\t\tvar p_webp := "res://art/flags/%s.webp" % cid
\t\tif ResourceLoader.exists(p_png):
\t\t\t_unit_flag_cache[cid] = load(p_png)
\t\telif ResourceLoader.exists(p_webp):
\t\t\t_unit_flag_cache[cid] = load(p_webp)
\t\telse:
\t\t\t_unit_flag_cache[cid] = null
\treturn _unit_flag_cache[cid]


## Esgerlerde ucbucaq bayraq, Serkerde/Krallarda boyuk bayraq, Gemilerde dor bayragi
func _draw_unit_flag(ut: String, cid: String, fallback_col: Color) -> void:
\tvar tex := _load_unit_flag(cid)
\tvar is_leader := (ut == "king" or ut == "commander")
\tvar is_ship := Rules.is_naval(ut)
\tvar base_pos := Vector2(10.0, -4.0) if not is_ship else Vector2(2.0, -14.0)
\tvar pole_h := 32.0 if is_leader else (24.0 if is_ship else 22.0)
\tvar flag_w := 20.0 if is_leader else (16.0 if is_ship else 13.0)
\tvar flag_h := 13.0 if is_leader else (10.0 if is_ship else 8.0)
\tvar top_pos := base_pos + Vector2(0.0, -pole_h)

\t# Wooden spear/flagpole with golden finial
\tdraw_line(base_pos, top_pos, Color("5a391e"), 1.8 if is_leader else 1.4, true)
\tdraw_circle(top_pos + Vector2(0.0, -1.2), 1.8 if is_leader else 1.3, Color("e6c15a"))

\tif is_leader or is_ship:
\t\t# Large rectangular royal banner (king/commander) or ship flag
\t\tvar rect := Rect2(top_pos + Vector2(1.0, 0.0), Vector2(flag_w, flag_h))
\t\tif tex != null:
\t\t\tdraw_texture_rect(tex, rect, false)
\t\telse:
\t\t\tdraw_rect(rect, fallback_col)
\t\tvar trim := Color("e6c15a") if is_leader else Color(0.15, 0.12, 0.08, 0.55)
\t\tdraw_rect(rect, trim, false, 1.1 if is_leader else 0.8)
\telse:
\t\t# Triangular pennant for regular soldiers
\t\tvar pts := PackedVector2Array([
\t\t\ttop_pos + Vector2(1.0, 0.0),
\t\t\ttop_pos + Vector2(1.0 + flag_w, flag_h * 0.5),
\t\t\ttop_pos + Vector2(1.0, flag_h),
\t\t])
\t\tif tex != null:
\t\t\tvar uvs := PackedVector2Array([Vector2(0.0, 0.0), Vector2(1.0, 0.5), Vector2(0.0, 1.0)])
\t\t\tdraw_polygon(pts, PackedColorArray([Color.WHITE, Color.WHITE, Color.WHITE]), uvs, tex)
\t\telse:
\t\t\tdraw_colored_polygon(pts, fallback_col)
\t\tdraw_polyline(PackedVector2Array([pts[0], pts[1], pts[2], pts[0]]), Color(0.15, 0.12, 0.08, 0.55), 0.8, true)
'''


def patch_unit2d_gd():
    rel = "godot/scripts/unit2d.gd"
    p = ROOT / rel
    if not p.exists():
        print("[WARN] {} tapilmadi!".format(rel))
        return
    text = p.read_text(encoding="utf-8")

    # 1. Remove flat team-color recoloring on unit sprite (MapArt.team -> MapArt.piece)
    text_new = re.sub(
        r"MapArt\.team\(\s*self\s*,\s*([^,]+)\s*,\s*([^,]+)\s*,\s*[^)]+\)",
        r"MapArt.piece(self, \1, \2)",
        text,
    )
    if text_new != text:
        print("[OK] unit2d.gd -> esger reng temasi legv edildi (tebii gorunus)")
        text = text_new

    # 2. Detect field names from setup(...) signature
    # Typical: func setup(uid, utype, uowner, ucol, at, m, cid)
    ut_var = "kind"
    cid_var = "civ_id"
    col_var = "color"

    for cand in ("unit_type", "kind", "type"):
        if re.search(r"\bvar\s+{}\b".format(cand), text):
            ut_var = cand
            break
    for cand in ("civ_id", "civId", "civ"):
        if re.search(r"\bvar\s+{}\b".format(cand), text):
            cid_var = cand
            break
    for cand in ("team_color", "color", "col"):
        if re.search(r"\bvar\s+{}\b".format(cand), text):
            col_var = cand
            break

    # 3. Call _draw_unit_flag inside _draw()
    if "_draw_unit_flag(" not in text:
        m_draw = re.search(r"(func _draw\(\) -> void:[\s\S]*?)(?=\nfunc |\nstatic func |\Z)", text)
        if m_draw:
            draw_block = m_draw.group(1).rstrip()
            call_line = "\n\t_draw_unit_flag(str({ut}), str({cid}), {col})".format(
                ut=ut_var, cid=cid_var, col=col_var
            )
            text = text[: m_draw.start(1)] + draw_block + call_line + "\n" + text[m_draw.end(1) :]
            text = text.rstrip() + "\n" + UNIT_FLAG_HELPER
            p.write_text(text, encoding="utf-8")
            print("[OK] godot/scripts/unit2d.gd -> esger (ucbucaq), serkerde/kral (boyuk) ve gemi bayraqlari elave edildi!")
        else:
            print("[WARN] unit2d.gd icinde func _draw() tapilmadi!")
    else:
        print("[OK] godot/scripts/unit2d.gd artiq yenilenib.")


# ==============================================================================
# 12. Artiq fayl temizliyi + tam shared/ sinxronizasiyasi + conformance
# ==============================================================================
def cleanup_and_sync_all_shared():
    stray = ROOT / "MAX_BUILDING_LEVEL)"
    if stray.exists():
        stray.unlink()
        print("[OK] Artiq 'MAX_BUILDING_LEVEL)' fayli silindi")
    for name in ("buildings.json", "rulers.json", "units.json", "techs.json", "civs.json"):
        sync_shared(name)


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
    generate_all_flags()
    patch_unit2d_gd()
    cleanup_and_sync_all_shared()
    regen_conformance()
    print("\nButun yenilikler (serhedler, 53 bayraq, esger/serkerde bayraqlari, qisla, can, hokmdarlar) ugurla tetbiq edildi!")


if __name__ == "__main__":
    main()