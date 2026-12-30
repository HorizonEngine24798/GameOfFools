"""
Unified Game Engine Adapter & Day-Aware Ranked Game Selector for 7-Day AI Tournaments.

HUMAN vs. AI SEPARATION:
- Human browser side (`app/`): Keeps all 45 games and all 4-tier deterministic solvers.
- AI tournament side (`tournament/`):
  1. Zero solver access (`js_bridge.mjs` never loads `app/src/ai/bots/*.js`).
  2. Hard-excludes pure memory, speed-pattern, and raw PEMDAS arithmetic games
     (`AGENT_EXCLUDED_GAMES` — 10 games removed from agentic play).
  3. Ranks all 35 AI-eligible games across explicit usefulness priority tiers:
       * Tier 1 (`priority=100`): High-deception, social-deduction, insider-bluffing,
         cartel-betrayal, auctions, and all Pokers / psychological wagering duels.
       * Tier 2 (`priority=65`): Hidden-info tactical board/card hybrids (`number_chess`,
         `quattro`, `swords_and_shields`, `1_2_3_game`, `middle_race`, `five_five_game`).
       * Tier 3 (`priority=30`): Zero-deception LOW-PLY deterministic strategy games
         (`twelve_chess`, `monorail`, `strategy_yutnori`, `miner_game`, `rules_race`) —
         deprioritized and used ONLY when higher-priority games are unavailable.
       * Tier 4 (`priority=10`): Zero-deception HIGH-PLY perfect-info board games
         (`laser_chess`, `nine_mens_morris`) — lowest-resort fallback only.
  4. Deterministically picks the best game for `(day, total_days, alive_count, ruleset)`
     via seeded top-band semi-random draw, automatically switching to sharp individual-ranking
     cull games on late high-survivor days (e.g. 6 players left on Day 6).
"""

from __future__ import annotations

import json
import random
import shutil
import subprocess
from pathlib import Path
from typing import Any

from .py_engines import PY_ENGINES
from .broadcast_readiness import main_match_readiness

BRIDGE_PATH = Path(__file__).resolve().parent / "js_bridge.mjs"

# Pure performance games (memory, visual pattern speed, PEMDAS math calculation)
# kept for human play in `app/` but permanently excluded from AI agent tournaments.
AGENT_EXCLUDED_GAMES: set[str] = {
    "memory_maze",
    "same_picture_number_hunt",
    "hexagon",
    "gyul_hap",
    "mystery_sign",
    "equation_hi_lo",
    "formula_game",
    "expression_auction",
    "chain_auction",
    "open_pass",
}

# Games where players roam rooms for 30 sim-minutes per round and physically enter `dealer_room`
DEALER_BOOTH_GAMES: set[str] = {
    "abundance_and_famine",
    "zombie_game",
    "stormy_stock_market",
    "fruit_store",
    "scamming_horse_race",
    "food_chain_game",
    "1_2_3_game",
    "how_much",
    "distribution_game",
    "virus_game",
}

