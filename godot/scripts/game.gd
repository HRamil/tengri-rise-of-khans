extends Node3D
## A game against the computer on the real rules (engine/*.gd, equal to the TS engine).
## Tap a tile → the sheet below shows what is there and every order you can give.
## Your unit: lit tiles = where it can go, tap one to walk, tap an enemy to attack.
## Orders are tried on a copy of the state first (like the app); "↶" takes the last one back.
## "Turu bitir": the computer plans and the round is resolved on a worker thread (no freeze),
## then the round is played back: moves, fights and captures you could see.
## Online: the server holds the game. The map is the fogged view it sends; "Göndər" sends my
## orders, "↶" takes them back while the others still play; a new round arrives with its replay.

signal ordered(o: Dictionary) ## an order of mine was kept (the tutorial follows these)
signal selected(c: Vector2i)
signal screen_opened(kind: String)
signal round_done

## the player whose eyes and orders the screen uses (on one phone it changes hands)
var ME := "p0"
var mode := "ai" ## "ai", "hotseat" or "online"
var pending_orders := {} ## hotseat: orders of the players who already finished this round
var _cover: Control
const STEP := 0.32 ## seconds per replay step

var state: Dictionary ## the true state at the start of this round
var plan: Dictionary ## the state with my orders of this round applied (what I see)
var orders: Array = []
var map: GameMap
var rig: CameraRig
var units := {} ## unit id -> UnitView
var selected_id := ""
var selected_tile := Vector2i(-1, -1)
var reach := {} ## "x,y" -> moves left (Rules.reachable)
var busy := false
var _vis := {}
var _mapped := {} ## Böyük xəritə: rival land known without going there
var _intel := {} ## tiles seen only through spies
var _marks: MultiMeshInstance3D
var _ring: MeshInstance3D
var _ui: Control
var _top_res: Label
var _top_info: Label
var _sheet: PanelContainer
var _sheet_body: Control
var _toast: Label
var _btn_end: Button
var _btn_undo: Button
var _btn_dip: Button
var _btn_tech: Button
var _screen: Control
var _screen_kind := ""
var _thread: Thread
var _replay: Array = [] ## frames still to show
var _replay_t := 0.0
var _replay_final: Dictionary
var _skip: Button
# online
var game_id := ""
var net := {"submitted": false, "waitingFor": [], "deadline": null, "away": [], "error": ""}
var _seen_round := 0
var _view_sig := ""
var _poll := 0.0
var _loading := false
var _away_closed: Array = []
var _net_label: Label
var _banner: PanelContainer
var _wait: Label
var _wait_layer: CanvasLayer
var _shown_over := false


func _ready() -> void:
	Data.ensure()
	_world()
	map = GameMap.new()
	add_child(map)
	var p: Dictionary = App.pending
	App.pending = {}
	if p.has("online"):
		mode = "online"
		game_id = p.online
		_wait_screen(I18n.t("Yüklənir…"))
		Net.game_changed.connect(func(id): if id == game_id: load_online())
		Net.bot_note.connect(_on_bot_note)
		load_online()
		return
	if p.has("save"):
		var sv: Dictionary = p.save
		mode = sv.get("mode", "ai")
		ME = sv.get("me", "p0")
		pending_orders = sv.get("pending", {})
		start(sv.state)
		for o in sv.get("orders", []):
			order(o)
		if mode == "hotseat":
			_show_cover()
		return
	if p.has("opts"):
		mode = p.mode
		var st := MapGen.new_game(p.opts)
		ME = _humans(st)[0]
		start(st)
		_save()
		# who plays first is drawn by lot: shown once, at the start
		if mode == "hotseat":
			_show_draw("", func(): _show_cover())
		else:
			# the lesson: asked for ("Təlim" on the home screen) or the very first game against the computer
			var teach: bool = p.get("tutorial", false) or not App.seen_once("first_ai_game")
			_show_draw(ME, start_tutorial if teach else Callable())
		return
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
	start(MapGen.new_game(opts))


## Begin with a state (a new game or a loaded one)
func start(s: Dictionary) -> void:
	state = s
	_markers()
	_hud()
	_new_round()
	rig = CameraRig.new()
	add_child(rig)
	var r := map.grid.world_rect()
	rig.bounds = r.grow(-1.0)
	rig.ground = map.ground_height
	rig.max_distance = clampf(maxf(r.size.x, r.size.y) * 1.2, 12.0, 40.0)
	rig.tapped.connect(_on_tap)
	for c in Rules.cities_of(state, ME):
		if c.isCapital:
			rig.focus_on(map.grid.to_world(Vector2i(c.x, c.y)))
	rig.distance = 9.0
	rig.snap()


## The people at this phone, in turn order
func _humans(s: Dictionary) -> Array:
	var out := []
	for p in TurnOrder.turn_order(s):
		if not p.isAI and p.alive:
			out.append(p.id)
	return out


func _save() -> void:
	if mode == "online":
		return # the server keeps online games
	if state.over:
		App.clear_save()
		return
	App.save_game({"mode": mode, "state": state, "orders": orders, "me": ME, "pending": pending_orders})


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


# ---------- the plan of this round ----------


