extends Node
## Online, end to end against a real server (server/index.ts) started with DEV_SHOW_CODE=1:
##   PORT=3998 DATA_DIR=$(mktemp -d) DEV_SHOW_CODE=1 npx tsx server/index.ts &
##   TENGRI_SERVER=http://127.0.0.1:3998 xvfb-run -a godot --path godot --rendering-driver opengl3 res://tests/online_shots.tscn
## Two people: A signs up through the account screen, B through Net. A creates a game (setup screen),
## B joins with the code, A starts it in the waiting room, both send orders, the round is played
## and A's screen shows the replay and round 2. Then "↶" after "Göndər" takes the orders back.
const OUT := "/tmp/godot_online/"

var fails := 0


func _ready() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	get_window().size = Vector2i(540, 1170)
	Net.logout()
	get_parent().remove_child.call_deferred(self)
	get_tree().root.add_child.call_deferred(self)
	await get_tree().process_frame
	await get_tree().process_frame
	_run()


func _scene() -> Node:
	return get_tree().current_scene


func check(ok: bool, what: String) -> void:
	print(("ok: " if ok else "FAIL: ") + what)
	if not ok:
		fails += 1


func _run() -> void:
	var stamp := str(Time.get_ticks_usec() % 100000)
	# ---- A: sign up on the account screen
	App.go("home")
	await _frames(6)
	await _shot("1_home")
	App.go("account")
	await _frames(6)
	var acc := _scene()
	acc._go("signup")
	await _frames(2)
	acc._inputs.username.text = "Ramil" + stamp
	acc._inputs.email.text = "ramil%s@example.com" % stamp
	acc._inputs.password.text = "gizli123"
	acc._inputs.password2.text = "gizli123"
	await _shot("2_signup")
	await acc._submit()
	await _frames(4)
	check(acc.mode == "signupCode" and acc.f.code.length() == 6, "sign-up code step (dev code filled)")
	await _shot("3_code")
	await acc._submit()
	await _frames(10)
	check(Net.logged_in() and Net.user_name == "Ramil" + stamp, "A logged in")
	var tok_a := Net.token
	await _until(func(): return _scene() is Control and _scene().get("loading") == false)
	await _shot("4_online_empty")

	# ---- B: an account through Net only
	Net.token = ""
	var r: Dictionary = await Net.start_signup("Dost" + stamp, "dost%s@example.com" % stamp, "parol456")
	r = await Net.finish_signup("dost%s@example.com" % stamp, str(r.data.devCode))
	check(r.ok, "B signed up")
	var tok_b := Net.token
	Net.token = tok_a
	Net.user_name = "Ramil" + stamp

	# ---- A creates a game: 2 people, 1 computer rival, small map
	Setup.mode = "create"
	App.go("setup")
	await _frames(6)
	var st := _scene()
	st.size_id = "small"
	st.rivals = 1
	st._build()
	await _frames(4)
	await _shot("5_create_settings")
	st.step = 1
	st.sel = "gokturk"
	st._build()
	await _frames(4)
	await st._start_online()
	await _frames(10)
	check(_scene() is Lobby, "waiting room opened")
	await _until(func(): return not _scene().g.is_empty())
	var code: String = str(_scene().g.code)
	check(code.length() == 6, "invite code " + code)
	await _shot("6_lobby_alone")

	# ---- B joins with the code
	Net.token = tok_b
	r = await Net.call_api("POST", "/api/games/join", {"code": code, "civId": "rome", "ruler": 0})
	Net.token = tok_a
	check(r.ok, "B joined")
	var gid: String = r.data.id
	await _scene().refresh()
	await _frames(4)
	check(_scene().g.seats.size() == 2, "lobby shows 2 seats")
	await _shot("7_lobby_two")

	# ---- A starts: the game opens
	await _scene()._start()
	await _frames(10)
	var g := _scene()
	await _until(func(): return not g.state.is_empty())
	check(g.mode == "online" and g.state.round == 1, "game loaded from the server, round 1")
	await _frames(10)
	await _shot("8_game_round1")

	# A: research something and send
	var me := Rules.player(g.plan, g.ME)
	var tech: String = Rules.available_techs(me)[0]
	check(g.order({"kind": "research", "techId": tech}), "order kept")
	await g._send_orders()
	check(g.net.submitted, "A's orders sent")
	await _frames(4)
	await _shot("9_sent_waiting")
	# "↶" takes them back, then send again
	await g._withdraw()
	check(not g.net.submitted and g.orders.size() == 1, "withdrawn, orders back on the map")
	await g._send_orders()
	check(g.net.submitted, "sent again")

	# ---- B sends nothing: the round is played
	Net.token = tok_b
	r = await Net.call_api("POST", "/api/games/%s/orders" % gid, {"round": 1, "orders": []})
	Net.token = tok_a
	check(r.ok, "B's orders sent")
	await g.load_online()
	await _frames(2)
	check(g._replay_final.size() > 0 or g.state.round == 2, "round 2 arrived (replay)")
	await _shot("10_replay")
	g.skip_replay()
	await _frames(6)
	check(g.state.round == 2 and Rules.player(g.state, g.ME).techs.has(tech), "round 2, research done on the server")
	check(not g.net.submitted, "new round: free to plan")
	await _shot("11_round2")

	# ---- the list of my games
	App.go("online")
	await _frames(4)
	await _until(func(): return _scene().get("loading") == false)
	check(_scene().games.size() == 1, "my games: 1")
	await _shot("12_my_games")
	print("DONE fails=%d" % fails)
	get_tree().quit(1 if fails else 0)


func _until(cond: Callable, max_frames := 600) -> void:
	for i in max_frames:
		if cond.call():
			return
		await get_tree().process_frame
	check(false, "timed out waiting")


func _frames(n: int) -> void:
	for i in n:
		await get_tree().process_frame


func _shot(name: String) -> void:
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(OUT + name + ".png")
	print("shot ", name)
