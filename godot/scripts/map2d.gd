class_name GameMap2D
extends Node2D
## The map seen from above, flat 2D: one square per tile, drawn with simple shapes in _draw().
## Same input as before (StateView.to_map: tiles, cities, players), same tile coordinates.
## Terrain, forests, mountains, roads, resources, buildings, towns, walls, names, borders, clouds
## over unexplored land and a darker shade over land nobody of ours sees now.

const T := 64.0 ## tile size in pixels

const TERRAIN := {
	"field": Color("a5cf5e"),
	"forest": Color("8fbf55"),
	"mountain": Color("b9ad97"),
	"water": Color("63b4e6"),
	"ocean": Color("3f92d6"),
	"fog": Color("e9edf1"),
}

var grid: TileGrid
var data: Dictionary
var tiles: Array = [] ## tile dictionaries, index = y * width + x
var players := {} ## id -> player dictionary
var _font: Font
var _sprites := {}
var _city_tex := {} ## "seljuk_capital_07" -> Texture2D, or null when there is no picture


## Nations with their own town pictures (scripts/make-city-art.py), level 1..CITY_ART_LEVELS
const CITY_ART_LEVELS := 12
const CITY_ART_W := 1.45 ## a town's full ground, in tiles
const CITY_ART_TILE_PX := 224.0 ## in every picture one full town ground is this many pixels wide; the tile centre is the picture centre


func _ready() -> void:
	_font = UiKit.font("Commissioner_700Bold")
	for k in ["hunter", "lumber", "quarry", "goldmine", "deer", "bush"]:
		var p := "res://art/map/%s.png" % k
		if ResourceLoader.exists(p):
			_sprites[k] = load(p)


func load_data(d: Dictionary) -> void:
	data = d
	grid = TileGrid.new(int(d.width), int(d.height))
	tiles.resize(grid.width * grid.height)
	for t in d.tiles:
		tiles[grid.index(Vector2i(int(t.x), int(t.y)))] = t
	players.clear()
	for p in d.players:
		players[p.id] = p
	queue_redraw()


## Tile centre in pixels
func to_px(c: Vector2i) -> Vector2:
	return Vector2((c.x + 0.5) * T, (c.y + 0.5) * T)


## The tile under a point (may be out of the map)
func tile_at(p: Vector2) -> Vector2i:
	return Vector2i(floori(p.x / T), floori(p.y / T))


func world_rect() -> Rect2:
	return Rect2(Vector2.ZERO, Vector2(grid.width, grid.height) * T)


func terrain_at(c: Vector2i) -> String:
	if grid == null or not grid.in_bounds(c):
		return "ocean"
	return tiles[grid.index(c)].terrain


static func _h(v: Variant) -> int:
	return absi(hash(v))


func _owner_color(owner: Variant) -> Color:
	if owner == null or not players.has(owner):
		return Color(0, 0, 0, 0)
	return Color(players[owner].color)


func _tile(c: Vector2i) -> Dictionary:
	return tiles[grid.index(c)] if grid.in_bounds(c) else {}


# ---------- drawing ----------


func _draw() -> void:
	if grid == null:
		return
	draw_rect(world_rect().grow(T * 6), TERRAIN.ocean)
	for t in tiles:
		_ground(t)
	for t in tiles:
		_borders(t)
	for t in tiles:
		if t.terrain == "fog":
			continue
		var c := Vector2i(int(t.x), int(t.y))
		var o := to_px(c) - Vector2(T, T) * 0.5
		if t.get("road", false) and not t.get("city"):
			_road(c)
		var b = t.get("building")
		if b != null:
			_building(b, o, int(t.get("links", 0)))
		elif t.get("resource") != null and not t.get("city"):
			_resource(String(t.resource), o)
		if t.get("intel", false):
			_eye(o)
	# lower towns last: their pictures stand over the tile above
	var towns: Array = data.get("cities", []).duplicate()
	towns.sort_custom(func(a, b): return int(a.y) < int(b.y))
	for city in towns:
		_town(city)
	for t in tiles:
		if t.terrain == "fog":
			_cloud(Vector2i(int(t.x), int(t.y)))
		elif t.get("dim", false):
			draw_rect(Rect2(to_px(Vector2i(int(t.x), int(t.y))) - Vector2(T, T) * 0.5, Vector2(T, T)), Color(0.05, 0.08, 0.15, 0.3))
	for city in data.get("cities", []):
		_label(city)


