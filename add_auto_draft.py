#!/usr/bin/env python3
"""
Tengri: War of Khans — Online Avtomatik Qaralama (Auto-Draft) Sistemi

Ne edir:
1. server/index.ts:
   - Game obyektine `drafts?: Record<string, Order[]>` elave edir.
   - `POST /api/games/:id/orders/draft` endpointi elave edir (oyuncu 'Gonder' basmadan
     etdiyi her tikinti/hereket arxa planda serverde yadda qalir, turu erken bitirmir).
   - `GET /api/games/:id/state` cavabinda `draftOrders` qaytarir (oyunu baglayib acsa da itmir).
   - `resolve(g)` baslayanda `Gonder` basmayan oyuncularin `g.drafts[pid]` emrlerini
     avtomatik olaraq `g.orders[pid]` icine daxil edir (vaxt bitende tikdikleri itmir!).
   - `withdraw` zamani emrler `drafts`-da qalir, yeni turda `g.drafts = {}` temizlenir.
2. godot/scripts/game.gd:
   - Online rejimde her `order()` ve `undo()` zamani sessizce `_sync_draft()` ile servere yazir.
   - Online oyunu yeniden acanda `draftOrders` varsa xeritaye geri yukleyir.

Ise salmaq ucun:
    python3 add_auto_draft.py
"""
import re
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent


def patch_server():
    p = ROOT / "server" / "index.ts"
    if not p.exists():
        print(f"[WARN] Tapilmadi: {p}")
        return
    text = p.read_text(encoding="utf-8").replace("\r\n", "\n")

    if "/api/games/:id/orders/draft" in text:
        print("[OK] server/index.ts -> auto-draft artiq qosulub.")
        return

    # 1) Interface Game: add drafts?: Record<string, Order[]>;
    old_iface = "  orders: Record<string, Order[]>;"
    new_iface = "  orders: Record<string, Order[]>;\n  drafts?: Record<string, Order[]>;"
    if old_iface not in text:
        print("[XETA] server/index.ts -> 'orders: Record<string, Order[]>;' tapilmadi!")
        return
    text = text.replace(old_iface, new_iface, 1)

    # 2) Inside resolve(g: Game): merge any unsubmitted drafts into g.orders before resolving
    m_res = re.search(r"function resolve\(g: Game\)\s*\{\n", text)
    if not m_res:
        print("[XETA] server/index.ts -> 'function resolve(g: Game)' tapilmadi!")
        return
    merge_drafts = (
        "  if (g.drafts) {\n"
        "    for (const [dpid, dord] of Object.entries(g.drafts)) {\n"
        "      if (!(dpid in g.orders) && Array.isArray(dord) && dord.length > 0) {\n"
        "        g.orders[dpid] = dord;\n"
        "      }\n"
        "    }\n"
        "  }\n"
    )
    text = text[:m_res.end()] + merge_drafts + text[m_res.end():]

    # 3) Clear g.drafts = {} when g.orders = {} is reset for the new round
    text = text.replace(
        "  g.orders = {};\n",
        "  g.orders = {};\n  g.drafts = {};\n",
    )

    # 4) GET /api/games/:id/state -> include draftOrders
    old_sub = "    submitted: pid in g.orders,"
    new_sub = "    submitted: pid in g.orders,\n    draftOrders: (pid in g.orders) ? [] : (g.drafts?.[pid] ?? []),"
    if old_sub in text:
        text = text.replace(old_sub, new_sub, 1)

    # 5) POST /api/games/:id/orders -> clear draft once formally submitted
    old_ord_set = "  g.orders[pid] = orders;"
    new_ord_set = "  g.orders[pid] = orders;\n  if (g.drafts) delete g.drafts[pid];"
    if old_ord_set in text:
        text = text.replace(old_ord_set, new_ord_set, 1)

    # 6) POST /api/games/:id/orders/withdraw -> keep withdrawn orders in drafts so they aren't lost on timeout
    old_wd = "  delete g.orders[pid];\n  saveGame(g);\n  ping(g);\n  res.json({ ok: true, orders });\n});"
    new_wd = (
        "  delete g.orders[pid];\n"
        "  g.drafts ??= {};\n"
        "  g.drafts[pid] = orders;\n"
        "  saveGame(g);\n"
        "  ping(g);\n"
        "  res.json({ ok: true, orders });\n"
        "});\n\n"
        "// Auto-save draft orders as the player builds/moves (does NOT submit the turn)\n"
        "app.post('/api/games/:id/orders/draft', auth, (req, res) => {\n"
        "  const u = (req as AuthedRequest).user;\n"
        "  const g = games.get(String(req.params.id));\n"
        "  const pid = g ? pidOf(g, u.id) : undefined;\n"
        "  if (!g || !pid || !g.state) return bad(res, 'Oyun tapılmadı', 404);\n"
        "  if (g.status !== 'playing') return bad(res, 'Oyun bitib');\n"
        "  if (Number(req.body?.round) !== g.state.round) return bad(res, 'Bu tur artıq bitib', 409);\n"
        "  if (pid in g.orders) return void res.json({ ok: true, round: g.state.round });\n"
        "  if (isBot(g.state.players.find((p) => p.id === pid)!)) return void res.json({ ok: true, round: g.state.round });\n"
        "  const orders = Array.isArray(req.body?.orders) ? (req.body.orders as Order[]).slice(0, 300) : [];\n"
        "  g.drafts ??= {};\n"
        "  g.drafts[pid] = orders;\n"
        "  saveGame(g);\n"
        "  res.json({ ok: true, round: g.state.round });\n"
        "});"
    )
    if old_wd not in text:
        print("[XETA] server/index.ts -> withdraw bloku tapilmadi!")
        return
    text = text.replace(old_wd, new_wd, 1)

    p.write_text(text, encoding="utf-8")
    print("[OK] 1. server/index.ts -> auto-draft endpoint + timeout qorunmasi elave edildi!")


