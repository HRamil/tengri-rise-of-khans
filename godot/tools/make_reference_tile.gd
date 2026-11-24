extends SceneTree
## Writes art/reference_tile.glb for the 3D artist: one 1×1 m tile (top at y = 0),
## a 0.5 m tall foot-soldier silhouette and a 0.9×0.9 m building footprint outline.
## godot --headless --path godot -s res://tools/make_reference_tile.gd

func _initialize() -> void:
	var root := Node3D.new()
	root.name = "reference_tile"
	var tile := MeshInstance3D.new()
	tile.name = "tile_1x1m"
	var box := BoxMesh.new()
	box.size = Vector3(1.0, 0.1, 1.0)
	tile.mesh = box
	tile.position = Vector3(0, -0.05, 0)
	root.add_child(tile)
	var man := MeshInstance3D.new()
	man.name = "soldier_0_5m"
	var cap := CapsuleMesh.new()
	cap.radius = 0.1
	cap.height = 0.5
	man.mesh = cap
	man.position = Vector3(0, 0.25, 0)
	root.add_child(man)
	# building footprint: four thin bars outlining 0.9 x 0.9 m
	for i in 4:
		var bar := MeshInstance3D.new()
		bar.name = "footprint_0_9m_%d" % i
		var b := BoxMesh.new()
		b.size = Vector3(0.9, 0.01, 0.01) if i < 2 else Vector3(0.01, 0.01, 0.9)
		bar.mesh = b
		var s := 1.0 if i % 2 == 0 else -1.0
		bar.position = Vector3(0, 0.005, s * 0.45) if i < 2 else Vector3(s * 0.45, 0.005, 0)
		root.add_child(bar)
	# a marker showing "front" (+Z in the game = -Y facing in Blender's front view)
	var front := MeshInstance3D.new()
	front.name = "front_marker"
	var cone := CylinderMesh.new()
	cone.top_radius = 0.0
	cone.bottom_radius = 0.05
	cone.height = 0.12
	front.mesh = cone
	front.rotation.x = PI / 2
	front.position = Vector3(0, 0.02, 0.38)
	root.add_child(front)
	get_root().add_child(root)
	var doc := GLTFDocument.new()
	var state := GLTFState.new()
	var err := doc.append_from_scene(root, state)
	if err == OK:
		err = doc.write_to_filesystem(state, ProjectSettings.globalize_path("res://art/reference_tile.glb"))
	print("reference_tile.glb: ", "ok" if err == OK else "error %d" % err)
	quit(0 if err == OK else 1)
