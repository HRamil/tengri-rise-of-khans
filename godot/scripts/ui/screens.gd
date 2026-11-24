class_name Screens
extends RefCounted
## Full-screen overlays over the map: the research tree and diplomacy.


## A full-screen sheet with a title, a close button and a scrolling body; returns [sheet, body]
static func sheet(g, title: String) -> Array:
	var bg := PanelContainer.new()
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.add_theme_stylebox_override("panel", UiKit.box(UiKit.BG, 0))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	bg.add_child(v)
	var head := HBoxContainer.new()
	v.add_child(head)
	var close := UiKit.button("✕", func(): g.close_screen())
	close.custom_minimum_size = Vector2(64, 64)
	head.add_child(close)
	var tl := UiKit.title(title, 34)
	tl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	head.add_child(tl)
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	v.add_child(sc)
	var body := VBoxContainer.new()
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_theme_constant_override("separation", 10)
	sc.add_child(body)
	return [bg, body]


static func research(g) -> Control:
	var s: Dictionary = g.plan
	var me := Rules.player(s, g.ME)
	var parts := sheet(g, I18n.t("Araşdırma ağacı"))
	var body: VBoxContainer = parts[1]
	body.add_child(UiKit.label("🪙 %d   ·   %s" % [me.resources.gold, I18n.t("Qiymət şəhər sayı və araşdırmalarla artır")], 20, UiKit.DIM))
	var avail := Rules.available_techs(me)
	var cities := Rules.cities_of(s, g.ME).size()
	var tree := Data.tree_for(me.civId)
	for branch in Data.techs.branches:
		var list := tree.filter(func(t): return t.branch == branch)
		if list.is_empty():
			continue
		JS.stable_sort(list, func(a, b): return a.tier - b.tier)
		body.add_child(UiKit.title(I18n.branch_name(branch), 26, UiKit.TURQ))
		for tech in list:
			var row := PanelContainer.new()
			var done: bool = me.techs.has(tech.id)
			var can: bool = avail.has(tech.id)
			var fork = Data.locked_by(me.techs, me.civId, tech.id)
			row.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL2 if can else UiKit.PANEL, 14, UiKit.GOLD if tech.get("unique", false) else Color(0, 0, 0, 0)))
			var h := HBoxContainer.new()
			row.add_child(h)
			var txt := VBoxContainer.new()
			txt.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			h.add_child(txt)
			var name := I18n.tech_name(tech.id)
			if tech.get("unique", false):
				name = "★ " + name
			txt.add_child(UiKit.label(name, 22, UiKit.TEXT if can or done else UiKit.DIM, true))
			txt.add_child(UiKit.label(I18n.tech_text(tech.id), 18, UiKit.DIM))
			if done:
				h.add_child(UiKit.label("✓", 30, UiKit.OK, true))
			elif fork != null:
				txt.add_child(UiKit.label(I18n.t('Bu yol bağlanıb — seçimin: "{tech}"', {"tech": "@tech:" + fork}), 17, UiKit.DANGER))
			elif can:
				var cost := Data.tech_cost(tech, cities, me.civId, me.techs)
				var b := UiKit.button("🪙 %d" % cost, func(): g.order({"kind": "research", "techId": tech.id}), "main", me.resources.gold >= cost)
				b.custom_minimum_size = Vector2(120, 64)
				h.add_child(b)
			else:
				h.add_child(UiKit.label("🔒", 26, UiKit.DIM))
			body.add_child(row)
	return parts[0]