func _fresh_plan() -> Dictionary:
	var p := Turn.clone(state)
	for id in p.units:
		var u: Dictionary = p.units[id]
		u.startX = u.x
		u.startY = u.y
		u.moved = false
		u.attacked = false
	return p


func _new_round() -> void:
	plan = _fresh_plan()
	orders = []
	selected_id = ""
	selected_tile = Vector2i(-1, -1)
	_redraw()


## Try an order on my plan; keep it only if it works. Returns true when it was kept.
func order(o: Dictionary) -> bool:
	if busy:
		return false
	if mode == "online" and (net.submitted or _bot_me()):
		say(I18n.t("Xalqını indi kompüter idarə edir.") if _bot_me() else I18n.t("Əmrlər göndərilib. Dəyişmək üçün ↶ ilə geri al."))
		return false
	var ev := []
	var before := Turn.clone(plan)
	Turn.apply_order(plan, Rules.player(plan, ME), o, ev)
	for e in ev:
		if e.kind == "fail":
			say(I18n.t(e.text, e.get("params", {})))
			plan = before
			_refresh()
			return false
	orders.append(o)
	_save()
	for e in ev:
		Sfx.event(e, plan)
	say(_event_line(ev))
	ordered.emit(o)
	_redraw()
	if o.kind == "move" or o.kind == "attack":
		_animate_events(ev, before)
	_float_losses(ev, plan)
	return true


## "Dağıt" asks first: the building is gone and its city loses growth (1 per level)
func ask_demolish(t: Dictionary) -> void:
	var b: Dictionary = t.building
	var lvl: int = int(b.get("level", 1))
	var c = plan.cities.get(t.ownerCity) if t.get("ownerCity") != null else null
	var body := I18n.t("{b} dağıdılacaq.", {"b": I18n.building_name(b.type)})
	if c != null and c.owner == ME:
		body += "\n" + I18n.t("{city} şəhəri −{n} inkişaf itirəcək.", {"city": c.name, "n": lvl})
	confirm(I18n.t("Əminsən?"), body, "🔨 " + I18n.t("Bəli, dağıt"), func(): order({"kind": "demolish", "x": t.x, "y": t.y}))


## A yes / no question over the map
func confirm(title: String, body: String, yes: String, cb: Callable) -> void:
	var bg := ColorRect.new()
	bg.color = Color(0, 0, 0, 0.55)
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	var box := PanelContainer.new()
	box.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL, 18, UiKit.DANGER))
	box.set_anchors_preset(Control.PRESET_CENTER)
	box.custom_minimum_size = Vector2(560, 0)
	box.grow_horizontal = Control.GROW_DIRECTION_BOTH
	box.grow_vertical = Control.GROW_DIRECTION_BOTH
	bg.add_child(box)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	box.add_child(v)
	v.add_child(UiKit.title(title, 32, Color("ff8a80")))
	v.add_child(UiKit.label(body, 21, UiKit.TEXT))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	v.add_child(row)
	var no := UiKit.button(I18n.t("Ləğv et"), func(): bg.queue_free())
	no.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(no)
	var ok := UiKit.button(yes, func(): bg.queue_free(); cb.call(), "danger")
	ok.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(ok)
	_ui.add_child(bg)


## A red "−N" rises over a city that lost growth (a building of it was torn down or burned)
func _float_losses(ev: Array, s: Dictionary) -> void:
	for e in ev:
		if not (e.kind == "demolish" or (e.kind == "raid" and e.get("destroyed"))) or not e.get("cityId") or not e.get("growthLost"):
			continue
		var c = s.cities.get(e.cityId)
		if c == null or not sees(Vector2i(c.x, c.y)):
			continue
		var l := Label3D.new()
		l.text = "−%d" % int(e.growthLost)
		l.font = UiKit.font("Commissioner_700Bold")
		l.font_size = 96
		l.outline_size = 18
		l.modulate = Color("ff5a4e")
		l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		l.no_depth_test = true
		add_child(l)
		var at := map.grid.to_world(Vector2i(c.x, c.y), map.top_at(Vector2i(c.x, c.y))) + Vector3(0, 0.9, 0)
		l.position = at
		var tw := create_tween()
		tw.tween_property(l, "position", at + Vector3(0, 0.8, 0), 1.4)
		tw.parallel().tween_property(l, "modulate:a", 0.0, 1.4).set_delay(0.6)
		tw.tween_callback(l.queue_free)


## Take the last order back: the plan is made again from the round's start
func undo() -> void:
	if mode == "online" and net.submitted:
		_withdraw()
		return
	if busy or orders.is_empty():
		return
	orders.pop_back()
	var keep := orders.duplicate()
	plan = _fresh_plan()
	orders = []
	for o in keep:
		var ev := []
		Turn.apply_order(plan, Rules.player(plan, ME), o, ev)
		orders.append(o)
	selected_id = ""
	say(I18n.t("Geri alındı"))
	_redraw()


func train_villager(city_id: String) -> void:
	if order({"kind": "trainVillager", "cityId": city_id}):
		# put the new villager to work right away on an idle building
		for t in plan.tiles:
			var b = t.get("building")
			if t.get("owner") == ME and b != null and not b.worked and Rules.is_workplace(b.type):
				order({"kind": "assign", "x": t.x, "y": t.y, "on": true})
				break


