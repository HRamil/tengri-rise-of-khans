class_name UnitView
extends Node3D
## One soldier on the map. The body is a PLACEHOLDER built from simple shapes (the designer's
## glTF model replaces it later, see docs); the behaviour is final:
##   idle  -> breathing bob, faces where it last went
##   walk  -> turns towards the next tile, marches tile by tile with a step bounce and swinging
##            legs, a puff of terrain dust at every footstep; back to idle on arrival.
## With a real model, `play_anim("walk"/"idle")` drives its AnimationPlayer instead.

signal arrived(unit: UnitView)

enum State { IDLE, WALK }

const STEP_TIME := 0.34 ## seconds per tile
const TURN_SPEED := 10.0
const STEPS_PER_TILE := 2 ## footsteps (dust puffs) per tile

var unit_id := ""
var unit_type := ""
var owner_id := ""
var tile := Vector2i.ZERO
var state := State.IDLE

var _path: Array[Vector3] = []
var _path_terrain: Array[String] = []
var _from := Vector3.ZERO
var _t := 0.0
var _phase := 0.0
var _facing := 0.0
var _steps_done := 0

# placeholder parts (absent when a real model is used)
var _body: Node3D
var _leg_l: Node3D
var _leg_r: Node3D
var _anim: AnimationPlayer ## from a real model, if any

## the map, for footstep terrain and ground height
var map: GameMap


func setup(id: String, type: String, owner: String, color: Color, at: Vector2i, game_map: GameMap) -> void:
	unit_id = id
	unit_type = type
	owner_id = owner
	tile = at
	map = game_map
	position = map.grid.to_world(at, map.top_at(at))
	_build_placeholder(color)


func _mat(c: Color) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = 1.0
	return m


func _part(mesh: Mesh, c: Color, pos: Vector3, parent: Node3D) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	mi.material_override = _mat(c)
	mi.position = pos
	parent.add_child(mi)
	return mi


## A neutral stand-in: chunky body in the owner's colour, a head, two legs and a small sign of
## the unit type (spear, bow, horse block, catapult arm). No character design on purpose.
func _build_placeholder(color: Color) -> void:
	_body = Node3D.new()
	add_child(_body)
	var mounted := unit_type in ["rider", "horseArcher", "boru", "lancer"]
	var siege := unit_type == "catapult"
	var base_y := 0.0
	if mounted:
		var horse := BoxMesh.new()
		horse.size = Vector3(0.18, 0.16, 0.38)
		_part(horse, Color("7a5236"), Vector3(0, 0.2, 0), _body)
		var hh := BoxMesh.new()
		hh.size = Vector3(0.1, 0.14, 0.14)
		_part(hh, Color("6a4630"), Vector3(0, 0.3, 0.22), _body)
		base_y = 0.18
	if siege:
		var frame := BoxMesh.new()
		frame.size = Vector3(0.3, 0.1, 0.36)
		_part(frame, Color("8a6a46"), Vector3(0, 0.1, 0), _body)
		var arm := BoxMesh.new()
		arm.size = Vector3(0.05, 0.05, 0.4)
		var a := _part(arm, Color("6b4f33"), Vector3(0, 0.24, -0.02), _body)
		a.rotation.x = -0.6
		for sx in [-1, 1]:
			var wheel := CylinderMesh.new()
			wheel.top_radius = 0.07
			wheel.bottom_radius = 0.07
			wheel.height = 0.04
			wheel.radial_segments = 8
			var w := _part(wheel, Color("4b3624"), Vector3(sx * 0.17, 0.07, 0.1), _body)
			w.rotation.z = PI / 2
		base_y = 0.0
	# legs (hidden on horseback / siege engines: they are drawn by the crew later)
	var leg := BoxMesh.new()
	leg.size = Vector3(0.07, 0.14, 0.08)
	_leg_l = Node3D.new()
	_leg_r = Node3D.new()
	for pair in [[_leg_l, -0.055], [_leg_r, 0.055]]:
		var pivot: Node3D = pair[0]
		pivot.position = Vector3(pair[1], base_y + 0.14, 0 if not siege else -0.25)
		_body.add_child(pivot)
		_part(leg, Color("3a3340"), Vector3(0, -0.07, 0), pivot)
	if mounted:
		_leg_l.visible = false
		_leg_r.visible = false
	var torso := CylinderMesh.new()
	torso.top_radius = 0.09
	torso.bottom_radius = 0.12
	torso.height = 0.2
	torso.radial_segments = 8
	var crew_z := -0.25 if siege else 0.0
	_part(torso, color, Vector3(0, base_y + 0.24, crew_z), _body)
	var head := SphereMesh.new()
	head.radius = 0.085
	head.height = 0.17
	head.radial_segments = 8
	head.rings = 4
	_part(head, Color("f0a982"), Vector3(0, base_y + 0.42, crew_z), _body)
	# type sign
	match unit_type:
		"spearman", "rider":
			var spear := BoxMesh.new()
			spear.size = Vector3(0.02, 0.5, 0.02)
			_part(spear, Color("c7ccd3"), Vector3(0.13, base_y + 0.32, crew_z + 0.03), _body)
		"archer", "horseArcher":
			var bow := TorusMesh.new()
			bow.inner_radius = 0.1
			bow.outer_radius = 0.12
			bow.rings = 8
			bow.ring_segments = 4
			var b := _part(bow, Color("8a5a2e"), Vector3(0.13, base_y + 0.28, crew_z), _body)
			b.rotation.z = PI / 2
		"warrior", "king":
			var sword := BoxMesh.new()
			sword.size = Vector3(0.03, 0.22, 0.03)
			_part(sword, Color("c7ccd3"), Vector3(0.13, base_y + 0.22, crew_z + 0.05), _body)
	if unit_type == "king":
		var crown := CylinderMesh.new()
		crown.top_radius = 0.07
		crown.bottom_radius = 0.065
		crown.height = 0.06
		crown.radial_segments = 6
		_part(crown, Color("e2a93b"), Vector3(0, base_y + 0.52, crew_z), _body)
	# small owner-coloured base disc so units read well from far away
	var disc := CylinderMesh.new()
	disc.top_radius = 0.24
	disc.bottom_radius = 0.24
	disc.height = 0.02
	disc.radial_segments = 12
	var d := _part(disc, color.darkened(0.15), Vector3(0, 0.01, 0), self)
	d.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF


## Walk along tiles (start excluded). Ignored while already walking.
func walk(tiles: Array[Vector2i]) -> void:
	if state == State.WALK or tiles.is_empty():
		return
	_path.clear()
	_path_terrain.clear()
	for c in tiles:
		_path.append(map.grid.to_world(c, map.top_at(c)))
		_path_terrain.append(map.terrain_at(c))
	tile = tiles[-1]
	_from = position
	_t = 0.0
	_steps_done = 0
	state = State.WALK
	play_anim("walk")


func is_walking() -> bool:
	return state == State.WALK


func play_anim(n: String) -> void:
	if _anim and _anim.has_animation(n):
		_anim.play(n, 0.15)


func _process(delta: float) -> void:
	_phase += delta
	if state == State.WALK:
		_walk_step(delta)
	else:
		_idle_pose(delta)
	rotation.y = lerp_angle(rotation.y, _facing, 1.0 - exp(-TURN_SPEED * delta))


func _walk_step(delta: float) -> void:
	var to := _path[0]
	var dir := to - _from
	if Vector2(dir.x, dir.z).length() > 0.001:
		_facing = atan2(dir.x, dir.z)
	# let it turn first if it has to face a new way (a quick pivot, not a slide)
	if absf(wrapf(_facing - rotation.y, -PI, PI)) > 0.9 and _t == 0.0:
		return
	_t += delta / STEP_TIME
	var f := minf(_t, 1.0)
	var p := _from.lerp(to, f)
	p.y += absf(sin(f * PI * STEPS_PER_TILE)) * 0.05 # step bounce
	position = p
	var swing := sin(f * PI * STEPS_PER_TILE) * 0.7
	if _leg_l:
		_leg_l.rotation.x = swing
		_leg_r.rotation.x = -swing
	# a footstep puff at each half step
	var due := int(f * STEPS_PER_TILE + 0.5)
	while _steps_done < due:
		_steps_done += 1
		_fx().footstep(global_position + Vector3(0, 0.03, 0) - global_basis.z * -0.05, _path_terrain[0])
	if _t >= 1.0:
		_from = to
		_path.pop_front()
		_path_terrain.pop_front()
		_t = 0.0
		_steps_done = 0
		if _path.is_empty():
			state = State.IDLE
			position = to
			play_anim("idle")
			arrived.emit(self)


## The shared effects pool (an autoload; looked up by path so the script also works in tests and tools)
func _fx() -> Node:
	return get_node("/root/FxPool")


func _idle_pose(delta: float) -> void:
	if _body:
		_body.position.y = sin(_phase * 2.2) * 0.008 # breathing
	if _leg_l:
		_leg_l.rotation.x = lerpf(_leg_l.rotation.x, 0.0, 1.0 - exp(-10.0 * delta))
		_leg_r.rotation.x = lerpf(_leg_r.rotation.x, 0.0, 1.0 - exp(-10.0 * delta))
