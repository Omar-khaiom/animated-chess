# Orbit Chess

Orbit Chess is a small online chess prototype with a Python/FastAPI game server and a React Native/Expo Android app.

## What is included

### Working now

- **Game server** — [`server/app/main.py`](./server/app/main.py) exposes room creation, room joining, legal chess moves, check/checkmate detection, and WebSocket state broadcasts.
- **Desktop server entry point** — [`server/run_desktop.py`](./server/run_desktop.py) starts the API on port `8000`.
- **Backend tests** — [`server/tests/test_rooms.py`](./server/tests/test_rooms.py) covers room seats, move synchronization, wrong turns, and checkmate.
- **API packaging script** — [`server/build-desktop.ps1`](./server/build-desktop.ps1) creates a standalone `orbit-chess-api.exe` with PyInstaller.
- **API packaging definition** — [`server/orbit-chess-api.spec`](./server/orbit-chess-api.spec) describes the PyInstaller executable.
- **Chess board components** — [`mobile/src/components/ChessBoard.tsx`](./mobile/src/components/ChessBoard.tsx) renders the board and legal moves; [`mobile/src/components/OrbitPiece.tsx`](./mobile/src/components/OrbitPiece.tsx) renders animated chess-piece symbols.
- **Complete basic move input** — players can choose queen, rook, bishop, or knight when promoting a pawn; the server remains authoritative for move legality.
- **Opponent presence** — the game screen reports when the other player disconnects while retaining the room for reconnects.
- **Match completion** — either player can resign, and the server broadcasts the result to both seats.
- **Mobile/server client** — [`mobile/src/game/client.ts`](./mobile/src/game/client.ts) creates rooms, joins rooms, stores the server address, and opens WebSockets. Types are in [`mobile/src/game/types.ts`](./mobile/src/game/types.ts).
- **Expo mobile app** — [`mobile/App.tsx`](./mobile/App.tsx) has the room lobby and live game screen; [`mobile/app.json`](./mobile/app.json) sets Android/iOS identity and the shared app icon; [`mobile/eas.json`](./mobile/eas.json) configures Android and iOS builds.
- **Windows desktop app** — [`desktop/main.cjs`](./desktop/main.cjs) wraps the same Expo UI in Electron and starts the packaged API server; [`desktop/package.json`](./desktop/package.json) configures a guided NSIS installer.
- **Shared app icon** — [`mobile/assets/orbit-chess-icon.png`](./mobile/assets/orbit-chess-icon.png) is used for Android and iOS; the matching Windows icon is [`desktop/assets/orbit-chess-icon.ico`](./desktop/assets/orbit-chess-icon.ico). Regenerate both with [`scripts/create-app-icons.ps1`](./scripts/create-app-icons.ps1).
- **Release build entry point** — [`build-release.ps1`](./build-release.ps1) builds the Windows installer and a local Android APK by default; `-AndroidRelease` selects an EAS cloud build.

### Not included yet

- There is **no hosted/public website frontend**. The Expo web export is used only as the renderer inside the Windows desktop app.
- Rooms are stored in memory. Restarting the server removes every room and game.
- There are no accounts, ratings, clocks, move-history panel, draw offers/claims, or rematch handshake. The MVP is for casual private games between two people who share a room code.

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
| Chess-piece symbols and piece animation | [`mobile/src/components/OrbitPiece.tsx`](./mobile/src/components/OrbitPiece.tsx) |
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

## Build the Windows installer

From the repository root in PowerShell:

```powershell
.\build-release.ps1 -SkipAndroid
```

The script installs the server packaging requirements, builds `orbit-chess-api.exe`, exports the shared Expo UI for web, bundles both into Electron, and creates a guided Windows installer at `artifacts/desktop/Orbit-Chess-Setup-1.0.0.exe`. The installer starts its own local game server on port `8000`; Windows Firewall may ask whether to allow local-network access so other devices can join. Generated installers and build staging files are ignored by Git.

To run the desktop shell during development, first build the API executable and Expo web export (the release script does both), then run:

```powershell
cd desktop
npm ci
npm start
```

## Build the Android APK

To produce a directly installable local test APK on a Windows machine with Java 17 and the Android SDK installed:

```powershell
.\build-release.ps1 -SkipWindows
```

