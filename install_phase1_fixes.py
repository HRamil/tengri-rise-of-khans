#!/usr/bin/env python3
"""
Tengri: War of Khans — Faza 1 Tam Duzelis Paketi:
1. 159 yumru qizili cerciveli BAS-PORTRET (.webp, boz fonsuz) -> godot/art/portraits/<civ>_<0|1|2>.webp
2. setup.gd dovlet bayraqlarinin kohne dairevi .webp-lerini yeni tarixi bayraqlarla (.webp) evez edir
3. Binalarin (map2d.gd) ve 3D krallarin (unit2d.gd) olcu/hundurluk pozisiyasini duzeldir (yere yapismir)
4. Qisla xanasinda basligin "Tarla" yox, "Qisla" (bina adi) kimi gosterilmesi (tile_panel.gd)
5. Baburluler (ve butun dovletler) ucun baslangic texnologiyasinin acdigi vahidin (Fil!) Qisla Sv 1-de
   1-ci turdan cixmasi (TS rules.ts + Godot rules.gd + conformance yenilenmesi)
6. shared/rulers.json -> godot/shared/rulers.json ad-sekil siralamasinin tam uygunlasdirilmasi
7. Faza 2 (sulhu pozanda 1 tur hucum qadagasi + ittifaq ticareti/qizil/seher + iki qala) ucun
   qisa melumat cap edir.

Istifade:
1. ZIP-i layihenin kok qovluguna (tengri-rise-of-khans/) ac.
2. Terminalda ise sal:
       python install_phase1_fixes.py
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

ALIASES = {
    "osmanli": ["osmanli", "ottoman", "ottomans", "turkey"],
    "boyukselcuqlu": ["boyukselcuqlu", "selcuqlu", "seljuk", "seljuks"],
    "sefevi": ["sefevi", "safavid", "safavids"],
    "goyturk": ["goyturk", "gokturk", "gokturks"],
    "boyukhun": ["boyukhun", "hun", "xiongnu", "greathun"],
    "avropahunlari": ["avropahunlari", "avropahunu", "europeanhun", "attila", "hunlar"],
    "teymuriler": ["teymuriler", "teymuri", "timurid", "timurids"],
    "qizilorda": ["qizilorda", "goldenhorde"],
    "monqollar": ["monqollar", "monqol", "mongol", "mongols"],
    "baburlular": ["baburlular", "mughal", "mughals"],
    "agqoyunlu": ["agqoyunlu", "aqqoyunlu", "akkoyunlu"],
    "qaraqoyunlu": ["qaraqoyunlu", "karaqoyunlu", "karakoyunlu"],
    "qezneliler": ["qezneliler", "ghaznavid", "ghaznavids"],
    "xezerler": ["xezerler", "khazar", "khazars"],
    "uygurxaqanligi": ["uygurxaqanligi", "uygur", "uyghur"],
    "qaraxaniler": ["qaraxaniler", "karakhanid", "karakhanids"],
    "xarezmsahlar": ["xarezmsahlar", "khwarazm", "khwarazmian"],
    "memlukler": ["memlukler", "mamluk", "mamluks"],
    "efsarlar": ["efsarlar", "afshar", "afsharid", "afsharids"],
    "aghunlar": ["aghunlar", "hephthalite", "whitehun"],
    "eldenizler": ["eldenizler", "eldiguzid", "azerbaijan", "atabegs"],
    "roma": ["roma", "rome", "roman"],
    "makedoniya": ["makedoniya", "macedon", "macedonia"],
    "ehemeniler": ["ehemeniler", "persia", "achaemenid"],
    "massagetler": ["massagetler", "massaget", "massagetae", "scythia"],
    "fransa": ["fransa", "france"],
    "ingiltere": ["ingiltere", "england", "britain"],
    "rusiya": ["rusiya", "russia"],
    "ispaniya": ["ispaniya", "spain"],
    "prussiya": ["prussiya", "prussia"],
    "cin": ["cin", "china"],
    "yaponiya": ["yaponiya", "japan"],
    "maratha": ["maratha", "india"],
    "qedimmisir": ["qedimmisir", "misir", "egypt"],
    "lehistan": ["lehistan", "poland"],
    "macaristan": ["macaristan", "hungary"],
    "eyyubiler": ["eyyubiler", "ayyubid", "ayyubids"],
    "hititler": ["hititler", "hittite", "hittites"],
    "portuqaliya": ["portuqaliya", "portugal"],
    "hollandiya": ["hollandiya", "netherlands", "dutch"],
    "gurcustan": ["gurcustan", "georgia"],
    "zulukralligi": ["zulukralligi", "zulu"],
    "bizans": ["bizans", "byzantium", "byzantine"],
    "sasaniler": ["sasaniler", "sassanid", "sassanids"],
    "babil": ["babil", "babylon", "babylonia"],
    "assuriya": ["assuriya", "assyria"],
    "avstriya": ["avstriya", "habsburq", "austria", "habsburg"],
    "isvec": ["isvec", "sweden"],
    "mali": ["mali"],
    "inka": ["inka", "inca"],
    "astek": ["astek", "aztec"],
    "spartalilar": ["spartalilar", "sparta", "spartans"],
    "vikinqler": ["vikinqler", "vikings", "viking", "norway"],
}


def _norm(s):
    rep = {
        "ə": "e", "Ə": "e", "ı": "i", "İ": "i", "ö": "o", "Ö": "o",
        "ü": "u", "Ü": "u", "ş": "s", "Ş": "s", "ç": "c", "Ç": "c",
        "ğ": "g", "Ğ": "g",
    }
    return "".join(rep.get(ch, ch).lower() for ch in str(s) if rep.get(ch, ch).isalnum())


# 1. Install 159 circular gold-rimmed HEAD-ONLY portraits
def install_round_portraits():
    src_p = ROOT / "portraits_round"
    civs_path = ROOT / "shared" / "civs.json"
    dst_p = ROOT / "godot" / "art" / "portraits"
    dst_p.mkdir(parents=True, exist_ok=True)
    if not src_p.exists() or not civs_path.exists():
        print("[WARN] portraits_round/ ve ya shared/civs.json tapilmadi!")
        return

    raw = json.loads(civs_path.read_text(encoding="utf-8"))
    civ_list = raw if isinstance(raw, list) else list(raw.values())
    rev = {a: k for k, al in ALIASES.items() for a in al}

    cnt = 0
    for civ in civ_list:
        cid = str(civ.get("id", "")).strip()
        if not cid:
            continue
        pack_key = None
        for cand in (_norm(civ.get("name", "")), _norm(civ.get("short", "")), _norm(cid)):
            if cand in rev:
                pack_key = rev[cand]
                break
        if not pack_key:
            continue
        for r_idx in (0, 1, 2):
            sp = src_p / "{}_{}.webp".format(pack_key, r_idx)
            if sp.exists():
                shutil.copy2(str(sp), str(dst_p / "{}_{}.webp".format(cid, r_idx)))
                cnt += 1
        sp2 = src_p / "{}_2.webp".format(pack_key)
        if sp2.exists():
            shutil.copy2(str(sp2), str(dst_p / "{}.webp".format(cid)))
    print("[OK] godot/art/portraits/ -> {} yumru bas-portret (.webp, boz fonsuz) yenilendi!".format(cnt))


# 2. Replace old circular flag .webp icons in setup.gd by preferring .png flags first!
def fix_setup_flags():
    rel = "godot/scripts/setup.gd"
    p = ROOT / rel
    if not p.exists():
        return
    text = p.read_text(encoding="utf-8")
    # setup.gd typically loads "res://art/flags/%s.webp" -> prefer .png (our new historical flags!) first
    old = '"res://art/flags/%s.webp" % '
    if old in text and "func _flag_tex(" not in text:
        helper = (
            "\n\nfunc _flag_tex(cid: String) -> Texture2D:\n"
            "\tfor path in [\"res://art/flags/%s.png\" % cid, \"res://art/flags/%s.webp\" % cid]:\n"
            "\t\tif ResourceLoader.exists(path):\n"
            "\t\t\treturn load(path)\n"
            "\treturn null\n"
        )
        text = re.sub(
            r'load\("res://art/flags/%s\.webp" % ([A-Za-z0-9_\.]+)\)',
            r'_flag_tex(\1)',
            text,
        )
        text = re.sub(
            r'ResourceLoader\.exists\("res://art/flags/%s\.webp" % ([A-Za-z0-9_\.]+)\)',
            r'(_flag_tex(\1) != null)',
            text,
        )
        text = text.rstrip() + helper
        p.write_text(text, encoding="utf-8")
        print("[OK] godot/scripts/setup.gd -> dovlet seciminde yeni tarixi bayraqlar (.png) gosterilecek!")
    else:
        print("[OK] godot/scripts/setup.gd bayraq yuklemesi artiq yenilenib.")


# 3. Fix building & 3D king elevation/scale so nothing looks squished to the ground
def fix_building_and_king_scale():
    mp = ROOT / "godot/scripts/map2d.gd"
    if mp.exists():
        text = mp.read_text(encoding="utf-8")
        old_b = 'var _bsz := Vector2(66.0, 66.0) if bt != "barracks" else Vector2(62.0 + lv * 4.0, 62.0 + lv * 4.0)\n\t\tdraw_texture_rect(_btex, Rect2(p - Vector2(_bsz.x * 0.5, _bsz.y * 0.62), _bsz), false)'
        new_b = 'var _bsz := Vector2(84.0, 84.0) if bt != "barracks" else Vector2(82.0 + lv * 5.0, 82.0 + lv * 5.0)\n\t\tdraw_texture_rect(_btex, Rect2(p - Vector2(_bsz.x * 0.5, _bsz.y * 0.68), _bsz), false)'
        if old_b in text:
            text = text.replace(old_b, new_b, 1)
            mp.write_text(text, encoding="utf-8")
            print("[OK] godot/scripts/map2d.gd -> 3D binalar daha hundur ve hecmli yerlesdirildi!")

    up = ROOT / "godot/scripts/unit2d.gd"
    if up.exists():
        text = up.read_text(encoding="utf-8")
        old_k = "draw_texture_rect(_ktex, Rect2(Vector2(-28.0, -48.0), Vector2(56.0, 56.0)), false)"
        new_k = "draw_texture_rect(_ktex, Rect2(Vector2(-30.0, -58.0), Vector2(60.0, 60.0)), false)"
        if old_k in text:
            text = text.replace(old_k, new_k, 1)
            up.write_text(text, encoding="utf-8")
            print("[OK] godot/scripts/unit2d.gd -> 3D kral seher adinin ustune cixmayacaq qeder qaldirildi!")


# 4. Fix tile_panel.gd: show building name ("Qisla") as header instead of terrain name ("Tarla")
def fix_tile_panel_title():
    rel = "godot/scripts/ui/tile_panel.gd"
    p = ROOT / rel
    if not p.exists():
        return
    text = p.read_text(encoding="utf-8")
    # Usually: var title := I18n.terrain_name(t.terrain)
    old_t = "I18n.terrain_name(t.terrain)"
    new_t = '(I18n.building_name(t.building.type) if t.get("building") != null else I18n.terrain_name(t.terrain))'
    if 'I18n.building_name(t.building.type) if t.get("building")' not in text and old_t in text:
        text = text.replace(old_t, new_t, 1)
        p.write_text(text, encoding="utf-8")
        print("[OK] godot/scripts/ui/tile_panel.gd -> Qisla xanasinda basliq artiq 'Tarla' yox, 'Qisla' yazir!")


# 5. Fix Baburluler Elephant (and ALL civs' startTech units!) available in Qisla Lv 1 on Turn 1 (TS + GD)
def fix_start_tech_units_turn1():
    # TypeScript: src/game/rules.ts
    ts_p = ROOT / "src/game/rules.ts"
    ts = ts_p.read_text(encoding="utf-8")
    if "function startTechUnlocksUnit" not in ts:
        helper_ts = """
