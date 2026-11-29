#!/usr/bin/env python3
"""
1. Bos isleyen binalarda (koylu teyin olunmayan Tarla, Oduncu, Meden, Bag ve s.)
   sari 'idle' isaresini geri qaytarir (godot/scripts/map2d.gd).
2. Sarayin niye iki defe gorunduyunu deqiq tapmaq ucun map2d.gd -> _town / _decor
   hissesini terminala cap edir.

Layihənin kök qovluğunda işə sal:
    python fix_idle_and_check_palace.py
"""
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent


def fix_idle_indicator():
    rel = "godot/scripts/map2d.gd"
    p = ROOT / rel
    text = p.read_text(encoding="utf-8")

    old = (
        '\t\t_draw_building_hp(p, b)\n'
        '\t\treturn\n'
        '\tif bt == "barracks":'
    )
    new = (
        '\t\t_draw_building_hp(p, b)\n'
        '\t\tif not b.get("worked", true) and t.get("mine", false) and not bt in ["port", "market", "barracks"]:\n'
        '\t\t\tMapArt.piece(self, "idle", p)\n'
        '\t\treturn\n'
        '\tif bt == "barracks":'
    )
    if old in text:
        text = text.replace(old, new, 1)
        p.write_text(text, encoding="utf-8")
        print("[OK] godot/scripts/map2d.gd -> bos binalarda sari 'idle' isaresi geri qaytarildi!")
    elif 'MapArt.piece(self, "idle", p)' in text and new in text:
        print("[OK] Sari 'idle' isaresi artiq elave olunub.")
    else:
        print("[WARN] _building_3d bloku gozlenilen formatda tapilmadi.")

    # Print _town and _cell around city drawing to diagnose double palace
    lines = text.splitlines()
    print("\n--- map2d.gd (_town) ---")
    in_town = False
    for i, ln in enumerate(lines, 1):
        if ln.startswith("func _town(") or ln.startswith("func _cell("):
            in_town = True
        elif in_town and (ln.startswith("func ") or ln.startswith("static func ")):
            in_town = False
        if in_town:
            print("{:3d}: {}".format(i, ln))


def main():
    fix_idle_indicator()


if __name__ == "__main__":
    main()