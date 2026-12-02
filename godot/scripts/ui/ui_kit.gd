class_name UiKit
extends RefCounted
## Tengri look (claude/tengri-dizayn.md): night-sky navy, gold for the one main action,
## turquoise for info, parchment text. Commissioner for the interface, Alegreya for titles.

const BG := Color("121733")
const PANEL := Color("1b2246")
const PANEL2 := Color("29315e")
const GOLD := Color("e9b949")
const GOLD_DEEP := Color("b8862b")
const ON_GOLD := Color("1d1733")
const TURQ := Color("3fb8af")
const TEXT := Color("f3e9d2")
const DIM := Color("a3a8c6")
const DANGER := Color("d0453a")
const OK := Color("57a85a")
const LINE := Color(0.91, 0.73, 0.29, 0.35)

static var _fonts := {}
static var _theme: Theme


static func font(name: String) -> FontFile:
	if not _fonts.has(name):
		# load() and not load_dynamic_font(): in an exported game only the imported font is packed
		var f: FontFile = load("res://fonts/%s.ttf" % name)
		# emoji and symbols come from bundled fonts: the web build has no system fonts
		if not name.begins_with("Noto"):
			f.fallbacks = [font("NotoEmoji"), font("NotoSansSymbols2"), font("NotoSansMath")]
		_fonts[name] = f
	return _fonts[name]


static func theme() -> Theme:
	if _theme != null:
		return _theme
	var t := Theme.new()
	t.default_font = font("Commissioner_500Medium")
	t.default_font_size = roundi(22 * App.text_factor())
	t.set_color("font_color", "Label", TEXT)
	t.set_stylebox("panel", "PanelContainer", box(PANEL, 18))
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(1, 1, 1, 0.25)
	sb.set_corner_radius_all(4)
	t.set_stylebox("grabber", "VScrollBar", sb)
	t.set_stylebox("grabber_highlight", "VScrollBar", sb)
	t.set_stylebox("scroll", "VScrollBar", StyleBoxEmpty.new())
	_theme = t
	return t


## Forget the theme so the next screen gets one with the new text size
static func retheme() -> void:
	_theme = null


static func box(c: Color, radius := 14, border := Color(0, 0, 0, 0), bottom := 0) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = c
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = 16
	sb.content_margin_right = 16
	sb.content_margin_top = 10
	sb.content_margin_bottom = 10
	if border.a > 0:
		sb.border_color = border
		sb.set_border_width_all(1)
	if bottom > 0:
		sb.border_color = GOLD_DEEP
		sb.border_width_bottom = bottom
	return sb


static func label(text: String, size := 22, color := TEXT, bold := false) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	if bold:
		l.add_theme_font_override("font", font("Commissioner_700Bold"))
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l


static func title(text: String, size := 30, color := GOLD) -> Label:
	var l := label(text, size, color)
	l.add_theme_font_override("font", font("Alegreya_800ExtraBold"))
	return l


## kind: "main" (gold), "second" (navy), "danger"
static func button(text: String, cb: Callable, kind := "second", enabled := true) -> Button:
	var b := Button.new()
	b.text = text
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(0, 64)
	b.add_theme_font_override("font", font("Commissioner_700Bold"))
	b.add_theme_font_size_override("font_size", 22)
	var bg := GOLD if kind == "main" else (DANGER if kind == "danger" else PANEL2)
	var fg := ON_GOLD if kind == "main" else TEXT
	var bottom := 4 if kind == "main" else 0
	b.add_theme_stylebox_override("normal", box(bg, 14, LINE if kind == "second" else Color(0, 0, 0, 0), bottom))
	b.add_theme_stylebox_override("hover", box(bg.lightened(0.06), 14, LINE if kind == "second" else Color(0, 0, 0, 0), bottom))
	b.add_theme_stylebox_override("pressed", box(bg.darkened(0.15), 14))
	b.add_theme_stylebox_override("disabled", box(bg.darkened(0.35), 14))
	for st in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(st, fg)
	b.add_theme_color_override("font_disabled_color", fg.darkened(0.45))
	b.disabled = not enabled
	b.pressed.connect(_click)
	b.pressed.connect(cb)
	return b


