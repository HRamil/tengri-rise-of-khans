class_name CameraRig
extends Node3D
## Orbit camera for the 3D map.
## Phone: 1 finger drags the map, 2 fingers pinch to zoom, twist to turn, move up/down together to tilt.
## Windows: right mouse = turn/tilt, middle or left drag = move, wheel = zoom,
##          WASD/arrows = move, Q/E = turn, R/F = tilt, +/- = zoom.
## The camera stays over the map and never dips into hills or towns.

signal tapped(screen_pos: Vector2)

@export var min_distance := 5.0
@export var max_distance := 26.0
@export var min_pitch := deg_to_rad(28.0) ## from the ground; low = see the horizon
@export var max_pitch := deg_to_rad(82.0) ## almost straight down
@export var ground_clearance := 0.9
@export var smoothing := 12.0 ## higher = snappier

var camera: Camera3D

## where the camera wants to be (input changes these); the real values glide towards them
var target := Vector3.ZERO
var yaw := deg_to_rad(-35.0)
var pitch := deg_to_rad(52.0)
var distance := 14.0

var _cur_target := Vector3.ZERO
var _cur_yaw := yaw
var _cur_pitch := pitch
var _cur_distance := distance

## map bounds (x, z) and a ground height query, set by the owner
var bounds := Rect2(-10, -10, 20, 20)
var ground: Callable = func(_p: Vector3) -> float: return 0.0

# input state
var _touches := {} ## index -> position
var _press_pos := Vector2.ZERO
var _press_time := 0
var _dragged := false
var _mouse_pan := false
var _mouse_orbit := false
var _pinch_dist := 0.0
var _pinch_angle := 0.0
var _pinch_mid := Vector2.ZERO

const TAP_PIXELS := 12.0
const TAP_MS := 350
const ORBIT_SPEED := 0.008
const KEY_MOVE := 9.0
const KEY_TURN := 1.8


func _ready() -> void:
	camera = Camera3D.new()
	camera.fov = 45.0
	camera.near = 0.1
	camera.far = 120.0
	add_child(camera)
	snap()


## Jump straight to the wanted view (no gliding)
func snap() -> void:
	_clamp()
	_cur_target = target
	_cur_yaw = yaw
	_cur_pitch = pitch
	_cur_distance = distance
	_place()


func focus_on(p: Vector3) -> void:
	target = Vector3(p.x, 0.0, p.z)


func _process(delta: float) -> void:
	_keyboard(delta)
	_clamp()
	var k := 1.0 - exp(-smoothing * delta)
	_cur_target = _cur_target.lerp(target, k)
	_cur_yaw = lerp_angle(_cur_yaw, yaw, k)
	_cur_pitch = lerpf(_cur_pitch, pitch, k)
	_cur_distance = lerpf(_cur_distance, distance, k)
	_place()


## Keep the wanted view inside the limits
func _clamp() -> void:
	distance = clampf(distance, min_distance, max_distance)
	pitch = clampf(pitch, min_pitch, max_pitch)
	target.x = clampf(target.x, bounds.position.x, bounds.end.x)
	target.z = clampf(target.z, bounds.position.y, bounds.end.y)
	target.y = 0.0


## Where the camera sits for a view (before collision)
func eye_for(t: Vector3, y: float, p: float, d: float) -> Vector3:
	var dir := Vector3(sin(y) * cos(p), sin(p), cos(y) * cos(p))
	return t + dir * d


## Puts the camera; pulls it closer if a hill or tower is between it and the target,
## and lifts it if it would end up inside the ground
func _place() -> void:
	var look := Vector3(_cur_target.x, ground.call(_cur_target), _cur_target.z)
	var d := _cur_distance
	var eye := eye_for(look, _cur_yaw, _cur_pitch, d)
	const SAMPLES := 12
	for i in range(1, SAMPLES + 1):
		var f := float(i) / SAMPLES
		var p := look.lerp(eye, f)
		if p.y < ground.call(p) + ground_clearance * f:
			d = maxf(min_distance * 0.6, d * f * 0.95)
			eye = eye_for(look, _cur_yaw, _cur_pitch, d)
			break
	eye.y = maxf(eye.y, ground.call(eye) + ground_clearance)
	camera.global_position = eye
	camera.look_at(look, Vector3.UP)


func _keyboard(delta: float) -> void:
	var move := Vector2(
		Input.get_axis(&"ui_left", &"ui_right") + _key(KEY_D) - _key(KEY_A),
		Input.get_axis(&"ui_up", &"ui_down") + _key(KEY_S) - _key(KEY_W))
	if move != Vector2.ZERO:
		_pan_world(move.limit_length(1.0) * KEY_MOVE * delta * (distance / 14.0))
	yaw += (_key(KEY_E) - _key(KEY_Q)) * KEY_TURN * delta
	pitch += (_key(KEY_R) - _key(KEY_F)) * KEY_TURN * 0.6 * delta
	var z := _key(KEY_MINUS) - _key(KEY_EQUAL) - _key(KEY_KP_ADD) + _key(KEY_KP_SUBTRACT)
	if z != 0.0:
		distance *= 1.0 + z * 1.5 * delta


