class_name Home
extends Control
## The home screen: continue the saved game, a new game against the computer or on one phone,
## online (account → my games), the language and the sound switches.


func _ready() -> void:
	Data.ensure()
	theme = UiKit.theme()
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_build()


func _build() -> void:
	UiKit.clear(self)
	var bg := ColorRect.new()
	bg.color = UiKit.BG
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(bg)
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	for k in ["left", "right"]:
		m.add_theme_constant_override("margin_" + k, 28)
	# a wide (PC) window is short: less air above and below
	var wide := get_viewport_rect().size.x > get_viewport_rect().size.y
	m.add_theme_constant_override("margin_top", 24 if wide else 60)
	m.add_theme_constant_override("margin_bottom", 16 if wide else 40)
	add_child(m)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10 if wide else 14)
	m.add_child(v)

	# a ring of flags around the name
	var flags := HFlowContainer.new()
	flags.alignment = FlowContainer.ALIGNMENT_CENTER
	flags.add_theme_constant_override("h_separation", 6)
	for id in ["gokturk", "ottoman", "safavid", "seljuk", "greatHuns", "timurid", "goldenHorde", "mongols"]:
		flags.add_child(_flag(id, 44 if wide else 56))
	v.add_child(flags)
	var name := UiKit.title("Tengri", 60 if wide else 72)
	name.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(name)
	var sub := UiKit.label(I18n.t("Xaqanların Savaşı"), 26, UiKit.TEXT)
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(sub)
	var gap := Control.new()
	gap.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(gap)

	var saved = App.load_save()
	if saved != null:
		var st: Dictionary = saved.state
		var human = null
		for p in st.players:
			if not p.isAI:
				human = p
				break
		var what: String = I18n.t(Layout.one_device()) if saved.get("mode") == "hotseat" else (I18n.civ_short(human.civId) if human != null else "")
		var b := UiKit.button("%s\n%s · %s" % [I18n.t("Davam et"), what, I18n.t("Tur {n}", {"n": st.round})], App.continue_game, "main")
		b.custom_minimum_size.y = 80 if wide else 96
		v.add_child(b)
	v.add_child(UiKit.button(I18n.t("Yeni oyun: kompüterə qarşı") if saved != null else I18n.t("Kompüterə qarşı"), func(): _setup("ai"), "second" if saved != null else "main"))
	v.add_child(UiKit.button(I18n.t(Layout.one_device()), func(): _setup("hotseat")))
	v.add_child(UiKit.button("📖 " + I18n.t("Təlim"), App.start_tutorial))
	var online := UiKit.button("🌐 " + I18n.t("Online"), func(): App.go("online" if Net.logged_in() else "account"))
	v.add_child(online)

	# sound: effects, music, the soldiers' answer
	var snd := HBoxContainer.new()
	snd.add_theme_constant_override("separation", 8)
	for o in [["sfx", "🔊 " + I18n.t("Effektlər")], ["music", "🎵 " + I18n.t("Musiqi")], ["voice", "🗣 " + I18n.t("Səs cavabı")]]:
		var on: bool = Sfx.get(o[0])
		var b := UiKit.button(o[1], func(): Sfx.set_option(o[0], not Sfx.get(o[0])); _build(), "main" if on else "second")
		b.custom_minimum_size = Vector2(0, 52)
		b.add_theme_font_size_override("font_size", 18)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.clip_text = true
		snd.add_child(b)
	v.add_child(snd)
	var note_text := "{n} xalq · kompüterə qarşı, bir kompüterdə və ya online" if Layout.is_pc() else "{n} xalq · kompüter, bir telefonda və ya online"
	var note := UiKit.label(I18n.t(note_text, {"n": Data.civ_ids.size()}), 18, UiKit.DIM)
	note.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(note)

	# one language button in the top-right corner; the list comes from App.LANGS (add a language there)
	var lang_btn := UiKit.button("🌍 " + I18n.lang.to_upper() + " ▾", _open_langs)
	lang_btn.custom_minimum_size = Vector2(120, 52)
	if wide:
		lang_btn.anchor_left = 1.0
		lang_btn.anchor_right = 1.0
		lang_btn.offset_left = -136
		lang_btn.offset_right = -16
		lang_btn.offset_top = 16
		lang_btn.offset_bottom = 68
		add_child(lang_btn)
	else:
		# a tall phone screen has room: its own row above the flags
		var top := HBoxContainer.new()
		top.alignment = BoxContainer.ALIGNMENT_END
		top.add_child(lang_btn)
		v.add_child(top)
		v.move_child(top, 0)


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