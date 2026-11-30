#!/usr/bin/env python3
"""
Tengri: War of Khans — 5 Duzelis Paketi:
1. tile_panel.gd: Qisla (ve diger binalar) olan xanada basliq "Tarla" yox, bina adi ("Qisla") yazir.
2. tech_tree.gd: Telefon modunda (Android) ekrana toxunan kimi uzaqlasdirma (emulated mouse + touch) xetasi aradan qaldirilir.
3. game.gd: Bos eraziye vuranda asagi panel yarim ekrani tutmur, mezmuna uygun yigcam qalir.
4. map2d.gd: Diger 3D binalar (qisla, oduncu, tarla ve s.) seher binasindan kicik ve xana olcusune (TW) uygun cekilir.
5. rules.ts / turn.ts / rules.gd / turn.gd: Qisla 1-ci seviyyede yalniz Piyada cixir; Nizeci ve diger tech ordulari ucun Qisla boyudulmelidir (Sv 2+).

Ise salmaq ucun (tengri-rise-of-khans qovlugunda):
    python fix_5_issues.py
"""
import re
import subprocess
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent


# 1. tile_panel.gd: Qisla xanasinda "Tarla" evezine bina adi ("Qisla")
def fix_1_tile_panel_title():
    p = ROOT / "godot" / "scripts" / "ui" / "tile_panel.gd"
    if not p.exists():
        print(f"[WARN] Tapilmadi: {p}")
        return
    text = p.read_text(encoding="utf-8").replace("\r\n", "\n")

    if "var b_head = t.get(\"building\")" in text:
        print("[OK] 1. tile_panel.gd -> artiq duzeldilib.")
        return

    old_block = "\thead = I18n.terrain(t.terrain)"
    new_block = (
        '\tvar b_head = t.get("building")\n'
        '\t\tif b_head != null and String(b_head.get("type", "")) != "":\n'
        '\t\t\thead = I18n.building_name(b_head.type)\n'
        '\t\telse:\n'
        '\t\t\thead = I18n.terrain(t.terrain)'
    )
    # Match exact indentation of head = I18n.terrain(t.terrain)
    m = re.search(r"^([ \t]+)head = I18n\.terrain\(t\.terrain\)$", text, re.MULTILINE)
    if not m:
        print("[WARN] 1. tile_panel.gd -> 'head = I18n.terrain(t.terrain)' tapilmadi.")
        return
    ind = m.group(1)
    repl = (
        f'{ind}var b_head = t.get("building")\n'
        f'{ind}if b_head != null and String(b_head.get("type", "")) != "":\n'
        f'{ind}\thead = I18n.building_name(b_head.type)\n'
        f'{ind}else:\n'
        f'{ind}\thead = I18n.terrain(t.terrain)'
    )
    text = text[:m.start()] + repl + text[m.end():]
    p.write_text(text, encoding="utf-8")
    print("[OK] 1. tile_panel.gd -> Qisla ve binalar artiq oz adi ile yazilacaq.")


# 2. tech_tree.gd: Android-de toxunanda uzaqlasdirma (emulated mouse + touch qarsilasmasi)
def fix_2_tech_tree_touch_zoom():
    p = ROOT / "godot" / "scripts" / "ui" / "tech_tree.gd"
    if not p.exists():
        print(f"[WARN] Tapilmadi: {p}")
        return
    text = p.read_text(encoding="utf-8").replace("\r\n", "\n")

    if "DEVICE_ID_EMULATION" in text:
        print("[OK] 2. tech_tree.gd -> artiq duzeldilib.")
        return

    changed = False
    if "if e is InputEventMouseButton:\n" in text:
        text = text.replace(
            "if e is InputEventMouseButton:\n",
            "if e is InputEventMouseButton:\n\t\tif e.device == InputEvent.DEVICE_ID_EMULATION:\n\t\t\treturn\n",
            1,
        )
        changed = True
    if "elif e is InputEventMouseMotion:\n" in text:
        text = text.replace(
            "elif e is InputEventMouseMotion:\n",
            "elif e is InputEventMouseMotion:\n\t\tif e.device == InputEvent.DEVICE_ID_EMULATION:\n\t\t\treturn\n",
            1,
        )
        changed = True

    old_pinch = "var z := clampf(_start.zoom * d1 / maxf(d0, 1.0), _min_zoom(), MAX_ZOOM)"
    new_pinch = "if d0 < 12.0:\n\t\t\treturn\n\t\tvar z := clampf(_start.zoom * d1 / d0, _min_zoom(), MAX_ZOOM)"
    if old_pinch in text:
        text = text.replace(old_pinch, new_pinch, 1)
        changed = True

    if changed:
        p.write_text(text, encoding="utf-8")
        print("[OK] 2. tech_tree.gd -> Android toxunma uzaqlasdirma xetasi duzeldildi.")
    else:
        print("[WARN] 2. tech_tree.gd -> _gui_input hissesi tapilmadi.")


