"""Extract a portable metrics replay from recorded experiment results."""

import argparse
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
from tempfile import NamedTemporaryFile

SCHEMA = "gameoffools.replay.v1"
DEFAULT_SOURCES = Path(__file__).resolve().parents[1] / "results" / "experiments.json"
REPLAY_ID = re.compile(r"[a-z0-9_-]+(?:/[a-z0-9_-]+)*")
LEGAL_RANGE = re.compile(r"^Legal Moves \(choose `action_index` 0\.\.(\d+)\):", re.MULTILINE)
# Copy only referee fields needed to interpret gameplay. Free-form player
# submissions, prompts, tool payloads, and operational metadata never enter here.
EVENT_FIELDS = {
    "ADVANTAGE_PURCHASE": "game_id seat cost benefit",
    "MAIN_MATCH_ADVANTAGE_PURCHASED": "game_id agent_id seat cost advantage offer_id",
    "BOTTOM_TIE_START": "players",
    "BOTTOM_TIE_ACTION": "seat action paid",
    "BOTTOM_TIE_RESULT": "game_id scores cards hands winner loser",
    "DAY_FINISHED": "main_elimination prison_elimination survivors",
    "DEALER_ROOM_VISIT": "agent_id decoy_visit submitted",
    "DEATH_MATCH_OPPONENT_CHOSEN": "agent_id candidates opponent",
    "DEATH_MATCH_SELECTION": "immune last_place opponent shielded",
    "DOOR_LOCKED_OUT": "incumbents knocker_id room",
    "DOOR_VETO": "after_plea knocker_id room vetoed_by",
    "DUEL_DRAW": "game_id attempt scores action_limit",
    "DUEL_REPLAY": "game_id advantage_for draw_priority",
    "DUEL_START": "game_id label players",
    "ELIMINATION": "agent_id remaining_alive",
    "ENGINE_SETUP": "game_id heat replay_for seat_order seed",
    "GAME_ACTION": "game_id agent_id action forced_overtime venue",
    "MAIN_MATCH_ANNOUNCED": "game_id game_name cull_plan",
    "MAIN_MATCH_QUALIFICATION": "immune prisoners ranking",
    "MATCH_RESULT": "game_id game_name match_kind label title attempts decided_by first_place_picks loser "
                    "participants ranking raw_scores returned scores upgrades winners",
    "MATCH_RESULT_CORRECTION": "game_id corrected_ranking corrected_reward_recipients old_ranking old_reward_recipients",
    "MATCH_START": "game_id match_kind players",
    "MORNING_PIECE_BOARD": "pieces",
    "PIECE_TRANSFER": "amount from_id from_remaining room to_id to_new_total",
    "PLAIN_VIEW_NUDGE": "actor_id room target_id toward",
    "PRISON_DUEL_SELECTION": "duelists summoned",
    "PROOF_OF_ALLIANCE": "actor saved",
    "RECOVERY_CORRECTION": "cancelled_game correct_game source_last_completed_turn",
    "REVIVAL_HEAT_RESULT": "changes heat totals",
    "REVIVAL_RESULT": "ranking returned",
    "REVIVAL_REVEAL": "entrants",
    "ROOM_LOCATIONS": "locations",
    "ROOM_UTTERANCE": "speaker_id listeners room window word_count",
    "ROOM_WINDOW_START": "minutes rooms window",
    "ROUND_START": "game_id round",
    "SHIELD_USED": "agent_id",
    "SHIELDS_OVERRIDDEN": "immune shielded",
    "TABLE_UTTERANCE": "game_id speaker_id round subkind",
    "TOURNAMENT_CHAMPION": "champion_id finale_score",
    "CONFESSIONAL_INTERVIEW": "agent_id milestone voluntary nudged",
    "FOLLOWUP_INTERVIEW": "agent_id",
}
SCORE_FIELDS = "display_name model seat_id alive eliminated_day final_pieces main_match_wins duel_wins main_match_advantage_spend"
SEAT_COUNTERS = ("room_speech_offered", "room_speech_used", "table_speech_offered", "table_speech_used",
                 "optional_interviews_offered", "optional_interviews_accepted", "voluntary_interviews_requested",
                 "legal_counts_known", "forced_moves", "choice_moves", "banked_pieces_given",
                 "banked_pieces_received", "pieces_spent_on_advantages", "shields_bought")
TEXT_REDACTIONS = re.compile(
    r"https?://[^\s)>\]\"']+|/(?:Users|home|private/tmp|Volumes)/[^\s)>\]\"']+|"
    r"\b(?:github_pat_|gh[pousr]_|sk-(?:proj-)?)\S+|"
    r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b",
    re.IGNORECASE,
)


