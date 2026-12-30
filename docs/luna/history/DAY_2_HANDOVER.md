# Day 2 handover

This handoff records the state before Day 2. [Day 2 is complete](../../../results/luna/README.md#daily-records).

## Objective

Continue the recorded Day 1 episode with its seven surviving contestants. Do not
rerun Day 1. Preserve historical results and use the user's tournament rules:
highest-scoring first place is immune, lowest must enter the Death Match and
cannot buy a shield, and eligible shield buyers pay even when all buy shields.
If every eligible opponent buys, those shields are ineffective and the last
place player selects an opponent other than first place. Announce the rules to
players. Ties use the documented tournament tiebreaks.

## Verified source

The original run is `experiments/luna/season/day-01`. An evidence copy is in
`results/luna/day-01`. Its manifest hashes the ten included source
files. Amara (`p1`) was eliminated in a 4–3 Black and White Death Match.
Survivors are Linh `p2`, Layla `p3`, Lukas `p4`, Youssef `p5`, Minjun `p6`,
Chiara `p7` and Zuri `p8`. Their Piece balances are 1, 1, 1, 1, 3, 6 and 1.
Day 1 used protocol 2 and old rules. Its checkpoint is finished on Day 1 and
the current runner rejects earlier protocols. Do not relabel the protocol or
replay the old journal as though it used current rules.

All player conversations completed their follow-up interviews. Session-agent
availability and model capacity must be checked again in the active session.
The Codex CLI was previously reported unable to launch these player models;
use the active session's `gameoffools-player` tools and do not substitute a CLI
model. Preserve the distinction between returning original conversations and
restoring seat-specific context in new conversations.

## Main match and source audit

Day 2 uses seven-player GameOfFools Minus Auction and the two-player
Obsidian & Ivory duel on Node. The tournament preflight accepts these exact
adaptations. See [the rules and broadcast baselines](../../DAY_2_MATCH_RULES.md) for
changes to auction currency, player count, and duel selection and replay.
The [catalog audit](../../BROADCAST_RULE_AUDIT.md) records initial comparisons for
all 45 entries. Detailed verification of other games remains open.

## Prepared continuation

The local run is `experiments/luna/season/day-02`. Its starting checkpoint
holds the seven surviving seats and the original balances. Amara has no seat
credential. The run archives Day 1 decisions separately and starts new
decisions at turn 926. Each seat can read its own archived decisions and
interviews. The original checkpoint supplies the private notebooks. The
referee archives each survivor's witnessed events into their Day 1 digest when
it starts Day 2.

Day 2 skips the overnight interaction window and keeps the recorded clock.
The new seed is the source seed plus 200003. The runner plays one episode and
ends after the Death Match and interviews. The saved five-day setting is
retained for compatibility with episode mode. There is no season scheduling
decision required to run this isolated day.

Check the prepared run:

```sh
python3 -B -m tournament.codex_trial preflight-day2 --run-dir experiments/luna/season/day-02
```

The check reports blocked games and seats that still need to join. It exits
with status 1 until games and seats are ready. A clean session can prepare a
separate directory from the same completed episode:

```sh
python3 -B -m tournament.codex_trial prepare-day2 --source-run experiments/luna/season/day-01 \
  --run-dir experiments/luna/day-02-new
```

The runner checks the selected games and Node backend before opening play.
The two selected adaptations pass the game checks. Preflight also reports the
seven seats that need to connect for launch.

Once the games pass preflight, point the GameOfFools MCP server at the absolute
Day 2 run path. Connect only p2–p8 through the active session. Give each player
only their own fresh seat credential. Use the regular `start --run-dir PATH`
command after all seven have joined. Recovery uses `prepare-resume` and
`resume` against the Day 2 directory. The referee replays the Day 2 decisions
from the saved baseline.

## Handover prompt

> Prepare the seven survivors for Day 2 from the verified continuation in
> `experiments/luna/season/day-02`. Run `preflight-day2`, then reconnect the seven GPT-6 Luna Medium player
> seats through the active session. Preserve each seat's own archived context.
> Use the current immunity, mandatory last-place Death Match and shield rules.
> Wait for launch authorization before starting play.
