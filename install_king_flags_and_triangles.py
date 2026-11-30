#!/usr/bin/env python3
"""
Tengri: War of Khans — 53 Dovletin Hamisi Ucun Kral Bayragi + Ucbucaq/Kvadrat Bayraq Sistemi

Bu skript:
1. shared/civs.json faylindaki BUTUN 53 dovlet ucun hemin dovletin oz kralinin (kings/<civ>_*.jpg)
   elinde tutdugu bayragi birbasa kesib godot/art/flags/<civId>.png olaraq yaradir
   (ve kohne .webp bayraqlari varsa yenisi ile evez edir).
2. godot/scripts/map2d.gd:
   - BUTUN binalarda ve BUTUN seherlerde bayraqlar yigcam UCBUCAQ (pennant) formasinda asilir.
3. godot/scripts/unit2d.gd:
   - BUTUN adi esgerlerde ve gemilerde oz kralinin bayraginin UCBUCAQ formasi gosterilir.
   - YALNIZ Serkerdelerde (commander) kralin tutdugu kimi KVADRAT/DUZBUCAQLI qizili cerciveli bayraq olur.

Ise salmaq ucun:
    python3 install_king_flags_and_triangles.py
"""
import json
import os
import re
import sys
import unicodedata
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
    "vikinqler": ["vikinqler", "vikings", "viking"],
}

ALIAS_TO_CANON = {}
for canon, alist in ALIASES.items():
    for a in alist:
        ALIAS_TO_CANON[a] = canon


def norm(s: str) -> str:
    s = s.lower().replace("ə", "e").replace("ı", "i").replace("ö", "o").replace("ü", "u").replace("ş", "s").replace("ç", "c").replace("ğ", "g")
    s = unicodedata.normalize("NFKD", s)
    return re.sub(r"[^a-z0-9]", "", s)


def extract_flag_from_image(img_path: Path, canon: str):
    import numpy as np
    from PIL import Image

    im = Image.open(img_path).convert("RGB")
    w, h = im.size
    arr = np.array(im, dtype=np.float32)

    # Xususi deqiq kesimler (bayraq movqeyi ferqli olan ve ya calması kuncde dusen krallar)
    if canon == "spartalilar" and w == 1024:
        red_mask = (arr[110:310, 710:930, 0] > 100) & (arr[110:310, 710:930, 2] < 80)
        ys, xs = np.where(red_mask)
        if len(xs) > 50:
            x0, x1 = 710 + int(xs.min()) + 6, 710 + int(xs.max()) - 28
            y0, y1 = 110 + int(ys.min()) + 8, 110 + int(ys.max()) - 8
            return im.crop((x0, y0, x1, y1)).resize((96, 64), Image.LANCZOS)

    if canon == "vikinqler" and w == 1024:
        nav_mask = (arr[70:300, 320:650, 2] > arr[70:300, 320:650, 0] + 15) & (arr[70:300, 320:650, 0] < 95)
        ys, xs = np.where(nav_mask)
        if len(xs) > 50:
            x0, x1 = 320 + int(xs.min()) + 14, 320 + int(xs.max()) - 55
            y0, y1 = 70 + int(ys.min()) + 18, 70 + int(ys.max()) - 12
            return im.crop((x0, y0, x1, y1)).resize((96, 64), Image.LANCZOS)

    if canon == "teymuriler" and w == 1024:
        return im.crop((306, 118, 434, 248)).resize((96, 64), Image.LANCZOS)
    if canon == "osmanli" and w == 1024:
        return im.crop((306, 112, 422, 232)).resize((96, 64), Image.LANCZOS)
    if canon == "sefevi" and w == 1024:
        return im.crop((306, 112, 424, 232)).resize((96, 64), Image.LANCZOS)
    if canon == "aghunlar" and w == 1024:
        return im.crop((304, 118, 420, 238)).resize((96, 64), Image.LANCZOS)

    bg = np.median(
        np.vstack([
            arr[5:25, 5:25].reshape(-1, 3),
            arr[5:25, w - 25:w - 5].reshape(-1, 3),
        ]),
        axis=0,
    )
    dist = np.linalg.norm(arr - bg[None, None, :], axis=2)

    left_mass = (dist[85:270, 180:455] > 18).sum()
    right_mass = (dist[85:270, 570:845] > 18).sum()
    if right_mass > left_mass * 1.35:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
        arr = np.array(im, dtype=np.float32)
        dist = np.linalg.norm(arr - bg[None, None, :], axis=2)

    roi_x0, roi_x1 = 230, 460
    roi_y0, roi_y1 = 70, 300
    mask = dist[roi_y0:roi_y1, roi_x0:roi_x1] > 18
    col_counts = mask.sum(axis=0)
    active_cols = np.where(col_counts >= 55)[0]
    if len(active_cols) < 25:
        mask = dist[roi_y0:roi_y1, roi_x0:roi_x1] > 10
        col_counts = mask.sum(axis=0)
        active_cols = np.where(col_counts >= 50)[0]

    if len(active_cols) < 20:
        return im.crop((306, 118, 434, 246)).resize((96, 64), Image.LANCZOS)

    pole_x = active_cols[0]
    cloth_x0 = roi_x0 + pole_x + 28
    valid_right = active_cols[active_cols <= (442 - roi_x0)]
    cloth_x1 = (roi_x0 + valid_right[-1] - 6) if len(valid_right) > 0 else min(438, cloth_x0 + 115)
    if cloth_x1 - cloth_x0 < 50:
        cloth_x0 = max(roi_x0 + pole_x + 22, 295)
        cloth_x1 = min(440, cloth_x0 + 110)

    sub_mask = mask[:, (cloth_x0 - roi_x0):(cloth_x1 - roi_x0)]
    row_cov = sub_mask.mean(axis=1)
    good_rows = np.where(row_cov >= 0.75)[0]
    if len(good_rows) < 40:
        good_rows = np.where(row_cov >= 0.50)[0]
    if len(good_rows) >= 30:
        cloth_y0 = roi_y0 + good_rows[0] + 6
        cloth_y1 = roi_y0 + good_rows[-1] - 6
    else:
        cloth_y0, cloth_y1 = 122, 244
    if cloth_y1 - cloth_y0 < 40:
        cloth_y0, cloth_y1 = 122, 244

    return im.crop((cloth_x0, cloth_y0, cloth_x1, cloth_y1)).resize((96, 64), Image.LANCZOS)