func _ground(t: Dictionary) -> void:
	var c := Vector2i(int(t.x), int(t.y))
	var r := Rect2(to_px(c) - Vector2(T, T) * 0.5, Vector2(T, T))
	var col: Color = TERRAIN.get(t.terrain, TERRAIN.field)
	if t.terrain == "fog":
		draw_rect(r, col)
		return
	col = col.lerp(Color.WHITE, ((_h(c * 3) % 9) - 4) * 0.008)
	var own := _owner_color(t.get("owner"))
	if own.a > 0.0:
		col = col.lerp(own, 0.2)
	draw_rect(r, col)
	var o := r.position
	match String(t.terrain):
		"forest":
			for p in [Vector2(0.28, 0.42), Vector2(0.7, 0.34), Vector2(0.5, 0.76)]:
				_pine(o + p * T, 0.85 + (_h(c + Vector2i(int(p.x * 10), 1)) % 4) * 0.08)
		"mountain":
			_mountain(o, t.get("resource") == "gold")
		"water", "ocean":
			var w := Color(1, 1, 1, 0.22)
			var y := o.y + T * (0.35 + (_h(c) % 3) * 0.12)
			draw_line(Vector2(o.x + T * 0.2, y), Vector2(o.x + T * 0.42, y), w, 2.0)
			draw_line(Vector2(o.x + T * 0.55, y + T * 0.22), Vector2(o.x + T * 0.78, y + T * 0.22), w, 2.0)


func _pine(at: Vector2, s: float) -> void:
	var h := T * 0.34 * s
	var w := T * 0.17 * s
	draw_rect(Rect2(at + Vector2(-2, h * 0.35), Vector2(4, h * 0.25)), Color("6d4c30"))
	draw_colored_polygon(PackedVector2Array([at + Vector2(0, -h * 0.65), at + Vector2(w, h * 0.38), at + Vector2(-w, h * 0.38)]), Color("3f7a34"))


func _mountain(o: Vector2, gold: bool) -> void:
	var a := o + Vector2(T * 0.5, T * 0.14)
	var l := o + Vector2(T * 0.1, T * 0.86)
	var r := o + Vector2(T * 0.9, T * 0.86)
	draw_colored_polygon(PackedVector2Array([a, r, l]), Color("8d8578"))
	draw_colored_polygon(PackedVector2Array([a, r, o + Vector2(T * 0.5, T * 0.86)]), Color("7a7266"))
	draw_colored_polygon(PackedVector2Array([a, a.lerp(r, 0.3), a.lerp(o + Vector2(T * 0.5, T * 0.86), 0.25), a.lerp(l, 0.3)]), Color("f4f6f8"))
	if gold:
		for p in [Vector2(0.32, 0.72), Vector2(0.62, 0.66)]:
			draw_circle(o + p * T, T * 0.06, Color("f7c948"))


## A line along each edge where the land of one player meets someone else's
func _borders(t: Dictionary) -> void:
	var own = t.get("owner")
	if own == null or t.terrain == "fog":
		return
	var c := Vector2i(int(t.x), int(t.y))
	var col := _owner_color(own)
	var o := to_px(c) - Vector2(T, T) * 0.5
	var w := 3.0
	for d in [Vector2i(0, -1), Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0)]:
		var n := _tile(c + d)
		if not n.is_empty() and n.get("owner") == own:
			continue
		match d:
			Vector2i(0, -1):
				draw_rect(Rect2(o, Vector2(T, w)), col)
			Vector2i(1, 0):
				draw_rect(Rect2(o + Vector2(T - w, 0), Vector2(w, T)), col)
			Vector2i(0, 1):
				draw_rect(Rect2(o + Vector2(0, T - w), Vector2(T, w)), col)
			Vector2i(-1, 0):
				draw_rect(Rect2(o, Vector2(w, T)), col)


func _road(c: Vector2i) -> void:
	var col := Color("c7a46d")
	var p := to_px(c)
	draw_circle(p, T * 0.1, col)
	for n in grid.neighbors(c):
		var nt := _tile(n)
		if nt.get("road", false) or nt.get("city"):
			draw_line(p, p.lerp(to_px(n), 0.5), col, T * 0.16)


func _eye(o: Vector2) -> void:
	var p := o + Vector2(T * 0.8, T * 0.2)
	draw_circle(p, T * 0.11, Color("f3ead8"))
	draw_circle(p, T * 0.05, Color("5b2c6f"))


func _sprite(key: String, rect: Rect2) -> bool:
	if not _sprites.has(key):
		return false
	# keep the picture's shape, centred in the box
	var tex: Texture2D = _sprites[key]
	var k := minf(rect.size.x / tex.get_width(), rect.size.y / tex.get_height())
	var sz := Vector2(tex.get_width(), tex.get_height()) * k
	draw_texture_rect(tex, Rect2(rect.position + (rect.size - sz) * 0.5, sz), false)
	return true


