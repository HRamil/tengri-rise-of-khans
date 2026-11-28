class_name Setup
extends Control
## "Oyunu qur": step 1 – map size, map type, victory, rivals, difficulty;
## step 2 – the state (a grid of flags) and one of its three rulers.
## On one phone ("hotseat") the players tap their states in turn (2–8).
## Online: "create" adds the number of people, alliances and the turn time and makes a game on the
## server; "join" (a friend's code) only picks the state and ruler – the host made the settings.

static var mode := "ai" ## ai, hotseat, create, join
static var join_code := ""

var step := 0
var size_id := "medium"
var map_type := "pangea"
var win_mode := "score"
var score_limit := 5000
var difficulty := "normal"
var rivals := 3
var sel := "europeanHuns"
var picked: Array = ["europeanHuns"]
var ruler_pick := {} ## civ -> 0..2
var humans := 2 ## online: people in the game
var team_size := 0 ## online: people per alliance, 0 = everyone for themselves
var turn_seconds := 180
var visibility := "public" ## online: "public" = in the open lobby, "private" = join by code only
var busy := false
var error := ""
var _body: VBoxContainer
var _bottom: VBoxContainer


func _ready() -> void:
	Data.ensure()
	theme = UiKit.theme()
	set_anchors_preset(Control.PRESET_FULL_RECT)
	if mode == "hotseat":
		picked = ["europeanHuns", "ottoman"]
		rivals = 1
	if mode == "create":
		rivals = 0
	if mode == "join":
		step = 1
	_build()


func _size() -> Dictionary:
	for m in Data.game.mapSizes:
		if m.id == size_id:
			return m
	return Data.game.mapSizes[1]


func _seats() -> int:
	if mode == "hotseat":
		return picked.size()
	return humans if mode == "create" else 1


func _max_ai() -> int:
	return maxi(0, int(_size().maxRivals) + 1 - _seats())


## A state starts with its strongest ruler, the third one
static func default_ruler(_id: String) -> int:
	return 2


func _ruler(id: String) -> int:
	return ruler_pick.get(id, default_ruler(id))


func _build() -> void:
	UiKit.clear(self)
	var bg := ColorRect.new()
	bg.color = UiKit.BG
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	for k in ["left", "right"]:
		m.add_theme_constant_override("margin_" + k, 18)
	m.add_theme_constant_override("margin_top", 24)
	m.add_theme_constant_override("margin_bottom", 18)
	add_child(m)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	m.add_child(v)
	var head := HBoxContainer.new()
	v.add_child(head)
	var back := UiKit.button("‹", _back)
	back.custom_minimum_size = Vector2(64, 64)
	head.add_child(back)
	var titles := {"ai": "Oyunu qur", "hotseat": Layout.one_device(), "create": "Oyun yarat", "join": "Oyuna qoşul"}
	var tl := UiKit.title(I18n.t(titles[mode]), 36)
	tl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(tl)
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	v.add_child(sc)
	_body = VBoxContainer.new()
	_body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_body.add_theme_constant_override("separation", 10)
	sc.add_child(_body)
	_bottom = VBoxContainer.new()
	_bottom.add_theme_constant_override("separation", 8)
	v.add_child(_bottom)
	if step == 0:
		_settings()
	else:
		_states()


func _back() -> void:
	if step == 1 and mode != "join":
		step = 0
		_build()
	else:
		App.go("online" if mode == "create" or mode == "join" else "home")


func _section(text: String) -> void:
	_body.add_child(UiKit.title(text, 26, UiKit.TEXT))


func _pills(items: Array, current, cb: Callable) -> void:
	var f := HFlowContainer.new()
	f.add_theme_constant_override("h_separation", 8)
	f.add_theme_constant_override("v_separation", 8)
	for it in items:
		var b := UiKit.button(it[1], func(): cb.call(it[0]); _build(), "main" if it[0] == current else "second")
		b.custom_minimum_size = Vector2(64, 56)
		f.add_child(b)
	_body.add_child(f)


func _note(text: String) -> void:
	_body.add_child(UiKit.label(text, 19, UiKit.DIM))


