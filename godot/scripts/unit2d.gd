class_name UnitView2D
extends Node2D
## One unit on the flat map: a round token in the owner's colour with a sign of its kind
## (crown, sword, bow, horse, ship…), health and cargo underneath when it matters.
## Walks tile by tile with a small hop; back to rest on arrival.

signal arrived(unit: UnitView2D)

const STEP_TIME := 0.3 ## seconds per tile
const R := 22.0 ## token radius in pixels

const SIGN := {
	"king": "👑", "commander": "🚩",
	"archer": "🏹", "horseArcher": "🏹", "sakaArcher": "🏹", "longbowman": "🏹", "chukonu": "🏹",
	"rider": "🐎", "boru": "🐎", "keshik": "🐎", "kipchak": "🐎", "cossack": "🐎", "lancer": "🐎", "bargir": "🐎", "ghulam": "🐎",
	"spearman": "🔱", "phalanx": "🔱", "guard": "🔱",
	"catapult": "🪨", "elephant": "🐘",
	"boat": "⛵", "ship": "⛵", "bigShip": "🚢",
	"janissary": "💥", "teppo": "💥", "grenadier": "💥", "conquistador": "💥",
}

var unit_id := ""
var unit_type := ""
var owner_id := ""
var tile := Vector2i.ZERO
var color := Color.GRAY
var map: GameMap2D
var hp_text := ""
var hp_color := Color.WHITE

var _path: Array[Vector2] = []
var _from := Vector2.ZERO
var _t := 0.0
var _font: Font


func setup(id: String, type: String, owner: String, c: Color, at: Vector2i, m: GameMap2D) -> void:
	unit_id = id
	unit_type = type
	owner_id = owner
	color = c
	tile = at
	map = m
	position = map.to_px(at)
	_font = UiKit.font("Commissioner_700Bold")
	z_index = 2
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


func set_status(text: String, col: Color) -> void:
	if text != hp_text or col != hp_color:
		hp_text = text
		hp_color = col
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
	# shadow, token, rim
	draw_circle(Vector2(2, 4), R, Color(0, 0, 0, 0.25))
	draw_circle(Vector2.ZERO, R, color)
	draw_arc(Vector2.ZERO, R, 0, TAU, 32, color.darkened(0.45), 3.0, true)
	if unit_type == "king":
		draw_arc(Vector2.ZERO, R + 3, 0, TAU, 32, UiKit.GOLD, 3.0, true)
	var s: String = SIGN.get(unit_type, "⚔")
	var sz := _font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, 22)
	draw_string(_font, Vector2(-sz.x * 0.5, 8), s, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color.WHITE)
	if hp_text != "":
		var hs := _font.get_string_size(hp_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 15)
		var at := Vector2(-hs.x * 0.5, R + 16)
		draw_rect(Rect2(at + Vector2(-4, -14), Vector2(hs.x + 8, 18)), Color(0, 0, 0, 0.6))
		draw_string(_font, at, hp_text, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, hp_color)