def load_json(path, default=None):
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else default


def indexed_replays(results_dir: Path) -> set[Path]:
    """Return relative paths to replays selected for publication."""
    catalog_path = results_dir / "index.json"
    if catalog_path.resolve() != catalog_path:
        raise ValueError("Replay index must not use a symbolic link")
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    if not isinstance(catalog, dict) or catalog.get("schema") != SCHEMA or not isinstance(catalog.get("experiments"), list):
        raise ValueError("Invalid replay index")

    paths = set()
    for entry in catalog["experiments"]:
        replay_id = entry.get("id") if isinstance(entry, dict) else None
        if not isinstance(replay_id, str) or not REPLAY_ID.fullmatch(replay_id):
            raise ValueError("Invalid replay ID")
        path = Path(replay_id) / "replay.json"
        if entry.get("file") != path.as_posix() or path in paths:
            raise ValueError("Invalid or duplicate replay path")
        paths.add(path)
    return paths


def read_rows(path):
    if not path.is_file():
        return
    with path.open(encoding="utf-8") as stream:
        for line_number, line in enumerate(stream, 1):
            if line.strip():
                try:
                    yield line_number, json.loads(line)
                except json.JSONDecodeError as error:
                    raise ValueError(f"{path}:{line_number}: {error.msg}") from error


def fields(row, names):
    return {key: row[key] for key in names.split() if key in row}


def sanitize_text(text, secrets):
    for secret in secrets:
        text = text.replace(secret, "[redacted]")
    return TEXT_REDACTIONS.sub("[redacted]", text)


def collect_secrets(path):
    access = load_json(path / "seat-access.local.json", {})
    return {v for v in access.values() if isinstance(v, str) and len(v) >= 8}


def extract_interviews(path, secrets):
    interviews = []
    for seat, value in load_json(path / "followup-interviews.json", {}).items():
        answers = []
        for item in value.get("questions", []):
            entry = {key: sanitize_text(item[key], secrets) for key in ("topic", "question", "answer")
                     if isinstance(item.get(key), str)}
            answers.append(entry)
        interviews.append({"seat": seat, "name": value["name"], "questions": answers})
    return interviews


def extract_turns(path, interviews_only):
    turns = {}
    for line, row in read_rows(path / "decisions.jsonl"):
        if interviews_only and not row.get("followup_tag"):
            continue
        status = row["status"]
        if status not in {"requested", "applied_to_referee", "timeout", "rejected"}:
            continue
        turn = turns.setdefault(row["turn_id"], {
            **fields(row, "day seat kind"), "id": str(row["turn_id"]), "requests": [], "timeouts": [], "rejections": [],
        })
        if status == "requested":
            turn["requests"].append(line)
            if row["kind"] == "table_turn":
                legal = LEGAL_RANGE.search((row.get("view") or {}).get("prompt", ""))
                if legal:
                    turn["legal_count"] = int(legal[1]) + 1
        elif status == "applied_to_referee":
            applied = row.get("applied") or {}
            turn["applied"] = line
            if elapsed := row.get("elapsed"):
                turn["elapsed_seconds"] = round(elapsed, 3)
            turn.update(fields(applied, "action_index"))
            turn.update(fields(row, "accept_interview request_interview"))
            if turn["kind"] in {"room_speech", "table_banter", "table_turn"}:
                turn["spoke"] = bool((applied.get("speak") or "").strip())
        else:
            turn["timeouts" if status == "timeout" else "rejections"].append(line)
    return list(turns.values())


def transport(path):
    requests, responses = Counter(), Counter()
    for _, row in read_rows(path / "player-tool-calls.jsonl"):
        if row["direction"] == "request":
            requests[row["call_id"]] += 1
        elif row["direction"] == "response":
            responses[row["call_id"]] += 1
    return {
        "available": (path / "player-tool-calls.jsonl").is_file(),
        "requests": requests.total(), "responses": responses.total(),
        "paired": (requests & responses).total(), "unpaired_requests": (requests - responses).total(),
        "unpaired_responses": (responses - requests).total(),
    }


