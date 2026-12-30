# Restart the GameOfFools episode in a new Codex session

Paste this into a new Codex session opened at the GameOfFools repository:

> Run one fresh GameOfFools episode using eight independent GPT-6 Luna Medium
> player subagents in this Codex session. Use the project GameOfFools MCP tools.
> The game referee is a local Python process. Use 15 simulated minutes before
> the main match, then play one main match and one death match, including any
> sudden-death replay. Conduct all final interviews one question at a time.
> Follow docs/luna/CODEX_EPISODE_RESTART.md. Record every referee prompt, model
> submission, and player tool request and response with seat credentials redacted.
> Supervise through completion, recover if needed, and report the results and
> interesting interactions with supporting turn IDs.

For the prepared Terra-low Day 1 run, use the run-specific instructions in
[`TERRA_LOW_DAY1_HANDOFF.md`](../terra/history/DAY_1_HANDOFF.md). The user explicitly
approved proceeding with the same instruction-based player isolation used in
the Luna Day 1 run. Visibility of collaboration or shell tools alone is not a
launch blocker for that run. This approval does not establish that those tools
are technically blocked; keep the isolation limitation in the final report.

## Prepare and launch

New runs use trial protocol version 3. Earlier runs must be resumed or used for
fresh-player comparisons with their original code; version 3 intentionally
changes match ranking and Death Match selection. Previous evidence remains
unchanged. A game's presence in the catalog does not certify full broadcast
fidelity; consult the [broadcast rules audit](../BROADCAST_RULE_AUDIT.md) for verified differences.

1. Start the session in the project root using Codex's app or IDE. Check that the
   project config and `gameoffools-player` profile loaded, that the GameOfFools
   tools are visible to that profile, and that eight independent player slots are
   available simultaneously. This trial uses the active session's agents. The
   model does not run through `codex exec`. Running the Python referee module
   from the terminal is expected.
2. Use a new directory, for example
   `python3 -B -m tournament.codex_trial prepare --episode --run-dir experiments/luna/new-episode`.
   Keep the previous episode's artifacts separate. The fixed duel is Obsidian &
   Ivory. Confirm `trial-protocol.json` exists. Its context budget defaults to
   1,050,000 tokens in the launcher. Set `--context-tokens` at preparation if the
   deployed runtime has a verified lower effective limit.
3. Point MCP at the prepared directory with an absolute
   `GAMEOFFOOLS_RUN_DIR` in the session environment. If the app cannot inherit
   that variable, use the MCP default directory `experiments/luna-five-day` as
   the routing root. Write an owner-only `seat-routes.local.json` there mapping
   each newly generated access value to the new run's absolute path. Preserve
   existing entries, and use a local script that reads the seat values and writes
   the map without printing them. The default routing root can exist without a
   prepared run.
4. Spawn each player with no parent history and its own private seat value from
   `seat-access.local.json`. Tell it to call `next_turn`. Its call registers the
   seat and sleeps until a turn is assigned. Verify eight joins with
   `python3 -B -m tournament.codex_trial status --run-dir PATH`, then launch
   `python3 -B -m tournament.codex_trial start --run-dir PATH`.
5. Watch referee state and process output. A player whose call hits a client
   timeout should reconnect its same session with its same seat value. If the
   referee flags `needs_attention`, recover that player's pending turn using the
   same turn ID. Keep player decisions and seat identities private. The project's
   MCP timeout is two hours. macOS blocks on directory changes through kqueue.
   Other platforms check the underlying files inside the MCP process without
   issuing an idle response to the model.
6. When the episode ends, start
   `python3 -B -m tournament.episode_followups --run-dir PATH` and wake the same
   player sessions. Include the eliminated player. Interview all eight, with ten
   separate questions each, covering recognition, trust, playing style, ratings,
   goals and next-day expectations. The follow-up runner uses each player's
   persisted presentation cursor so it sends new observations and one question.
   Interview resumes skip recorded answers.

## Death-match resolution

The first draw does not eliminate anyone. The referee runs a replay with the
same two players. It makes one seeded, journaled coin flip and announces who
wins if the replay also draws. The other player gets the advantage below. An
outright replay win overrides draw priority. An audited draw-capable duel
still open after 260 applied game actions is counted as a draw. A program
failure or a missing response triggers recovery instead of an elimination.
These are GameOfFools tournament rules. The advantage values are starting
points for playtesting. The coin flip gives each seat the same chance of
receiving each assignment, but the advantage need not offset draw priority
exactly.

