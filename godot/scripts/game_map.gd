class_name GameMap
extends Node3D
## Draws a map exported by the TypeScript engine (scripts/export-map.ts) as low-poly 3D tiles.
## Every kind of object is ONE MultiMeshInstance3D (all tiles, all trees, all peaks…), so even a
## 32×32 map costs only a handful of draw calls. Towns are simple placeholders until the
## designer's models arrive.

var grid: TileGrid
var data: Dictionary
var tiles: Array = [] ## tile dictionaries, index = y * width + x
var heights: PackedFloat32Array ## top of each tile
var players := {} ## id -> player dictionary

## Height of the tile top, and its colour
const TERRAIN := {
	"field": {"h": 0.22, "color": Color("8fc25a")},
	"forest": {"h": 0.24, "color": Color("5f9c45")},
	"mountain": {"h": 0.30, "color": Color("9a9282")},
	"water": {"h": -0.04, "color": Color("63b4e6")},
	"ocean": {"h": -0.12, "color": Color("3f8fd2")},
	"fog": {"h": 0.34, "color": Color("e9edf1")}, ## not explored yet: a cloud
}
const PEAK := 0.75 ## how high a mountain rises above its tile
const BLOCK_DEPTH := 1.0


func load_file(path: String) -> bool:
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null:
		push_error("map not found: %s" % path)
		return false
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	if typeof(parsed) != TYPE_DICTIONARY:
		push_error("map is not valid JSON: %s" % path)
		return false
	load_data(parsed)
	return true


func load_data(d: Dictionary) -> void:
	data = d
	grid = TileGrid.new(int(d["width"]), int(d["height"]))
	tiles.resize(grid.width * grid.height)
	heights.resize(tiles.size())
	for t in d["tiles"]:
		var c := Vector2i(int(t["x"]), int(t["y"]))
		var i := grid.index(c)
		tiles[i] = t
		heights[i] = tile_top(c, t["terrain"])
	for p in d["players"]:
		players[p["id"]] = p
	_build()


## Stable, never-negative number from a value (for fixed per-tile variation)
static func _h(v: Variant) -> int:
	return absi(hash(v))


func terrain_at(c: Vector2i) -> String:
	if not grid.in_bounds(c):
		return "ocean"
	return tiles[grid.index(c)]["terrain"]


## A tile's top height, with a small fixed wobble so the land doesn't look flat
func tile_top(c: Vector2i, terrain: String) -> float:
	var base: float = TERRAIN.get(terrain, TERRAIN["field"])["h"]
	if terrain == "water" or terrain == "ocean":
		return base
	return base + (_h(c) % 7) * 0.008


func top_at(c: Vector2i) -> float:
	if not grid.in_bounds(c):
		return TERRAIN["ocean"]["h"]
	return heights[grid.index(c)]


## Highest ground under a world point, mountains included (used to keep the camera out of hills)
func ground_height(p: Vector3) -> float:
	var c := grid.from_world(p)
	var h := top_at(c)
	if terrain_at(c) == "mountain":
		var centre := grid.to_world(c)
		var d := Vector2(p.x - centre.x, p.z - centre.z).length()
		h += PEAK * clampf(1.0 - d / 0.45, 0.0, 1.0)
	return h


func _owner_color(owner: Variant) -> Color:
	if owner == null or not players.has(owner):
		return Color(0, 0, 0, 0)
	return Color(players[owner]["color"])


func _material(unshaded := false) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.vertex_color_use_as_albedo = true
	m.vertex_color_is_srgb = true
	m.roughness = 1.0
	if unshaded:
		m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return m


func _multimesh(mesh: Mesh, count: int, cast_shadow := true) -> MultiMesh:
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = mesh
	mm.instance_count = count
	var node := MultiMeshInstance3D.new()
	node.multimesh = mm
	node.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if cast_shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(node)
	return mm