# 3. game.gd: Bos eraziye vuranda asagi panelin yarim ekrani tutmamasi
def fix_3_sheet_height():
    p = ROOT / "godot" / "scripts" / "game.gd"
    if not p.exists():
        print(f"[WARN] Tapilmadi: {p}")
        return
    text = p.read_text(encoding="utf-8").replace("\r\n", "\n")

    pat = re.compile(
        r"\tvar most := minf\(vp\.y \* 0\.22, 190\.0\) if wide else vp\.y \* 0\.4\n"
        r"\tsc\.scroll_vertical = 0\n"
        r"\tsc\.custom_minimum_size\.y = most\n"
        r"\tawait get_tree\(\)\.process_frame\n"
        r"\tif is_instance_valid\(content\) and content\.get_parent\(\) == _sheet_body:\n"
        r"\t\tsc\.custom_minimum_size\.y = minf\(content\.get_combined_minimum_size\(\)\.y \+ 8, most\)"
    )
    new_block = (
        "\tvar most := minf(vp.y * 0.22, 190.0) if wide else vp.y * 0.36\n"
        "\tsc.scroll_vertical = 0\n"
        "\tsc.custom_minimum_size.y = 0.0\n"
        "\tawait get_tree().process_frame\n"
        "\tif is_instance_valid(content) and content.get_parent() == _sheet_body:\n"
        "\t\tsc.custom_minimum_size.y = minf(content.get_combined_minimum_size().y + 12.0, most)\n"
        "\t\tawait get_tree().process_frame\n"
        "\t\tif is_instance_valid(content) and content.get_parent() == _sheet_body:\n"
        "\t\t\tsc.custom_minimum_size.y = minf(content.get_combined_minimum_size().y + 12.0, most)"
    )
    if pat.search(text):
        text = pat.sub(new_block, text, count=1)
        p.write_text(text, encoding="utf-8")
        print("[OK] 3. game.gd -> bos erazide asagi panel artiq yigcam olacaq.")
    elif "sc.custom_minimum_size.y = 0.0" in text:
        print("[OK] 3. game.gd -> artiq duzeldilib.")
    else:
        print("[WARN] 3. game.gd -> _refresh_sheet bloku tapilmadi.")