def sync_all_53_flags():
    flags_dir = ROOT / "godot" / "art" / "flags"
    flags_dir.mkdir(parents=True, exist_ok=True)
    kings_dir = ROOT / "kings"

    # Load all civ IDs from shared/civs.json (or godot/shared/civs.json)
    civs_json = ROOT / "shared" / "civs.json"
    if not civs_json.exists():
        civs_json = ROOT / "godot" / "shared" / "civs.json"
    civ_ids = []
    if civs_json.exists():
        data = json.loads(civs_json.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            civ_ids = list(data.keys())
        elif isinstance(data, list):
            civ_ids = [c["id"] for c in data if isinstance(c, dict) and "id" in c]

    # Index available king JPGs in kings/ by canonical name
    king_files = {}
    if kings_dir.is_dir():
        for f in sorted(kings_dir.iterdir()):
            if f.suffix.lower() not in (".jpg", ".jpeg", ".png"):
                continue
            m = re.match(r"^(?:\d+_)?([a-z0-9_]+?)_([012])(?:_.*)?$", f.stem, re.I)
            if m:
                n = norm(m.group(1))
                canon = ALIAS_TO_CANON.get(n, n)
                idx = int(m.group(2))
                king_files.setdefault(canon, {})[idx] = f

    # Preferred king index per civ for cleanest flag crop
    pref_idx = {"teymuriler": 2, "sefevi": 1}

    updated = 0
    missing = []
    target_ids = civ_ids if civ_ids else sorted(ALIASES.keys())

    for cid in target_ids:
        n = norm(cid)
        canon = ALIAS_TO_CANON.get(n, n)

        # If pre-extracted flag PNG already exists for canon, reuse it if kings/ is absent
        canon_png = flags_dir / f"{canon}.png"
        dst_png = flags_dir / f"{cid}.png"
        dst_webp = flags_dir / f"{cid}.webp"

        if canon in king_files:
            kf_map = king_files[canon]
            chosen_idx = pref_idx.get(canon, 0)
            if chosen_idx not in kf_map:
                chosen_idx = sorted(kf_map.keys())[0]
            try:
                flag_im = extract_flag_from_image(kf_map[chosen_idx], canon)
                flag_im.save(dst_png, "PNG")
                if dst_webp.exists():
                    flag_im.save(dst_webp, "WEBP", quality=92)
                updated += 1
            except Exception as exc:
                print(f"[WARN] {cid} bayragi cixarilarken xeta: {exc}")
                missing.append(cid)
        elif canon_png.exists():
            if canon_png != dst_png:
                dst_png.write_bytes(canon_png.read_bytes())
            updated += 1
        else:
            missing.append(cid)

    print(f"[OK] 1. godot/art/flags/ -> {updated}/{len(target_ids)} dovletin kral bayragi hazirlandi!")
    if missing:
        print(f"[WARN] Tapilmayan dovletler: {missing}")


def patch_map2d_triangular_flags():
    p = ROOT / "godot" / "scripts" / "map2d.gd"
    if not p.exists():
        print(f"[WARN] Tapilmadi: {p}")
        return
    text = p.read_text(encoding="utf-8").replace("\r\n", "\n")

    # 1) _draw_civ_flag default triangular := true
    text = re.sub(
        r"func _draw_civ_flag\(([^)]*?)triangular\s*:=\s*false\)",
        r"func _draw_civ_flag(\1triangular := true)",
        text,
    )

    # 2) Force EVERY _draw_civ_flag(...) call in map2d.gd (all buildings + all cities) to triangular = true
    #    and compact pennant size so flags never overlap/clutter!
    def _to_tri(m):
        pos_arg = m.group(1)
        own_arg = m.group(2)
        pole_h = float(m.group(3))
        flag_w = float(m.group(4))
        flag_h = float(m.group(5))
        # Keep cities slightly taller than buildings, all sleek triangular pennants
        new_pole = min(pole_h, 20.0) if pole_h >= 22.0 else min(pole_h, 16.0)
        new_w = 14.0 if flag_w >= 14.0 else 12.0
        new_h = 8.5 if flag_h >= 9.0 else 7.5
        return f"_draw_civ_flag({pos_arg}, {own_arg}, {new_pole:.1f}, {new_w:.1f}, {new_h:.1f}, true)"

    call_pat = re.compile(
        r"_draw_civ_flag\(([^,]+),\s*([^,]+),\s*([0-9.]+),\s*([0-9.]+),\s*([0-9.]+),\s*(?:false|true)\)"
    )
    new_text, count = call_pat.subn(_to_tri, text)
    if count > 0:
        p.write_text(new_text, encoding="utf-8")
        print(f"[OK] 2. godot/scripts/map2d.gd -> {count} bina ve seher bayragi yigcam UCBUCAQ (pennant) edildi!")
    else:
        print("[WARN] 2. godot/scripts/map2d.gd -> _draw_civ_flag cagirilari tapilmadi.")


def patch_unit2d_flags():
    p = ROOT / "godot" / "scripts" / "unit2d.gd"
    if not p.exists():
        print(f"[WARN] Tapilmadi: {p}")
        return
    text = p.read_text(encoding="utf-8").replace("\r\n", "\n")

    new_fn = '''## Esgerler ve gemilerde ucbucaq bayraq, Serkerdelerde kral kimi kvadrat/duzbucaqli bayraq
func _draw_unit_flag(ut: String, cid: String, fallback_col: Color) -> void:
\t# 3D kral spayti onsuz da oz bayragini tutur, ikinci bayraq cekme
\tif ut == "king":
\t\treturn
\tvar tex := _load_unit_flag(cid)
\tvar is_commander := (ut == "commander")
\tvar is_ship := Rules.is_naval(ut)
\tvar base_pos := Vector2(10.0, -4.0) if not is_ship else Vector2(2.0, -14.0)
\tvar pole_h := 28.0 if is_commander else (20.0 if is_ship else 19.0)
\tvar flag_w := 16.0 if is_commander else (14.0 if is_ship else 13.0)
\tvar flag_h := 12.0 if is_commander else (8.5 if is_ship else 8.0)
\tvar top_pos := base_pos + Vector2(0.0, -pole_h)

\t# Wooden spear/flagpole with golden finial
\tdraw_line(base_pos, top_pos, Color("5a391e"), 1.7 if is_commander else 1.3, true)
\tdraw_circle(top_pos + Vector2(0.0, -1.2), 1.6 if is_commander else 1.2, Color("e6c15a"))

\tif is_commander:
\t\t# Serkerde: kralin tutdugu kimi kvadrat/duzbucaqli qizili cerciveli bayraq
\t\tvar rect := Rect2(top_pos + Vector2(1.0, 0.0), Vector2(flag_w, flag_h))
\t\tif tex != null:
\t\t\tdraw_texture_rect(tex, rect, false)
\t\telse:
\t\t\tdraw_rect(rect, fallback_col)
\t\tdraw_rect(rect, Color("e6c15a"), false, 1.1)
\telse:
\t\t# Butun diger esgerler ve gemiler: ucbucaq bayraq (pennant)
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
\t\tdraw_polyline(PackedVector2Array([pts[0], pts[1], pts[2], pts[0]]), Color(0.15, 0.12, 0.08, 0.55), 0.8, true)'''

    pat = re.compile(
        r"(?:#[^\n]*\n)*func _draw_unit_flag\(ut: String, cid: String, fallback_col: Color\) -> void:[\s\S]*?(?=\n(?:func |static func |# ==)|\Z)"
    )
    if pat.search(text):
        text = pat.sub(new_fn, text, count=1)
        p.write_text(text, encoding="utf-8")
        print("[OK] 3. godot/scripts/unit2d.gd -> esgerler/gemiler UCBUCAQ, serkerde KVADRAT bayraq oldu!")
    else:
        print("[WARN] 3. godot/scripts/unit2d.gd -> func _draw_unit_flag tapilmadi.")


def main():
    sync_all_53_flags()
    patch_map2d_triangular_flags()
    patch_unit2d_flags()
    print("\nHazirdir! Indi git add . && git commit -m \"sync all 53 king flags and triangular pennants\" && git push et.")


if __name__ == "__main__":
    main()
