"""Conservative selection gate for separately verified game/count/backend combinations.

No game is approved merely because its engine can accept a player count. Populate
the approved table only after source comparison, implementation and tests. Unknown
games, proposed adaptations and untested backends fail closed.
"""

from __future__ import annotations

# (game_id, player_count, backend) -> reference to the verification evidence.
APPROVED_MAIN_MATCHES: dict[tuple[str, int, str], str] = {
    ("minus_auction", 4, "node_js"): "docs/DAYS_3_TO_5.md",
    ("minus_auction", 6, "node_js"): "docs/DAYS_3_TO_5.md",
    ("minus_auction", 7, "node_js"): "docs/DAY_2_MATCH_RULES.md",
}

APPROVED_DEATH_MATCHES: set[tuple[str, str]] = {
    ("black_and_white", "node_js"),
    ("black_and_white_2", "node_js"),
    ("monorail", "node_js"),
}


def main_match_readiness(game_id: str, player_count: int, backend: str) -> tuple[bool, str]:
    evidence = APPROVED_MAIN_MATCHES.get((game_id, player_count, backend))
    if evidence:
        return True, evidence
    return False, "no verified game and player-count adaptation for this backend"