# 4. map2d.gd: Diger binalari seher binasindan kicik ve xana olcusune (TW) uygun et
def fix_4_building_vs_city_scale():
    p = ROOT / "godot" / "scripts" / "map2d.gd"
    if not p.exists():
        print(f"[WARN] Tapilmadi: {p}")
        return
    text = p.read_text(encoding="utf-8").replace("\r\n", "\n")
    changed = False

    # Seher olcusunu 1.00 * TW et ki paytaxt/seher merkezde guclu gorunsun
    if "const CITY_TILE_FIT :=" in text:
        text = re.sub(
            r"^const CITY_TILE_FIT\s*:=.*$",
            "const CITY_TILE_FIT := 1.00 ## saray eni / xana eni (TW)",
            text,
            flags=re.MULTILINE,
        )
        changed = True

    # 3D binalarin olcusunu TW-ye bagla (adi binalar 0.70*TW, qisla 0.72..0.80*TW)
    b_pat = re.compile(
        r"(\t\t)var _bsz := Vector2\([^\n]+\)\n"
        r"\t\tdraw_texture_rect\(_btex, Rect2\([^\n]+\), false\)"
    )
    new_b = (
        '\t\tvar _bw := TW * (0.70 if bt != "barracks" else (0.72 + (lv - 1) * 0.04))\n'
        '\t\tvar _bsz := Vector2(_bw, _bw)\n'
        '\t\tdraw_texture_rect(_btex, Rect2(Vector2(p.x - _bw * 0.5, p.y + TH * 0.34 - _bw), _bsz), false)'
    )
    if b_pat.search(text):
        text = b_pat.sub(new_b, text, count=1)
        changed = True
    elif "var _bw := TW *" in text:
        text = re.sub(
            r'var _bw := TW \* [^\n]+',
            'var _bw := TW * (0.70 if bt != "barracks" else (0.72 + (lv - 1) * 0.04))',
            text,
            count=1,
        )
        changed = True
    else:
        print("[WARN] 4. map2d.gd -> 3D bina olcu setri (_bsz) tapilmadi.")

    if changed:
        p.write_text(text, encoding="utf-8")
        print("[OK] 4. map2d.gd -> diger binalar kicildildi, seherden boyuk gorunmeyecek.")


