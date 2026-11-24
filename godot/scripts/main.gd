extends Node3D
## Prototype scene: a real Tengri map in 3D, the orbit camera, and units that walk.
## Tap/click a unit to see where it can go, tap a lit tile to walk there.

const MAP_PATH := "res://data/sample_map.json"

var map: GameMap
var rig: CameraRig
var units := {} ## unit id -> UnitView
var selected: UnitView
var reach := {}
var _marks: MultiMeshInstance3D
var _select_ring: MeshInstance3D
var _sun: DirectionalLight3D
var _hud: Label
var _quality_btn: Button


func _ready() -> void:
	_build_world()
	map = GameMap.new()
	add_child(map)
	if not map.load_file(MAP_PATH):
		return
	_spawn_units()
	_build_markers()
	rig = CameraRig.new()
	add_child(rig)
	var r := map.grid.world_rect()
	rig.bounds = r.grow(-1.0)
	rig.ground = map.ground_height
	rig.max_distance = clampf(maxf(r.size.x, r.size.y) * 1.2, 12.0, 40.0)
	rig.tapped.connect(_on_tap)
	# start over the first player's capital
	for c in map.data["cities"]:
		if c["capital"] and c["owner"] == map.data["players"][0]["id"]:
			rig.focus_on(map.grid.to_world(Vector2i(int(c["x"]), int(c["y"]))))
	rig.snap()
	_build_hud()
	Settings.changed.connect(_apply_quality)
	_apply_quality()


func _build_world() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("c9d6de")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("dfe8f0")
	env.ambient_light_energy = 0.42
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	_sun = DirectionalLight3D.new()
	_sun.rotation = Vector3(deg_to_rad(-55), deg_to_rad(-35), 0)
	_sun.light_energy = 0.9
	_sun.shadow_bias = 0.04
	_sun.directional_shadow_max_distance = 30.0
	add_child(_sun)


func _apply_quality() -> void:
	_sun.shadow_enabled = Settings.level()["shadows"]
	if _quality_btn:
		_quality_btn.text = "Quality: %s" % Settings.NAMES[Settings.quality]


func _spawn_units() -> void:
	for u in map.data["units"]:
		var v := UnitView.new()
		add_child(v)
		var col := Color(map.players[u["owner"]]["color"]) if map.players.has(u["owner"]) else Color.GRAY
		v.setup(u["id"], u["type"], u["owner"], col, Vector2i(int(u["x"]), int(u["y"])), map)
		v.arrived.connect(_on_arrived)
		units[u["id"]] = v


func _build_markers() -> void:
	var quad := PlaneMesh.new()
	quad.size = Vector2(0.86, 0.86)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = true
	quad.material = m
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = quad
	mm.instance_count = 64
	mm.visible_instance_count = 0
	_marks = MultiMeshInstance3D.new()
	_marks.multimesh = mm
	_marks.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_marks)
	var ring := TorusMesh.new()
	ring.inner_radius = 0.27
	ring.outer_radius = 0.32
	ring.rings = 16
	ring.ring_segments = 4
	var rm := StandardMaterial3D.new()
	rm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	rm.albedo_color = Color("e9b949")
	ring.material = rm
	_select_ring = MeshInstance3D.new()
	_select_ring.mesh = ring
	_select_ring.visible = false
	_select_ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(_select_ring)


func _unit_at(c: Vector2i) -> UnitView:
	for v in units.values():
		if v.tile == c:
			return v
	return null


func _on_tap(screen_pos: Vector2) -> void:
	var c := map.grid.from_world(rig.ground_point(screen_pos))
	if not map.grid.in_bounds(c):
		_select(null)
		return
	if selected and reach.has(c) and not selected.is_walking():
		selected.walk(Pathing.path_to(reach, selected.tile, c))
		_show_reach({})
		_select_ring.visible = false
		return
	_select(_unit_at(c))


func _select(v: UnitView) -> void:
	selected = v
	if v == null or v.is_walking():
		_select_ring.visible = false
		_show_reach({})
		return
	_select_ring.visible = true
	_select_ring.global_position = v.global_position + Vector3(0, 0.03, 0)
	var r := Pathing.reach(map.grid, v.tile, v.unit_type, map.terrain_at, func(c: Vector2i) -> bool: return _unit_at(c) != null)
	_show_reach(r)


func _show_reach(r: Dictionary) -> void:
	reach = r
	var mm := _marks.multimesh
	var n := mini(r.size(), mm.instance_count)
	var i := 0
	for c: Vector2i in r.keys():
		if i >= n:
			break
		mm.set_instance_transform(i, Transform3D(Basis(), map.grid.to_world(c, map.top_at(c) + 0.012)))
		mm.set_instance_color(i, Color(1.0, 0.9, 0.5, 0.45))
		i += 1
	mm.visible_instance_count = n


func _on_arrived(v: UnitView) -> void:
	if v == selected:
		_select(v)


func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	_hud = Label.new()
	_hud.position = Vector2(12, 10)
	_hud.add_theme_color_override("font_color", Color("121733"))
	_hud.add_theme_font_size_override("font_size", 16)
	layer.add_child(_hud)
	_quality_btn = Button.new()
	_quality_btn.position = Vector2(12, 64)
	_quality_btn.focus_mode = Control.FOCUS_NONE
	_quality_btn.pressed.connect(Settings.cycle)
	layer.add_child(_quality_btn)


func _process(_delta: float) -> void:
	if _hud:
		_hud.text = "FPS %d · draw calls %d · effects %d/%d" % [
			Engine.get_frames_per_second(),
			Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
			FxPool.live_count(), FxPool.limit()]
	if selected and _select_ring.visible:
		_select_ring.global_position = selected.global_position + Vector3(0, 0.03, 0)
