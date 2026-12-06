extends SceneTree
## Conformance: the GDScript engine must play exactly like the TypeScript engine.
## Fixtures: npx tsx scripts/conformance.ts  →  tests/conformance/games.json
## Run:      godot --headless --path godot -s res://tests/conformance.gd [-- quick]
## Per game: the new map, then for every round the computer's orders and the state after the round.
## On the first difference the Godot state is written to /tmp/godot_conf_G_R.json; compare with
##   npx tsx scripts/conformance.ts dump G R


func _init() -> void:
	var quick := OS.get_cmdline_user_args().has("quick")
	var games: Array = JS.load_json("res://tests/conformance/games.json")
	var bad := 0
	var rounds_ok := 0
	var t0 := Time.get_ticks_msec()
	for gi in games.size():
		var g: Dictionary = games[gi]
		var s := MapGen.new_game(g.opts)
		if Canon.hash16(s) != g.start:
			print("FAIL game %d: new map differs" % gi)
			_dump(s, gi, 0)
			bad += 1
			continue
		var ok := true
		for r in g.rounds.size():
			if quick and r >= 5:
				break
			var want: Dictionary = g.rounds[r]
			for pid in want.orders:
				if not Rules.player(s, pid).isAI:
					continue  # a person's orders come from the fixture as they are
				var mine := AI.plan(s, pid)
				if Canon.text(mine) != Canon.text(want.orders[pid]):
					print("FAIL game %d round %d: orders of %s differ\n  godot: %s\n  ts:    %s" % [gi, r + 1, pid, Canon.text(mine).left(600), Canon.text(want.orders[pid]).left(600)])
					_dump(s, gi, r)
					ok = false
					break
			if not ok:
				break
			s = Turn.resolve_round(s, want.orders)
			if Canon.hash16(s) != want.hash:
				print("FAIL game %d round %d: state differs after the round" % [gi, r + 1])
				# Print the first-level fields that differ, so CI logs identify the
				# actual TS/Godot divergence instead of only reporting a hash mismatch.
				var expected_state := _load_ts_state(gi, r + 1)
				for field in expected_state:
					var got_text := Canon.text(s.get(field))
					var want_text := Canon.text(expected_state[field])
					if got_text != want_text:
						print("  field %s differs\\n    godot: %s\\n    ts:    %s" % [field, got_text.left(900), want_text.left(900)])
				_dump(s, gi, r + 1)
				ok = false
				break
			rounds_ok += 1
		if ok:
			print("ok   game %d (%s, %d players, %d rounds)" % [gi, g.opts.mapType, g.opts.players.size(), g.rounds.size()])
		else:
			bad += 1
	print("%s: %d games, %d rounds equal, %.1f s" % ["all equal" if bad == 0 else "%d games differ" % bad, games.size(), rounds_ok, (Time.get_ticks_msec() - t0) / 1000.0])
	quit(1 if bad else 0)


func _dump(s: Dictionary, g: int, r: int) -> void:
	var f := FileAccess.open("/tmp/godot_conf_%d_%d.json" % [g, r], FileAccess.WRITE)
	f.store_string(Canon.text(s))
