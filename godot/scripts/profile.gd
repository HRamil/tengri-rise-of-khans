class_name Profile
extends Control
## Profile: who you are, your online record, friends, the language, log out and deleting the
## account (Google Play: an account made in the app must be deletable from the app).

var me := {}
var error := ""
var deleting := false
var del_error := ""
var busy := false
var _pass: LineEdit


func _ready() -> void:
	Data.ensure()
	theme = UiKit.theme()
	set_anchors_preset(Control.PRESET_FULL_RECT)
	if not Net.logged_in():
		App.go.call_deferred("account")
		return
	_build()
	var r: Dictionary = await Net.call_api("GET", "/api/me")
	if not is_inside_tree():
		return
	if r.ok:
		me = r.data
	else:
		error = r.error
	_build()


## A round badge with the first letter of a name
static func avatar(name: String, size: int) -> Control:
	var p := PanelContainer.new()
	var sb := UiKit.box(UiKit.PANEL2, size / 2, UiKit.GOLD)
	sb.set_border_width_all(2)
	sb.content_margin_left = 0
	sb.content_margin_right = 0
	sb.content_margin_top = 0
	sb.content_margin_bottom = 0
	p.add_theme_stylebox_override("panel", sb)
	p.custom_minimum_size = Vector2(size, size)
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var l := UiKit.title(name.substr(0, 1).to_upper() if name != "" else "?", int(size * 0.5))
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.autowrap_mode = TextServer.AUTOWRAP_OFF
	p.add_child(l)
	return p


func _build() -> void:
	var parts := UiKit.page(self, I18n.t("Profil"), func(): App.go("online"))
	var body: VBoxContainer = parts[0]
	var name: String = me.get("name", Net.user_name)
	var card := PanelContainer.new()
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 14)
	card.add_child(h)
	h.add_child(avatar(name, 76))
	var v := VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.add_child(v)
	v.add_child(UiKit.title(name, 30, UiKit.TEXT))
	if me.get("email"):
		v.add_child(UiKit.label(me.email, 18, UiKit.DIM))
	if me.get("createdAt"):
		var d := Time.get_date_dict_from_unix_time(int(float(me.createdAt) / 1000.0))
		v.add_child(UiKit.label(I18n.t("Qeydiyyat: {date}", {"date": "%02d.%02d.%d" % [d.day, d.month, d.year]}), 18, UiKit.DIM))
	body.add_child(card)

	body.add_child(UiKit.title(I18n.t("Online statistika"), 24, UiKit.TEXT))
	var st = me.get("stats")
	if st is Dictionary:
		var g := GridContainer.new()
		g.columns = 4
		g.add_theme_constant_override("h_separation", 8)
		for x in [[st.played, "Bitən oyun"], [st.won, "Qələbə"], [st.playing, "Davam edən"], [st.friends, "Dost"]]:
			var p := PanelContainer.new()
			p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			var pv := VBoxContainer.new()
			p.add_child(pv)
			var n := UiKit.title(str(x[0]), 34)
			n.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			pv.add_child(n)
			var l := UiKit.label(I18n.t(x[1]), 16, UiKit.DIM)
			l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			pv.add_child(l)
			g.add_child(p)
		body.add_child(g)
	else:
		body.add_child(UiKit.label(error if error != "" else I18n.t("Yüklənir…"), 19, Color("ff8a80") if error != "" else UiKit.DIM))

	body.add_child(UiKit.button("👥 " + I18n.t("Dostlar"), func(): App.go("friends")))
	body.add_child(UiKit.title("🌐 " + I18n.t("Dil"), 24, UiKit.TEXT))
	var langs := HBoxContainer.new()
	langs.add_theme_constant_override("separation", 8)
	for l in App.LANGS:
		var b := UiKit.button(l[1], func(): App.set_lang(l[0]); _build(), "main" if I18n.lang == l[0] else "second")
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.clip_text = true
		langs.add_child(b)
	body.add_child(langs)

	body.add_child(UiKit.title(I18n.t("Hesab"), 24, UiKit.TEXT))
	body.add_child(UiKit.button("🚪 " + I18n.t("Çıxış"), func(): Net.logout(); App.go("home")))
	if not deleting:
		body.add_child(UiKit.button("🗑 " + I18n.t("Hesabı sil"), func(): deleting = true; _build(), "danger"))
		return
	# deleting: the password confirms it
	var box := PanelContainer.new()
	box.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL, 16, UiKit.DANGER))
	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 10)
	box.add_child(bv)
	bv.add_child(UiKit.title(I18n.t("Hesabı həmişəlik sil"), 26, Color("ff8a80")))
	bv.add_child(UiKit.label(I18n.t("İstifadəçi adın, e-poçtun və şifrən serverdən silinəcək. Davam edən online oyunlarda imperiyan kompüterə veriləcək. Bu geri qaytarılmır."), 18, UiKit.TEXT))
	_pass = UiKit.input(I18n.t("Şifrə"), "", true)
	bv.add_child(_pass)
	if del_error != "":
		bv.add_child(UiKit.label(del_error, 19, Color("ff8a80"), true))
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 8)
	var no := UiKit.button(I18n.t("Ləğv et"), func(): deleting = false; del_error = ""; _build())
	no.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(no)
	var yes := UiKit.button(I18n.t("Gözlə…") if busy else I18n.t("Sil"), _delete, "danger", not busy)
	yes.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	row.add_child(yes)
	bv.add_child(row)
	body.add_child(box)


func _delete() -> void:
	var pw := _pass.text
	if pw == "":
		del_error = I18n.t("Şifrəni yaz")
		_build()
		return
	busy = true
	_build()
	var r: Dictionary = await Net.call_api("POST", "/api/me/delete", {"password": pw})
	busy = false
	if not r.ok:
		del_error = r.error
		_build()
		return
	Net.logout()
	App.go("home")
