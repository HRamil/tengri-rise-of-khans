class_name GameMap2D
extends Node2D
## The map as on the phone (src/components/IsoMap.tsx): diamond tiles seen from an angle, land as low
## blocks, the phone's own pictures for forests, mountains, animals, buildings and towns (MapArt).
## Same input as before (StateView.to_map: tiles, cities, players), same tile coordinates.
## Back to front: each tile's block, roads, the shade over land we don't see now, then its decoration
## or town; then borders and spy eyes. Town names and flames are on a layer over the units.

const TW := MapArt.TW
const TH := MapArt.TH
const T := TH ## a tile's height on screen (for things placed "a tile above")

const TERRAIN := {
	"field": Color("a5cf5e"),
	"forest": Color("8fbf55"),
	"mountain": Color("b9ad97"),
	"water": Color("5cb8e8"),
	"ocean": Color("2c6fae"),
}
const SEA := Color("2c6fae") ## around the map (the phone's map background)
const TOP := {
	"field": Color("a5cf5e"),
	"forest": Color("8fbf55"),
	"mountain": Color("b9ad97"),
	"water": Color("5cb8e8"),
	"ocean": Color("3f92d6"),
}

## Nations with their own town pictures (scripts/make-city-art.py), level 1..CITY_ART_LEVELS
const CITY_ART_LEVELS := 12
const CITY_ART_SCALE := 0.46 ## picture pixels -> board pixels

var grid: TileGrid
var data: Dictionary
var tiles: Array = [] ## tile dictionaries, index = y * width + x
var players := {} ## id -> player dictionary
var cities := {} ## "x,y" -> city dictionary
var linked := {} ## city id -> linked to its capital by road
var labels: Node2D
var _order: Array = []
var _city_tex := {}


func _ready() -> void:
	material = MapArt.material()
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	labels = MapLabels.new(self)
	add_child(labels)


func load_data(d: Dictionary) -> void:
	data = d
	var size_changed := grid == null or grid.width != int(d.width) or grid.height != int(d.height)
	grid = TileGrid.new(int(d.width), int(d.height))
	tiles.resize(grid.width * grid.height)
	for t in d.tiles:
		tiles[grid.index(Vector2i(int(t.x), int(t.y)))] = t
	players.clear()
	for p in d.players:
		players[p.id] = p
	cities.clear()
	for c in d.get("cities", []):
		cities["%d,%d" % [int(c.x), int(c.y)]] = c
	linked = _capital_links()
	if size_changed:
		# back to front: rows of x+y, left to right inside a row
		_order = []
		for s in grid.width + grid.height - 1:
			for x in grid.width:
				var y := s - x
				if y >= 0 and y < grid.height:
					_order.append(y * grid.width + x)
	queue_redraw()
	if labels != null:
		labels.queue_redraw()


## Tile centre, in board pixels
func to_px(c: Vector2i) -> Vector2:
	var h := grid.height if grid != null else 1
	return Vector2((c.x - c.y + h - 1) * TW * 0.5 + TW * 0.5, (c.x + c.y) * TH * 0.5 + MapArt.PAD + TH * 0.5)


## The tile under a point (may be out of the map)
func tile_at(p: Vector2) -> Vector2i:
	var h := grid.height if grid != null else 1
	var a := (p.x - (h - 1) * TW * 0.5 - TW * 0.5) / (TW * 0.5)
	var b := (p.y - MapArt.PAD - TH * 0.5) / (TH * 0.5)
	return Vector2i(roundi((a + b) * 0.5), roundi((b - a) * 0.5))


func world_rect() -> Rect2:
	var n := grid.width + grid.height
	return Rect2(Vector2.ZERO, Vector2(n * TW * 0.5, n * TH * 0.5 + MapArt.PAD + MapArt.DEPTH))


func terrain_at(c: Vector2i) -> String:
	if grid == null or not grid.in_bounds(c):
		return "ocean"
	return tiles[grid.index(c)].terrain


func _owner_color(owner: Variant) -> Color:
	if owner == null or not players.has(owner):
		return Color(0, 0, 0, 0)
	return Color(players[owner].color)


