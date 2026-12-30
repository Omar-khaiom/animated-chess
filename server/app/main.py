from __future__ import annotations

import asyncio
import json
import secrets
import string
import uuid
from dataclasses import dataclass, field
from typing import Literal

import chess
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

Color = Literal["white", "black"]
ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


@dataclass
class Room:
    code: str
    board: chess.Board = field(default_factory=chess.Board)
    players: dict[str, Color] = field(default_factory=dict)
    sockets: dict[str, WebSocket] = field(default_factory=dict)
    last_move: dict[str, str] | None = None
    resigned_color: Color | None = None
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)


class RoomCredentials(BaseModel):
    code: str
    player_id: str
    color: Color


rooms: dict[str, Room] = {}
app = FastAPI(title="Night Knight Chess", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def new_room_code() -> str:
    while True:
        code = "".join(secrets.choice(ROOM_ALPHABET) for _ in range(6))
        if code not in rooms:
            return code


def get_room(code: str) -> Room:
    room = rooms.get(code.upper())
    if room is None:
        raise HTTPException(status_code=404, detail="Room not found.")
    return room


def state_for(room: Room) -> dict:
    outcome = room.board.outcome()
    if room.resigned_color is not None:
        phase = "finished"
        winner = "black" if room.resigned_color == "white" else "white"
        reason = "resignation"
    elif outcome is not None:
        phase = "finished"
        winner = "white" if outcome.winner is chess.WHITE else "black" if outcome.winner is chess.BLACK else "draw"
        reason = outcome.termination.name.replace("_", " ").lower()
    else:
        phase = "waiting" if "black" not in room.players.values() else "playing"
        winner = None
        reason = None

    return {
        "fen": room.board.fen(),
        "move_number": room.board.fullmove_number,
        "turn": "white" if room.board.turn is chess.WHITE else "black",
        "phase": phase,
        "winner": winner,
        "reason": reason,
        "in_check": room.board.is_check(),
        "last_move": room.last_move,
        "players": {
            color: any(seat == color for seat in room.players.values())
            for color in ("white", "black")
        },
        "connected": {
            color: any(room.players.get(player_id) == color for player_id in room.sockets)
            for color in ("white", "black")
        },
    }


async def broadcast(room: Room) -> None:
    message = {"type": "state", "state": state_for(room)}
    for socket in list(room.sockets.values()):
        try:
            await socket.send_json(message)
        except (RuntimeError, WebSocketDisconnect):
            continue


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/rooms", response_model=RoomCredentials)
async def create_room() -> RoomCredentials:
    code = new_room_code()
    player_id = uuid.uuid4().hex
    rooms[code] = Room(code=code, players={player_id: "white"})
    return RoomCredentials(code=code, player_id=player_id, color="white")


@app.post("/rooms/{code}/join", response_model=RoomCredentials)
async def join_room(code: str) -> RoomCredentials:
    room = get_room(code)
    async with room.lock:
        if "black" in room.players.values():
            raise HTTPException(status_code=409, detail="This room already has two players.")
        player_id = uuid.uuid4().hex
        room.players[player_id] = "black"
    await broadcast(room)
    return RoomCredentials(code=room.code, player_id=player_id, color="black")


async def send_error(socket: WebSocket, message: str) -> None:
    await socket.send_json({"type": "error", "message": message})


async def handle_move(room: Room, player_id: str, socket: WebSocket, payload: dict) -> None:
    async with room.lock:
        color = room.players.get(player_id)
        if color is None:
            await send_error(socket, "This player is not part of the room.")
            return
        if state_for(room)["phase"] != "playing":
            await send_error(socket, "Waiting for another player to join.")
            return
        if color != ("white" if room.board.turn is chess.WHITE else "black"):
            await send_error(socket, "It is not your turn.")
            return

        origin = payload.get("from")
        destination = payload.get("to")
        promotion = payload.get("promotion", "q")
        if (
            not isinstance(origin, str)
            or not isinstance(destination, str)
            or not isinstance(promotion, str)
            or promotion not in {"q", "r", "b", "n"}
        ):
            await send_error(socket, "Move must include valid from and to squares.")
            return

        try:
            from_square = chess.parse_square(origin)
            to_square = chess.parse_square(destination)
            piece = room.board.piece_at(from_square)
            promotes = (
                piece is not None
                and piece.piece_type == chess.PAWN
                and chess.square_rank(to_square) in (0, 7)
            )
            move = chess.Move.from_uci(f"{origin}{destination}{promotion if promotes else ''}")
        except (ValueError, IndexError):
            await send_error(socket, "That move is not legal.")
            return
        if not room.board.is_legal(move):
            await send_error(socket, "That move is not legal.")
            return

        san = room.board.san(move)
        room.board.push(move)
        room.last_move = {"from": origin, "to": destination, "san": san}
    await broadcast(room)


async def handle_resignation(room: Room, player_id: str, socket: WebSocket) -> None:
    async with room.lock:
        color = room.players.get(player_id)
        if color is None:
            await send_error(socket, "This player is not part of the room.")
            return
        if state_for(room)["phase"] != "playing":
            await send_error(socket, "There is no active game to resign from.")
            return
        room.resigned_color = color
    await broadcast(room)


@app.websocket("/ws/{code}/{player_id}")
async def room_socket(websocket: WebSocket, code: str, player_id: str) -> None:
    room = rooms.get(code.upper())
    if room is None or player_id not in room.players:
        await websocket.close(code=1008)
        return

    await websocket.accept()
    previous_socket = room.sockets.get(player_id)
    room.sockets[player_id] = websocket
    if previous_socket is not None:
        await previous_socket.close(code=4001, reason="Reconnected from another client")
    await broadcast(room)

    try:
        while True:
            raw_message = await websocket.receive_text()
            try:
                payload = json.loads(raw_message)
            except json.JSONDecodeError:
                await send_error(websocket, "Send a valid JSON message.")
                continue
            if not isinstance(payload, dict):
                await send_error(websocket, "Unsupported message type.")
                continue
            if payload.get("type") == "move":
                await handle_move(room, player_id, websocket, payload)
            elif payload.get("type") == "resign":
                await handle_resignation(room, player_id, websocket)
            else:
                await send_error(websocket, "Unsupported message type.")
    except WebSocketDisconnect:
        pass
    finally:
        if room.sockets.get(player_id) is websocket:
            del room.sockets[player_id]
            await broadcast(room)