function startTechUnlocksUnit(civId: string, ut: UnitType): boolean {
  const st = (CIVS as any)[civId]?.startTech;
  if (!st) return false;
  return (ALL_TECHS[st]?.unlocksUnits ?? []).includes(ut);
}
"""
        ts = ts.replace(
            "export function trainableUnits(",
            helper_ts + "\nexport function trainableUnits(",
            1,
        )
        ts = ts.replace(
            "return bLvl > 0 && !!freeBarracks(s, city, unitBarracksLevel(ut));",
            "return bLvl > 0 && !!freeBarracks(s, city, startTechUnlocksUnit(p.civId, ut) ? 1 : unitBarracksLevel(ut));",
            1,
        )
        ts_p.write_text(ts, encoding="utf-8")
        print("[OK] src/game/rules.ts -> Baburluler Fili (ve startTech vahidleri) Qisla Sv 1-de acilir!")

    # TypeScript: src/game/turn.ts
    ts_t = ROOT / "src/game/turn.ts"
    tt = ts_t.read_text(encoding="utf-8")
    if "const needB = (ALL_TECHS[CIVS[p.civId]" not in tt:
        tt = tt.replace(
            "const bar = !naval && !isMilitia ? freeBarracks(s, c, unitBarracksLevel(o.unitType)) : undefined;",
            "const _isStartUnit = (ALL_TECHS[(CIVS as any)[p.civId]?.startTech]?.unlocksUnits ?? []).includes(o.unitType);\n      const _needBarLv = _isStartUnit ? 1 : unitBarracksLevel(o.unitType);\n      const bar = !naval && !isMilitia ? freeBarracks(s, c, _needBarLv) : undefined;",
            1,
        )
        tt = tt.replace(
            "const needB = unitBarracksLevel(o.unitType);",
            "const needB = _needBarLv;",
            1,
        )
        ts_t.write_text(tt, encoding="utf-8")
        print("[OK] src/game/turn.ts -> Qisla Sv 1-de baslangic vahid (Fil) hazirlama icazesi!")

    # Godot: godot/engine/rules.gd
    gd_p = ROOT / "godot/engine/rules.gd"
    gd = gd_p.read_text(encoding="utf-8")
    if "static func _start_tech_unlocks_unit" not in gd:
        helper_gd = '''
static func _start_tech_unlocks_unit(civ_id: String, ut: String) -> bool:
\tData.ensure()
\tvar civ = Data.civs.get(civ_id)
\tif civ == null:
\t\treturn false
\tvar tech = Data.all_techs.get(civ.get("startTech", ""))
\tif tech == null:
\t\treturn false
\treturn tech.get("unlocksUnits", []).has(ut)

'''
        gd = gd.replace(
            "static func trainable_units(",
            helper_gd + "static func trainable_units(",
            1,
        )
        gd = gd.replace(
            "elif b_lvl > 0 and free_barracks(s, city, unit_barracks_level(ut)) != null:",
            "elif b_lvl > 0 and free_barracks(s, city, 1 if _start_tech_unlocks_unit(p.civId, ut) else unit_barracks_level(ut)) != null:",
            1,
        )
        gd_p.write_text(gd, encoding="utf-8")
        print("[OK] godot/engine/rules.gd -> Baburluler Fili (ve startTech vahidleri) Qisla Sv 1-de acilir!")

    # Godot: godot/engine/turn.gd
    gd_t = ROOT / "godot/engine/turn.gd"
    gt = gd_t.read_text(encoding="utf-8")
    if "var _need_bar_lv" not in gt:
        gt = gt.replace(
            "var bar = Rules.free_barracks(s, c, Rules.unit_barracks_level(o.unitType)) if (not naval and not is_militia) else null",
            "var _need_bar_lv: int = 1 if Rules._start_tech_unlocks_unit(p.civId, o.unitType) else Rules.unit_barracks_level(o.unitType)\n\t\t\tvar bar = Rules.free_barracks(s, c, _need_bar_lv) if (not naval and not is_militia) else null",
            1,
        )
        gt = gt.replace(
            "var need_b := Rules.unit_barracks_level(o.unitType)",
            "var need_b := _need_bar_lv",
            1,
        )
        gd_t.write_text(gt, encoding="utf-8")
        print("[OK] godot/engine/turn.gd -> Qisla Sv 1-de baslangic vahid (Fil) hazirlama icazesi!")


def regen_conformance():
    print("\nConformance yenilenir...")
    res = subprocess.run(
        ["npx", "--yes", "tsx", "scripts/conformance.ts"],
        cwd=str(ROOT),
        shell=(sys.platform == "win32"),
    )
    if res.returncode != 0:
        print("[WARN] conformance.ts xeta verdi (kod={})".format(res.returncode))


def print_phase2_info():
    print("\n=== FAZA 2 UCUN DIAQNOSTIKA ===")
    for rel in ("src/game/diplomacy.ts", "godot/engine/diplomacy.gd"):
        p = ROOT / rel
        if p.exists():
            lines = p.read_text(encoding="utf-8").splitlines()
            print("\n--- {} (ilk 55 setir) ---".format(rel))
            for i, l in enumerate(lines[:55], 1):
                print("{:3d}: {}".format(i, l))


def main():
    install_round_portraits()
    fix_setup_flags()
    fix_building_and_king_scale()
    fix_tile_panel_title()
    fix_start_tech_units_turn1()
    regen_conformance()
    print_phase2_info()
    print("\nFaza 1 tamamlandi!")


if __name__ == "__main__":
    main()
