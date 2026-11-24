class_name MapDecor
extends RefCounted
## Buildings (by level), roads, resources, walls and town labels on top of the GameMap tiles.
## Placeholders until the 3D artist's models arrive. Every kind of part is batched into one
## MultiMesh (a handful of draw calls for the whole map, even on weak phones).

var map: GameMap
var _parts := {} ## mesh key -> [[Transform3D, Color], ...]
var _meshes := {}


func _init(m: GameMap) -> void:
	map = m


func _mesh(key: String) -> Mesh:
	if _meshes.has(key):
		return _meshes[key]
	var m: Mesh
	match key:
		"box":
			m = BoxMesh.new()
			m.size = Vector3.ONE
		"cone":
			m = CylinderMesh.new()
			m.top_radius = 0.0
			m.bottom_radius = 0.5
			m.height = 1.0
			m.radial_segments = 6
			m.rings = 1
		"pyr":
			m = CylinderMesh.new()
			m.top_radius = 0.0
			m.bottom_radius = 0.5
			m.height = 1.0
			m.radial_segments = 4
			m.rings = 1
		"cyl":
			m = CylinderMesh.new()
			m.top_radius = 0.5
			m.bottom_radius = 0.5
			m.height = 1.0
			m.radial_segments = 8
			m.rings = 1
		"ball":
			m = SphereMesh.new()
			m.radius = 0.5
			m.height = 1.0
			m.radial_segments = 8
			m.rings = 4
	m.surface_set_material(0, map._material())
	_meshes[key] = m
	return m


func _add(key: String, pos: Vector3, size: Vector3, col: Color, rot := 0.0, axis := Vector3.UP) -> void:
	if not _parts.has(key):
		_parts[key] = []
	var b := Basis(axis, rot).scaled(size) if rot != 0.0 else Basis().scaled(size)
	_parts[key].append([Transform3D(b, pos), col])


func build() -> void:
	var data := map.data
	for t in data.tiles:
		if t.terrain == "fog":
			continue
		var c := Vector2i(int(t.x), int(t.y))
		var top := map.top_at(c)
		var o := map.grid.to_world(c, top)
		if t.get("road", false) and not t.get("city"):
			_road(c, o)
		var b = t.get("building")
		if b != null:
			_building(b, o, c, int(t.get("links", 0)))
		elif t.get("resource") != null and not t.get("city"):
			_resource(t.resource, o, c)
		if t.get("intel", false):
			_eye(o)
	for city in data.cities:
		if city.get("walls", false):
			_walls(Vector2i(int(city.x), int(city.y)))
	for key in _parts:
		var list: Array = _parts[key]
		var mm := map._multimesh(_mesh(key), list.size())
		for i in list.size():
			mm.set_instance_transform(i, list[i][0])
			mm.set_instance_color(i, list[i][1])
	_labels()


## A small eye in the tile's corner: you see this tile only through your spies
func _eye(o: Vector3) -> void:
	var p := o + Vector3(0.32, 0.03, 0.32)
	_add("ball", p, Vector3(0.24, 0.03, 0.14), Color("f3ead8"))
	_add("ball", p + Vector3(0, 0.012, 0), Vector3(0.08, 0.03, 0.08), Color("5b2c6f"))


func _road(c: Vector2i, o: Vector3) -> void:
	var col := Color("c7a46d")
	_add("box", o + Vector3(0, 0.005, 0), Vector3(0.2, 0.02, 0.2), col)
	for n in map.grid.neighbors(c):
		var nt: Dictionary = map.tiles[map.grid.index(n)]
		if not (nt.get("road", false) or nt.get("city")):
			continue
		var d := Vector3(n.x - c.x, 0, n.y - c.y)
		var mid := o + d * 0.25 + Vector3(0, 0.005, 0)
		var length := 0.5 * d.length()
		_add("box", mid, Vector3(0.16, 0.02, length), col, atan2(d.x, d.z))


