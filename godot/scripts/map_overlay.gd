class_name MapOverlay
extends Node2D
## Marks over the flat map, under the units: lit tiles where the selected unit can go.

var map: GameMap2D
var tiles: Array[Vector2i] = []


func _init(m: GameMap2D) -> void:
	map = m
	z_index = 1


func show_tiles(t: Array[Vector2i]) -> void:
	tiles = t
	queue_redraw()


func _draw() -> void:
	var s := GameMap2D.T
	for c in tiles:
		var r := Rect2(map.to_px(c) - Vector2(s, s) * 0.43, Vector2(s, s) * 0.86)
		draw_rect(r, Color(0.55, 0.95, 0.45, 0.38))
		draw_rect(r, Color(0.55, 0.95, 0.45, 0.8), false, 2.0)
