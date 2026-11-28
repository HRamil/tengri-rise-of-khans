class_name TilePanel
extends RefCounted
## The bottom sheet for a tapped tile: what is there (land, unit, town, building) and every order
## that can be given on it. g = the game screen (scripts/game.gd): g.plan, g.ME, g.order(o).

const RES := ["food", "wood", "stone", "gold"]


static func build(g, c: Vector2i) -> Control:
	var s: Dictionary = g.plan
	var me: Dictionary = Rules.player(s, g.ME)
	var t: Dictionary = Rules.tile_at(s, c.x, c.y)
	var box := VBoxContainer.new()
	box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	box.add_theme_constant_override("separation", 6)
	var known: bool = g.explored(c)
	if not known:
		box.add_child(UiKit.title(I18n.terrain("fog"), 26))
		box.add_child(UiKit.label(I18n.t("Bu torpağı hələ heç kim görməyib."), 20, UiKit.DIM))
		return box

	# the unit on it comes first, as on the phone (portrait, name, numbers)
	var u = Rules.unit_at(s, c.x, c.y) if g.sees(c) else null
	if u != null:
		_unit(g, box, u)
	var city = Rules.city_at(s, c.x, c.y)
	var head: String
	if city != null:
		head = String(city.name)
		if city.get("owner") != null:
			head += "  ·  " + I18n.t("səviyyə {n}", {"n": city.level})
	else:
		head = I18n.terrain(t.terrain)
		var res = t.get("resource")
		if res != null:
			head += "  ·  " + I18n.t({"fruit": "meyvə", "animal": "heyvan", "fish": "balıq", "gold": "qızıl", "pearl": "mirvari"}.get(res, res))
	box.add_child(UiKit.title(head, 28 if u == null else 22, UiKit.GOLD if u == null else UiKit.TEXT))
	if g.spied(c):
		box.add_child(UiKit.label("👁 " + I18n.t("Bunu casusların vasitəsilə görürsən."), 18, Color("c9a8e0")))
	var owner = t.get("owner")
	if city != null and city.get("owner") == null:
		box.add_child(UiKit.label(I18n.t("Neytral kənd – bir tur orada dayanıb tut"), 20, UiKit.DIM))
	elif owner != null and not (city != null and city.get("owner") == g.ME):
		var op: Dictionary = Rules.player(s, owner)
		var rel := "" if owner == g.ME else "  ·  " + I18n.t({"war": "müharibə", "peace": "sülh", "alliance": "ittifaq"}[Diplomacy.relation(s, g.ME, owner)])
		box.add_child(UiKit.label(I18n.t("Sahibi: {p}", {"p": I18n.player_name(op)}) + rel, 18, Color(op.color).lightened(0.3)))
	elif t.terrain != "water" and t.terrain != "ocean":
		box.add_child(UiKit.label(I18n.t("Bu torpaq sənin deyil."), 20, UiKit.DIM))

	# --- the selected unit can strike something here ---
	var sel = s.units.get(g.selected_id)
	if sel != null and sel.owner == g.ME and (u == null or u.id != sel.id):
		var flow := _flow(box)
		for target in Rules.raid_targets(s, sel, c.x, c.y):
			var label := I18n.t("Kəndlini vur") if target == "villager" else (I18n.t("Yandır") if Rules.is_flammable(t.building.type) else I18n.t("Dağıt"))
			flow.add_child(UiKit.button("🔥 " + label, func(): g.order({"kind": "raid", "unitId": sel.id, "x": c.x, "y": c.y, "target": target}), "danger"))
		if Rules.is_naval(sel.type) and sel.get("cargo", []).size() and Rules.idist(sel.x, sel.y, c.x, c.y) == 1 and (Rules.is_land(t) or t.get("road", false)) and u == null:
			for cu in sel.cargo:
				flow.add_child(UiKit.button("⬇ " + I18n.t("Düş: {u}", {"u": I18n.unit_name(cu.type, me.civId)}), func(): g.order({"kind": "disembark", "shipId": sel.id, "unitId": cu.id, "x": c.x, "y": c.y}), "main"))

	# --- my town ---
	if city != null and city.get("owner") == g.ME:
		_city(g, box, city)
	# --- my land: buildings ---
	elif owner == g.ME:
		_land(g, box, t)
	return box


