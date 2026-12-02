class_name Home
extends Control
## The home screen: continue the saved game, a new game against the computer or on one phone,
## online (account → my games), the language and the sound switches.


func _ready() -> void:
	Data.ensure()
	theme = UiKit.theme()
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_build()
	# the PC layout may give the screen a centred column: lay out again once the real size is known
	resized.connect(func():
		if absf(size.x - _built_for.x) > 1.0 or absf(size.y - _built_for.y) > 1.0:
			_build())


var _built_for := Vector2.ZERO


func _build() -> void:
	UiKit.clear(self)
	var vs := size if size.x > 0.0 and size.y > 0.0 else get_viewport_rect().size
	_built_for = size
	# a wide (PC) window is short: less air, the menu in a centred column
	var wide := vs.x > vs.y
	# a PC window (wide, or the centred column of the PC layout) is short: smaller buttons, no extra air
	var short := wide or vs.y < 1100.0
	var bg := ColorRect.new()
	bg.color = UiKit.BG
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	# the steppe at night: stars, the rising sun over the mountains, yurts; it fades into the navy below
	var pic := TextureRect.new()
	pic.texture = UiKit.art("menu_bg")
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	pic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(pic)
	if wide:
		pic.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	else:
		pic.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
		pic.offset_bottom = vs.x * 1100.0 / 853.0

	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	var side := maxf(28.0, (vs.x - 600.0) / 2.0) if wide else 34.0
	for k in ["left", "right"]:
		m.add_theme_constant_override("margin_" + k, int(side))
	m.add_theme_constant_override("margin_top", 14 if short else 36)
	m.add_theme_constant_override("margin_bottom", 12 if short else 30)
	add_child(m)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8 if short else 14)
	m.add_child(v)

	# the logo fills the room the buttons leave (the real logo, godot/icon.png without its square)
	var logo := TextureRect.new()
	logo.texture = UiKit.art("logo")
	logo.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	logo.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	logo.custom_minimum_size.y = 120 if short else 240
	logo.size_flags_vertical = Control.SIZE_EXPAND_FILL
	logo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	v.add_child(logo)
	# leave the scene with the sun and the yurts visible between the logo and the buttons
	var air := Control.new()
	air.custom_minimum_size.y = 0.0 if short else vs.x * 0.30
	air.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(air)

	var saved = App.load_save()
	var first := UiKit.menu_button(UiKit.art("swords_dark"), I18n.t("Kompüterə qarşı"), func(): _setup("ai"), true)
	v.add_child(first)
	if not wide:
		# on a shorter screen the picture slides up so the yurts still stand just above the first button
		var fit := func():
			var h := vs.x * 1100.0 / 853.0
			var top := minf(0.0, first.global_position.y - 6.0 - h * 885.0 / 1100.0)
			pic.offset_top = top
			pic.offset_bottom = top + h
		first.item_rect_changed.connect(fit)
	v.add_child(UiKit.menu_button(UiKit.art("people"), I18n.t("Online"), func(): App.go("online" if Net.logged_in() else "account")))
	if saved != null:
		var st: Dictionary = saved.state
		var human = null
		for p in st.players:
			if not p.isAI:
				human = p
				break
		var face: Texture2D = UiKit.art("phone") if saved.get("mode") == "hotseat" or human == null else _portrait(human)
		v.add_child(UiKit.menu_button(face, I18n.t("Davam et"), App.continue_game, false, I18n.t("Tur {n}", {"n": st.round})))
	v.add_child(UiKit.menu_button(UiKit.art("phone"), I18n.t(Layout.one_device()), func(): _setup("hotseat")))
	v.add_child(UiKit.menu_button(UiKit.art("compass"), I18n.t("Təlim"), App.start_tutorial))
	# rulers are bought where they are picked: the state and ruler choice of a new game
	v.add_child(UiKit.menu_button(UiKit.art("crown"), I18n.t("Xaqanlar mağazası"), func(): _setup("ai")))
	v.add_child(UiKit.menu_button(UiKit.art("profile"), I18n.t("Profil"), func(): App.go("profile" if Net.logged_in() else "account")))

	if short:
		for c in v.get_children():
			if c is Button:
				c.custom_minimum_size.y = 56
	# sound: effects, music, the soldiers' answer
	var snd := HBoxContainer.new()
	snd.add_theme_constant_override("separation", 8)
	for o in [["sfx", "🔊 " + I18n.t("Effektlər")], ["music", "🎵 " + I18n.t("Musiqi")], ["voice", "🗣 " + I18n.t("Səs cavabı")]]:
		var on: bool = Sfx.get(o[0])
		var b := UiKit.button(o[1], func(): Sfx.set_option(o[0], not Sfx.get(o[0])); _build(), "main" if on else "second")
		b.custom_minimum_size = Vector2(0, 46)
		b.add_theme_font_size_override("font_size", 16)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.clip_text = true
		snd.add_child(b)
	v.add_child(snd)
	# a thin gold rule with a diamond, then the line about the game
	var rule := Control.new()
	rule.custom_minimum_size.y = 14
	rule.draw.connect(func():
		var w := rule.size.x
		var y := rule.size.y / 2.0
		rule.draw_line(Vector2(w * 0.08, y), Vector2(w * 0.92, y), Color(UiKit.GOLD, 0.6), 1.5)
		var c := Vector2(w / 2.0, y)
		rule.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -6), c + Vector2(9, 0), c + Vector2(0, 6), c + Vector2(-9, 0)]), UiKit.GOLD))
	v.add_child(rule)
	var note_text := "{n} xalq · kompüterə qarşı, bir kompüterdə və ya online" if Layout.is_pc() else "{n} xalq · kompüter, bir telefonda və ya online"
	var note := UiKit.label(I18n.t(note_text, {"n": Data.civ_ids.size()}), 17, UiKit.GOLD)
	note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(note)

	# one language button in the top-right corner; the list comes from App.LANGS (add a language there)
	var lang_btn := UiKit.round_icon_button(UiKit.art("globe"), _open_langs, 64.0)
	lang_btn.tooltip_text = I18n.lang.to_upper()
	var code := UiKit.label(I18n.lang.to_upper(), 13, UiKit.GOLD, true)
	code.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	code.autowrap_mode = TextServer.AUTOWRAP_OFF
	code.mouse_filter = Control.MOUSE_FILTER_IGNORE
	code.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	code.offset_top = 2
	code.offset_bottom = 20
	code.grow_vertical = Control.GROW_DIRECTION_END
	lang_btn.add_child(code)
	lang_btn.anchor_left = 1.0
	lang_btn.anchor_right = 1.0
	lang_btn.offset_left = -84
	lang_btn.offset_right = -20
	lang_btn.offset_top = 20
	lang_btn.offset_bottom = 84
	add_child(lang_btn)