func sees(c: Vector2i) -> bool:
	return _vis.has(c.y * int(plan.width) + c.x)


func explored(c: Vector2i) -> bool:
	var e: Array = Rules.player(plan, ME).explored
	var i := c.y * int(plan.width) + c.x
	return (i < e.size() and e[i] == 1) or _mapped.has(i) or _vis.has(i)


## seen only through spies (Kəşfiyyat): the panel says so
func spied(c: Vector2i) -> bool:
	return _intel.has(c.y * int(plan.width) + c.x)


# ---------- drawing ----------


func _redraw() -> void:
	_vis = Rules.visible_tiles(plan, ME)
	_mapped = Rules.mapped_tiles(plan, ME)
	_intel = Rules.intel_tiles(plan, ME)
	map.load_data(StateView.to_map(plan, ME))
	_sync_units(plan)
	_refresh()


func _refresh() -> void:
	_refresh_hud()
	_refresh_sheet()
	if _screen != null and _screen_kind != "over":
		open_screen(_screen_kind)
	if selected_id != "" and plan.units.has(selected_id):
		var u: Dictionary = plan.units[selected_id]
		_show_reach({} if u.moved or u.fresh else Rules.reachable(plan, u))
	else:
		selected_id = ""
		_show_reach({})


func _sync_units(s: Dictionary, vis := _vis) -> void:
	for id in units.keys():
		if not s.units.has(id):
			units[id].queue_free()
			units.erase(id)
	for id in s.units:
		var u: Dictionary = s.units[id]
		var at := Vector2i(u.x, u.y)
		var v: UnitView
		if not units.has(id):
			v = UnitView.new()
			add_child(v)
			var p := Rules.player(s, u.owner)
			v.setup(id, u.type, u.owner, Color(p.color), at, map)
			v.position = _stand(s, at)
			units[id] = v
		else:
			v = units[id]
			if not v.is_walking():
				v.tile = at
				v.position = _stand(s, at)
		v.visible = u.owner == ME or vis.has(at.y * int(s.width) + at.x)
		_hp_label(v, u, Rules.unit_stats(s, u).hp)


func _hp_label(v: UnitView, u: Dictionary, max_hp: int) -> void:
	var l: Label3D = v.get_node_or_null("hp")
	if l == null:
		l = Label3D.new()
		l.name = "hp"
		l.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		l.no_depth_test = true
		l.font_size = 36
		l.font = UiKit.font("Commissioner_700Bold")
		l.pixel_size = 0.004
		l.outline_size = 8
		l.position = Vector3(0, 0.72, 0)
		v.add_child(l)
	var hurt: bool = u.hp < max_hp
	var cargo: int = u.get("cargo", []).size()
	l.visible = hurt or cargo > 0
	l.text = ("❤%d" % u.hp if hurt else "") + (" ⛵%d" % cargo if cargo else "")
	var f := float(u.hp) / maxf(1, max_hp)
	l.modulate = UiKit.OK if f > 0.6 else (UiKit.GOLD if f > 0.3 else UiKit.DANGER)


## Where a unit stands on a tile: in a town, at its front edge, so the houses don't hide it
func _stand(s: Dictionary, at: Vector2i) -> Vector3:
	var p := map.grid.to_world(at, map.top_at(at))
	if Rules.city_at(s, at.x, at.y) != null:
		p += Vector3(0.0, 0.0, 0.36)
	return p


# ---------- taps ----------


func _on_tap(screen_pos: Vector2) -> void:
	if busy or _screen != null:
		return
	var c := map.grid.from_world(rig.ground_point(screen_pos))
	if not map.grid.in_bounds(c):
		select_tile(Vector2i(-1, -1))
		return
	tap_tile(c)


## A tap on a tile (also used by tests)
func tap_tile(c: Vector2i) -> void:
	var key := "%d,%d" % [c.x, c.y]
	var here = Rules.unit_at(plan, c.x, c.y)
	var sel = plan.units.get(selected_id)
	if sel != null and sel.owner == ME:
		if here != null and here.owner != ME and sees(c) and Diplomacy.hostile(plan, ME, here.owner) and not sel.attacked:
			order({"kind": "attack", "unitId": sel.id, "targetId": here.id})
			return
		if reach.has(key) and here == null:
			var id: String = sel.id
			if order({"kind": "move", "unitId": id, "x": c.x, "y": c.y}) and plan.units.has(id):
				select_tile(Vector2i(plan.units[id].x, plan.units[id].y))
			return
	select_tile(c)


func select_tile(c: Vector2i) -> void:
	selected_tile = c
	var u = Rules.unit_at(plan, c.x, c.y) if map.grid.in_bounds(c) and sees(c) else null
	var was := selected_id
	selected_id = u.id if u != null and u.owner == ME else ""
	if selected_id != "" and selected_id != was and not busy:
		Sfx.say_ready()
	if map.grid.in_bounds(c):
		selected.emit(c)
	_refresh()
	_ring.visible = map.grid.in_bounds(c)
	if _ring.visible:
		_ring.position = (_stand(plan, c) if u != null else map.grid.to_world(c, map.top_at(c))) + Vector3(0, 0.03, 0)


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
		mm.set_instance_color(i, Color(0.55, 0.95, 0.45, 0.45))
		i += 1
	mm.visible_instance_count = n