func _building(b: Dictionary, o: Vector2, links: int) -> void:
	var lv: int = clampi(int(b.get("level", 1)), 1, 3)
	var grow: bool = b.get("grow", false)
	var a := 0.55 if grow else 1.0
	var big := Rect2(o + Vector2(T, T) * 0.12, Vector2(T, T) * 0.76)
	match String(b.type):
		"farm":
			var field := Color("8d6e4a") if grow else (Color("f0cc5a") if lv == 3 else Color("e9c46a"))
			var s := T * (0.5 + lv * 0.1)
			var r := Rect2(o + (Vector2(T, T) - Vector2(s, s)) * 0.5, Vector2(s, s))
			draw_rect(r, field)
			for i in 4:
				var y := r.position.y + r.size.y * (i + 0.5) / 4.0
				draw_line(Vector2(r.position.x + 3, y), Vector2(r.end.x - 3, y), field.darkened(0.2), 2.0)
			for i in lv:
				draw_circle(o + Vector2(T * (0.25 + i * 0.25), T * 0.84), T * 0.07, Color("d9a93a"))
		"gatherer":
			if not _sprite("bush", big):
				for i in lv + 1:
					var p := o + Vector2(T * (0.25 + i * 0.17), T * (0.4 + (i % 2) * 0.22))
					draw_circle(p, T * 0.13, Color("3f8a3a"))
					draw_circle(p + Vector2(3, 3), T * 0.04, Color("d84a3a"))
		"hunter", "lumber", "quarry", "goldmine":
			if not _sprite(String(b.type), big):
				draw_rect(big, Color("8a5a36"))
		"fishery":
			draw_rect(Rect2(o + Vector2(T * 0.2, T * 0.3), Vector2(T * 0.12, T * 0.5)), Color("8a6234"))
			for i in (2 if lv == 3 else 1):
				var p := o + Vector2(T * 0.62, T * (0.35 + i * 0.3))
				draw_colored_polygon(PackedVector2Array([p + Vector2(-12, 0), p + Vector2(12, 0), p + Vector2(8, 7), p + Vector2(-8, 7)]), Color("a1785a"))
				draw_colored_polygon(PackedVector2Array([p + Vector2(0, -16), p + Vector2(9, -2), p + Vector2(0, -2)]), Color("f6efe2"))
		"port":
			draw_rect(Rect2(o + Vector2(T * 0.18, T * 0.3), Vector2(T * 0.64, T * 0.42)), Color("a1785a"))
			for i in lv:
				draw_rect(Rect2(o + Vector2(T * (0.26 + i * 0.18), T * 0.4), Vector2(T * 0.13, T * 0.13)), Color("c68b4a"))
		"market":
			var stage := 1 + mini(2, links)
			var awn := [Color("c0392b"), Color("2a9d8f"), Color("e9b949")]
			for i in stage + 1:
				var p := o + Vector2(T * (0.2 + i * 0.2), T * (0.42 + (i % 2) * 0.2))
				draw_rect(Rect2(p - Vector2(8, 2), Vector2(16, 12)), Color("a1785a"))
				draw_rect(Rect2(p - Vector2(10, 6), Vector2(20, 5)), awn[i % 3])
	if grow:
		draw_rect(big, Color(1, 1, 1, 1.0 - a))
	# the level, in the corner
	if lv > 1:
		_badge(o + Vector2(T * 0.84, T * 0.16), str(lv), Color("3b2a1e"))


func _badge(at: Vector2, text: String, bg: Color) -> void:
	draw_circle(at, T * 0.12, bg)
	var sz := _font.get_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, -1, 15)
	draw_string(_font, at + Vector2(-sz.x * 0.5, 5), text, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color.WHITE)


func _resource(r: String, o: Vector2) -> void:
	match r:
		"fruit":
			if not _sprite("bush", Rect2(o + Vector2(T * 0.08, T * 0.4), Vector2(T, T) * 0.45)):
				draw_circle(o + Vector2(T * 0.3, T * 0.65), T * 0.14, Color("3f8a3a"))
				draw_circle(o + Vector2(T * 0.34, T * 0.7), T * 0.04, Color("d84a3a"))
		"animal":
			if not _sprite("deer", Rect2(o + Vector2(T * 0.48, T * 0.42), Vector2(T, T) * 0.45)):
				draw_rect(Rect2(o + Vector2(T * 0.6, T * 0.6), Vector2(T * 0.24, T * 0.1)), Color("8a5a36"))
		"fish":
			var p := o + Vector2(T * 0.55, T * 0.55)
			draw_colored_polygon(PackedVector2Array([p + Vector2(-12, 0), p + Vector2(0, -6), p + Vector2(8, 0), p + Vector2(0, 6)]), Color("e6f4fb"))
			draw_colored_polygon(PackedVector2Array([p + Vector2(8, 0), p + Vector2(15, -6), p + Vector2(15, 6)]), Color("e6f4fb"))
		"pearl":
			draw_circle(o + Vector2(T * 0.5, T * 0.55), T * 0.09, Color("fbf3e6"))
			draw_arc(o + Vector2(T * 0.5, T * 0.55), T * 0.15, PI * 1.1, PI * 1.9, 10, Color("d7c7a8"), 3.0)


