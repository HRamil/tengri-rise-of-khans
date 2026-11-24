extends Node
## Quality levels. One code path for every device; weaker devices just do less.
## Low: no shadows, fewer and shorter particles, 3D drawn at 75% resolution.

signal changed

enum Quality { LOW, MEDIUM, HIGH }

const NAMES := ["Low", "Medium", "High"]

## Per level: [shadows, max live effects, particle amount scale, 3D resolution scale]
const LEVELS := [
	{"shadows": false, "max_fx": 8, "particles": 0.5, "scale": 0.75},
	{"shadows": true, "max_fx": 16, "particles": 0.8, "scale": 1.0},
	{"shadows": true, "max_fx": 24, "particles": 1.0, "scale": 1.0},
]

var quality: int = Quality.MEDIUM


func _ready() -> void:
	# phones and the browser start lower; the player can change it in the settings
	if OS.has_feature("web"):
		quality = Quality.LOW
	elif OS.has_feature("mobile"):
		quality = Quality.MEDIUM
	else:
		quality = Quality.HIGH
	apply()


func level() -> Dictionary:
	return LEVELS[quality]


func set_quality(q: int) -> void:
	quality = clampi(q, 0, LEVELS.size() - 1)
	apply()


func cycle() -> void:
	set_quality((quality + 1) % LEVELS.size())


func apply() -> void:
	var vp := get_viewport()
	if vp:
		vp.scaling_3d_scale = level()["scale"]
	changed.emit()