# ---------- end of round and replay ----------


func end_turn() -> void:
	if busy or state.over:
		return
	if mode == "online":
		_send_orders()
		return
	# one phone: the next person plans the same round before it is played
	if mode == "hotseat":
		pending_orders[ME] = orders.duplicate(true)
		var hs := _humans(state)
		var i := hs.find(ME)
		if i >= 0 and i + 1 < hs.size():
			ME = hs[i + 1]
			_new_round()
			_save()
			_show_cover()
			return
	busy = true
	select_tile(Vector2i(-1, -1))
	close_screen()
	say(I18n.t("Rəqiblər düşünür…"))
	_refresh_hud()
	for p in state.players:
		Data.tree_for(p.civId) # filled here: the cache is not written from the worker thread
	var mine := pending_orders.duplicate(true)
	mine[ME] = orders.duplicate(true)
	pending_orders = {}
	var start_state := Turn.clone(state)
	if mode == "hotseat":
		ME = _humans(state)[0] # the replay is shown to the first person
	var work := func() -> Array:
		var all := mine
		for p in start_state.players:
			if p.alive and p.isAI:
				all[p.id] = AI.plan(start_state, p.id)
		var frames := []
		var next := Turn.resolve_round(start_state, all, frames)
		return [next, frames]
	if OS.has_feature("web"):
		# web builds have no threads: show "thinking" for a frame, then work on the main thread
		await get_tree().process_frame
		await get_tree().process_frame
		var res: Array = work.call()
		_after_round(res)
		return
	_thread = Thread.new()
	_thread.start(work)


func _process(delta: float) -> void:
	if mode == "online" and game_id != "":
		_poll -= delta
		if _poll <= 0.0:
			_poll = 15.0
			load_online()
		if _net_label != null and net.deadline != null and Engine.get_process_frames() % 30 == 0:
			_refresh_net()
	if _thread != null and not _thread.is_alive():
		var res: Array = _thread.wait_to_finish()
		_thread = null
		_after_round(res)
	if _replay_final.size():
		_replay_t -= delta
		if _replay_t <= 0.0:
			_replay_step()
	if selected_id != "" and _ring.visible and units.has(selected_id):
		_ring.position = units[selected_id].position + Vector3(0, 0.03, 0)


func start_tutorial() -> void:
	_ui.add_child(Tutorial.make(self))


## The opening draw for the turn order (then = what comes after, e.g. the one-phone cover)
func _show_draw(viewer: String, then := Callable()) -> void:
	if state.get("turnDraw") == null:
		if then.is_valid():
			then.call()
		return
	var d := OrderDraw.make(state, viewer)
	if then.is_valid():
		d.done.connect(then)
	_ui.add_child(d)


## One phone: hide the map until the next person has the phone
func _show_cover(then := Callable()) -> void:
	if _cover != null:
		_cover.queue_free()
	var p := Rules.player(plan, ME)
	var bg := PanelContainer.new()
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.add_theme_stylebox_override("panel", UiKit.box(UiKit.BG, 0))
	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_theme_constant_override("separation", 16)
	bg.add_child(v)
	var f := Home._flag(p.civId, 160)
	f.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(f)
	for l in [UiKit.title(I18n.player_name(p), 40, Color(p.color).lightened(0.3)), UiKit.label("%s · %s" % [I18n.civ_short(p.civId), I18n.ruler_name(p)], 24), UiKit.label(I18n.t("Telefonu bu oyunçuya ver. Başqaları baxmasın!"), 20, UiKit.DIM)]:
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(l)
	v.add_child(UiKit.button(I18n.t("Hazıram"), func():
		_cover.queue_free()
		_cover = null
		if then.is_valid():
			then.call(), "main"))
	_cover = bg
	_ui.add_child(bg)


func _game_over() -> void:
	var w = state.get("winner")
	var won: bool = state.get("winners", []).has(ME)
	Sfx.play("victory" if won else "defeat")
	var parts := Screens.sheet(self, I18n.t("Qələbə!") if won else I18n.t("Oyun bitdi"))
	var body: VBoxContainer = parts[1]
	if w != null:
		var wp := Rules.player(state, w)
		body.add_child(UiKit.label(I18n.t("Oyun bitdi: {p} qalib gəldi", {"p": I18n.player_name(wp)}), 26, UiKit.GOLD, true))
	var rank: Array = state.players.duplicate()
	JS.stable_sort(rank, func(a, b): return Rules.score(state, b.id) - Rules.score(state, a.id))
	for i in rank.size():
		var p: Dictionary = rank[i]
		body.add_child(UiKit.label("%d. %s — %d" % [i + 1, I18n.player_name(p), Rules.score(state, p.id) if p.alive else 0], 22, Color(p.color).lightened(0.3)))
	body.add_child(UiKit.button(I18n.t("Ana ekran"), func(): App.go("home"), "main"))
	_screen = parts[0]
	_screen_kind = "over"
	_ui.add_child(_screen)


func _after_round(res: Array) -> void:
	if mode == "hotseat":
		_show_cover(func(): _start_replay(res[0], res[1]))
	else:
		_start_replay(res[0], res[1])


