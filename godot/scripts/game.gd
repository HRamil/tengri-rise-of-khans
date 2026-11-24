extends Node3D
## A game against the computer on the real rules (engine/*.gd, equal to the TS engine).
## Tap your unit → lit tiles: tap one to move there, tap an enemy in range to attack, tap the unit
## again on a town to capture it. Tap your town to train a soldier. "Turu bitir" ends the round:
## the computer plans on a worker thread, so the screen never freezes.
## First playable version: the full HUD (research tree, diplomacy, buildings) comes next.

const ME := "p0"
const PREF := ["rider", "archer", "spearman", "warrior", "horseArcher", "catapult"]

var state: Dictionary ## the true state at the start of this round
var plan: Dictionary ## state with my orders of this round already applied (what I see)
var orders: Array = []
var map: GameMap
var rig: CameraRig
var units := {} ## unit id -> UnitView
var selected_id := ""
var reach := {} ## "x,y" -> moves left (Rules.reachable)
var busy := false
var _marks: MultiMeshInstance3D
var _ring: MeshInstance3D
var _top: Label
var _msg: Label
var _end_btn: Button
var _research_btn: Button
var _villager_btn: Button
var _thread: Thread


func _ready() -> void:
	Data.ensure()
	_world()
	map = GameMap.new()
	add_child(map)
	var opts := {
		"seed": randi() % 1000000000,
		"size": 16,
		"mapType": "pangea",
		"difficulty": "normal",
		"players": [{"civId": "ottoman", "isAI": false, "name": "Sən"}],
	}
	var others := Data.civ_ids.duplicate()
	others.erase("ottoman")
	others.shuffle()
	for i in 3:
		opts.players.append({"civId": others[i], "isAI": true})
	state = MapGen.new_game(opts)
	_new_round()
	_markers()
	rig = CameraRig.new()
	add_child(rig)
	var r := map.grid.world_rect()
	rig.bounds = r.grow(-1.0)
	rig.ground = map.ground_height
	rig.max_distance = clampf(maxf(r.size.x, r.size.y) * 1.2, 12.0, 40.0)
	rig.tapped.connect(_on_tap)
	for c in Rules.cities_of(state, ME):
		rig.focus_on(map.grid.to_world(Vector2i(c.x, c.y)))
	rig.distance = 9.0
	rig.snap()
	_hud()
	_refresh_hud()


func _world() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("c9d6de")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("dfe8f0")
	env.ambient_light_energy = 0.42
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	var sun := DirectionalLight3D.new()
	sun.rotation = Vector3(deg_to_rad(-55), deg_to_rad(-35), 0)
	sun.light_energy = 0.9
	sun.shadow_enabled = Settings.level()["shadows"]
	add_child(sun)


## A new round begins: my plan starts as a copy of the true state
func _new_round() -> void:
	plan = Turn.clone(state)
	for id in plan.units:
		var u: Dictionary = plan.units[id]
		u.startX = u.x
		u.startY = u.y
		u.moved = false
		u.attacked = false
	orders = []
	selected_id = ""
	_redraw()


## Map and units drawn from the plan
func _redraw() -> void:
	map.load_data(StateView.to_map(plan))
	_sync_units()


func _sync_units() -> void:
	for id in units.keys():
		if not plan.units.has(id):
			units[id].queue_free()
			units.erase(id)
	for id in plan.units:
		var u: Dictionary = plan.units[id]
		var at := Vector2i(u.x, u.y)
		if not units.has(id):
			var v := UnitView.new()
			add_child(v)
			var p := Rules.player(plan, u.owner)
			v.setup(id, u.type, u.owner, Color(p.color), at, map)
			v.position = _stand(at)
			units[id] = v
		else:
			var v: UnitView = units[id]
			if not v.is_walking():
				v.tile = at
				v.position = _stand(at)