func _build() -> void:
	for ch in get_children():
		ch.queue_free()

	# --- tile blocks: one box per tile, coloured by terrain and tinted by territory ---
	var box := BoxMesh.new()
	box.size = Vector3(0.98, BLOCK_DEPTH, 0.98)
	box.material = _material()
	var blocks := _multimesh(box, tiles.size(), false)
	var trees := 0
	var peaks := 0
	for i in tiles.size():
		var t: Dictionary = tiles[i]
		var c := Vector2i(int(t["x"]), int(t["y"]))
		var top := heights[i]
		var xf := Transform3D(Basis(), grid.to_world(c, top - BLOCK_DEPTH * 0.5))
		blocks.set_instance_transform(i, xf)
		var col: Color = TERRAIN.get(t["terrain"], TERRAIN["field"])["color"]
		col = col.lerp(Color.WHITE, ((_h(c * 3) % 9) - 4) * 0.006) # gentle variation
		var own := _owner_color(t["owner"])
		if own.a > 0.0:
			col = col.lerp(own, 0.22)
		if t.get("dim", false):
			col = col.darkened(0.28) # explored, but nobody of ours sees it now
		blocks.set_instance_color(i, col)
		if t["terrain"] == "forest":
			trees += 3
		elif t["terrain"] == "mountain":
			peaks += 1

	# --- forests: three low-poly cones per forest tile ---
	var cone := CylinderMesh.new()
	cone.top_radius = 0.0
	cone.bottom_radius = 0.15
	cone.height = 0.46
	cone.radial_segments = 6
	cone.rings = 1
	cone.material = _material()
	var tree_mm := _multimesh(cone, trees)
	var k := 0
	for i in tiles.size():
		var t: Dictionary = tiles[i]
		if t["terrain"] != "forest":
			continue
		var c := Vector2i(int(t["x"]), int(t["y"]))
		var offs := [Vector3(-0.2, 0, -0.15), Vector3(0.2, 0, -0.05), Vector3(-0.02, 0, 0.22)]
		for o in offs:
			var s := 0.85 + (_h(c + Vector2i(k, 1)) % 5) * 0.08
			var b := Basis().scaled(Vector3(s, s, s))
			tree_mm.set_instance_transform(k, Transform3D(b, grid.to_world(c, heights[i] + 0.23 * s) + o))
			tree_mm.set_instance_color(k, Color("3f7a34").lerp(Color("5a9a3e"), (_h(c * 7 + Vector2i(k, 0)) % 10) / 10.0))
			k += 1

	# --- mountains: a faceted peak with a snow cap ---
	var peak := CylinderMesh.new()
	peak.top_radius = 0.0
	peak.bottom_radius = 0.45
	peak.height = PEAK
	peak.radial_segments = 5
	peak.rings = 1
	peak.material = _material()
	var peak_mm := _multimesh(peak, peaks * 2)
	k = 0
	for i in tiles.size():
		var t: Dictionary = tiles[i]
		if t["terrain"] != "mountain":
			continue
		var c := Vector2i(int(t["x"]), int(t["y"]))
		var p := grid.to_world(c, heights[i] + PEAK * 0.5)
		peak_mm.set_instance_transform(k, Transform3D(Basis(Vector3.UP, (_h(c) % 6) * 0.5), p))
		peak_mm.set_instance_color(k, Color("8d8578"))
		k += 1
		var cap := Basis().scaled(Vector3(0.36, 0.36, 0.36))
		peak_mm.set_instance_transform(k, Transform3D(cap, p + Vector3(0, PEAK * 0.32, 0)))
		peak_mm.set_instance_color(k, Color("f4f6f8"))
		k += 1

	# --- towns (placeholders): houses around a tall keep, owner-coloured roofs ---
	_build_towns()
	# --- buildings, roads, resources, walls, town names ---
	MapDecor.new(self).build()


func _build_towns() -> void:
	var cities: Array = data.get("cities", [])
	var house := BoxMesh.new()
	house.size = Vector3(0.18, 0.16, 0.18)
	house.material = _material()
	var roof := CylinderMesh.new()
	roof.top_radius = 0.0
	roof.bottom_radius = 0.16
	roof.height = 0.14
	roof.radial_segments = 4
	roof.rings = 1
	roof.material = _material()
	var walls := 4
	var house_mm := _multimesh(house, cities.size() * (walls + 1))
	var roof_mm := _multimesh(roof, cities.size() * (walls + 1))
	var k := 0
	for city in cities:
		var c := Vector2i(int(city["x"]), int(city["y"]))
		var base := grid.to_world(c, top_at(c))
		var tint := _owner_color(city["owner"])
		var roof_col := tint if tint.a > 0.0 else Color("b8a58a")
		var spots := [Vector3(-0.22, 0, -0.2), Vector3(0.22, 0, -0.18), Vector3(-0.2, 0, 0.22), Vector3(0.21, 0, 0.2), Vector3.ZERO]
		# the town grows with its level: 2 houses at level 1 … 4 at level 3+, a big keep from level 3 or in a capital
		var houses := mini(4, int(city.get("level", 1)) + 1)
		var keep: bool = city["capital"] or int(city.get("level", 1)) >= 3
		for j in spots.size():
			var big := j == spots.size() - 1
			if (big and not keep) or (not big and j >= houses):
				continue
			var s := 1.6 if big and city["capital"] else (1.25 if big else 1.0)
			var b := Basis().scaled(Vector3(s, s * (1.6 if big else 1.0), s))
			var hy := 0.08 * s * (1.6 if big else 1.0)
			house_mm.set_instance_transform(k, Transform3D(b, base + spots[j] + Vector3(0, hy, 0)))
			house_mm.set_instance_color(k, Color("efe3c8"))
			var rb := Basis(Vector3.UP, PI / 4.0).scaled(Vector3(s, s, s))
			roof_mm.set_instance_transform(k, Transform3D(rb, base + spots[j] + Vector3(0, hy * 2.0 + 0.07 * s, 0)))
			roof_mm.set_instance_color(k, roof_col)
			k += 1
	house_mm.visible_instance_count = k
	roof_mm.visible_instance_count = k