func _tile(c: Vector2i) -> Dictionary:
	return tiles[grid.index(c)] if grid.in_bounds(c) else {}


static func diamond(c: Vector2, inset := 0.0) -> PackedVector2Array:
	var hw := TW * 0.5 - inset
	var hh := TH * 0.5 - inset * 0.5
	return PackedVector2Array([c + Vector2(0, -hh), c + Vector2(hw, 0), c + Vector2(0, hh), c + Vector2(-hw, 0)])


## Cities joined to their capital by road (the chain mark on the name plate)
func _capital_links() -> Dictionary:
	var out := {}
	for k in cities:
		var cap: Dictionary = cities[k]
		if not cap.get("capital", false) or cap.get("owner") == null:
			continue
		var start := Vector2i(int(cap.x), int(cap.y))
		var seen := {start: true}
		var q: Array[Vector2i] = [start]
		var qi := 0
		while qi < q.size():
			var c := q[qi]
			qi += 1
			var here = cities.get("%d,%d" % [c.x, c.y])
			if here != null and here.id != cap.id:
				out[here.id] = true
			for n in grid.neighbors(c):
				if seen.has(n):
					continue
				var t := _tile(n)
				if t.is_empty() or t.get("owner") != cap.owner or not (t.get("road", false) or t.get("city")):
					continue
				seen[n] = true
				q.append(n)
	return out


# ----------- drawing -----------


func _draw() -> void:
	if grid == null:
		return
	var r := world_rect()
	draw_rect(r.grow(TW * 40), SEA)
	for i in _order:
		_cell(tiles[i])
	for t in tiles:
		_borders(t)
	for t in tiles:
		if t.get("intel", false) and t.terrain != "fog":
			_eye(to_px(Vector2i(int(t.x), int(t.y))))


func _cell(t: Dictionary) -> void:
	var c := Vector2i(int(t.x), int(t.y))
	var p := to_px(c)
	if t.terrain == "fog":
		_cloud(p)
		return
	_block(t, p)
	if t.get("road", false) and t.terrain == "water":
		_bridge(c, p)
	elif (t.get("road", false) or t.get("city")) and t.terrain != "water" and t.terrain != "ocean":
		for d in [Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0), Vector2i(0, -1)]:
			var n := _tile(c + d)
			if n.is_empty() or n.terrain == "fog" or not (n.get("road", false) or n.get("city")) or not (t.get("road", false) or n.get("road", false)):
				continue
			var m := (p + to_px(c + d)) * 0.5
			draw_line(p, m, Color("c7a46d"), 6.0, true)
			draw_circle(p, 3.0, Color("c7a46d"))
			draw_circle(m, 3.0, Color("c7a46d"))
	if t.get("dim", false):
		draw_colored_polygon(diamond(p), Color(0.078, 0.059, 0.039, 0.28))
	var city = cities.get("%d,%d" % [c.x, c.y])
	if city != null:
		_town(city, p)
	else:
		_decor(t, p)


## Wooden bridge drawn across a shallow water tile that has `road = true`
func _bridge(c: Vector2i, p: Vector2) -> void:
	var dirs: Array[Vector2i] = []
	for d in [Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0), Vector2i(0, -1)]:
		var n := _tile(c + d)
		if n.is_empty() or n.terrain == "fog":
			continue
		var is_land_n: bool = n.terrain != "water" and n.terrain != "ocean"
		if is_land_n or n.get("road", false) or n.get("city"):
			dirs.append(d)
	if dirs.is_empty():
		dirs = [Vector2i(1, 0), Vector2i(-1, 0)]
	var deck_col := Color("a8713c")
	var plank_col := Color("d4a36a")
	var rail_col := Color("5c381a")
	var shadow_col := Color(0.08, 0.22, 0.36, 0.45)
	for d in dirs:
		var m := (p + to_px(c + d)) * 0.5
		var seg := m - p
		var perp := Vector2(-seg.y, seg.x).normalized() * 4.5
		# shadow on water
		draw_line(p + Vector2(0, 6), m + Vector2(0, 6), shadow_col, 11.0, true)
		# support pilings
		draw_line(m, m + Vector2(0, 6), rail_col, 2.5, true)
		# wooden deck
		draw_line(p, m, deck_col, 9.0, true)
		draw_line(p, m, plank_col, 5.0, true)
		# side rails
		draw_line(p + perp + Vector2(0, -2), m + perp + Vector2(0, -2), rail_col, 2.0, true)
		draw_line(p - perp + Vector2(0, -2), m - perp + Vector2(0, -2), rail_col, 2.0, true)
	draw_circle(p, 5.0, deck_col)
	draw_circle(p, 2.8, plank_col)