## Where a unit stands on a tile: in a town, at its front edge, so the houses don't hide it
func _stand(at: Vector2i) -> Vector3:
	var p := map.grid.to_world(at, map.top_at(at))
	if Rules.city_at(plan, at.x, at.y) != null:
		p += Vector3(0.0, 0.0, 0.36)
	return p


# ---------- orders ----------


## Try an order on my plan; keep it only if it works (like the computer does)
func _order(o: Dictionary) -> bool:
	var ev := []
	Turn.apply_order(plan, Rules.player(plan, ME), o, ev)
	for e in ev:
		if e.kind == "fail":
			_say(_t(e.text, e.get("params", {})))
			return false
	orders.append(o)
	_say("")
	return true


func _t(text: String, params: Dictionary) -> String:
	for k in params:
		var v := String(params[k])
		if v.begins_with("@tech:"):
			v = Data.all_techs[v.substr(6)].name
		text = text.replace("{" + k + "}", v)
	return text


func _on_tap(screen_pos: Vector2) -> void:
	if busy:
		return
	var c := map.grid.from_world(rig.ground_point(screen_pos))
	if not map.grid.in_bounds(c):
		_select("")
		return
	var key := "%d,%d" % [c.x, c.y]
	var here = Rules.unit_at(plan, c.x, c.y)
	var sel = plan.units.get(selected_id)
	if sel != null:
		# attack an enemy in range
		if here != null and here.owner != ME and Diplomacy.hostile(plan, ME, here.owner):
			if _order({"kind": "attack", "unitId": sel.id, "targetId": here.id}):
				_after_action()
			return
		# capture: tap the unit itself while it stands on a town that is not mine
		if here != null and here.id == sel.id:
			var city = Rules.city_at(plan, c.x, c.y)
			if city != null and city.get("owner") != ME:
				if _order({"kind": "capture", "unitId": sel.id}):
					_say("%s tutuldu!" % city.name)
					_redraw()
				_select("")
				return
		# move to a lit tile
		if reach.has(key):
			var from := Vector2i(sel.x, sel.y)
			if _order({"kind": "move", "unitId": sel.id, "x": c.x, "y": c.y}):
				var v: UnitView = units.get(sel.id)
				if v != null:
					v.walk(_path(from, Vector2i(plan.units[sel.id].x, plan.units[sel.id].y)))
				_select("")
				_refresh_hud()
			return
	if here != null and here.owner == ME:
		_select(here.id)
		return
	# my town without a unit on it: train a soldier
	var town = Rules.city_at(plan, c.x, c.y)
	if town != null and town.get("owner") == ME:
		_train(town)
		return
	_select("")


func _after_action() -> void:
	_select("")
	_redraw()
	_refresh_hud()


func _train(town: Dictionary) -> void:
	var p := Rules.player(plan, ME)
	var can := Rules.trainable_units(plan, p, town)
	for t in PREF:
		if can.has(t) and Rules.can_afford(p.resources, Rules.unit_cost(p, t)):
			if _order({"kind": "train", "cityId": town.id, "unitType": t}):
				_say("%s: %s hazırlandı" % [town.name, Data.units.names[t]])
				_after_action()
			return
	_say("%s: resurs çatmır" % town.name)


## Tiles from one tile to another through the lit tiles (for the walk animation)
func _path(from: Vector2i, to: Vector2i) -> Array[Vector2i]:
	var ok := {from: true}
	for k in reach:
		var xy := Turn._xy(k)
		ok[Vector2i(xy[0], xy[1])] = true
	var came := {from: from}
	var q: Array[Vector2i] = [from]
	while q.size():
		var c: Vector2i = q.pop_front()
		if c == to:
			break
		for n in map.grid.neighbors(c):
			if ok.has(n) and not came.has(n):
				came[n] = c
				q.append(n)
	var out: Array[Vector2i] = []
	if not came.has(to):
		return [to]
	var c := to
	while c != from:
		out.push_front(c)
		c = came[c]
	return out


