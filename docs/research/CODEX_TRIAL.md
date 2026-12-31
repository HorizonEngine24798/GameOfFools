# Eight-seat Codex trial

Use this runbook to supervise eight independent GPT-6 Luna Medium player sessions. The Python referee supplies each seat's private view and records its choices. The [Luna season report](../../results/luna/README.md) covers the recorded five-day season. The [Terra season report](../../results/terra/README.md) and [Terra Day 1 history](../archive/EPISODE_HANDOFFS.md#terra-day-1-launch-handoff) document the comparable Terra Low run and its recovery.

## Choose a format

| Format | Preparation | Scope |
| --- | --- | --- |
| Single episode | `python3 -B -m tournament.codex_trial prepare --episode --run-dir experiments/luna/new-episode` | 15 simulated minutes of discussion, one Main Match, the fixed Obsidian & Ivory duel with any sudden-death replay, and interviews. |
| Five-day trial | `python3 -B -m tournament.codex_trial prepare --run-dir experiments/luna/new-trial` | Five scheduled days. The tournament can move to the finale early when only two players remain. |

The [Day 2 selection](../DAY_2_SELECTION.json), [Day 2 match rules](../DAY_2_MATCH_RULES.md), and [Days 3–5 schedule](../DAYS_3_TO_5.md) document the original continuation formats. Check the [broadcast rules audit](../games/BROADCAST_AUDIT.md) for the game's verified player counts and adaptations.

## Prepare and launch

1. Open a fresh Codex app or IDE session rooted at the project. Verify the `gameoffools-player` profile, its GameOfFools tools, and eight independent slots in the active session. The Python commands run the referee. Players run in the active Codex session.
2. Prepare a fresh run directory using one of the commands above. Check `trial-protocol.json` and the supported context budget. The default is 1,050,000 tokens. Use `--context-tokens` during preparation if the deployed runtime has a verified lower limit. Protocol 3 changed ranking and Death Match selection. Use the original compatible code for earlier recordings and recovery.
3. Point MCP at the prepared directory with an absolute `GAMEOFFOOLS_RUN_DIR`. If the app cannot inherit it, use the default relay root `experiments/luna-five-day`. Add the new seat routes to the owner-only `seat-routes.local.json` there. Preserve existing routes, and use a local script to write seat values without printing them. Existing sessions keep their original routes.
4. Once authorized, start each player without parent history. Give each its own access value from `seat-access.local.json` privately and tell it to call `next_turn`. Keep the referee files and other seats outside the player boundary. Verify the runtime loads the intended tool restrictions and record the boundary observed.
5. Use `python3 -B -m tournament.codex_trial status --run-dir PATH` to check for all eight joins. Then use `python3 -B -m tournament.codex_trial start --run-dir PATH`. Track the status and referee process through completion. The default turn deadline is 180 seconds per attempt, with at most three attempts. The decision ceiling is 12,000.

## Rules and draws

Protocol 3 ranks by the game score, then by game-declared winners, Pieces, prior Main Match wins, and seeded order. First place is immune. Last place must play the Death Match and cannot buy a shield. Other eligible players can buy a shield for two Pieces. If all eligible opponents buy, the purchases stand and protection is overridden. Last place then chooses an opponent other than first place. Hollow Blight privately reports each player's terminal infection status and score.

The first draw starts a replay with the same two players. A seeded, recorded coin flip gives one player priority if the replay also draws. The other gets the advantage below. An outright replay win overrides priority. A draw-capable duel still open after 260 applied game actions counts as a draw. If a process failure or missing response stalls play, recover the pending turn before the referee advances.

| Game | Draw condition | Replay advantage |
| --- | --- | --- |
| Black and White | Equal round wins | See the lead tile's color before responding |
| Black and White 2 | Equal wins after nine regular rounds and the broadcast three-round tiebreak | Two extra bidding points |
| Betting Black and White | Equal final chips | One chip available to borrow or keep |
| Indian Poker, Indian Hold'em, Double-Sided Poker | Equal stacks at the hand limit | One extra chip |
| Betting RPS | Equal final stacks | Choose the opening play or bet role |
| Sun, Moon, Star | Equal final stacks | One extra chip |
| Number Chess, Laser Chess | Move-limit draw | Make the opening move |
| Quattro | Equal hand scores, including two invalid hands | Privately see a card from the opponent's opening hand |
| Twelve Chess | Move-limit draw | One extra man in reserve |
| Strategy Yutnori | Turn-limit draw | One token starts one space ahead |
| Nine Men's Morris | Move-limit draw | Place the first stone |
| Monorail | Terminal paths award a sole winner | Replay advantage is unnecessary |

## Continuity and recovery

- Keep each player on its original session through the interviews. Later prompts deliver newly witnessed events, game-state changes, and the current choices. View updates replace listed fields, apply `history_append`, and drop `fields_removed`. A player can use `read_history` by keyword or turn ID for its recorded private views and submissions.
- When the relay flags `needs_attention`, continue the original player's pending turn on the same session. If the referee halts, preserve the run directory. Once the old referee process exits, use `prepare-resume --run-dir PATH --keep-seat-context` if the original sessions are available. For replacements, omit `--keep-seat-context` so each gets its own recorded views and submissions. Rejoin through MCP and run `resume --run-dir PATH` with the same code and configuration. The referee checks the journal prefix before continuing.
- For a planned two-player comparison, run `python3 -B -m tournament.duel_comparison --source PATH --run-dir BRANCH`. Have two fresh seats join the branch, then `resume --run-dir BRANCH` on the trial runner. The branch reconstructs the pre-duel state and gives each replacement its own notebook and witnessed events. The original and restarted duels give a descriptive comparison.
- The referee estimates notebook size from UTF-8 bytes. At 80% of the configured budget, it requests a replacement under 60%. Original notes remain in earlier journal entries. Use `read_history` to recover exact dialogue and other witnessed details after compaction. Verify prompt delivery and inspect token telemetry when the host provides it.

## Interviews and evidence

To conduct the original eight-player follow-up, run `python3 -B -m tournament.episode_followups --run-dir PATH`. Wake the original player when its question is pending, including players who were eliminated. Each seat gets ten private questions. A two-seat duel comparison gets an extra question about the decision to speak or stay silent. Restarting the same follow-up command retains recorded answers.

Check `events.jsonl`, `decisions.jsonl`, `player-tool-calls.jsonl`, `summary.json`, and `followup-interviews.json`. Compare delivered views, applied decisions, outcome notices, and interview recollections. Record transport exceptions, draw priority, trade terms, and realized actions. Count speech out of eligible opportunities and distinguish voluntary, optional, and scheduled interviews. Keep raw logs and seat access files private. Use the [replay guide](REPLAY.md) to publish extracted evidence.
