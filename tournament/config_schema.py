"""
Declarative configuration schema and defaults for 7-Day Survival Tournaments.

Supports two core experimental rulesets:
  1. `devils_plan_s1` (Default):
     - 7-Day / 6-Night week (Days 1-6: 1 Competitive Main Match + Overnight 2-Person Prison; Day 7: Best-of-3 1v1 Finale).
     - Elimination occurs ONLY when a player's Piece count hits 0 (plus Day 6 end-of-day cutoff to Top 2 Piece-holders for Day 7 Finale).
     - Tests emergent welfare coalitions ("ORBIT" phenomenon) vs. individualist coups.
  2. `guaranteed_kill` (Comparison Baseline):
     - Same 7-Day spatial & social structure, except 1 player is guaranteed eliminated every day (Days 1-6) via a 1v1 Death Match between the Main Match bottom finishers.
     - Highest score receives immunity; lowest score must fight. Other candidates may spend 2 Pieces to pass the second place upward.
     - If every eligible opponent buys a shield, purchases stand but shields do not protect buyers; last place chooses an opponent other than first place.
     - Pieces never cause 0-Piece bankruptcy death; they grant tiebreak/shield leverage and bargaining currency.
"""

from __future__ import annotations

import json
import random
import re
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Any


VALID_RULESETS = {"devils_plan_s1", "guaranteed_kill"}
VALID_PROVIDERS = {"openai", "anthropic", "gemini", "openrouter", "ollama", "custom_openai", "dry_run", "codex_subagent"}

# Neutral, personality-free contestant handle pools across 3 styles:
#   1. Diverse multicultural given names
#   2. Crisp two-letter initials
#   3. Survival-broadcast stage names & symbol handles
MULTICULTURAL_GIVEN_NAMES: tuple[str, ...] = (
    "Minjun", "Sora", "Tariq", "Nadia", "Mateo", "Priya", "Kofi", "Elena",
    "Kenji", "Amara", "Lukas", "Layla", "Hugo", "Mei", "Rafael", "Ananya",
    "Youssef", "Freja", "Rohan", "Chiara", "Tunde", "Linh", "Noah", "Zuri",
)

INITIAL_HANDLES: tuple[str, ...] = (
    "J.K.", "A.R.", "M.C.", "T.S.", "D.V.", "K.H.", "R.N.", "S.L.", "E.B.", "N.P.",
)

STAGE_AND_SYMBOL_HANDLES: tuple[str, ...] = (
    "7High", "Vega", "Sol", "Zero", "Echo", "Nova", "Onyx", "Delta",
    "Miro", "K-9", "Λ-7", "☆Star", "9ine", "Q-2",
)


def assign_contestant_names(count: int, seed: int) -> list[str]:
    """
    Deterministically samples `count` unique contestant names mixing multicultural given names,
    initials, and symbol/stage handles, then shuffles them across seat indices so seat order
    never correlates with name style or nationality.
    """
    rng = random.Random(seed + 4049)
    n_stage = max(1, round(count * 0.25))
    n_init = max(1, round(count * 0.25))
    n_given = max(1, count - n_stage - n_init)

    picked = (
        rng.sample(MULTICULTURAL_GIVEN_NAMES, min(n_given, len(MULTICULTURAL_GIVEN_NAMES)))
        + rng.sample(INITIAL_HANDLES, min(n_init, len(INITIAL_HANDLES)))
        + rng.sample(STAGE_AND_SYMBOL_HANDLES, min(n_stage, len(STAGE_AND_SYMBOL_HANDLES)))
    )
    if len(picked) < count:
        leftover = [
            nm for nm in (*MULTICULTURAL_GIVEN_NAMES, *INITIAL_HANDLES, *STAGE_AND_SYMBOL_HANDLES)
            if nm not in picked
        ]
        picked.extend(rng.sample(leftover, min(count - len(picked), len(leftover))))
    picked = picked[:count]
    rng.shuffle(picked)
    return picked


def _is_placeholder_player_name(name: str | None) -> bool:
    if not name:
        return True
    s = name.strip()
    if not s or s.lower() in ("auto", "random"):
        return True
    return bool(re.match(r"^player\s*\d+$", s, flags=re.IGNORECASE))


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
    randomize_names: bool = True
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
    # Opt-in for new runs; older snapshots retain their original selection policy.
    require_broadcast_ready: bool = False
    main_match_advantages: bool = False
    max_action_retries: int = 2

    def validate(self) -> None:
        if not isinstance(self.require_broadcast_ready, bool):
            raise ValueError("require_broadcast_ready must be a boolean")
        if not isinstance(self.main_match_advantages, bool):
            raise ValueError("main_match_advantages must be a boolean")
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
        seed_val = int(raw.get("seed", 20261226))
        randomize_names = bool(raw.get("randomize_names", True))
        raw_seats = raw.get("seats") or []
        generated_names = assign_contestant_names(max(1, len(raw_seats)), seed_val)

        seats = []
        used_names: set[str] = set()
        for idx, s in enumerate(raw_seats):
            ep_raw = s.get("endpoint") or {
                k: s[k]
                for k in ("provider", "model", "api_key", "api_key_env", "base_url", "temperature", "max_tokens")
                if k in s
            }
            ep = ModelEndpointConfig(**ep_raw)
            provided_name = s.get("display_name")
            if randomize_names and _is_placeholder_player_name(provided_name):
                cand = generated_names[idx]
            else:
                cand = str(provided_name or generated_names[idx]).strip()
            if cand in used_names:
                cand = f"{cand}-{idx + 1}"
            used_names.add(cand)
            seats.append(
                SeatConfig(
                    seat_id=s.get("seat_id") or f"p{idx + 1}",
                    display_name=cand,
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
            seed=seed_val,
            total_days=int(raw.get("total_days", 7)),
            starting_pieces=int(raw.get("starting_pieces", 3)),
            prison_size=int(raw.get("prison_size", 2)),
            randomize_names=randomize_names,
            seats=seats,
            interviewer_endpoint=iv_ep,
            summarizer_endpoint=sum_ep,
            timing=timing,
            fixed_main_matches=dict(raw.get("fixed_main_matches") or {}),
            fixed_duel_matches=list(raw.get("fixed_duel_matches") or []),
            require_broadcast_ready=raw.get("require_broadcast_ready", False),
            main_match_advantages=raw.get("main_match_advantages", False),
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
    seed_val = 202612
    names = assign_contestant_names(num_players, seed_val)
    ep = ModelEndpointConfig(provider="dry_run", model="dry-run-strategic-v2", api_key_env="")
    seats = [
        SeatConfig(seat_id=f"p{i + 1}", display_name=names[i], endpoint=ep)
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