static func _flow(parent: Control) -> HFlowContainer:
	var f := HFlowContainer.new()
	f.add_theme_constant_override("h_separation", 8)
	f.add_theme_constant_override("v_separation", 8)
	parent.add_child(f)
	return f


## Buttons go below the text lines: move the button row to the end of the sheet
static func _last(box: VBoxContainer, f: HFlowContainer) -> void:
	box.move_child(f, box.get_child_count() - 1)


static func _unit(g, box: VBoxContainer, u: Dictionary) -> void:
	var s: Dictionary = g.plan
	var p: Dictionary = Rules.player(s, u.owner)
	var st: Dictionary = Rules.unit_stats(s, u)
	# as on the phone: the ruler's portrait, then "Name · Rank (Player)" and the numbers
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 14)
	box.add_child(row)
	if u.type == "king":
		row.add_child(_portrait(p))
	var col := VBoxContainer.new()
	col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col.add_theme_constant_override("separation", 4)
	row.add_child(col)
	var name := I18n.t(String(Data.civs[p.civId].get("title", ""))) if u.type == "king" else I18n.unit_name(u.type, p.civId)
	if u.type == "king":
		name = I18n.ruler_name(p) + " · " + name
	elif u.get("name"):
		name = "%s · %s" % [u.name, name]
	var title := RichTextLabel.new()
	title.bbcode_enabled = true
	title.fit_content = true
	title.scroll_active = false
	title.add_theme_font_override("normal_font", UiKit.font("Alegreya_800ExtraBold"))
	title.add_theme_font_size_override("normal_font_size", 25)
	title.add_theme_color_override("default_color", UiKit.GOLD)
	title.text = "%s [color=#%s](%s)[/color]" % [name, Color(p.color).lightened(0.25).to_html(false), I18n.player_name(p)]
	col.add_child(title)
	var state := ""
	if u.owner == g.ME:
		state = " · " + (I18n.t("yeni hazırlanıb") if u.fresh else (I18n.t("hərəkət edib") if u.moved else I18n.t("hazırdır")))
	col.add_child(UiKit.label("❤️ %d/%d · ⚔️ %d · 🛡️ %d · 👣 %d · 🎯 %d%s" % [u.hp, st.hp, st.attack, st.defense, st.move, st.range, state], 19, UiKit.TEXT))
	box = col
	if u.owner != g.ME:
		var sel = s.units.get(g.selected_id)
		if sel != null and sel.owner == g.ME and Diplomacy.hostile(s, g.ME, u.owner):
			var pc: Dictionary = Rules.preview_combat(s, sel, u)
			box.add_child(UiKit.label(I18n.t("Hücum etsən: {d} zərər vurarsan, {r} zərər alarsan", {"d": pc.damage, "r": pc.retaliation}), 20, UiKit.GOLD))
		return

	# Action buttons stay near the top so Capture / Disembark are always immediately clickable on PC
	var flow := _flow(box)
	var here: Dictionary = Rules.tile_at(s, u.x, u.y)
	var city = Rules.city_at(s, u.x, u.y)
	if city != null and city.get("owner") != g.ME and not Rules.is_naval(u.type) and Diplomacy.hostile(s, g.ME, city.get("owner")):
		var stayed: bool = u.startX == u.x and u.startY == u.y and not u.fresh
		if stayed and not u.attacked:
			flow.add_child(UiKit.button("🏰 " + I18n.t("Tut"), func(): g.order({"kind": "capture", "unitId": u.id}), "main"))
		else:
			box.add_child(UiKit.label(I18n.t("Kəndi tutmaq üçün bir tur orada qalmaq lazımdır"), 19, UiKit.GOLD))
	for target in Rules.raid_targets(s, u, u.x, u.y):
		var label := I18n.t("Kəndlini vur") if target == "villager" else (I18n.t("Yandır") if Rules.is_flammable(here.building.type) else I18n.t("Dağıt"))
		flow.add_child(UiKit.button("🔥 " + label, func(): g.order({"kind": "raid", "unitId": u.id, "x": u.x, "y": u.y, "target": target}), "danger"))
	if not Rules.is_naval(u.type) and not u.moved and not u.fresh:
		for sh in Rules.units_of(s, g.ME):
			if Rules.is_naval(sh.type) and Rules.cargo_room(sh) > 0 and Rules.idist(sh.x, sh.y, u.x, u.y) == 1:
				flow.add_child(UiKit.button("⛵ " + I18n.t("Gəmiyə min"), func(): g.order({"kind": "embark", "unitId": u.id, "shipId": sh.id})))
				break
	if Rules.is_naval(u.type):
		for cu in u.get("cargo", []):
			flow.add_child(UiKit.button("⬇ " + I18n.t("{u} endir", {"u": I18n.unit_name(cu.type, p.civId)}) + " (❤️%d)" % int(cu.hp), func(): g.start_unload(u.id, cu.id), "main"))
		if u.get("cargo", []).size() > 0:
			box.add_child(UiKit.label(I18n.t("Gəmini sahilə yaxınlaşdır, sonra əsgəri endir və ya birbaşa qonşu sahilə toxun."), 17, UiKit.DIM))
		var info: Dictionary = Rules.ship_upgrade_info(s, u)
		if not info.has("text"):
			flow.add_child(UiKit.button("⬆️ %s · %s" % [I18n.t("Gəmini böyüt"), UiKit.cost_text(info.cost)], func(): g.order({"kind": "upgradeShip", "unitId": u.id}), "second", Rules.can_afford(Rules.player(s, g.ME).resources, info.cost)))
	if flow.get_child_count() == 0:
		flow.visible = false

	if u.type == "king":
		box.add_child(UiKit.label(I18n.t("{title} həlak olsa, 3 tur üsyan olur və heç nə idarə edə bilməzsən.", {"title": I18n.t(String(Data.civs[p.civId].get("title", "")))}), 17, UiKit.DIM))
	elif u.type == "commander":
		box.add_child(UiKit.label(I18n.t("Sərkərdə ölsə, geri qayıtmır."), 17, UiKit.DIM))
	if u.fresh:
		box.add_child(UiKit.label(I18n.t("Yeni hazırlanıb – gələn tur hərəkət edər"), 18, UiKit.DIM))
	elif u.moved and u.attacked:
		box.add_child(UiKit.label(I18n.t("Bu tur artıq hərəkət edib"), 18, UiKit.DIM))
	elif not u.moved:
		box.add_child(UiKit.label(I18n.t("Yaşıl xanaya toxun – get; düşmənə toxun – hücum et"), 18, UiKit.DIM))


