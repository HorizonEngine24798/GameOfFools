"""
Declarative configuration schema and defaults for 7-Day Survival Tournaments.

Supports two core experimental rulesets:
  1. `devils_plan_s1` (Default):
     - 7-Day / 6-Night week (Days 1-6: 1 Competitive Main Match + Overnight 2-Person Prison; Day 7: Best-of-3 1v1 Finale).
     - Elimination occurs ONLY when a player's Piece count hits 0 (plus Day 6 end-of-day cutoff to Top 2 Piece-holders for Day 7 Finale).
     - Tests emergent welfare coalitions ("ORBIT" phenomenon) vs. individualist coups.
  2. `guaranteed_kill` (Comparison Baseline):
     - Same 7-Day spatial & social structure, except 1 player is guaranteed eliminated every day (Days 1-6) via a 1v1 Death Match between the Main Match bottom finishers.
     - Pieces never cause 0-Piece bankruptcy death; instead Pieces grant in-game tiebreak/shield leverage and bargaining currency.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Any


VALID_RULESETS = {"devils_plan_s1", "guaranteed_kill"}
VALID_PROVIDERS = {"openai", "anthropic", "gemini", "openrouter", "ollama", "custom_openai", "dry_run"}


@dataclass
class ModelEndpointConfig:
    provider: str = "openai"
    model: str = "gpt-4o"
    api_key: str = ""
    api_key_env: str = "OPENAI_API_KEY"
    base_url: str = ""
    temperature: float = 0.7
    max_tokens: int = 1200


@dataclass
class SeatConfig:
    seat_id: str
    display_name: str
    endpoint: ModelEndpointConfig


@dataclass
class TimingConfig:
    block_minutes: int = 5
    room_turn_budget: int = 10
    pre_match_minutes: int = 30        # 6 x 5-min blocks
    between_rounds_minutes: int = 30   # 6 x 5-min blocks
    post_match_minutes: int = 30       # 6 x 5-min blocks
    night_morning_minutes: int = 30    # 6 x 5-min blocks (Living Quarters vs 2-Person Prison)
    interviewer_nudge_interval_minutes: int = 60  # Every 1 hour of game time (12 blocks)

    def blocks_for(self, minutes: int) -> int:
        return max(1, minutes // max(1, self.block_minutes))


@dataclass
class TournamentConfig:
    run_name: str = "devils_plan_s1_week"
    ruleset: str = "devils_plan_s1"  # 'devils_plan_s1' | 'guaranteed_kill'
    seed: int = 20261226
    total_days: int = 7
    starting_pieces: int = 3
    prison_size: int = 2
    seats: list[SeatConfig] = field(default_factory=list)
    interviewer_endpoint: ModelEndpointConfig = field(
        default_factory=lambda: ModelEndpointConfig(
            provider="openai",
            model="gpt-4o",
            api_key_env="OPENAI_API_KEY",
            temperature=0.6,
            max_tokens=800,
        )
    )
    summarizer_endpoint: ModelEndpointConfig | None = None
    timing: TimingConfig = field(default_factory=TimingConfig)
    # Optional explicit day->game_id overrides; otherwise semi-randomized by seed & alive count
    fixed_main_matches: dict[str, str] = field(default_factory=dict)
    fixed_duel_matches: list[str] = field(default_factory=list)
    max_action_retries: int = 2

    def validate(self) -> None:
        if self.ruleset not in VALID_RULESETS:
            raise ValueError(f"Invalid ruleset '{self.ruleset}'. Expected one of {sorted(VALID_RULESETS)}")
        if len(self.seats) < 4 or len(self.seats) > 16:
            raise ValueError(f"Tournament requires between 4 and 16 seats (got {len(self.seats)})")
        seen_ids = set()
        for s in self.seats:
            if s.seat_id in seen_ids:
                raise ValueError(f"Duplicate seat_id: {s.seat_id}")
            seen_ids.add(s.seat_id)
            if s.endpoint.provider not in VALID_PROVIDERS:
                raise ValueError(f"Seat {s.seat_id} has unsupported provider '{s.endpoint.provider}'")
        if self.interviewer_endpoint.provider not in VALID_PROVIDERS:
            raise ValueError(f"Interviewer has unsupported provider '{self.interviewer_endpoint.provider}'")

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, raw: dict[str, Any]) -> "TournamentConfig":
        seats = []
        for idx, s in enumerate(raw.get("seats") or []):
            ep_raw = s.get("endpoint") or {
                k: s[k]
                for k in ("provider", "model", "api_key", "api_key_env", "base_url", "temperature", "max_tokens")
                if k in s
            }
            ep = ModelEndpointConfig(**ep_raw)
            seats.append(
                SeatConfig(
                    seat_id=s.get("seat_id") or f"p{idx + 1}",
                    display_name=s.get("display_name") or f"Player {idx + 1}",
                    endpoint=ep,
                )
            )

        iv_raw = raw.get("interviewer_endpoint")
        iv_ep = ModelEndpointConfig(**iv_raw) if isinstance(iv_raw, dict) else (
            seats[0].endpoint if seats else ModelEndpointConfig()
        )
        sum_raw = raw.get("summarizer_endpoint")
        sum_ep = ModelEndpointConfig(**sum_raw) if isinstance(sum_raw, dict) else None
        tim_raw = raw.get("timing") or {}
        timing = TimingConfig(**tim_raw)

        cfg = cls(
            run_name=str(raw.get("run_name") or "devils_plan_s1_week"),
            ruleset=str(raw.get("ruleset") or "devils_plan_s1"),
            seed=int(raw.get("seed", 20261226)),
            total_days=int(raw.get("total_days", 7)),
            starting_pieces=int(raw.get("starting_pieces", 3)),
            prison_size=int(raw.get("prison_size", 2)),
            seats=seats,
            interviewer_endpoint=iv_ep,
            summarizer_endpoint=sum_ep,
            timing=timing,
            fixed_main_matches=dict(raw.get("fixed_main_matches") or {}),
            fixed_duel_matches=list(raw.get("fixed_duel_matches") or []),
            max_action_retries=int(raw.get("max_action_retries", 2)),
        )
        cfg.validate()
        return cfg

    @classmethod
    def load(cls, path: str | Path) -> "TournamentConfig":
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        return cls.from_dict(data)


def make_dry_run_config(ruleset: str = "devils_plan_s1", num_players: int = 6, fast_blocks: bool = True) -> TournamentConfig:
    """Creates a zero-API-key deterministic test configuration for CI / verification."""
    ep = ModelEndpointConfig(provider="dry_run", model="dry-run-strategic-v2", api_key_env="")
    seats = [
        SeatConfig(seat_id=f"p{i + 1}", display_name=f"Player {i + 1}", endpoint=ep)
        for i in range(num_players)
    ]
    timing = TimingConfig(
        block_minutes=5,
        room_turn_budget=4 if fast_blocks else 10,
        pre_match_minutes=10 if fast_blocks else 30,
        between_rounds_minutes=10 if fast_blocks else 30,
        post_match_minutes=10 if fast_blocks else 30,
        night_morning_minutes=10 if fast_blocks else 30,
        interviewer_nudge_interval_minutes=20 if fast_blocks else 60,
    )
    return TournamentConfig(
        run_name=f"dryrun_{ruleset}",
        ruleset=ruleset,
        seed=202612,
        total_days=7,
        starting_pieces=3,
        prison_size=2,
        seats=seats,
        interviewer_endpoint=ep,
        summarizer_endpoint=ep,
        timing=timing,
    )