## The town picture of the owner's nation for this level, or null when that nation has none
func _city_picture(city: Dictionary) -> Texture2D:
	var owner = city.get("owner")
	if owner == null or not players.has(owner):
		return null
	var lvl := clampi(int(city.get("level", 1)), 1, CITY_ART_LEVELS)
	var key := "%s_%s_%02d" % [players[owner].get("civ", ""), "capital" if city.get("capital", false) else "city", lvl]
	if not _city_tex.has(key):
		var p := "res://art/map/city/%s.png" % key
		_city_tex[key] = load(p) if ResourceLoader.exists(p) else null
	return _city_tex[key]


## A town: the nation's own picture when there is one, else houses around a keep with
## owner-coloured roofs; walls when it has them
func _town(city: Dictionary) -> void:
	var c := Vector2i(int(city.x), int(city.y))
	var o := to_px(c) - Vector2(T, T) * 0.5
	var own := _owner_color(city.get("owner"))
	var roof := own if own.a > 0.0 else Color("b8a58a")
	var lvl := int(city.get("level", 1))
	if city.get("walls", false):
		draw_rect(Rect2(o + Vector2(3, 3), Vector2(T - 6, T - 6)), Color("9e9e9e"), false, 5.0)
	var pic := _city_picture(city)
	if pic != null:
		var sz := Vector2(pic.get_width(), pic.get_height()) * (T * CITY_ART_W / CITY_ART_TILE_PX)
		draw_texture_rect(pic, Rect2(to_px(c) + Vector2(0, T * 0.04) - sz * 0.5, sz), false)
		return
	var spots := [Vector2(0.27, 0.3), Vector2(0.73, 0.3), Vector2(0.27, 0.68), Vector2(0.73, 0.68)]
	var houses := mini(4, lvl + 1)
	for i in houses:
		_house(o + spots[i] * T, 1.0, roof)
	if city.get("capital", false) or lvl >= 3:
		_house(o + Vector2(0.5, 0.48) * T, 1.6 if city.get("capital", false) else 1.3, roof)


func _house(at: Vector2, s: float, roof: Color) -> void:
	var w := T * 0.2 * s
	draw_rect(Rect2(at - Vector2(w * 0.5, 0), Vector2(w, w * 0.75)), Color("efe3c8"))
	draw_rect(Rect2(at - Vector2(w * 0.5, 0), Vector2(w, w * 0.75)), Color("7a6a55"), false, 1.0)
	draw_colored_polygon(PackedVector2Array([at + Vector2(-w * 0.65, 0), at + Vector2(0, -w * 0.6), at + Vector2(w * 0.65, 0)]), roof)


func _label(city: Dictionary) -> void:
	var c := Vector2i(int(city.x), int(city.y))
	var lvl := "" if city.get("owner") == null else "  %d" % int(city.level)
	var text := ("★ " if city.get("capital", false) else "") + String(city.name) + lvl
	var size := 17
	var sz := _font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, size)
	var at := to_px(c) + Vector2(-sz.x * 0.5, T * 0.5 + 4)
	var own := _owner_color(city.get("owner"))
	var bg := own.darkened(0.35) if own.a > 0 else Color("4a3b2a")
	bg.a = 0.85
	draw_rect(Rect2(at + Vector2(-5, 0), Vector2(sz.x + 10, sz.y + 2)), bg)
	draw_string(_font, at + Vector2(0, sz.y - 4), text, HORIZONTAL_ALIGNMENT_LEFT, -1, size, Color("f3e9d2"))


## Unexplored land: soft white puffs that spill a little over the edges
func _cloud(c: Vector2i) -> void:
	var p := to_px(c)
	var k := _h(c)
	var col := Color("f4f6f8")
	draw_circle(p + Vector2(-T * 0.18, -T * 0.08 + (k % 5)), T * 0.34, col)
	draw_circle(p + Vector2(T * 0.2, T * 0.04), T * 0.36, col)
	draw_circle(p + Vector2(0, T * 0.2), T * 0.3, Color("e3e8ec"))