static func _city(g, box: VBoxContainer, city: Dictionary) -> void:
	var s: Dictionary = g.plan
	var me: Dictionary = Rules.player(s, g.ME)
	var need: int = city.level + 1 + (1 if me.civId == "prussia" else 0)
	var tag := ("🏰 " + I18n.t("Paytaxt") + " · ") if city.isCapital else ""
	if city.walls:
		tag += "🧱 " + I18n.t("divar") + " · "
	var room := "%s %d/%d · %s %d/%d" % [I18n.t("Əsgər"), Rules.army_count(s, g.ME), Rules.villager_cap(s, g.ME), I18n.t("Kəndli"), me.villagers, Rules.villager_cap(s, g.ME)]
	box.add_child(UiKit.label(tag + I18n.t("İnkişaf {a}/{b}", {"a": city.pop, "b": need}) + " · " + room, 16, UiKit.DIM))

	# Action buttons right at the top: Villager ALWAYS FIRST, then soldiers/ships and walls
	var flow := _flow(box)
	var vc: Dictionary = Data.units.villagerCost
	flow.add_child(UiKit.button("👷 %s · %s" % [I18n.t("Kəndli"), UiKit.cost_text(vc)], func(): g.train_villager(city.id), "second", Rules.can_train_villager(s, g.ME) and Rules.can_afford(me.resources, vc)))
	var free_tile: bool = Rules.unit_at(s, city.x, city.y) == null
	for ut in Rules.trainable_units(s, me, city):
		var cost: Dictionary = Rules.unit_cost(me, ut)
		var naval := Rules.is_naval(ut)
		var ok: bool = Rules.can_afford(me.resources, cost) and (Rules.can_train_ship(s, g.ME) if naval else (Rules.can_train_soldier(s, g.ME) and free_tile))
		flow.add_child(UiKit.button("%s · %s" % [I18n.unit_name(ut, me.civId), UiKit.cost_text(cost)], func(): g.order({"kind": "train", "cityId": city.id, "unitType": ut}), "second", ok))
	var t: Dictionary = Rules.tile_at(s, city.x, city.y)
	for b in Rules.buildable_here(s, me, t):
		var cost: Dictionary = Rules.building_cost(me, b)
		flow.add_child(UiKit.button("🧱 %s · %s" % [I18n.building_name(b), UiKit.cost_text(cost)], func(): g.order({"kind": "build", "x": city.x, "y": city.y, "building": b}), "second", Rules.can_afford(me.resources, cost)))
	if not free_tile:
		box.add_child(UiKit.label(I18n.t("Şəhər xanası doludur – əsgər hazırlamaq üçün oranı boşalt"), 16, UiKit.GOLD))

	# market: give a pile of what you have most of for what you lack
	if Rules.markets_of(s, g.ME).size():
		var rate := Rules.exchange_rate(me)
		var rich: String = "food"
		for k in RES:
			if me.resources[k] > me.resources[rich]:
				rich = k
		box.add_child(UiKit.label(I18n.t("Bazar: {n} ver, 1 al", {"n": rate}), 17, UiKit.TEXT, true))
		var mf := _flow(box)
		for k in RES:
			if k == rich:
				continue
			mf.add_child(UiKit.button("%s%d → %s1" % [Diplomacy.RES_ICON[rich], rate, Diplomacy.RES_ICON[k]], func(): g.order({"kind": "exchange", "give": rich, "get": k}), "second", me.resources[rich] >= rate))

	# Extra city details go below the buttons
	_city_details(g, box, city, need)


