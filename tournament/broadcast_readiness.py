"""Conservative selection gate for separately verified game/count/backend combinations.

No game is approved merely because its engine can accept a player count. Populate
the approved table only after source comparison, implementation and tests. Unknown
games, proposed adaptations and untested backends fail closed.
"""

from __future__ import annotations

# (game_id, player_count, backend) -> reference to the verification evidence.
APPROVED_MAIN_MATCHES: dict[tuple[str, int, str], str] = {}

PROPOSED_MAIN_MATCHES: dict[tuple[str, int], str] = {
    ("minus_auction", 7): (
        "Season 4 seven-player adaptation is proposed, but the hidden-cube auction, "
        "Piece handling, backend parity and seven-player validation are unfinished"
    ),
}


def main_match_readiness(game_id: str, player_count: int, backend: str) -> tuple[bool, str]:
    evidence = APPROVED_MAIN_MATCHES.get((game_id, player_count, backend))
    if evidence:
        return True, evidence
    reason = PROPOSED_MAIN_MATCHES.get((game_id, player_count))
    return False, reason or "no verified broadcast rules and player-count adaptation for this backend"