func _settings() -> void:
	_section(I18n.t("Xəritə ölçüsü"))
	_pills(Data.game.mapSizes.map(func(m): return [m.id, "%s %d×%d" % [I18n.t(m.name), m.size, m.size]]), size_id, func(id):
		size_id = id
		var sz: int = _size().size
		score_limit = 3000 if sz <= 12 else (5000 if sz <= 16 else (8000 if sz <= 20 else 12000))
		rivals = mini(rivals, _max_ai()))
	_section(I18n.t("Xəritə tipi"))
	_pills(Data.game.mapTypes.map(func(m): return [m.id, I18n.t(m.name)]), map_type, func(id): map_type = id)
	for mt in Data.game.mapTypes:
		if mt.id == map_type:
			_note(I18n.t(mt.text))
	_section(I18n.t("Qələbə"))
	_pills(Data.game.winModes.map(func(m): return [m.id, I18n.t(m.name)]), win_mode, func(id): win_mode = id)
	if win_mode == "score":
		_pills(Data.game.scoreLimits.map(func(n): return [n, "🏆 %d" % n]), score_limit, func(n): score_limit = n)
	for wm in Data.game.winModes:
		if wm.id == win_mode:
			_note(I18n.t(wm.text) + ". " + I18n.t("Müttəfiqlər birlikdə qalib gəlir."))
	if mode == "create":
		_online_settings()
	_section(I18n.t("Rəqiblər") if mode == "ai" else I18n.t("Kompüter rəqiblər"))
	var lo := 1 if mode == "ai" else 0
	rivals = clampi(rivals, lo, _max_ai())
	var nums := []
	for n in range(lo, _max_ai() + 1):
		nums.append([n, str(n)])
	_pills(nums, rivals, func(n): rivals = n)
	if rivals > 0:
		_section(I18n.t("Kompüterin çətinliyi"))
		var icons := {"easy": "🙂", "normal": "⚔️", "hard": "🔥", "khagan": "👑"}
		_pills(Data.game.difficulties.map(func(d): return [d.id, icons[d.id] + " " + I18n.t(d.name)]), difficulty, func(id): difficulty = id)
		for d in Data.game.difficulties:
			if d.id == difficulty:
				_note(I18n.t(d.text))
	_bottom.add_child(UiKit.button(I18n.t("Davam et"), func(): step = 1; _build(), "main"))


func _states() -> void:
	_section(I18n.t("Oyunçuların dövlətlərinə ardıcıllıqla toxun") if mode == "hotseat" else I18n.t("Dövlətini seç"))
	var vp := get_viewport().get_visible_rect().size
	var cols := 5 if vp.x > vp.y else 4
	for group in [["turk", I18n.t("Türk xaqanlıqları")], ["world", I18n.t("Dünya imperiyaları")]]:
		_body.add_child(UiKit.label(group[1], 20, UiKit.DIM, true))
		var grid := GridContainer.new()
		grid.columns = cols
		grid.add_theme_constant_override("h_separation", 8)
		grid.add_theme_constant_override("v_separation", 8)
		for id in Data.civ_ids:
			if Data.civs[id].group == group[0]:
				grid.add_child(_card(id))
		_body.add_child(grid)
	# the rulers of the last tapped state
	var civ: Dictionary = Data.civs[sel]
	var box := PanelContainer.new()
	box.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL, 16, UiKit.LINE))
	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 6)
	box.add_child(bv)
	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 10)
	bv.add_child(top)
	if ResourceLoader.exists("res://art/portraits/%s.webp" % sel):
		var pr := TextureRect.new()
		pr.texture = load("res://art/portraits/%s.webp" % sel)
		pr.custom_minimum_size = Vector2(72, 72)
		pr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		top.add_child(pr)
	var tv := VBoxContainer.new()
	tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(tv)
	tv.add_child(UiKit.title(I18n.civ_name(sel), 24, Color(civ.color).lightened(0.3)))
	tv.add_child(UiKit.label(" · ".join(PackedStringArray(I18n.civ_strengths(sel))), 16, UiKit.DIM))
	var info_btn := UiKit.button("? " + I18n.t("Özəlliklər"), func(): _show_civ_details(sel), "second")
	info_btn.custom_minimum_size = Vector2(130, 48)
	info_btn.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	top.add_child(info_btn)
	bv.add_child(UiKit.label(I18n.t("Hökmdarını seç"), 18, UiKit.DIM))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 6)
	var names: Array = Data.rulers[sel].get(I18n.lang, Data.rulers[sel].az)
	for i in 3:
		var title := I18n.ruler_title(sel, i)
		var b := UiKit.button(names[i] + ("\n" + title if title != "" else ""), func(): ruler_pick[sel] = i; _build(), "main" if i == _ruler(sel) else "second")
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.clip_text = true
		row.add_child(b)
	bv.add_child(row)
	_bottom.add_child(box)
	var ok := (mode != "hotseat" or picked.size() >= 2) and not busy
	var text := I18n.t("{n} oyunçu ilə başla", {"n": picked.size()}) if mode == "hotseat" else I18n.t("{king} ilə başla", {"king": names[_ruler(sel)]})
	if mode == "create":
		text = I18n.t("Oyun yarat")
	elif mode == "join":
		text = I18n.t("Qoşul") + " #" + join_code
	if busy:
		text = I18n.t("Gözlə…")
	if error != "":
		_bottom.add_child(UiKit.label(error, 20, Color("ff8a80"), true))
	_bottom.add_child(UiKit.button(text, _start, "main", ok))


