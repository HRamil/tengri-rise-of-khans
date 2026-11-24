class_name StateView
extends RefCounted
## The engine state (same shape as GameState in TS) → what GameMap draws.


static func to_map(s: Dictionary) -> Dictionary:
	var tiles := []
	for t in s.tiles:
		var b = t.get("building")
		tiles.append({
			"x": t.x, "y": t.y, "terrain": t.terrain,
			"resource": t.get("resource"),
			"building": {"type": b.type, "level": b.get("level", 1)} if b != null else null,
			"road": t.get("road", false),
			"owner": t.get("owner"),
			"city": t.get("cityId"),
		})
	var cities := []
	for id in s.cities:
		var c: Dictionary = s.cities[id]
		cities.append({"id": c.id, "name": c.name, "x": c.x, "y": c.y, "owner": c.get("owner"), "level": c.level, "capital": c.isCapital})
	var players := []
	for p in s.players:
		players.append({"id": p.id, "civ": p.civId, "color": p.color, "name": p.name, "ai": p.isAI})
	return {"format": 1, "seed": s.seed, "width": s.width, "height": s.height, "mapType": s.get("mapType"), "players": players, "tiles": tiles, "cities": cities, "units": []}
