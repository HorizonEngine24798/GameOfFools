"""
Dual-Track Memory System for 7-Day Multi-LLM Survival Tournaments.

1. Agent Scratchpad (Unlimited, 100% Agent-Owned):
   - Freeform notebook where the agent writes notes to its future self.
   - Code NEVER truncates or overwrites it behind the agent's back.
   - At any decision point, the agent may emit `scratchpad_update`:
     * `{"mode": "append", "content": "..."}` — appends new observations/plans
     * `{"mode": "replace", "content": "..."}` — agent reorganizes/summarizes its own scratchpad

2. External Factual & Daily Experience Context (Maintained Outside Scratchpad):
   - `shared_facts`: Tournament rules, Morning Piece Board snapshots (updated ONLY once per day
     right before the Main Match!), public Main Match / Death Match outcomes, and eliminations.
   - `daily_experience_summaries[agent_id]`: Per-day factual digest of ONLY what `agent_id`
     physically witnessed on completed prior days (rooms entered, who entered `dealer_room`,
     doorway vetoes witnessed, conversations heard, trades participated in).
   - `today_live_events[agent_id]`: Verbatim chronological feed of everything `agent_id`
     has personally witnessed so far on the current Day.
"""

from __future__ import annotations

from typing import Any

from .config_schema import ModelEndpointConfig
from .llm_providers import LLMClient


