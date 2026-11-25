class_name TileRing
extends Node2D
## A gold square around one tile: the selected tile, or (pulsing) the tile the lesson points at.

var pulse := false


func _init(pulsing := false) -> void:
	pulse = pulsing
	z_index = 3
	visible = false


func _process(_delta: float) -> void:
	if pulse and visible:
		var k := 1.0 + 0.1 * sin(Time.get_ticks_msec() / 160.0)
		scale = Vector2(k, k)


func _draw() -> void:
	var h := GameMap2D.T * 0.5
	draw_rect(Rect2(Vector2(-h, -h), Vector2(h, h) * 2.0), UiKit.GOLD, false, 4.0)
