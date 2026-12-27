# Orbit Chess

Orbit Chess is a small online chess prototype with a Python/FastAPI game server and React Native/Expo board components.

## What is included

### Working now

- **Game server** — [`server/app/main.py`](./server/app/main.py) exposes room creation, room joining, legal chess moves, check/checkmate detection, and WebSocket state broadcasts.
- **Desktop server entry point** — [`server/run_desktop.py`](./server/run_desktop.py) starts the API on port `8000`.
- **Backend tests** — [`server/tests/test_rooms.py`](./server/tests/test_rooms.py) covers room seats, move synchronization, wrong turns, and checkmate.
- **API packaging script** — [`server/build-desktop.ps1`](./server/build-desktop.ps1) creates a standalone `orbit-chess-api.exe` with PyInstaller.
- **API packaging definition** — [`server/orbit-chess-api.spec`](./server/orbit-chess-api.spec) describes the PyInstaller executable.
- **Chess board components** — [`mobile/src/components/ChessBoard.tsx`](./mobile/src/components/ChessBoard.tsx) renders the board and legal moves; [`mobile/src/components/OrbitPiece.tsx`](./mobile/src/components/OrbitPiece.tsx) renders animated SVG pieces.
- **Mobile/server client** — [`mobile/src/game/client.ts`](./mobile/src/game/client.ts) creates rooms, joins rooms, stores the server address, and opens WebSockets. Types are in [`mobile/src/game/types.ts`](./mobile/src/game/types.ts).

### Not included yet

- There is **no complete Expo project**: `mobile/package.json`, an Expo entry point, app configuration, and screen/navigation code are missing. The mobile files cannot currently produce an APK by themselves.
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
| Board layout, selection, legal-target markers, check/capture animations | [`mobile/src/components/ChessBoard.tsx`](./mobile/src/components/ChessBoard.tsx) |
| Chess-piece SVG drawings and piece animation | [`mobile/src/components/OrbitPiece.tsx`](./mobile/src/components/OrbitPiece.tsx) |

## Run the backend locally

From PowerShell:

```powershell
cd server
py -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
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
.\\.venv\\Scripts\\Activate.ps1
python -m pip install -r requirements-build.txt
.\\build-desktop.ps1
```

The output is `server/dist/orbit-chess-api.exe`. Test it before publishing. If you need a new `Orbit Chess Setup.exe`, the missing Electron shell and installer configuration must first be recovered or rebuilt; this repository does not currently contain enough source to reproduce that installer.

## APK and website status

- **APK builder:** No. The repository has some React Native/Expo components, but it is missing the project manifest and app entry point required by Expo/EAS.
- **Website:** No. There is no web app entry point or browser UI. The FastAPI server can run locally, but it is only the game API.
- **Local play today:** The backend can be run locally and tested through its API/WebSocket endpoints. A usable client requires recovering/completing the mobile or desktop shell.

## What was cleaned

Generated and duplicated local output was removed from the source tree: installer artifacts, `node_modules`, the Python virtual environment, PyInstaller `build`/`dist` output, pytest caches, and Python bytecode caches. These are reproducible and should not be published with the source.

## Next versions

### Three minor improvements

1. **Complete the client shell:** add the missing Expo project files, one app screen, room-code UI, API URL settings, and Android build configuration.
2. **Improve game reliability:** add room expiration, reconnect handling, move history, and clearer server errors.
3. **Make local builds repeatable:** add pinned dependency lockfiles, a documented release checklist, and a script that verifies the API executable before packaging.

### One major improvement

**Move to a complete production architecture:** build a real web/mobile/desktop client, persist games in a database, add authenticated accounts, and deploy the API behind HTTPS with a managed WebSocket-capable service. That changes the current in-memory prototype into a durable multiplayer product.