func _key(k: Key) -> float:
	return 1.0 if Input.is_physical_key_pressed(k) else 0.0


## Move the target along the ground, relative to where the camera looks
func _pan_world(v: Vector2) -> void:
	var right := Vector3(cos(yaw), 0, -sin(yaw))
	var forward := Vector3(-sin(yaw), 0, -cos(yaw))
	target += right * v.x - forward * v.y


## Screen drag in pixels -> ground movement, so the map follows the finger
func _pan_pixels(rel: Vector2) -> void:
	var vp_h := maxf(1.0, get_viewport().get_visible_rect().size.y)
	var world_per_px := 2.0 * distance * tan(deg_to_rad(camera.fov * 0.5)) / vp_h
	_pan_world(Vector2(-rel.x, -rel.y) * world_per_px / maxf(0.35, sin(pitch)))


func zoom(factor: float) -> void:
	distance *= factor


func _unhandled_input(e: InputEvent) -> void:
	# ---- touch ----
	if e is InputEventScreenTouch:
		if e.pressed:
			_touches[e.index] = e.position
			if _touches.size() == 1:
				_press_pos = e.position
				_press_time = Time.get_ticks_msec()
				_dragged = false
			elif _touches.size() == 2:
				_dragged = true
				_start_pinch()
		else:
			_touches.erase(e.index)
			if _touches.is_empty() and not _dragged and Time.get_ticks_msec() - _press_time < TAP_MS:
				tapped.emit(e.position)
			if _touches.size() == 1:
				_dragged = true # lifting one of two fingers is not a tap
		get_viewport().set_input_as_handled()
	elif e is InputEventScreenDrag:
		_touches[e.index] = e.position
		if _touches.size() == 1:
			if not _dragged and e.position.distance_to(_press_pos) > TAP_PIXELS:
				_dragged = true
			if _dragged:
				_pan_pixels(e.relative)
		elif _touches.size() >= 2:
			_update_pinch()
		get_viewport().set_input_as_handled()
	# ---- mouse ----
	elif e is InputEventMouseButton:
		match e.button_index:
			MOUSE_BUTTON_WHEEL_UP:
				if e.pressed: zoom(0.9)
			MOUSE_BUTTON_WHEEL_DOWN:
				if e.pressed: zoom(1.1)
			MOUSE_BUTTON_RIGHT:
				_mouse_orbit = e.pressed
			MOUSE_BUTTON_MIDDLE:
				_mouse_pan = e.pressed
			MOUSE_BUTTON_LEFT:
				if e.pressed:
					_press_pos = e.position
					_press_time = Time.get_ticks_msec()
					_dragged = false
					_mouse_pan = true
				else:
					_mouse_pan = false
					if not _dragged:
						tapped.emit(e.position)
	elif e is InputEventMouseMotion:
		if _mouse_orbit:
			yaw -= e.relative.x * ORBIT_SPEED
			pitch += e.relative.y * ORBIT_SPEED
		elif _mouse_pan:
			if e.position.distance_to(_press_pos) > TAP_PIXELS or e.button_mask & MOUSE_BUTTON_MASK_MIDDLE:
				_dragged = true
			if _dragged:
				_pan_pixels(e.relative)
	# ---- trackpads and Android pinch emulation ----
	elif e is InputEventMagnifyGesture:
		zoom(1.0 / maxf(0.01, e.factor))
	elif e is InputEventPanGesture:
		_pan_pixels(e.delta * 8.0)


func _two() -> Array:
	var keys := _touches.keys()
	return [_touches[keys[0]], _touches[keys[1]]]


func _start_pinch() -> void:
	var p: Array = _two()
	_pinch_dist = (p[0] as Vector2).distance_to(p[1])
	_pinch_angle = ((p[1] as Vector2) - (p[0] as Vector2)).angle()
	_pinch_mid = ((p[0] as Vector2) + (p[1] as Vector2)) * 0.5


func _update_pinch() -> void:
	var p: Array = _two()
	var a: Vector2 = p[0]
	var b: Vector2 = p[1]
	var dist := a.distance_to(b)
	var angle := (b - a).angle()
	var mid := (a + b) * 0.5
	if _pinch_dist > 10.0 and dist > 10.0:
		zoom(_pinch_dist / dist) # fingers apart = closer
	yaw += wrapf(angle - _pinch_angle, -PI, PI) # twist = turn
	pitch += (mid.y - _pinch_mid.y) * ORBIT_SPEED * 0.8 # both fingers up/down = tilt
	_pinch_dist = dist
	_pinch_angle = angle
	_pinch_mid = mid


## The ground point under a screen position (finds the tile under a finger)
func ground_point(screen_pos: Vector2, height := 0.22) -> Vector3:
	var from := camera.project_ray_origin(screen_pos)
	var dir := camera.project_ray_normal(screen_pos)
	if absf(dir.y) < 0.0001:
		return from
	var t := (height - from.y) / dir.y
	return from + dir * t
