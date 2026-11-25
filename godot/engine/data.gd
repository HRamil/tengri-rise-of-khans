class_name Data
extends RefCounted
## The game tables, read from res://shared/*.json — a copy of the repository's shared/ folder
## (scripts/sync-shared.ts). The TypeScript app and server read the very same files.

static var _ready := false
static var civs: Dictionary  # civId -> civ (same fields as src/game/civs.ts)
static var civ_ids: Array  # in file order
static var rulers: Dictionary
## what each state called its commanders (Paşa, Noyan…): civ -> {az, en, ru, tr}
static var commanders: Dictionary
## painted portraits of single rulers: civ -> [{file, names (Azerbaijani)}], files in res://art/portraits/rulers/
static var ruler_portraits: Dictionary
static var units: Dictionary  # base, names, cost, cavalry, meleeCavalry, lancers, cargo, shipPortLevel, shipUpgrade, villagerCost
static var buildings: Dictionary  # cost, names, maxLevel, levelTech, levelYield, upgradeCost, portLevelTech, portUpgradeCost
static var techs: Dictionary  # branches, common, unique
static var game: Dictionary  # mapSizes, mapTypes, winModes, scoreLimits, difficulties, numbers...
static var all_techs: Dictionary  # id -> tech
static var common: Array
static var _trees := {}  # civId -> research tree


static func ensure() -> void:
	if _ready:
		return
	_ready = true
	civs = JS.load_json("res://shared/civs.json")
	civ_ids = civs.keys()
	rulers = JS.load_json("res://shared/rulers.json")
	commanders = JS.load_json("res://shared/commanders.json")
	ruler_portraits = JS.load_json("res://shared/ruler_portraits.json")
	units = JS.load_json("res://shared/units.json")
	buildings = JS.load_json("res://shared/buildings.json")
	techs = JS.load_json("res://shared/techs.json")
	game = JS.load_json("res://shared/game.json")
	common = techs.common
	for t in techs.common:
		all_techs[t.id] = t
	for t in techs.unique:
		all_techs[t.id] = t


static func civ(id: String) -> Dictionary:
	ensure()
	return civs[id]


static func num(key: String) -> int:
	ensure()
	return game.numbers[key]


## The research tree a civ sees: common techs with its unique ones swapped in (techTreeFor)
static func tree_for(civ_id: String) -> Array:
	ensure()
	if _trees.has(civ_id):
		return _trees[civ_id]
	var c: Dictionary = civs[civ_id]
	var out := []
	for t in common:
		var requires = civ_tech_id(civ_id, t.requires) if t.get("requires") else null
		var requires2 = civ_tech_id(civ_id, t.requires2) if t.get("requires2") else null
		var excludes = civ_tech_id(civ_id, t.excludes) if t.get("excludes") else null
		var uid = c.uniqueTechs.get(t.id)
		var x: Dictionary
		if uid == null:
			x = t.duplicate()
		else:
			x = all_techs[uid].duplicate()
			x.branch = t.branch
			x.tier = t.tier
		_set_or_erase(x, "requires", requires)
		_set_or_erase(x, "requires2", requires2)
		_set_or_erase(x, "excludes", excludes)
		out.append(x)
	_trees[civ_id] = out
	return out


static func _set_or_erase(d: Dictionary, k: String, v) -> void:
	if v == null:
		d.erase(k)
	else:
		d[k] = v


static func civ_tech_id(civ_id: String, common_id: String) -> String:
	ensure()
	return civs[civ_id].uniqueTechs.get(common_id, common_id)


static func has_tech(techs_list: Array, civ_id: String, common_id: String) -> bool:
	return techs_list.has(civ_tech_id(civ_id, common_id)) or techs_list.has(common_id)


static func researched_count(techs_list: Array, civ_id: String) -> int:
	var start: String = civs[civ_id].startTech
	var n := 0
	for t in techs_list:
		if t != start:
			n += 1
	return n


const DIPLOMACY_TECHS := ["embassy", "covenant", "spies", "informers", "greatMap", "spyNetwork"]


static func tech_cost(tech: Dictionary, city_count: int, civ_id: String, techs_list: Array) -> int:
	var tier: int = tech.get("costTier", tech.tier)
	var base: int = tier * 2 + maxi(0, city_count - 1) + floori(researched_count(techs_list, civ_id) / 2.0)
	var discount := (0.1 if techs_list.has("writing") else 0.0) + (0.15 if techs_list.has("madrasa") else 0.0)
	var civ_mult := 1.0
	if civ_id == "maratha" and tech.id == "mountaineering":
		civ_mult = 0.5
	elif civ_id == "russia":
		civ_mult = 1.1
	elif civ_id == "gokturk" and tech.branch == "navy":
		civ_mult = 1.2
	elif civ_id == "japan" and DIPLOMACY_TECHS.has(tech.id):
		civ_mult = 1.2
	return maxi(1, JS.jround(base * (1 - discount) * civ_mult * float(tech.get("costMult", 1))))


static func locked_by(techs_list: Array, civ_id: String, tech_id: String):
	for t in tree_for(civ_id):
		if t.id == tech_id:
			var ex = t.get("excludes")
			return ex if ex != null and techs_list.has(ex) else null
	return null


## The portrait of one ruler of a state (index 0-2, -1 = the default king): the ruler's own
## painting if there is one, else the state's portrait, else "".
static func portrait_path(civ: String, ruler: int = -1) -> String:
	ensure()
	var name: String = rulers[civ].az[ruler] if ruler >= 0 and ruler <= 2 else civs[civ].king
	for p in ruler_portraits.get(civ, []):
		if name in p.names:
			var f := "res://art/portraits/rulers/%s.webp" % p.file
			if ResourceLoader.exists(f):
				return f
	var c := "res://art/portraits/%s.webp" % civ
	return c if ResourceLoader.exists(c) else ""