## A menu button in the look of the home screen mock-up: a gold (main) or navy plate with a gold rim,
## an icon on the left behind a thin divider, the label in the title font, and an optional
## turquoise note on the right ("Tur 31"). `icon` is a texture (a gold menu icon or a portrait).
static func menu_button(icon: Texture2D, text: String, cb: Callable, main := false, note := "") -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.flat = true
	b.custom_minimum_size = Vector2(0, 64)
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	for st in ["normal", "hover", "pressed", "focus", "disabled"]:
		b.add_theme_stylebox_override(st, StyleBoxEmpty.new())
	b.pressed.connect(_click)
	b.pressed.connect(cb)
	# the plate from the mock-up: its two carved ends and a plain middle that stretches
	var parts := plate_parts("plate_gold" if main else "plate_navy")
	b.draw.connect(func():
		var mode := b.get_draw_mode()
		var down := mode == BaseButton.DRAW_PRESSED or mode == BaseButton.DRAW_HOVER_PRESSED
		var tint := Color(1.08, 1.08, 1.08) if mode == BaseButton.DRAW_HOVER else Color.WHITE
		draw_plate(b, parts, Rect2(Vector2(0, 2.0 if down else 0.0), b.size), tint))
	var fg := ON_GOLD if main else TEXT
	var line_col := Color("6b4c16") if main else Color(GOLD, 0.7)
	var h := HBoxContainer.new()
	h.set_anchors_preset(Control.PRESET_FULL_RECT)
	h.offset_left = 30
	h.offset_right = -30
	h.add_theme_constant_override("separation", 14)
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(h)
	var ic := TextureRect.new()
	ic.texture = icon
	ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	ic.custom_minimum_size = Vector2(60, 52)
	ic.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(ic)
	h.add_child(_vline(line_col))
	var l := label(text, 27, fg)
	l.name = "Text"
	l.add_theme_font_override("font", font("Alegreya_800ExtraBold"))
	l.autowrap_mode = TextServer.AUTOWRAP_OFF
	l.clip_text = true
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	h.add_child(l)
	if note != "":
		h.add_child(_vline(line_col))
		var n := label(note, 20, TURQ if not main else ON_GOLD)
		n.add_theme_font_override("font", font("Alegreya_800ExtraBold"))
		n.autowrap_mode = TextServer.AUTOWRAP_OFF
		n.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		n.mouse_filter = Control.MOUSE_FILTER_IGNORE
		h.add_child(n)
	else:
		# keep the label centred on the plate: as wide on the right as the icon on the left
		var pad := Control.new()
		pad.custom_minimum_size.x = 60 + 16
		pad.mouse_filter = Control.MOUSE_FILTER_IGNORE
		h.add_child(pad)
	return b


static func _vline(c: Color) -> ColorRect:
	var r := ColorRect.new()
	r.color = c
	r.custom_minimum_size = Vector2(2, 34)
	r.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r


## A plate in three parts (res://art/ui/<kind>_l / _m / _r, cut from the mock-ups, see plate_parts): the ends keep
## their shape at any height, the middle stretches to the width
static func draw_plate(ci: CanvasItem, parts: Array, r: Rect2, tint := Color.WHITE) -> void:
	if parts.size() < 3 or parts[0] == null or parts[1] == null or parts[2] == null:
		return
	var l: Texture2D = parts[0]
	var m: Texture2D = parts[1]
	var rr: Texture2D = parts[2]
	var k := r.size.y / float(l.get_height())
	var lw := l.get_width() * k
	var rw := rr.get_width() * k
	ci.draw_texture_rect(l, Rect2(r.position, Vector2(lw, r.size.y)), false, tint)
	ci.draw_texture_rect(m, Rect2(r.position + Vector2(lw - 1.0, 0), Vector2(maxf(0.0, r.size.x - lw - rw + 2.0), r.size.y)), false, tint)
	ci.draw_texture_rect(rr, Rect2(r.position + Vector2(r.size.x - rw, 0), Vector2(rw, r.size.y)), false, tint)


## The three pictures of a plate, loaded up front (a texture first loaded inside a draw call shows white)
static func plate_parts(kind: String) -> Array:
	return [art(kind + "_l"), art(kind + "_m"), art(kind + "_r")]