func _card(id: String) -> Control:
	var c: Dictionary = Data.civs[id]
	var order := picked.find(id)
	var on: bool = order >= 0 if mode == "hotseat" else id == sel
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(0, 146)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var sb := UiKit.box(UiKit.PANEL2 if on else UiKit.PANEL, 16)
	if on:
		sb.border_color = Color(c.color)
		sb.set_border_width_all(3)
	for st in ["normal", "hover", "pressed"]:
		b.add_theme_stylebox_override(st, sb)
	var v := VBoxContainer.new()
	v.set_anchors_preset(Control.PRESET_FULL_RECT)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	b.add_child(v)
	var f := Home._flag(id, 76)
	f.mouse_filter = Control.MOUSE_FILTER_IGNORE
	f.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	v.add_child(f)
	var l := UiKit.label(I18n.civ_short(id), 16, Color(c.color).lightened(0.35) if on else UiKit.TEXT, true)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(l)
	if mode == "hotseat" and order >= 0:
		var n := UiKit.label(str(order + 1), 18, UiKit.ON_GOLD, true)
		n.add_theme_stylebox_override("normal", UiKit.box(UiKit.GOLD, 12))
		n.position = Vector2(4, 4)
		n.mouse_filter = Control.MOUSE_FILTER_IGNORE
		b.add_child(n)
	# Small "?" button in top-right corner of each card to inspect ruler/civ details
	var q := Button.new()
	q.text = "?"
	q.focus_mode = Control.FOCUS_NONE
	q.custom_minimum_size = Vector2(30, 30)
	q.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_MINSIZE, 6)
	q.add_theme_font_size_override("font_size", 15)
	for st in ["normal", "hover", "pressed"]:
		q.add_theme_stylebox_override(st, UiKit.box(UiKit.BG if st != "pressed" else UiKit.PANEL2, 15, UiKit.LINE))
	q.pressed.connect(func(): _show_civ_details(id))
	b.add_child(q)
	b.pressed.connect(func(): _tap(id))
	return b