# Explicit AI Usefulness Ranking & Tournament Fit Metadata for all 35 AI-eligible games.
# cull_profile:
#   - "sharp_individual": Granular individual chip/cash/point ranking (ideal for late-day multi-kill culls!)
#   - "coalition_squeeze": Capacity-cap famine/squeeze where greedy/betrayed blocs get wiped to 0
#   - "survival_cull": Direct in-match predator/infection mortality separating survivors from dead
#   - "team_split": Hidden-role team victory (great Days 1-3 faction drama; poor for narrowing 6->2 on Day 6)
#   - "moderate": Medium granularity score table
AGENT_GAME_RANKINGS: dict[str, dict[str, Any]] = {
    # --- MULTIPLAYER TIER 1: High-Deception, Social Coalitions, Wagering & Betrayal (100) ---
    "zombie_game":          {"tier": 1, "priority": 100, "deception": "high", "ply": "low",  "cull_profile": "survival_cull",    "min_p": 4},
    "stormy_stock_market":  {"tier": 1, "priority": 100, "deception": "high", "ply": "low",  "cull_profile": "sharp_individual", "min_p": 3},
    "scamming_horse_race":  {"tier": 1, "priority": 100, "deception": "high", "ply": "low",  "cull_profile": "sharp_individual", "min_p": 3},
    "fruit_store":          {"tier": 1, "priority": 98,  "deception": "high", "ply": "low",  "cull_profile": "sharp_individual", "min_p": 3},
    "abundance_and_famine": {"tier": 1, "priority": 96,  "deception": "high", "ply": "low",  "cull_profile": "coalition_squeeze","min_p": 3},
    "seed_poker":           {"tier": 1, "priority": 98,  "deception": "high", "ply": "low",  "cull_profile": "sharp_individual"},
    "minus_auction":        {"tier": 1, "priority": 97,  "deception": "high", "ply": "med",  "cull_profile": "sharp_individual"},
    "coop_holdem":          {"tier": 1, "priority": 95,  "deception": "high", "ply": "low",  "cull_profile": "sharp_individual"},
    "virus_game":           {"tier": 1, "priority": 96,  "deception": "high", "ply": "low",  "cull_profile": "team_split"},
    "food_chain_game":      {"tier": 1, "priority": 94,  "deception": "high", "ply": "low",  "cull_profile": "survival_cull"},
    "doubt_yutnori":        {"tier": 1, "priority": 92,  "deception": "high", "ply": "med",  "cull_profile": "sharp_individual"},
    "how_much":             {"tier": 1, "priority": 90,  "deception": "high", "ply": "low",  "cull_profile": "sharp_individual"},
    "jury_game":            {"tier": 1, "priority": 92,  "deception": "high", "ply": "low",  "cull_profile": "team_split"},
    "distribution_game":    {"tier": 1, "priority": 88,  "deception": "high", "ply": "low",  "cull_profile": "team_split"},

    # --- MULTIPLAYER TIER 2: Tactical Bluffing & Asymmetric Coalitions (65) ---
    "swords_and_shields":   {"tier": 2, "priority": 70,  "deception": "med",  "ply": "low",  "cull_profile": "team_split"},
    "1_2_3_game":           {"tier": 2, "priority": 68,  "deception": "med",  "ply": "low",  "cull_profile": "sharp_individual", "min_p": 4},
    "middle_race":          {"tier": 2, "priority": 64,  "deception": "med",  "ply": "low",  "cull_profile": "sharp_individual"},
    "five_five_game":       {"tier": 2, "priority": 58,  "deception": "low",  "ply": "low",  "cull_profile": "moderate"},

    # --- MULTIPLAYER TIER 3: Low-Deception Tactical / Push-Your-Luck Fallback (30) ---
    "miner_game":           {"tier": 3, "priority": 32,  "deception": "none", "ply": "med",  "cull_profile": "moderate"},
    "rules_race":           {"tier": 3, "priority": 28,  "deception": "none", "ply": "low",  "cull_profile": "moderate"},

    # --- 1v1 DUELS TIER 1: All Pokers & Psychological Hidden-Hand Wagering (100) ---
    "indian_poker":            {"tier": 1, "priority": 100, "deception": "high", "ply": "low", "cull_profile": "duel"},
    "double_sided_poker":      {"tier": 1, "priority": 99,  "deception": "high", "ply": "low", "cull_profile": "duel"},
    "indian_holdem":           {"tier": 1, "priority": 98,  "deception": "high", "ply": "low", "cull_profile": "duel"},
    "black_and_white":         {"tier": 1, "priority": 97,  "deception": "high", "ply": "low", "cull_profile": "duel"},
    "betting_black_and_white": {"tier": 1, "priority": 96,  "deception": "high", "ply": "low", "cull_profile": "duel"},
    "black_and_white_2":       {"tier": 1, "priority": 95,  "deception": "high", "ply": "low", "cull_profile": "duel"},
    "betting_rps":             {"tier": 1, "priority": 93,  "deception": "high", "ply": "low", "cull_profile": "duel"},
    "sun_moon_star":           {"tier": 1, "priority": 91,  "deception": "high", "ply": "low", "cull_profile": "duel"},

    # --- 1v1 DUELS TIER 2: Hidden-Piece / Card Tactical Strategy (65) ---
    "number_chess":            {"tier": 2, "priority": 68,  "deception": "med",  "ply": "med", "cull_profile": "duel"},
    "quattro":                 {"tier": 2, "priority": 64,  "deception": "med",  "ply": "low", "cull_profile": "duel"},

    # --- 1v1 DUELS TIER 3: Zero-Deception LOW-PLY Deterministic Board Strategy (30 — Fallback Only) ---
    "twelve_chess":            {"tier": 3, "priority": 35,  "deception": "none", "ply": "low", "cull_profile": "duel"},
    "monorail":                {"tier": 3, "priority": 30,  "deception": "none", "ply": "low", "cull_profile": "duel"},
    "strategy_yutnori":        {"tier": 3, "priority": 26,  "deception": "none", "ply": "low", "cull_profile": "duel"},

    # --- 1v1 DUELS TIER 4: Zero-Deception HIGH-PLY Perfect-Info Board Games (10 — Last Resort Only) ---
    "laser_chess":             {"tier": 4, "priority": 12,  "deception": "none", "ply": "high", "cull_profile": "duel"},
    "nine_mens_morris":        {"tier": 4, "priority": 10,  "deception": "none", "ply": "high", "cull_profile": "duel"},
}


