class_name MapOverlay
extends Node2D
## Marks over the map, under the units (as on the phone): white dots where the selected unit can go,
## red diamonds on enemies it can attack.

var map: GameMap2D
var tiles: Array[Vector2i] = []
var targets: Array[Vector2i] = []


func _init(m: GameMap2D) -> void:
	map = m
	z_index = 1


func show_tiles(t: Array[Vector2i], attack: Array[Vector2i] = []) -> void:
	tiles = t
	targets = attack
	queue_redraw()


func _draw() -> void:
	for c in tiles:
		var p := map.to_px(c)
		draw_circle(p, 6.0, Color(1, 1, 1, 0.85))
		draw_arc(p, 6.0, 0, TAU, 24, Color(0.17, 0.17, 0.17, 0.25), 1.0, true)
	for c in targets:
		var d := GameMap2D.diamond(map.to_px(c), 4.0)
		draw_colored_polygon(d, Color(0.898, 0.224, 0.208, 0.25))
		d.append(d[0])
		draw_polyline(d, Color("e53935"), 3.0, true)
