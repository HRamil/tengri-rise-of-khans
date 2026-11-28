extends Node
## Autoload "Layout": the game on a PC screen.
##
## The screens are laid out for a phone (720x1280). In a wide window (Windows, a desktop browser)
## that made everything tiny and stretched the menus across the whole width. Here:
## - landscape windows use a 1600x1000 base size, so text and HUD stay crisp and compact on PC;
## - menu screens become a centred column on the dark background; the game screen stays full width;
## - on Windows the window opens at 1280x800 (or where the player left it) and is remembered.

const LANDSCAPE := Vector2i(1600, 1000)
const PORTRAIT := Vector2i(720, 1280)
## widest a menu column gets (base pixels)
const COLUMN := 960
const SETTINGS := "user://settings.cfg"

var _scene: Node
var _bg: CanvasLayer


func _ready() -> void:
	_bg = CanvasLayer.new()
	_bg.layer = -100
	var c := ColorRect.new()
	c.color = Color("121733")
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bg.add_child(c)
	add_child(_bg)
	if is_pc():
		_restore_window()
	get_tree().root.size_changed.connect(_fit)
	_fit()


## A desktop game (Windows, Linux, macOS) – not a phone and not the browser
static func is_pc() -> bool:
	return OS.has_feature("pc") and not OS.has_feature("web")


## "Bir telefonda" on phones, "Bir kompüterdə" on a PC
static func one_device() -> String:
	return "Bir kompüterdə" if is_pc() else "Bir telefonda"


func _process(_d: float) -> void:
	var s := get_tree().current_scene
	if s != _scene:
		_scene = s
		_fit()


func _fit() -> void:
	var root := get_tree().root
	var wide := root.size.x > root.size.y
	root.content_scale_size = LANDSCAPE if wide else PORTRAIT
	var s := get_tree().current_scene
	var menu := s is Control and not s.scene_file_path.ends_with("/game.tscn")
	_bg.visible = menu or s == null
	if not menu:
		return
	var c := s as Control
	var w := root.get_visible_rect().size.x
	if wide and w > COLUMN:
		c.set_anchors_preset(Control.PRESET_CENTER_TOP)
		c.anchor_bottom = 1.0
		c.offset_left = -COLUMN / 2.0
		c.offset_right = COLUMN / 2.0
		c.offset_top = 0
		c.offset_bottom = 0
	else:
		c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


# ---------- the window on a PC ----------


func _restore_window() -> void:
	var win := get_window()
	var cfg := ConfigFile.new()
	cfg.load(SETTINGS)
	var screen := DisplayServer.window_get_current_screen()
	var area := DisplayServer.screen_get_usable_rect(screen)
	var size: Vector2i = cfg.get_value("window", "size", Vector2i(1280, 800))
	size = size.clamp(Vector2i(640, 480), area.size)
	win.min_size = Vector2i(640, 480)
	win.size = size
	var pos = cfg.get_value("window", "position") if cfg.has_section_key("window", "position") else null
	if pos is Vector2i and Rect2i(area).grow(-40).has_point(pos + Vector2i(40, 40)):
		win.position = pos
	else:
		win.position = area.position + (area.size - size) / 2
	if cfg.get_value("window", "maximized", false):
		win.mode = Window.MODE_MAXIMIZED


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST and is_pc():
		var win := get_window()
		var cfg := ConfigFile.new()
		cfg.load(SETTINGS)
		var maxed := win.mode == Window.MODE_MAXIMIZED
		cfg.set_value("window", "maximized", maxed)
		if not maxed and win.mode == Window.MODE_WINDOWED:
			cfg.set_value("window", "size", win.size)
			cfg.set_value("window", "position", win.position)
		cfg.save(SETTINGS)