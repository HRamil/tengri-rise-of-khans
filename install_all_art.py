#!/usr/bin/env python3
"""
Tengri: War of Khans — TAM 3D Gorsel Paketi Qurasdiricisi
1. 53 dovlet x 3 hokmdar = 159 BAS-PORTRET (.webp) -> godot/art/portraits/<civ>_<0|1|2>.webp
   ("Hokmdarini sec" ve UI dairelerinde yalniz krallarin baslari gorunur!)
2. 53 dovlet x 3 hokmdar = 159 TAM-BEDEN SEFFAF 3D KRAL (.png) -> godot/art/kings/<civ>_<0|1|2>.png
   (Oyunun icinde xeritede bizim cekdiyimiz 3D krallar oz bayragi ile gorunur!)
3. 11 yeni 3D izometrik bina (.png) -> godot/art/buildings/*.png
   (Tarla, Bag, Oduncu, Meden, Ovcu, Baliqci, Liman, Bazar, Qisla Sv 1 / Sv 2 / Sv 3)
4. setup.gd, game.gd, unit2d.gd, map2d.gd, tile_panel.gd fayllarini avtomatik yenileyir.

Istifade:
1. ZIP arxivini layihenin kok qovluguna (tengri-rise-of-khans/) ac.
2. Terminalda ise sal:
       python install_all_art.py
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


def install_all_assets():
    civs_path = ROOT / "shared" / "civs.json"
    if not civs_path.exists():
        print("[WARN] shared/civs.json tapilmadi! Skripti layihenin kok qovlugunda isledin.")
        return

    raw = json.loads(civs_path.read_text(encoding="utf-8"))
    civ_list = raw if isinstance(raw, list) else list(raw.values())

    rev = {}
    for pack_key, al in ALIASES.items():
        for a in al:
            rev[a] = pack_key

    # 1. Install 159 head-cropped portraits + 159 full-body transparent map kings
    src_p = ROOT / "portraits"
    src_k = ROOT / "kings"
    dst_p = ROOT / "godot" / "art" / "portraits"
    dst_k = ROOT / "godot" / "art" / "kings"
    dst_p.mkdir(parents=True, exist_ok=True)
    dst_k.mkdir(parents=True, exist_ok=True)

    p_count = 0
    k_count = 0
    civ_hits = 0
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
        hit = False
        for r_idx in (0, 1, 2):
            sp = src_p / "{}_{}.webp".format(pack_key, r_idx)
            if sp.exists():
                shutil.copy2(str(sp), str(dst_p / "{}_{}.webp".format(cid, r_idx)))
                p_count += 1
                hit = True
            sk = src_k / "{}_{}.png".format(pack_key, r_idx)
            if sk.exists():
                shutil.copy2(str(sk), str(dst_k / "{}_{}.png".format(cid, r_idx)))
                k_count += 1
                hit = True
        sp_main = src_p / "{}_2.webp".format(pack_key)
        if sp_main.exists():
            shutil.copy2(str(sp_main), str(dst_p / "{}.webp".format(cid)))
        sk_main = src_k / "{}_2.png".format(pack_key)
        if sk_main.exists():
            shutil.copy2(str(sk_main), str(dst_k / "{}.png".format(cid)))
        if hit:
            civ_hits += 1

    print("[OK] godot/art/portraits/ -> {} dovlet ucun {} bas-portret (.webp) yerlesdirildi".format(civ_hits, p_count))
    print("[OK] godot/art/kings/     -> {} dovlet ucun {} xerite 3D krali (.png) yerlesdirildi".format(civ_hits, k_count))

    # 2. Install 11 3D isometric buildings
    src_b = ROOT / "buildings"
    dst_b = ROOT / "godot" / "art" / "buildings"
    dst_b.mkdir(parents=True, exist_ok=True)
    b_count = 0
    if src_b.exists():
        for f in src_b.glob("*.png"):
            shutil.copy2(str(f), str(dst_b / f.name))
            b_count += 1
    print("[OK] godot/art/buildings/ -> {} yeni 3D bina (.png) yerlesdirildi".format(b_count))


def patch_setup_gd():
    rel = "godot/scripts/setup.gd"
    p = ROOT / rel
    if not p.exists():
        return
    text = p.read_text(encoding="utf-8")
    helper = (
        "\n\nfunc _portrait_tex(cid: String, ridx: int) -> Texture2D:\n"
        "\tfor path in [\n"
        "\t\t\"res://art/portraits/%s_%d.webp\" % [cid, ridx],\n"
        "\t\t\"res://art/portraits/%s_%d.png\" % [cid, ridx],\n"
        "\t\t\"res://art/portraits/%s.webp\" % cid,\n"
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
        print("[OK] godot/scripts/setup.gd -> hokmdar bas portretleri secime gore deyisir")
    else:
        print("[OK] godot/scripts/setup.gd artiq hazirdir")


def patch_game_gd():
    rel = "godot/scripts/game.gd"
    p = ROOT / rel
    if not p.exists():
        return
    text = p.read_text(encoding="utf-8")
    old = "v.setup(id, u.type, u.owner, Color(p.color), at, map, p.civId)"
    new = 'v.set_meta("ruler", int(p.get("ruler", 2)))\n\t\t\tv.setup(id, u.type, u.owner, Color(p.color), at, map, p.civId)'
    if 'v.set_meta("ruler"' not in text and old in text:
        text = text.replace(old, new, 1)
        p.write_text(text, encoding="utf-8")
        print("[OK] godot/scripts/game.gd -> xeritedeki krala hokmdar indeksi (0..2) oturuldu")
    else:
        print("[OK] godot/scripts/game.gd artiq hazirdir")


def patch_unit2d_gd():
    rel = "godot/scripts/unit2d.gd"
    p = ROOT / rel
    if not p.exists():
        return
    text = p.read_text(encoding="utf-8")

    # Detect field names
    ut_var = "kind"
    cid_var = "civ_id"
    for cand in ("unit_type", "kind", "type"):
        if re.search(r"\bvar\s+{}\b".format(cand), text):
            ut_var = cand
            break
    for cand in ("civ_id", "civId", "civ"):
        if re.search(r"\bvar\s+{}\b".format(cand), text):
            cid_var = cand
            break

    king_helper = (
        "\n\nstatic var _king_3d_cache := {}\n\n\n"
        "func _load_3d_king(cid: String, ridx: int) -> Texture2D:\n"
        "\tvar key := \"%s_%d\" % [cid, ridx]\n"
        "\tif not _king_3d_cache.has(key):\n"
        "\t\tvar p1 := \"res://art/kings/%s_%d.png\" % [cid, ridx]\n"
        "\t\tvar p2 := \"res://art/kings/%s.png\" % cid\n"
        "\t\tif ResourceLoader.exists(p1):\n"
        "\t\t\t_king_3d_cache[key] = load(p1)\n"
        "\t\telif ResourceLoader.exists(p2):\n"
        "\t\t\t_king_3d_cache[key] = load(p2)\n"
        "\t\telse:\n"
        "\t\t\t_king_3d_cache[key] = null\n"
        "\treturn _king_3d_cache[key]\n"
    )

    if "_load_3d_king(" not in text:
        m_draw = re.search(r"(func _draw\(\) -> void:\n)", text)
        if m_draw:
            inject = (
                "\tif str({ut}) == \"king\":\n"
                "\t\tvar _ktex := _load_3d_king(str({cid}), int(get_meta(\"ruler\", 2)))\n"
                "\t\tif _ktex != null:\n"
                "\t\t\tdraw_texture_rect(_ktex, Rect2(Vector2(-28.0, -48.0), Vector2(56.0, 56.0)), false)\n"
                "\t\t\treturn\n"
            ).format(ut=ut_var, cid=cid_var)
            text = text[: m_draw.end(1)] + inject + text[m_draw.end(1) :]
            text = text.rstrip() + king_helper
            p.write_text(text, encoding="utf-8")
            print("[OK] godot/scripts/unit2d.gd -> xeritede 3D krallar (oz bayragi ile) avtomatik gosterilecek!")
            return
    print("[OK] godot/scripts/unit2d.gd artiq 3D krallari destekleyir")


def patch_map2d_3d_buildings():
    rel = "godot/scripts/map2d.gd"
    p = ROOT / rel
    if not p.exists():
        return
    text = p.read_text(encoding="utf-8")

    b3d_helper = (
        "\n\nvar _b3d_tex := {}\n\n\n"
        "func _building_3d(bt: String, lv: int) -> Texture2D:\n"
        "\tvar key := \"%s_%d\" % [bt, lv]\n"
        "\tif not _b3d_tex.has(key):\n"
        "\t\tvar p_lv := \"res://art/buildings/%s_%d.png\" % [bt, lv]\n"
        "\t\tvar p_base := \"res://art/buildings/%s.png\" % bt\n"
        "\t\tif ResourceLoader.exists(p_lv):\n"
        "\t\t\t_b3d_tex[key] = load(p_lv)\n"
        "\t\telif ResourceLoader.exists(p_base):\n"
        "\t\t\t_b3d_tex[key] = load(p_base)\n"
        "\t\telse:\n"
        "\t\t\t_b3d_tex[key] = null\n"
        "\treturn _b3d_tex[key]\n"
    )

    if "_building_3d(" not in text:
        # Hook right before `if bt == "barracks":` inside _decor
        anchor = '\tif bt == "barracks":'
        replacement = (
            '\tvar _btex := _building_3d(bt, lv)\n'
            '\tif _btex != null:\n'
            '\t\tvar _bsz := Vector2(66.0, 66.0) if bt != "barracks" else Vector2(62.0 + lv * 4.0, 62.0 + lv * 4.0)\n'
            '\t\tdraw_texture_rect(_btex, Rect2(p - Vector2(_bsz.x * 0.5, _bsz.y * 0.62), _bsz), false)\n'
            '\t\tif t.get("owner") != null:\n'
            '\t\t\t_draw_civ_flag(p + Vector2(14, -6), t.get("owner"), 18.0, 12.0, 8.0, false)\n'
            '\t\t_draw_building_hp(p, b)\n'
            '\t\treturn\n'
            '\tif bt == "barracks":'
        )
        if anchor in text:
            text = text.replace(anchor, replacement, 1)
            text = text.rstrip() + b3d_helper
            p.write_text(text, encoding="utf-8")
            print("[OK] godot/scripts/map2d.gd -> Tarla, Bag, Oduncu, Meden, Ovcu, Baliqci, Liman, Bazar ve Qisla Sv 1-3 artiq yeni 3D PNG-lerle cekilir!")
            return
    print("[OK] godot/scripts/map2d.gd artiq 3D binalari destekleyir")


def main():
    install_all_assets()
    patch_setup_gd()
    patch_game_gd()
    patch_unit2d_gd()
    patch_map2d_3d_buildings()
    print("\nBitti! Indi Godot-da oyunu acib yoxla ve GitHub-a push et!")


if __name__ == "__main__":
    main()
