class_name TileRing
extends Node2D
## A gold diamond on one tile (as on the phone): the selected tile, or (pulsing) the tile the lesson points at.

var pulse := false


func _init(pulsing := false) -> void:
	pulse = pulsing
	z_index = 1
	visible = false


func _process(_delta: float) -> void:
	if pulse and visible:
		var k := 1.0 + 0.1 * sin(Time.get_ticks_msec() / 160.0)
		scale = Vector2(k, k)


func _draw() -> void:
	var d := GameMap2D.diamond(Vector2.ZERO, 2.0)
	draw_colored_polygon(d, Color(1.0, 0.835, 0.31, 0.25))
	d.append(d[0])
	draw_polyline(d, Color("ffd54f"), 3.0 if not pulse else 4.0, true)