func _select(id: String) -> void:
	selected_id = id
	var u = plan.units.get(id)
	if u == null:
		_ring.visible = false
		_show_reach({})
		return
	_ring.visible = true
	_ring.position = map.grid.to_world(Vector2i(u.x, u.y), map.top_at(Vector2i(u.x, u.y)) + 0.03)
	_show_reach({} if u.moved or u.fresh else Rules.reachable(plan, u))
	var st := Rules.unit_stats(plan, u)
	_say("%s · can %d/%d · hücum %d · müdafiə %d" % [u.get("name", Data.units.names[u.type]), u.hp, st.hp, st.attack, st.defense])


func _show_reach(r: Dictionary) -> void:
	reach = r
	var mm := _marks.multimesh
	var n := mini(r.size(), mm.instance_count)
	var i := 0
	for k in r:
		if i >= n:
			break
		var xy := Turn._xy(k)
		var c := Vector2i(xy[0], xy[1])
		mm.set_instance_transform(i, Transform3D(Basis(), map.grid.to_world(c, map.top_at(c) + 0.012)))
		mm.set_instance_color(i, Color(1.0, 0.9, 0.5, 0.45))
		i += 1
	mm.visible_instance_count = n


# ---------- end of round ----------


func _end_turn() -> void:
	if busy or state.over:
		return
	busy = true
	_select("")
	_say("Rəqiblər düşünür…")
	_refresh_hud()
	# the research trees are cached on first use: fill the cache here, not on the worker thread
	for p in state.players:
		Data.tree_for(p.civId)
	var mine := orders.duplicate(true)
	var start := Turn.clone(state)
	_thread = Thread.new()
	_thread.start(func() -> Dictionary:
		var all := {ME: mine}
		for p in start.players:
			if p.alive and p.isAI:
				all[p.id] = AI.plan(start, p.id)
		return Turn.resolve_round(start, all))
	set_process(true)


func _process(_delta: float) -> void:
	if _thread != null and not _thread.is_alive():
		var next: Dictionary = _thread.wait_to_finish()
		_thread = null
		state = next
		busy = false
		_new_round()
		_refresh_hud()
		_say(_round_summary())
	if selected_id != "" and _ring.visible and units.has(selected_id):
		_ring.position = units[selected_id].position + Vector3(0, 0.03, 0)


func _round_summary() -> String:
	if state.over:
		var w = state.get("winner")
		return "Oyun bitdi: %s qalib gəldi" % (Rules.player(state, w).name if w != null else "heç kim")
	var lines := PackedStringArray()
	for e in state.lastEvents:
		match e.kind:
			"capture":
				if e.playerId != ME:
					lines.append("%s %s şəhərini tutdu" % [Rules.player(state, e.playerId).name, state.cities[e.cityId].name])
			"kingDied":
				lines.append("%s hökmdarını itirdi!" % Rules.player(state, e.playerId).name)
			"attack":
				if e.targetOwner == ME and e.killed:
					lines.append("Vahidin həlak oldu")
	return "Tur %d" % state.round + ("" if lines.is_empty() else " · " + " · ".join(lines))


# ---------- simple research and villagers ----------


func _research() -> void:
	var p := Rules.player(plan, ME)
	var best = null
	var best_cost := 1 << 30
	for id in Rules.available_techs(p):
		var cost := Data.tech_cost(Data.all_techs[id], Rules.cities_of(plan, ME).size(), p.civId, p.techs)
		if cost < best_cost:
			best_cost = cost
			best = id
	if best == null:
		return _say("Araşdırılacaq bir şey qalmayıb")
	if _order({"kind": "research", "techId": best}):
		_say("Araşdırıldı: %s" % Data.all_techs[best].name)
	_refresh_hud()