The APK is written to `mobile/android/app/build/outputs/apk/release/app-release.apk`. This local build uses the generated Android project’s debug signing key and is for installation/testing; use the EAS flow below for a managed release build.

## Build for iPhone

The Android APK cannot install on iPhone. This Expo project already has an iOS bundle ID and uses the same icon and hosted game server as Android. EAS can create an iOS `.ipa` in the cloud from Windows:

```powershell
cd mobile
npx eas login
npx eas build --platform ios --profile preview
```

EAS will ask you to configure Apple signing credentials. Installing on iPhones through TestFlight or publishing to the App Store requires an Apple Developer account. For an App Store release, build with `--profile production`; the production profile keeps the hosted Orbit Chess server configured.

## Host cross-country games

The game server is a separate public service; the Windows installer and Android app are clients. Players do not need accounts, passwords, or ratings. One player creates a room and shares the six-character room code; the other enters that code. Both clients must connect to the same server. The server gives each seat a temporary player ID internally; it is not a user login.

This repo includes a Render Blueprint at [`render.yaml`](./render.yaml). To deploy it, push the repo to GitHub, sign in to Render, create a Blueprint from the repo, and apply the `render.yaml`. Render builds the FastAPI service from `server/`, checks `/health`, and assigns a public HTTPS URL. Render supports public WebSocket connections, which this game uses for live board updates.

For a quick test, the Blueprint uses Render's free service. Free services can sleep, and rooms are stored in server memory, so a sleep, restart, or deploy can disconnect a game and erase its room. Before a public Play Store release, move to an always-on single instance. The current room store is in-memory, so this is a small-scale prototype host, not a multi-instance production service.

The deployed URL is set as `EXPO_PUBLIC_API_URL` in [`mobile/eas.json`](./mobile/eas.json) for preview and production EAS builds, and in [`mobile/.env.example`](./mobile/.env.example) for local builds. New APKs and installers built from this branch use the public server automatically and hide the address field. Older installs can paste the same HTTPS URL into **Server address** once; after that, players share only the room code.

Expo cloud builds require an Expo account and internet access. One-time setup:

```powershell
cd mobile
npm ci
npx eas-cli login
npx eas-cli build:configure
```

Then build an EAS installable APK:

```powershell
npm run build:apk
```

EAS prints a build link when the cloud build is complete. `npm run build:aab` creates a Google Play App Bundle instead. The EAS profiles are configured in [`mobile/eas.json`](./mobile/eas.json). The local test APK does not need EAS; a cloud build needs an Expo account login.

To build the Windows installer and local test APK together, use `.\build-release.ps1`. After EAS setup, add `-AndroidRelease` to use the cloud APK build instead of the local test build.

## Make a standalone PC API executable

The server-only packaging script makes a **server executable**, not the full game installer:

```powershell
cd server
py -m venv .venv                 # only needed once
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-build.txt
.\build-desktop.ps1
```

The output is `server/dist/orbit-chess-api.exe`. The full installer build above bundles this executable with the desktop UI.

## Run the mobile app in development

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

The preview profile in [`mobile/eas.json`](./mobile/eas.json) requests an APK. Before a store release, increment `expo.version` and `android.versionCode` in [`mobile/app.json`](./mobile/app.json).

Use `npm run typecheck` to check mobile TypeScript. Expo Go is for development; a preview APK is a standalone installable app. For online play between different networks, the API must be hosted at a reachable address and should use HTTPS/WSS.

## Website status

There is no public website frontend. The Expo web build is generated for the Electron desktop wrapper; the FastAPI service is the game API.

## What was cleaned

Generated output is kept out of source control: installers, Android prebuild/Gradle output, `node_modules`, the Python virtual environment, PyInstaller `build`/`dist` output, pytest caches, and Python bytecode caches. These are reproducible from the build scripts.

## Next versions

### Three minor improvements

1. **Improve the mobile game flow:** add move history, a true rematch handshake, and a smoother reconnect experience.
2. **Improve game reliability:** expire abandoned rooms and make reconnect status and recovery more robust.
3. **Make releases repeatable:** add an app icon/splash screen and a versioned release checklist for APK/AAB builds.

### One major improvement

**Move to a complete production architecture:** build a real web/mobile/desktop client, persist games in a database, add authenticated accounts, and deploy the API behind HTTPS with a managed WebSocket-capable service. That changes the current in-memory prototype into a durable multiplayer product.