## What the town is and gives: room, walls, buildings, the road to the capital, idle buildings,
## and when its next commander comes (with the state's own title: Paşa, Noyan…)
static func _city_details(g, box: VBoxContainer, city: Dictionary, need: int) -> void:
	var s: Dictionary = g.plan
	var me: Dictionary = Rules.player(s, g.ME)
	var blds := Rules.city_buildings(s, city)
	var line := (("🏰 " + I18n.t("Paytaxt")) if city.isCapital else "🏠") + " · " + I18n.t("+{n} kəndli və əsgər yeri", {"n": int(city.level) + 1}) + " · " + I18n.t("binalar: {n}", {"n": blds.size()})
	if city.walls:
		line += " · 🧱 " + I18n.t("divar")
	box.add_child(UiKit.label(line, 18, UiKit.DIM))
	if not city.isCapital:
		var linked := Rules.connected_to_capital(s, city)
		var gold := int(Data.num("roadLinkGold"))
		box.add_child(UiKit.label(("🔗 " + I18n.t("Paytaxta yolla bağlıdır: hər tur +{g} qızıl", {"g": gold})) if linked else I18n.t("Paytaxta yol çək: bağlı şəhər hər tur +{g} qızıl verir", {"g": gold}), 18, UiKit.GOLD if linked else UiKit.DIM))
	if Rules.free_villagers(s, g.ME) > 0 and blds.any(func(t): return not t.building.worked):
		box.add_child(UiKit.label("💤 " + I18n.t("Boş binalar var: binaya toxunub kəndli göndər."), 18, UiKit.TURQ))
	# commanders: from level 4 every new level brings one
	var title := I18n.unit_name("commander", me.civId)
	var from_level := int(Data.num("commanderLevel"))
	var left: int = maxi(0, need - int(city.pop))
	var cl: String
	if int(city.level) + 1 < from_level:
		cl = I18n.t("🎖️ {title}: şəhər {n}-cü səviyyəyə çatanda gəlir", {"title": title, "n": from_level})
	else:
		cl = I18n.t("🎖️ Növbəti səviyyədə yeni {title} gələcək · {k} inkişaf qalıb", {"title": title, "k": left})
	box.add_child(UiKit.label(cl, 18, UiKit.GOLD))
	var mine := 0
	for id in s.units:
		var u: Dictionary = s.units[id]
		if u.owner == g.ME and u.type == "commander":
			mine += 1
	if mine:
		box.add_child(UiKit.label(I18n.t("Ordunda {n} {title} var. Ölən geri qayıtmır.", {"n": mine, "title": title}), 17, UiKit.DIM))


