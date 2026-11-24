extends Node
## Autoload "App": what lives across screens — the chosen language, the game being started
## or continued, and the one saved offline game (user://save.json).

const SETTINGS := "user://settings.cfg"
const SAVE := "user://save.json"
const LANGS := [["az", "Azərbaycanca"], ["tr", "Türkçe"], ["en", "English"], ["ru", "Русский"]]

## What the game screen should start: {"opts": {...}, "mode": "ai"|"hotseat"}, {"save": {...}} or {"online": id}
var pending := {}


func _ready() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SETTINGS) == OK:
		I18n.lang = cfg.get_value("app", "lang", _device_lang())
	else:
		I18n.lang = _device_lang()


func _device_lang() -> String:
	var l := OS.get_locale_language()
	for x in LANGS:
		if x[0] == l:
			return l
	return "az"


func set_lang(l: String) -> void:
	I18n.lang = l
	var cfg := ConfigFile.new()
	cfg.load(SETTINGS)
	cfg.set_value("app", "lang", l)
	cfg.save(SETTINGS)


## True if this was seen before on this device; marks it seen (e.g. an online game's opening draw)
func seen_once(key: String) -> bool:
	var cfg := ConfigFile.new()
	cfg.load(SETTINGS)
	if cfg.get_value("seen", key, false):
		return true
	cfg.set_value("seen", key, true)
	cfg.save(SETTINGS)
	return false


func go(scene: String) -> void:
	get_tree().change_scene_to_file("res://scenes/%s.tscn" % scene)


func new_game(opts: Dictionary, mode: String, tutorial := false) -> void:
	pending = {"opts": opts, "mode": mode, "tutorial": tutorial}
	go("game")


## The lesson: a small map, one easy rival, the guide on
func start_tutorial() -> void:
	Data.ensure()
	var others: Array = Data.civ_ids.filter(func(c): return c != "gokturk")
	new_game({
		"seed": 20261125, "size": 12, "mapType": "pangea", "winMode": "score", "scoreLimit": 3000, "difficulty": "easy",
		"players": [{"civId": "gokturk", "isAI": false, "name": "Sən", "ruler": 2}, {"civId": others[randi() % others.size()], "isAI": true}],
	}, "ai", true)


## An online game: the game screen loads it from the server
func open_online(id: String) -> void:
	pending = {"online": id}
	go("game")


func continue_game() -> void:
	var s = load_save()
	if s == null:
		return
	pending = {"save": s}
	go("game")


# ---------- the saved game ----------


## {mode, state, orders, pending, current, v}
func save_game(data: Dictionary) -> void:
	var f := FileAccess.open(SAVE, FileAccess.WRITE)
	if f != null:
		data.v = 1
		f.store_string(JSON.stringify(data))


func load_save():
	if not FileAccess.file_exists(SAVE):
		return null
	var v = JS.load_json(SAVE)
	if typeof(v) != TYPE_DICTIONARY or not v.has("state"):
		return null
	return v


func clear_save() -> void:
	if FileAccess.file_exists(SAVE):
		DirAccess.remove_absolute(ProjectSettings.globalize_path(SAVE))