func _start_replay(next: Dictionary, frames: Array) -> void:
	_replay_final = next
	_replay = frames
	_replay_t = 0.0
	_skip.visible = true
	Sfx.play("turn", 0.8)
	say(I18n.t("Tur oynanır…"))


## One step of the round's replay: only steps something of ours could see are shown
func _replay_step() -> void:
	var evs: Array = _replay_final.lastEvents
	var prev := plan
	while _replay.size():
		var f: Dictionary = _replay.pop_front()
		var fs: Dictionary = f.state
		var e = evs[f.events - 1] if f.events > 0 and f.events <= evs.size() else null
		var vis := Rules.visible_tiles(fs, ME)
		if e == null or not _event_seen(fs, e, vis):
			continue
		_vis = vis
		plan = fs
		if Turn.TILE_EVENTS.has(e.kind):
			map.load_data(StateView.to_map(fs, ME))
		_sync_units(fs, vis)
		if e.kind == "move":
			_animate_events([e], prev)
		Sfx.event(e, prev if e.kind == "attack" else fs, 0.9)
		say(_event_line([e], fs))
		_float_losses([e], fs)
		_replay_t = STEP
		return
	_finish_replay()


func _event_seen(fs: Dictionary, e: Dictionary, vis: Dictionary) -> bool:
	if e.kind == "phase" or e.kind == "fail":
		return false
	if e.get("playerId") == ME:
		return true
	var w: int = fs.width
	for k in ["from", "to"]:
		var p = e.get(k)
		if p is Array and vis.has(int(p[1]) * w + int(p[0])):
			return true
	if e.has("x") and vis.has(int(e.y) * w + int(e.x)):
		return true
	if e.get("cityId") and fs.cities.has(e.cityId):
		var c: Dictionary = fs.cities[e.cityId]
		return vis.has(int(c.y) * w + int(c.x))
	if e.kind == "attack":
		return e.targetOwner == ME
	return e.kind in ["kingDied", "eliminated", "deal", "war", "offer"]


func skip_replay() -> void:
	_replay.clear()
	_finish_replay()


func _finish_replay() -> void:
	if _replay_final.is_empty():
		return
	state = _replay_final
	_replay_final = {}
	_skip.visible = false
	busy = false
	if mode == "online":
		net.submitted = false
	if mode == "hotseat":
		var hs := _humans(state)
		if hs.size():
			ME = hs[0]
	_new_round()
	_save()
	say(_round_summary())
	round_done.emit()
	if state.over and not _shown_over:
		_shown_over = true
		_game_over()


## Walk the units of these move events (start excluded); s = the state before the moves
func _animate_events(ev: Array, s: Dictionary) -> void:
	for e in ev:
		if e.kind != "move" or not units.has(e.unitId):
			continue
		var v: UnitView = units[e.unitId]
		var from := Vector2i(e.from[0], e.from[1])
		var to := Vector2i(e.to[0], e.to[1])
		var path: Array[Vector2i] = []
		var c := from
		while c != to:
			c += Vector2i(signi(to.x - c.x), signi(to.y - c.y))
			path.append(c)
		v.position = _stand(s, from)
		v.tile = from
		v.walk(path)


func _event_line(ev: Array, s := {}) -> String:
	if s.is_empty():
		s = plan
	for i in range(ev.size() - 1, -1, -1):
		var e: Dictionary = ev[i]
		var pl = Rules.find_player(s, e.get("playerId", ""))
		var who := I18n.player_name(pl) if pl != null else ""
		match e.kind:
			"attack":
				return I18n.t("{p}: hücum — {d} zərər", {"p": who, "d": e.damage}) + (" · " + I18n.t("düşmən həlak oldu") if e.killed else "")
			"capture":
				return I18n.t("{p} {c} şəhərini tutdu", {"p": who, "c": s.cities[e.cityId].name})
			"train":
				return I18n.t("{p}: yeni əsgər", {"p": who})
			"trainVillager":
				return I18n.t("{p}: yeni kəndli", {"p": who})
			"build":
				return I18n.t("{p}: {b} tikildi", {"p": who, "b": I18n.building_name(e.building)})
			"research":
				return I18n.t("{p}: {t} araşdırıldı", {"p": who, "t": I18n.tech_name(e.techId)})
			"levelUp":
				return I18n.t("{c} böyüdü: səviyyə {n}", {"c": s.cities[e.cityId].name, "n": e.level})
			"raid":
				return I18n.t("{p}: basqın", {"p": who})
			"demolish":
				var line := I18n.t("{p}: {b} dağıdıldı", {"p": who, "b": I18n.building_name(e.building)})
				if e.get("cityId") and s.cities.has(e.cityId):
					line += " · " + I18n.t("{city}: inkişaf −{n}", {"city": s.cities[e.cityId].name, "n": e.growthLost})
				return line
			"kingDied":
				return I18n.t("{p} hökmdarını itirdi!", {"p": who})
			"war":
				return I18n.t("{p} müharibə elan etdi", {"p": who})
			"offer":
				return I18n.t("{p}: təklif göndərildi", {"p": who})
			"deal":
				return I18n.t("Razılaşma: {t}", {"t": e.text}) if e.accepted else I18n.t("Təklif rədd edildi")
			"commander":
				return I18n.t("Yeni sərkərdə: {n}", {"n": I18n.unit_name("commander", pl.civId if pl != null else "")})
	return ""