func _villager() -> void:
	var cs := Rules.cities_of(plan, ME)
	if cs.is_empty():
		return
	if _order({"kind": "trainVillager", "cityId": cs[0].id}):
		# put the new villager to work on the first idle building
		for t in plan.tiles:
			var b = t.get("building")
			if t.get("owner") == ME and b != null and not b.worked and Rules.is_workplace(b.type):
				_order({"kind": "assign", "x": t.x, "y": t.y, "on": true})
				break
		_say("Kəndli hazırlandı")
	_refresh_hud()


# ---------- HUD ----------


func _hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var theme := Theme.new()
	var font := FontFile.new()
	font.load_dynamic_font("res://fonts/Commissioner_500Medium.ttf")
	theme.default_font = font
	theme.default_font_size = 18
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.theme = theme
	layer.add_child(root)
	var bar := PanelContainer.new()
	bar.set_anchors_preset(Control.PRESET_TOP_WIDE)
	bar.add_theme_stylebox_override("panel", _box(Color("1b2246")))
	root.add_child(bar)
	_top = Label.new()
	_top.add_theme_color_override("font_color", Color("f3e9d2"))
	bar.add_child(_top)
	var bottom := VBoxContainer.new()
	bottom.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bottom.grow_vertical = Control.GROW_DIRECTION_BEGIN
	root.add_child(bottom)
	_msg = Label.new()
	_msg.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_msg.add_theme_color_override("font_color", Color("121733"))
	_msg.add_theme_font_size_override("font_size", 17)
	bottom.add_child(_msg)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	bottom.add_child(row)
	_research_btn = _button("Araşdır", Color("29315e"), _research)
	_villager_btn = _button("Kəndli", Color("29315e"), _villager)
	_end_btn = _button("Turu bitir", Color("e9b949"), _end_turn, Color("1d1733"))
	for b in [_research_btn, _villager_btn, _end_btn]:
		row.add_child(b)
	_end_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL


func _box(c: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = c
	sb.set_corner_radius_all(12)
	sb.content_margin_left = 14
	sb.content_margin_right = 14
	sb.content_margin_top = 10
	sb.content_margin_bottom = 10
	return sb


func _button(text: String, bg: Color, cb: Callable, fg := Color("f3e9d2")) -> Button:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(120, 56)
	for st in ["normal", "hover", "pressed", "disabled"]:
		b.add_theme_stylebox_override(st, _box(bg.darkened(0.15) if st == "pressed" else bg))
	for st in ["font_color", "font_hover_color", "font_pressed_color"]:
		b.add_theme_color_override(st, fg)
	b.pressed.connect(cb)
	return b


func _refresh_hud() -> void:
	if _top == null:
		return
	var p := Rules.player(plan, ME)
	var inc := Rules.player_income(plan, p)
	var r: Dictionary = p.resources
	_top.text = "Tur %d   🍖 %d (+%d)   🪵 %d (+%d)   🪨 %d (+%d)   🪙 %d (+%d)   Kəndli %d/%d   Xal %d" % [
		plan.round, r.food, inc.food, r.wood, inc.wood, r.stone, inc.stone, r.gold, inc.gold,
		p.villagers, Rules.villager_cap(plan, ME), Rules.score(plan, ME)]
	_end_btn.text = "Gözlə…" if busy else "Turu bitir"
	_end_btn.disabled = busy or state.over


func _say(text: String) -> void:
	if _msg:
		_msg.text = text


func _markers() -> void:
	var quad := PlaneMesh.new()
	quad.size = Vector2(0.86, 0.86)
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.vertex_color_use_as_albedo = true
	quad.material = m
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.mesh = quad
	mm.instance_count = 96
	mm.visible_instance_count = 0
	_marks = MultiMeshInstance3D.new()
	_marks.multimesh = mm
	add_child(_marks)
	var ring := TorusMesh.new()
	ring.inner_radius = 0.27
	ring.outer_radius = 0.32
	var rm := StandardMaterial3D.new()
	rm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	rm.albedo_color = Color("e9b949")
	ring.material = rm
	_ring = MeshInstance3D.new()
	_ring.mesh = ring
	_ring.visible = false
	add_child(_ring)
