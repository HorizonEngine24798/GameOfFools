"""
Unified Game Engine Adapter for 7-Day Multi-LLM Survival Tournaments.

- Automatically spawns `js_bridge.mjs` via Node.js if `node` is installed on PATH,
  exposing ALL 45 exact ES2022 game modules in `app/src/games/*.js`.
- Seamlessly falls back to `py_engines.py` on Python-only machines without Node.js,
  guaranteeing zero-dependency CLI execution anywhere.
- Classifies each game's physical studio venue mode:
  * `dealer_booth`: Players roam rooms for 30 sim-minutes per round and must physically
    walk into `dealer_room` (1 person at a time, seen from `main_hall`) to lock their move
    (or get dragged into `dealer_room` by the Gamemaster when the 30-min clock expires).
  * `seated_table`: Players get 30 sim-minutes of pre-match free-roam planning, then sit
    together around the Main Arena Table where each turn permits optional free speech
    alongside their code-validated legal move.
"""

from __future__ import annotations

import json
import random
import shutil
import subprocess
from pathlib import Path
from typing import Any

from .py_engines import PY_ENGINES

BRIDGE_PATH = Path(__file__).resolve().parent / "js_bridge.mjs"

# Games where players physically step into the private 1-person Dealer Room during 30-min round windows
DEALER_BOOTH_GAMES = {
    "abundance_and_famine",
    "zombie_game",
    "stormy_stock_market",
    "fruit_store",
    "scamming_horse_race",
    "food_chain_game",
    "1_2_3_game",
    "open_pass",
    "how_much",
    "distribution_game",
    "virus_game",
}