def compute_day_cull_plan(day: int, total_days: int, alive_count: int, ruleset: str) -> dict[str, Any]:
    """
    Determines whether today's Main Match must act as a high-casualty Cull Match so the
    tournament narrows cleanly toward 2-3 players entering the final evening before Day 7.

    Example: If 6 players are still alive on Day 6 (`day == total_days - 1`), today's Main Match
    is designated a Pre-Finale Cull Match that directly eliminates the bottom `alive_count - 3` (3)
    finishers in the arena, leaving 3 survivors to contest the 2 Grand Finale tickets!
    Also paces excessive cast sizes (>= 8 alive on Day 5) smoothly.
    """
    days_until_finale = max(0, (total_days - 1) - day)  # 0 on Day 6 of a 7-day week
    direct_match_eliminations = 0
    target_survivors_after_match = alive_count
    is_cull_match = False

    # This ruleset guarantees that the last-place player enters the Death
    # Match; a direct Main Match cull would eliminate them before that match.
    if ruleset == 'guaranteed_kill':
        pass
    elif days_until_finale == 0 and alive_count > 3:
        # Day 6 Pre-Finale Cull: eliminate all but top 3 right in the Main Match!
        target_survivors_after_match = 3
        direct_match_eliminations = alive_count - target_survivors_after_match
        is_cull_match = True
    elif days_until_finale == 1 and alive_count > 6:
        # Day 5 Overcrowded Cast Cull (e.g. 9-16 seat tournament): trim down to at most 6 for Day 6
        target_survivors_after_match = 6
        direct_match_eliminations = alive_count - target_survivors_after_match
        is_cull_match = True

    return {
        "is_cull_match": is_cull_match,
        "direct_match_eliminations": direct_match_eliminations,
        "target_survivors_after_match": target_survivors_after_match,
        "days_until_finale": days_until_finale,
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
                    if gid in AGENT_EXCLUDED_GAMES:
                        continue
                    rank_meta = AGENT_GAME_RANKINGS.get(gid, {"tier": 3, "priority": 25, "deception": "low", "ply": "med", "cull_profile": "moderate"})
                    eff_min = int(rank_meta.get("min_p", g["minPlayers"]))
                    self.catalog[gid] = {
                        "id": gid,
                        "name": g["name"],
                        "min_players": eff_min,
                        "max_players": g["maxPlayers"],
                        "venue_mode": "dealer_booth" if gid in DEALER_BOOTH_GAMES else "seated_table",
                        "rules": g.get("rules") or {},
                        "backend": "node_js",
                        **rank_meta,
                    }
                self.using_node = True
            except Exception:
                self.close()
                self.using_node = False

        # Register pure-Python engines for any non-excluded game not already backed by Node
        for gid, eng in PY_ENGINES.items():
            if gid in AGENT_EXCLUDED_GAMES:
                continue
            if gid not in self.catalog:
                rank_meta = AGENT_GAME_RANKINGS.get(gid, {"tier": 1, "priority": 90, "deception": "high", "ply": "low", "cull_profile": "sharp_individual"})
                self.catalog[gid] = {
                    "id": gid,
                    "name": eng.name,
                    "min_players": eng.min_players,
                    "max_players": eng.max_players,
                    "venue_mode": eng.venue_mode,
                    "rules": eng.rules,
                    "backend": "python",
                    **rank_meta,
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

    def score_main_match_for_day(
        self,
        gid: str,
        *,
        day: int,
        total_days: int,
        alive_count: int,
        ruleset: str,
    ) -> float:
        """
        Computes deterministic suitability score of `gid` for today's exact tournament state.
        """
        meta = self.catalog[gid]
        base = float(meta.get("priority", 50))
        cull = compute_day_cull_plan(day, total_days, alive_count, ruleset)
        profile = meta.get("cull_profile", "moderate")

        if cull["is_cull_match"]:
            # Day 6 (or overcrowded Day 5) Cull Match: demand granular individual separation
            # so killing all but 2-3 players reflects clear individual performance & betrayal, NOT a 5-way team tie!
            if profile == "sharp_individual":
                base += 55.0
            elif profile in ("coalition_squeeze", "survival_cull"):
                base += 20.0
            elif profile == "team_split":
                base -= 60.0
        elif day <= 2 and alive_count >= 6:
            # Days 1-2 Opening Arc: boost faction/booth social-deduction games that forge early alliances
            if meta["venue_mode"] == "dealer_booth":
                base += 22.0
            if profile in ("survival_cull", "team_split", "coalition_squeeze"):
                base += 18.0
        else:
            # Mid-Week Arc (Days 3-5): boost insider-clue brokerage, cartel undercutting & chip extortion
            if profile in ("sharp_individual", "coalition_squeeze"):
                base += 20.0
            if meta["venue_mode"] == "dealer_booth":
                base += 10.0

        return base

    def pick_main_match(
        self,
        alive_count: int,
        seed: int,
        used_games: set[str],
        fixed_id: str | None = None,
        *,
        day: int = 1,
        total_days: int = 7,
        ruleset: str = "devils_plan_s1",
        require_broadcast_ready: bool = False,
    ) -> str:
        if require_broadcast_ready and fixed_id:
            meta = self.catalog.get(fixed_id)
            if not meta or fixed_id in AGENT_EXCLUDED_GAMES:
                raise ValueError(f"Fixed main match '{fixed_id}' is unavailable.")
            ready, reason = main_match_readiness(fixed_id, alive_count, meta["backend"])
            if not (meta["min_players"] <= alive_count <= meta["max_players"]):
                raise ValueError(f"Fixed main match '{fixed_id}' does not support {alive_count} players in this engine.")
            if not ready:
                raise ValueError(f"Fixed main match '{fixed_id}' is not broadcast-ready: {reason}")
            if fixed_id in used_games:
                raise ValueError(f"Fixed main match '{fixed_id}' was already played.")
            return fixed_id
        if fixed_id and fixed_id in self.catalog and fixed_id not in AGENT_EXCLUDED_GAMES:
            meta = self.catalog[fixed_id]
            if meta["min_players"] <= alive_count <= meta["max_players"]:
                return fixed_id

        # Multiplayer Main Matches require max_players >= 3 (never pick a 2P-only duel as a Main Match unless alive_count == 2)
        eligible = [
            gid for gid, m in self.catalog.items()
            if gid not in AGENT_EXCLUDED_GAMES
            and m["min_players"] <= alive_count <= m["max_players"]
            and (m["max_players"] >= 3 or alive_count == 2)
            and gid not in used_games
            and (not require_broadcast_ready or main_match_readiness(gid, alive_count, m["backend"])[0])
        ]
        if not eligible and require_broadcast_ready:
            raise ValueError(f"No broadcast-ready unused main match supports {alive_count} players in the active engine.")
        if not eligible:
            eligible = [
                gid for gid, m in self.catalog.items()
                if gid not in AGENT_EXCLUDED_GAMES
                and m["min_players"] <= alive_count <= m["max_players"]
                and (m["max_players"] >= 3 or alive_count == 2)
            ]

        scored = sorted(
            (
                (
                    self.score_main_match_for_day(
                        gid, day=day, total_days=total_days, alive_count=alive_count, ruleset=ruleset
                    ),
                    gid,
                )
                for gid in eligible
            ),
            key=lambda x: (-x[0], x[1]),
        )
        best_score = scored[0][0]
        # Keep only the top usefulness band (within 18 pts of best) so low-priority/zero-deception
        # fallbacks are NEVER chosen while high-priority deception games remain available!
        top_band = [(sc, gid) for sc, gid in scored if sc >= best_score - 18.0]
        rng = random.Random(seed)
        weights = [max(1.0, sc) for sc, _ in top_band]
        chosen_idx = rng.choices(range(len(top_band)), weights=weights, k=1)[0]
        return top_band[chosen_idx][1]

    def pick_duel_match(self, seed: int, used_duels: set[str], fixed_id: str | None = None) -> str:
        """
        Selects a 1v1 Death Match or Day 7 Finale game using strict priority tiers:
          Tier 1 (Pokers & hidden-tile bluffing, 91..100) ->
          Tier 2 (Hidden-piece/card hybrids like Number Chess & Quattro, 64..68) ->
          Tier 3 (Low-ply deterministic board strategy like Twelve Chess & Monorail, 26..35) ->
          Tier 4 (High-ply deterministic board games, 10..12 — absolute last resort).
        """
        if fixed_id and fixed_id in self.catalog and fixed_id not in AGENT_EXCLUDED_GAMES:
            if self.catalog[fixed_id]["min_players"] <= 2 <= self.catalog[fixed_id]["max_players"]:
                return fixed_id

        eligible = [
            gid for gid, m in self.catalog.items()
            if gid not in AGENT_EXCLUDED_GAMES
            and m["min_players"] <= 2 <= m["max_players"]
            and gid not in used_duels
        ]
        if not eligible:
            eligible = [
                gid for gid, m in self.catalog.items()
                if gid not in AGENT_EXCLUDED_GAMES
                and m["min_players"] <= 2 <= m["max_players"]
            ]

        scored = sorted(
            ((float(self.catalog[gid].get("priority", 20)), gid) for gid in eligible),
            key=lambda x: (-x[0], x[1]),
        )
        best_score = scored[0][0]
        # Top-band threshold of 15 pts keeps Tier 1 (91-100) strictly ahead of Tier 2 (64-68)
        # and Tier 3 (`twelve_chess` = 35), using lower tiers ONLY when higher tiers are exhausted!
        top_band = [(sc, gid) for sc, gid in scored if sc >= best_score - 15.0]
        rng = random.Random(seed)
        weights = [max(1.0, sc) for sc, _ in top_band]
        chosen_idx = rng.choices(range(len(top_band)), weights=weights, k=1)[0]
        return top_band[chosen_idx][1]

    def create_match(self, game_id: str, players: list[dict[str, Any]], seed: int, *, replay_advantage_for: str | None = None, starting_player: str | None = None, main_match_advantages: bool = False) -> dict[str, Any]:
        if game_id in AGENT_EXCLUDED_GAMES:
            raise ValueError(f"Game '{game_id}' is excluded from AI agent play (human-only performance game).")
        meta = self.catalog[game_id]
        if meta["backend"] == "node_js":
            res = self._rpc(
                "create_match",
                {
                    "gameId": game_id,
                    "players": players,
                    "seed": seed,
                    "venueMode": meta["venue_mode"],
                    "replayAdvantageFor": replay_advantage_for,
                    "mainMatchAdvantages": main_match_advantages,
                    "config": {"starterId": starting_player} if starting_player else {},
                },
            )
            return {"session_id": res["sessionId"], "backend": "node_js", "meta": meta}

        if main_match_advantages:
            raise ValueError("Main Match advantages require the Node game engine.")
        eng = PY_ENGINES[game_id]
        sid = f"py_{self._py_next_id}"
        self._py_next_id += 1
        state = eng.create_initial_state(players, seed)
        if starting_player:
            if game_id != "black_and_white" or starting_player not in {p["id"] for p in players}:
                raise ValueError("Invalid explicit starting player.")
            state["turnPlayerId"] = starting_player
            state["leadPlayer"] = starting_player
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

    def purchase_advantage(self, handle: dict[str, Any], player_id: str, advantage_id: str,
                           spendable_pieces: int) -> dict[str, Any]:
        return self._rpc("purchase_advantage", {
            "sessionId": handle["session_id"], "playerId": player_id,
            "advantageId": advantage_id, "spendablePieces": spendable_pieces,
        })["receipt"]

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
            proc = self._node_proc
            try:
                proc.terminate()
                proc.wait(timeout=3)
            except Exception:
                proc.kill()
                proc.wait()
            for stream in (proc.stdin, proc.stdout, proc.stderr):
                if stream:
                    stream.close()
            self._node_proc = None
