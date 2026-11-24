extends Node
## Plays a few rounds of the real game screen and saves screenshots:
## xvfb-run godot --path godot --rendering-driver opengl3 res://tests/game_shots.tscn
const OUT := "/tmp/godot_game/"

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	get_window().size = Vector2i(540, 1170)
	var g: Node = load("res://scenes/game.tscn").instantiate()
	add_child(g)
	await _frames(20)
	for id in g.units:
		var v = g.units[id]
		print("unit ", id, " ", v.unit_type, " ", v.owner_id, " tile ", v.tile, " pos ", v.position, " vis ", v.visible, " kids ", v.get_child_count())
	await _shot("1_start")
	# select the king and show where it can go
	for id in g.plan.units:
		if g.plan.units[id].owner == "p0":
			g._select(id)
	g.rig.distance = 6.0
	await _frames(40)
	await _shot("2_selected")
	# play 6 rounds: research, villagers, move the king, end the turn
	for r in 6:
		g._research()
		g._villager()
		for id in g.plan.units.keys():
			var u = g.plan.units.get(id)
			if u != null and u.owner == "p0" and not u.moved:
				g._select(id)
				if g.reach.size():
					var k: String = g.reach.keys()[0]
					var xy := Turn._xy(k)
					g._order({"kind": "move", "unitId": id, "x": xy[0], "y": xy[1]})
		var t0 := Time.get_ticks_msec()
		g._end_turn()
		while g.busy:
			await _frames(1)
		print("round %d: %d ms, %s" % [r + 1, Time.get_ticks_msec() - t0, g._msg.text])
	await _frames(30)
	await _shot("3_after_6_rounds")
	get_tree().quit()

func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame

func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OUT + name + ".png")
	print("shot ", name)