## The ground: water is a flat diamond a little lower; land a block with two soil sides
func _block(t: Dictionary, p: Vector2) -> void:
	var land: bool = t.terrain != "water" and t.terrain != "ocean"
	var top: Color = TOP.get(t.terrain, TOP.field)
	var own := _owner_color(t.get("owner"))
	if own.a > 0.0 and land:
		top = top.lerp(own, 0.16)
	if not land:
		var q := p + Vector2(0, 4)
		draw_colored_polygon(diamond(q), top)
		if t.terrain == "water":
			_wave(q + Vector2(-14, 2), 8.0, -3.0, MapArt.tint(top, 0.35), 1.4)
			_wave(q + Vector2(-6, 2), 8.0, -3.0, MapArt.tint(top, 0.35), 1.4)
		else:
			_wave(q + Vector2(-6, -4), 6.0, -2.0, MapArt.tint(top, 0.25), 1.2)
		return
	var soil := Color("8a7d69") if t.terrain == "mountain" else Color("9a6b3f")
	var hw := TW * 0.5
	var hh := TH * 0.5
	var dp := MapArt.DEPTH
	draw_colored_polygon(PackedVector2Array([p + Vector2(-hw, 0), p + Vector2(0, hh), p + Vector2(0, hh + dp), p + Vector2(-hw, dp)]), MapArt.shade(soil, 0.05))
	draw_colored_polygon(PackedVector2Array([p + Vector2(0, hh), p + Vector2(hw, 0), p + Vector2(hw, dp), p + Vector2(0, hh + dp)]), MapArt.shade(soil, 0.25))
	draw_colored_polygon(diamond(p), top)
	draw_polyline(PackedVector2Array([p + Vector2(-hw, 0), p + Vector2(0, -hh), p + Vector2(hw, 0)]), MapArt.tint(top, 0.25), 1.0, true)


## A small arc of a wave (the phone's "q4 -3 8 0")
func _wave(from: Vector2, w: float, lift: float, col: Color, width: float) -> void:
	var pts := PackedVector2Array()
	for i in 7:
		var k := i / 6.0
		pts.append(from + Vector2(w * k, lift * 4.0 * k * (1.0 - k) * 0.5))
	draw_polyline(pts, col, width, true)


func _decor(t: Dictionary, p: Vector2) -> void:
	var b = t.get("building")
	var bt: String = String(b.type) if b != null else ""
	var res = t.get("resource")
	if t.terrain == "forest":
		MapArt.piece(self, "forest_lumber" if bt == "lumber" else "forest", p)
	if t.terrain == "mountain":
		MapArt.piece(self, "mountain_gold" if res == "gold" else "mountain", p)
	if res == "fruit" and b == null:
		MapArt.piece(self, "fruit", p)
	elif res == "fruit" and bt != "farm" and bt != "gatherer":
		MapArt.piece(self, "fruit_small", p)
	if res == "animal" and b == null:
		MapArt.piece(self, "animal", p)
	if res == "fish" and b == null:
		MapArt.piece(self, "fish", p)
	if res == "pearl":
		MapArt.piece(self, "pearl", p)
	if b == null or bt in ["road", "walls"]:
		return
	var lv := clampi(int(b.get("level", 1)), 1, 3)
	if bt == "market":
		lv = 1 + mini(2, int(t.get("links", 0)))
	if bt == "port":
		lv = 1
	var key := "b_%s_%d%s" % [bt, lv, "_grow" if bt == "farm" and b.get("grow", false) else ""]
	MapArt.piece(self, key, p)
	# an empty workplace of mine: dashed frame and "worker wanted"
	if not b.get("worked", true) and t.get("mine", false) and not bt in ["port", "market"]:
		MapArt.piece(self, "idle", p)


