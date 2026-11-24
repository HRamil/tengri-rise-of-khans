class_name Tutorial
extends PanelContainer
## The first game, step by step: a card at the top tells what to do; the step moves on by itself
## when the player does it (the game emits ordered / selected / screen_opened / round_done).
## A gold ring pulses on the tile to tap, and the button to press glows. "Keç" skips a step,
## "✕" ends the lesson. Shown on the first game against the computer and from "Təlim" on the home screen.

const STEPS := [
	{"id": "intro", "manual": true},
	{"id": "king"},
	{"id": "move"},
	{"id": "city"},
	{"id": "build"},
	{"id": "villager"},
	{"id": "research"},
	{"id": "end"},
	{"id": "outro", "manual": true},
]

var g ## the game screen (game.gd)
var step := 0
var _text: Label
var _count: Label
var _next: Button
var _ring: MeshInstance3D
var _glow: Tween
var _glowing: Control


static func make(game) -> Tutorial:
	var t := Tutorial.new()
	t.g = game
	return t


func _ready() -> void:
	add_theme_stylebox_override("panel", UiKit.box(Color(UiKit.PANEL2, 0.97), 16, UiKit.GOLD))
	set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE)
	offset_left = 10
	offset_right = -10
	offset_top = 96
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	add_child(v)
	var head := HBoxContainer.new()
	v.add_child(head)
	var title := UiKit.title("📖 " + I18n.t("Təlim"), 24)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title)
	_count = UiKit.label("", 18, UiKit.DIM)
	_count.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_count.autowrap_mode = TextServer.AUTOWRAP_OFF
	head.add_child(_count)
	var close := UiKit.button("✕", finish)
	close.custom_minimum_size = Vector2(52, 44)
	close.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	head.add_child(close)
	_text = UiKit.label("", 21, UiKit.TEXT)
	v.add_child(_text)
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_END
	v.add_child(row)
	_next = UiKit.button(I18n.t("Keç"), next_step)
	_next.custom_minimum_size = Vector2(150, 48)
	row.add_child(_next)
	# the gold ring on the tile to tap
	var tor := TorusMesh.new()
	tor.inner_radius = 0.44
	tor.outer_radius = 0.52
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.albedo_color = UiKit.GOLD
	m.no_depth_test = true
	tor.material = m
	_ring = MeshInstance3D.new()
	_ring.mesh = tor
	_ring.visible = false
	g.add_child(_ring)
	g.ordered.connect(_on_order)
	g.selected.connect(_on_select)
	g.screen_opened.connect(_on_screen)
	g.round_done.connect(_on_round)
	_show()


func _process(delta: float) -> void:
	if _ring.visible:
		var k := 1.0 + 0.12 * sin(Time.get_ticks_msec() / 160.0)
		_ring.scale = Vector3(k, 1, k)


func _id() -> String:
	return STEPS[step].id


func _me() -> Dictionary:
	return Rules.player(g.plan, g.ME)


func _capital():
	for c in Rules.cities_of(g.plan, g.ME):
		if c.isCapital:
			return c
	var all := Rules.cities_of(g.plan, g.ME)
	return all[0] if all.size() else null


func _king():
	for id in g.plan.units:
		var u: Dictionary = g.plan.units[id]
		if u.owner == g.ME and u.type == "king":
			return u
	return null


## A free tile of ours next to the capital where something can be built
func _build_spot():
	var cap = _capital()
	if cap == null:
		return null
	var best = null
	for t in g.plan.tiles:
		if t.get("owner") != g.ME or t.get("cityId") or t.get("building") != null:
			continue
		if Rules.idist(t.x, t.y, cap.x, cap.y) > 1:
			continue
		var can := Rules.buildable_here(g.plan, _me(), t).filter(func(b): return b != "road")
		if can.is_empty():
			continue
		if best == null or (t.get("resource") != null and best.get("resource") == null):
			best = t
	return best


