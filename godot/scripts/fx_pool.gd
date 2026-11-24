extends Node3D
## A small, fixed pool of one-shot particle bursts (dust, leaves, pebbles, later smoke and sparks).
## Nothing is created during play: the oldest burst is reused when all are busy, so the number
## of live effects never goes past the quality limit and nothing is left behind.

const POOL_SIZE := 24
const LIFETIME := 0.6
const PUFF := 0.16 ## base puff size in metres; terrain sizes below scale it

var _pool: Array[CPUParticles3D] = []
var _next := 0
var _mesh: QuadMesh
var _material: StandardMaterial3D

## Dust colour and feel per terrain (unknown terrain falls back to field)
const TERRAIN_FX := {
	"field": {"color": Color(0.72, 0.6, 0.42), "amount": 6, "speed": 0.55, "size": 0.18},
	"forest": {"color": Color(0.34, 0.5, 0.24), "amount": 5, "speed": 0.45, "size": 0.16},
	"mountain": {"color": Color(0.58, 0.56, 0.54), "amount": 5, "speed": 0.7, "size": 0.14},
	"sand": {"color": Color(0.86, 0.77, 0.55), "amount": 8, "speed": 0.6, "size": 0.18},
	"snow": {"color": Color(0.95, 0.97, 1.0), "amount": 8, "speed": 0.5, "size": 0.16},
	"water": {"color": Color(0.85, 0.93, 1.0), "amount": 7, "speed": 0.8, "size": 0.14},
	"ocean": {"color": Color(0.85, 0.93, 1.0), "amount": 7, "speed": 0.8, "size": 0.14},
}


func _ready() -> void:
	# the puff itself is small (scale is applied on top of this size) with a soft round edge
	_mesh = QuadMesh.new()
	_mesh.size = Vector2(PUFF, PUFF)
	var soft := GradientTexture2D.new()
	soft.width = 32
	soft.height = 32
	soft.fill = GradientTexture2D.FILL_RADIAL
	soft.fill_from = Vector2(0.5, 0.5)
	soft.fill_to = Vector2(0.5, 0.0)
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 1))
	g.set_color(1, Color(1, 1, 1, 0))
	soft.gradient = g
	_material = StandardMaterial3D.new()
	_material.albedo_texture = soft
	_material.vertex_color_use_as_albedo = true
	_material.vertex_color_is_srgb = true
	_material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_material.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	_mesh.material = _material
	for i in POOL_SIZE:
		var p := CPUParticles3D.new()
		p.emitting = false
		p.one_shot = true
		p.explosiveness = 0.9
		p.lifetime = LIFETIME
		p.mesh = _mesh
		p.local_coords = false
		p.direction = Vector3(0, 1, 0)
		p.spread = 70.0
		p.gravity = Vector3(0, -1.6, 0)
		p.damping_min = 1.5
		p.damping_max = 2.5
		p.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
		p.emission_sphere_radius = 0.08
		var fade := Gradient.new()
		fade.set_color(0, Color(1, 1, 1, 0.85))
		fade.set_color(1, Color(1, 1, 1, 0.0))
		p.color_ramp = fade
		var grow := Curve.new()
		grow.add_point(Vector2(0, 0.6))
		grow.add_point(Vector2(1, 1.4))
		p.scale_amount_curve = grow
		add_child(p)
		_pool.append(p)


func _settings() -> Node:
	return get_node("/root/Settings")


## How many bursts may play at once on this quality level
func limit() -> int:
	return mini(_settings().level()["max_fx"], POOL_SIZE)


func live_count() -> int:
	var n := 0
	for p in _pool:
		if p.emitting:
			n += 1
	return n


## A puff of dust (or leaves, pebbles, splashes) at a footstep
func footstep(at: Vector3, terrain: String) -> void:
	var fx: Dictionary = TERRAIN_FX.get(terrain, TERRAIN_FX["field"])
	burst(at, fx["color"], fx["amount"], fx["speed"], fx["size"])


func burst(at: Vector3, color: Color, amount: int, speed: float, size: float) -> void:
	var lim := limit()
	if lim <= 0:
		return
	# take the next slot within the limit; a slot still playing is simply restarted (oldest first)
	var p := _pool[_next % lim]
	_next = (_next + 1) % lim
	p.global_position = at
	p.amount = maxi(1, roundi(amount * float(_settings().level()["particles"])))
	p.color = color
	p.initial_velocity_min = speed * 0.6
	p.initial_velocity_max = speed
	p.scale_amount_min = size / PUFF * 0.7
	p.scale_amount_max = size / PUFF
	p.restart()
	p.emitting = true
