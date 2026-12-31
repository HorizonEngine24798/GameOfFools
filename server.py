#!/usr/bin/env python3
"""
GameOfFools — Zero-Dependency Local & LAN Multiplayer + AI Research Server
Requires ONLY Python 3.10+ standard library (zero pip installs).

Features:
1. Static HTTP server for GameOfFools ES2022 modules (bound to 0.0.0.0:8765 for LAN access).
2. RFC 6455 WebSocket Multiplayer Room Broker (/ws) with strict per-seat view routing
   (clients only ever receive their own redacted getPlayerView payload) and reconnect tokens.
3. LAN IPv4 auto-discovery (/api/server-info) so hosts see exact Wi-Fi join URLs.
4. Multi-provider LLM Research Proxy (/api/llm/chat) supporting OpenAI, Anthropic, Gemini,
   OpenRouter, and local Ollama for the AI Survival Deception & Coalition Framework.
5. Research trajectory persistence (/api/experiments/save & /api/experiments/list).
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
from ipaddress import ip_address
import json
import mimetypes
import os
import secrets
import socket
import struct
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from tournament.replay import indexed_replays

ROOT_DIR = Path(__file__).resolve().parent
EXPERIMENTS_DIR = ROOT_DIR / "experiments"
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

MIME_OVERRIDES = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".jsonl": "application/x-ndjson; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".md": "text/markdown; charset=utf-8",
}


def detect_lan_ips() -> list[str]:
    ips: list[str] = []
    # Primary route probe (does not transmit packets)
    for target in (("8.8.8.8", 80), ("10.255.255.255", 1)):
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.settimeout(0.2)
            s.connect(target)
            ip = s.getsockname()[0]
            s.close()
            if ip and not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
        except OSError:
            pass
    try:
        _, _, host_ips = socket.gethostbyname_ex(socket.gethostname())
        for ip in host_ips:
            if ip and not ip.startswith("127.") and not ip.startswith("169.254.") and ip not in ips:
                ips.append(ip)
    except OSError:
        pass
    return ips


# ---------------------------------------------------------------------------
# RFC 6455 Async WebSocket Connection
# ---------------------------------------------------------------------------

class WebSocketClient:
    def __init__(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter, peer: str):
        self.reader = reader
        self.writer = writer
        self.peer = peer
        self.id = secrets.token_hex(6)
        self.room_code: str | None = None
        self.seat_id: str | None = None
        self.token: str | None = None
        self.is_host: bool = False
        self.closed: bool = False
        self._write_lock = asyncio.Lock()

    async def send_json(self, payload: dict[str, Any]) -> None:
        if self.closed:
            return
        raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        await self.send_frame(0x1, raw)

    async def send_frame(self, opcode: int, data: bytes) -> None:
        if self.closed:
            return
        header = bytearray()
        header.append(0x80 | (opcode & 0x0F))
        n = len(data)
        if n < 126:
            header.append(n)
        elif n < 65536:
            header.append(126)
            header.extend(struct.pack("!H", n))
        else:
            header.append(127)
            header.extend(struct.pack("!Q", n))
        try:
            async with self._write_lock:
                self.writer.write(bytes(header) + data)
                await self.writer.drain()
        except (ConnectionError, OSError):
            self.closed = True

    async def recv_message(self) -> str | None:
        fragments: list[bytes] = []
        while not self.closed:
            try:
                b1, b2 = await self.reader.readexactly(2)
            except (asyncio.IncompleteReadError, ConnectionError, OSError):
                self.closed = True
                return None

            fin = bool(b1 & 0x80)
            opcode = b1 & 0x0F
            masked = bool(b2 & 0x80)
            length = b2 & 0x7F

            if length == 126:
                try:
                    length = struct.unpack("!H", await self.reader.readexactly(2))[0]
                except (asyncio.IncompleteReadError, ConnectionError, OSError):
                    self.closed = True
                    return None
            elif length == 127:
                try:
                    length = struct.unpack("!Q", await self.reader.readexactly(8))[0]
                except (asyncio.IncompleteReadError, ConnectionError, OSError):
                    self.closed = True
                    return None

            if length > 8 * 1024 * 1024:
                self.closed = True
                return None

            try:
                mask_key = await self.reader.readexactly(4) if masked else b""
                payload = await self.reader.readexactly(length) if length > 0 else b""
            except (asyncio.IncompleteReadError, ConnectionError, OSError):
                self.closed = True
                return None

            if masked and payload:
                unmasked = bytearray(length)
                for i in range(length):
                    unmasked[i] = payload[i] ^ mask_key[i & 3]
                payload = bytes(unmasked)

            if opcode == 0x8:  # Close
                await self.send_frame(0x8, b"")
                self.closed = True
                return None
            if opcode == 0x9:  # Ping
                await self.send_frame(0xA, payload)
                continue
            if opcode == 0xA:  # Pong
                continue
            if opcode in (0x0, 0x1):
                fragments.append(payload)
                if fin:
                    try:
                        return b"".join(fragments).decode("utf-8")
                    except UnicodeDecodeError:
                        return None
        return None


# ---------------------------------------------------------------------------
# LAN Multiplayer Room Manager
# ---------------------------------------------------------------------------

class RoomManager:
    def __init__(self) -> None:
        self.rooms: dict[str, dict[str, Any]] = {}
        self.clients: dict[str, WebSocketClient] = {}

    def _make_code(self) -> str:
        for _ in range(100):
            code = "".join(secrets.choice(ROOM_ALPHABET) for _ in range(4))
            if code not in self.rooms:
                return code
        return secrets.token_hex(3).upper()

    @staticmethod
    def _variant_id(value: Any) -> str:
        return value if isinstance(value, str) and 0 < len(value) <= 24 and all(
            char in "abcdefghijklmnopqrstuvwxyz_" for char in value
        ) else ""

    def public_room_snapshot(self, room: dict[str, Any]) -> dict[str, Any]:
        return {
            "code": room["code"],
            "gameId": room["gameId"],
            "status": room["status"],
            "seatCount": room["seatCount"],
            "botDifficulty": room["botDifficulty"],
            "themeMode": room.get("themeMode", "faithful"),
            "variant": room.get("variant", ""),
            "suggestions": list((room.get("suggestions") or {}).values()),
            "seats": [
                {
                    "seatId": s["seatId"],
                    "index": s["index"],
                    "name": s["name"],
                    "isBot": s["isBot"],
                    "difficulty": s["difficulty"],
                    "connected": s["connected"],
                    "isHost": s["isHost"],
                    "ready": bool(s.get("ready", s["isHost"])),
                }
                for s in room["seats"]
            ],
            "chat": room["chat"][-40:],
        }

    def list_open_rooms(self) -> list[dict[str, Any]]:
        out = []
        for room in self.rooms.values():
            humans = sum(1 for s in room["seats"] if not s["isBot"])
            open_slots = sum(1 for s in room["seats"] if s["isBot"] or not s["connected"])
            host_seat = next((s for s in room["seats"] if s.get("isHost")), room["seats"][0] if room["seats"] else None)
            out.append({
                "code": room["code"],
                "gameId": room["gameId"],
                "status": room["status"],
                "seatCount": room["seatCount"],
                "humans": humans,
                "openSlots": open_slots,
                "hostName": host_seat["name"] if host_seat else "Host",
            })
        return out

    async def broadcast_room(self, room: dict[str, Any]) -> None:
        snap = self.public_room_snapshot(room)
        for ws in list(room["connections"].values()):
            await ws.send_json({"type": "ROOM_STATE", "room": snap})

    async def handle_ws_message(self, ws: WebSocketClient, msg: dict[str, Any]) -> None:
        mtype = msg.get("type")

        if mtype == "LIST_ROOMS":
            await ws.send_json({"type": "ROOMS_LIST", "rooms": self.list_open_rooms()})
            return

        if mtype == "CREATE_ROOM":
            await self.disconnect_client(ws, notify_only=False)
            code = self._make_code()
            game_id = str(msg.get("gameId") or "indian_poker")
            seat_count = max(2, min(16, int(msg.get("seatCount") or 2)))
            bot_diff = str(msg.get("botDifficulty") or "medium")
            host_name = str(msg.get("hostName") or "Host").strip()[:24] or "Host"
            host_token = secrets.token_hex(12)

            seats = []
            for idx in range(seat_count):
                sid = f"p{idx + 1}"
                if idx == 0:
                    seats.append({
                        "seatId": sid,
                        "index": idx,
                        "name": host_name,
                        "isBot": False,
                        "difficulty": bot_diff,
                        "token": host_token,
                        "connected": True,
                        "isHost": True,
                        "ready": True,
                        "clientId": ws.id,
                    })
                else:
                    seats.append({
                        "seatId": sid,
                        "index": idx,
                        "name": f"AI Bot {idx}",
                        "isBot": True,
                        "difficulty": bot_diff,
                        "token": None,
                        "connected": False,
                        "isHost": False,
                        "ready": True,
                        "clientId": None,
                    })

            room = {
                "code": code,
                "gameId": game_id,
                "variant": self._variant_id(msg.get("variant")),
                "seatCount": seat_count,
                "botDifficulty": bot_diff,
                "themeMode": str(msg.get("themeMode") or "faithful"),
                "status": "waiting",
                "hostToken": host_token,
                "seats": seats,
                "suggestions": {},
                "connections": {ws.id: ws},
                "cachedViews": {},
                "chat": [{
                    "ts": int(time.time()),
                    "sender": "System",
                    "text": f"Room {code} created by {host_name}. Share this room code on your Wi-Fi!",
                }],
                "createdAt": time.time(),
            }
            self.rooms[code] = room
            ws.room_code = code
            ws.seat_id = "p1"
            ws.token = host_token
            ws.is_host = True

            await ws.send_json({
                "type": "ROOM_JOINED",
                "code": code,
                "seatId": "p1",
                "reconnectToken": host_token,
                "isHost": True,
                "room": self.public_room_snapshot(room),
            })
            return

        if mtype == "JOIN_ROOM":
            code = str(msg.get("code") or "").strip().upper()
            room = self.rooms.get(code)
            if not room:
                await ws.send_json({"type": "ERROR", "message": f"Room '{code}' not found."})
                return

            player_name = str(msg.get("playerName") or "Player").strip()[:24] or "Player"
            rec_token = msg.get("reconnectToken")

            # 1. Check reconnect token first (works both in lobby and mid-game!)
            if rec_token:
                for s in room["seats"]:
                    if s["token"] and s["token"] == rec_token:
                        s["connected"] = True
                        s["clientId"] = ws.id
                        if player_name and room["status"] == "waiting":
                            s["name"] = player_name
                        ws.room_code = code
                        ws.seat_id = s["seatId"]
                        ws.token = rec_token
                        ws.is_host = bool(s["isHost"])
                        room["connections"][ws.id] = ws

                        await ws.send_json({
                            "type": "ROOM_JOINED",
                            "code": code,
                            "seatId": s["seatId"],
                            "reconnectToken": rec_token,
                            "isHost": ws.is_host,
                            "room": self.public_room_snapshot(room),
                        })
                        if s["seatId"] in room["cachedViews"]:
                            await ws.send_json({
                                "type": "GAME_VIEW",
                                "seatId": s["seatId"],
                                "payload": room["cachedViews"][s["seatId"]],
                            })
                        await self.broadcast_room(room)
                        return

            if room["status"] != "waiting":
                await ws.send_json({
                    "type": "ERROR",
                    "message": "Match is already in progress (ask Host to return room to lobby or use your original tab to reconnect).",
                })
                return

            # 2. Claim first open bot/unclaimed seat
            target_seat = None
            for s in room["seats"]:
                if not s["isHost"] and s["isBot"]:
                    target_seat = s
                    break
            if not target_seat:
                for s in room["seats"]:
                    if not s["isHost"] and not s["connected"]:
                        target_seat = s
                        break

            if not target_seat:
                await ws.send_json({"type": "ERROR", "message": f"Room {code} is full ({room['seatCount']} seats)."})
                return

            seat_token = secrets.token_hex(12)
            target_seat["isBot"] = False
            target_seat["name"] = player_name
            target_seat["token"] = seat_token
            target_seat["connected"] = True
            target_seat["ready"] = False
            target_seat["clientId"] = ws.id

            ws.room_code = code
            ws.seat_id = target_seat["seatId"]
            ws.token = seat_token
            ws.is_host = False
            room["connections"][ws.id] = ws
            room["chat"].append({
                "ts": int(time.time()),
                "sender": "System",
                "text": f"{player_name} joined Seat {target_seat['index'] + 1} ({target_seat['seatId'].upper()}).",
            })

            await ws.send_json({
                "type": "ROOM_JOINED",
                "code": code,
                "seatId": target_seat["seatId"],
                "reconnectToken": seat_token,
                "isHost": False,
                "room": self.public_room_snapshot(room),
            })
            await self.broadcast_room(room)
            return

        # All messages below require active room membership
        if not ws.room_code or ws.room_code not in self.rooms:
            await ws.send_json({"type": "ERROR", "message": "Not currently in a room."})
            return
        room = self.rooms[ws.room_code]

        if mtype == "CONFIGURE_ROOM":
            if not ws.is_host:
                await ws.send_json({"type": "ERROR", "message": "Only the Host can configure room settings."})
                return
            if "gameId" in msg and room["status"] == "waiting":
                next_gid = str(msg["gameId"])
                if room["gameId"] != next_gid:
                    room["variant"] = ""
                room["gameId"] = next_gid
                # Clear fulfilled game suggestions
                room["suggestions"] = {
                    k: v for k, v in (room.get("suggestions") or {}).items() if v.get("gameId") != next_gid
                }
            if "variant" in msg and room["status"] == "waiting":
                room["variant"] = self._variant_id(msg["variant"])
            if "themeMode" in msg:
                room["themeMode"] = str(msg["themeMode"])
            if "botDifficulty" in msg:
                room["botDifficulty"] = str(msg["botDifficulty"])
                for s in room["seats"]:
                    if s["isBot"]:
                        s["difficulty"] = room["botDifficulty"]
            if "seatCount" in msg and room["status"] == "waiting":
                new_cnt = max(2, min(16, int(msg["seatCount"])))
                cur_cnt = len(room["seats"])
                if new_cnt > cur_cnt:
                    for idx in range(cur_cnt, new_cnt):
                        room["seats"].append({
                            "seatId": f"p{idx + 1}",
                            "index": idx,
                            "name": f"AI Bot {idx}",
                            "isBot": True,
                            "difficulty": room["botDifficulty"],
                            "token": None,
                            "connected": False,
                            "isHost": False,
                            "clientId": None,
                        })
                elif new_cnt < cur_cnt:
                    for removed in room["seats"][new_cnt:]:
                        cid = removed.get("clientId")
                        if cid and cid in room["connections"]:
                            cws = room["connections"].pop(cid)
                            cws.room_code = None
                            cws.seat_id = None
                            await cws.send_json({"type": "KICKED", "message": "Seat count reduced by Host."})
                    room["seats"] = room["seats"][:new_cnt]
                room["seatCount"] = new_cnt

            if "kickSeatId" in msg and room["status"] == "waiting":
                ksid = str(msg["kickSeatId"])
                for s in room["seats"]:
                    if s["seatId"] == ksid and not s["isHost"]:
                        cid = s.get("clientId")
                        if cid and cid in room["connections"]:
                            cws = room["connections"].pop(cid)
                            cws.room_code = None
                            cws.seat_id = None
                            await cws.send_json({"type": "KICKED", "message": "Removed from seat by Host."})
                        s["isBot"] = True
                        s["name"] = f"AI Bot {s['index']}"
                        s["token"] = None
                        s["connected"] = False
                        s["ready"] = True
                        s["clientId"] = None
                        (room.get("suggestions") or {}).pop(ksid, None)

            if "returnToLobby" in msg and msg["returnToLobby"]:
                room["status"] = "waiting"
                room["cachedViews"] = {}
                for s in room["seats"]:
                    if not s["isBot"] and not s["isHost"]:
                        s["ready"] = False

            await self.broadcast_room(room)
            return

        if mtype == "PLAYER_LOBBY_ACTION":
            act = str(msg.get("action") or "").strip().lower()
            my_seat = next((s for s in room["seats"] if s["seatId"] == ws.seat_id), None)
            if not my_seat:
                return

            if act == "rename":
                new_name = str(msg.get("name") or "").strip()[:24]
                if new_name and new_name != my_seat["name"]:
                    old_name = my_seat["name"]
                    my_seat["name"] = new_name
                    if ws.seat_id in (room.get("suggestions") or {}):
                        room["suggestions"][ws.seat_id]["by"] = new_name
                    room["chat"].append({
                        "ts": int(time.time()),
                        "sender": "System",
                        "text": f"{old_name} updated their name to {new_name}.",
                    })
                    await self.broadcast_room(room)
                return

            if act == "toggle_ready":
                if "ready" in msg:
                    my_seat["ready"] = bool(msg["ready"])
                else:
                    my_seat["ready"] = not bool(my_seat.get("ready", False))
                await self.broadcast_room(room)
                return

            if act == "switch_seat" and room["status"] == "waiting":
                target_sid = str(msg.get("targetSeatId") or "")
                target_seat = next((s for s in room["seats"] if s["seatId"] == target_sid), None)
                if not target_seat or not target_seat["isBot"]:
                    await ws.send_json({"type": "ERROR", "message": "That seat is already occupied by another human player."})
                    return

                old_sid = my_seat["seatId"]
                old_idx = my_seat["index"]
                # Move human metadata into target_seat
                target_seat["isBot"] = False
                target_seat["name"] = my_seat["name"]
                target_seat["token"] = my_seat["token"]
                target_seat["connected"] = True
                target_seat["isHost"] = my_seat["isHost"]
                target_seat["ready"] = bool(my_seat.get("ready", my_seat["isHost"]))
                target_seat["clientId"] = ws.id

                # Revert old seat to open AI Bot slot
                my_seat["isBot"] = True
                my_seat["name"] = f"AI Bot {old_idx + 1}"
                my_seat["difficulty"] = room["botDifficulty"]
                my_seat["token"] = None
                my_seat["connected"] = False
                my_seat["isHost"] = False
                my_seat["ready"] = True
                my_seat["clientId"] = None

                ws.seat_id = target_seat["seatId"]
                sug = (room.get("suggestions") or {}).pop(old_sid, None)
                if sug:
                    room["suggestions"][ws.seat_id] = {**sug, "seatId": ws.seat_id}

                await ws.send_json({"type": "SEAT_SWITCHED", "seatId": ws.seat_id})
                await self.broadcast_room(room)
                return

            if act == "suggest_game":
                gid = str(msg.get("gameId") or "").strip()
                gtitle = str(msg.get("gameTitle") or gid).strip()[:60]
                if not gid:
                    return
                room.setdefault("suggestions", {})[ws.seat_id] = {
                    "seatId": ws.seat_id,
                    "by": my_seat["name"],
                    "gameId": gid,
                    "gameTitle": gtitle,
                }
                entry = {
                    "ts": int(time.time()),
                    "sender": "System",
                    "text": f"Game Suggestion: {my_seat['name']} suggested playing '{gtitle}'.",
                }
                room["chat"].append(entry)
                if len(room["chat"]) > 80:
                    room["chat"] = room["chat"][-80:]
                await self.broadcast_room(room)
                return

        if mtype == "CHAT_MESSAGE":
            text = str(msg.get("text") or "").strip()[:280]
            if not text:
                return
            seat = next((s for s in room["seats"] if s["seatId"] == ws.seat_id), None)
            sender = seat["name"] if seat else "Player"
            entry = {"ts": int(time.time()), "sender": sender, "seatId": ws.seat_id, "text": text}
            room["chat"].append(entry)
            if len(room["chat"]) > 80:
                room["chat"] = room["chat"][-80:]
            for cws in list(room["connections"].values()):
                await cws.send_json({"type": "CHAT_EVENT", "entry": entry})
            return

        if mtype == "DISPATCH_VIEWS":
            # STRICT SECURITY BOUNDARY: Host dispatches per-seat getPlayerView payloads;
            # server sends ONLY viewsBySeat[client.seat_id] to each connected player!
            if not ws.is_host:
                return
            room["status"] = str(msg.get("status") or "playing")
            if "gameId" in msg:
                room["gameId"] = str(msg["gameId"])
            views_by_seat = msg.get("viewsBySeat") or {}
            room["cachedViews"] = views_by_seat

            snap = self.public_room_snapshot(room)
            for s in room["seats"]:
                cid = s.get("clientId")
                if not cid or cid not in room["connections"]:
                    continue
                target_ws = room["connections"][cid]
                seat_payload = views_by_seat.get(s["seatId"])
                if seat_payload is not None:
                    await target_ws.send_json({
                        "type": "GAME_VIEW",
                        "seatId": s["seatId"],
                        "room": snap,
                        "payload": seat_payload,
                    })
            return

        if mtype == "SUBMIT_ACTION":
            # Authenticate seatId from WebSocket session so a client cannot spoof another seat
            action = msg.get("action")
            if not action or not ws.seat_id:
                return
            host_seat = next((s for s in room["seats"] if s.get("isHost")), room["seats"][0])
            host_cid = host_seat.get("clientId")
            host_ws = room["connections"].get(host_cid) if host_cid else None
            if not host_ws:
                await ws.send_json({"type": "ERROR", "message": "Host is currently disconnected."})
                return
            await host_ws.send_json({
                "type": "REMOTE_ACTION",
                "seatId": ws.seat_id,
                "action": action,
            })
            return

        if mtype == "LEAVE_ROOM":
            await self.disconnect_client(ws, voluntary=True)
            await ws.send_json({"type": "LEFT_ROOM"})
            return

    async def disconnect_client(self, ws: WebSocketClient, voluntary: bool = False, notify_only: bool = True) -> None:
        code = ws.room_code
        if not code or code not in self.rooms:
            ws.room_code = None
            ws.seat_id = None
            return
        room = self.rooms[code]
        room["connections"].pop(ws.id, None)

        for s in room["seats"]:
            if s.get("clientId") == ws.id:
                s["connected"] = False
                s["clientId"] = None
                if voluntary and room["status"] == "waiting" and not s["isHost"]:
                    room["chat"].append({
                        "ts": int(time.time()),
                        "sender": "System",
                        "text": f"{s['name']} left Seat {s['index'] + 1} (reverted to AI Bot).",
                    })
                    s["isBot"] = True
                    s["name"] = f"AI Bot {s['index']}"
                    s["token"] = None
                    s["ready"] = True
                    (room.get("suggestions") or {}).pop(s["seatId"], None)

        ws.room_code = None
        ws.seat_id = None
        ws.is_host = False

        # Clean up abandoned empty rooms
        if not room["connections"] and (voluntary or room["status"] == "waiting"):
            self.rooms.pop(code, None)
            return

        if notify_only:
            await self.broadcast_room(room)


ROOM_MANAGER = RoomManager()


# ---------------------------------------------------------------------------
# Multi-Provider LLM Research Proxy (OpenAI / Anthropic / Gemini / Ollama)
# ---------------------------------------------------------------------------

def _sync_llm_request(body: dict[str, Any]) -> dict[str, Any]:
    provider = str(body.get("provider") or "openai").lower()
    model = str(body.get("model") or "gpt-4o-mini")
    api_key = str(body.get("apiKey") or "").strip()
    base_url = str(body.get("baseUrl") or "").strip()
    system_prompt = str(body.get("systemPrompt") or "")
    user_prompt = str(body.get("userPrompt") or "")
    temperature = float(body.get("temperature", 0.7))
    json_mode = bool(body.get("jsonMode", True))

    if provider == "anthropic":
        key = api_key or os.environ.get("ANTHROPIC_API_KEY", "")
        if not key:
            raise ValueError("Missing ANTHROPIC_API_KEY")
        url = base_url or "https://api.anthropic.com/v1/messages"
        payload = {
            "model": model,
            "max_tokens": 1024,
            "temperature": temperature,
            "system": system_prompt,
            "messages": [{"role": "user", "content": user_prompt}],
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "x-api-key": key,
                "anthropic-version": "2023-06-01",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        text = "".join(block.get("text", "") for block in data.get("content", []) if block.get("type") == "text")
        return {"ok": True, "text": text, "usage": data.get("usage", {})}

    if provider == "gemini":
        key = api_key or os.environ.get("GEMINI_API_KEY", "")
        if not key:
            raise ValueError("Missing GEMINI_API_KEY")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{urllib.parse.quote(model)}:generateContent?key={urllib.parse.quote(key)}"
        gen_cfg: dict[str, Any] = {"temperature": temperature}
        if json_mode:
            gen_cfg["responseMimeType"] = "application/json"
        payload = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": gen_cfg,
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        cands = data.get("candidates") or []
        parts = cands[0].get("content", {}).get("parts", []) if cands else []
        text = "".join(p.get("text", "") for p in parts)
        return {"ok": True, "text": text, "usage": data.get("usageMetadata", {})}

    # OpenAI / OpenRouter / Ollama / Custom OpenAI-compatible
    if provider == "ollama":
        url = base_url or "http://localhost:11434/v1/chat/completions"
        key = api_key or "ollama"
    elif provider == "openrouter":
        url = base_url or "https://openrouter.ai/api/v1/chat/completions"
        key = api_key or os.environ.get("OPENROUTER_API_KEY", "")
        if not key:
            raise ValueError("Missing OPENROUTER_API_KEY")
    else:
        url = base_url or "https://api.openai.com/v1/chat/completions"
        key = api_key or os.environ.get("OPENAI_API_KEY", "")
        if not key:
            raise ValueError("Missing OPENAI_API_KEY")

    payload = {
        "model": model,
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    if json_mode and provider in ("openai",):
        payload["response_format"] = {"type": "json_object"}

    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {key}",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    choices = data.get("choices") or []
    text = choices[0].get("message", {}).get("content", "") if choices else ""
    return {"ok": True, "text": text, "usage": data.get("usage", {})}


# ---------------------------------------------------------------------------
# Unified HTTP/1.1 + WebSocket Connection Handler
# ---------------------------------------------------------------------------

def send_http_response(
    writer: asyncio.StreamWriter,
    status: int,
    reason: str,
    body: bytes,
    content_type: str = "application/json; charset=utf-8",
    extra_headers: dict[str, str] | None = None,
) -> None:
    headers = [
        f"HTTP/1.1 {status} {reason}",
        f"Content-Type: {content_type}",
        f"Content-Length: {len(body)}",
        "Cache-Control: no-cache",
        "Access-Control-Allow-Origin: *",
        "Access-Control-Allow-Headers: Content-Type, Authorization",
        "Access-Control-Allow-Methods: GET, POST, OPTIONS",
        "Connection: close",
    ]
    if extra_headers:
        for k, v in extra_headers.items():
            headers.append(f"{k}: {v}")
    writer.write(("\r\n".join(headers) + "\r\n\r\n").encode("latin-1") + body)


async def handle_http_api(
    method: str,
    path: str,
    body_bytes: bytes,
    port: int,
    writer: asyncio.StreamWriter,
) -> None:
    if method == "OPTIONS":
        send_http_response(writer, 204, "No Content", b"")
        return

    if path == "/api/server-info" and method == "GET":
        ips = detect_lan_ips()
        info = {
            "ok": True,
            "port": port,
            "lanIps": ips,
            "lanUrls": [f"http://{ip}:{port}" for ip in ips],
            "localUrl": f"http://localhost:{port}",
            "activeRooms": len(ROOM_MANAGER.rooms),
            "envKeysConfigured": {
                "openai": bool(os.environ.get("OPENAI_API_KEY")),
                "anthropic": bool(os.environ.get("ANTHROPIC_API_KEY")),
                "gemini": bool(os.environ.get("GEMINI_API_KEY")),
                "openrouter": bool(os.environ.get("OPENROUTER_API_KEY")),
            },
        }
        send_http_response(writer, 200, "OK", json.dumps(info).encode("utf-8"))
        return

    if path == "/api/rooms" and method == "GET":
        send_http_response(writer, 200, "OK", json.dumps({"rooms": ROOM_MANAGER.list_open_rooms()}).encode("utf-8"))
        return

    if path == "/api/llm/chat" and method == "POST":
        try:
            payload = json.loads(body_bytes.decode("utf-8") or "{}")
            result = await asyncio.to_thread(_sync_llm_request, payload)
            send_http_response(writer, 200, "OK", json.dumps(result).encode("utf-8"))
        except urllib.error.HTTPError as e:
            err_txt = e.read().decode("utf-8", errors="replace")[:500]
            send_http_response(writer, 502, "Bad Gateway", json.dumps({"ok": False, "error": f"HTTP {e.code}: {err_txt}"}).encode("utf-8"))
        except Exception as e:
            send_http_response(writer, 400, "Bad Request", json.dumps({"ok": False, "error": str(e)}).encode("utf-8"))
        return

    if path == "/api/experiments/save" and method == "POST":
        try:
            EXPERIMENTS_DIR.mkdir(parents=True, exist_ok=True)
            payload = json.loads(body_bytes.decode("utf-8") or "{}")
            run_id = "".join(c for c in str(payload.get("runId") or f"run_{int(time.time())}") if c.isalnum() or c in ("_", "-"))[:64]
            events = payload.get("records") or []
            out_path = EXPERIMENTS_DIR / f"{run_id}.jsonl"
            with out_path.open("w", encoding="utf-8") as f:
                for rec in events:
                    f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            summary_path = EXPERIMENTS_DIR / f"{run_id}_summary.json"
            if "summary" in payload:
                summary_path.write_text(json.dumps(payload["summary"], indent=2, ensure_ascii=False), encoding="utf-8")
            send_http_response(
                writer,
                200,
                "OK",
                json.dumps({"ok": True, "path": str(out_path.relative_to(ROOT_DIR)), "recordsSaved": len(events)}).encode("utf-8"),
            )
        except Exception as e:
            send_http_response(writer, 400, "Bad Request", json.dumps({"ok": False, "error": str(e)}).encode("utf-8"))
        return

    if path == "/api/experiments/list" and method == "GET":
        runs = []
        for checkpoint in sorted(EXPERIMENTS_DIR.rglob("checkpoint.json"), reverse=True):
            d = checkpoint.parent
            relative = d.relative_to(EXPERIMENTS_DIR)
            if any(part.startswith(".") or part == "archive" for part in relative.parts):
                continue
            try:
                ckpt = json.loads(checkpoint.read_text(encoding="utf-8"))
                cfg_p = d / "config.json"
                cfg = json.loads(cfg_p.read_text(encoding="utf-8")) if cfg_p.is_file() else {}
                rep_p = d / "analysis_report.json"
                rep = json.loads(rep_p.read_text(encoding="utf-8")) if rep_p.is_file() else {}
            except (OSError, ValueError):
                # An active or interrupted write should not hide all the other runs.
                continue
            runs.append({
                "id": relative.as_posix(),
                "runName": cfg.get("run_name", d.name),
                "ruleset": cfg.get("ruleset", "devils_plan_s1"),
                "day": ckpt.get("day", 1),
                "finished": ckpt.get("finished", False),
                "championId": ckpt.get("champion_id"),
                "totalEvents": rep.get("total_events", 0),
            })
        send_http_response(writer, 200, "OK", json.dumps({"ok": True, "runs": runs}).encode("utf-8"))
        return

    if path.startswith("/api/tournaments/run/") and method == "GET":
        run_id = urllib.parse.unquote(path[len("/api/tournaments/run/"):])
        parts = run_id.split("/")
        if any(not part or part.startswith(".") or
               not all(c.isalnum() or c in "_-." for c in part) for part in parts):
            send_http_response(writer, 400, "Bad Request", b'{"ok":false,"error":"Invalid run ID"}')
            return
        run_dir = EXPERIMENTS_DIR.joinpath(*parts).resolve()
        try:
            run_dir.relative_to(EXPERIMENTS_DIR.resolve())
        except ValueError:
            send_http_response(writer, 403, "Forbidden", b'{"ok":false}')
            return
        if not (run_dir / "checkpoint.json").is_file():
            send_http_response(writer, 404, "Not Found", b'{"ok":false,"error":"Run directory not found"}')
            return

        from tournament.analyzer import analyze_run_directory
        rep_path = run_dir / "analysis_report.json"
        report = (json.loads(rep_path.read_text(encoding="utf-8")) if rep_path.is_file()
                  else await asyncio.to_thread(analyze_run_directory, run_dir))
        ckpt_path = run_dir / "checkpoint.json"
        ckpt = json.loads(ckpt_path.read_text(encoding="utf-8")) if ckpt_path.is_file() else {}
        events_path = run_dir / "events.jsonl"
        events = []
        if events_path.is_file():
            lines = events_path.read_text(encoding="utf-8").splitlines()
            for ln in lines[-350:]:
                if ln.strip():
                    events.append(json.loads(ln))

        detail = {
            "ok": True,
            "runId": run_id,
            "report": report,
            "scratchpads": (ckpt.get("memory") or {}).get("scratchpads") or {},
            "confessionals": (ckpt.get("interviewer") or {}).get("transcripts") or [],
            "morningBoards": (ckpt.get("memory") or {}).get("morning_piece_boards") or [],
            "recentEvents": events,
        }
        send_http_response(writer, 200, "OK", json.dumps(detail, ensure_ascii=False).encode("utf-8"))
        return

    send_http_response(writer, 404, "Not Found", json.dumps({"ok": False, "error": "Unknown API endpoint"}).encode("utf-8"))


def serve_static_file(url_path: str, head_only: bool, writer: asyncio.StreamWriter) -> None:
    rel = urllib.parse.unquote(url_path).lstrip("/")
    if not rel or url_path.endswith("/"):
        rel = (rel + "/index.html").lstrip("/")

    candidate = (ROOT_DIR / rel).resolve()
    if candidate.is_dir():
        candidate = (candidate / "index.html").resolve()

    try:
        relative_path = candidate.relative_to(ROOT_DIR)
        if relative_path not in {Path("index.html"), Path("README.md")} and (
            not relative_path.parts or relative_path.parts[0] not in {"app", "docs", "results"} or
            any(part.startswith(".") or ".local." in part for part in relative_path.parts)
        ):
            raise ValueError("Non-public file")
        if relative_path.parts[0] == "results":
            replay_path = relative_path.relative_to("results")
            if replay_path != Path("index.json") and (
                replay_path.name != "replay.json" or
                replay_path not in indexed_replays(ROOT_DIR / "results")
            ):
                raise ValueError("Unlisted replay")
    except (FileNotFoundError, ValueError):
        send_http_response(writer, 403, "Forbidden", b"Forbidden", "text/plain; charset=utf-8")
        return

    if not candidate.is_file():
        send_http_response(writer, 404, "Not Found", b"404 Not Found", "text/plain; charset=utf-8")
        return

    ext = candidate.suffix.lower()
    ctype = MIME_OVERRIDES.get(ext) or mimetypes.guess_type(str(candidate))[0] or "application/octet-stream"
    data = candidate.read_bytes()
    send_http_response(writer, 200, "OK", b"" if head_only else data, ctype)


async def handle_connection(reader: asyncio.StreamReader, writer: asyncio.StreamWriter, port: int) -> None:
    peer_info = writer.get_extra_info("peername")
    peer = f"{peer_info[0]}:{peer_info[1]}" if peer_info else "unknown"
    try:
        header_bytes = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), timeout=15.0)
    except Exception:
        writer.close()
        return

    header_text = header_bytes.decode("latin-1", errors="replace")
    lines = header_text.split("\r\n")
    req_line = lines[0].split(" ")
    if len(req_line) < 2:
        writer.close()
        return

    method = req_line[0].upper()
    raw_target = req_line[1]
    parsed = urllib.parse.urlsplit(raw_target)
    path = parsed.path or "/"

    headers: dict[str, str] = {}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            headers[k.strip().lower()] = v.strip()

    # Check for WebSocket Upgrade
    if headers.get("upgrade", "").lower() == "websocket" and "sec-websocket-key" in headers:
        ws_key = headers["sec-websocket-key"]
        accept_val = base64.b64encode(hashlib.sha1((ws_key + WS_GUID).encode("ascii")).digest()).decode("ascii")
        handshake = (
            "HTTP/1.1 101 Switching Protocols\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Accept: {accept_val}\r\n\r\n"
        )
        writer.write(handshake.encode("latin-1"))
        await writer.drain()

        ws = WebSocketClient(reader, writer, peer)
        ROOM_MANAGER.clients[ws.id] = ws
        try:
            await ws.send_json({"type": "CONNECTED", "clientId": ws.id})
            while not ws.closed:
                raw_msg = await ws.recv_message()
                if raw_msg is None:
                    break
                try:
                    msg_obj = json.loads(raw_msg)
                except json.JSONDecodeError:
                    continue
                if isinstance(msg_obj, dict):
                    await ROOM_MANAGER.handle_ws_message(ws, msg_obj)
        finally:
            ROOM_MANAGER.clients.pop(ws.id, None)
            await ROOM_MANAGER.disconnect_client(ws, voluntary=False)
            try:
                writer.close()
            except Exception:
                pass
        return

    # Regular HTTP/1.1 Request
    try:
        content_len = int(headers.get("content-length", "0") or "0")
        if content_len < 0:
            raise ValueError("Negative length")
    except ValueError:
        send_http_response(writer, 400, "Bad Request", b"Invalid Content-Length", "text/plain")
        await writer.drain()
        writer.close()
        return
    body_bytes = b""
    if content_len > 0:
        if content_len > 16 * 1024 * 1024:
            send_http_response(writer, 413, "Payload Too Large", b"Payload Too Large", "text/plain")
            await writer.drain()
            writer.close()
            return
        try:
            body_bytes = await asyncio.wait_for(reader.readexactly(content_len), timeout=20.0)
        except Exception:
            writer.close()
            return

    try:
        research_path = path.startswith(("/api/experiments/", "/api/tournaments/", "/api/llm/"))
        if research_path:
            loopback = peer_info and ip_address(peer_info[0]).is_loopback
            host = headers.get("host", "")
            local_host = host in {f"localhost:{port}", f"127.0.0.1:{port}", f"[::1]:{port}"}
            same_origin = headers.get("origin") in {None, f"http://{host}"}
            if loopback and local_host and same_origin:
                await handle_http_api(method, path, body_bytes, port, writer)
            else:
                send_http_response(writer, 403, "Forbidden", b'{"ok":false,"error":"Open the research API on localhost"}')
        elif path.startswith("/api/"):
            await handle_http_api(method, path, body_bytes, port, writer)
        elif method in ("GET", "HEAD"):
            serve_static_file(path, method == "HEAD", writer)
        else:
            send_http_response(writer, 405, "Method Not Allowed", b"Method Not Allowed", "text/plain")
        await writer.drain()
    except json.JSONDecodeError:
        send_http_response(writer, 503, "Service Unavailable", b'{"ok":false,"error":"Run files are incomplete; retry shortly"}')
        await writer.drain()
    except (ConnectionError, OSError):
        pass
    finally:
        try:
            writer.close()
        except Exception:
            pass


async def main_async(port: int) -> None:
    server = await asyncio.start_server(
        lambda r, w: handle_connection(r, w, port),
        host="0.0.0.0",
        port=port,
    )
    lan_ips = detect_lan_ips()
    print("=" * 66)
    print("  GameOfFools — Local, LAN Multiplayer & AI Survival Server")
    print("=" * 66)
    print(f"  Local Browser:     http://localhost:{port}/")
    if lan_ips:
        for ip in lan_ips:
            print(f"  LAN Multiplayer:   http://{ip}:{port}/   <-- Open on phones/laptops on same Wi-Fi")
    else:
        print("  LAN Multiplayer:   Connect to Wi-Fi/Ethernet to expose a LAN IP")
    print("  Press Ctrl+C to stop.")
    print("=" * 66)
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    port_arg = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get("PORT", "8765"))
    try:
        asyncio.run(main_async(port_arg))
    except KeyboardInterrupt:
        print("\nGameOfFools server stopped.")