## A button that is just a picture from res://art/ui (gear, zoom, centre, globe); lighter on hover
static func picture_button(name: String, cb: Callable, size: Vector2) -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.flat = true
	b.custom_minimum_size = size
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	for st in ["normal", "hover", "pressed", "focus", "disabled"]:
		b.add_theme_stylebox_override(st, StyleBoxEmpty.new())
	b.pressed.connect(_click)
	b.pressed.connect(cb)
	var tex := art(name)
	b.draw.connect(func():
		var mode := b.get_draw_mode()
		var down := mode == BaseButton.DRAW_PRESSED or mode == BaseButton.DRAW_HOVER_PRESSED
		var tint := Color(1.12, 1.12, 1.12) if mode == BaseButton.DRAW_HOVER else Color.WHITE
		if tex != null:
			b.draw_texture_rect(tex, Rect2(Vector2(0, 1.5 if down else 0.0), b.size), false, tint))
	return b


## A round button with a gold rim and an icon (the language globe, the in-game gear and zoom)
static func round_icon_button(icon: Texture2D, cb: Callable, size := 64.0, tint := Color.WHITE) -> Button:
	var b := Button.new()
	b.focus_mode = Control.FOCUS_NONE
	b.custom_minimum_size = Vector2(size, size)
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	for st in ["normal", "hover", "pressed", "focus", "disabled"]:
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(0.071, 0.09, 0.2, 0.92) if st != "hover" else Color(0.11, 0.14, 0.28, 0.95)
		if st == "pressed":
			sb.bg_color = PANEL2
		sb.set_corner_radius_all(int(size / 2.0))
		sb.set_border_width_all(2)
		sb.border_color = GOLD if st != "disabled" else Color(GOLD, 0.35)
		sb.shadow_color = Color(0, 0, 0, 0.4)
		sb.shadow_size = 4
		sb.shadow_offset = Vector2(0, 2)
		b.add_theme_stylebox_override(st, sb)
	b.pressed.connect(_click)
	b.pressed.connect(cb)
	var ic := TextureRect.new()
	ic.texture = icon
	ic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	ic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	ic.modulate = tint
	ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ic.set_anchors_preset(Control.PRESET_FULL_RECT)
	var pad := size * 0.22
	ic.offset_left = pad
	ic.offset_top = pad
	ic.offset_right = -pad
	ic.offset_bottom = -pad
	b.add_child(ic)
	return b


## Settings: text size in five steps (the middle is the default) and the three sound switches.
## `on_text` runs after the text size changed (the screen rebuilds itself with the new size).
static func open_settings(host: Control, on_text: Callable) -> void:
	var cover := ColorRect.new()
	cover.color = Color(0, 0, 0, 0.6)
	cover.set_anchors_preset(Control.PRESET_FULL_RECT)
	cover.gui_input.connect(func(e: InputEvent):
		if (e is InputEventMouseButton or e is InputEventScreenTouch) and e.pressed:
			cover.queue_free())
	host.add_child(cover)
	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cover.add_child(center)
	var panel := PanelContainer.new()
	var ps := box(PANEL, 18, GOLD)
	ps.set_border_width_all(2)
	panel.add_theme_stylebox_override("panel", ps)
	panel.custom_minimum_size.x = minf(560.0, host.get_viewport_rect().size.x - 40.0)
	panel.gui_input.connect(func(e: InputEvent): panel.accept_event())
	center.add_child(panel)
	var m := MarginContainer.new()
	for k in ["left", "right", "top", "bottom"]:
		m.add_theme_constant_override("margin_" + k, 20)
	panel.add_child(m)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	m.add_child(v)
	var t := title(I18n.t("Ayarlar"), 30)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)
	v.add_child(label(I18n.t("Yazı ölçüsü"), 20, GOLD, true))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	v.add_child(row)
	for i in 5:
		var n := i - 2
		var on := n == App.text_size
		var b := button("A", func():
			App.set_text_size(n)
			cover.queue_free()
			on_text.call(), "main" if on else "second")
		b.add_theme_font_override("font", font("Alegreya_800ExtraBold"))
		b.add_theme_font_size_override("font_size", 16 + i * 5)
		b.set_meta("ts", true)  # the five "A"s keep their own sizes
		b.custom_minimum_size = Vector2(0, 64)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		row.add_child(b)
	var names := ["Çox kiçik", "Kiçik", "Orta", "Böyük", "Çox böyük"]
	var cur := label(I18n.t(names[App.text_size + 2]) + " · " + I18n.t("Xaqanların Savaşı"), 20, DIM)
	cur.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(cur)
	v.add_child(label(I18n.t("Səs"), 20, GOLD, true))
	for o in [["sfx", "Effektlər"], ["music", "Musiqi"], ["voice", "Səs cavabı"]]:
		var key: String = o[0]
		var on: bool = Sfx.get(key)
		var sb := button(("✓ " if on else "✕ ") + I18n.t(o[1]), func(): pass, "main" if on else "second")
		sb.pressed.connect(func():
			Sfx.set_option(key, not Sfx.get(key))
			cover.queue_free()
			open_settings(host, on_text))
		v.add_child(sb)
	v.add_child(button(I18n.t("Bağla"), func(): cover.queue_free()))


