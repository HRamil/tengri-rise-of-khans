extends Node
## Renders a few views of the prototype to user:// for checking (run with a real display/Xvfb):
## godot --path godot --rendering-driver opengl3 res://tests/shots.tscn
const OUT := "/tmp/godot_shots/"

func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	var main: Node = load("res://scenes/main.tscn").instantiate()
	add_child(main)
	await _frames(20)
	var rig: CameraRig = main.rig
	await _shot("1_start")
	rig.yaw += PI * 0.75
	rig.pitch = deg_to_rad(35)
	await _frames(40)
	await _shot("2_turned_low")
	rig.pitch = deg_to_rad(78)
	rig.distance = rig.max_distance
	await _frames(40)
	await _shot("3_top_far")
	# select a unit and walk it
	rig.yaw = deg_to_rad(-35)
	rig.pitch = deg_to_rad(50)
	rig.distance = 7.0
	var v: UnitView = main.units.values()[0]
	rig.focus_on(v.global_position)
	await _frames(40)
	main._select(v)
	await _frames(5)
	await _shot("4_selected")
	var to: Vector2i = main.reach.keys()[0]
	v.walk(Pathing.path_to(main.reach, v.tile, to))
	main._show_reach({})
	for i in 3:
		await _frames(1)
		await _shot("5_walking_dust_%d" % i)
	await _frames(60)
	await _shot("6_arrived")
	get_tree().quit()

func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame

func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OUT + name + ".png")
	print("shot ", name, " fps ", Engine.get_frames_per_second())