func _round_summary() -> String:
	if state.over:
		var w = state.get("winner")
		var name := I18n.player_name(Rules.player(state, w)) if w != null else "—"
		return I18n.t("Oyun bitdi: {p} qalib gəldi", {"p": name})
	return I18n.t("Tur {n}", {"n": state.round})


# ---------- screens ----------


func open_screen(kind: String) -> void:
	if _screen != null:
		_screen.queue_free()
	_screen_kind = kind
	_screen = Screens.research(self) if kind == "research" else Screens.diplomacy(self)
	_ui.add_child(_screen)
	screen_opened.emit(kind)


func close_screen() -> void:
	if _screen != null:
		_screen.queue_free()
	_screen = null
	_screen_kind = ""


# ---------- HUD ----------


func _hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	_ui = Control.new()
	_ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	_ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui.theme = UiKit.theme()
	layer.add_child(_ui)

	var top := PanelContainer.new()
	top.set_anchors_preset(Control.PRESET_TOP_WIDE)
	top.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL, 0))
	_ui.add_child(top)
	var tv := VBoxContainer.new()
	top.add_child(tv)
	_top_res = UiKit.label("", 24, UiKit.TEXT, true)
	tv.add_child(_top_res)
	_top_info = UiKit.label("", 19, UiKit.DIM)
	tv.add_child(_top_info)
	_net_label = UiKit.label("", 19, UiKit.TURQ, true)
	_net_label.visible = false
	tv.add_child(_net_label)
	var menu := UiKit.button("☰", func(): _save(); App.go("online" if mode == "online" else "home"))
	menu.custom_minimum_size = Vector2(60, 56)
	menu.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	menu.position = Vector2(-72, 8)
	_ui.add_child(menu)
	menu.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_KEEP_SIZE, 8)
	# one switch for all sound (the details are on the home screen)
	var mute := UiKit.button("🔊" if Sfx.all_on() else "🔇", func(): pass)
	mute.custom_minimum_size = Vector2(60, 56)
	mute.pressed.connect(func():
		Sfx.set_all(not Sfx.all_on())
		mute.text = "🔊" if Sfx.all_on() else "🔇")
	_ui.add_child(mute)
	mute.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_KEEP_SIZE, 8)
	mute.position.x -= 68

	var bottom := VBoxContainer.new()
	bottom.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bottom.grow_vertical = Control.GROW_DIRECTION_BEGIN
	bottom.add_theme_constant_override("separation", 8)
	bottom.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_ui.add_child(bottom)
	_toast = UiKit.label("", 20, UiKit.ON_GOLD, true)
	_toast.add_theme_stylebox_override("normal", UiKit.box(Color(0.95, 0.91, 0.82, 0.92), 12))
	_toast.visible = false
	bottom.add_child(_toast)
	_banner = PanelContainer.new()
	_banner.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL2, 16, UiKit.GOLD))
	_banner.visible = false
	bottom.add_child(_banner)
	_skip = UiKit.button(I18n.t("Keç") + " ⏩", skip_replay)
	_skip.visible = false
	bottom.add_child(_skip)
	_sheet = PanelContainer.new()
	_sheet.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL, 18, UiKit.LINE))
	_sheet.visible = false
	bottom.add_child(_sheet)
	var sc := ScrollContainer.new()
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_sheet.add_child(sc)
	_sheet_body = MarginContainer.new()
	_sheet_body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.add_child(_sheet_body)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	bottom.add_child(row)
	_btn_tech = UiKit.button("📜 " + I18n.t("Araşdırma"), func(): open_screen("research"))
	_btn_dip = UiKit.button("🤝 " + I18n.t("Diplomatiya"), func(): open_screen("diplomacy"))
	_btn_undo = UiKit.button("↶", undo)
	_btn_end = UiKit.button(I18n.t("Turu bitir"), end_turn, "main")
	for b in [_btn_tech, _btn_dip, _btn_undo, _btn_end]:
		row.add_child(b)
	_btn_tech.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_btn_dip.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_btn_end.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_btn_end.size_flags_stretch_ratio = 1.3


func _refresh_hud() -> void:
	if _top_res == null:
		return
	var p := Rules.player(plan, ME)
	var inc := Rules.player_income(plan, p)
	var r: Dictionary = p.resources
	_top_res.text = "🍖%d +%d    🪵%d +%d    🪨%d +%d    🪙%d +%d" % [r.food, inc.food, r.wood, inc.wood, r.stone, inc.stone, r.gold, inc.gold]
	var order_ids: Array = plan.get("turnOrder", [])
	_top_info.text = "%s  ·  %s %d  ·  %s %d/%d  ·  %s %d/%d  ·  %s %d/%d" % [
		I18n.t("Tur {n}", {"n": plan.round}), I18n.t("Xal"), Rules.score(plan, ME),
		I18n.t("Sıran"), order_ids.find(ME) + 1, order_ids.size(),
		I18n.t("Kəndli"), p.villagers, Rules.villager_cap(plan, ME),
		I18n.t("Əsgər"), Rules.army_count(plan, ME), Rules.villager_cap(plan, ME)]
	_btn_end.text = I18n.t("Gözlə…") if busy else I18n.t("Turu bitir")
	_btn_end.disabled = busy or state.over
	_btn_undo.text = "↶ %d" % orders.size() if orders.size() else "↶"
	_btn_undo.disabled = busy or orders.is_empty()
	if mode == "online":
		_btn_end.text = I18n.t("Göndərildi") if net.submitted else (I18n.t("Gözlə…") if busy else I18n.t("Göndər"))
		_btn_end.disabled = busy or state.over or net.submitted or _bot_me()
		_btn_undo.disabled = busy or (orders.is_empty() and not net.submitted)
		_refresh_net()
	var offers := 0
	var d = plan.get("diplomacy")
	if d != null:
		for o in d.offers:
			if o.to == ME:
				offers += 1
	_btn_dip.text = "🤝 " + I18n.t("Diplomatiya") + (" (%d)" % offers if offers else "")


