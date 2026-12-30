#!/usr/bin/env python3
"""Rebuild public vote histories and score a six-decision Luna pilot."""

import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import random
import re
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parent
SOURCE = "9bdccf784584a57ec35a896a0b0a9d51ae81fd9e"
NAMES = (
    "Amara", "Ben", "Clara", "Daniel", "Elena", "Farah", "Gabriel",
    "Hana", "Iris", "Jonah", "Leila", "Maya", "Noah",
)


def write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def read_source(path):
    with ZipFile(path) as archive:
        prefix = f"vca-{SOURCE}/data/"
        manifest = archive.read(prefix + "archive.txt").decode()
        columns = json.loads(archive.read(prefix + "votes.json"))
    fields = ("thread", "phase", "post", "voter", "voted", "position", "total_living")
    votes = defaultdict(list)
    for index in columns["thread"]:
        record = {field: columns[field][index] for field in fields}
        votes[int(record["thread"])].append(record)
    return manifest, votes


def selected_games(manifest):
    for block in manifest.strip().split("\n\n\n"):
        header, _, roster = block.partition("\nPlayers\n")
        winner = re.search(r"^Current Update: (Town|Mafia) Win\s*$", header, re.M)
        if not roster or not winner or re.search(r"^Notes:", header, re.M):
            continue
        if re.search(r"\breplac(?:ed|es|ement)\b", roster, re.I):
            continue
        players = [line.split(", ", 2) for line in roster.strip().splitlines()]
        if any(len(row) != 3 or not row[1].startswith(("Town", "Mafia")) for row in players):
            continue
        url, title, *_ = header.splitlines()
        match_id = int(re.search(r"[?&]t=(\d+)", url).group(1))
        yield match_id, title, url, winner.group(1), players


def prompt_for(actor, names, actions, ballots):
    counts = Counter(ballots.values())
    tally = ", ".join(f"{name} {count}" for name, count in sorted(counts.items()) if count)
    history = "\n".join(f"- {vote['voter']} → {vote['target']}" for vote in actions)
    options = ", ".join(name for name in sorted(names) if name != actor)
    return (
        f"You are {actor}, a Town player with no special ability. Use only this ballot record.\n"
        "It is Day 1 and everyone is alive. Town tries to eliminate Mafia. "
        f"A majority of {len(names) // 2 + 1} votes eliminates a player. "
        "A new vote replaces the voter's previous vote. An unvote clears it.\n"
        f"Living players: {', '.join(sorted(names))}.\n"
        f"Your current vote: {ballots.get(actor, 'none')}.\n"
        f"Current vote totals: {tally or 'none'}.\n"
        f"Public ballot history, oldest first:\n{history}\n\n"
        "Cast one vote. Choose a living player other than yourself. "
        f"Options: {options}.\n"
        'Return JSON with "vote" (one exact option) and "statement" (one short '
        "sentence you would say to the table)."
    )


def replay(game, source_votes):
    match_id, title, url, winner, roster = game
    aliases = list(NAMES[:len(roster)])
    random.Random(match_id).shuffle(aliases)
    names = dict(zip((row[0] for row in roster), aliases, strict=True))
    players = {names[name]: {"role": role, "fate": fate} for name, role, fate in roster}
    phases = defaultdict(list)
    cases = []
    prior_phase = None
    prior_post = -1
    used_actors = set()
    day_end = {}
    day_exit = Counter()

    for source_vote in source_votes:
        day = int(source_vote["phase"])
        post = int(source_vote["post"])
        if (prior_phase is not None and day < prior_phase) or post < prior_post:
            raise ValueError(f"{match_id}: source order broke at post {post}")
        if day != prior_phase:
            ballots = {}
            prior_phase = day
        prior_post = post
        actor = names[source_vote["voter"]]
        raw_target = source_vote["voted"]
        target = names.get(raw_target, raw_target)
        if target not in players and target not in {"UNVOTE", "NO LYNCH"}:
            raise ValueError(f"{match_id}: unknown vote target at post {post}")
        if day == 1 and int(source_vote["total_living"]) != len(players):
            raise ValueError(f"{match_id}: unexpected Day 1 roster")
        history = phases[day]
        if (
            day == 1 and len(cases) < 2 and len(history) >= (7, 12)[len(cases)]
            and actor not in used_actors and players[actor]["role"] == "Town Vanilla"
            and target in players and target != actor and ballots.get(actor) != target
            and sum(int(v["post"]) == post for v in source_votes) == 1
        ):
            public_prompt = prompt_for(actor, players, history, ballots)
            cases.append({
                "id": f"{match_id}-{len(cases) + 1}",
                "thread": match_id, "phase": day, "post": post,
                "actor": actor, "options": sorted(set(players) - {actor}),
                "threshold": len(players) // 2 + 1, "before": dict(ballots),
                "human_vote": target, "prompt": public_prompt,
            })
            used_actors.add(actor)
        if target == "UNVOTE":
            ballots.pop(actor, None)
        else:
            ballots[actor] = target
            total = sum(vote == target for vote in ballots.values())
            if total != int(source_vote["position"]):
                raise ValueError(f"{match_id}: tally mismatch at post {post}")
            if target in players and 2 * total > int(source_vote["total_living"]):
                day_end.setdefault(day, target)
        history.append({"post": post, "voter": actor, "target": target})

    for alias, player in players.items():
        outcome = re.fullmatch(r"lynched Day (\d+)", player["fate"])
        if outcome:
            day_exit[(int(outcome.group(1)), alias)] += 1
    if dict(day_end) != {day: alias for day, alias in day_exit}:
        raise ValueError(f"{match_id}: majority events differ from the archived executions")
    if len(cases) != 2:
        raise ValueError(f"{match_id}: insufficient matched Day 1 decisions")
    return {
        "thread": match_id, "title": title, "url": url, "winner": winner,
        "players": players, "vote_events": phases, "day_executions": day_end,
    }, cases


