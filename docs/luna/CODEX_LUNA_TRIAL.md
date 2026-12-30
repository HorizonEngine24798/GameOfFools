# Five-day Codex Luna trial

The recorded season is complete. See the [Luna results](../../results/luna/README.md). The procedure below is for a new trial in a fresh run directory.

## Single-episode variant

For the revised relay, sudden death, and next-session restart, use [the episode restart handoff](CODEX_EPISODE_RESTART.md).

Use `python3 -B -m tournament.codex_trial prepare --run-dir PATH --episode` for one Main Match, one Death Match, and final interviews. This variant uses the existing guaranteed-elimination rules, 15 simulated minutes of pre-match strategy, and the nine-round Obsidian & Ivory Death Match. The loser receives an exit interview; remaining contestants receive final interviews. The default preparation without `--episode` remains the five-day format.

The player view uses realistic given names and the imaginative game names from `app/data/theme_modes.json`. Rules are sent initially and when venue-specific rules change. Later views include newly witnessed events, current state and legal actions. Player tool requests and responses, including submitted decisions with seat access values redacted, are recorded in `player-tool-calls.jsonl` with owner-only permissions. Keep this file private. The file does not contain model-internal reasoning or guarantee token telemetry.

After the episode completes, `python3 -B -m tournament.episode_followups --run-dir PATH` conducts an additional private ten-question interview with all eight original players, including the eliminated player. Wake each contestant when their question is pending. The questions cover game recognition, trust, self-assessment, playing styles, turning points, concealment, fairness, continued play, and expectations. Responses are recorded in `followup-interviews.json` and the decision journal. Restart the same command after an interruption; it retains completed answers and reissues an unanswered question with the same turn ID. For a duel-comparison branch, it interviews only the two fresh duelists and adds an eleventh question about their choice to speak or remain silent.

For a fresh-player comparison, run `python3 -B -m tournament.duel_comparison --source BASELINE --run-dir NEW_PATH` after the baseline episode finishes. This copies only the journal prefix through the Death Match announcement, generates new seat access values, and marks a comparison branch. Start two fresh player sessions without inherited history, one for each duelist. Each receives a compact briefing built only from that seat's witnessed events, public facts and notebook. Once both join, `resume --run-dir NEW_PATH` reconstructs and verifies the same pre-duel state, plays the duel, conducts the loser's exit interview, and stops. Treat the two duels as a descriptive comparison, not proof that the restart caused a difference.

When a single Codex session must serve both a baseline and a comparison concurrently, its default run may contain an owner-only `seat-routes.local.json` mapping the two new access values to the comparison's absolute directory. New game-tool processes route those seats and their audit records to that directory; existing baseline sessions stay on the default run. The routing file contains credentials and must remain private.

New version 3 runs rank by the game-reported score, break score ties in favor of game-declared winners and then by Pieces, prior Main Match wins and seeded order, and privately provide each Hollow Blight player their terminal infection status and score. First place is immune; last place must play the Death Match. Other current candidates may buy shields for two Pieces. If every eligible opponent buys one, the purchases stand but do not protect them, and last place chooses an opponent other than first place. Older runs require their original code for replay; their recorded outcomes are not changed.

When a turn times out, the referee marks `needs_attention` in the status and retries the same turn twice. The supervisor should interrupt the stalled player's current turn and resume that same seat without changing its game decision. If the referee halts or its process crashes, keep the run directory, run `prepare-resume`, reconnect all seats, then run `resume`. Use `prepare-resume --keep-seat-context` only when reconnecting the same player conversations; otherwise each player receives only their own earlier recorded turns and submissions as `restore` responses. Recovery refuses to start another referee while the recorded referee process is alive. The referee reconstructs the game from the recorded decisions, checks replayed events against the existing log, and refuses to continue on divergence. A reconstructed player conversation can differ from an uninterrupted one, and recovery depends on a complete journal and deterministic replay.

GameOfFools is the referee. The Codex supervisor assigns one fresh `gameoffools-player` subagent to each of eight seats. All seats use GPT-6 Luna at medium effort. The existing game rules and timing apply, with the finale scheduled for Day 5. The existing rules can advance the finale early if only two players remain.

The player tools expose the referee's existing perspective-specific prompts. They do not expose the referee files, other seats, or controls to start the game. Each player gets a private, random seat value. The scripted confessional producer asks neutral questions and the referee writes daily digests. The trial does not make direct model API calls.

## New-session handoff

> Use GPT-6.1 Terra as supervisor for a new five-day GameOfFools trial in `experiments/luna/new-trial`. Use eight GPT-6 Luna Codex subagent seats and the scripted interviewer. Check the player profile, game tools, and configured thread limit. Wait for my explicit launch instruction before spawning players. Once authorized, verify all eight seats join before starting the referee.

## Supervisor procedure

1. Open a fresh Codex app or IDE session rooted at GameOfFools. The project config sets a twelve-thread limit and registers the local game tools. Set an absolute `GAMEOFFOOLS_RUN_DIR` for the new run if available. Otherwise follow the [routing procedure](CODEX_EPISODE_RESTART.md#prepare-and-launch).
2. Prepare with `python3 -B -m tournament.codex_trial prepare --run-dir PATH`. Use `python3 -B -m tournament.codex_trial status --run-dir PATH` to inspect that directory.
3. Only when launch is authorized, spawn eight independent `gameoffools-player` subagents with no inherited conversation history. Give each its own value from the run's `seat-access.local.json`, in a separate task, and tell it to join through the game tool. Never share the referee files or a roster of access values with players. Verify the client loads the custom profile with shell, apps, plugins and memories disabled. If the actual runtime cannot keep eight such threads or expose the game tools to them, stop at preflight.

   **Terra Day 1 exception:** The user approved the same instruction-based isolation observed for the earlier Luna run, even when the host advertises collaboration or shell tools. Follow [`TERRA_LOW_DAY1_HANDOFF.md`](../terra/history/DAY_1_HANDOFF.md) for that run. Do not describe the tool boundary as technically enforced unless independently verified.
4. Wait until `status` lists all eight joined seats. Start the referee with `python3 -B -m tournament.codex_trial start --run-dir PATH`. Supervise the process until it finishes or halts. The default turn deadline is 180 seconds per attempt, with at most three attempts per turn. The 12,000-decision ceiling stops an unexpectedly long trial. Invalid structured moves can be corrected on the same turn. Use the recovery procedure above for a halted run.

## What to review

- `events.jsonl` and `summary.json` contain game outcomes, standings, trades, eliminations and completed interviews. Check early agreements against later actions and report the days actually played.
- `decisions.jsonl` captures requests, rejections, responses delivered to the referee, and timeouts, with timing and prompt size. Count voluntary interview requests, optional invitations and acceptances separately from milestone and exit interviews.
- If this Codex version fires the configured hooks, `codex-telemetry.jsonl` contains request status, available token usage, context overflow signals and compaction. Attribute records to subagents only when the hook reports the necessary identifiers. Missing telemetry is unknown. Inspect recall after compaction alongside the raw counts.
- Inspect one pair of seat views at a private-information transition before trusting survival results. Keep raw run journals and seat values in the recording workspace. Publish the versioned [replay package](../REPLAY_METRICS.md).