func _refresh_sheet() -> void:
	if _sheet == null:
		return
	UiKit.clear(_sheet_body)
	if busy or not map.grid.in_bounds(selected_tile):
		_sheet.visible = false
		return
	_sheet.visible = true
	var content := TilePanel.build(self, selected_tile)
	_sheet_body.add_child(content)
	# at most ~40% of the screen; the rest scrolls. Wrapped text knows its height only once it has a
	# width, so the sheet is measured again after a frame
	var sc: ScrollContainer = _sheet.get_child(0)
	var most := get_viewport().get_visible_rect().size.y * 0.4
	sc.custom_minimum_size.y = most
	await get_tree().process_frame
	if is_instance_valid(content) and content.get_parent() == _sheet_body:
		sc.custom_minimum_size.y = minf(content.get_combined_minimum_size().y + 8, most)


func say(text: String) -> void:
	if _toast:
		_toast.text = text
		_toast.visible = text != ""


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
	mm.instance_count = 128
	mm.visible_instance_count = 0
	_marks = MultiMeshInstance3D.new()
	_marks.multimesh = mm
	add_child(_marks)
	var ring := TorusMesh.new()
	ring.inner_radius = 0.36
	ring.outer_radius = 0.42
	var rm := StandardMaterial3D.new()
	rm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	rm.albedo_color = UiKit.GOLD
	ring.material = rm
	_ring = MeshInstance3D.new()
	_ring.mesh = ring
	_ring.visible = false
	add_child(_ring)


# ---------- online ----------


func _bot_me() -> bool:
	return mode == "online" and not plan.is_empty() and Rules.player(plan, ME).get("controlledBy") == "bot"


## A plain screen while the game loads from the server (or cannot)
func _wait_screen(text: String) -> void:
	if _wait == null:
		var layer := CanvasLayer.new()
		layer.layer = 5
		add_child(layer)
		_wait_layer = layer
		var bg := PanelContainer.new()
		bg.set_anchors_preset(Control.PRESET_FULL_RECT)
		bg.add_theme_stylebox_override("panel", UiKit.box(UiKit.BG, 0))
		bg.theme = UiKit.theme()
		layer.add_child(bg)
		var v := VBoxContainer.new()
		v.alignment = BoxContainer.ALIGNMENT_CENTER
		v.add_theme_constant_override("separation", 16)
		bg.add_child(v)
		_wait = UiKit.label(text, 24, UiKit.TEXT)
		_wait.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		v.add_child(_wait)
		v.add_child(UiKit.button(I18n.t("Geri"), func(): App.go("online")))
	_wait.text = text


## Ask the server for the game. A new round brings the replay of the one just played.
func load_online() -> void:
	if _loading:
		return
	_loading = true
	_poll = 15.0
	var r: Dictionary = await Net.call_api("GET", "/api/games/%s/state?since=%d" % [game_id, _seen_round + 1])
	_loading = false
	if not is_inside_tree():
		return
	if not r.ok:
		if r.status == 401:
			App.go("account")
			return
		net.error = r.error
		if state.is_empty():
			_wait_screen(r.error)
		else:
			say(r.error)
		return
	var d: Dictionary = r.data
	var view: Dictionary = d.view
	net.error = ""
	net.submitted = d.get("submitted", false)
	net.waitingFor = d.get("waitingFor", [])
	net.deadline = d.get("deadline")
	net.away = d.get("away", [])
	var sig := JSON.stringify(view)
	if state.is_empty():
		ME = d.me
		_seen_round = int(view.round) - 1
		_view_sig = sig
		if _wait != null:
			_wait_layer.queue_free()
			_wait = null
		start(view)
		say(_round_summary())
		# the opening draw: once per online game, in its first round
		if int(view.round) == 1 and view.get("turnDraw") != null and not App.seen_once("lot_" + game_id):
			_show_draw(ME)
		if view.over and not _shown_over:
			_shown_over = true
			_game_over()
		return
	if _replay_final.size():
		_refresh_hud()
		return # the round's replay is still playing; the next poll catches up
	if sig == _view_sig:
		_refresh_hud()
		return
	_view_sig = sig
	if int(view.round) > int(state.round):
		var rp = d.get("replay")
		if rp is Dictionary and int(rp.round) > _seen_round:
			_seen_round = int(rp.round)
			_play_online_replay(rp, view)
			return
		_seen_round = int(view.round) - 1
		state = view
		_new_round()
		say(_round_summary())
		if state.over and not _shown_over:
			_shown_over = true
			_game_over()
		return
	# the same round: something changed for me (an offer, the computer took a seat…).
	# My planned orders are tried again on top of the new view.
	var keep := orders.duplicate()
	state = view
	_new_round()
	for o in keep:
		var ev := []
		Turn.apply_order(plan, Rules.player(plan, ME), o, ev)
		orders.append(o)
	_redraw()


