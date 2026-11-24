class_name TileGrid
extends RefCounted
## All grid math lives here. Tengri uses square tiles with 8 neighbours (as in Polytopia and
## the TypeScript engine). A hex map later only needs a different version of this class.

const TILE := 1.0

var width: int
var height: int


func _init(w: int, h: int) -> void:
	width = w
	height = h


func in_bounds(c: Vector2i) -> bool:
	return c.x >= 0 and c.y >= 0 and c.x < width and c.y < height


func index(c: Vector2i) -> int:
	return c.y * width + c.x


## Tile centre in the 3D world; the map is centred on the origin, x → +X, y → +Z
func to_world(c: Vector2i, y := 0.0) -> Vector3:
	return Vector3((c.x - (width - 1) * 0.5) * TILE, y, (c.y - (height - 1) * 0.5) * TILE)


func from_world(p: Vector3) -> Vector2i:
	return Vector2i(roundi(p.x / TILE + (width - 1) * 0.5), roundi(p.z / TILE + (height - 1) * 0.5))


func neighbors(c: Vector2i) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	for dy in range(-1, 2):
		for dx in range(-1, 2):
			if dx == 0 and dy == 0:
				continue
			var n := Vector2i(c.x + dx, c.y + dy)
			if in_bounds(n):
				out.append(n)
	return out


## Steps between two tiles when diagonal moves count as one (Chebyshev distance)
func distance(a: Vector2i, b: Vector2i) -> int:
	return maxi(absi(a.x - b.x), absi(a.y - b.y))


## World-space rectangle covered by the map (x, z)
func world_rect() -> Rect2:
	var half_w := width * TILE * 0.5
	var half_h := height * TILE * 0.5
	return Rect2(-half_w, -half_h, half_w * 2.0, half_h * 2.0)
