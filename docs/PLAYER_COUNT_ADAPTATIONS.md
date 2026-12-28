# Broadcast game selection and player counts

The catalog's engine minimum and maximum only say what a simplified implementation accepts. They do not prove that the broadcast rules work or remain balanced with that number of contestants. A variant should be selected automatically only after its broadcast version, backend and exact player count or documented adaptation have been checked and tested. No main-match variant is approved yet.

## Proposed Day 2: Minus Auction II

Force-select `minus_auction` for Day 2 in the future continuation using [DAY_2_SELECTION.json](DAY_2_SELECTION.json). This is a **planned override**, not a runnable or ready game. The original source episode is unchanged. The latest listed version had six contestants; adding a seventh avoids a complicated team, role or fruit-license redistribution. The same cubes and nine chips per player make a simple first candidate, but seven bidders share the same number of cubes, and adding nine chips increases the total pool from 54 to 63. This changes scarcity and incentives; it is an adaptation, not a proven fair replica. Compare representative play and seat-order outcomes, and record the policy before approving seven-player use.

The main auction loop and run scoring already exist, and the Node engine now accepts seven players. Before enabling the selection, implement the second hidden cube and its 17th-auction Piece auction, Piece-funded passes and settlement, and privacy of the permanently removed cube; align the player-facing rules and Piece transfers with the referee; test mixed outcomes, ties and zero-Piece players. Fix or explicitly disallow the shorter Python fallback. Decide and document how broadcast garnet awards map to the existing tournament Piece-award rules; do not award both silently. Seven-player balance and game fidelity must be verified independently.

## Other audited games

| Game | Broadcast size and possible treatment | Risk and current status |
| --- | --- | --- |
| Seed Poker | Seven players in S4, so no participant-count adaptation at seven. | The current engine caps play at six, and has major card-choice, betting, chip and round differences. Correct and validate before use. |
| Fruit Store | Thirteen players and 26 fruit licenses. At seven, 14 licenses would need allocation across six fruits. | Different seller counts alter undercutting rewards and information. Do not select until a specific allocation and its incentives have been analyzed and tested; fixing player count alone is insufficient. |
| Miner Game | Nine players in three teams of three. | Seven cannot make equal teams without changing the game or adding guests. Avoid automatic adaptation; current engine also lacks core team claims. |
| Jury Game | Twelve players with asymmetric role information and changing jury sizes. | A seven-player role and jury design requires balancing and preserves neither the original ratios nor the same knowledge network automatically. Current engine also lacks key procedures. |
| Stormy Stock Market | Eight players receive overlapping information. | Seven requires a new clue-sharing graph and timing design; information coverage and bargaining power must be checked. The market engine also differs substantially. |
| Zombie Game | Ten participants in the cited broadcast, two initial zombies and mutual contacts. | Simply retaining two initial zombies changes infection ratio at seven; no proportional rule is validated. Contacts, cure and time mechanics are still missing. |
| 1, 2, 3 Game | Thirteen contestants and nine cards each. | Free pairing and card transfers may scale to seven, but the rules and parity/unused-card outcomes must be analyzed rather than inferred from engine acceptance. Core mechanics remain missing. |
| Black and White | Two duelists. | Player-count adaptation is unnecessary; fix the latest S4 opening and draw rules. |
| Strategy Yutnori | Two candidates and two partners. | Seven survivors supply enough potential partners, but selecting partners and the possible role of eliminated contestants need an explicit policy. The current engine has no strategic four-player stick choices. |
| Quattro | Two candidates and six virtual traders in S4. | The six traders are game components, not six extra live contestants; implement their fixed behavior. The current simplified engine is missing the trading structure. |

These are design assessments, not approved configurations. Source comparisons and detailed gaps are in [BROADCAST_RULE_AUDIT.md](BROADCAST_RULE_AUDIT.md).

## Selector behavior

`require_broadcast_ready=true` makes the main-match selector fail closed unless the exact game, player count and active backend are present in the verified readiness registry. A fixed override is subject to the same gate and cannot fall back silently. The registry currently has **no approved combinations**, including the proposed seven-player auction, so strict selection will intentionally stop. Existing configurations default to legacy selection to avoid changing old sessions; new broadcast-faithful continuations must opt in. The gate currently covers main matches only: Death Match readiness needs a corresponding policy before a complete broadcast-faithful tournament can be launched.

To approve a combination, record the source version and any unresolved source conflicts; implement and disclose the adaptation; verify game actions, scoring, privacy, currency settlement and player-visible instructions on the actual backend; run focused multiplayer and edge-case tests; and put a traceable evidence reference in the registry. When none qualify, report the block instead of choosing a lower-fidelity game silently.