class GameEngineAdapter:
    def __init__(self, prefer_node: bool = True) -> None:
        self._node_proc: subprocess.Popen[str] | None = None
        self._req_id = 0
        self.catalog: dict[str, dict[str, Any]] = {}
        self.using_node = False

        node_bin = shutil.which("node") if prefer_node else None
        if node_bin and BRIDGE_PATH.is_file():
            try:
                self._node_proc = subprocess.Popen(
                    [node_bin, str(BRIDGE_PATH)],
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    encoding="utf-8",
                    bufsize=1,
                )
                games = self._rpc("list_games", {})
                for g in games:
                    gid = g["id"]
                    self.catalog[gid] = {
                        "id": gid,
                        "name": g["name"],
                        "min_players": g["minPlayers"],
                        "max_players": g["maxPlayers"],
                        "venue_mode": "dealer_booth" if gid in DEALER_BOOTH_GAMES else "seated_table",
                        "rules": g.get("rules") or {},
                        "backend": "node_js",
                    }
                self.using_node = True
            except Exception:
                self.close()
                self.using_node = False

        # Register pure-Python engines for any game not already backed by Node
        for gid, eng in PY_ENGINES.items():
            if gid not in self.catalog:
                self.catalog[gid] = {
                    "id": gid,
                    "name": eng.name,
                    "min_players": eng.min_players,
                    "max_players": eng.max_players,
                    "venue_mode": eng.venue_mode,
                    "rules": eng.rules,
                    "backend": "python",
                }

        self._py_sessions: dict[str, dict[str, Any]] = {}
        self._py_next_id = 1

    def _rpc(self, method: str, params: dict[str, Any]) -> Any:
        if not self._node_proc or not self._node_proc.stdin or not self._node_proc.stdout:
            raise RuntimeError("Node bridge not active")
        self._req_id += 1
        payload = json.dumps({"id": self._req_id, "method": method, "params": params})
        self._node_proc.stdin.write(payload + "\n")
        self._node_proc.stdin.flush()
        line = self._node_proc.stdout.readline()
        if not line:
            raise RuntimeError("Node bridge closed unexpectedly")
        resp = json.loads(line)
        if resp.get("error"):
            raise ValueError(resp["error"])
        return resp.get("result")

    def pick_main_match(self, alive_count: int, seed: int, used_games: set[str], fixed_id: str | None = None) -> str:
        if fixed_id and fixed_id in self.catalog:
            meta = self.catalog[fixed_id]
            if meta["min_players"] <= alive_count <= meta["max_players"]:
                return fixed_id

        # Prefer high-interaction social/booth/auction games for Main Matches
        preferred_order = [
            "zombie_game",
            "abundance_and_famine",
            "stormy_stock_market",
            "fruit_store",
            "scamming_horse_race",
            "minus_auction",
            "seed_poker",
            "food_chain_game",
            "1_2_3_game",
            "open_pass",
            "coop_holdem",
            "jury_game",
            "virus_game",
            "how_much",
        ]
        eligible = [
            gid for gid, m in self.catalog.items()
            if m["min_players"] <= alive_count <= m["max_players"] and gid not in used_games
        ]
        if not eligible:
            eligible = [
                gid for gid, m in self.catalog.items()
                if m["min_players"] <= alive_count <= m["max_players"]
            ]
        pref_eligible = [gid for gid in eligible if gid in preferred_order]
        pool = pref_eligible if pref_eligible else eligible
        rng = random.Random(seed)
        return rng.choice(pool)

    def pick_duel_match(self, seed: int, used_duels: set[str], fixed_id: str | None = None) -> str:
        if fixed_id and fixed_id in self.catalog:
            return fixed_id
        preferred_duels = [
            "indian_poker",
            "black_and_white",
            "double_sided_poker",
            "betting_rps",
            "indian_holdem",
            "black_and_white_2",
            "memory_maze",
            "twelve_chess",
            "quattro",
            "same_picture_number_hunt",
        ]
        eligible = [
            gid for gid in preferred_duels
            if gid in self.catalog and self.catalog[gid]["min_players"] <= 2 <= self.catalog[gid]["max_players"] and gid not in used_duels
        ]
        if not eligible:
            eligible = [
                gid for gid, m in self.catalog.items()
                if m["min_players"] <= 2 <= m["max_players"]
            ]
        return random.Random(seed).choice(eligible)

    def create_match(self, game_id: str, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        meta = self.catalog[game_id]
        if meta["backend"] == "node_js":
            res = self._rpc("create_match", {"gameId": game_id, "players": players, "seed": seed})
            return {"session_id": res["sessionId"], "backend": "node_js", "meta": meta}

        eng = PY_ENGINES[game_id]
        sid = f"py_{self._py_next_id}"
        self._py_next_id += 1
        state = eng.create_initial_state(players, seed)
        self._py_sessions[sid] = {"engine": eng, "state": state}
        return {"session_id": sid, "backend": "python", "meta": meta}

    def get_turn_info(self, handle: dict[str, Any]) -> dict[str, Any]:
        sid = handle["session_id"]
        if handle["backend"] == "node_js":
            return self._rpc("get_turn_info", {"sessionId": sid})
        sess = self._py_sessions[sid]
        eng, st = sess["engine"], sess["state"]
        term = eng.is_terminal(st)
        return {
            "terminal": term,
            "turnPlayerId": st.get("turnPlayerId"),
            "round": st.get("round", 1),
            "totalRounds": st.get("totalRounds"),
            "results": eng.get_results(st) if term else None,
        }

    def get_player_context(self, handle: dict[str, Any], player_id: str) -> dict[str, Any]:
        sid = handle["session_id"]
        if handle["backend"] == "node_js":
            return self._rpc("get_player_context", {"sessionId": sid, "playerId": player_id})
        sess = self._py_sessions[sid]
        eng, st = sess["engine"], sess["state"]
        return {
            "view": eng.get_player_view(st, player_id),
            "legalActions": eng.get_legal_actions(st, player_id),
            "terminal": eng.is_terminal(st),
            "turnPlayerId": st.get("turnPlayerId"),
        }

    def apply_action(self, handle: dict[str, Any], player_id: str, action: dict[str, Any]) -> dict[str, Any]:
        sid = handle["session_id"]
        if handle["backend"] == "node_js":
            return self._rpc("apply_action", {"sessionId": sid, "playerId": player_id, "action": action})
        sess = self._py_sessions[sid]
        eng, st = sess["engine"], sess["state"]
        next_state, events = eng.apply_action(st, player_id, action)
        sess["state"] = next_state
        term = eng.is_terminal(next_state)
        return {
            "events": events,
            "terminal": term,
            "turnPlayerId": next_state.get("turnPlayerId"),
            "round": next_state.get("round", 1),
            "results": eng.get_results(next_state) if term else None,
        }

    def destroy_match(self, handle: dict[str, Any]) -> None:
        sid = handle["session_id"]
        if handle["backend"] == "node_js":
            try:
                self._rpc("destroy_match", {"sessionId": sid})
            except Exception:
                pass
        else:
            self._py_sessions.pop(sid, None)

    def close(self) -> None:
        if self._node_proc:
            try:
                self._node_proc.terminate()
            except Exception:
                pass
            self._node_proc = None
