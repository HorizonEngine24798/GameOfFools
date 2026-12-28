"""Local MCP tools that expose only a player's own next turn and submission."""

import json
import fcntl
import os
from pathlib import Path
import sys
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from threading import Event, Lock

from .codex_trial import DEFAULT_RUN, Relay, read_json


TOOLS = [
    {
        "name": "next_turn",
        "description": "Join and sleep until your next private GameOfFools turn or the phase ends.",
        "inputSchema": {
            "type": "object",
            "properties": {"access": {"type": "string", "description": "Your seat access value"}},
            "required": ["access"],
            "additionalProperties": False,
        },
    },
    {
        "name": "read_history",
        "description": "Read your own recorded prompt and submission for a turn, or search prior turns by keyword.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "access": {"type": "string"},
                "turn_id": {"type": "string"},
                "query": {"type": "string"},
                "before": {"type": "integer", "minimum": 1},
            },
            "required": ["access"],
            "additionalProperties": False,
        },
    },
    {
        "name": "submit_turn",
        "description": "Submit the structured decision for your current GameOfFools turn.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "access": {"type": "string"},
                "turn_id": {"type": "string"},
                "decision": {"type": "object"},
            },
            "required": ["access", "turn_id", "decision"],
            "additionalProperties": False,
        },
    },
]


def serve(directory: Path) -> None:
    output_lock = Lock()
    closed = Event()

    def audit(target: Path, record):
        # Each player has a separate MCP process. Lock across processes and
        # flush before returning so a completed tool call has a durable record.
        path = target / "player-tool-calls.jsonl"
        fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
        with os.fdopen(fd, "a", encoding="utf-8") as stream:
            fcntl.flock(stream, fcntl.LOCK_EX)
            try:
                stream.write(json.dumps(record, ensure_ascii=False) + "\n")
                stream.flush()
                os.fsync(stream.fileno())
            finally:
                fcntl.flock(stream, fcntl.LOCK_UN)

    def reply(message_id, *, result=None, error=None):
        payload = {"jsonrpc": "2.0", "id": message_id}
        if error is None:
            payload["result"] = result
        else:
            payload["error"] = error
        with output_lock:
            print(json.dumps(payload), flush=True)

    def call_tool(message_id, params):
        call_id = uuid.uuid4().hex
        target = directory
        try:
            args = params.get('arguments', {})
            access = args.get('access') if isinstance(args, dict) else None
            routes = read_json(directory / 'seat-routes.local.json', {})
            if isinstance(access, str) and access in routes:
                target = Path(routes[access])
            logged = {**params, "arguments": {**args}} if isinstance(args, dict) else params
            if isinstance(args, dict) and "access" in args:
                logged["arguments"]["access"] = "[redacted]"
            audit(target, {"ts": time.time(), "call_id": call_id, "direction": "request",
                   "params": logged})
            relay = Relay(target)
            name = params["name"]
            args = params["arguments"]
            if name == "next_turn":
                data = relay.next_turn(args["access"], closed.is_set)
            elif name == "read_history":
                data = relay.read_history(args["access"], args.get("turn_id"), args.get("query", ""),
                                          args.get("before"))
            elif name == "submit_turn":
                data = relay.submit_turn(args["access"], args["turn_id"], args["decision"])
            else:
                raise ValueError("Unknown game tool.")
            is_error = False
        except (ValueError, KeyError, TypeError) as error:
            data = {"status": "error", "reason": str(error)}
            is_error = True
        except OSError:
            data = {"status": "error", "reason": "The local referee files are unavailable."}
            is_error = True
        result = {"content": [{"type": "text", "text": json.dumps(data)}], "isError": is_error}
        try:
            audit(target, {"ts": time.time(), "call_id": call_id, "direction": "response",
                   "result": result})
        except OSError:
            reply(message_id, error={"code": -32603, "message": "Unable to record game tool response."})
            return
        reply(message_id, result=result)

    with ThreadPoolExecutor(max_workers=16) as workers:
        for line in sys.stdin:
            try:
                message = json.loads(line)
            except json.JSONDecodeError:
                reply(None, error={"code": -32700, "message": "Invalid JSON."})
                continue
            if not isinstance(message, dict) or "id" not in message:
                continue
            message_id = message["id"]
            method = message.get("method")
            if method == "initialize":
                version = message.get("params", {}).get("protocolVersion", "2025-03-26")
                reply(message_id, result={
                    "protocolVersion": version, "capabilities": {"tools": {}},
                    "serverInfo": {"name": "gameoffools", "version": "1.0"},
                })
            elif method == "ping":
                reply(message_id, result={})
            elif method == "tools/list":
                reply(message_id, result={"tools": TOOLS})
            elif method == "tools/call":
                workers.submit(call_tool, message_id, message.get("params", {}))
            else:
                reply(message_id, error={"code": -32601, "message": "Method unavailable."})

        closed.set()


if __name__ == "__main__":
    serve(Path(os.environ.get("GAMEOFFOOLS_RUN_DIR", str(DEFAULT_RUN))))