## The town picture of the owner's nation for this level, or null when that nation has none
func _city_picture(city: Dictionary) -> Texture2D:
	var owner = city.get("owner")
	if owner == null or not players.has(owner):
		return null
	var lvl := clampi(int(city.get("level", 1)), 1, CITY_ART_LEVELS)
	var key := "%s_%s_%02d" % [players[owner].get("civ", ""), "capital" if city.get("capital", false) else "city", lvl]
	if not _city_tex.has(key):
		var path := "res://art/map/city/%s.png" % key
		_city_tex[key] = load(path) if ResourceLoader.exists(path) else null
	return _city_tex[key]


func _town(city: Dictionary, p: Vector2) -> void:
	if city.get("owner") == null:
		MapArt.piece(self, "village", p)
		return
	var walls: bool = city.get("walls", false)
	var pic := _city_picture(city)
	if pic != null:
		if walls:
			draw_polyline(_closed(diamond(p + Vector2(0, 2), 8)), Color("9e9e9e"), 5.0, true)
			draw_polyline(_closed(diamond(p, 8)), Color("cfcfcf"), 3.0, true)
		var sz := Vector2(pic.get_width(), pic.get_height()) * CITY_ART_SCALE
		draw_texture_rect(pic, Rect2(p - sz * 0.5 - Vector2(0, sz.y * 0.12), sz), false)
		return
	var lvl := clampi(int(city.get("level", 1)), 1, 4)
	var key := "town_%d%s%s" % [lvl, "_cap" if city.get("capital", false) else "", "_walls" if walls else ""]
	MapArt.team(self, key, p, _owner_color(city.owner))


static func _closed(pts: PackedVector2Array) -> PackedVector2Array:
	pts.append(pts[0])
	return pts


## A line along each edge where the owner changes
func _borders(t: Dictionary) -> void:
	var own = t.get("owner")
	if own == null or t.terrain == "fog":
		return
	var c := Vector2i(int(t.x), int(t.y))
	var p := to_px(c)
	var col := MapArt.shade(_owner_color(own), 0.1)
	col.a = 0.9
	var hw := TW * 0.5
	var hh := TH * 0.5
	var sides := [
		[Vector2i(0, -1), p + Vector2(0, -hh), p + Vector2(hw, 0)],
		[Vector2i(1, 0), p + Vector2(hw, 0), p + Vector2(0, hh)],
		[Vector2i(0, 1), p + Vector2(0, hh), p + Vector2(-hw, 0)],
		[Vector2i(-1, 0), p + Vector2(-hw, 0), p + Vector2(0, -hh)],
	]
	for s in sides:
		var n := _tile(c + s[0])
		if not n.is_empty() and n.get("owner") == own:
			continue
		draw_line(s[1], s[2], col, 3.0, true)
		draw_circle(s[1], 1.5, col)
		draw_circle(s[2], 1.5, col)


func _eye(p: Vector2) -> void:
	var pts := PackedVector2Array()
	for i in 20:
		var a := TAU * i / 20.0
		pts.append(p + Vector2(cos(a) * 5.0, sin(a) * 2.8 - 2.0))
	draw_colored_polygon(pts, Color(0.953, 0.918, 0.847, 0.75))
	draw_polyline(_closed(pts.duplicate()), Color(0.357, 0.173, 0.435, 0.75), 0.8, true)
	draw_circle(p + Vector2(0, -2), 1.5, Color(0.357, 0.173, 0.435, 0.75))


## Unexplored land: a pale diamond with three puffs
func _cloud(p: Vector2) -> void:
	draw_colored_polygon(diamond(p + Vector2(0, -2)), Color("f4f1ea"))
	draw_circle(p + Vector2(-14, -2), 10.0, Color("fbfaf6"))
	draw_circle(p + Vector2(2, -8), 13.0, Color("ffffff"))
	draw_circle(p + Vector2(16, -1), 9.0, Color("f8f6f0"))