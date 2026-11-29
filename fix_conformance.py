#!/usr/bin/env python3
"""
src/game/turn.ts icinde spawnUnit koordinatini qislaya (port ?? bar ?? c) baglayir
ve conformance testlerini (games.json) yenileyir.

Layihənin kök qovluğunda işə sal:
    python fix_conformance.py
"""
import json
import re
import subprocess
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent


def fix_turn_ts_spawn():
    rel = "src/game/turn.ts"
    p = ROOT / rel
    text = p.read_text(encoding="utf-8")

    anchor = "const bar = !naval && !isMilitia ? freeBarracks("
    idx = text.find(anchor)
    if idx == -1:
        raise RuntimeError("src/game/turn.ts icinde 'const bar =' tapilmadi!")

    window = text[idx : idx + 1500]
    m = re.search(r"spawnUnit\s*\(\s*s\s*,\s*p\s*,\s*o\.unitType\s*,[^)]+\)", window)
    if not m:
        raise RuntimeError("src/game/turn.ts icinde train spawnUnit setri tapilmadi!")

    old_call = m.group(0)
    new_call = "spawnUnit(s, p, o.unitType, (port ?? bar ?? c).x, (port ?? bar ?? c).y)"
    print("Kohne:", old_call)
    print("Yeni :", new_call)

    if old_call != new_call:
        abs_start = idx + m.start()
        abs_end = idx + m.end()
        text = text[:abs_start] + new_call + text[abs_end:]
        p.write_text(text, encoding="utf-8")
        print("[FIX] src/game/turn.ts -> esger artiq TS-de de bos qislada spawn olur!")
    else:
        print("[OK] src/game/turn.ts artiq duzgun idi.")


def regen_conformance():
    print("\nConformance (games.json) yenilenir...")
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
    fix_turn_ts_spawn()
    regen_conformance()
    print("\nHazirdir! Indi git add, commit ve push et.")


if __name__ == "__main__":
    main()