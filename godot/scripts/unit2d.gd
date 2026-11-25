class_name UnitView2D
extends Node2D
## One unit on the map, drawn as on the phone: the little figure of its kind (MapArt, baked from the
## phone's art) in the owner's colour, with the ruler's face for nations that have one. A health bar
## only when wounded, the ruler's portrait under the king, the number of soldiers a ship carries.
## Walks tile by tile with a small hop; back to rest on arrival.

signal arrived(unit: UnitView2D)

const STEP_TIME := 0.3 ## seconds per tile

var unit_id := ""
var unit_type := ""
var owner_id := ""
var civ := ""
var tile := Vector2i.ZERO
var color := Color.GRAY
var map: GameMap2D
var hp := 1
var max_hp := 1
var cargo := 0

var _path: Array[Vector2] = []
var _from := Vector2.ZERO
var _t := 0.0
var _font: Font


func setup(id: String, type: String, owner: String, c: Color, at: Vector2i, m: GameMap2D, civ_id := "") -> void:
	unit_id = id
	unit_type = type
	owner_id = owner
	civ = civ_id
	color = c
	tile = at
	map = m
	position = map.to_px(at)
	_font = UiKit.font("Commissioner_700Bold")
	material = MapArt.material()
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	queue_redraw()


func is_walking() -> bool:
	return not _path.is_empty()


## Walk along these tiles (the start tile excluded)
func walk(tiles: Array[Vector2i]) -> void:
	_path.clear()
	for c in tiles:
		_path.append(map.to_px(c))
	if tiles.size():
		tile = tiles[-1]
	_from = position
	_t = 0.0


func set_health(now: int, most: int, carried: int) -> void:
	if now != hp or most != max_hp or carried != cargo:
		hp = now
		max_hp = most
		cargo = carried
		queue_redraw()


func _process(delta: float) -> void:
	if _path.is_empty():
		return
	_t += delta / STEP_TIME
	var to: Vector2 = _path[0]
	if _t >= 1.0:
		position = to
		_from = to
		_path.pop_front()
		_t = 0.0
		if _path.is_empty():
			arrived.emit(self)
		return
	# a small hop on every step
	position = _from.lerp(to, _t) + Vector2(0, -sin(_t * PI) * 6.0)


func _draw() -> void:
	MapArt.unit(self, unit_type, civ, Vector2.ZERO, color)
	# the king's portrait badge under him
	if unit_type == "king":
		draw_circle(Vector2(0, 10), 10.0, color)
		draw_circle(Vector2(0, 10), 8.5, Color("fdf6e3"))
		var pic := MapArt.portrait(civ)
		if pic != null:
			MapArt.disc(self, pic, Vector2(0, 10), 8.5, Rect2(0.18, 0.06, 0.64, 0.64))
	# health only on wounded units (the king's bar goes to the right of his badge)
	if hp < max_hp:
		var r := clampf(float(hp) / maxf(1.0, max_hp), 0.0, 1.0)
		var bx := 11.0 if unit_type == "king" else -13.0
		var col := Color("43a047") if r > 0.6 else (Color("fbc02d") if r > 0.3 else Color("e53935"))
		_round_rect(Rect2(bx, 1, 26, 6), 3.0, Color(0, 0, 0, 0.55))
		_round_rect(Rect2(bx + 1, 2, maxf(2.0, 24.0 * r), 4), 2.0, col)
	if cargo > 0:
		var text := "⚔×%d" % cargo
		var k := 3.0
		var w := _font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, int(8 * k)).x / k
		var at := Vector2(-w * 0.5, 12 if unit_type != "king" else 22)
		_round_rect(Rect2(at + Vector2(-3, 0), Vector2(w + 6, 11)), 3.0, MapArt.shade(color, 0.25))
		draw_set_transform(at + Vector2(0, 8.5), 0.0, Vector2(1.0 / k, 1.0 / k))
		draw_string(_font, Vector2.ZERO, text, HORIZONTAL_ALIGNMENT_LEFT, -1, int(8 * k), Color.WHITE)
		draw_set_transform(Vector2.ZERO)


func _round_rect(r: Rect2, radius: float, col: Color) -> void:
	var b := StyleBoxFlat.new()
	b.bg_color = col
	b.set_corner_radius_all(int(ceil(radius)))
	b.anti_aliasing = true
	draw_style_box(b, r)
