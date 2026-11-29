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
	_draw_unit_flag(str(unit_type), str(civ), color)

func _round_rect(r: Rect2, radius: float, col: Color) -> void:
	var b := StyleBoxFlat.new()
	b.bg_color = col
	b.set_corner_radius_all(int(ceil(radius)))
	b.anti_aliasing = true
	draw_style_box(b, r)


static var _unit_flag_cache := {}


func _load_unit_flag(cid: String) -> Texture2D:
	if cid == "":
		return null
	if not _unit_flag_cache.has(cid):
		var p_png := "res://art/flags/%s.png" % cid
		var p_webp := "res://art/flags/%s.webp" % cid
		if ResourceLoader.exists(p_png):
			_unit_flag_cache[cid] = load(p_png)
		elif ResourceLoader.exists(p_webp):
			_unit_flag_cache[cid] = load(p_webp)
		else:
			_unit_flag_cache[cid] = null
	return _unit_flag_cache[cid]


## Esgerlerde ucbucaq bayraq, Serkerde/Krallarda boyuk bayraq, Gemilerde dor bayragi
func _draw_unit_flag(ut: String, cid: String, fallback_col: Color) -> void:
	var tex := _load_unit_flag(cid)
	var is_leader := (ut == "king" or ut == "commander")
	var is_ship := Rules.is_naval(ut)
	var base_pos := Vector2(10.0, -4.0) if not is_ship else Vector2(2.0, -14.0)
	var pole_h := 32.0 if is_leader else (24.0 if is_ship else 22.0)
	var flag_w := 20.0 if is_leader else (16.0 if is_ship else 13.0)
	var flag_h := 13.0 if is_leader else (10.0 if is_ship else 8.0)
	var top_pos := base_pos + Vector2(0.0, -pole_h)

	# Wooden spear/flagpole with golden finial
	draw_line(base_pos, top_pos, Color("5a391e"), 1.8 if is_leader else 1.4, true)
	draw_circle(top_pos + Vector2(0.0, -1.2), 1.8 if is_leader else 1.3, Color("e6c15a"))

	if is_leader or is_ship:
		# Large rectangular royal banner (king/commander) or ship flag
		var rect := Rect2(top_pos + Vector2(1.0, 0.0), Vector2(flag_w, flag_h))
		if tex != null:
			draw_texture_rect(tex, rect, false)
		else:
			draw_rect(rect, fallback_col)
		var trim := Color("e6c15a") if is_leader else Color(0.15, 0.12, 0.08, 0.55)
		draw_rect(rect, trim, false, 1.1 if is_leader else 0.8)
	else:
		# Triangular pennant for regular soldiers
		var pts := PackedVector2Array([
			top_pos + Vector2(1.0, 0.0),
			top_pos + Vector2(1.0 + flag_w, flag_h * 0.5),
			top_pos + Vector2(1.0, flag_h),
		])
		if tex != null:
			var uvs := PackedVector2Array([Vector2(0.0, 0.0), Vector2(1.0, 0.5), Vector2(0.0, 1.0)])
			draw_polygon(pts, PackedColorArray([Color.WHITE, Color.WHITE, Color.WHITE]), uvs, tex)
		else:
			draw_colored_polygon(pts, fallback_col)
		draw_polyline(PackedVector2Array([pts[0], pts[1], pts[2], pts[0]]), Color(0.15, 0.12, 0.08, 0.55), 0.8, true)