## A picture from res://art/ui (the menu icons, the logo, the menu background)
static func art(name: String) -> Texture2D:
	for ext in ["png", "webp"]:
		var p := "res://art/ui/%s.%s" % [name, ext]
		if ResourceLoader.exists(p):
			return load(p)
	return null


## The button click (found in the tree: headless test scripts compile without the autoloads)
static func _click() -> void:
	var tree := Engine.get_main_loop() as SceneTree
	var s = tree.root.get_node_or_null("Sfx") if tree != null else null
	if s != null:
		s.click()


## "🍖2 🪵1" from a cost dictionary
static func cost_text(cost: Dictionary) -> String:
	var parts := PackedStringArray()
	for k in ["food", "wood", "stone", "gold"]:
		if cost.get(k, 0):
			parts.append(Diplomacy.RES_ICON[k] + str(cost[k]))
	return " ".join(parts) if parts.size() else I18n.t("pulsuz")


static func clear(n: Node) -> void:
	for c in n.get_children():
		n.remove_child(c)
		c.queue_free()


## A text field in the Tengri look (secret = password dots)
static func input(placeholder: String, text := "", secret := false) -> LineEdit:
	var e := LineEdit.new()
	e.placeholder_text = placeholder
	e.text = text
	e.secret = secret
	e.custom_minimum_size = Vector2(0, 64)
	e.add_theme_font_size_override("font_size", 24)
	e.add_theme_color_override("font_color", TEXT)
	e.add_theme_color_override("font_placeholder_color", DIM.darkened(0.2))
	e.add_theme_color_override("caret_color", GOLD)
	e.add_theme_stylebox_override("normal", box(PANEL, 12, LINE))
	e.add_theme_stylebox_override("focus", box(PANEL2, 12, GOLD))
	e.virtual_keyboard_enabled = true
	e.virtual_keyboard_type = LineEdit.KEYBOARD_TYPE_PASSWORD if secret else LineEdit.KEYBOARD_TYPE_DEFAULT
	e.set("virtual_keyboard_show_on_focus", true)
	e.focus_mode = Control.FOCUS_ALL
	e.mouse_filter = Control.MOUSE_FILTER_STOP
	if OS.has_feature("web") and DisplayServer.is_touchscreen_available():
		e.set_meta("_last_prompt", 0)
		e.gui_input.connect(func(ev: InputEvent):
			var tapped: bool = (ev is InputEventScreenTouch and ev.pressed) or (ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT)
			if not tapped:
				return
			var now: int = Time.get_ticks_msec()
			if now - int(e.get_meta("_last_prompt", 0)) < 450:
				return
			e.set_meta("_last_prompt", now)
			var js: String = "window.prompt(%s, %s)" % [JSON.stringify(placeholder), JSON.stringify("" if secret else e.text)]
			var res = JavaScriptBridge.eval(js)
			if res != null:
				e.text = str(res)
				e.text_changed.emit(e.text)
		)
	return e


## A full screen: background, header with "‹" and a title, a scrolling body and a bottom bar.
## Returns [body: VBoxContainer, bottom: VBoxContainer]
static func page(root: Control, title_text: String, back: Callable) -> Array:
	clear(root)
	var bg := ColorRect.new()
	bg.color = BG
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(bg)
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	for k in ["left", "right"]:
		m.add_theme_constant_override("margin_" + k, 18)
	m.add_theme_constant_override("margin_top", 24)
	m.add_theme_constant_override("margin_bottom", 18)
	root.add_child(m)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	m.add_child(v)
	var head := HBoxContainer.new()
	v.add_child(head)
	var b := button("‹", back)
	b.custom_minimum_size = Vector2(64, 64)
	head.add_child(b)
	var tl := title(title_text, 36)
	tl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(tl)
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	v.add_child(sc)
	var body := VBoxContainer.new()
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 10)
	sc.add_child(body)
	var bottom := VBoxContainer.new()
	bottom.add_theme_constant_override("separation", 8)
	v.add_child(bottom)
	return [body, bottom]