func _show() -> void:
	_count.text = "%d/%d" % [step + 1, STEPS.size()]
	_next.text = I18n.t("Davam") if STEPS[step].get("manual", false) else I18n.t("Keç")
	if _id() == "outro":
		_next.text = I18n.t("Başlayaq!")
	_ring.visible = false
	_stop_glow()
	var ruler := I18n.ruler_name(_me())
	match _id():
		"intro":
			var cap = _capital()
			_text.text = I18n.t("Xoş gəldin, {ruler}! Bu, sənin paytaxtındır. Məqsədin: şəhərləri böyütmək, torpaq tutmaq və qalib gəlmək. Gəl, ilk addımları birlikdə ataq.", {"ruler": ruler})
			if cap != null:
				_point(Vector2i(cap.x, cap.y))
		"king":
			var k = _king()
			_text.text = I18n.t("Bu, sənin hökmdarındır. Ona toxun.")
			if k != null:
				_point(Vector2i(k.x, k.y))
		"move":
			_text.text = I18n.t("İşıqlanan xanalar onun gedə biləcəyi yerlərdir. Birinə toxun — hökmdar ora gedəcək. Hər əmri \"↶\" ilə geri ala bilərsən.")
		"city":
			var cap = _capital()
			_text.text = I18n.t("İndi paytaxtına toxun. Şəhər əsgər və kəndli hazırlayır.")
			if cap != null:
				_point(Vector2i(cap.x, cap.y))
		"build":
			var spot = _build_spot()
			_text.text = I18n.t("Şəhərin yanındakı xanaya toxun və bina tik. Tarla və meyvə bağı ət, odunçu taxta, daş ocağı daş verir. Hər yeni bina şəhəri böyüdür.")
			if spot != null:
				_point(Vector2i(spot.x, spot.y))
		"villager":
			var cap = _capital()
			_text.text = I18n.t("Bina kəndlisiz işləmir. Paytaxta toxun və \"Kəndli\" hazırla — o, boş binaya özü gedəcək.")
			if cap != null:
				_point(Vector2i(cap.x, cap.y))
		"research":
			_text.text = I18n.t("\"Araşdırma\" düyməsinə bas. Araşdırmalar qızılla açılır və yeni binalar, əsgərlər, güclər verir. Qızıl çatırsa birini seç.")
			_glow_button(g._btn_tech)
		"end":
			_text.text = I18n.t("Əmrlərini verdin. İndi \"Turu bitir\" düyməsinə bas. Bütün hökmdarlar eyni anda oynayır, sonra turun nəticəsini görəcəksən.")
			_glow_button(g._btn_end)
		"outro":
			_text.text = I18n.t("Afərin! Hər tur resurs gəlir (yuxarıda). Şəhərlər böyüdükcə daha çox kəndli və əsgər yeri verir, 4-cü səviyyədən sonra sərkərdə gəlir. Kəndləri tut, yol çək, diplomatiya qur. Bol uğurlar!")


func _point(c: Vector2i) -> void:
	_ring.visible = true
	_ring.position = g.map.grid.to_world(c, g.map.top_at(c)) + Vector3(0, 0.08, 0)
	g.rig.focus_on(g.map.grid.to_world(c))


func _glow_button(b: Control) -> void:
	if b == null:
		return
	_glowing = b
	_glow = create_tween().set_loops()
	_glow.tween_property(b, "modulate", Color(1.5, 1.35, 0.8), 0.45)
	_glow.tween_property(b, "modulate", Color.WHITE, 0.45)


func _stop_glow() -> void:
	if _glow != null:
		_glow.kill()
		_glow = null
	if _glowing != null and is_instance_valid(_glowing):
		_glowing.modulate = Color.WHITE
	_glowing = null


func next_step() -> void:
	if step + 1 >= STEPS.size():
		finish()
		return
	step += 1
	_show()


func finish() -> void:
	_stop_glow()
	if is_instance_valid(_ring):
		_ring.queue_free()
	App.seen_once("tutorial_done")
	queue_free()


func _on_order(o: Dictionary) -> void:
	match _id():
		"move":
			if o.kind == "move":
				next_step()
		"build":
			if o.kind == "build" and o.get("building") != "road":
				next_step()
		"villager":
			if o.kind == "trainVillager":
				next_step()
		"research":
			if o.kind == "research":
				g.close_screen()
				next_step()


func _on_select(c: Vector2i) -> void:
	match _id():
		"king":
			var u = Rules.unit_at(g.plan, c.x, c.y)
			if u != null and u.owner == g.ME and u.type == "king":
				next_step()
		"city":
			var city = Rules.city_at(g.plan, c.x, c.y)
			if city != null and city.get("owner") == g.ME:
				next_step()


func _on_screen(kind: String) -> void:
	if _id() == "research" and kind == "research":
		_stop_glow()
		# nothing affordable: let them go on
		var me := _me()
		var any := false
		var n := Rules.cities_of(g.plan, g.ME).size()
		for id in Rules.available_techs(me):
			if Data.all_techs.has(id) and me.resources.gold >= Data.tech_cost(Data.all_techs[id], n, me.civId, me.techs):
				any = true
		if not any:
			_text.text = I18n.t("Hələ qızıl çatmır — bir neçə turdan sonra qayıt. Bağla və \"Keç\" bas.")


func _on_round() -> void:
	if _id() == "end":
		next_step()
