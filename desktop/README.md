# Tengri for Windows (old Electron app)

> **Replaced by the Godot game** (`godot/`, see its README → "Windows"). This app keeps getting web updates
> only so that its players see the "new Windows version" banner on the home screen and move over.

A small Electron window around the game's web build.

- **Installer:** GitHub → Actions → "Windows (desktop) build" → the latest run → Artifacts → `Tengri-Windows` (`Tengri-Setup.exe`). Players install it once.
- **Updates:** every push to `main` builds the web version and puts it on the `desktop-dist` branch. `bash server/deploy.sh` copies it to the server (`/desktop/version.json`, `/desktop/web.zip`). The app checks on start and every 30 minutes; when a newer build is out it shows "Yeni versiya var · Yenilə". Pressing it downloads the build, checks its sha256, unpacks it and reloads. No new installer needed.
- A new installer is needed only when this folder (the window itself) changes.
- Local run: `npm ci`, copy a web build (`npx expo export -p web --output-dir desktop/web` from the repo root), then `npm start`. `TENGRI_UPDATE_BASE=http://localhost:8799` points the update check elsewhere.
- The installer is not code-signed yet, so Windows SmartScreen shows "Windows protected your PC" on the first install: "More info" → "Run anyway".
