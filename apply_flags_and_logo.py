#!/usr/bin/env python3
"""
Tengri: War of Khans — Yeni 53 bayraq ve yeni loqonu (icon.png / icon.ico) tetbiq edir.
Ise salmaq ucun: python apply_flags_and_logo.py
"""
import re
from pathlib import Path

root = Path(__file__).resolve().parent
flags_dir = root / "godot" / "art" / "flags"
removed_webp = 0
if flags_dir.exists():
    for wp in list(flags_dir.glob("*.webp")):
        if (flags_dir / (wp.stem + ".png")).exists():
            wp.unlink()
            removed_webp += 1

pg = root / "godot" / "project.godot"
if pg.exists():
    t = pg.read_text(encoding="utf-8")
    t2 = t.replace("res://icon.svg", "res://icon.png")
    if t2 != t:
        pg.write_text(t2, encoding="utf-8")
        print("[OK] godot/project.godot -> icon.png yenilendi")

ep = root / "godot" / "export_presets.cfg"
if ep.exists():
    t = ep.read_text(encoding="utf-8")
    t2 = t.replace("res://icon.svg", "res://icon.png")
    if t2 != t:
        ep.write_text(t2, encoding="utf-8")
        print("[OK] godot/export_presets.cfg -> icon.png yenilendi")

print(f"[OK] Hazirdir! Silinen kohne .webp bayraqlar: {removed_webp}")
