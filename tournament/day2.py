"""Prepare and check a single-day continuation of a completed Codex episode."""

from __future__ import annotations

import hashlib
import json
import secrets
import shutil
import tempfile
from pathlib import Path

from .broadcast_readiness import APPROVED_DEATH_MATCHES
from .codex_trial import MODEL, Relay, read_json, write_json
from .config_schema import TournamentConfig
from .engine_adapter import GameEngineAdapter


# Day -> (starting survivors, Main Match, Death Match or finale games)
SCHEDULE = {
    3: (6, "minus_auction", ("black_and_white", "black_and_white_2")),
    4: (4, "minus_auction", ("black_and_white", "black_and_white_2")),
    5: (2, None, ("black_and_white", "black_and_white_2", "monorail")),
}


def prepare_day2(source: Path, destination: Path, main_game: str, death_game: str) -> None:
    prepare_next(source, destination, 2, main_game=main_game, death_game=death_game)


def prepare_next(source: Path, destination: Path, day: int, *,
                 main_game: str = "minus_auction", death_game: str = "black_and_white") -> None:
    count, game, duels = (7, main_game, (death_game,)) if day == 2 else SCHEDULE[day]
    if destination.exists():
        raise ValueError("Use a new continuation directory.")
    source_state = read_json(source / "relay.json", {})
    if source_state.get("phase") != "finished":
        raise ValueError(f"Day {day - 1} must finish before preparing Day {day}.")
    files = {name: (source / name).read_bytes() for name in (
        "checkpoint.json", "config.json", "summary.json", "decisions.jsonl", "trial-protocol.json"
    )}
    if day > 2:
        for name in ("day1-decisions.jsonl", "prior-decisions.jsonl"):
            if (source / name).is_file():
                files[name] = (source / name).read_bytes()
        if not any(name in files for name in ("day1-decisions.jsonl", "prior-decisions.jsonl")):
            raise ValueError("Source continuation is missing its earlier decision archive.")
    history = b"".join(files.get(name, b"") for name in
                       ("day1-decisions.jsonl", "prior-decisions.jsonl", "decisions.jsonl"))
    checkpoint = json.loads(files["checkpoint.json"])
    summary = json.loads(files["summary.json"])
    if (checkpoint["day"], checkpoint["subphase_idx"], checkpoint["finished"]) != (day - 1, 5, True):
        raise ValueError(f"Expected a completed Day {day - 1} episode checkpoint.")
    if summary["days_completed"] != day - 1 or not summary["finished"]:
        raise ValueError(f"Expected a completed Day {day - 1} episode summary.")
    config = TournamentConfig.from_dict(json.loads(files["config.json"]))
    seats = {seat.seat_id: seat for seat in config.seats}
    standings = {row["seat_id"]: row for row in summary["standings"]}
    agents = checkpoint["agents"]
    if (len(seats) != 8 or seats.keys() != agents.keys() or seats.keys() != standings.keys()
            or config.ruleset != "guaranteed_kill"
            or any(seat.endpoint.provider != "codex_subagent" or seat.endpoint.model != MODEL for seat in seats.values())):
        raise ValueError("Source doesn't match the eight-seat Codex episode format.")
    for seat, agent in agents.items():
        row = standings[seat]
        if (agent["alive"], agent["pieces"], agent["display_name"], agent["eliminated_day"]) != (
            row["alive"], row["final_pieces"], seats[seat].display_name, row["eliminated_day"]
        ) or row["display_name"] != seats[seat].display_name or agent["endpoint"] != vars(seats[seat].endpoint):
            raise ValueError(f"Source checkpoint disagrees with summary or configuration for {seat}.")
    survivors = [seat for seat in seats if agents[seat]["alive"]]
    if len(survivors) != count:
        raise ValueError(f"Expected {count} survivors for Day {day}.")

    requests, applied = set(), set()
    for line in history.splitlines():
        event = json.loads(line)
        status = event.get("status")
        if status in {"requested", "applied_to_referee"}:
            key = (int(event["turn_id"]), event["seat"])
            (requests if status == "requested" else applied).add(key)
    if not applied or requests != applied or sorted(turn for turn, _ in applied) != list(range(1, len(applied) + 1)):
        raise ValueError("Source decisions are incomplete or ambiguous.")

    config.seed += 200_003
    config.fixed_main_matches = {str(day): game} if game else {}
    config.fixed_duel_matches = list(duels)
    config.require_broadcast_ready = True
    # Skip the overnight interaction window. Keep the original game clock and
    # archive each survivor's prior-day witnessed events at the first turn.
    checkpoint.update(day=day, subphase_idx=0, finished=False, champion_id=None,
                      today_main_game_id=None, today_ranking=[], llm_usage={})
    destination.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=".continuation-", dir=destination.parent))
    try:
        write_json(staging / "config.json", config.to_dict())
        write_json(staging / "day2-baseline.json", checkpoint)
        write_json(staging / "day2.json", {
            "day": day,
            "turn_offset": len(applied), "survivors": survivors,
            "source": str(source.resolve()), "source_sha256": {
                name: hashlib.sha256(data).hexdigest() for name, data in files.items()
            },
        })
        write_json(staging / "trial-protocol.json", {
            "version": 4 if day >= 3 else 3,
            "context_tokens": json.loads(files["trial-protocol.json"])["context_tokens"],
        })
        write_json(staging / "seat-access.local.json", {seat: secrets.token_urlsafe(24) for seat in survivors})
        write_json(staging / "relay.json", {"phase": "prepared", "joined": [],
                                           "eliminated": sorted(seats.keys() - set(survivors))})
        historic = staging / ("day1-decisions.jsonl" if day == 2 else "prior-decisions.jsonl")
        historic.touch(mode=0o600)
        historic.write_bytes(history)
        staging.rename(destination)
    finally:
        if staging.exists():
            shutil.rmtree(staging)


def check_games(config: TournamentConfig, adapter: GameEngineAdapter, baseline: dict) -> list[str]:
    count = sum(agent["alive"] for agent in baseline["agents"].values())
    blockers = []
    day = baseline["day"]
    if day < 5:
        fixed = config.fixed_main_matches[str(day)]
        used = set(baseline["used_main_games"])
        if day > 2:
            used.discard(fixed)  # Explicitly scheduled repeat.
        try:
            adapter.pick_main_match(count, config.seed + day * 701, used,
                                    fixed, day=day, total_days=config.total_days,
                                    ruleset=config.ruleset, require_broadcast_ready=True)
        except ValueError as exc:
            blockers.append(str(exc))
    for duel in config.fixed_duel_matches:
        meta = adapter.catalog.get(duel)
        if (not meta or not meta["min_players"] <= 2 <= meta["max_players"]
                or (duel, meta["backend"]) not in APPROVED_DEATH_MATCHES):
            blockers.append(f"Duel '{duel}' has no verified rules for the active engine.")
    return blockers


def preflight(directory: Path) -> dict:
    relay = Relay(directory)
    config = TournamentConfig.load(directory / "config.json")
    baseline = relay.read("day2-baseline")
    details = relay.read("day2")
    adapter = GameEngineAdapter()
    try:
        with relay.locked():
            state = relay.read("relay")
        blockers = check_games(config, adapter, baseline)
        waiting = sorted(set(details["survivors"]) - set(state["joined"]))
        return {"day": baseline["day"], "phase": state["phase"], "survivors": details["survivors"],
                "waiting_to_join": waiting, "game_blockers": blockers,
                "ready": not blockers and not waiting and state["phase"] == "prepared"}
    finally:
        adapter.close()