## The server's replay: frames carry only what I could see; the rest of the state is the final view
func _play_online_replay(rp: Dictionary, view: Dictionary) -> void:
	busy = true
	select_tile(Vector2i(-1, -1))
	close_screen()
	var frames := []
	for c in rp.frames:
		var fs := view.duplicate()
		fs.units = c.units
		fs.cities = c.cities
		frames.append({"state": fs, "events": int(c.events)})
	plan = rp.before
	orders = []
	_redraw()
	_start_replay(view, frames)


func _send_orders() -> void:
	if net.submitted or _bot_me():
		return
	busy = true
	select_tile(Vector2i(-1, -1))
	close_screen()
	_refresh_hud()
	var me := Rules.player(state, ME)
	var send: Array = [] if int(me.get("rebellion", 0)) > 0 else orders
	var r: Dictionary = await Net.call_api("POST", "/api/games/%s/orders" % game_id, {"round": state.round, "orders": send})
	busy = false
	if r.ok:
		net.submitted = true
		say(I18n.t("Göndərildi"))
	else:
		say(r.error)
	_refresh_hud()
	load_online()


## Pressed "Göndər" by mistake: take the orders back while the round is not played yet
func _withdraw() -> void:
	busy = true
	_refresh_hud()
	var r: Dictionary = await Net.call_api("POST", "/api/games/%s/orders/withdraw" % game_id, {"round": state.round})
	busy = false
	if r.ok:
		net.submitted = false
		var back: Array = r.data.get("orders", [])
		plan = _fresh_plan()
		orders = []
		for o in back:
			var ev := []
			Turn.apply_order(plan, Rules.player(plan, ME), o, ev)
			orders.append(o)
		_redraw()
		say(I18n.t("Əmrlər geri alındı — dəyişib yenidən göndər"))
	else:
		say(r.error)
		_refresh_hud()
	load_online()


func _on_bot_note(n: Dictionary) -> void:
	if n.get("id") != game_id:
		return
	say(I18n.t("{name} xalqını artıq kompüter idarə edir", {"name": n.name}) if n.get("bot") else I18n.t("{name} idarəni geri aldı", {"name": n.name}))
	load_online()


## The line under the top bar (waiting for whom, time left) and the banner above the buttons
func _refresh_net() -> void:
	if _net_label == null:
		return
	var line := ""
	if net.submitted and not busy and not state.over:
		var who: String = ", ".join(PackedStringArray(net.waitingFor)) if net.waitingFor.size() else I18n.t("tur həll olunur…")
		line = "⏳ " + I18n.t("Gözlənilir:") + " " + who
	if net.deadline != null and not state.over and _replay_final.is_empty():
		var left := int((float(net.deadline) - Time.get_unix_time_from_system() * 1000.0) / 1000.0)
		if left >= 0:
			var clock := "⏱ %d:%02d" % [left / 60, left % 60] if left < 3600 else "⏱ %d %s" % [left / 3600, I18n.t("saat")]
			line = clock if line == "" else line + "  ·  " + clock
	_net_label.text = line
	_net_label.visible = line != ""
	# the computer plays my empire / someone seems to have left
	UiKit.clear(_banner)
	_banner.visible = false
	if busy or state.over or _replay_final.size():
		return
	var v := VBoxContainer.new()
	_banner.add_child(v)
	if _bot_me():
		v.add_child(UiKit.label("🤖 " + I18n.t("Xalqını indi kompüter idarə edir."), 20, UiKit.TEXT, true))
		v.add_child(UiKit.button(I18n.t("İdarəni geri al"), _take_back, "main"))
		_banner.visible = true
		return
	for pid in net.away:
		if _away_closed.has(pid):
			continue
		var p = Rules.find_player(plan, pid)
		if p == null or not p.alive:
			continue
		var h := HBoxContainer.new()
		var l := UiKit.label("🚪 " + I18n.t("{name} oyundan çıxıb", {"name": I18n.player_name(p)}), 20, UiKit.TEXT, true)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		h.add_child(l)
		var x := UiKit.button("✕", func(): _away_closed.append(pid); _refresh_net())
		x.custom_minimum_size = Vector2(56, 52)
		h.add_child(x)
		v.add_child(h)
		v.add_child(UiKit.button(I18n.t("Yerini kompüterə ver"), func(): _hand_to_bot(pid), "main"))
		_banner.visible = true
		return


func _hand_to_bot(pid: String) -> void:
	var r: Dictionary = await Net.call_api("POST", "/api/games/%s/replace-with-bot" % game_id, {"playerId": pid})
	if not r.ok:
		say(r.error)
	_away_closed.append(pid)
	load_online()


func _take_back() -> void:
	var r: Dictionary = await Net.call_api("POST", "/api/games/%s/take-back" % game_id)
	if not r.ok:
		say(r.error)
	load_online()