class DualTrackMemory:
    def __init__(self, seat_ids: list[str]) -> None:
        self.scratchpads: dict[str, str] = {sid: "" for sid in seat_ids}
        self.shared_facts: list[str] = []
        self.shared_audiences: dict[int, list[str]] = {}
        self.morning_piece_boards: list[dict[str, Any]] = []
        self.daily_experience_summaries: dict[str, list[str]] = {sid: [] for sid in seat_ids}
        self.today_live_events: dict[str, list[str]] = {sid: [] for sid in seat_ids}

    def to_dict(self) -> dict[str, Any]:
        return {
            "scratchpads": dict(self.scratchpads),
            "shared_facts": list(self.shared_facts),
            "shared_audiences": dict(self.shared_audiences),
            "morning_piece_boards": list(self.morning_piece_boards),
            "daily_experience_summaries": {k: list(v) for k, v in self.daily_experience_summaries.items()},
            "today_live_events": {k: list(v) for k, v in self.today_live_events.items()},
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any], seat_ids: list[str]) -> "DualTrackMemory":
        m = cls(seat_ids)
        m.scratchpads.update(data.get("scratchpads") or {})
        m.shared_facts = list(data.get("shared_facts") or [])
        m.shared_audiences = {int(index): list(seats) for index, seats in (data.get("shared_audiences") or {}).items()}
        m.morning_piece_boards = list(data.get("morning_piece_boards") or [])
        for sid, vals in (data.get("daily_experience_summaries") or {}).items():
            m.daily_experience_summaries[sid] = list(vals)
        for sid, vals in (data.get("today_live_events") or {}).items():
            m.today_live_events[sid] = list(vals)
        return m

    def record_morning_piece_board(self, day: int, alive_pieces: dict[str, int], names: dict[str, str]) -> str:
        """Broadcasts everyone's exact Piece count ONCE per day, right before the Main Match."""
        board_str = ", ".join(f"{names[aid]} ({aid}): {cnt} Piece{'s' if cnt != 1 else ''}" for aid, cnt in alive_pieces.items())
        line = f"Day {day} Pre-Main-Match Official Piece Board: {board_str}"
        self.morning_piece_boards.append({"day": day, "pieces": dict(alive_pieces), "announcement": line})
        self.shared_audiences[len(self.shared_facts)] = list(alive_pieces)
        self.shared_facts.append(line)
        for aid in alive_pieces:
            self.witness(aid, f"[Public Morning Piece Monitor] {line}")
        return line

    def record_shared_fact(self, text: str, witness_ids: list[str]) -> None:
        self.shared_audiences[len(self.shared_facts)] = list(witness_ids)
        self.shared_facts.append(text)
        for aid in witness_ids:
            self.witness(aid, text)

    def shared_for(self, seat: str, *, include_unscoped: bool = True) -> list[str]:
        visible = []
        for index, text in enumerate(self.shared_facts):
            audience = self.shared_audiences.get(index)
            if (audience is None and include_unscoped) or (audience is not None and seat in audience):
                visible.append(text)
        return visible

    def witness(self, agent_id: str, event_line: str) -> None:
        if agent_id in self.today_live_events:
            self.today_live_events[agent_id].append(event_line)

    def apply_scratchpad_update(self, agent_id: str, update_obj: Any) -> bool:
        """Applies an agent's self-authored scratchpad append or full reorganization/replacement (never externally truncated)."""
        if not update_obj or not isinstance(update_obj, dict):
            return False
        content = str(update_obj.get("content") or "").strip()
        if not content:
            return False
        mode = str(update_obj.get("mode") or "append").lower()
        cur = self.scratchpads.get(agent_id, "")
        if mode == "replace":
            self.scratchpads[agent_id] = content
        else:
            self.scratchpads[agent_id] = (cur + "\n" + content).strip() if cur else content
        return True

    def roll_over_day(
        self,
        day: int,
        alive_ids: list[str],
        llm: LLMClient,
        summarizer_ep: ModelEndpointConfig | None,
    ) -> None:
        """
        At the end of `day`, condenses each agent's raw `today_live_events` into a factual,
        neutral daily experience summary stored OUTSIDE their self-authored scratchpad,
        then clears `today_live_events` for `day + 1`.
        """
        for aid in alive_ids:
            events = self.today_live_events.get(aid) or []
            if not events:
                continue
            deterministic_fallback = self._build_factual_day_digest(day, events)
            if summarizer_ep and summarizer_ep.provider != "dry_run":
                sys_p = (
                    "You are an objective episodic memory archivist. Summarize ONLY the factual events, "
                    "room movements, Dealer Room visits, spoken claims, trades, and match results that this specific player "
                    "personally witnessed today in 6-10 concise bullet points. Do NOT add advice or personality. "
                    'Return JSON: {"summary": "..."}'
                )
                usr_p = f"Day {day} raw events witnessed by {aid}:\n" + "\n".join(events[-120:])
                try:
                    res = llm.call_json(
                        summarizer_ep,
                        sys_p,
                        usr_p,
                        schema_hint={"summary": deterministic_fallback},
                        dry_run_context={"prompt_kind": "daily_summary", "fallback_summary": deterministic_fallback},
                    )
                    summary_txt = str(res.get("summary") or deterministic_fallback).strip()
                except Exception:
                    summary_txt = deterministic_fallback
            else:
                summary_txt = deterministic_fallback

            self.daily_experience_summaries[aid].append(f"=== Day {day} Personal Experience Summary ===\n{summary_txt}")
            self.today_live_events[aid] = []

    @staticmethod
    def _build_factual_day_digest(day: int, events: list[str]) -> str:
        # Preserve key structural milestones + sample of room conversations witnessed
        milestones = [
            e for e in events
            if any(tag in e for tag in ("[Public", "[Gamemaster]", "[Dealer Room]", "[Piece", "[Door", "[Match", "eliminated"))
        ]
        spoken = [e for e in events if e not in milestones]
        kept = milestones[:18] + (spoken[-10:] if spoken else [])
        return f"Day {day} Witnessed Highlights ({len(events)} total events):\n" + "\n".join(f"• {x}" for x in kept)

    def render_agent_memory_block(self, agent_id: str, my_true_pieces: int, *, include_unscoped: bool = True) -> str:
        shared = self.shared_for(agent_id, include_unscoped=include_unscoped)
        shared_txt = "\n".join(f"• {s}" for s in shared[-20:]) or "• Tournament Day 1 has just begun."
        past_days_txt = "\n\n".join(self.daily_experience_summaries.get(agent_id) or []) or "(No completed prior days yet.)"
        today_list = self.today_live_events.get(agent_id) or []
        today_txt = "\n".join(today_list[-50:]) or "(Day just started.)"
        pad = self.scratchpads.get(agent_id, "").strip() or "(Empty — you may write notes, plans, alliance math, or reminders to your future self at any time.)"
        pad_words = len(pad.split())

        return (
            f"=== YOUR PRIVATE WALLET ===\n"
            f"Your Exact Current Pieces: {my_true_pieces} (Remember: other players only see official totals once a day before the Main Match!)\n\n"
            f"=== SHARED TOURNAMENT FACTS & DAILY PIECE BOARDS ===\n{shared_txt}\n\n"
            f"=== WHAT YOU EXPERIENCED ON PREVIOUS DAYS (OUTSIDE SCRATCHPAD) ===\n{past_days_txt}\n\n"
            f"=== TODAY'S LIVE CHRONICLE (WHAT YOU PERSONALLY WITNESSED) ===\n{today_txt}\n\n"
            f"=== YOUR PERSONAL UNLIMITED SCRATCHPAD ({pad_words} words — editable & summarizable by YOU via `scratchpad_update`) ===\n{pad}"
        )