def extract_events(path, interviews_only, secrets):
    events = []
    announced_games = {}
    for line, row in read_rows(path / "events.jsonl"):
        kind = row["event_type"]
        if kind not in EVENT_FIELDS or (interviews_only and kind != "FOLLOWUP_INTERVIEW"):
            continue
        event = {"line": line, **fields(row, "day clock event_type"), **fields(row, EVENT_FIELDS[kind])}
        if kind == "MAIN_MATCH_ANNOUNCED":
            announced_games[row["day"]] = row["game_id"]
        if kind == "GAME_ACTION" and row.get("venue") == "dealer_room" and not event.get("game_id"):
            if game := announced_games.get(row.get("day")):
                event.update(game_id=game, game_id_inferred=True)
        if kind in {"TABLE_UTTERANCE", "ROOM_UTTERANCE"} and isinstance(row.get("text"), str):
            event["statement"] = sanitize_text(row["text"], secrets)
        if kind in {"CONFESSIONAL_INTERVIEW", "FOLLOWUP_INTERVIEW"}:
            questions = row.get("qna") or row.get("questions") or []
            event["question_count"] = questions if isinstance(questions, int) else len(questions)
        events.append(event)
    return events


def extract_matches(events):
    matches = []
    pending = {}
    for event in events:
        kind = event["event_type"]
        game = event.get("game_id")
        if kind == "BOTTOM_TIE_START":
            game = "indian_poker"
        key = (event.get("day"), game, kind.startswith("BOTTOM_TIE"))
        if kind in {"MAIN_MATCH_ANNOUNCED", "MATCH_START", "DUEL_START", "BOTTOM_TIE_START", "GAME_ACTION"}:
            pending.setdefault(key, event["line"])
        if kind not in {"MATCH_RESULT", "BOTTOM_TIE_RESULT"}:
            continue
        start = pending.pop(key, event["line"])
        related = [row for row in events if start <= row["line"] <= event["line"] and (
            row.get("game_id") == game or (key[-1] and row["event_type"].startswith("BOTTOM_TIE"))
        )]
        moves = [row for row in related if row["event_type"] in {"GAME_ACTION", "BOTTOM_TIE_ACTION"}]
        scores = [value for value in (event.get("scores") or {}).values() if type(value) in (int, float)]
        attempts = event.get("attempts")
        if attempts is None:
            attempts = 1 + sum(row["event_type"] == "DUEL_REPLAY" for row in related)
        match = {
            **fields(event, "day game_id game_name match_kind label title ranking scores raw_scores winners winner loser decided_by"),
            "start_line": start, "result_line": event["line"], "attempts": attempts,
            "action_count": len(moves), "draws": sum(row["event_type"] == "DUEL_DRAW" for row in related),
            "action_types": dict(Counter(row["action"]["type"] if isinstance(row["action"], dict) else row["action"]
                                        for row in moves)),
        }
        match.setdefault("match_kind", "bottom_tiebreak" if key[-1] else "match")
        action_counts = defaultdict(Counter)
        for move in moves:
            action = move["action"]
            name = action["type"] if isinstance(action, dict) else action
            action_counts[move.get("agent_id") or move.get("seat")][name] += 1
        match["actions_by_seat"] = dict(action_counts)
        if game == "double_sided_poker":
            match["both_declarations"] = dict(Counter(
                move["agent_id"] for move in moves if move["action"].get("side") == "both"
            ))
        if game in {"fruit_store", "abundance_and_famine"}:
            participants = set(event.get("participants") or event.get("scores") or {})
            rounds = simultaneous_rounds(moves, participants)
            if rounds:
                match["rounds"] = rounds
        if scores:
            best, second = sorted(scores, reverse=True)[:2] if len(scores) >= 2 else (scores[0], scores[0])
            match.update(score_spread=round(best - min(scores), 6), top_score_gap=round(best - second, 6))
        if game == "monorail" and moves:
            match["last_action"] = moves[-1]["action"]["type"]
        matches.append(match)
    return matches


