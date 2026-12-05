extends Node
## Desktop + portrait smoke test for the khans store.
## xvfb-run -a godot --path godot --rendering-driver opengl3 res://tests/store_shots.tscn
const OUT := "/tmp/godot_store/"


func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	get_window().size = Vector2i(1280, 800)
	get_parent().remove_child.call_deferred(self)
	get_tree().root.add_child.call_deferred(self)
	await _frames(3)
	App.go("store")
	await _frames(15)
	var store = get_tree().current_scene
	if not store is StoreScreen:
		_fail("store scene did not open")
		return
	if not _check_grid(store, 3):
		return
	await _shot("desktop")

	# A resize must rebuild the layout without losing the store screen.
	get_window().size = Vector2i(900, 1400)
	await _frames(15)
	store = get_tree().current_scene
	if not store is StoreScreen or not _check_grid(store, 2):
		_fail("store did not adapt to portrait size")
		return
	await _shot("portrait")
	print("STORE_SMOKE_OK")
	get_tree().quit()


func _check_grid(store: StoreScreen, expected_columns: int) -> bool:
	if store._scroll == null or not is_instance_valid(store._scroll):
		_fail("store scroll container is missing")
		return false
	if store._detail_holder == null or store._detail_holder.get_child_count() == 0:
		_fail("ruler detail panel is missing")
		return false
	var margin := store._scroll.get_child(0) as MarginContainer
	if margin == null or margin.get_child_count() == 0:
		_fail("store card grid is missing")
		return false
	var grid := margin.get_child(0) as GridContainer
	if grid == null or grid.get_child_count() != Data.civ_ids.size():
		_fail("not all state cards were created")
		return false
	if grid.columns != expected_columns:
		_fail("unexpected card columns: %d" % grid.columns)
		return false
	return true


func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OUT + name + ".png")


func _fail(reason: String) -> void:
	push_error("STORE_SMOKE_FAILED: " + reason)
	get_tree().quit(1)
