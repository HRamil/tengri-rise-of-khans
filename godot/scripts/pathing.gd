class_name Pathing
extends RefCounted
## Reachable tiles and walking paths for the prototype.
## NOTE: a simplified copy of the movement rules (land units stay on land and keep off
## mountains, ships stay on water, no walking through other units). The full rules from
## src/game/rules.ts (roads, zones of control, techs…) arrive with the engine port.

const MOVE := {
	"warrior": 1, "spearman": 1, "archer": 1, "catapult": 1, "king": 1,
	"rider": 2, "horseArcher": 2, "boat": 2, "ship": 3, "bigShip": 3,
}
const NAVAL := ["boat", "ship", "bigShip"]


static func move_points(unit_type: String) -> int:
	return MOVE.get(unit_type, 1)


static func can_stand(unit_type: String, terrain: String) -> bool:
	var water := terrain == "water" or terrain == "ocean"
	if unit_type in NAVAL:
		return water
	return not water and terrain != "mountain"


## Breadth-first search: tile -> previous tile, for every tile the unit can reach this turn.
## `terrain_at` returns the terrain of a tile, `blocked` tells if another unit stands there.
static func reach(grid: TileGrid, from: Vector2i, unit_type: String, terrain_at: Callable, blocked: Callable) -> Dictionary:
	var came := {from: from}
	var frontier: Array[Vector2i] = [from]
	var steps := move_points(unit_type)
	for _i in steps:
		var next: Array[Vector2i] = []
		for c in frontier:
			for n in grid.neighbors(c):
				if came.has(n) or blocked.call(n) or not can_stand(unit_type, terrain_at.call(n)):
					continue
				came[n] = c
				next.append(n)
		frontier = next
	came.erase(from)
	return came


## Tiles from the start (excluded) to `to` (included), using the result of reach()
static func path_to(came: Dictionary, from: Vector2i, to: Vector2i) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	if not came.has(to):
		return out
	var c := to
	while c != from:
		out.push_front(c)
		c = came[c]
	return out