static func _land(g, box: VBoxContainer, t: Dictionary) -> void:
	var s: Dictionary = g.plan
	var me: Dictionary = Rules.player(s, g.ME)
	var flow := _flow(box)
	var b = t.get("building")
	if b != null:
		var line := "%s · %s" % [I18n.building_name(b.type), I18n.t("səviyyə {n}", {"n": b.get("level", 1)})]
		if Rules.is_workplace(b.type):
			line += " · " + (I18n.t("kəndli işləyir") if b.worked else I18n.t("boşdur"))
			if b.growIn > 0:
				line += " · " + I18n.t("{n} tura yetişir", {"n": b.growIn})
			var y: Dictionary = Rules.building_yield(me, b.type, b.get("level", 1))
			box.add_child(UiKit.label(line + "  (+" + UiKit.cost_text(y) + ")", 20, UiKit.TURQ))
			if b.worked:
				flow.add_child(UiKit.button(I18n.t("Kəndlini çağır"), func(): g.order({"kind": "assign", "x": t.x, "y": t.y, "on": false})))
			else:
				flow.add_child(UiKit.button("👷 " + I18n.t("Kəndli göndər"), func(): g.order({"kind": "assign", "x": t.x, "y": t.y, "on": true}), "main", Rules.free_villagers(s, g.ME) > 0))
		else:
			box.add_child(UiKit.label(line, 20, UiKit.TURQ))
		if b.get("hp") != null:
			var rc: Dictionary = Rules.repair_cost(b)
			box.add_child(UiKit.label(I18n.t("Zədələnib: {a}/{b}", {"a": b.hp, "b": Rules.building_max_hp(b)}), 19, UiKit.DANGER))
			flow.add_child(UiKit.button("🔨 %s · %s" % [I18n.t("Təmir et"), UiKit.cost_text(rc)], func(): g.order({"kind": "repair", "x": t.x, "y": t.y}), "second", Rules.can_afford(me.resources, rc)))
		if Rules.is_workplace(b.type) or b.type == "port":
			var why = Rules.upgrade_blocker_info(me, t)
			if why == null:
				var cost: Dictionary = Rules.upgrade_cost(me, t)
				flow.add_child(UiKit.button("⬆️ %s · %s" % [I18n.t("Yüksəlt"), UiKit.cost_text(cost)], func(): g.order({"kind": "upgrade", "x": t.x, "y": t.y}), "second", Rules.can_afford(me.resources, cost)))
			elif b.get("level", 1) < Rules.max_level():
				box.add_child(UiKit.label(I18n.t(why.text, why.get("params", {})), 18, UiKit.DIM))
		if t.get("owner") == g.ME:
			flow.add_child(UiKit.button("🔨 " + I18n.t("Dağıt"), func(): g.ask_demolish(t), "danger"))
	for kind in Rules.buildable_here(s, me, t):
		if kind == "road" and t.terrain == "water":
			# Only allow building a bridge on shallow water touching land or another bridge (no roads in open sea)
			var can_bridge := Rules.is_coast(s, t)
			if not can_bridge:
				for n in Rules.neighbors(s, t.x, t.y):
					if n.get("road", false):
						can_bridge = true
						break
			if not can_bridge:
				continue
			var bcost: Dictionary = Rules.building_cost(me, kind)
			flow.add_child(UiKit.button("🌉 %s · %s" % [I18n.t("Körpü"), UiKit.cost_text(bcost)], func(): g.order({"kind": "build", "x": t.x, "y": t.y, "building": kind}), "second", Rules.can_afford(me.resources, bcost)))
			continue
		var cost: Dictionary = Rules.building_cost(me, kind)
		flow.add_child(UiKit.button("🧱 %s · %s" % [I18n.building_name(kind), UiKit.cost_text(cost)], func(): g.order({"kind": "build", "x": t.x, "y": t.y, "building": kind}), "second", Rules.can_afford(me.resources, cost)))
	_last(box, flow)


## The ruler's painted portrait in a round frame of the player's colour (the phone's unit panel)
static func _portrait(p: Dictionary) -> Control:
	var pic := MapArt.portrait(p.civId)
	var c := Control.new()
	c.custom_minimum_size = Vector2(99, 99)
	c.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	var col := Color(p.color)
	c.draw.connect(func():
		var mid := Vector2(49.5, 49.5)
		c.draw_circle(mid, 49.5, col)
		c.draw_circle(mid, 46.0, Color("fdf6e3"))
		if pic != null:
			MapArt.disc(c, pic, mid, 46.0, Rect2(0.04, 0.0, 0.92, 0.92)))
	return c