## Popup showing full ruler & civilization traits, weakness, doctrine, starting tech and unique/boosted units
func _show_civ_details(id: String) -> void:
	var civ: Dictionary = Data.civs[id]
	var overlay := ColorRect.new()
	overlay.color = Color(0.03, 0.04, 0.1, 0.78)
	overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.gui_input.connect(func(e):
		if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
			overlay.queue_free())
	add_child(overlay)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay.add_child(center)
	var vp := get_viewport().get_visible_rect().size
	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(minf(vp.x - 48.0, 740.0), minf(vp.y - 80.0, 720.0))
	var sb := UiKit.box(UiKit.BG, 20, UiKit.LINE)
	sb.content_margin_left = 18
	sb.content_margin_right = 18
	sb.content_margin_top = 16
	sb.content_margin_bottom = 16
	panel.add_theme_stylebox_override("panel", sb)
	panel.mouse_filter = Control.MOUSE_FILTER_STOP
	center.add_child(panel)

	var wrap := VBoxContainer.new()
	wrap.add_theme_constant_override("separation", 12)
	panel.add_child(wrap)

	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	wrap.add_child(sc)

	var bv := VBoxContainer.new()
	bv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bv.add_theme_constant_override("separation", 6)
	sc.add_child(bv)

	# Header: portrait + civ name + rulers
	var hero := HBoxContainer.new()
	hero.add_theme_constant_override("separation", 14)
	bv.add_child(hero)
	if ResourceLoader.exists("res://art/portraits/%s.webp" % id):
		var pr := TextureRect.new()
		pr.texture = load("res://art/portraits/%s.webp" % id)
		pr.custom_minimum_size = Vector2(96, 96)
		pr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		pr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		hero.add_child(pr)
	var hv := VBoxContainer.new()
	hv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hero.add_child(hv)
	hv.add_child(UiKit.title(I18n.civ_name(id), 28, Color(civ.color).lightened(0.3)))
	var r_names: Array = Data.rulers[id].get(I18n.lang, Data.rulers[id].az)
	hv.add_child(UiKit.label("👑 " + ", ".join(PackedStringArray(r_names)), 16, UiKit.TEXT))
	if civ.has("startTech"):
		hv.add_child(UiKit.label(I18n.t("Başlanğıc: {tech}", {"tech": I18n.tech_name(String(civ.startTech))}), 15, UiKit.TURQ))

	# Strengths & weakness
	bv.add_child(UiKit.title(I18n.t("Güclü tərəflər"), 20, UiKit.GOLD))
	for s in I18n.civ_strengths(id):
		bv.add_child(UiKit.label("✅ " + String(s), 16, UiKit.TEXT))
	var weak := String(civ.get("weakness", ""))
	if weak != "":
		bv.add_child(UiKit.label("❌ " + I18n.t(weak), 16, Color("ff8a80")))

	# Doctrine
	var doc = civ.get("doctrine")
	if doc is Array and doc.size() >= 2:
		bv.add_child(UiKit.title(I18n.t("Doktrina"), 20, UiKit.GOLD))
		bv.add_child(UiKit.label("➕ " + I18n.t(String(doc[0])), 16, UiKit.TEXT))
		bv.add_child(UiKit.label("➖ " + I18n.t(String(doc[1])), 16, UiKit.DIM))

	# Unique techs
	var tree := Data.tree_for(id)
	var uniq_techs := []
	for x in tree:
		if x.get("unique", false):
			uniq_techs.append(x)
	if uniq_techs.size() > 0:
		bv.add_child(UiKit.title(I18n.t("Xüsusi araşdırmalar"), 20, UiKit.GOLD))
		for x in uniq_techs:
			bv.add_child(UiKit.label("⭐ " + I18n.tech_name(String(x.id)) + " — " + I18n.tech_text(String(x.id)), 15, UiKit.TEXT))

	# Unit overrides / stats
	var unit_overrides: Dictionary = civ.get("units", {})
	var base_units: Dictionary = Data.units.get("base", Data.units)
	var shown_units := []
	for x in uniq_techs:
		for uu in x.get("unlocksUnits", []):
			if not shown_units.has(uu):
				shown_units.append(uu)
	for ut in unit_overrides.keys():
		if not shown_units.has(ut):
			shown_units.append(ut)
	if shown_units.size() > 0:
		bv.add_child(UiKit.title(I18n.t("Xüsusi və gücləndirilmiş ordu"), 20, UiKit.GOLD))
		for ut in shown_units:
			var base_st: Dictionary = base_units.get(ut, {})
			var over: Dictionary = unit_overrides.get(ut, {})
			var hp = over.get("hp", base_st.get("hp", 0))
			var atk = over.get("attack", base_st.get("attack", 0))
			var def = over.get("defense", base_st.get("defense", 0))
			var mv = over.get("move", base_st.get("move", 0))
			var rng = over.get("range", base_st.get("range", 0))
			var line := "⭐ %s — ❤️%s · ⚔️%s · 🛡️%s · 👣%s · 🎯%s" % [I18n.unit_name(String(ut), id), str(hp), str(atk), str(def), str(mv), str(rng)]
			bv.add_child(UiKit.label(line, 15, UiKit.TEXT))

	# Action buttons
	var btns := HBoxContainer.new()
	btns.add_theme_constant_override("separation", 10)
	wrap.add_child(btns)
	var close_b := UiKit.button(I18n.t("Bağla"), func(): overlay.queue_free(), "second")
	close_b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btns.add_child(close_b)
	var pick_b := UiKit.button(I18n.t("Seç"), func(): overlay.queue_free(); _tap(id), "main")
	pick_b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btns.add_child(pick_b)


