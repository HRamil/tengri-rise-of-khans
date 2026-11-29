#!/usr/bin/env python3
"""
Tengri: War of Khans — Faza 2: Diplomatiya ve Ittifaq Ticareti Yenilemesi

Bu skript:
1. 8-ci madde — Sulhu/ittifaqi pozanda 1 tur hucum qadagasi + qarsi terefe bildirim:
   - src/game/diplomacy.ts & godot/engine/diplomacy.gd: `warGrace` ile 1 tur hucum qadagasi (`hostile` 1 tur false qaytarir)
   - src/game/turn.ts & godot/engine/turn.gd: `declareWar` sulh/ittifaqi pozanda `warGrace[k] = s.round + 1` yazir
     ve qarsi terefe aydin bildirim (`sulhu pozdu! 1 tur sonra hucum ede biler`) gonderir
2. 9-cu madde — "Ittifaq Ticareti" arasdirmasi + muttefiqe qizil ve seher gondermek:
   - shared/techs.json (+ godot/shared/techs.json): `allianceTrade` ("İttifaq Ticarəti") arasdirmasi
     `covenant` ("Andlaşma") qolunun davami kimi elave olunur
   - godot/scripts/ui/screens.gd: Ittifaqda olan dovletlerin kartina `🪙5 göndər`, `🪙15 göndər` ve
     `🏰 <Şəhər> ver` duymeleri elave olunur (arasdirma acilmayibsa aydin ipucu gosterir)
3. Conformance testlerini (games.json) avtomatik yenileyir.

Layihənin kok qovlugunda ise sal:
    python install_phase2_diplomacy.py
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


def sync_shared(name):
    src = ROOT / "shared" / name
    dst = ROOT / "godot" / "shared" / name
    if src.exists() and dst.parent.exists():
        shutil.copy2(str(src), str(dst))
        print("[OK] godot/shared/{} (synced)".format(name))


# ==============================================================================
# 1. shared/techs.json — "İttifaq Ticarəti" (allianceTrade) arasdirmasini elave et
# ==============================================================================
def add_alliance_trade_tech():
    rel = "shared/techs.json"
    p = ROOT / rel
    if not p.exists():
        print("[WARN] {} tapilmadi".format(rel))
        return
    data = json.loads(p.read_text(encoding="utf-8"))

    # Helper to find covenant template anywhere in techs.json (dict or list)
    def find_covenant(obj):
        if isinstance(obj, list):
            for item in obj:
                if isinstance(item, dict) and item.get("id") == "covenant":
                    return (obj, item)
                res = find_covenant(item)
                if res:
                    return res
        elif isinstance(obj, dict):
            if "covenant" in obj and isinstance(obj["covenant"], dict):
                return (obj, obj["covenant"])
            for v in obj.values():
                res = find_covenant(v)
                if res:
                    return res
        return None

    # Check if already exists
    if "allianceTrade" in json.dumps(data):
        print("[OK] shared/techs.json -> allianceTrade artiq movcuddur")
        sync_shared("techs.json")
        return

    found = find_covenant(data)
    if not found:
        print("[WARN] shared/techs.json icinde 'covenant' tapilmadi, manual yoxlayin")
        return

    container, cov = found
    new_tech = dict(cov)
    new_tech["id"] = "allianceTrade"
    new_tech["name"] = "İttifaq Ticarəti"
    if "en" in new_tech:
        new_tech["en"] = "Alliance Trade"
    if "tier" in new_tech:
        new_tech["tier"] = int(cov.get("tier", 2)) + 1
    if "cost" in new_tech:
        new_tech["cost"] = max(6, int(cov.get("cost", 6)) + 2)
    if "requires" in new_tech:
        new_tech["requires"] = ["covenant"] if isinstance(cov["requires"], list) else "covenant"
    elif "prereq" in new_tech:
        new_tech["prereq"] = ["covenant"] if isinstance(cov["prereq"], list) else "covenant"
    elif "parent" in new_tech:
        new_tech["parent"] = "covenant"
    if "unlocksUnits" in new_tech:
        new_tech["unlocksUnits"] = []
    if "unlocksBuildings" in new_tech:
        new_tech["unlocksBuildings"] = []
    for desc_key in ("desc", "description", "effect", "summary"):
        if desc_key in new_tech:
            new_tech[desc_key] = "Müttəfiqlərə qızıl və şəhər göndərməyi açır"
            break
    else:
        new_tech["desc"] = "Müttəfiqlərə qızıl və şəhər göndərməyi açır"

    if isinstance(container, list):
        container.append(new_tech)
    elif isinstance(container, dict):
        container["allianceTrade"] = new_tech

    write(rel, json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    sync_shared("techs.json")
    print("[OK] 'İttifaq Ticarəti' (allianceTrade) arasdirmasi elave edildi!")


# ==============================================================================
# 2. Sulhu pozanda 1 tur hucum qadagasi (warGrace) — TS & Godot
# ==============================================================================
def patch_diplomacy_ts():
    rel = "src/game/diplomacy.ts"
    text = read(rel)
    old_h = "return a !== b && relation(s, a, b) === 'war';"
    new_h = (
        "const _wg = (s.diplomacy as any)?.warGrace?.[key(a, b)];\n"
        "  if (_wg != null && s.round < _wg) return false;\n"
        "  return a !== b && relation(s, a, b) === 'war';"
    )
    if "warGrace" not in text and old_h in text:
        text = text.replace(old_h, new_h, 1)
        write(rel, text)
    else:
        print("[OK] src/game/diplomacy.ts artiq yenilenib.")


def patch_diplomacy_gd():
    rel = "godot/engine/diplomacy.gd"
    text = read(rel)
    old_h = '\treturn a != b and relation(s, a, b) == "war"'
    new_h = (
        '\tvar _d = s.get("diplomacy")\n'
        '\tvar _wg = _d.get("warGrace", {}).get(key(a, b)) if _d != null else null\n'
        '\tif _wg != null and int(s.round) < int(_wg):\n'
        '\t\treturn false\n'
        '\treturn a != b and relation(s, a, b) == "war"'
    )
    if "warGrace" not in text and old_h in text:
        text = text.replace(old_h, new_h, 1)
        write(rel, text)
    else:
        print("[OK] godot/engine/diplomacy.gd artiq yenilenib.")


def patch_turn_war_grace_ts():
    rel = "src/game/turn.ts"
    text = read(rel)
    old_w = "setRelation(s, p.id, t.id, 'war');"
    new_w = (
        "const _wasPeace = relation(s, p.id, t.id) !== 'war';\n"
        "      setRelation(s, p.id, t.id, 'war');\n"
        "      if (_wasPeace) {\n"
        "        const _dip: any = (s.diplomacy ??= { relations: {}, since: {}, offers: [] } as any);\n"
        "        _dip.warGrace = _dip.warGrace ?? {};\n"
        "        const _k = p.id < t.id ? `${p.id}|${t.id}` : `${t.id}|${p.id}`;\n"
        "        _dip.warGrace[_k] = s.round + 1;\n"
        "        ev.push({ kind: 'notice', playerId: t.id, text: '{who} sülhü pozdu! 1 tur sonra hücum edə bilər.', params: { who: p.name } } as any);\n"
        "      }"
    )
    if "warGrace" not in text and old_w in text:
        text = text.replace(old_w, new_w, 1)
        write(rel, text)
    else:
        print("[OK] src/game/turn.ts artiq warGrace destekleyir.")


def patch_turn_war_grace_gd():
    rel = "godot/engine/turn.gd"
    text = read(rel)
    m = re.search(r'^(\t+)Diplomacy\.set_relation\(s, p\.id, t\.id, "war"\)', text, re.MULTILINE)
    if m and "warGrace" not in text:
        ind = m.group(1)
        rep = (
            '{i}var _was_peace: bool = Diplomacy.relation(s, p.id, t.id) != "war"\n'
            '{i}Diplomacy.set_relation(s, p.id, t.id, "war")\n'
            '{i}if _was_peace:\n'
            '{i}\tif not s.has("diplomacy") or s.diplomacy == null:\n'
            '{i}\t\ts["diplomacy"] = {{"relations": {{}}, "since": {{}}, "offers": []}}\n'
            '{i}\tif not s.diplomacy.has("warGrace"):\n'
            '{i}\t\ts.diplomacy["warGrace"] = {{}}\n'
            '{i}\ts.diplomacy["warGrace"][Diplomacy.key(p.id, t.id)] = int(s.round) + 1\n'
            '{i}\tev.append({{"kind": "notice", "playerId": t.id, "text": "{{who}} sülhü pozdu! 1 tur sonra hücum edə bilər.", "params": {{"who": p.name}}}})'
        ).format(i=ind)
        text = text[: m.start()] + rep + text[m.end() :]
        write(rel, text)
    else:
        print("[OK] godot/engine/turn.gd artiq warGrace destekleyir.")


# ==============================================================================
# 3. godot/scripts/ui/screens.gd — Ittifaq Ticareti UI (qizil ve seher gondermek)
# ==============================================================================
def patch_screens_gd():
    rel = "godot/scripts/ui/screens.gd"
    text = read(rel)
    anchor = '\t\t\t\t\t\tif rel == "peace":\n\t\t\t\t\t\t\trow.add_child(UiKit.button("🤝 " + I18n.t("İttifaq təklif et"), func(): g.order({"kind": "offer", "to": p.id, "give": {}, "want": {}, "treaty": "alliance"}), "second", can_ally and room and not s.get("teamMode", false)))'
    addition = '''
\t\t\t\t\t\tif rel == "alliance":
\t\t\t\t\t\t\tvar can_at: bool = Rules.has_tech(me.techs, me.civId, "allianceTrade")
\t\t\t\t\t\t\tif can_at:
\t\t\t\t\t\t\t\trow.add_child(UiKit.button("🪙5 " + I18n.t("göndər"), func(): g.order({"kind": "offer", "to": p.id, "give": {"gold": 5}, "want": {}}), "main", room and me.resources.gold >= 5))
\t\t\t\t\t\t\t\trow.add_child(UiKit.button("🪙15 " + I18n.t("göndər"), func(): g.order({"kind": "offer", "to": p.id, "give": {"gold": 15}, "want": {}}), "second", room and me.resources.gold >= 15))
\t\t\t\t\t\t\t\tfor my_c in Rules.cities_of(s, g.ME):
\t\t\t\t\t\t\t\t\tif not my_c.get("capital", false):
\t\t\t\t\t\t\t\t\t\tvar cid_str: String = my_c.id
\t\t\t\t\t\t\t\t\t\trow.add_child(UiKit.button("🏰 " + my_c.name + " " + I18n.t("ver"), func(): g.order({"kind": "offer", "to": p.id, "give": {"cities": [cid_str]}, "want": {}}), "second", room))
\t\t\t\t\t\t\t\t\t\tbreak
\t\t\t\t\t\t\telse:
\t\t\t\t\t\t\t\tv.add_child(UiKit.label(I18n.t("Qızıl/şəhər göndərmək üçün Araşdırma → «İttifaq Ticarəti» aç"), 15, UiKit.GOLD))'''

    if "allianceTrade" not in text and anchor in text:
        text = text.replace(anchor, anchor + addition, 1)
        write(rel, text)
        print("[OK] godot/scripts/ui/screens.gd -> Ittifaqda qizil ve seher gonderme duymeleri elave edildi!")
    elif "allianceTrade" in text:
        print("[OK] godot/scripts/ui/screens.gd artiq yenilenib.")
    else:
        print("[WARN] screens.gd icinde anchor tapilmadi!")


def regen_conformance():
    print("\nConformance yenilenir...")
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
    add_alliance_trade_tech()
    patch_diplomacy_ts()
    patch_diplomacy_gd()
    patch_turn_war_grace_ts()
    patch_turn_war_grace_gd()
    patch_screens_gd()
    regen_conformance()
    print("\nFaza 2 tamamlandi! Indi git add . / git commit / git push ede bilersen.")


if __name__ == "__main__":
    main()