def patch_game_gd():
    p = ROOT / "godot" / "scripts" / "game.gd"
    if not p.exists():
        print(f"[WARN] Tapilmadi: {p}")
        return
    text = p.read_text(encoding="utf-8").replace("\r\n", "\n")

    if "func _sync_draft(" in text:
        print("[OK] 2. godot/scripts/game.gd -> auto-draft artiq qosulub.")
        return

    # 1) Call _sync_draft() in order() right after orders.append(o)
    old_ord = "\torders.append(o)\n\t_save()"
    new_ord = "\torders.append(o)\n\t_save()\n\tif mode == \"online\":\n\t\t_sync_draft()"
    if old_ord not in text:
        print("[XETA] game.gd -> order() icinde 'orders.append(o)' tapilmadi!")
        return
    text = text.replace(old_ord, new_ord, 1)

    # 2) Call _sync_draft() in undo() right after _redraw()
    old_undo = "\tselected_id = \"\"\n\tsay(I18n.t(\"Geri alındı\"))\n\t_redraw()"
    new_undo = "\tselected_id = \"\"\n\tsay(I18n.t(\"Geri alındı\"))\n\t_redraw()\n\tif mode == \"online\":\n\t\t_sync_draft()"
    if old_undo not in text:
        print("[XETA] game.gd -> undo() bloku tapilmadi!")
        return
    text = text.replace(old_undo, new_undo, 1)

    # 3) Restore draftOrders from server in load_online() if local orders are empty
    old_keep = "\tvar keep := orders.duplicate()\n\tstate = view\n\t_new_round()"
    new_keep = (
        "\tvar keep := orders.duplicate()\n"
        "\tif keep.is_empty() and not net.submitted and d.get(\"draftOrders\") is Array and (d.get(\"draftOrders\") as Array).size() > 0:\n"
        "\t\tkeep = (d.get(\"draftOrders\") as Array).duplicate(true)\n"
        "\tstate = view\n"
        "\t_new_round()"
    )
    if old_keep in text:
        text = text.replace(old_keep, new_keep, 1)

    # Also restore draftOrders on initial open of an online game (when state was empty / new round arrival)
    old_first = "\t\t_seen_round = int(view.round) - 1\n\t\tstate = view\n\t\t_new_round()"
    new_first = (
        "\t\t_seen_round = int(view.round) - 1\n"
        "\t\tstate = view\n"
        "\t\t_new_round()\n"
        "\t\tif not net.submitted and d.get(\"draftOrders\") is Array and (d.get(\"draftOrders\") as Array).size() > 0:\n"
        "\t\t\tfor o in d.get(\"draftOrders\"):\n"
        "\t\t\t\tvar ev := []\n"
        "\t\t\t\tTurn.apply_order(plan, Rules.player(plan, ME), o, ev)\n"
        "\t\t\t\torders.append(o)\n"
        "\t\t\t_redraw()"
    )
    if old_first in text:
        text = text.replace(old_first, new_first, 1)

    # 4) Add _sync_draft() helper right before _send_orders()
    helper = '''func _sync_draft() -> void:
\tif mode != "online" or game_id == "" or net.submitted or _bot_me() or state.is_empty():
\t\treturn
\tvar me := Rules.player(state, ME)
\tif int(me.get("rebellion", 0)) > 0:
\t\treturn
\tNet.call_api("POST", "/api/games/%s/orders/draft" % game_id, {"round": state.round, "orders": orders.duplicate(true)})


'''
    if "func _send_orders() -> void:" not in text:
        print("[XETA] game.gd -> func _send_orders() tapilmadi!")
        return
    text = text.replace("func _send_orders() -> void:", helper + "func _send_orders() -> void:", 1)

    p.write_text(text, encoding="utf-8")
    print("[OK] 2. godot/scripts/game.gd -> sessiz auto-draft sinxronizasiyasi elave edildi!")


def main():
    patch_server()
    patch_game_gd()
    print("\nHazirdir! Indi git push et ve serverde 'git pull && bash server/deploy.sh' ile yenile.")


if __name__ == "__main__":
    main()
