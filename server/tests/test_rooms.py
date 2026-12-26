from fastapi.testclient import TestClient

from app.main import app, rooms


def setup_function() -> None:
    rooms.clear()


def open_players(client: TestClient):
    white = client.post("/rooms").json()
    black = client.post(f"/rooms/{white['code']}/join").json()
    return white, black


def test_private_room_assigns_two_seats_and_rejects_third_player() -> None:
    with TestClient(app) as client:
        white = client.post("/rooms").json()
        assert white["color"] == "white"

        black = client.post(f"/rooms/{white['code'].lower()}/join")
        assert black.status_code == 200
        assert black.json()["color"] == "black"

        full = client.post(f"/rooms/{white['code']}/join")
        assert full.status_code == 409


def test_legal_moves_synchronize_and_wrong_turn_is_rejected() -> None:
    with TestClient(app) as client:
        white, black = open_players(client)
        with client.websocket_connect(f"/ws/{white['code']}/{white['player_id']}") as white_ws:
            with client.websocket_connect(f"/ws/{black['code']}/{black['player_id']}") as black_ws:
                white_ws.receive_json()
                assert white_ws.receive_json()["state"]["phase"] == "playing"
                assert black_ws.receive_json()["state"]["phase"] == "playing"

                white_ws.send_json({"type": "move", "from": "e2", "to": "e4"})
                white_state = white_ws.receive_json()["state"]
                black_state = black_ws.receive_json()["state"]
                assert white_state == black_state
                assert white_state["turn"] == "black"
                assert white_state["last_move"]["san"] == "e4"

                white_ws.send_json({"type": "move", "from": "e7", "to": "e5"})
                assert white_ws.receive_json()["type"] == "error"

                black_ws.send_json({"type": "move", "from": "e7", "to": "e5"})
                white_state = white_ws.receive_json()["state"]
                black_state = black_ws.receive_json()["state"]
                assert white_state == black_state
                assert white_state["turn"] == "white"


def test_checkmate_broadcasts_winner_and_finished_phase() -> None:
    with TestClient(app) as client:
        white, black = open_players(client)
        with client.websocket_connect(f"/ws/{white['code']}/{white['player_id']}") as white_ws:
            with client.websocket_connect(f"/ws/{black['code']}/{black['player_id']}") as black_ws:
                white_ws.receive_json()
                white_ws.receive_json()
                black_ws.receive_json()

                moves = [
                    (white_ws, black_ws, "f2", "f3"),
                    (black_ws, white_ws, "e7", "e5"),
                    (white_ws, black_ws, "g2", "g4"),
                    (black_ws, white_ws, "d8", "h4"),
                ]
                final_state = None
                for mover, observer, origin, destination in moves:
                    mover.send_json({"type": "move", "from": origin, "to": destination})
                    final_state = mover.receive_json()["state"]
                    assert final_state == observer.receive_json()["state"]

                assert final_state is not None
                assert final_state["phase"] == "finished"
                assert final_state["winner"] == "black"
                assert final_state["in_check"] is True