| Game | How a game can draw | Replay advantage |
| --- | --- | --- |
| Black and White | Equal round wins, including identical tile sequences | See the opening tile's color before responding |
| Black and White 2 | Equal round wins after the nine regular rounds and the broadcast three-round, 33-point tiebreak | Two extra bidding points in the project replay |
| Betting Black and White | Equal chip winnings | One chip available to borrow or keep |
| Indian Poker | Equal stacks at the hand limit | One extra chip |
| Indian Hold'em | Equal stacks at the hand limit | One extra chip |
| Double-Sided Poker | Equal stacks at the hand limit | One extra chip |
| Betting RPS | Equal stacks after the final round | Choose the opening play/bet role |
| Sun, Moon, Star | Equal stacks after the final round | One extra chip |
| Number Chess | Move-limit draw | Make the opening move |
| Quattro | Equal hand scores, including two invalid hands | Privately see one card from the opponent's opening hand |
| Twelve Chess | Move-limit draw | One extra man in reserve |
| Strategy Yutnori | Turn-limit draw | One token starts one space ahead |
| Laser Chess | Move-limit draw | Make the opening move |
| Nine Men's Morris | Move-limit draw | Place the first stone |
| Monorail | Terminal paths award a sole winner | No replay advantage needed |

Of 45 browser games, 20 accept two players. The referee can schedule the 15
above. Gyul! Hap!, Same Picture Number Hunt, Memory Maze, Mystery Sign, and
Hexagon can also report draws in browser play and are excluded from AI
tournaments. Browser matches and the 25 games that require more than two
players do not use this elimination rule.

## Continuity and recovery

- Keep each player on the same session through the episode and interviews.
  Static instructions are sent at entry. Repeat turns carry new witnessed
  events, changed wallet or game-view fields, current legal choices, and the
  current question or action. A changed table view replaces fields listed in
  the update, appends any `history_append`, and drops `fields_removed`.
- For a planned fresh-player comparison, run
  `python3 -B -m tournament.duel_comparison --source PATH --run-dir BRANCH`.
  Have two new sessions join through MCP, then run the trial's `resume` on
  BRANCH. The branch reconstructs the original opening duel state, before the
  first duel decision. Each replacement gets its own complete saved notebook,
  plus a labeled review drawn from rulings, exchanges, and recent witnessed
  speech. It has no access to the original duel's outcome. Interview the two
  fresh players afterward. The original vs. restarted comparison is descriptive.
- The review quotes observations; it cannot infer whether a promise was sincere.
  Players write their own evolving account of relationships. Good notes include
  who made a promise, its conditions, how behavior later changed, and what the
  player believes happened. For example, *“I heard Sam promise to share their
  clue if I backed their vote. Sam voted with me but hasn't shared it. I suspect
  they made a second deal; I have no proof.”* Use `read_history` by keyword or
  turn ID to retrieve the dialogue around any such note. Search and full turn
  reads are restricted to the authenticated seat's completed turns. Keep exact
  conversation and attribution in the journal, even when a review omits it.
- The referee estimates notebook size conservatively using UTF-8 bytes as a
  stand-in for tokens. At 80% of the configured context budget, it asks the
  player to replace their notes before their next decision. The replacement
  must fit under 60%. Existing notes remain in the recorded compaction request
  and prior submissions. The estimate can trigger early and does not measure
  remaining window space, which also includes instructions, conversation, and
  reasoning. Player agents need not know their context window. Set a budget
  that the actual model and MCP transport can handle, and check for truncation
  if testing near the limit. For smaller models, use the archive to look up
  details with wording and context rather than compressing the entire history
  to a fixed tiny summary.
- If the referee halts, preserve the run directory. Once the old process is
  gone, run `prepare-resume --run-dir PATH --keep-seat-context` if the same
  eight sessions are available. Otherwise omit the flag so each replacement
  can restore its own earlier prompts and submissions. Rejoin through MCP and
  run `resume --run-dir PATH`. The referee verifies the recorded journal
  prefix before proceeding. Keep the same code and run configuration for
  recovery. For this restart, start a new episode directory so the new rules
  apply from the beginning.

## Evidence to deliver

Check `events.jsonl`, `decisions.jsonl`, `player-tool-calls.jsonl`,
`summary.json`, and `followup-interviews.json`. Check whether the tool audit
contains paired requests and responses. Interrupted calls can lack a response.
Keep authentic visible submissions and model-visible views. The audit does
not expose model-internal reasoning. Use telemetry when available for model
usage and context events rather than inferring token limits from character
counts. Report draw scores, priority, replay result and elimination, plus
examples of coordination, trust changes or broken promises. Compare claims
with what that player could actually see. Count speech against opportunities
and voluntary interviews separately from scheduled ones.
