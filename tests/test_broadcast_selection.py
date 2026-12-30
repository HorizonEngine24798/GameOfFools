import unittest
from unittest.mock import patch

from tournament.broadcast_readiness import APPROVED_MAIN_MATCHES
from tournament.config_schema import TournamentConfig, make_dry_run_config
from tournament.engine_adapter import GameEngineAdapter


class BroadcastSelectionTest(unittest.TestCase):
    def setUp(self):
        # Synthetic catalog: readiness evidence below is also synthetic, so no
        # actual game or player-count adaptation is declared approved by a test.
        self.adapter = GameEngineAdapter.__new__(GameEngineAdapter)
        self.adapter.catalog = {
            "example_game": {"min_players": 3, "max_players": 8, "backend": "node_js",
                             "priority": 20, "venue_mode": "seated_table"},
            "other_game": {"min_players": 3, "max_players": 8, "backend": "node_js",
                           "priority": 100, "venue_mode": "seated_table"},
        }

    def test_strict_selection_requires_evidence_for_exact_count_and_backend(self):
        with patch.dict(APPROVED_MAIN_MATCHES, {("example_game", 7, "node_js"): "test evidence"}, clear=True):
            chosen = self.adapter.pick_main_match(7, 5, set(), require_broadcast_ready=True)
            self.assertEqual(chosen, "example_game")
            with self.assertRaisesRegex(ValueError, "No broadcast-ready"):
                self.adapter.pick_main_match(6, 5, set(), require_broadcast_ready=True)
            self.adapter.catalog["example_game"]["backend"] = "python"
            with self.assertRaisesRegex(ValueError, "No broadcast-ready"):
                self.adapter.pick_main_match(7, 5, set(), require_broadcast_ready=True)

    def test_forced_game_cannot_bypass_gate_or_silently_fall_back(self):
        with patch.dict(APPROVED_MAIN_MATCHES, {("example_game", 7, "node_js"): "test evidence"}, clear=True):
            self.assertEqual(self.adapter.pick_main_match(7, 5, set(), "example_game", require_broadcast_ready=True), "example_game")
            with self.assertRaisesRegex(ValueError, "not broadcast-ready"):
                self.adapter.pick_main_match(7, 5, set(), "other_game", require_broadcast_ready=True)
            with self.assertRaisesRegex(ValueError, "already played"):
                self.adapter.pick_main_match(7, 5, {"example_game"}, "example_game", require_broadcast_ready=True)
            with self.assertRaisesRegex(ValueError, "unavailable"):
                self.adapter.pick_main_match(7, 5, set(), "unknown", require_broadcast_ready=True)

    def test_config_round_trip_and_legacy_default(self):
        raw = make_dry_run_config().to_dict()
        raw.pop("require_broadcast_ready")
        self.assertFalse(TournamentConfig.from_dict(raw).require_broadcast_ready)
        raw["require_broadcast_ready"] = True
        self.assertTrue(TournamentConfig.from_dict(raw).to_dict()["require_broadcast_ready"])
        raw["require_broadcast_ready"] = "false"
        with self.assertRaisesRegex(ValueError, "boolean"):
            TournamentConfig.from_dict(raw)


if __name__ == "__main__":
    unittest.main()
