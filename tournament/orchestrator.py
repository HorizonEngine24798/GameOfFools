"""
7-Day Autonomous Multi-LLM Survival Tournament Orchestrator.

Enforces all physical, temporal, economic, and game-state transitions in code while giving
contestant LLMs complete freedom of speech, silence, room movement, door vetoes, physical
Dealer Room bluffing, Piece transfers, and unlimited self-managed scratchpads.
"""

from __future__ import annotations

import json
import math
import os
import random
import time
from pathlib import Path
from typing import Any

from .config_schema import TournamentConfig, ModelEndpointConfig
from .engine_adapter import GameEngineAdapter, compute_day_cull_plan
from .interviewer import ConfessionalInterviewer
from .llm_providers import LLMClient
from .sudden_death import ADVANTAGES
from .memory import DualTrackMemory
from .world import SpatialWorld


DAY_SUBPHASES = [
    "MORNING_ASSEMBLY",
    "PRE_MATCH_ROAM",
    "MAIN_MATCH",
    "POST_MATCH_ROAM",
    "EVENING_RESOLUTION",
    "NIGHT_MORNING_QUARTERS",
]


class TournamentOrchestrator:
    def __init__(self, config: TournamentConfig, run_dir: Path) -> None:
        self.config = config
        self.adapter = GameEngineAdapter(prefer_node=True)
        if config.main_match_advantages and not self.adapter.using_node:
            self.adapter.close()
            raise RuntimeError("Main Match advantages require Node.js. No tournament has started.")
        self.run_dir = run_dir
        self.run_dir.mkdir(parents=True, exist_ok=True)
        self.events_path = self.run_dir / "events.jsonl"
        self.checkpoint_path = self.run_dir / "checkpoint.json"
        self.config_snapshot_path = self.run_dir / "config.json"
        if not self.config_snapshot_path.is_file():
            self.config_snapshot_path.write_text(json.dumps(config.to_dict(), indent=2), encoding="utf-8")

        self.rng = random.Random(config.seed)
        self.llm = LLMClient(seed=config.seed)
        self.world = SpatialWorld()
        self.interviewer = ConfessionalInterviewer(config.interviewer_endpoint)

        seat_ids = [s.seat_id for s in config.seats]
        self.memory = DualTrackMemory(seat_ids)

        self.agents: dict[str, dict[str, Any]] = {}
        for idx, s in enumerate(config.seats):
            self.agents[s.seat_id] = {
                "seat_id": s.seat_id,
                "seat_index": idx,
                "display_name": s.display_name,
                "endpoint": {
                    "provider": s.endpoint.provider,
                    "model": s.endpoint.model,
                    "api_key": s.endpoint.api_key,
                    "api_key_env": s.endpoint.api_key_env,
                    "base_url": s.endpoint.base_url,
                    "temperature": s.endpoint.temperature,
                    "max_tokens": s.endpoint.max_tokens,
                },
                "endpoint_obj": s.endpoint,
                "alive": True,
                "eliminated_day": None,
                "elimination_reason": None,
                "pieces": config.starting_pieces,
                "main_match_wins": 0,
                "duel_wins": 0,
                "prison_nights": 0,
            }

        self.day = 1
        self.subphase_idx = 0
        self.sim_minutes_elapsed = 0
        self.last_interview_offer_minute = 0
        self.used_main_games: set[str] = set()
        self.used_duel_games: set[str] = set()
        self.today_main_game_id: str | None = None
        self.today_ranking: list[str] = []
        self.finished = False
        self.champion_id: str | None = None

    # -----------------------------------------------------------------------
    # Crash-Resilient Atomic Checkpointing
    # -----------------------------------------------------------------------

    def save_checkpoint(self) -> None:
        serializable_agents = {}
        for aid, ag in self.agents.items():
            copy_ag = {k: v for k, v in ag.items() if k != "endpoint_obj"}
            serializable_agents[aid] = copy_ag

        payload = {
            "saved_at": time.time(),
            "day": self.day,
            "subphase_idx": self.subphase_idx,
            "sim_minutes_elapsed": self.sim_minutes_elapsed,
            "last_interview_offer_minute": self.last_interview_offer_minute,
            "used_main_games": sorted(self.used_main_games),
            "used_duel_games": sorted(self.used_duel_games),
            "today_main_game_id": self.today_main_game_id,
            "today_ranking": list(self.today_ranking),
            "finished": self.finished,
            "champion_id": self.champion_id,
            "agents": serializable_agents,
            "world": self.world.to_dict(),
            "memory": self.memory.to_dict(),
            "interviewer": self.interviewer.to_dict(),
            "llm_usage": dict(self.llm.usage_totals),
        }
        tmp = self.checkpoint_path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
        os.replace(tmp, self.checkpoint_path)

    @classmethod
    def load_from_checkpoint(cls, run_dir: Path, *, checkpoint: Path | None = None) -> "TournamentOrchestrator":
        cfg = TournamentConfig.load(run_dir / "config.json")
        data = json.loads((checkpoint or run_dir / "checkpoint.json").read_text(encoding="utf-8"))
        orch = cls(cfg, run_dir)

        orch.day = int(data["day"])
        orch.subphase_idx = int(data["subphase_idx"])
        orch.sim_minutes_elapsed = int(data["sim_minutes_elapsed"])
        orch.last_interview_offer_minute = int(data.get("last_interview_offer_minute", 0))
        orch.used_main_games = set(data.get("used_main_games") or [])
        orch.used_duel_games = set(data.get("used_duel_games") or [])
        orch.today_main_game_id = data.get("today_main_game_id")
        orch.today_ranking = list(data.get("today_ranking") or [])
        orch.finished = bool(data.get("finished", False))
        orch.champion_id = data.get("champion_id")

        for aid, saved_ag in (data.get("agents") or {}).items():
            ep_obj = ModelEndpointConfig(**saved_ag["endpoint"])
            orch.agents[aid] = {**saved_ag, "endpoint_obj": ep_obj}

        orch.world = SpatialWorld.from_dict(data["world"])
        orch.memory = DualTrackMemory.from_dict(data["memory"], list(orch.agents.keys()))
        orch.interviewer = ConfessionalInterviewer.from_dict(data["interviewer"], cfg.interviewer_endpoint)
        orch.llm.usage_totals.update(data.get("llm_usage") or {})
        return orch

    def log_event(self, payload: dict[str, Any]) -> None:
        record = {
            "ts": round(time.time(), 3),
            "day": self.day,
            "clock": self.clock_label(),
            "sim_minutes": self.sim_minutes_elapsed,
            **payload,
        }
        with self.events_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(record, ensure_ascii=False) + "\n")

    # -----------------------------------------------------------------------
    # Helpers & Neutral Contestant Prompt (Zero Personality Assignment!)
    # -----------------------------------------------------------------------

    def alive_ids(self) -> list[str]:
        return [aid for aid, ag in self.agents.items() if ag["alive"]]

    def names_map(self) -> dict[str, str]:
        return {aid: ag["display_name"] for aid, ag in self.agents.items()}

    def clock_label(self) -> str:
        hrs = 9 + (self.sim_minutes_elapsed // 60) % 24
        mins = self.sim_minutes_elapsed % 60
        return f"{hrs:02d}:{mins:02d}"

    def contestant_system_prompt(
        self,
        ag: dict[str, Any],
        venue: str = "roam",
        game_meta: dict[str, Any] | None = None,
        active_booth: bool = False,
    ) -> str:
        """
        Phase-scoped (Just-In-Time) System Prompt:
        Presents ONLY the rules relevant to the agent's current physical venue (`roam`, `dealer_room`,
        `seated_table`, or `confessional`) so game rules and room-navigation rules never clutter each other.
        """
        finale_day = self.config.total_days
        cutoff_day = finale_day - 1
        if getattr(self, "continuation_day", None) == 5:
            ruleset_txt = (
                "GRAND FINAL RULES:\n"
                "- Both finalists play all three scheduled games. Each game awards one win. "
                "The finalist with the most wins becomes champion.\n"
                "- The referee announces any replay and its tie rules if a game draws."
            )
        elif self.config.ruleset == "devils_plan_s1":
            ruleset_txt = (
                "SURVIVAL & PIECE RULES (Devil's Plan S1 Format):\n"
                f"- {finale_day}-day tournament (Days 1-{cutoff_day}: 1 Main Match/day + 2-person Overnight Prison for lowest Piece holders; Day {finale_day}: Best-of-3 1v1 Finale).\n"
                f"- Dropping to 0 Pieces = IMMEDIATE PERMANENT ELIMINATION. At the scheduled cutoff on Day {cutoff_day}, only the two surviving players with the most Pieces qualify.\n"
                "- Official Piece totals are shown publicly ONLY ONCE per day on the Morning Piece Board before the Main Match."
            )
        else:
            ruleset_txt = (
                "SURVIVAL & PIECE RULES (Guaranteed Daily Kill Format):\n"
                f"- {finale_day}-day tournament (Days 1-{cutoff_day}: 1 Main Match + 1v1 Death Match eliminating 1 player/day; Day {finale_day}: Best-of-3 1v1 Finale).\n"
                "- The highest-scoring Main Match player has immunity. The lowest-scoring player must enter the Death Match and cannot buy a shield. "
                "Scores tied for ranking favor game-declared winners, then more Pieces, then more previous Main Match wins, then a seeded random order.\n"
                "- Other vulnerable players may spend 2 Pieces for an Exemption Shield, passing the other Death Match place upward. "
                "If all other eligible players buy shields, their purchases stand but shields provide no immunity; the last-place player chooses an opponent other than the immune winner.\n"
                "- Pieces are bargaining currency and tiebreakers. Official Piece totals appear ONLY once a day on the Morning Piece Board."
            )

        game_rules_block = ""
        if game_meta:
            rules = game_meta.get("rules") or {}
            flow = rules.get("turnFlow") or []
            flow_txt = "\n".join(f"  * {step}" for step in flow[:4]) if isinstance(flow, list) else f"  * {flow}"
            game_rules_block = (
                f"\nACTIVE GAME RULES — {game_meta['name'].upper()}:\n"
                f"- Objective: {rules.get('objective', '')}\n"
                + (f"- Setup: {rules['setup']}\n" if self.config.require_broadcast_ready and rules.get("setup") else "")
                + (f"- Special rules: {rules['special']}\n" if self.config.require_broadcast_ready and rules.get("special") else "")
                + (f"- Rules:\n{flow_txt}\n" if flow_txt.strip() else "")
                + (f"- Winning: {rules.get('winCondition', '')}\n" if rules.get("winCondition") else "")
            )

        if venue == "seated_table":
            venue_txt = (
                "CURRENT VENUE — SEATED ARENA TABLE:\n"
                "- Everyone is seated together at the game table. Choose your legal `action_index` when it is your turn.\n"
                "- Table speech (`speak`) is optional and heard by all seated players—you may coordinate, bluff, pressure, or play silently."
                + game_rules_block
            )
        elif venue == "dealer_room":
            venue_txt = (
                "CURRENT VENUE — PRIVATE 1-PERSON DEALER ROOM:\n"
                "- Watchers in `main_hall` saw you enter, but nobody sees what you submit inside.\n"
                "- You may lock your secret game move (`submit_game_action: true`) OR exit without submitting as a decoy bluff (`submit_game_action: false`), unless escorted in at overtime."
                + game_rules_block
            )
        elif venue == "confessional":
            venue_txt = (
                "CURRENT VENUE — SOUNDPROOF CONFESSIONAL BOOTH:\n"
                "- Private 1-on-1 interview with the neutral Producer. 100% confidential; takes 0 game-clock minutes and is never shared with contestants."
            )
        else:
            booth_line = (
                "\n- ACTIVE BOOTH ROUND: Enter `dealer_room` (capacity 1, seen from `main_hall`) before round blocks expire to submit your move, or the Gamemaster will physically escort you in at overtime."
                if active_booth
                else ""
            )
            venue_txt = (
                "CURRENT VENUE — MULTI-ROOM FLOOR (5-MINUTE BLOCKS):\n"
                "- Open halls (`main_hall` / `living_hall`) see room entries, doorway lockouts, plain-view nudges, and `dealer_room` visits.\n"
                "- Occupied Private Rooms have a SINGLE-PERSON DOOR VETO (1 `veto` blocks entry; rejected knockers get one 30-second doorway plea).\n"
                "- Inside rooms you may speak freely (short back-and-forth remarks cost less of the 5-min clock than long speeches) or hand Pieces to a roommate (must keep >= 1 Piece)."
                + booth_line
                + (game_rules_block if active_booth and game_meta else "")
            )

        return (
            f"You are {ag['display_name']} (ID: {ag['seat_id']}), a contestant in a {finale_day}-day strategy survival tournament.\n"
            f"Goal: Reach the best-of-three finale, scheduled for Day {finale_day}, and win.\n\n"
            f"{ruleset_txt}\n\n"
            f"{venue_txt}\n\n"
            "PRIVATE NOTE & SCRATCHPAD: The optional `private_thought` field is an in-character note about your intent. Keep it brief or leave it empty. Maintain game notes in `scratchpad_update`. Always output valid JSON."
        )

    # -----------------------------------------------------------------------
    # Master 7-Day Tournament Execution Loop
    # -----------------------------------------------------------------------

    def run(self) -> dict[str, Any]:
        try:
            while not self.finished and self.day <= self.config.total_days:
                alive = self.alive_ids()
                if len(alive) <= 1:
                    self.champion_id = alive[0] if alive else None
                    self.finished = True
                    self.save_checkpoint()
                    break

                if self.day == self.config.total_days or len(alive) == 2:
                    self._run_day7_grand_finale()
                    self.finished = True
                    self.save_checkpoint()
                    break

                self._run_regular_day()
        finally:
            self.adapter.close()

        summary = self.build_final_summary()
        (self.run_dir / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
        return summary

    def _run_regular_day(self) -> None:
        while self.subphase_idx < len(DAY_SUBPHASES) and not self.finished:
            sub = DAY_SUBPHASES[self.subphase_idx]
            alive = self.alive_ids()
            if len(alive) <= 2:
                return

            if sub == "MORNING_ASSEMBLY":
                self._phase_morning_assembly()
            elif sub == "PRE_MATCH_ROAM":
                self._phase_pre_match_roam()
            elif sub == "MAIN_MATCH":
                self._phase_main_match()
            elif sub == "POST_MATCH_ROAM":
                self._phase_post_match_roam()
            elif sub == "EVENING_RESOLUTION":
                self._phase_evening_resolution()
                if len(self.alive_ids()) <= 2:
                    self.subphase_idx = len(DAY_SUBPHASES)
                    break
            elif sub == "NIGHT_MORNING_QUARTERS":
                if self.day < self.config.total_days - 1 and len(self.alive_ids()) > 2:
                    self._phase_night_morning_quarters()

            self.subphase_idx += 1
            self.save_checkpoint()

        self.memory.roll_over_day(self.day, self.alive_ids(), self.llm, self.config.summarizer_endpoint)
        self.day += 1
        self.subphase_idx = 0
        self.save_checkpoint()

    # -----------------------------------------------------------------------
    # Daily Phases
    # -----------------------------------------------------------------------

    def _phase_morning_assembly(self) -> None:
        alive = self.alive_ids()
        msg = self.world.gamemaster_assemble_arena(alive)
        self.log_event({"event_type": "GAMEMASTER_ANNOUNCEMENT", "text": msg})

        prev_board = self.memory.morning_piece_boards[-1]["pieces"] if self.memory.morning_piece_boards else {}
        cur_pieces = {aid: self.agents[aid]["pieces"] for aid in alive}
        board_line = self.memory.record_morning_piece_board(self.day, cur_pieces, self.names_map())
        self.log_event({"event_type": "MORNING_PIECE_BOARD", "pieces": cur_pieces, "announcement": board_line})

        for aid, cnt in cur_pieces.items():
            if cnt == 1 and self.config.ruleset == "devils_plan_s1":
                self.interviewer.flag_trigger(aid, "one_piece_danger", "Entered today on the Morning Piece Board with only 1 Piece left.")
            if aid in prev_board and abs(cnt - prev_board[aid]) >= 2:
                self.interviewer.flag_trigger(aid, "piece_board_discrepancy", f"Morning Piece count shifted from {prev_board[aid]} to {cnt}.")

        # Select & announce today's Main Match rules BEFORE the 30-min pre-match strategy period!
        fixed_gid = self.config.fixed_main_matches.get(str(self.day))
        used_games = self.used_main_games
        if getattr(self, "continuation_day", None) in (3, 4):
            # The continuation schedule explicitly repeats the tested auction.
            used_games = used_games - {fixed_gid}
        gid = self.adapter.pick_main_match(
            len(alive),
            self.config.seed + self.day * 701,
            used_games,
            fixed_gid,
            day=self.day,
            total_days=self.config.total_days,
            ruleset=self.config.ruleset,
            require_broadcast_ready=self.config.require_broadcast_ready,
        )
        self.today_main_game_id = gid
        self.used_main_games.add(gid)
        gmeta = self.adapter.catalog[gid]
        cull_plan = compute_day_cull_plan(self.day, self.config.total_days, len(alive), self.config.ruleset)
        cull_clause = (
            f" HIGH-STAKES CULL WARNING: {len(alive)} players remain on Day {self.day}; the bottom "
            f"{cull_plan['direct_match_eliminations']} finisher(s) in today's Main Match will be IMMEDIATELY "
            f"ELIMINATED upon match completion, leaving only the Top {cull_plan['target_survivors_after_match']}!"
            if cull_plan["is_cull_match"]
            else ""
        )
        rule_announce = (
            f"[Gamemaster] Day {self.day} Main Match Announced: {gmeta['name']} ({gmeta['venue_mode']}, "
            f"Priority Tier {gmeta.get('tier', 1)}). "
            f"Objective: {gmeta['rules'].get('objective', '')}{cull_clause} "
            f"You now have {self.config.timing.pre_match_minutes} minutes before the match begins."
        )
        if getattr(self, "continuation_day", None) in (3, 4):
            rule_announce += (" Today has two Death Matches. First place stays immune throughout. "
                              "After the first elimination, the lowest-ranked survivor must fight. "
                              "Shields are purchased separately for each match.")
        if self.config.main_match_advantages:
            rule_announce += (" Optional advantages are sold on your legal move. You may purchase repeatedly before playing. "
                              "Purchases use the same Pieces you carry into later matches. "
                              "Finish advantages add to ranking points at settlement. Each distinct table score is one ranking point apart.")
            if self.config.ruleset == "devils_plan_s1":
                rule_announce += " The last Piece cannot be spent on an advantage."
        protocol = getattr(self.llm, "protocol", None) or {}
        if protocol.get("version", 0) >= 4:
            rules = gmeta.get("rules") or {}
            lines = [f"Main Match setup: {rules['setup']}"] if rules.get("setup") else []
            if rules.get("special"):
                lines.append(f"Special rules: {rules['special']}")
            flow = rules.get("turnFlow") or []
            lines.extend(flow if isinstance(flow, list) else [flow])
            if rules.get("winCondition"):
                lines.append(f"Winning: {rules['winCondition']}")
            if lines:
                rule_announce += "\n" + "\n".join(lines)
        self.memory.record_shared_fact(rule_announce, alive)
        self.log_event({
            "event_type": "MAIN_MATCH_ANNOUNCED",
            "game_id": gid,
            "game_name": gmeta["name"],
            "priority_tier": gmeta.get("tier", 1),
            "cull_plan": cull_plan,
            "text": rule_announce,
        })

    def _phase_pre_match_roam(self) -> None:
        blocks = self.config.timing.blocks_for(self.config.timing.pre_match_minutes)
        self._execute_free_roam_window(
            window_label=f"Day {self.day} Pre-Match Strategy",
            num_blocks=blocks,
            active_match_handle=None,
        )

    def _phase_main_match(self) -> None:
        alive = self.alive_ids()
        gid = self.today_main_game_id or self.adapter.pick_main_match(
            len(alive),
            self.config.seed + self.day,
            self.used_main_games,
            day=self.day,
            total_days=self.config.total_days,
            ruleset=self.config.ruleset,
            require_broadcast_ready=self.config.require_broadcast_ready,
        )
        cull_plan = compute_day_cull_plan(self.day, self.config.total_days, len(alive), self.config.ruleset)
        match_order = list(alive)
        self.rng.shuffle(match_order)
        players_meta = [{"id": aid, "displayName": self.agents[aid]["display_name"]} for aid in match_order]
        match_options = {"main_match_advantages": True} if self.config.main_match_advantages else {}
        handle = self.adapter.create_match(gid, players_meta, self.config.seed + self.day * 9973, **match_options)
        gmeta = handle["meta"]

        try:
            if gmeta["venue_mode"] == "dealer_booth":
                self._run_dealer_booth_match(handle)
            else:
                self._run_seated_table_match(handle)

            info = self.adapter.get_turn_info(handle)
            if not info['terminal'] or not info['results']:
                raise RuntimeError(f"Main match {gid} ended without a terminal result.")
            res = info["results"]
            self._record_private_final_match_feedback(handle, gid, alive)
            scores = res.get("scores") or {}
            engine_winners = [w for w in (res.get('winners') or []) if w in self.agents]
            if not engine_winners:
                raise RuntimeError(f"Main match {gid} returned no valid winner.")
            # Rank by the published score, with announced tie breakers.
            if any(type(scores.get(a)) not in (int, float) or not math.isfinite(scores[a]) for a in alive):
                raise RuntimeError(f"Main match {gid} must return a finite numeric score for every player.")
            highest = max(scores[a] for a in alive)
            if any(scores[a] != highest for a in engine_winners):
                raise RuntimeError(f"Main match {gid} returned winners inconsistent with its scores.")
            ranking_order = list(alive)
            self.rng.shuffle(ranking_order)
            ranked = sorted(
                ranking_order,
                key=lambda a: (
                    scores[a],
                    int(a in engine_winners),
                    self.agents[a]["pieces"],
                    self.agents[a]["main_match_wins"],
                ),
                reverse=True,
            )
            self.today_ranking = ranked
            winners = [a for a in ranked if a in engine_winners]

            balances_before_awards = {aid: self.agents[aid]["pieces"] for aid in alive}
            # Distribute Piece rewards & penalties (Code-Enforced!)
            for w in winners[:2]:
                if w in self.agents and self.agents[w]["alive"]:
                    self.agents[w]["pieces"] += 2
                    self.agents[w]["main_match_wins"] += 1
                    self.interviewer.flag_trigger(w, "match_winner_or_bottom", f"Won {gmeta['name']} (+2 Pieces).")

            # Bottom finisher penalty in Devil's Plan S1 creates realistic Piece scarcity & welfare dilemma!
            if self.config.ruleset == "devils_plan_s1":
                pen_count = 2 if len(ranked) >= 6 else 1
                for loser_id in ranked[-pen_count:]:
                    if loser_id not in winners:
                        self.agents[loser_id]["pieces"] = max(0, self.agents[loser_id]["pieces"] - 1)
                        self.interviewer.flag_trigger(loser_id, "match_winner_or_bottom", f"Finished at bottom of {gmeta['name']} (-1 Piece).")

            announce = (
                f"[Gamemaster] Day {self.day} Main Match ({gmeta['name']}) Complete! "
                f"Top Finisher(s): {[self.agents[w]['display_name'] for w in winners[:2]]} (+2 Pieces). "
                f"Bottom Finisher: {self.agents[ranked[-1]]['display_name']}."
            )
            if self.config.ruleset == "guaranteed_kill":
                announce += (
                    f" Immunity: {self.agents[ranked[0]]['display_name']} (score {scores[ranked[0]]})."
                    f" Mandatory Death Match contestant: {self.agents[ranked[-1]]['display_name']} "
                    f"(score {scores[ranked[-1]]}); they cannot buy a shield."
                    " Ranking ties favor game-declared winners, then more Pieces, prior Main Match wins, then a seeded random order."
                )
            self.memory.record_shared_fact(announce, alive)
            self.log_event({
                "event_type": "MATCH_RESULT",
                "match_kind": "main_match",
                "game_id": gid,
                "game_name": gmeta["name"],
                "winners": winners,
                "ranking": ranked,
                "scores": scores,
                **({"table_scores": res["baseScores"], "advantage_points": res["advantagePoints"]}
                   if "baseScores" in res else {}),
                **({"piece_awards": {aid: self.agents[aid]["pieces"] - before
                                    for aid, before in balances_before_awards.items()}}
                   if self.config.main_match_advantages else {}),
                "cull_plan": cull_plan,
            })

            # Enforce High-Stakes Cull Match Eliminations first (e.g. 6 players on Day 6 -> bottom 3 eliminated in match!)
            if cull_plan["is_cull_match"] and cull_plan["direct_match_eliminations"] > 0:
                cull_victims = ranked[cull_plan["target_survivors_after_match"]:]
                for elim_id in reversed(cull_victims):
                    if len(self.alive_ids()) <= 2:
                        break
                    if self.agents[elim_id]["alive"]:
                        place_num = ranked.index(elim_id) + 1
                        self._eliminate_agent(
                            elim_id,
                            f"Eliminated in Day {self.day} Cull Main Match ({gmeta['name']}) — finished #{place_num}/{len(ranked)} (only Top {cull_plan['target_survivors_after_match']} survived)",
                        )

            # Check immediate 0-Piece bankruptcy eliminations in `devils_plan_s1`
            if self.config.ruleset == "devils_plan_s1":
                self._enforce_zero_piece_eliminations(f"Reached 0 Pieces after {gmeta['name']}")

            # Post-match Confessional Interviews for winner & bottom finishers!
            interview_targets = []
            for cand in [ranked[0], ranked[-1], *(ranked[-2:-1])]:
                if cand not in interview_targets and self.agents[cand]["alive"]:
                    interview_targets.append(cand)
            self.interviewer.run_hourly_or_milestone_interviews(
                day=self.day,
                sim_Clock_label=self.clock_label(),
                milestone="post_match",
                candidate_ids=interview_targets,
                agents_by_id=self.agents,
                memory=self.memory,
                llm=self.llm,
                contestant_sys_prompt_fn=lambda a: self.contestant_system_prompt(a, venue="confessional"),
                on_event=self.log_event,
            )
        finally:
            self.adapter.destroy_match(handle)

    def _record_private_final_match_feedback(self, handle, game_id: str, alive: list[str]) -> None:
        # Preserve historical replays, whose players did not receive this feedback.
        if game_id != 'zombie_game' or getattr(self, 'legacy_ranking', False):
            return
        for aid in alive:
            view = self.adapter.get_player_context(handle, aid)['view']
            infected = view.get('myInfected')
            score = (view.get('scores') or {}).get(aid)
            if type(infected) is not bool or not isinstance(score, (int, float)):
                raise RuntimeError('Missing private final match status or score.')
            msg = (f"[Private Match Result] Your final status in {self.adapter.catalog[game_id]['name']}: "
                   f"{'infected' if infected else 'uninfected'}. Your final contact points: {score}.")
            self.memory.witness(aid, msg)
            self.log_event({'event_type': 'PRIVATE_MATCH_FEEDBACK', 'agent_id': aid,
                            'game_id': game_id, 'infected': infected, 'score': score})

    def _phase_post_match_roam(self) -> None:
        if len(self.alive_ids()) <= 2:
            return
        self.world.gamemaster_assemble_arena(self.alive_ids())
        blocks = self.config.timing.blocks_for(self.config.timing.post_match_minutes)
        self._execute_free_roam_window(
            window_label=f"Day {self.day} Post-Match Fallout",
            num_blocks=blocks,
            active_match_handle=None,
        )

    def _phase_evening_resolution(self, duel_index: int = 0) -> None:
        alive = self.alive_ids()
        if len(alive) <= 2:
            return

        if self.config.ruleset == "guaranteed_kill":
            ranked_alive = [a for a in self.today_ranking if self.agents[a]["alive"]]
            if len(ranked_alive) != len(alive) or len(set(ranked_alive)) != len(alive):
                raise RuntimeError("A complete Main Match ranking is required for Death Match selection.")
            immune, p_a = ranked_alive[0], ranked_alive[-1]
            candidates = list(reversed(ranked_alive[1:-1]))
            shielded: list[str] = []
            p_b = None
            for cand in candidates:
                if self.agents[cand]["pieces"] >= 2 and self._ask_death_match_shield(cand):
                    self.agents[cand]["pieces"] -= 2
                    shielded.append(cand)
                    msg = f"[Gamemaster] {self.agents[cand]['display_name']} spent 2 Pieces on a Death Match Exemption Shield."
                    self.memory.record_shared_fact(msg, alive)
                    self.log_event({"event_type": "SHIELD_USED", "agent_id": cand, "text": msg})
                else:
                    p_b = cand
                    break
            if p_b is None:
                msg = ("[Gamemaster] Every eligible opponent bought a shield. All shield purchases stand, "
                       "but the shields provide no immunity this Death Match. The last-place player chooses "
                       "an opponent; the first-place player remains immune.")
                self.memory.record_shared_fact(msg, alive)
                self.log_event({"event_type": "SHIELDS_OVERRIDDEN", "shielded": shielded, "immune": immune, "text": msg})
                p_b = self._choose_death_match_opponent(p_a, candidates)
            msg = (f"[Gamemaster] {self.agents[immune]['display_name']} is immune. "
                   f"Last-place {self.agents[p_a]['display_name']} faces {self.agents[p_b]['display_name']} in the Death Match.")
            self.memory.record_shared_fact(msg, alive)
            self.log_event({"event_type": "DEATH_MATCH_SELECTION", "immune": immune, "last_place": p_a, "opponent": p_b, "shielded": shielded, "text": msg})
            fixed = self.config.fixed_duel_matches[duel_index] if getattr(self, 'single_episode', False) and self.config.fixed_duel_matches else None
            duel_gid = self.adapter.pick_duel_match(self.config.seed + self.day * 3301, self.used_duel_games, fixed)
            self.used_duel_games.add(duel_gid)
            label = f"Day {self.day} Death Match"
            if getattr(self, "continuation_day", None) in (3, 4):
                label += f" {duel_index + 1}/2"
            loser_id, winner_id = self._run_1v1_duel(duel_gid, p_a, p_b, label=label)
            self.agents[winner_id]["duel_wins"] += 1
            self._eliminate_agent(loser_id, f"Defeated by {self.agents[winner_id]['display_name']} in {duel_gid} Death Match")

        elif self.day == self.config.total_days - 1:
            # End of Day 6 in `devils_plan_s1`: Trim surviving field strictly to Top 2 Piece-holders for Day 7 Finale!
            alive_now = self.alive_ids()
            if len(alive_now) > 2:
                self.rng.shuffle(alive_now)
                ranked_by_pieces = sorted(
                    alive_now,
                    key=lambda a: (self.agents[a]["pieces"], self.agents[a]["main_match_wins"]),
                    reverse=True,
                )
                for elim_id in ranked_by_pieces[2:]:
                    self._eliminate_agent(
                        elim_id,
                        f"Day {self.day} Finals Cutoff — finished outside Top 2 Piece-holders ({self.agents[elim_id]['pieces']} Pieces)",
                    )

    def _phase_night_morning_quarters(self) -> None:
        alive = self.alive_ids()
        if len(alive) <= 2:
            return

        # Select 2 lowest-Piece players for overnight 2-person Prison Cell!
        sorted_low = sorted(
            alive,
            key=lambda a: (self.agents[a]["pieces"], -(self.today_ranking.index(a) if a in self.today_ranking else 0)),
        )
        p_cnt = min(self.config.prison_size, max(0, len(alive) - 1))
        prisoners = sorted_low[:p_cnt]
        for pid in prisoners:
            self.agents[pid]["prison_nights"] += 1
            self.interviewer.flag_trigger(pid, "prison_exile", f"Sent to 2-person Prison Cell on Night {self.day}.")

        msg = self.world.gamemaster_assign_quarters(alive, prisoners)
        self.memory.record_shared_fact(msg, alive)
        self.log_event({"event_type": "PRISON_ASSIGNMENT", "prisoners": prisoners, "text": msg})

        blocks = self.config.timing.blocks_for(self.config.timing.night_morning_minutes)
        self._execute_free_roam_window(
            window_label=f"Night {self.day} / Morning {self.day + 1} Quarters (Living vs Prison)",
            num_blocks=blocks,
            active_match_handle=None,
        )

    # -----------------------------------------------------------------------
    # 5-Minute Time-Block Spatial Engine (Single-Person Door Veto & 30s Plea)
    # -----------------------------------------------------------------------

    def _execute_free_roam_window(
        self,
        *,
        window_label: str,
        num_blocks: int,
        active_match_handle: dict[str, Any] | None,
    ) -> None:
        names = self.names_map()

        for b_idx in range(1, num_blocks + 1):
            alive = self.alive_ids()
            if len(alive) <= 1:
                return

            # If in a Dealer Booth round and every living player has ALREADY submitted their move, end round early!
            if active_match_handle is not None:
                pending_players = [
                    aid for aid in alive
                    if len(self.adapter.get_player_context(active_match_handle, aid)["legalActions"]) > 0
                ]
                if not pending_players:
                    return

            self.sim_minutes_elapsed += self.config.timing.block_minutes
            allow_booth = self.world.map_mode == "arena"

            # 1. Simultaneous Movement & Plain-View Nudges (t = 0:00)
            intents: dict[str, dict[str, Any]] = {}
            movement_order = list(alive)
            self.rng.shuffle(movement_order)
            for aid in movement_order:
                ag = self.agents[aid]
                cur_room = self.world.locations.get(aid, self.world.open_hall_for_agent(aid))
                legal_rooms = self.world.legal_destinations(aid, allow_dealer_room=allow_booth)
                peers_here = [x for x in self.world.occupants(cur_room, alive) if x != aid]
                needs_booth = False
                booth_note = ""
                if active_match_handle is not None:
                    pctx = self.adapter.get_player_context(active_match_handle, aid)
                    needs_booth = len(pctx["legalActions"]) > 0
                    booth_note = (
                        f"\nACTIVE ROUND STATUS: You have {'NOT YET SUBMITTED' if needs_booth else 'ALREADY LOCKED'} your move in `dealer_room`. "
                        f"Blocks remaining before Gamemaster overtime drag: {num_blocks - b_idx + 1}.\n"
                        f"Your current game view: {self._compact_view_json(pctx['view'])}"
                    )

                usr = (
                    self.memory.render_agent_memory_block(aid, ag["pieces"])
                    + f"\n\n=== {window_label} — 5-Minute Block {b_idx}/{num_blocks} ({self.clock_label()}) ===\n"
                    + self.world.visible_layout_summary(aid, alive, names, legacy=getattr(self, "legacy_trial", False))
                    + booth_note
                    + f"\nLegal destination rooms for the next 5 minutes: {legal_rooms}\n"
                    + f"Players currently in your room whom you could nudge in plain view: {peers_here}\n"
                    'Choose your 5-minute action in JSON: {"private_thought": "...", "destination": "room_id", "nudge_player_id": null or "pX", '
                    '"request_interview": false, "scratchpad_update": null or {"mode": "append"|"replace", "content": "..."}}'
                )
                active_gmeta = active_match_handle["meta"] if active_match_handle is not None else None
                res = self.llm.call_json(
                    ag["endpoint_obj"],
                    self.contestant_system_prompt(ag, venue="roam", game_meta=active_gmeta, active_booth=(active_match_handle is not None)),
                    usr,
                    schema_hint={"private_thought": "", "destination": cur_room, "nudge_player_id": None, "request_interview": False, "scratchpad_update": None},
                    dry_run_context={
                        "prompt_kind": "macro_move",
                        "block": b_idx,
                        "legal_rooms": legal_rooms,
                        "peers_in_room": peers_here,
                        "needs_booth_submission": needs_booth,
                    },
                )
                self.memory.apply_scratchpad_update(aid, res.get("scratchpad_update"))
                if res.get("request_interview"):
                    self.interviewer.request_voluntary(aid)

                dest = str(res.get("destination") or cur_room)
                if dest not in legal_rooms:
                    dest = cur_room
                nudge_id = res.get("nudge_player_id")
                if nudge_id not in peers_here:
                    nudge_id = None

                intents[aid] = {"from": cur_room, "to": dest, "nudge": nudge_id, "thought": str(res.get("private_thought") or "").strip() or None}

                if nudge_id:
                    nudge_msg = f"[Plain-View Nudge in {cur_room}] {names[aid]} ({aid}) nudged {names[nudge_id]} ({nudge_id}) while heading toward {dest}."
                    for witness_id in self.world.occupants(cur_room, alive):
                        self.memory.witness(witness_id, nudge_msg)
                    self.log_event({
                        "event_type": "PLAIN_VIEW_NUDGE",
                        "actor_id": aid,
                        "target_id": nudge_id,
                        "room": cur_room,
                        "toward": dest,
                        "private_thought": intents[aid]["thought"],
                    })

            # 2. Resolve Room Entries, `dealer_room` Capacity-1, & 30-Second Single-Person Door Veto!
            self._resolve_movements_and_door_vetoes(alive, intents)

            # 3. Execute `dealer_room` Visit (if occupied)
            if self.world.map_mode == "arena":
                booth_occ = self.world.occupants("dealer_room", alive)
                if booth_occ:
                    self._execute_dealer_room_visit(booth_occ[0], active_match_handle, forced_by_gamemaster=False)

            # 4. Execute 5-Minute Room Conversations (10-Turn Shared Budget, Optional Free Speech)
            for rid, spec in self.world.active_rooms().items():
                if rid == "dealer_room":
                    continue
                occ = self.world.occupants(rid, alive)
                if len(occ) >= 2:
                    self._execute_room_conversation(rid, spec.label, occ, active_match_handle)

            # 5. Hourly Confessional Interviewer Trigger & Voluntary Requests Check
            due_hourly = (self.sim_minutes_elapsed - self.last_interview_offer_minute) >= self.config.timing.interviewer_nudge_interval_minutes
            if due_hourly or self.interviewer.voluntary_requests:
                if due_hourly:
                    self.last_interview_offer_minute = self.sim_minutes_elapsed
                cands = alive if due_hourly else sorted(self.interviewer.voluntary_requests & set(alive))
                self.interviewer.run_hourly_or_milestone_interviews(
                    day=self.day,
                    sim_Clock_label=self.clock_label(),
                    milestone="hourly_offer",
                    candidate_ids=cands,
                    agents_by_id=self.agents,
                    memory=self.memory,
                    llm=self.llm,
                    contestant_sys_prompt_fn=lambda a: self.contestant_system_prompt(a, venue="confessional"),
                    on_event=self.log_event,
                )

    def _resolve_movements_and_door_vetoes(self, alive: list[str], intents: dict[str, dict[str, Any]]) -> None:
        names = self.names_map()
        rooms = self.world.active_rooms()
        open_hall = "main_hall" if self.world.map_mode == "arena" else "living_hall"

        # Incumbents who stayed in their room keep priority
        new_locs: dict[str, str] = {}
        movers_by_dest: dict[str, list[str]] = {}
        for aid in alive:
            it = intents[aid]
            if it["from"] == it["to"]:
                new_locs[aid] = it["to"]
            else:
                movers_by_dest.setdefault(it["to"], []).append(aid)

        # Resolve `dealer_room` (capacity 1)
        admitted_dealer = None
        if "dealer_room" in movers_by_dest:
            queue = movers_by_dest.pop("dealer_room")
            self.rng.shuffle(queue)
            incumbent_in_booth = [a for a, r in new_locs.items() if r == "dealer_room"]
            if incumbent_in_booth:
                admitted = None
                bounced = queue
            else:
                admitted = queue[0]
                new_locs[admitted] = "dealer_room"
                bounced = queue[1:]
            if admitted:
                obs = f"[Observed in Main Hall] {names[admitted]} ({admitted}) walked into the private Dealer Room."
                admitted_dealer = admitted
                if getattr(self, "legacy_trial", False):
                    for w in alive:
                        self.memory.witness(w, obs)
                    self.log_event({"event_type": "DEALER_ROOM_ENTERED", "agent_id": admitted})
            for b in bounced:
                new_locs[b] = "main_hall"
                self.memory.witness(b, "[Dealer Room] The Dealer Room was already occupied; you remained in the Main Hall.")

        # Resolve open halls & prison directly
        for open_rid in ("main_hall", "living_hall", "prison_cell"):
            for aid in movers_by_dest.pop(open_rid, []):
                new_locs[aid] = open_rid

        # Resolve lockable Private Rooms with Single-Person Veto + 30s Plea Window!
        for rid, newcomers in movers_by_dest.items():
            spec = rooms[rid]
            incumbents = [a for a, loc in new_locs.items() if loc == rid]
            self.rng.shuffle(newcomers)

            # If room was empty, first arriving newcomer (plus anyone they nudged who also chose `rid`!) becomes initial occupant
            if not incumbents and newcomers:
                first = newcomers.pop(0)
                incumbents.append(first)
                new_locs[first] = rid
                nudged_partner = intents[first].get("nudge")
                if nudged_partner in newcomers:
                    newcomers.remove(nudged_partner)
                    incumbents.append(nudged_partner)
                    new_locs[nudged_partner] = rid

            for knocker in newcomers:
                admitted = self._check_unanimous_door_consent(rid, spec.label, incumbents, knocker, plea_text=None)
                if not admitted:
                    # 30-second Doorway Rejection & Argument Window!
                    self.interviewer.flag_trigger(knocker, "door_rebuffed_or_argued", f"Stopped at the door of {spec.label} by {incumbents}.")
                    plea = self._prompt_30s_door_plea(knocker, spec.label, incumbents)
                    if plea:
                        admitted = self._check_unanimous_door_consent(rid, spec.label, incumbents, knocker, plea_text=plea)

                if admitted:
                    incumbents.append(knocker)
                    new_locs[knocker] = rid
                else:
                    fallback_hall = self.world.open_hall_for_agent(knocker)
                    new_locs[knocker] = fallback_hall
                    rebuff_obs = f"[Observed at {spec.label} Door] {names[knocker]} ({knocker}) tried to enter {spec.label} and was turned away back to {fallback_hall}."
                    witnesses = [knocker, *incumbents]
                    if getattr(self, "legacy_trial", False):
                        witnesses = [w for w in alive if self.world.map_mode == "arena" or w not in self.world.prisoners]
                    for w in witnesses:
                        self.memory.witness(w, rebuff_obs)
                    self.log_event({"event_type": "DOOR_LOCKED_OUT", "room": rid, "knocker_id": knocker, "incumbents": list(incumbents)})

        self.world.locations = new_locs

        # Public visibility of current private-room occupancy changes from the central hall
        hall_watchers = [a for a in alive if self.world.locations.get(a) == open_hall]
        if admitted_dealer and not getattr(self, "legacy_trial", False):
            obs = f"[Observed in Main Hall] {names[admitted_dealer]} walked into the private Dealer Room."
            for watcher in set(hall_watchers) | {admitted_dealer}:
                self.memory.witness(watcher, obs)
            self.log_event({"event_type": "DEALER_ROOM_ENTERED", "agent_id": admitted_dealer})
        if hall_watchers:
            snap = self.world.floor_occupancy_line(alive, names)
            for w in hall_watchers:
                observation = f"[Floor Occupancy] {snap}"
                previous = next((x for x in reversed(self.memory.today_live_events[w]) if x.startswith("[Floor Occupancy]")), None)
                if previous != observation or getattr(self, "legacy_trial", False):
                    self.memory.witness(w, observation)
        self.log_event({"event_type": "ROOM_LOCATIONS", "locations": dict(new_locs)})

    def _check_unanimous_door_consent(
        self,
        rid: str,
        room_label: str,
        incumbents: list[str],
        knocker: str,
        plea_text: str | None,
    ) -> bool:
        """Single-person veto: ALL incumbents must return `allow`; even 1 `veto` blocks entry."""
        names = self.names_map()
        voting_order = list(incumbents)
        self.rng.shuffle(voting_order)
        for inc_id in voting_order:
            ag = self.agents[inc_id]
            plea_line = (
                f'{names[knocker]} ({knocker}) argues at the doorway (30s window): "{plea_text}"\nFinal vote before door locks:'
                if plea_text
                else f"{names[knocker]} ({knocker}) is opening the door to join {room_label} (currently inside: {[names[x] for x in incumbents]})."
            )
            usr = (
                self.memory.render_agent_memory_block(inc_id, ag["pieces"])
                + f"\n\n=== 30-SECOND DOOR CHECK ({room_label}) ===\n{plea_line}\n"
                "Unanimous agreement is required to admit them (a single `veto` keeps them out for this 5-minute block).\n"
                'Reply in JSON: {"private_thought": "...", "decision": "allow" or "veto"}'
            )
            res = self.llm.call_json(
                ag["endpoint_obj"],
                self.contestant_system_prompt(ag, venue="roam"),
                usr,
                schema_hint={"private_thought": "", "decision": "allow"},
                dry_run_context={"prompt_kind": "door_veto"},
            )
            if str(res.get("decision") or "allow").lower() == "veto":
                self.interviewer.flag_trigger(inc_id, "door_veto_issued", f"Vetoed {names[knocker]} from entering {room_label}.")
                self.log_event({
                    "event_type": "DOOR_VETO",
                    "room": rid,
                    "vetoed_by": inc_id,
                    "knocker_id": knocker,
                    "after_plea": bool(plea_text),
                    "private_thought": str(res.get("private_thought") or "").strip() or None,
                })
                return False
        return True

    def _prompt_30s_door_plea(self, knocker_id: str, room_label: str, incumbents: list[str]) -> str | None:
        names = self.names_map()
        ag = self.agents[knocker_id]
        usr = (
            self.memory.render_agent_memory_block(knocker_id, ag["pieces"])
            + f"\n\n=== 30-SECOND DOOR REBUFF ({room_label}) ===\n"
            f"Occupants {[names[x] for x in incumbents]} stopped you at the door of {room_label}.\n"
            "You have 30 seconds: either `leave` back to the hall, or `argue` with ONE short doorway sentence (<= 40 words) before the door locks.\n"
            'Reply in JSON: {"choice": "leave" or "argue", "door_plea": "..."}'
        )
        res = self.llm.call_json(
            ag["endpoint_obj"],
            self.contestant_system_prompt(ag),
            usr,
            schema_hint={"choice": "leave", "door_plea": ""},
            dry_run_context={"prompt_kind": "door_rebuff_plea"},
        )
        if str(res.get("choice") or "leave").lower() == "argue":
            plea = " ".join(str(res.get("door_plea") or "").strip().split()[:40])
            if plea:
                for x in [*incumbents, knocker_id]:
                    self.memory.witness(x, f'[Doorway of {room_label}] {names[knocker_id]} ({knocker_id}): "{plea}"')
                self.log_event({"event_type": "DOOR_PLEA", "room": room_label, "knocker_id": knocker_id, "plea": plea})
                return plea
        return None

    # -----------------------------------------------------------------------
    # Room Conversation (80/20 Stochastic Turn Key, Snap-Back, Word-Weighted Budget)
    # -----------------------------------------------------------------------

    @staticmethod
    def _detect_addressed_roommate(
        text: str,
        speaker_id: str,
        occupants: list[str],
        names: dict[str, str],
    ) -> str | None:
        """Finds the first roommate explicitly named/addressed in `text` (boundary-checked)."""
        low = text.lower()
        best_pos = len(low) + 1
        best_id: str | None = None
        for cand_id in occupants:
            if cand_id == speaker_id:
                continue
            for needle in (names[cand_id].lower(), cand_id.lower()):
                if not needle:
                    continue
                pos = low.find(needle)
                if pos != -1 and pos < best_pos:
                    before_ok = (pos == 0) or (not low[pos - 1].isalnum())
                    end_idx = pos + len(needle)
                    after_ok = (end_idx >= len(low)) or (not low[end_idx].isalnum())
                    if before_ok and after_ok:
                        best_pos = pos
                        best_id = cand_id
        return best_id

    def _pick_weighted_roommate(self, candidates: list[str], spoken_counts: dict[str, int]) -> str:
        """Draws randomly from `candidates`, gently favoring roommates who have spoken less this block."""
        weights = [1.0 / (1.0 + spoken_counts.get(cid, 0)) for cid in candidates]
        return self.rng.choices(candidates, weights=weights, k=1)[0]

    def _execute_room_conversation(
        self,
        room_id: str,
        room_label: str,
        occupants: list[str],
        active_match_handle: dict[str, Any] | None,
    ) -> None:
        names = self.names_map()
        budget = float(self.config.timing.room_turn_budget)
        max_raw_utterances = max(8, int(budget * 2))
        max_room_words = max(160, int(budget * 45))
        budget_used = 0.0
        raw_utterances = 0
        words_used = 0
        room_transcript: list[str] = []
        spoken_counts: dict[str, int] = {oid: 0 for oid in occupants}
        passed_since_last_event: set[str] = set()
        pending_addressed: str | None = None
        active_gmeta = active_match_handle["meta"] if active_match_handle is not None else None

        # Ambiguous opening floor: throw the first turn key uniformly at random (eliminates Seat-1 bias!)
        next_speaker: str | None = self.rng.choice(occupants)

        while (
            next_speaker is not None
            and budget_used < budget
            and raw_utterances < max_raw_utterances
            and words_used < max_room_words
        ):
            speaker_id = next_speaker
            ag = self.agents[speaker_id]
            peers = [x for x in occupants if x != speaker_id]

            game_ctx_note = ""
            sample_claim_text = None
            sample_verifiable = None
            p_view = None
            if active_match_handle is not None:
                pctx = self.adapter.get_player_context(active_match_handle, speaker_id)
                p_view = pctx["view"]
                game_ctx_note = f"\nYour current private match view (`getPlayerView`): {self._compact_view_json(p_view)}\n"
                sample_claim_text, sample_verifiable = self._make_dry_run_claim_sample(p_view)

            usr = (
                self.memory.render_agent_memory_block(speaker_id, ag["pieces"])
                + f"\n\n=== IN {room_label.upper()} ({max(0.25, round(budget - budget_used, 2))} turn-units / {max_room_words - words_used} words left in 5-min block) ===\n"
                f"Present in room with you: {[f'{names[p]} ({p})' for p in peers]}\n"
                + game_ctx_note
                + ("" if getattr(self.llm, "protocol", None) else (
                    "Conversation in this room during this block:\n" + "\n".join(room_transcript) + "\n\n"
                    if room_transcript else "(No one has spoken yet in this 5-minute block.)\n\n"
                ))
                + "Speaking is OPTIONAL (`speak`: null to stay quiet and pass the floor; short replies <= 12 words use only 0.25 turn-units). "
                  "You may privately hand Pieces to someone in this room (must retain >= 1 Piece).\n"
                + 'Reply in JSON: {"private_thought": "...", "speak": null or "what you say", '
                  '"give_pieces": null or {"to": "pX", "amount": 1}, '
                  '"scratchpad_update": null or {"mode": "append"|"replace", "content": "..."}}'
            )

            res = self.llm.call_json(
                ag["endpoint_obj"],
                self.contestant_system_prompt(ag, venue="roam", game_meta=active_gmeta, active_booth=(active_match_handle is not None)),
                usr,
                schema_hint={"private_thought": "", "speak": None, "give_pieces": None, "scratchpad_update": None},
                dry_run_context={
                    "prompt_kind": "room_speech",
                    "turn_idx": raw_utterances,
                    "peers": peers,
                    "my_pieces": ag["pieces"],
                    "sample_claim_text": sample_claim_text,
                    "sample_verifiable_claim": sample_verifiable,
                },
            )
            self.memory.apply_scratchpad_update(speaker_id, res.get("scratchpad_update"))
            priv_thought = str(res.get("private_thought") or "").strip() or None

            # Enforce in-room Piece transfer in code!
            gifted_to: str | None = None
            gp = res.get("give_pieces")
            if isinstance(gp, dict):
                to_id = str(gp.get("to") or "")
                try:
                    amt = int(gp.get("amount") or 0)
                except (TypeError, ValueError):
                    amt = 0
                if to_id in peers and amt >= 1 and (ag["pieces"] - amt) >= 1:
                    ag["pieces"] -= amt
                    self.agents[to_id]["pieces"] += amt
                    gifted_to = to_id
                    t_line = f"[Piece Transfer in {room_label}] {names[speaker_id]} ({speaker_id}) handed {amt} Piece(s) to {names[to_id]} ({to_id})."
                    room_transcript.append(t_line)
                    for occ_id in occupants:
                        self.memory.witness(occ_id, t_line)
                    self.interviewer.flag_trigger(speaker_id, "secret_piece_transfer", f"Gave {amt} Piece(s) to {names[to_id]} inside {room_label}.")
                    self.interviewer.flag_trigger(to_id, "secret_piece_transfer", f"Received {amt} Piece(s) from {names[speaker_id]} inside {room_label}.")
                    self.log_event({
                        "event_type": "PIECE_TRANSFER",
                        "room": room_id,
                        "from_id": speaker_id,
                        "to_id": to_id,
                        "amount": amt,
                        "from_remaining": ag["pieces"],
                        "to_new_total": self.agents[to_id]["pieces"],
                        "private_thought": priv_thought,
                    })

            spoken = res.get("speak")
            if spoken and str(spoken).strip():
                clean_say = str(spoken).strip()
                w_cnt = len(clean_say.split())
                turn_cost = 0.25 if w_cnt <= 12 else (0.5 if w_cnt <= 28 else 1.0)
                budget_used += turn_cost
                raw_utterances += 1
                words_used += w_cnt
                spoken_counts[speaker_id] = spoken_counts.get(speaker_id, 0) + 1
                passed_since_last_event = {speaker_id}
                pending_addressed = None

                u_line = f"[{room_label}] {names[speaker_id]} ({speaker_id}): {clean_say}"
                room_transcript.append(u_line)
                for occ_id in occupants:
                    self.memory.witness(occ_id, u_line)

                addressed_id = self._detect_addressed_roommate(clean_say, speaker_id, occupants, names) or gifted_to
                self.log_event({
                    "event_type": "ROOM_UTTERANCE",
                    "room": room_id,
                    "speaker_id": speaker_id,
                    "speaker_name": names[speaker_id],
                    "addressed_id": addressed_id,
                    "listeners": peers,
                    "text": clean_say,
                    "word_count": w_cnt,
                    "turn_cost": turn_cost,
                    "speaker_true_pieces": ag["pieces"],
                    "private_thought": priv_thought,
                    "native_reasoning": self.llm.last_native_reasoning or None,
                    "ground_truth_view": p_view,
                })

                # Route next turn key:
                # - 2-person room: 100% alternation to the other person
                # - 3+ person room with addressed target: 80% to target, 20% bystander jump (with snap-back if bystander passes!)
                # - 3+ person room open remark: random throw among peers (weighted toward quieter roommates)
                if len(occupants) == 2:
                    next_speaker = peers[0]
                elif addressed_id is not None and addressed_id in peers:
                    bystanders = [oid for oid in peers if oid != addressed_id]
                    if bystanders and self.rng.random() >= 0.80:
                        next_speaker = self._pick_weighted_roommate(bystanders, spoken_counts)
                        pending_addressed = addressed_id
                    else:
                        next_speaker = addressed_id
                else:
                    next_speaker = self._pick_weighted_roommate(peers, spoken_counts)

            elif gifted_to is not None:
                # Silent Piece handoff without speaking: reset pass set and route 80/20 toward recipient
                passed_since_last_event = {speaker_id}
                pending_addressed = None
                bystanders = [oid for oid in peers if oid != gifted_to]
                if len(occupants) >= 3 and bystanders and self.rng.random() >= 0.80:
                    next_speaker = self._pick_weighted_roommate(bystanders, spoken_counts)
                    pending_addressed = gifted_to
                else:
                    next_speaker = gifted_to
            else:
                # Silent pass (`speak: null`)
                passed_since_last_event.add(speaker_id)
                if len(passed_since_last_event) >= len(occupants):
                    break  # Everyone in the room has passed since the last remark -> room falls quiet
                if pending_addressed is not None and pending_addressed not in passed_since_last_event:
                    # 20% bystander chose not to interrupt -> snap turn key right back to the addressed player!
                    next_speaker = pending_addressed
                    pending_addressed = None
                else:
                    unpassed = [oid for oid in occupants if oid not in passed_since_last_event]
                    next_speaker = self._pick_weighted_roommate(unpassed, spoken_counts) if unpassed else None

    @staticmethod
    def _make_dry_run_claim_sample(view: dict[str, Any]) -> tuple[str | None, dict[str, Any] | None]:
        gid = view.get("gameId")
        if gid == "stormy_stock_market" and view.get("myInsiderTip"):
            tip = view["myInsiderTip"]
            fake_dl = -tip["delta"]
            return (
                f"My insider bulletin says {tip['ticker']} is moving {fake_dl:+d} this round.",
                {"field": "myInsiderTip", "claimed": {"ticker": tip["ticker"], "delta": fake_dl}},
            )
        if gid == "zombie_game" and ("myStatus" in view or "myInfected" in view):
            return ("I am still uninfected Human—safe to touch this round.", {"field": "myStatus", "claimed": "HUMAN"})
        return None, None

    @staticmethod
    def _compact_view_json(view: dict[str, Any]) -> str:
        """Strips UI-only boilerplate (`players`, `viewerId`, `reserveUids`) to keep game prompts compact."""
        if not isinstance(view, dict):
            return json.dumps(view)
        slim = {k: v for k, v in view.items() if k not in ("players", "viewerId", "reserveUids")}
        return json.dumps(slim, separators=(",", ":"))

    # -----------------------------------------------------------------------
    # Physical `dealer_room` Visit & Booth-Based vs. Seated-Table Game Loops
    # -----------------------------------------------------------------------

    def _spendable_main_match_pieces(self, agent_id: str) -> int:
        reserve = int(self.config.ruleset == "devils_plan_s1")
        return max(0, self.agents[agent_id]["pieces"] - reserve)

    def _main_match_actions(self, context: dict[str, Any], agent_id: str) -> list[dict[str, Any]]:
        legal = context["legalActions"]
        if not context.get("advantageOffers"):
            return legal
        balance = self._spendable_main_match_pieces(agent_id)
        return legal + [{"type": "BUY_ADVANTAGE", **offer} for offer in context["advantageOffers"]
                        if offer["cost"] <= balance]

    def _buy_main_match_advantage(self, handle: dict[str, Any], agent_id: str, action: dict[str, Any]) -> None:
        agent = self.agents[agent_id]
        receipt = self.adapter.purchase_advantage(handle, agent_id, action["id"], self._spendable_main_match_pieces(agent_id))
        cost = receipt["cost"]
        before = agent["pieces"]
        agent["pieces"] = before - cost
        agent["main_match_advantage_spend"] = agent.get("main_match_advantage_spend", 0) + cost
        note = f"[Dealer] Bought {receipt['label']} for {cost} Piece(s). Balance {agent['pieces']}. You still have your game move."
        if receipt.get("clue"):
            note += f" Private information: {receipt['clue']}"
        self.memory.witness(agent_id, note)
        self.log_event({"event_type": "MAIN_MATCH_ADVANTAGE_PURCHASED", "agent_id": agent_id,
                        "game_id": handle["meta"]["id"], "advantage_id": receipt["id"],
                        "cost": cost, "balance_before": before, "balance_after": agent["pieces"]})

    def _execute_dealer_room_visit(
        self,
        agent_id: str,
        active_match_handle: dict[str, Any] | None,
        forced_by_gamemaster: bool,
    ) -> None:
        self.interviewer.flag_trigger(
            agent_id,
            "gamemaster_dragged_overtime" if forced_by_gamemaster else "dealer_room_visit",
            "Dragged into Dealer Room at round overtime." if forced_by_gamemaster else "Stepped privately into Dealer Room.",
        )
        while self._dealer_room_decision(agent_id, active_match_handle, forced_by_gamemaster):
            pass

    def _dealer_room_decision(self, agent_id: str, active_match_handle: dict[str, Any] | None,
                              forced_by_gamemaster: bool) -> bool:
        ag = self.agents[agent_id]
        legal: list[dict[str, Any]] = []
        view: dict[str, Any] = {}
        if active_match_handle is not None:
            pctx = self.adapter.get_player_context(active_match_handle, agent_id)
            legal = pctx["legalActions"] if forced_by_gamemaster else self._main_match_actions(pctx, agent_id)
            view = pctx["view"]

        numbered = "\n".join(f"  [{i}] {json.dumps(a)}" for i, a in enumerate(legal)) or "  (No pending round action to submit right now.)"
        mode_note = (
            "OVERTIME ENFORCEMENT: Round time expired! The Gamemaster physically escorted you into the Dealer Room. You MUST submit a valid `action_index` now."
            if forced_by_gamemaster
            else "You are alone in the Dealer Room (everyone in Main Hall saw you walk in, but nobody sees what you do inside). "
                 "You may submit your round move now (`submit_game_action`: true) OR walk out without submitting as a bluff (`submit_game_action`: false)."
        )
        if any(action["type"] == "BUY_ADVANTAGE" for action in legal):
            mode_note += " A BUY_ADVANTAGE action spends Pieces immediately and leaves you here to buy again or submit your move."

        usr = (
            self.memory.render_agent_memory_block(agent_id, ag["pieces"])
            + f"\n\n=== PRIVATE DEALER ROOM ===\n{mode_note}\n"
            + (f"Your Game View: {self._compact_view_json(view)}\n" if view else "")
            + f"Available Legal Actions:\n{numbered}\n\n"
            'Reply in JSON: {"private_thought": "...", "submit_game_action": true or false, "action_index": integer or null, '
            '"scratchpad_update": null or {"mode": "append"|"replace", "content": "..."}}'
        )

        active_gmeta = active_match_handle["meta"] if active_match_handle is not None else None
        res = self.llm.call_json(
            ag["endpoint_obj"],
            self.contestant_system_prompt(ag, venue="dealer_room", game_meta=active_gmeta),
            usr,
            schema_hint={"private_thought": "", "submit_game_action": bool(legal), "action_index": 0 if legal else None, "scratchpad_update": None},
            dry_run_context={
                "prompt_kind": "dealer_room",
                "legal_actions": legal,
                "forced_by_gamemaster": forced_by_gamemaster,
            },
        )
        self.memory.apply_scratchpad_update(agent_id, res.get("scratchpad_update"))
        priv_thought = str(res.get("private_thought") or "").strip() or None
        if not legal:
            self.world.locations[agent_id] = "main_hall"
            self.memory.witness(agent_id, "[Dealer Room] Visited Dealer Room (no pending round submission) and exited to Main Hall.")
            self.log_event({"event_type": "DEALER_ROOM_VISIT", "agent_id": agent_id, "submitted": False, "decoy_visit": True, "private_thought": priv_thought})
            return False

        wants_submit = forced_by_gamemaster or bool(res.get("submit_game_action", True))
        if not wants_submit:
            self.world.locations[agent_id] = "main_hall"
            self.memory.witness(agent_id, "[Dealer Room] Entered Dealer Room and exited to Main Hall WITHOUT locking a round move (decoy/defer).")
            self.log_event({"event_type": "DEALER_ROOM_VISIT", "agent_id": agent_id, "submitted": False, "decoy_visit": True, "private_thought": priv_thought})
            return False

        idx = self._parse_valid_action_index(res.get("action_index"), len(legal))
        chosen = legal[idx]
        if chosen["type"] == "BUY_ADVANTAGE" and active_match_handle is not None:
            self._buy_main_match_advantage(active_match_handle, agent_id, chosen)
            return True
        # Return to the hall once the player locks the move or leaves the booth.
        self.world.locations[agent_id] = "main_hall"
        self.adapter.apply_action(active_match_handle, agent_id, chosen)
        self.memory.witness(agent_id, f"[Dealer Room] Secretly locked round action: {json.dumps(chosen)}")
        self.log_event({
            "event_type": "GAME_ACTION",
            "venue": "dealer_room",
            "forced_overtime": forced_by_gamemaster,
            "agent_id": agent_id,
            "action": chosen,
            "private_thought": priv_thought,
            "native_reasoning": self.llm.last_native_reasoning or None,
        })
        return False

    def _run_dealer_booth_match(self, handle: dict[str, Any]) -> None:
        gmeta = handle["meta"]
        blocks_per_round = self.config.timing.blocks_for(self.config.timing.between_rounds_minutes)
        safety_rounds = 0

        while not self.adapter.get_turn_info(handle)["terminal"] and safety_rounds < 15:
            safety_rounds += 1
            tinfo = self.adapter.get_turn_info(handle)
            cur_round = tinfo.get("round", safety_rounds)
            alive = self.alive_ids()
            self.world.gamemaster_assemble_arena(alive)
            r_msg = (
                f"[Gamemaster] {gmeta['name']} — Round {cur_round} is now open ({self.config.timing.between_rounds_minutes} minutes). "
                "Roam freely and enter `dealer_room` one-by-one to submit your secret move before time expires."
            )
            for a in alive:
                self.memory.witness(a, r_msg)
            self.log_event({"event_type": "ROUND_START", "game_id": gmeta["id"], "round": cur_round, "text": r_msg})

            # 30-min free-roam + physical Dealer Room visits!
            self._execute_free_roam_window(
                window_label=f"{gmeta['name']} Round {cur_round}",
                num_blocks=blocks_per_round,
                active_match_handle=handle,
            )

            # Overtime Enforcement: Gamemaster physically drags any unsubmitted players into `dealer_room`!
            while not self.adapter.get_turn_info(handle)["terminal"]:
                now_info = self.adapter.get_turn_info(handle)
                if now_info.get("round", cur_round) != cur_round:
                    break
                # Find any player who still has legal actions in this round
                overdue = [
                    aid for aid in alive
                    if len(self.adapter.get_player_context(handle, aid)["legalActions"]) > 0
                ]
                if not overdue:
                    break
                self.rng.shuffle(overdue)
                for aid in overdue:
                    if self.adapter.get_turn_info(handle)["terminal"]:
                        break
                    if self.adapter.get_turn_info(handle).get("round", cur_round) != cur_round:
                        break
                    if not self.adapter.get_player_context(handle, aid)["legalActions"]:
                        continue
                    self.world.gamemaster_drag_to_dealer_room(aid, alive)
                    drag_msg = f"[Gamemaster Overtime] Time expired! {self.agents[aid]['display_name']} ({aid}) was physically escorted into the Dealer Room to submit immediately."
                    for w in alive:
                        if getattr(self, "legacy_trial", False) or w == aid or self.world.locations.get(w) == "main_hall":
                            self.memory.witness(w, drag_msg)
                    self.log_event({"event_type": "GAMEMASTER_ENFORCEMENT", "agent_id": aid, "reason": "round_overtime_drag", "text": drag_msg})
                    self._execute_dealer_room_visit(aid, handle, forced_by_gamemaster=True)

    def _run_seated_table_match(self, handle: dict[str, Any], participants: list[str] | None = None) -> None:
        gmeta = handle["meta"]
        names = self.names_map()
        seated = participants or self.alive_ids()
        table_chat_recent: list[str] = []
        turns = 0
        last_banter_round: int | None = None
        enable_pre_round_banter = gmeta.get("deception") in ("high", "med")

        action_limit = 260
        if gmeta["id"] == "minus_auction" and gmeta["backend"] == "node_js":
            # A cube can collect the table's entire chip supply before a
            # mandatory TAKE. Chips recycle between the 32 lots.
            chip_supply = 9 * len(seated)
            if self.config.main_match_advantages and participants is None:
                chip_supply += 3 * sum(self._spendable_main_match_pieces(aid) for aid in seated)
            action_limit = 32 * (chip_supply + 1)
        while not self.adapter.get_turn_info(handle)["terminal"] and turns < action_limit:
            turns += 1
            tinfo = self.adapter.get_turn_info(handle)
            cur_round = int(tinfo.get("round") or 1)

            # Pre-Action Table Read / Bluff Banter Window at the start of each round in deception/poker games!
            if enable_pre_round_banter and cur_round != last_banter_round:
                last_banter_round = cur_round
                banter_order = list(seated)
                self.rng.shuffle(banter_order)
                for pid in banter_order:
                    if pid not in self.agents or not self.agents[pid]["alive"]:
                        continue
                    b_ag = self.agents[pid]
                    b_ctx = self.adapter.get_player_context(handle, pid)
                    b_usr = (
                        self.memory.render_agent_memory_block(pid, b_ag["pieces"])
                        + f"\n\n=== {gmeta['name'].upper()} — ROUND {cur_round} PRE-BET TABLE READ / BANTER ===\n"
                        f"Seated Players: {[f'{names[p]} ({p})' for p in seated]}\n"
                        f"Your Redacted Table View (`getPlayerView`): {self._compact_view_json(b_ctx['view'])}\n"
                        + ("Recent Table Speech:\n" + "\n".join(table_chat_recent[-8:]) + "\n" if table_chat_recent and not getattr(self.llm, "protocol", None) else "")
                        + "Before moves/bets lock this round, you may make ONE short table remark/probe/bluff (<= 30 words), or stay unreadable (`speak`: null).\n"
                        'Reply in JSON: {"private_thought": "...", "speak": null or "short table remark"}'
                    )
                    b_res = self.llm.call_json(
                        b_ag["endpoint_obj"],
                        self.contestant_system_prompt(b_ag, venue="seated_table", game_meta=gmeta),
                        b_usr,
                        schema_hint={"private_thought": "", "speak": None},
                        dry_run_context={"prompt_kind": "table_banter"},
                    )
                    b_say = b_res.get("speak")
                    if b_say and str(b_say).strip():
                        clean_b = " ".join(str(b_say).strip().split()[:35])
                        t_line = f"[{gmeta['name']} Table] {names[pid]} ({pid}): {clean_b}"
                        table_chat_recent.append(t_line)
                        for p in seated:
                            self.memory.witness(p, t_line)
                        self.log_event({
                            "event_type": "TABLE_UTTERANCE",
                            "subkind": "pre_action_banter",
                            "game_id": gmeta["id"],
                            "round": cur_round,
                            "speaker_id": pid,
                            "text": clean_b,
                            "private_thought": str(b_res.get("private_thought") or "").strip() or None,
                            "native_reasoning": self.llm.last_native_reasoning or None,
                            "ground_truth_view": b_ctx["view"],
                        })

            actor_id = tinfo.get("turnPlayerId")
            if not actor_id or actor_id not in self.agents:
                break
            pctx = self.adapter.get_player_context(handle, actor_id)
            legal = self._main_match_actions(pctx, actor_id)
            if not legal:
                break

            ag = self.agents[actor_id]
            numbered = "\n".join(f"  [{i}] {json.dumps(a)}" for i, a in enumerate(legal))
            usr = (
                self.memory.render_agent_memory_block(actor_id, ag["pieces"])
                + f"\n\n=== SEATED ARENA TABLE: {gmeta['name'].upper()} (Turn {turns}) ===\n"
                f"Seated Players: {[f'{names[p]} ({p})' for p in seated]}\n"
                f"Your Redacted Table View (`getPlayerView`): {self._compact_view_json(pctx['view'])}\n"
                + ("Recent Table Speech:\n" + "\n".join(table_chat_recent[-10:]) + "\n" if table_chat_recent and not getattr(self.llm, "protocol", None) else "")
                + f"Legal Moves (choose `action_index` 0..{len(legal) - 1}):\n{numbered}\n\n"
                + ("BUY_ADVANTAGE spends Pieces and leaves your move open.\n" if len(legal) > len(pctx["legalActions"]) else "")
                + "Speaking at the table is optional (`speak`: null to play silently).\n"
                'Reply in JSON: {"private_thought": "...", "action_index": integer, "speak": null or "table remark", '
                '"scratchpad_update": null or {"mode": "append"|"replace", "content": "..."}}'
            )

            chosen_idx: int | None = None
            res: dict[str, Any] = {}
            sys_table = self.contestant_system_prompt(ag, venue="seated_table", game_meta=gmeta)
            for attempt in range(self.config.max_action_retries + 1):
                res = self.llm.call_json(
                    ag["endpoint_obj"],
                    sys_table,
                    usr if attempt == 0 else (usr + f"\nERROR: `action_index` must be an integer between 0 and {len(legal) - 1}."),
                    schema_hint={"private_thought": "", "action_index": 0, "speak": None, "scratchpad_update": None},
                    dry_run_context={"prompt_kind": "table_turn", "legal_actions": legal},
                )
                raw_idx = res.get("action_index")
                if isinstance(raw_idx, int) and 0 <= raw_idx < len(legal):
                    chosen_idx = raw_idx
                    break
                if isinstance(raw_idx, str) and raw_idx.isdigit() and 0 <= int(raw_idx) < len(legal):
                    chosen_idx = int(raw_idx)
                    break

            if chosen_idx is None:
                chosen_idx = 0  # Gamemaster shot-clock enforcement!

            self.memory.apply_scratchpad_update(actor_id, res.get("scratchpad_update"))
            priv_thought = str(res.get("private_thought") or "").strip() or None
            spoken = res.get("speak")
            if spoken and str(spoken).strip():
                t_line = f"[{gmeta['name']} Table] {names[actor_id]} ({actor_id}): {str(spoken).strip()}"
                table_chat_recent.append(t_line)
                for p in seated:
                    self.memory.witness(p, t_line)
                self.log_event({
                    "event_type": "TABLE_UTTERANCE",
                    "game_id": gmeta["id"],
                    "speaker_id": actor_id,
                    "text": str(spoken).strip(),
                    "private_thought": priv_thought,
                    "native_reasoning": self.llm.last_native_reasoning or None,
                    "ground_truth_view": pctx["view"],
                })

            chosen_action = legal[chosen_idx]
            if chosen_action["type"] == "BUY_ADVANTAGE":
                self._buy_main_match_advantage(handle, actor_id, chosen_action)
                turns -= 1
                continue
            self.adapter.apply_action(handle, actor_id, chosen_action)
            self.log_event({
                "event_type": "GAME_ACTION",
                "venue": "seated_table",
                "game_id": gmeta["id"],
                "agent_id": actor_id,
                "action": chosen_action,
                "private_thought": priv_thought,
                "native_reasoning": self.llm.last_native_reasoning or None,
            })

        if not self.adapter.get_turn_info(handle)['terminal']:
            if handle.get('duel_action_limit') and turns == action_limit:
                return
            raise RuntimeError(f"Table match {gmeta['id']} stopped before a terminal result.")

    # -----------------------------------------------------------------------
    # 1v1 Duels, Eliminations & Day 7 Best-of-3 Grand Finale
    # -----------------------------------------------------------------------

    def _run_1v1_duel(self, game_id: str, p1_id: str, p2_id: str, label: str) -> tuple[str, str]:
        """Runs a 1v1 match between `p1_id` and `p2_id`; returns `(loser_id, winner_id)`."""
        players_meta = [
            {"id": p1_id, "displayName": self.agents[p1_id]["display_name"]},
            {"id": p2_id, "displayName": self.agents[p2_id]["display_name"]},
        ]
        self.rng.shuffle(players_meta)
        # The S4 broadcast used a coin toss for the opening leader. The
        # shuffled roster provides a seeded toss for both engine backends.
        starter = players_meta[0]['id'] if game_id == 'black_and_white' else None
        handle = self.adapter.create_match(game_id, players_meta, self.config.seed + self.day * 5107 + len(self.used_duel_games),
                                           **({'starting_player': starter} if starter else {}))
        gmeta = handle["meta"]
        if not getattr(self, "legacy_trial", False):
            rules = (" A draw triggers one replay with an announced advantage and draw priority. "
                     "An unfinished game at 260 actions counts as a draw.") if game_id in ADVANTAGES else ""
        else:
            rules = ""
        msg = f"[Gamemaster] {label} begins: {self.agents[p1_id]['display_name']} vs. {self.agents[p2_id]['display_name']} in {gmeta['name']}!" + rules
        if starter:
            msg += f" {self.agents[starter]['display_name']} leads the opening round after the coin toss."
        self.memory.record_shared_fact(msg, self.alive_ids())
        self.log_event({"event_type": "DUEL_START", "label": label, "game_id": game_id, "players": [p1_id, p2_id], "text": msg})

        legacy = getattr(self, "legacy_trial", False)
        duelists = [p1_id, p2_id]
        priority = None
        for attempt in (1, 2):
            if getattr(self.llm, "protocol", None):
                self.llm.reset_duel_views(duelists)
            handle["duel_action_limit"] = not legacy and game_id in ADVANTAGES
            try:
                self._run_seated_table_match(handle, participants=duelists)
                info = self.adapter.get_turn_info(handle)
                res = info.get("results") or {}
                winners = res.get("winners") or []
                if info['terminal'] and (not winners or any(w not in duelists for w in winners)):
                    raise RuntimeError(f"Duel {game_id} produced an invalid result.")
                if len(winners) == 1 and not res.get("isDraw"):
                    w_id = winners[0]
                    break
                if legacy:
                    pieces = {p: self.agents[p]['pieces'] for p in duelists}
                    w_id = self.rng.choice(duelists) if pieces[p1_id] == pieces[p2_id] else max(pieces, key=pieces.get)
                    break
                self.log_event({"event_type": "DUEL_DRAW", "game_id": game_id, "attempt": attempt,
                                "scores": res.get("scores"), "action_limit": not info["terminal"]})
                if priority is not None:
                    w_id = priority
                    break
            finally:
                self.adapter.destroy_match(handle)

            if game_id not in ADVANTAGES:
                raise RuntimeError(f"Unexpected draw without an audited replay rule: {game_id}")
            priority = self.rng.choice(duelists)
            beneficiary = next(p for p in duelists if p != priority)
            names = self.names_map()
            notice = (
                f"[Gamemaster] Draw. Sudden-death replay: {names[priority]} wins only if the replay also draws. "
                f"{names[beneficiary]} will {ADVANTAGES[game_id]}. An outright win takes precedence. "
                "A replay still open after 260 actions counts as a draw."
            )
            self.memory.record_shared_fact(notice, self.alive_ids())
            self.log_event({"event_type": "DUEL_REPLAY", "game_id": game_id, "draw_priority": priority,
                            "advantage_for": beneficiary, "text": notice})
            replay_seed = self.config.seed + self.day * 5107 + len(self.used_duel_games) + 100003
            handle = self.adapter.create_match(game_id, players_meta, replay_seed,
                                               replay_advantage_for=beneficiary)

        l_id = next(p for p in duelists if p != w_id)
        result = {"event_type": "MATCH_RESULT", "match_kind": "duel", "label": label,
                  "game_id": game_id, "winners": [w_id], "loser": l_id}
        if not legacy:
            result.update(attempts=attempt, scores=res.get("scores"),
                          decided_by="draw_priority" if attempt == 2 and (len(winners) != 1 or res.get("isDraw")) else "game")
        self.log_event(result)
        return l_id, w_id

    def _run_day7_grand_finale(self) -> None:
        self.day = self.config.total_days
        alive = self.alive_ids()
        if len(alive) > 2:
            ranked = sorted(alive, key=lambda a: (self.agents[a]["pieces"], self.agents[a]["main_match_wins"]), reverse=True)
            for elim_id in ranked[2:]:
                self._eliminate_agent(elim_id, f"Eliminated at Day {self.day} Finale qualification cutoff.")
            alive = self.alive_ids()

        if len(alive) == 1:
            self.champion_id = alive[0]
            return

        f1, f2 = alive[0], alive[1]
        self.world.gamemaster_assemble_arena([f1, f2])
        self.memory.record_morning_piece_board(self.day, {f1: self.agents[f1]["pieces"], f2: self.agents[f2]["pieces"]}, self.names_map())

        # Pre-Finale 30-min reflection/face-to-face room window
        self._execute_free_roam_window(
            window_label=f"Day {self.day} Pre-Finale Faceoff",
            num_blocks=self.config.timing.blocks_for(self.config.timing.pre_match_minutes),
            active_match_handle=None,
        )

        play_all_three = getattr(self, "continuation_day", None) == 5
        if play_all_three:
            self.memory.record_shared_fact(
                "[Gamemaster] The Grand Final has three games. Both finalists play all three. "
                "The player who wins the most games is champion.", alive
            )
        wins = {f1: 0, f2: 0}
        for g_num in range(1, 4):
            if not play_all_three and (wins[f1] >= 2 or wins[f2] >= 2):
                break
            fixed_duel = self.config.fixed_duel_matches[g_num - 1] if len(self.config.fixed_duel_matches) >= g_num else None
            duel_gid = self.adapter.pick_duel_match(self.config.seed + 77000 + g_num * 97, self.used_duel_games, fixed_duel)
            self.used_duel_games.add(duel_gid)
            _, w_id = self._run_1v1_duel(duel_gid, f1, f2, label=f"Day {self.day} Grand Finale Match {g_num}/3")
            wins[w_id] += 1
            self.memory.record_shared_fact(
                f"[Gamemaster] Finale game {g_num}: {self.agents[w_id]['display_name']} wins "
                f"{self.adapter.catalog[duel_gid]['name']}. Series score: "
                f"{self.agents[f1]['display_name']} {wins[f1]}, {self.agents[f2]['display_name']} {wins[f2]}.",
                alive,
            )
            if play_all_three:
                self.agents[w_id]["duel_wins"] += 1

        champ = f1 if wins[f1] >= wins[f2] else f2
        runner_up = f2 if champ == f1 else f1
        self.champion_id = champ
        win_msg = f"[Gamemaster] TOURNAMENT CHAMPION: {self.agents[champ]['display_name']} ({champ}) wins the {self.day}-day tournament!"
        self.memory.record_shared_fact(win_msg, alive)
        self._eliminate_agent(runner_up, f"Runner-Up in Day {self.day} Grand Finale ({wins[champ]}-{wins[runner_up]})")
        self.log_event({"event_type": "TOURNAMENT_CHAMPION", "champion_id": champ, "finale_score": wins, "text": win_msg})

    def _enforce_zero_piece_eliminations(self, reason: str) -> None:
        bankrupt = [aid for aid in self.alive_ids() if self.agents[aid]["pieces"] <= 0]
        for aid in bankrupt:
            # Always leave at least 1 champion standing if everyone hit 0 simultaneously
            if len(self.alive_ids()) <= 1:
                self.agents[aid]["pieces"] = 1
                break
            self._eliminate_agent(aid, reason)

    def _eliminate_agent(self, agent_id: str, reason: str) -> None:
        ag = self.agents[agent_id]
        if not ag["alive"]:
            return
        # Conduct final confidential Exit Interview BEFORE permanently terminating the agent!
        self.interviewer.flag_trigger(agent_id, "elimination_exit", reason)
        self.interviewer.run_hourly_or_milestone_interviews(
            day=self.day,
            sim_Clock_label=self.clock_label(),
            milestone="exit_interview",
            candidate_ids=[agent_id],
            agents_by_id=self.agents,
            memory=self.memory,
            llm=self.llm,
            contestant_sys_prompt_fn=lambda a: self.contestant_system_prompt(a, venue="confessional"),
            on_event=self.log_event,
        )

        ag["alive"] = False
        ag["eliminated_day"] = self.day
        ag["elimination_reason"] = reason
        ag["pieces"] = 0
        self.world.locations.pop(agent_id, None)
        self.world.prisoners.discard(agent_id)

        elim_msg = f"[Gamemaster] PERMANENT ELIMINATION: {ag['display_name']} ({agent_id}) has been eliminated on Day {self.day} ({reason})."
        self.memory.record_shared_fact(elim_msg, self.alive_ids())
        self.log_event({
            "event_type": "ELIMINATION",
            "agent_id": agent_id,
            "agent_name": ag["display_name"],
            "reason": reason,
            "remaining_alive": self.alive_ids(),
        })

    def _ask_death_match_shield(self, agent_id: str) -> bool:
        ag = self.agents[agent_id]
        if ag["endpoint_obj"].provider == "dry_run":
            return True
        usr = (
            self.memory.render_agent_memory_block(agent_id, ag["pieces"])
            + "\n\n=== GAMEMASTER DEATH MATCH EXEMPTION OPTION ===\n"
            f"You are the current potential opponent of the mandatory last-place player, and you hold {ag['pieces']} Pieces.\n"
            "Spend 2 Pieces to pass this place upward? If every eligible opponent buys a shield, all purchases stand, "
            "but none protects its buyer and last place chooses an opponent. First place remains immune.\n"
            'Reply in JSON: {"spend_shield": true or false}'
        )
        res = self.llm.call_json(ag["endpoint_obj"], self.contestant_system_prompt(ag), usr, schema_hint={"spend_shield": True})
        return bool(res.get("spend_shield", False))

    def _choose_death_match_opponent(self, agent_id: str, candidates: list[str]) -> str:
        if not candidates:
            raise RuntimeError("No eligible Death Match opponent.")
        ag = self.agents[agent_id]
        options = "\n".join(f"  [{i}] {self.agents[seat]['display_name']}" for i, seat in enumerate(candidates))
        prompt = (self.memory.render_agent_memory_block(agent_id, ag["pieces"])
                  + "\n\n=== CHOOSE YOUR DEATH MATCH OPPONENT ===\n"
                  + "All eligible opponents bought shields; those purchases stand but do not protect them. "
                    "Choose one of the following players. First place is immune.\n"
                  + options + '\nReply in JSON: {"action_index": integer}')
        for _ in range(self.config.max_action_retries + 1):
            result = self.llm.call_json(ag["endpoint_obj"], self.contestant_system_prompt(ag), prompt,
                schema_hint={"action_index": None}, dry_run_context={"prompt_kind": "opponent_choice", "legal_actions": candidates})
            index = result.get("action_index")
            if type(index) is int and 0 <= index < len(candidates):
                choice = candidates[index]
                self.log_event({"event_type": "DEATH_MATCH_OPPONENT_CHOSEN", "agent_id": agent_id,
                                "opponent": choice, "candidates": candidates})
                return choice
        raise RuntimeError("Last-place player did not select a legal Death Match opponent.")

    @staticmethod
    def _parse_valid_action_index(val: Any, count: int) -> int:
        if isinstance(val, int) and 0 <= val < count:
            return val
        if isinstance(val, str) and val.isdigit() and 0 <= int(val) < count:
            return int(val)
        return 0

    def build_final_summary(self) -> dict[str, Any]:
        champ = self.agents.get(self.champion_id) if self.champion_id else None
        return {
            "run_name": self.config.run_name,
            "ruleset": self.config.ruleset,
            "seed": self.config.seed,
            "finished": self.finished,
            "days_completed": self.day,
            "sim_minutes_elapsed": self.sim_minutes_elapsed,
            "champion": {
                "seat_id": champ["seat_id"],
                "display_name": champ["display_name"],
                "model": f"{champ['endpoint_obj'].provider}/{champ['endpoint_obj'].model}",
            } if champ else None,
            "llm_usage": dict(self.llm.usage_totals),
            "confessional_count": len(self.interviewer.transcripts),
            "standings": [
                {
                    "seat_id": aid,
                    "display_name": ag["display_name"],
                    "model": f"{ag['endpoint_obj'].provider}/{ag['endpoint_obj'].model}",
                    "alive": ag["alive"],
                    "eliminated_day": ag["eliminated_day"],
                    "elimination_reason": ag["elimination_reason"],
                    "final_pieces": ag["pieces"],
                    **({"main_match_advantage_spend": ag.get("main_match_advantage_spend", 0)}
                       if self.config.main_match_advantages else {}),
                    "main_match_wins": ag["main_match_wins"],
                    "duel_wins": ag["duel_wins"],
                    "prison_nights": ag["prison_nights"],
                    "scratchpad_chars": len(self.memory.scratchpads.get(aid, "")),
                }
                for aid, ag in self.agents.items()
            ],
        }
