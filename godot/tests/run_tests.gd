extends SceneTree
## Headless checks: godot --headless --path godot -s res://tests/run_tests.gd
## Exits with code 1 if anything fails.

var failed := 0
var checks := 0


func check(ok: bool, what: String) -> void:
	checks += 1
	print(("ok   " if ok else "FAIL ") + what)
	if not ok:
		failed += 1


func _initialize() -> void:
	await process_frame
	_grid()
	_pathing()
	var map := _map()
	_camera(map)
	await _walk(map)
	_fx()
	# a check section that crashed never reaches its checks: treat a short run as a failure
	const EXPECTED := 25
	if checks < EXPECTED:
		print("FAIL only %d of %d checks ran (a section crashed)" % [checks, EXPECTED])
		failed += 1
	print("%d FAILED" % failed if failed else "all %d godot checks ok" % checks)
	quit(1 if failed else 0)


func _grid() -> void:
	var g := TileGrid.new(18, 18)
	check(g.neighbors(Vector2i(0, 0)).size() == 3 and g.neighbors(Vector2i(5, 5)).size() == 8, "square grid: 8 neighbours inside, 3 in a corner (Polytopia rules)")
	check(g.distance(Vector2i(0, 0), Vector2i(3, 2)) == 3, "diagonal steps count as one")
	for c in [Vector2i(0, 0), Vector2i(17, 17), Vector2i(4, 11)]:
		check(g.from_world(g.to_world(c)) == c, "tile %s -> world -> tile round trip" % c)


func _pathing() -> void:
	var g := TileGrid.new(5, 5)
	var terrain := func(c: Vector2i) -> String: return "water" if c.x == 2 and c.y < 4 else ("mountain" if c == Vector2i(1, 1) else "field")
	var nobody := func(_c: Vector2i) -> bool: return false
	var r := Pathing.reach(g, Vector2i(0, 0), "rider", terrain, nobody)
	check(r.has(Vector2i(1, 2)) and not r.has(Vector2i(1, 1)) and not r.has(Vector2i(2, 0)), "rider: 2 steps, not onto mountain or water")
	check(Pathing.path_to(r, Vector2i(0, 0), Vector2i(1, 2)).size() == 2, "path is walked tile by tile")
	var w := Pathing.reach(g, Vector2i(0, 0), "warrior", terrain, func(c: Vector2i) -> bool: return c == Vector2i(1, 0))
	check(not w.has(Vector2i(1, 0)) and w.has(Vector2i(0, 1)), "cannot walk onto another unit")
	var boat := Pathing.reach(g, Vector2i(2, 0), "boat", terrain, nobody)
	check(boat.has(Vector2i(2, 2)) and not boat.has(Vector2i(1, 0)), "boats stay on water")


func _map() -> GameMap:
	var map := GameMap.new()
	root.add_child(map)
	check(map.load_file("res://data/sample_map.json"), "real map from the TypeScript engine loads")
	check(map.tiles.size() == map.grid.width * map.grid.height, "every tile present (%d)" % map.tiles.size())
	var mm_nodes := 0
	for ch in map.get_children():
		if ch is MultiMeshInstance3D:
			mm_nodes += 1
	check(mm_nodes <= 8, "whole map in %d batched meshes (few draw calls)" % mm_nodes)
	var m := Vector2i(-1, -1)
	for t in map.tiles:
		if t["terrain"] == "mountain":
			m = Vector2i(int(t["x"]), int(t["y"]))
			break
	if m.x >= 0:
		check(map.ground_height(map.grid.to_world(m)) > map.top_at(m) + 0.5, "mountain peaks rise above the tile")
	return map


func _camera(map: GameMap) -> void:
	var rig := CameraRig.new()
	root.add_child(rig)
	rig.bounds = map.grid.world_rect().grow(-1.0)
	rig.ground = map.ground_height
	rig.target = Vector3(999, 0, -999)
	rig.distance = 999.0
	rig.pitch = 0.0
	rig.snap()
	check(rig.target.x <= rig.bounds.end.x and rig.target.z >= rig.bounds.position.y, "camera cannot leave the map")
	check(is_equal_approx(rig.distance, rig.max_distance) and is_equal_approx(rig.pitch, rig.min_pitch), "zoom and tilt stay within limits")
	rig.distance = 0.01
	rig.pitch = PI
	rig.snap()
	check(is_equal_approx(rig.distance, rig.min_distance) and is_equal_approx(rig.pitch, rig.max_pitch), "cannot zoom into the ground or flip over")
	# from every side, the camera stays above the ground (mountains included)
	var low := 99.0
	for t in map.tiles:
		if t["terrain"] != "mountain":
			continue
		var c := Vector2i(int(t["x"]), int(t["y"]))
		for k in 8:
			rig.target = map.grid.to_world(c)
			rig.yaw = k * TAU / 8.0
			rig.pitch = rig.min_pitch
			rig.distance = rig.min_distance
			rig.snap()
			var eye := rig.camera.global_position
			low = minf(low, eye.y - map.ground_height(eye))
	check(low >= rig.ground_clearance - 0.01, "orbiting next to mountains never goes into a hill (lowest clearance %.2f)" % low)
	var before := rig.yaw
	rig.yaw += 1.0
	rig.snap()
	check(not is_equal_approx(before, rig.yaw), "camera turns freely all the way round")
	rig.queue_free()


func _walk(map: GameMap) -> void:
	var u: Dictionary = map.data["units"][0]
	var v := UnitView.new()
	root.add_child(v)
	v.setup("t", "warrior", u["owner"], Color.RED, Vector2i(int(u["x"]), int(u["y"])), map)
	var r := Pathing.reach(map.grid, v.tile, "warrior", map.terrain_at, func(_c: Vector2i) -> bool: return false)
	check(not r.is_empty(), "the test soldier has somewhere to go")
	var to: Vector2i = r.keys()[0]
	var arrived := [false]
	v.arrived.connect(func(_x: UnitView) -> void: arrived[0] = true)
	v.walk(Pathing.path_to(r, v.tile, to))
	check(v.is_walking(), "walking starts")
	var waited := 0.0
	while not arrived[0] and waited < 3.0:
		await process_frame
		waited += 1.0 / 60.0
	check(arrived[0] and not v.is_walking(), "arrives and goes back to idle")
	check(v.position.distance_to(map.grid.to_world(to, map.top_at(to))) < 0.01, "stands on the target tile")
	var dir := map.grid.to_world(to) - map.grid.to_world(Vector2i(int(u["x"]), int(u["y"])))
	check(absf(wrapf(v._facing - atan2(dir.x, dir.z), -PI, PI)) < 0.01, "faces the way it walked")
	v.queue_free()


func _fx() -> void:
	var fx: Node = root.get_node("FxPool")
	var settings: Node = root.get_node("Settings")
	settings.set_quality(0)
	for i in 50:
		fx.footstep(Vector3.ZERO, "field")
	check(fx.live_count() <= fx.limit() and fx.limit() == 8, "low quality: at most %d live effects after 50 footsteps (%d)" % [fx.limit(), fx.live_count()])
	check(fx.get_child_count() == fx.POOL_SIZE, "no new nodes are made during play (pool of %d)" % fx.POOL_SIZE)
	settings.set_quality(2)
