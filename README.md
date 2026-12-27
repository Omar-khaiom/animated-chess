# Orbit Chess

Orbit Chess is a small online chess prototype with a Python/FastAPI game server and a React Native/Expo Android app.

## What is included

### Working now

- **Game server** — [`server/app/main.py`](./server/app/main.py) exposes room creation, room joining, legal chess moves, check/checkmate detection, and WebSocket state broadcasts.
- **Desktop server entry point** — [`server/run_desktop.py`](./server/run_desktop.py) starts the API on port `8000`.
- **Backend tests** — [`server/tests/test_rooms.py`](./server/tests/test_rooms.py) covers room seats, move synchronization, wrong turns, and checkmate.
- **API packaging script** — [`server/build-desktop.ps1`](./server/build-desktop.ps1) creates a standalone `orbit-chess-api.exe` with PyInstaller.
- **API packaging definition** — [`server/orbit-chess-api.spec`](./server/orbit-chess-api.spec) describes the PyInstaller executable.
- **Chess board components** — [`mobile/src/components/ChessBoard.tsx`](./mobile/src/components/ChessBoard.tsx) renders the board and legal moves; [`mobile/src/components/OrbitPiece.tsx`](./mobile/src/components/OrbitPiece.tsx) renders animated SVG pieces.
- **Mobile/server client** — [`mobile/src/game/client.ts`](./mobile/src/game/client.ts) creates rooms, joins rooms, stores the server address, and opens WebSockets. Types are in [`mobile/src/game/types.ts`](./mobile/src/game/types.ts).
- **Expo Android app** — [`mobile/App.tsx`](./mobile/App.tsx) has the room lobby and live game screen; [`mobile/app.json`](./mobile/app.json) sets app identity; [`mobile/eas.json`](./mobile/eas.json) configures installable APK and store AAB builds.

### Not included yet

- There is **no Electron/desktop shell source**. The PowerShell script builds only the Python API executable, not a complete Windows installer.
- There is **no website frontend**. The current project is a server plus mobile UI components, not a browser-hostable website.
- Rooms are stored in memory. Restarting the server removes every room and game.

## How the current version works

```text
Mobile/desktop client
        |
        | POST /rooms or /rooms/{code}/join
        v
FastAPI server :8000  <---- WebSocket /ws/{code}/{player_id}
        |
        v
In-memory python-chess board per room
```

1. A client calls `POST /rooms` and receives a six-character room code and a white player ID.
2. A second client calls `POST /rooms/{code}/join` and receives the black player ID.
3. Both clients connect to `/ws/{code}/{player_id}`.
4. A client sends a move such as `{ "type": "move", "from": "e2", "to": "e4" }`.
5. The server validates the turn and move with `python-chess`, updates the board, and broadcasts the new state to both clients.

## Where to change code

| Change | File |
|---|---|
| Room rules, move validation, API endpoints, WebSocket messages | [`server/app/main.py`](./server/app/main.py) |
| Server port or desktop server startup | [`server/run_desktop.py`](./server/run_desktop.py) |
| Backend tests | [`server/tests/test_rooms.py`](./server/tests/test_rooms.py) |
| API URL, room requests, WebSocket URL | [`mobile/src/game/client.ts`](./mobile/src/game/client.ts) |
| Shared client state types | [`mobile/src/game/types.ts`](./mobile/src/game/types.ts) |
| Room lobby, board screen, connection status and room actions | [`mobile/App.tsx`](./mobile/App.tsx) |
| Board layout, selection, legal-target markers, check/capture animations | [`mobile/src/components/ChessBoard.tsx`](./mobile/src/components/ChessBoard.tsx) |
| Chess-piece SVG drawings and piece animation | [`mobile/src/components/OrbitPiece.tsx`](./mobile/src/components/OrbitPiece.tsx) |
| App name, Android package ID and version | [`mobile/app.json`](./mobile/app.json) |

## Run the backend locally

From PowerShell:

```powershell
cd server
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python run_desktop.py
```

Check that it is running at <http://localhost:8000/health>. It should return `{"status":"ok"}`.

The server listens on all local interfaces, so another device on the same Wi-Fi can use `http://YOUR-PC-IP:8000`. Windows Firewall must allow the port for that use.

## Run backend tests

With the server virtual environment activated:

```powershell
cd server
python -m pytest
```

## Make a new PC API build after changing code

The current script makes a **server executable**, not a complete PC installer:

```powershell
cd server
py -m venv .venv                 # only needed once
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-build.txt
.\\build-desktop.ps1
```

The output is `server/dist/orbit-chess-api.exe`. Test it before publishing. If you need a new `Orbit Chess Setup.exe`, the missing Electron shell and installer configuration must first be recovered or rebuilt; this repository does not currently contain enough source to reproduce that installer.

## Run the mobile app and build an APK

Install the mobile dependencies once:

```powershell
cd mobile
npm ci
```

For development, start the API in one terminal (`cd server; python run_desktop.py`) and Expo in another:

```powershell
cd mobile
npm start
```

Open Expo Go on Android and scan the QR code. Keep the phone and PC on the same Wi-Fi. In the app, set **Server address** to `http://YOUR-PC-IP:8000` (not `localhost`, which means the phone itself). Android Emulator can use the default `http://10.0.2.2:8000`. Android cleartext HTTP is enabled in the app config for this local-development server; use HTTPS/WSS for any public deployment.

To make a directly installable APK:

1. Install EAS CLI once with `npm install --global eas-cli`, then sign in with `eas login`.
2. From `mobile`, run `eas build:configure` if this app has not yet been linked to an Expo project. Follow the prompts to create/link the project.
3. Run `npm run build:apk` (same as `eas build --platform android --profile preview`).
4. Download the `.apk` from the build link printed by EAS and install it on Android.

The preview profile in [`mobile/eas.json`](./mobile/eas.json) requests an APK. For a Google Play upload, use `npm run build:aab`; that profile creates an Android App Bundle. Before a store release, increment `expo.version` and `android.versionCode` in [`mobile/app.json`](./mobile/app.json). EAS cloud builds require an Expo account and internet access. The repository is configured for builds, but no APK has been produced or signed yet.

Use `npm run typecheck` to check mobile TypeScript. Expo Go is for development; a preview APK is a standalone installable app. For online play between different networks, the API must be hosted at a reachable address and should use HTTPS/WSS.

## Website status

There is no website frontend or web build configured. The FastAPI service is only the game API; the Expo app currently targets Android/iOS.

## What was cleaned

Generated and duplicated local output was removed from the source tree: installer artifacts, `node_modules`, the Python virtual environment, PyInstaller `build`/`dist` output, pytest caches, and Python bytecode caches. These are reproducible and should not be published with the source.

## Next versions

### Three minor improvements

1. **Improve the mobile game flow:** add move history, rematch/new-game controls, and a smoother reconnect experience.
2. **Improve game reliability:** expire abandoned rooms and return a useful initial snapshot when a player reconnects.
3. **Make releases repeatable:** add an app icon/splash screen and a versioned release checklist for APK/AAB builds.

### One major improvement

**Move to a complete production architecture:** build a real web/mobile/desktop client, persist games in a database, add authenticated accounts, and deploy the API behind HTTPS with a managed WebSocket-capable service. That changes the current in-memory prototype into a durable multiplayer product.