## The ruler of the saved game, for the "Davam et" button
static func _portrait(p: Dictionary) -> Texture2D:
	var path := "res://art/portraits/%s_%d.webp" % [p.civId, int(p.get("ruler", 2))]
	return load(path) if ResourceLoader.exists(path) else MapArt.portrait(p.civId)


## The language list: a dim cover with one button per language; tapping outside closes it
func _open_langs() -> void:
	var cover := ColorRect.new()
	cover.color = Color(0, 0, 0, 0.6)
	cover.set_anchors_preset(Control.PRESET_FULL_RECT)
	cover.gui_input.connect(func(e: InputEvent):
		if (e is InputEventMouseButton or e is InputEventScreenTouch) and e.pressed:
			cover.queue_free())
	add_child(cover)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cover.add_child(center)
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL, 18, UiKit.LINE))
	center.add_child(panel)
	var m := MarginContainer.new()
	for k in ["left", "right", "top", "bottom"]:
		m.add_theme_constant_override("margin_" + k, 18)
	panel.add_child(m)
	var list := VBoxContainer.new()
	list.add_theme_constant_override("separation", 8)
	m.add_child(list)
	list.add_child(UiKit.title(I18n.t("Dil"), 26))
	for l in App.LANGS:
		var b := UiKit.button(l[1], func(): App.set_lang(l[0]); _build(), "main" if I18n.lang == l[0] else "second")
		b.custom_minimum_size = Vector2(280, 56)
		list.add_child(b)


func _setup(mode: String) -> void:
	Setup.mode = mode
	App.go("setup")


static func _flag(id: String, size: int) -> TextureRect:
	var r := TextureRect.new()
	var path := "res://art/flags/%s.webp" % id
	if not ResourceLoader.exists(path):
		path = "res://art/flags/%s.png" % id
	r.texture = load(path)
	r.custom_minimum_size = Vector2(size, size)
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	return r