func _building(b: Dictionary, o: Vector3, c: Vector2i, links: int) -> void:
	var lv: int = clampi(int(b.get("level", 1)), 1, 3)
	var grow: bool = b.get("grow", false)
	match b.type:
		"farm":
			var field := Color("8d6e4a") if grow else (Color("f0cc5a") if lv == 3 else Color("e9c46a"))
			var sz := 0.5 + lv * 0.1
			_add("box", o + Vector3(0, 0.01, 0), Vector3(sz, 0.03, sz), field)
			for i in lv:
				_add("cyl", o + Vector3(-0.3 + i * 0.3, 0.07, 0.32), Vector3(0.12, 0.12, 0.12), Color("d9a93a"))
			if lv == 3:
				_add("box", o + Vector3(-0.3, 0.2, -0.3), Vector3(0.12, 0.4, 0.12), Color("efe4cf"))
				_add("box", o + Vector3(-0.3, 0.36, -0.24), Vector3(0.34, 0.04, 0.03), Color("8a6234"))
		"gatherer":
			for i in lv + 1:
				var p := o + Vector3(-0.22 + i * 0.16, 0.13, -0.1 + (i % 2) * 0.22)
				_add("ball", p, Vector3(0.22, 0.22, 0.22), Color("3f8a3a"))
				_add("ball", p + Vector3(0.05, 0.06, 0.07), Vector3(0.05, 0.05, 0.05), Color("d84a3a"))
		"hunter":
			_add("cone", o + Vector3(0.12, 0.17, 0.05), Vector3(0.3, 0.34, 0.3), Color("8a5a36"))
			if lv >= 2:
				_add("box", o + Vector3(-0.2, 0.12, 0.15), Vector3(0.04, 0.24, 0.2), Color("6d4c30"))
			if lv == 3:
				_add("box", o + Vector3(-0.22, 0.28, -0.22), Vector3(0.12, 0.56, 0.12), Color("8a6234"))
		"lumber":
			for i in lv + 1:
				_add("cyl", o + Vector3(0.05, 0.06 + (i % 2) * 0.1, -0.12 + i * 0.1), Vector3(0.1, 0.4, 0.1), Color("9a6b3f"), PI / 2, Vector3.FORWARD)
		"quarry":
			for i in lv + 2:
				_add("box", o + Vector3(-0.2 + (i % 3) * 0.18, 0.06 + floori(i / 3.0) * 0.12, 0.18), Vector3(0.14, 0.12, 0.14), Color("b0b4b8"))
		"goldmine":
			_add("box", o + Vector3(0.18, 0.08, 0.22), Vector3(0.22, 0.16, 0.12), Color("4a3524"))
			for i in lv:
				_add("ball", o + Vector3(-0.12 + i * 0.1, 0.06, 0.3), Vector3(0.08, 0.08, 0.08), Color("f7c948"))
			if lv == 3:
				_add("box", o + Vector3(0.22, 0.32, 0.22), Vector3(0.05, 0.5, 0.05), Color("6b4f33"))
		"fishery":
			_add("box", o + Vector3(-0.15, 0.04, 0), Vector3(0.12, 0.03, 0.25 + lv * 0.1), Color("8a6234"))
			for i in (2 if lv == 3 else 1):
				_add("box", o + Vector3(0.15, 0.05, -0.1 + i * 0.25), Vector3(0.12, 0.06, 0.24), Color("a1785a"))
				_add("pyr", o + Vector3(0.15, 0.2, -0.1 + i * 0.25), Vector3(0.14, 0.22, 0.02), Color("f6efe2"))
		"port":
			_add("box", o + Vector3(0, 0.04, 0), Vector3(0.6, 0.05, 0.5), Color("a1785a"))
			_add("box", o + Vector3(-0.15, 0.3, 0), Vector3(0.04, 0.5, 0.04), Color("5d4037"))
			for i in lv:
				_add("box", o + Vector3(0.15, 0.1 + i * 0.08, 0.1), Vector3(0.12, 0.08, 0.12), Color("c68b4a"))
		"market":
			# grows with the markets joined to it by road (caravans)
			var stage := 1 + mini(2, links)
			var awn := [Color("c0392b"), Color("2a9d8f"), Color("e9b949")]
			for i in stage + 1:
				var p := o + Vector3(-0.24 + i * 0.22, 0, -0.05 + (i % 2) * 0.2)
				_add("box", p + Vector3(0, 0.06, 0), Vector3(0.18, 0.12, 0.12), Color("a1785a"))
				_add("box", p + Vector3(0, 0.2, 0), Vector3(0.22, 0.03, 0.16), awn[i % 3])
			if stage >= 2:
				_add("box", o + Vector3(0.28, 0.14, 0.28), Vector3(0.08, 0.14, 0.22), Color("c8995a"))
				_add("box", o + Vector3(0.28, 0.26, 0.2), Vector3(0.05, 0.14, 0.05), Color("c8995a"))
			if stage == 3:
				_add("cone", o + Vector3(0, 0.25, -0.28), Vector3(0.34, 0.4, 0.34), Color("2a9d8f"))


func _resource(r: String, o: Vector3, c: Vector2i) -> void:
	match r:
		"fruit":
			_add("ball", o + Vector3(-0.2, 0.12, 0.15), Vector3(0.24, 0.22, 0.24), Color("3f8a3a"))
			_add("ball", o + Vector3(-0.14, 0.18, 0.22), Vector3(0.06, 0.06, 0.06), Color("d84a3a"))
		"animal":
			_add("box", o + Vector3(0.2, 0.12, 0.18), Vector3(0.08, 0.08, 0.18), Color("8a5a36"))
			_add("box", o + Vector3(0.2, 0.2, 0.28), Vector3(0.05, 0.08, 0.05), Color("8a5a36"))
		"fish":
			_add("ball", o + Vector3(0.05, 0.02, 0.05), Vector3(0.18, 0.04, 0.08), Color("e6f4fb"))
		"pearl":
			_add("ball", o + Vector3(0, 0.03, 0), Vector3(0.1, 0.06, 0.1), Color("fbf3e6"))
		"gold":
			_add("ball", o + Vector3(0.18, 0.22, 0.2), Vector3(0.08, 0.08, 0.08), Color("f7c948"))


func _walls(c: Vector2i) -> void:
	var o := map.grid.to_world(c, map.top_at(c))
	for s in [-1, 1]:
		_add("box", o + Vector3(0, 0.07, s * 0.46), Vector3(0.94, 0.14, 0.06), Color("9e9e9e"))
		_add("box", o + Vector3(s * 0.46, 0.07, 0), Vector3(0.06, 0.14, 0.94), Color("9e9e9e"))


## Town names and levels, floating over the towns
func _labels() -> void:
	for city in map.data.cities:
		var c := Vector2i(int(city.x), int(city.y))
		var l := Label3D.new()
		var lvl := "" if city.get("owner") == null else "  %d" % city.level
		l.text = ("★ " if city.capital else "") + String(city.name) + lvl
		l.font_size = 40
		l.font = UiKit.font("Commissioner_700Bold")
		l.pixel_size = 0.004
		l.outline_size = 10
		l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		l.no_depth_test = true
		l.modulate = Color("f3e9d2")
		var own := map._owner_color(city.get("owner"))
		l.outline_modulate = own.darkened(0.35) if own.a > 0 else Color("4a3b2a")
		l.position = map.grid.to_world(c, map.top_at(c) + 0.75) + Vector3(0, 0, 0.3)
		map.add_child(l)