func _tap(id: String) -> void:
	sel = id
	if mode == "hotseat":
		if picked.has(id):
			picked.erase(id)
		elif picked.size() < 8:
			picked.append(id)
		rivals = mini(rivals, _max_ai())
	_build()


## Online game settings: people, alliances, turn time
func _online_settings() -> void:
	_section(I18n.t("Oyun növü"))
	_pills([["public", "🌍 " + I18n.t("Hamıya açıq")], ["private", "🔒 " + I18n.t("Gizli")]], visibility, func(v): visibility = v)
	_note(I18n.t("Oyun açıq oyunlar siyahısına düşür, istənilən oyunçu qoşula bilər.") if visibility == "public" else I18n.t("Oyun siyahıda görünmür, yalnız otaq kodu ilə girmək olar."))
	_section(I18n.t("Neçə nəfər oynayacaq (insan)"))
	var nums := []
	for n in range(2, 9):
		nums.append([n, str(n)])
	_pills(nums, humans, func(n):
		humans = n
		rivals = mini(rivals, _max_ai()))
	_section(I18n.t("İttifaq modu"))
	var f := HFlowContainer.new()
	f.add_theme_constant_override("h_separation", 8)
	f.add_theme_constant_override("v_separation", 8)
	var cur := team_size if _team_ok(team_size) else 0
	for n in [0, 2, 3, 4]:
		var b := UiKit.button(I18n.t("{n} nəfərlik", {"n": n}) if n else I18n.t("Yox"), func(): team_size = n; _build(), "main" if n == cur else "second", n == 0 or _team_ok(n))
		b.custom_minimum_size = Vector2(64, 56)
		f.add_child(b)
	_body.add_child(f)
	if _team_ok(team_size):
		var k := ceili(float(humans) / team_size)
		_note(I18n.t("{k} ittifaq, hər biri {n} nəfər. Gözləmə otağında hər kəs istədiyi ittifaqa keçir, qalanları oyun təsadüfi bölür. Sonda qalan ittifaq birlikdə qalib olur.", {"k": k, "n": team_size}) if k > 1 else I18n.t("Hamınız bir ittifaqsınız: birlikdə kompüterə qarşı."))
	else:
		_note(I18n.t("Hər kəs özü üçün oynayır."))
	_section(I18n.t("Tur vaxtı"))
	_pills(Net.TURN_TIMES.map(func(t): return [t[0], I18n.t(t[1])]), turn_seconds, func(n): turn_seconds = n)


## an alliance size works if it fits the players, and one single alliance needs computer rivals
func _team_ok(n: int) -> bool:
	return n >= 2 and n <= humans and (ceili(float(humans) / n) > 1 or rivals > 0)


func _start_online() -> void:
	busy = true
	error = ""
	_build()
	var r: Dictionary
	if mode == "create":
		r = await Net.call_api("POST", "/api/games", {
			"civId": sel, "ruler": _ruler(sel), "sizeId": size_id, "aiCount": rivals, "maxHumans": humans,
			"turnSeconds": turn_seconds, "mapType": map_type, "winMode": win_mode, "scoreLimit": score_limit,
			"difficulty": difficulty, "teamSize": team_size if _team_ok(team_size) else null,
			"visibility": visibility,
		})
	else:
		r = await Net.call_api("POST", "/api/games/join", {"code": join_code, "civId": sel, "ruler": _ruler(sel)})
	busy = false
	if not r.ok:
		error = r.error
		_build()
		return
	Lobby.game_id = r.data.id
	App.go("lobby")


func _start() -> void:
	if mode == "create" or mode == "join":
		_start_online()
		return
	var people: Array = picked if mode == "hotseat" else [sel]
	var players := []
	for i in people.size():
		players.append({"civId": people[i], "isAI": false, "ruler": _ruler(people[i]), "name": "Oyunçu %d" % (i + 1) if people.size() > 1 else "Sən"})
	var others: Array = Data.civ_ids.filter(func(c): return not people.has(c))
	others.shuffle()
	for i in rivals:
		players.append({"civId": others[i], "isAI": true})
	App.new_game({
		"seed": randi() % 1000000000,
		"size": int(_size().size),
		"mapType": map_type,
		"winMode": win_mode,
		"scoreLimit": score_limit,
		"difficulty": difficulty,
		"players": players,
	}, mode)