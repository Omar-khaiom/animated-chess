from __future__ import annotations

import asyncio
import os
import socket

import uvicorn

from app.main import app


async def main() -> None:
    port = 8000
    host = os.environ.get("ORBIT_CHESS_HOST", "0.0.0.0")
    listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    listener.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    listener.bind((host, port))
    listener.listen(socket.SOMAXCONN)
    print(f"ORBIT_CHESS_READY={host}:{port}", flush=True)

    server = uvicorn.Server(
        uvicorn.Config(app, host=host, port=port, log_level="warning")
    )
    await server.serve(sockets=[listener])


if __name__ == "__main__":
    asyncio.run(main())
