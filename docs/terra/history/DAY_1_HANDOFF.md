# Terra-low Day 1: new-session handoff

**Historical handoff:** This run is no longer prepared for launch. The original
run halted after an incorrect duel announcement; a user-approved branch replayed
the completed prefix and finished Day 1. The [season and interviews](../../../results/terra/README.md)
are complete. See the [two-day comparison](../../../results/terra/reports/TWO_DAY_COMPARISON.md)
and [original halt report](../../../results/archive/TERRA_HALT.md).
Do not relaunch or overwrite the original run.

Open a new Codex session at the GameOfFools project root and give it this file.
The user has authorized starting and supervising the prepared Day 1 run through
the episode, all follow-up interviews, and comparison with the Luna run.

## Objective

Continue `experiments/terra/archive/day-01-halted` with eight independent
`gameoffools-terra-player` subagents, each using `gpt-6.1-terra` at low reasoning
effort. Use the active session's agents and the GameOfFools MCP tools. Follow
[`CODEX_EPISODE_RESTART.md`](../../CODEX_EPISODE_RESTART.md) for game procedure,
recovery, interviews, and evidence, subject to the run-specific instructions
below. Do not use `codex exec` or the standard Luna-hardcoded launcher.

## User-approved isolation boundary

The user explicitly approved the same instruction-based isolation as the Luna
Day 1 run. Players must have separate sessions, no inherited parent conversation,
one seat value each, and instructions to use only their own GameOfFools tools.
Do not share the seat roster or referee files with players. Player sessions may
advertise collaboration or shell tools. Their visibility alone is not a reason
to block this run or ask for renewed approval. The player role prohibits using
those tools for the game; the available evidence does not establish a
technically enforced tool boundary. Report this limitation honestly.

The earlier Luna session records advertised collaboration and `exec_command`
to all eight players, with no recorded direct collaboration calls. This does
not prove the tools were usable or unusable. The Terra player role is configured
for `gpt-6.1-terra` and low reasoning; check the session's role binding and
recorded request metadata where available. Do not claim independent runtime
verification when no such evidence exists.

## Prepared state and launch

- As of this handoff, relay phase is `prepared`, with zero seats joined and no
  eliminations. The run has not started. Confirm current state before acting.
- The run uses protocol version 3, seed `20261226`, 15 simulated minutes of
  pre-match time, and the fixed Obsidian & Ivory Death Match. The configured
  context budget was inherited from Luna; Terra's effective limit is unverified.
- The default MCP routing file has entries for the eight Terra seats, preserving
  existing routes. Check the effective `GAMEOFFOOLS_RUN_DIR` and routing without
  printing seat credentials. If the session uses another routing root, configure
  its owner-only route map as described in the restart procedure.
- `referee_terra.py` checks the recorded source hash and sets the player model
  label to Terra. Use it for **both** status and start:

  ```sh
  python3 -B experiments/terra/archive/day-01-halted/referee_terra.py status
  python3 -B experiments/terra/archive/day-01-halted/referee_terra.py start
  ```

  Do not start until all eight seats have joined. If the source hash has changed
  again, review the actual changes and affected tests before updating the
  manifest; preserve the original hash and explain any comparison limitation.
  Do not silently bypass the guard. Other work may be changing shared code.
- Verify the role and GameOfFools tools are available, and keep eight player
  sessions open. Give each agent only its own private value from the run's
  owner-only `seat-access.local.json`. The user approved the Luna launch method:
  the supervisor may read seat values in session tool output to pass each
  player its own value. This exposes the values in the supervisor's session
  output. Do not include them in game decisions, reports, or delivered artifacts,
  or share other players' values with any player. Start each with `next_turn`.
  Confirm eight joins using the Terra status command before starting the referee.
- Supervise through the Main Match, Death Match and any replay, and the episode's
  milestone and exit interviews. Reconnect the same player session on timeout;
  preserve turn IDs and use the documented recovery process if the referee halts.
- After the episode, run the command below and wake the same eight player
  sessions, including the eliminated player. Complete ten individually presented
  questions per player. Check for missing or empty answers; the current referee
  permits empty and long interview submissions, unlike the originally prepared
  source.

  ```sh
  python3 -B -m tournament.episode_followups --run-dir experiments/terra/archive/day-01-halted
  ```

## Evidence and comparison

Check `events.jsonl`, `decisions.jsonl`, `player-tool-calls.jsonl`, `summary.json`,
and `followup-interviews.json`. Verify request/response pairing and redact seat
credentials. Report actual episode and interview completion, model evidence,
tool exposure and isolation limits, timeouts, and any missing telemetry. Count
speech against opportunities and voluntary interviews separately from scheduled
interviews. Cite turn IDs for notable coordination, trust or deception, and
distinguish observed facts from player claims.

Compare descriptively with `experiments/luna/season/day-01`, including
its `EPISODE_REPORT.md`, `PLAYER_ANALYSIS.md`, and underlying journals. Keep
denominators and rule or code differences explicit. One run per model cannot
establish a general performance difference.

## Original launch request

> Read `docs/TERRA_LOW_DAY1_HANDOFF.md` and carry out the authorized prepared
> Terra-low Day 1 run through completion and interviews. Compare the results with
> the earlier Luna run. Follow the user-approved isolation boundary in that file.
