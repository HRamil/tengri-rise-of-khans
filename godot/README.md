# Tengri — Godot 4 client (3D)

The 3D version of the game, built with **Godot 4.7 + GDScript** and the **Compatibility** renderer
(OpenGL ES 3 / WebGL 2), so one code path runs on weak Android phones, Windows and the web.
The React Native app in the repo root keeps working unchanged; this folder is separate.

## What is here (stage 0 + camera + walking)

| File | What it does |
| --- | --- |
| `scripts/grid.gd` | All grid maths. Square tiles, 8 neighbours — the same rules as `src/game` (Polytopia-like). A hex map later only swaps this class |
| `scripts/game_map.gd` | Draws a map made by the TypeScript engine. Each kind of object is one MultiMesh (tiles, trees, peaks, towns) → a few draw calls for the whole map |
| `scripts/camera_rig.gd` | Orbit camera. Phone: 1 finger moves, 2 fingers zoom / turn / tilt. Windows: right mouse turns, left/middle drag moves, wheel zooms, WASD/QE/RF. Stays over the map, never goes into hills |
| `scripts/unit_view.gd` | A unit: turns to face its way, walks tile by tile (step bounce, legs), dust at each footstep, back to `idle` on arrival. Body = placeholder until the artist's `.glb` arrives |
| `scripts/fx_pool.gd` | Fixed pool of particle bursts (dust per terrain, later smoke/sparks). Nothing is created during play; live effects are capped per quality level |
| `scripts/settings.gd` | Quality Low / Medium / High (shadows, effect limit, 3D resolution). Web starts Low, phones Medium |
| `scripts/pathing.gd` | Reachable tiles + paths. **Simplified** movement rules for the prototype; the full rules come with the engine port |
| `data/sample_map.json` | A real map from the TS engine: `npx tsx scripts/export-map.ts 7 18 continents > godot/data/sample_map.json` |
| `art/reference_tile.glb` | 1×1 m tile + 0.5 m soldier + 0.9 m footprint for the 3D artist (made by `tools/make_reference_tile.gd`) |

## Run

```bash
godot --path godot                      # play (tap/click a unit, then a lit tile)
godot --headless --path godot -s res://tests/run_tests.gd   # 25 checks: grid, paths, camera limits, walking, effect caps
xvfb-run godot --path godot --rendering-driver opengl3 res://tests/shots.tscn   # screenshots to /tmp/godot_shots
```

## Next stages

1. Artillery: stop, face the target, fire, projectile arc, impact (damage shown only on impact).
2. Port the rules (`src/game` → GDScript) with a conformance test against the TS engine (same seed + orders → same result).
3. UI (HUD, tech tree, diplomacy, lobby, draw screen, sound settings), translations from `src/i18n`.
4. Online: talk to the existing server over HTTP + WebSocket.
5. Export presets for Android, Windows and Web once export templates are installed.