# 5. Qisla Sv 1-de yalniz Piyada (warrior) cixsin; Nizeci ve diger ordular ucun Qisla Sv 2+ teleb olunsun
def fix_5_strict_barracks_level():
    # --- 5A. src/game/rules.ts ---
    ts_r = ROOT / "src" / "game" / "rules.ts"
    if ts_r.exists():
        t = ts_r.read_text(encoding="utf-8").replace("\r\n", "\n")
        # 1) Evvelki startTech bypass-ini sil
        t = t.replace(
            "return bLvl > 0 && !!freeBarracks(s, city, startTechUnlocksUnit(p.civId, ut) ? 1 : unitBarracksLevel(ut));",
            "return bLvl > 0 && !!freeBarracks(s, city, unitBarracksLevel(ut));",
        )
        # 2) unitBarracksLevel icinde warrior-dan basqa butun quru esgerleri min Lv 2 et
        m = re.search(r"(export function unitBarracksLevel\([^)]*\)\s*:\s*number\s*\{)([\s\S]*?)(\n\})", t)
        if m and "/* strict-lv2 */" not in m.group(2):
            body = m.group(2)
            # Wrap return value so warrior=1, militia=0, everything else >= 2
            new_fn = (
                "export function unitBarracksLevel(ut: UnitType): number {\n"
                "  /* strict-lv2 */\n"
                "  if (ut === 'militia') return 0;\n"
                "  if (ut === 'warrior') return 1;\n"
                "  const base = (() => {" + body + "\n  })();\n"
                "  return Math.max(2, base);\n"
                "}"
            )
            t = t[:m.start()] + new_fn + t[m.end():]
        ts_r.write_text(t, encoding="utf-8")
        print("[OK] 5a. src/game/rules.ts -> Qisla Sv 1 yalniz Piyada, Nizeci ve digerleri min Sv 2!")

    # --- 5B. src/game/turn.ts ---
    ts_t = ROOT / "src" / "game" / "turn.ts"
    if ts_t.exists():
        t = ts_t.read_text(encoding="utf-8").replace("\r\n", "\n")
        t = t.replace(
            "const _isStartUnit = (ALL_TECHS[(CIVS as any)[p.civId]?.startTech]?.unlocksUnits ?? []).includes(o.unitType);\n      const _needBarLv = _isStartUnit ? 1 : unitBarracksLevel(o.unitType);\n      const bar = !naval && !isMilitia ? freeBarracks(s, c, _needBarLv) : undefined;",
            "const bar = !naval && !isMilitia ? freeBarracks(s, c, unitBarracksLevel(o.unitType)) : undefined;",
        )
        t = t.replace("const needB = _needBarLv;", "const needB = unitBarracksLevel(o.unitType);")
        ts_t.write_text(t, encoding="utf-8")
        print("[OK] 5b. src/game/turn.ts -> startTech Qisla Sv 1 kecidi legv edildi!")

    # --- 5C. godot/engine/rules.gd ---
    gd_r = ROOT / "godot" / "engine" / "rules.gd"
    if gd_r.exists():
        t = gd_r.read_text(encoding="utf-8").replace("\r\n", "\n")
        # 1) Evvelki _start_tech_unlocks_unit bypass-ini sil
        t = t.replace(
            "elif b_lvl > 0 and free_barracks(s, city, 1 if _start_tech_unlocks_unit(p.civId, ut) else unit_barracks_level(ut)) != null:",
            "elif b_lvl > 0 and free_barracks(s, city, unit_barracks_level(ut)) != null:",
        )
        # 2) unit_barracks_level icinde warrior=1, militia=0, qalan quru ordulari min 2 et
        m = re.search(r"(static func unit_barracks_level\([^\n]*\)\s*->\s*int:\n)([\s\S]*?)(?=\nstatic func |\nfunc |\Z)", t)
        if m and "# strict-lv2" not in m.group(2):
            body = m.group(2)
            # Replace "return <expr>" with "return maxi(2, <expr>)" after checking militia/warrior
            # First prefix militia/warrior guards, then clamp remaining returns to >= 2
            patched_body = re.sub(
                r"^(\t+)return (.+)$",
                r"\1return maxi(2, \2)",
                body,
                flags=re.MULTILINE,
            )
            guard = (
                "\t# strict-lv2\n"
                '\tif ut == "militia":\n'
                "\t\treturn 0\n"
                '\tif ut == "warrior":\n'
                "\t\treturn 1\n"
            )
            t = t[:m.start()] + m.group(1) + guard + patched_body + t[m.end():]
        gd_r.write_text(t, encoding="utf-8")
        print("[OK] 5c. godot/engine/rules.gd -> Qisla Sv 1 yalniz Piyada, Nizeci ve digerleri min Sv 2!")

    # --- 5D. godot/engine/turn.gd ---
    gd_t = ROOT / "godot" / "engine" / "turn.gd"
    if gd_t.exists():
        t = gd_t.read_text(encoding="utf-8").replace("\r\n", "\n")
        t = t.replace(
            "var _need_bar_lv: int = 1 if Rules._start_tech_unlocks_unit(p.civId, o.unitType) else Rules.unit_barracks_level(o.unitType)\n\t\t\tvar bar = Rules.free_barracks(s, c, _need_bar_lv) if (not naval and not is_militia) else null",
            "var bar = Rules.free_barracks(s, c, Rules.unit_barracks_level(o.unitType)) if (not naval and not is_militia) else null",
        )
        t = t.replace("var need_b := _need_bar_lv", "var need_b := Rules.unit_barracks_level(o.unitType)")
        gd_t.write_text(t, encoding="utf-8")
        print("[OK] 5d. godot/engine/turn.gd -> startTech Qisla Sv 1 kecidi legv edildi!")


def regen_conformance():
    print("\nConformance yenilenir...")
    res = subprocess.run(
        ["npx", "--yes", "tsx", "scripts/conformance.ts"],
        cwd=str(ROOT),
        shell=(sys.platform == "win32"),
    )
    if res.returncode != 0:
        print(f"[WARN] conformance.ts xeta verdi (kod={res.returncode})")
    else:
        print("[OK] Conformance ugurla yenilendi!")


def main():
    fix_1_tile_panel_title()
    fix_2_tech_tree_touch_zoom()
    fix_3_sheet_height()
    fix_4_building_vs_city_scale()
    fix_5_strict_barracks_level()
    regen_conformance()
    print("\nButun 5 duzelis tamamlandi! Indi git add . && git commit -m \"fix 5 UI and barracks issues\" && git push et.")


if __name__ == "__main__":
    main()
