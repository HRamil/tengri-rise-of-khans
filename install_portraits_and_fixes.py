#!/usr/bin/env python3
"""
Tengri: War of Khans — 132 Yeni Kral Portreti + setup.gd / tile_panel.gd / unit2d.gd / map2d.gd Duzelisi

Istifade:
1. Bu ZIP arxivini layihenin kok qovluguna (tengri-rise-of-khans/) ac.
2. Terminalda ise sal:
       python install_portraits_and_fixes.py
"""
import json
import re
import shutil
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent

ALIASES = {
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
    "massagetler": ["massagetler", "massagetae", "scythia"],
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


def install_portraits():
    src_dir = ROOT / "portraits"
    civs_path = ROOT / "shared" / "civs.json"
    dst_dir = ROOT / "godot" / "art" / "portraits"
    dst_dir.mkdir(parents=True, exist_ok=True)

    if not src_dir.exists():
        print("[WARN] 'portraits/' qovlugu tapilmadi! ZIP-i layihenin kok qovluguna acin.")
        return
    if not civs_path.exists():
        print("[WARN] 'shared/civs.json' tapilmadi!")
        return

    raw = json.loads(civs_path.read_text(encoding="utf-8"))
    civ_list = raw if isinstance(raw, list) else list(raw.values())

    rev = {}
    for pack_key, al in ALIASES.items():
        for a in al:
            rev[a] = pack_key

    copied = 0
    matched_civs = 0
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
        found_any = False
        for r_idx in (0, 1, 2):
            src = src_dir / "{}_{}.webp".format(pack_key, r_idx)
            if src.exists():
                shutil.copy2(str(src), str(dst_dir / "{}_{}.webp".format(cid, r_idx)))
                copied += 1
                found_any = True
        src_main = src_dir / "{}_2.webp".format(pack_key)
        if src_main.exists():
            shutil.copy2(str(src_main), str(dst_dir / "{}.webp".format(cid)))
        if found_any:
            matched_civs += 1

    print("[OK] godot/art/portraits/ -> {} dovlet ucun {} kral portreti (.webp) yerlesdirildi!".format(matched_civs, copied))


def patch_setup_gd():
    rel = "godot/scripts/setup.gd"
    p = ROOT / rel
    if not p.exists():
        print("[WARN] {} tapilmadi".format(rel))
        return
    text = p.read_text(encoding="utf-8")

    helper = (
        "\n\nfunc _portrait_tex(cid: String, ridx: int) -> Texture2D:\n"
        "\tfor path in [\n"
        "\t\t\"res://art/portraits/%s_%d.webp\" % [cid, ridx],\n"
        "\t\t\"res://art/portraits/%s_%d.png\" % [cid, ridx],\n"
        "\t\t\"res://art/portraits/%s_%d.jpg\" % [cid, ridx],\n"
        "\t\t\"res://art/portraits/%s.webp\" % cid,\n"
        "\t\t\"res://art/portraits/%s.png\" % cid,\n"
        "\t]:\n"
        "\t\tif ResourceLoader.exists(path):\n"
        "\t\t\treturn load(path)\n"
        "\treturn null\n"
    )

    if "func _portrait_tex(" not in text:
        text = re.sub(
            r'if ResourceLoader\.exists\("res://art/portraits/%s\.webp" % sel\):([\s\S]*?)pr\.texture = load\("res://art/portraits/%s\.webp" % sel\)',
            r'var _ptex1 := _portrait_tex(sel, _ruler(sel))\n\tif _ptex1 != null:\1pr.texture = _ptex1',
            text,
            count=1,
        )
        text = re.sub(
            r'if ResourceLoader\.exists\("res://art/portraits/%s\.webp" % id\):([\s\S]*?)pr\.texture = load\("res://art/portraits/%s\.webp" % id\)',
            r'var _ptex2 := _portrait_tex(id, _ruler(id))\n\tif _ptex2 != null:\1pr.texture = _ptex2',
            text,
            count=1,
        )
        text = text.rstrip() + helper
        p.write_text(text, encoding="utf-8")
        print("[OK] godot/scripts/setup.gd -> her 3 hokmdarin oz portreti secime gore avtomatik yuklenir!")
    else:
        print("[OK] godot/scripts/setup.gd artiq yenilenib.")


def patch_unit2d_early_return():
    rel = "godot/scripts/unit2d.gd"
    p = ROOT / rel
    if not p.exists():
        return
    text = p.read_text(encoding="utf-8")
    if "_draw_unit_flag(" not in text:
        print("[INFO] unit2d.gd icinde _draw_unit_flag tapilmadi")
        return

    m_call = re.search(r"^\t(_draw_unit_flag\([^\n]+\))$", text, re.MULTILINE)
    if not m_call:
        return
    call_expr = m_call.group(1)

    m_draw = re.search(r"(func _draw\(\) -> void:[\s\S]*?)(?=\nfunc |\nstatic func |\Z)", text)
    if not m_draw:
        return
    body = m_draw.group(1)
    if body.count("_draw_unit_flag(") == 1 and "\n\t\treturn" in body:
        lines = body.splitlines()
        new_lines = []
        inserted = False
        for idx, ln in enumerate(lines):
            if idx > 4 and re.match(r"^\t+return\s*$", ln):
                indent = ln[: len(ln) - len(ln.lstrip("\t"))]
                new_lines.append(indent + call_expr)
                inserted = True
            new_lines.append(ln)
        if inserted:
            new_body = "\n".join(new_lines)
            text = text[: m_draw.start(1)] + new_body + text[m_draw.end(1) :]
            p.write_text(text, encoding="utf-8")
            print("[OK] godot/scripts/unit2d.gd -> esger/serkerde/gemi bayraqlari art != null olanda da hemise gorunecek!")
            return
    print("[OK] godot/scripts/unit2d.gd bayraq cagrisi artiq duzgundur.")


def patch_map2d_port_market_flags():
    rel = "godot/scripts/map2d.gd"
    p = ROOT / rel
    if not p.exists():
        return
    text = p.read_text(encoding="utf-8")
    if "_draw_civ_flag" not in text:
        return

    changed = False
    for bt_tag in ('"port"', '"market"'):
        pat = r'(if bt == ' + bt_tag + r':[\s\S]*?)(\n\t\treturn\b)'
        m = re.search(pat, text)
        if m and "_draw_civ_flag" not in m.group(1):
            add = '\n\t\tif t.get("owner") != null:\n\t\t\t_draw_civ_flag(p + Vector2(12, -4), t.get("owner"), 18.0, 12.0, 8.0, false)'
            text = text[: m.start(2)] + add + text[m.start(2) :]
            changed = True
    if changed:
        p.write_text(text, encoding="utf-8")
        print("[OK] godot/scripts/map2d.gd -> Liman ve Bazar binalarina da dovlet bayragi elave edildi!")
    else:
        print("[OK] godot/scripts/map2d.gd -> bayraqlar artiq tamdir.")


def main():
    install_portraits()
    patch_setup_gd()
    patch_unit2d_early_return()
    patch_map2d_port_market_flags()
    print("\nTamamlandi! Indi Godot-da yoxlayib git add . / git commit / git push ede bilersen.")


if __name__ == "__main__":
    main()
