import json
from io import BytesIO
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from server import serve_static_file
from tournament.memory import DualTrackMemory
from tournament.replay import SCHEMA, extract_stream, indexed_replays


def jsonl(path, rows):
    path.write_text("".join(json.dumps(row) + "\n" for row in rows), encoding="utf-8")


class ReplayTest(unittest.TestCase):
    def test_static_server_serves_only_indexed_replays(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory).resolve()
            files = {
                "app/index.html": "GameOfFools",
                "results/index.json": json.dumps({"schema": SCHEMA, "experiments": [
                    {"id": "archive/example", "file": "archive/example/replay.json"},
                ]}),
                "results/archive/example/replay.json": "{}",
                "results/private-run/replay.json": "{}",
                "results/archive/example/decisions.jsonl": "{}",
                "docs/launch.local.md": "Local runbook",
                ".private-rooms/config.json": "{}",
            }
            for name, content in files.items():
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding="utf-8")

            with patch("server.ROOT_DIR", root):
                for index, name in enumerate(files):
                    with self.subTest(name=name):
                        writer = BytesIO()
                        serve_static_file(f"/{name}", False, writer)
                        expected = b"200 OK" if index < 3 else b"403 Forbidden"
                        self.assertIn(expected, writer.getvalue().split(b"\r\n", 1)[0])

    def test_replay_catalog_rejects_noncanonical_paths(self):
        with tempfile.TemporaryDirectory() as directory:
            results = Path(directory).resolve()
            for entry in (
                {"id": "../private", "file": "../private/replay.json"},
                {"id": "private", "file": "../../.env"},
                {"id": "private", "file": "https://example.com/private/replay.json"},
            ):
                with self.subTest(entry=entry):
                    (results / "index.json").write_text(json.dumps({"schema": SCHEMA, "experiments": [entry]}))
                    with self.assertRaises(ValueError):
                        indexed_replays(results)

    def test_decisions_are_joined_and_copied_finale_is_excluded(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)
            seat = {"day": 5, "seat": "p1", "turn_id": "10", "kind": "table_turn"}
            question = {"day": 5, "seat": "p2", "turn_id": "11", "kind": "interviewee_answer",
                        "followup_tag": "p2:reflection"}
            jsonl(path / "decisions.jsonl", [
                {**seat, "status": "requested", "view": {"prompt": "Legal Moves (choose `action_index` 0..0):"}},
                {**seat, "status": "timeout"},
                {**seat, "status": "requested", "view": {"prompt": "Legal Moves (choose `action_index` 0..0):"}},
                {**seat, "status": "applied_to_referee", "applied": {"action_index": 0, "private_thought": "private"}},
                {**question, "status": "requested"},
                {**question, "status": "applied_to_referee", "applied": {"answer": "answered"}},
            ])
            jsonl(path / "events.jsonl", [
                {"day": 5, "event_type": "GAME_ACTION", "agent_id": "p1", "game_id": "monorail",
                 "action": {"type": "DECLARE_IMPOSSIBLE"}, "private_thought": "private"},
                {"day": 5, "event_type": "MATCH_RESULT", "game_id": "monorail", "winners": ["p1"]},
                {"day": 5, "event_type": "FOLLOWUP_INTERVIEW", "agent_id": "p2", "questions": 1},
            ])
            jsonl(path / "player-tool-calls.jsonl", [
                {"direction": "request", "call_id": "ok"}, {"direction": "response", "call_id": "ok"},
                {"direction": "request", "call_id": "unmatched"},
            ])
            access = "example-seat-access"
            (path / "seat-access.local.json").write_text(json.dumps({"p2": access}))
            (path / "followup-interviews.json").write_text(json.dumps({
                "p2": {"name": "Player Two", "questions": [{"question": "What happened?", "answer": access}]},
            }))
            play = extract_stream(path, {"id": "day-05", "label": "Day 5"})
            self.assertEqual(play["metrics"]["unique_requested"], 2)
            self.assertEqual(play["metrics"]["request_records"], 3)
            self.assertEqual(play["metrics"]["recovered_timeout_turns"], 1)
            self.assertEqual(play["metrics"]["forced_moves"], 1)
            self.assertEqual(play["matches"][0]["last_action"], "DECLARE_IMPOSSIBLE")
            self.assertEqual(play["transport"]["unpaired_requests"], 1)
            self.assertNotIn("private_thought", json.dumps(play))
            self.assertNotIn(access, json.dumps(play))
            interview = extract_stream(path, {"id": "interviews", "label": "Interviews", "interviews_only": True})
            self.assertEqual(interview["metrics"]["unique_requested"], 1)
            self.assertEqual(interview["metrics"]["interview_answers"], 1)
            self.assertEqual(interview["matches"], [])
            self.assertEqual(interview["events"][0]["question_count"], 1)

    def test_scoped_updates_survive_checkpoint_roundtrip(self):
        memory = DualTrackMemory(["p1", "p2"])
        memory.shared_facts.append("Historic unscoped fact")
        memory.record_shared_fact("Both players saw this", ["p1", "p2"])
        memory.record_morning_piece_board(3, {"p1": 2}, {"p1": "Player One"})
        memory.record_shared_fact("Later elimination", ["p1"])
        restored = DualTrackMemory.from_dict(json.loads(json.dumps(memory.to_dict())), ["p1", "p2"])
        self.assertEqual(restored.shared_for("p2", include_unscoped=False), ["Both players saw this"])
        self.assertIn("Later elimination", restored.render_agent_memory_block("p1", 2))
        self.assertNotIn("Later elimination", restored.render_agent_memory_block("p2", 0))


if __name__ == "__main__":
    unittest.main()
