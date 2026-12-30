import json
import shutil
import tempfile
import unittest
from pathlib import Path

from tournament.config_schema import make_dry_run_config
from tournament.orchestrator import TournamentOrchestrator


@unittest.skipUnless(shutil.which("node"), "Main Match shops use the Node bridge")
class TournamentAdvantagesTest(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.directory = Path(self.temp_dir.name)
        config = make_dry_run_config(ruleset="devils_plan_s1", num_players=7)
        config.starting_pieces = 7
        config.main_match_advantages = True
        self.referee = TournamentOrchestrator(config, self.directory)
        self.addCleanup(self.referee.adapter.close)
        self.players = [{"id": seat, "displayName": seat} for seat in self.referee.alive_ids()]

    def test_private_booth_purchases_stack_and_balance_survives_checkpoint(self):
        referee = self.referee
        handle = referee.adapter.create_match("scamming_horse_race", self.players, 42, main_match_advantages=True)
        seat, opponent = referee.alive_ids()[:2]
        referee.world.locations[seat] = "dealer_room"

        def reply(_endpoint, _system, _user, **kwargs):
            legal = kwargs["dry_run_context"]["legal_actions"]
            index = next((i for i, action in enumerate(legal) if action.get("id") == "scout"), 0)
            return {"action_index": index, "submit_game_action": True}

        referee.llm.call_json = reply
        referee._execute_dealer_room_visit(seat, handle, forced_by_gamemaster=False)
        self.assertEqual(referee.agents[seat]["pieces"], 1)
        self.assertEqual(referee.world.locations[seat], "main_hall")
        buyer = referee.adapter.get_player_context(handle, seat)
        self.assertEqual(buyer["legalActions"], [])
        self.assertEqual(len(buyer["view"]["myMainMatchAdvantages"]), 3)
        other = referee.adapter.get_player_context(handle, opponent)
        self.assertNotIn("myMainMatchAdvantages", other["view"])
        events = [json.loads(line) for line in referee.events_path.read_text().splitlines()]
        purchases = [event for event in events if event["event_type"] == "MAIN_MATCH_ADVANTAGE_PURCHASED"]
        self.assertEqual([e["balance_after"] for e in purchases], [5, 3, 1])
        self.assertTrue(all("clue" not in event for event in purchases))

        referee.save_checkpoint()
        resumed = TournamentOrchestrator.load_from_checkpoint(self.directory)
        self.addCleanup(resumed.adapter.close)
        self.assertTrue(resumed.config.main_match_advantages)
        self.assertEqual(resumed.agents[seat]["pieces"], 1)
        self.assertEqual(resumed.agents[seat]["main_match_advantage_spend"], 6)
        next_match = resumed.adapter.create_match("minus_auction", self.players, 43, main_match_advantages=True)
        self.assertEqual(resumed._main_match_actions(resumed.adapter.get_player_context(next_match, seat), seat),
                         resumed.adapter.get_player_context(next_match, seat)["legalActions"])

    def test_engine_rejects_purchases_without_opt_in_or_after_booth_lock(self):
        adapter = self.referee.adapter
        seat = self.players[0]["id"]
        handle = adapter.create_match("scamming_horse_race", self.players, 42)
        with self.assertRaisesRegex(ValueError, "No purchase"):
            adapter.purchase_advantage(handle, seat, "scout", 7)
        handle = adapter.create_match("scamming_horse_race", self.players, 42, main_match_advantages=True)
        action = adapter.get_player_context(handle, seat)["legalActions"][0]
        adapter.apply_action(handle, seat, action)
        with self.assertRaisesRegex(ValueError, "No purchase"):
            adapter.purchase_advantage(handle, seat, "scout", 7)
