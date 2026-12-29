import json
from pathlib import Path
import tempfile
import unittest

from tournament.codex_trial import Relay, prepare, run_episode, write_json
from tournament.config_schema import ModelEndpointConfig, TournamentConfig
from tournament.day2 import prepare_next, preflight
from tournament.orchestrator import TournamentOrchestrator


class LaterDaysTest(unittest.TestCase):
    def test_prepared_schedule_from_day_two_to_champion(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / "day2"
            prepare(source, episode=True)
            config = TournamentConfig.load(source / "config.json")
            config.timing.pre_match_minutes = 0
            config.timing.post_match_minutes = 0
            write_json(source / "config.json", config.to_dict())
            referee = TournamentOrchestrator(config, source)
            referee.adapter.close()
            referee.day, referee.subphase_idx, referee.finished = 2, 5, True
            referee.used_main_games = {"zombie_game", "minus_auction"}
            referee.used_duel_games = {"black_and_white"}
            for index, seat in enumerate(list(referee.agents)[:2], 1):
                referee.agents[seat].update(alive=False, eliminated_day=index, pieces=0)
            referee.save_checkpoint()
            write_json(source / "summary.json", referee.build_final_summary())
            # Stand-in for the previous decided turns. Only the synthetic
            # decisions are reused as history; no subsequent match replays them.
            for name, turn in (("day1-decisions.jsonl", "1"), ("decisions.jsonl", "2")):
                records = [{"turn_id": turn, "seat": "p3", "status": status}
                           for status in ("requested", "applied_to_referee")]
                (source / name).write_text("".join(json.dumps(row) + "\n" for row in records))
            with self.assertRaisesRegex(ValueError, "must finish"):
                prepare_next(source, root / "early", 3)
            relay = Relay(source)
            relay.write("relay", {"phase": "finished", "joined": [], "eliminated": ["p1", "p2"]})

            for day, before, after in ((3, 6, 4), (4, 4, 2), (5, 2, 1)):
                destination = root / f"day{day}"
                prepare_next(source, destination, day)
                report = preflight(destination)
                self.assertEqual(report["game_blockers"], [])
                relay = Relay(destination)
                self.assertEqual(json.loads((destination / 'trial-protocol.json').read_text())['version'], 4)
                self.assertEqual(len(relay.keys), before)
                self.assertNotIn("p1", relay.keys)
                self.assertNotIn("p2", relay.keys)
                self.assertEqual(relay.read("day2")["turn_offset"], day - 1)
                referee = TournamentOrchestrator.load_from_checkpoint(
                    destination, checkpoint=destination / "day2-baseline.json"
                )
                referee.continuation_day = day
                referee.llm.protocol = {'version': 4}
                referee.llm.reset_duel_views = lambda seats: None
                dry_run = ModelEndpointConfig(provider="dry_run", model="fixture")
                # Keep the serialized seat endpoint intact for the next day's
                # validation. Only replace the in-memory decision client.
                for agent in referee.agents.values():
                    agent["endpoint_obj"] = dry_run
                summary = run_episode(referee)
                self.assertEqual(sum(row["alive"] for row in summary["standings"]), after)
                events = [json.loads(line) for line in (destination / "events.jsonl").read_text().splitlines()]
                if day in (3, 4):
                    announcement = next(e['text'] for e in events if e['event_type'] == 'MAIN_MATCH_ANNOUNCED')
                    self.assertIn('nine private chips', announcement)
                    self.assertIn('Pieces stay outside the auction', announcement)
                    self.assertIn('two Death Matches', announcement)
                matches = [entry for entry in events if entry.get("match_kind") == "duel"]
                self.assertEqual(len(matches), {3: 2, 4: 2, 5: 3}[day])
                if day in (3, 4):
                    selection = [e for e in events if e["event_type"] == "DEATH_MATCH_SELECTION"]
                    self.assertEqual(selection[0]["immune"], selection[1]["immune"])
                    self.assertNotIn(matches[0]["loser"], [selection[1]["last_place"], selection[1]["opponent"]])
                if day == 5:
                    self.assertIsNotNone(summary["champion"])
                    self.assertEqual({m["game_id"] for m in matches},
                                     {"black_and_white", "black_and_white_2", "monorail"})
                write_json(destination / "summary.json", summary)
                relay.record(turn_id=str(day), seat=next(iter(relay.keys)), status="requested")
                relay.record(turn_id=str(day), seat=next(iter(relay.keys)), status="applied_to_referee")
                relay.write("relay", {"phase": "finished", "joined": [], "eliminated": []})
                source = destination