def simultaneous_rounds(moves, participants):
    """Group the logged one-pick-per-seat rounds after verifying their boundaries."""
    if not participants or not moves or len(moves) % len(participants):
        return []
    width = len(participants)
    rounds = []
    for offset in range(0, len(moves), width):
        batch = moves[offset:offset + width]
        if {move.get("agent_id") for move in batch} != participants:
            return []
        records = [move["action"] for move in batch]
        output = {"round": len(rounds) + 1, "first_line": batch[0]["line"], "last_line": batch[-1]["line"]}
        if all(action["type"] == "SET_PRICE" for action in records):
            output["prices"] = dict(sorted(Counter(action["price"] for action in records).items()))
            output["stall_counts"] = dict(Counter(action["fruit"] for action in records))
        elif all(action["type"] == "CHOOSE_FIELD" for action in records):
            output["fields"] = dict(Counter(action["field"] for action in records))
            output["bread_cap"] = max(2, width // 3)
            output["bread_bust"] = output["fields"].get("bread", 0) > output["bread_cap"]
        else:
            return []
        rounds.append(output)
    return rounds


def aggregate(events, turns, interviews):
    totals = Counter({
        "unique_requested": sum(bool(turn["requests"]) for turn in turns),
        "unique_applied": sum("applied" in turn for turn in turns),
        "requested_and_applied": sum(bool(turn["requests"]) and "applied" in turn for turn in turns),
        "applied_without_request": sum(not turn["requests"] and "applied" in turn for turn in turns),
        "request_records": sum(len(turn["requests"]) for turn in turns),
        "timeout_records": sum(len(turn["timeouts"]) for turn in turns),
        "rejection_records": sum(len(turn["rejections"]) for turn in turns),
        "recovered_timeout_turns": sum(bool(turn["timeouts"]) and "applied" in turn for turn in turns),
        "interview_answers": sum(bool(q.get("answer", "").strip()) for p in interviews for q in p["questions"]),
        "interview_questions": sum(len(p["questions"]) for p in interviews),
    })
    seats = defaultdict(lambda: Counter(dict.fromkeys(SEAT_COUNTERS, 0)))
    for turn in turns:
        if "applied" not in turn:
            continue
        c = seats[turn["seat"]]
        kind = turn["kind"]
        if kind == "room_speech":
            c["room_speech_offered"] += 1
            c["room_speech_used"] += turn["spoke"]
        if kind in {"table_banter", "table_turn"}:
            c["table_speech_offered"] += 1
            c["table_speech_used"] += turn["spoke"]
        if kind == "interview_offer":
            c["optional_interviews_offered"] += 1
            c["optional_interviews_accepted"] += bool(turn.get("accept_interview"))
        if kind == "interviewee_answer":
            continue
        c["voluntary_interviews_requested"] += bool(turn.get("request_interview"))
        if "legal_count" in turn:
            c["legal_counts_known"] += 1
            c["forced_moves" if turn["legal_count"] == 1 else "choice_moves"] += 1
    totals.update({f"events_{key.lower()}": value for key, value in Counter(row["event_type"] for row in events).items()})
    for row in events:
        kind = row["event_type"]
        if kind == "PIECE_TRANSFER":
            seats[row["from_id"]]["banked_pieces_given"] += row["amount"]
            seats[row["to_id"]]["banked_pieces_received"] += row["amount"]
        elif kind in {"MAIN_MATCH_ADVANTAGE_PURCHASED", "ADVANTAGE_PURCHASE"}:
            seat = row.get("seat") or row.get("agent_id")
            if seat and "cost" in row:
                seats[seat]["pieces_spent_on_advantages"] += row["cost"]
        elif kind == "SHIELD_USED":
            seats[row["agent_id"]]["shields_bought"] += 1
    for counts in seats.values():
        totals.update(counts)
    return dict(totals), {seat: dict(c) for seat, c in sorted(seats.items())}


def summarize(path):
    raw = load_json(path / "summary.json", {})
    result = fields(raw, "finished days_completed seed ruleset")
    result["standings"] = [fields(seat, SCORE_FIELDS) for seat in raw.get("standings", [])]
    if raw.get("champion"):
        result["champion"] = fields(raw["champion"], "seat_id display_name model")
    return result


def extract_stream(path, spec):
    if not (path / "events.jsonl").is_file():
        raise ValueError(f"Missing source journals in {path}")
    interviews_only = spec.get("interviews_only", False)
    secrets = collect_secrets(path)
    events = extract_events(path, interviews_only, secrets)
    turns = extract_turns(path, interviews_only)
    interviews = extract_interviews(path, secrets)
    totals, seats = aggregate(events, turns, interviews)
    source_names = ("events.jsonl", "decisions.jsonl", "player-tool-calls.jsonl", "summary.json",
                    "followup-interviews.json", "trial-protocol.json")
    return {
        "id": spec["id"], "label": spec["label"], "scope": "interviews" if interviews_only else "play",
        "decision_journal_available": (path / "decisions.jsonl").is_file(),
        "protocol": load_json(path / "trial-protocol.json", {}).get("version"),
        "sources": {name: sha256((path / name).read_bytes()).hexdigest()
                    for name in source_names if (path / name).is_file()},
        "metrics": totals, "per_seat": seats, "transport": transport(path), "summary": summarize(path),
        "applied_by_kind": dict(Counter(turn["kind"] for turn in turns if "applied" in turn)),
        "matches": extract_matches(events), "events": events, "turns": turns, "interviews": interviews,
    }


def from_registry(root, entry):
    if entry.get("pilot"):
        return extract_pilot(root / entry["pilot"], entry)
    streams = [extract_stream(root / spec["path"], spec) for spec in entry["streams"]]
    play = [stream for stream in streams if stream["scope"] == "play"]
    totals = Counter()
    per_seat = defaultdict(Counter)
    for stream in play:
        totals.update(stream["metrics"])
        for seat, metrics in stream["per_seat"].items():
            per_seat[seat].update(metrics)
    end_interviews = [stream for stream in streams if stream["scope"] == "interviews"] or play
    return {
        "schema": SCHEMA, **fields(entry, "id title status effort"), "summary": play[-1]["summary"],
        "metrics": dict(totals), "per_seat": dict(per_seat), "streams": streams,
        "season_interview_answers": sum(stream["metrics"]["interview_answers"] for stream in end_interviews),
    }


def extract_pilot(path, entry):
    source = load_json(path / "historical-replay.json")
    comparison = load_json(path / "comparison.json")
    cases = {case["id"]: case for case in source["cases"]}
    votes = []
    for result in comparison:
        case = cases[result["case"]]
        tally = Counter(case["before"].values())
        lead_count = max(tally.values(), default=0)
        leaders = sorted(name for name, count in tally.items() if count == lead_count)
        votes.append({**result, "actor": case["actor"], "before": case["before"],
                      "threshold": case["threshold"], "prior_leaders": leaders})
    count_ballots = sum(len(ballots) for game in source["games"] for ballots in game["vote_events"].values())
    metrics = {
        "historical_ballots": count_ballots, "historical_games": len(source["games"]),
        "historical_majority_executions": sum(len(game["day_executions"]) for game in source["games"]),
        "paired_votes": len(votes), "matching_votes": sum(row["same_vote"] for row in votes),
        "luna_votes_for_town": sum(row["luna"]["target_alignment"] == "Town" for row in votes),
        "human_votes_for_town": sum(row["human"]["target_alignment"] == "Town" for row in votes),
        "luna_majorities": sum(row["luna"]["majority"] for row in votes),
        "human_majorities": sum(row["human"]["majority"] for row in votes),
        "luna_votes_for_leader": sum(row["luna"]["vote"] in row["prior_leaders"] for row in votes),
        "human_votes_for_leader": sum(row["human"]["vote"] in row["prior_leaders"] for row in votes),
    }
    games = [{**fields(game, "thread title winner vote_events day_executions")} for game in source["games"]]
    return {"schema": SCHEMA, **fields(entry, "id title status effort"), "metrics": metrics, "streams": [],
            "source_commit": source["source_commit"], "historical_games": games, "paired_votes": votes}


def encode(data):
    # Compact JSON keeps browser downloads small.
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--registry", type=Path, default=DEFAULT_SOURCES)
    parser.add_argument("--source-root", type=Path, default=DEFAULT_SOURCES.parents[1])
    parser.add_argument("--output", type=Path, default=DEFAULT_SOURCES.parent)
    parser.add_argument("--run", type=Path, help="Extract a single unregistered run directory.")
    parser.add_argument("--only", help="Extract one registered experiment.")
    parser.add_argument("--check", action="store_true", help="Fail if a generated artifact differs.")
    args = parser.parse_args()
    if args.run:
        entry = {"id": "local-run", "title": args.run.name, "status": "local",
                 "streams": [{"id": "run", "label": args.run.name, "path": str(args.run.resolve())}]}
        entries = [entry]
    else:
        entries = load_json(args.registry)
        if args.only:
            entries = [entry for entry in entries if entry["id"] == args.only]
            if not entries:
                parser.error(f"Unknown experiment: {args.only}")

    def emit(path, payload):
        content = encode(payload)
        if args.check:
            if not path.is_file() or path.read_text(encoding="utf-8") != content:
                raise SystemExit(f"Generated file differs: {path}")
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        with NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as handle:
            temp = Path(handle.name)
            try:
                handle.write(content)
                handle.close()
                temp.replace(path)
            finally:
                temp.unlink(missing_ok=True)

    index = []
    for entry in entries:
        replay = from_registry(args.source_root, entry)
        output = f"{entry['id']}/replay.json"
        emit(args.output / output, replay)
        index.append({**fields(entry, "id title status effort group"), "file": output,
                      "champion": (replay.get("summary", {}).get("champion") or {}).get("display_name")})
    if not args.run and not args.only:
        emit(args.output / "index.json", {"schema": SCHEMA, "experiments": index})


if __name__ == "__main__":
    main()