static func diplomacy(g) -> Control:
	var s: Dictionary = g.plan
	var me := Rules.player(s, g.ME)
	var parts := sheet(g, I18n.t("Diplomatiya"))
	var body: VBoxContainer = parts[1]
	var can_talk := Data.has_tech(me.techs, me.civId, "embassy")
	var can_ally := Data.has_tech(me.techs, me.civId, "covenant")
	if not can_talk:
		body.add_child(UiKit.label(I18n.t('Təklif göndərmək üçün "Elçilik" araşdırması lazımdır'), 20, UiKit.GOLD))
	# offers waiting for my answer
	var d = s.get("diplomacy")
	if d != null:
		for o in d.offers:
			if o.to != g.ME:
				continue
			var from := Rules.player(s, o.from)
			var box := PanelContainer.new()
			box.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL2, 14, UiKit.GOLD))
			var v := VBoxContainer.new()
			box.add_child(v)
			var what: String = {"peace": I18n.t("Sülh"), "alliance": I18n.t("İttifaq")}.get(o.get("treaty"), I18n.t("Ticarət"))
			v.add_child(UiKit.label("%s: %s" % [I18n.player_name(from), what], 22, UiKit.TEXT, true))
			v.add_child(UiKit.label("%s ⇄ %s" % [Diplomacy.deal_text(s, o.give), Diplomacy.deal_text(s, o.want)], 20, UiKit.TURQ))
			var row := HBoxContainer.new()
			row.add_theme_constant_override("separation", 8)
			v.add_child(row)
			row.add_child(UiKit.button(I18n.t("Qəbul et"), func(): g.order({"kind": "respond", "offerId": o.id, "accept": true}), "main"))
			row.add_child(UiKit.button(I18n.t("Rədd et"), func(): g.order({"kind": "respond", "offerId": o.id, "accept": false})))
			body.add_child(box)
	var met: Array = me.get("met", [])
	if met.is_empty():
		body.add_child(UiKit.label(I18n.t("Hələ heç bir xalqla qarşılaşmamısan. Kəşfə çıx!"), 20, UiKit.DIM))
	for p in s.players:
		if p.id == g.ME or not met.has(p.id):
			continue
		var box := PanelContainer.new()
		box.add_theme_stylebox_override("panel", UiKit.box(UiKit.PANEL, 14))
		var v := VBoxContainer.new()
		box.add_child(v)
		var rel := Diplomacy.relation(s, g.ME, p.id)
		var rel_col: Color = {"war": UiKit.DANGER, "peace": UiKit.TURQ, "alliance": UiKit.OK}[rel]
		var name_l := UiKit.label("%s · %s" % [I18n.player_name(p), I18n.ruler_name(p)], 24, Color(p.color).lightened(0.25), true)
		v.add_child(name_l)
		var status := I18n.t({"war": "müharibə", "peace": "sülh", "alliance": "ittifaq"}[rel])
		if not p.alive:
			status = I18n.t("məğlub olub")
		v.add_child(UiKit.label("%s   ·   %s %d   ·   %s %d" % [status, I18n.t("Xal"), Rules.score(s, p.id), I18n.t("Güc"), Diplomacy.power(s, p.id)], 20, rel_col))
		if p.alive:
			var row := HFlowContainer.new()
			row.add_theme_constant_override("h_separation", 8)
			v.add_child(row)
			var room := Diplomacy.has_offer_room(s, g.ME, p.id)
			if rel == "war":
				row.add_child(UiKit.button("🕊 " + I18n.t("Sülh təklif et"), func(): g.order({"kind": "offer", "to": p.id, "give": {}, "want": {}, "treaty": "peace"}), "main", can_talk and room))
				row.add_child(UiKit.button("🪙5 + 🕊", func(): g.order({"kind": "offer", "to": p.id, "give": {"gold": 5}, "want": {}, "treaty": "peace"}), "second", can_talk and room and me.resources.gold >= 5))
			else:
				if rel == "peace":
					row.add_child(UiKit.button("🤝 " + I18n.t("İttifaq təklif et"), func(): g.order({"kind": "offer", "to": p.id, "give": {}, "want": {}, "treaty": "alliance"}), "second", can_ally and room and not s.get("teamMode", false)))
				row.add_child(UiKit.button("⚔ " + I18n.t("Müharibə elan et"), func(): g.order({"kind": "declareWar", "target": p.id}), "danger"))
		body.add_child(box)
	return parts[0]