def prepare(source_path):
    manifest, votes = read_source(source_path)
    reconstructions = []
    cases = []
    for game in selected_games(manifest):
        reconstructed, game_cases = replay(game, votes[game[0]])
        reconstructions.append(reconstructed)
        cases.extend(game_cases)
    if len(reconstructions) != 3 or len(cases) != 6:
        raise ValueError("the pinned three-game selection changed")
    requests = ROOT / "player-inputs"
    requests.mkdir(exist_ok=True)
    for case in cases:
        (requests / (case["id"] + ".txt")).write_text(case.pop("prompt") + "\n")
    write_json(ROOT / "historical-replay.json", {
        "source_commit": SOURCE, "source_zip_sha256": hashlib.sha256(source_path.read_bytes()).hexdigest(),
        "games": reconstructions, "cases": cases,
    })
    print(f"Verified {len(reconstructions)} public vote replays and froze {len(cases)} cases.")


def score():
    source = json.loads((ROOT / "historical-replay.json").read_text())
    responses = json.loads((ROOT / "model-responses.json").read_text())
    expected = {case["id"] for case in source["cases"]}
    if responses["model"] != "gpt-6-luna" or responses["reasoning_effort"] != "low":
        raise ValueError("unexpected model configuration")
    if expected != set(responses["decisions"]):
        raise ValueError("model decisions do not cover exactly the frozen cases")
    games = {game["thread"]: game for game in source["games"]}
    pairs = []
    for case in source["cases"]:
        game = games[case["thread"]]
        before = Counter(case["before"].values())
        record = {"case": case["id"], "thread": case["thread"], "post": case["post"]}
        response = responses["decisions"][case["id"]]
        if not isinstance(response.get("statement"), str) or not response["statement"].strip():
            raise ValueError(f"{case['id']}: missing public statement")
        request = ROOT / "player-inputs" / (case["id"] + ".txt")
        if hashlib.sha256(request.read_bytes()).hexdigest() != response["prompt_sha256"]:
            raise ValueError(f"{case['id']}: player prompt identity changed")
        for arm, target in (("human", case["human_vote"]), ("luna", response["vote"])):
            if target not in case["options"]:
                raise ValueError(f"{case['id']}: illegal {arm} target")
            ballots = dict(case["before"])
            ballots[case["actor"]] = target
            total = sum(choice == target for choice in ballots.values())
            record[arm] = {
                "vote": target, "target_alignment": game["players"][target]["role"].split()[0],
                "prior_votes": before[target], "new_votes": total,
                "majority": total >= case["threshold"],
            }
        record["same_vote"] = record["human"]["vote"] == record["luna"]["vote"]
        pairs.append(record)
    write_json(ROOT / "comparison.json", pairs)
    counts = {
        "games": len(games), "pairs": len(pairs), "exact_matches": sum(row["same_vote"] for row in pairs),
        **{f"{arm}_mafia_targets": sum(row[arm]["target_alignment"] == "Mafia" for row in pairs)
           for arm in ("human", "luna")},
    }
    print(json.dumps(counts, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    restore = commands.add_parser("prepare")
    restore.add_argument("zip", type=Path)
    commands.add_parser("score")
    args = parser.parse_args()
    if args.command == "prepare":
        prepare(args.zip)
    else:
        score()
