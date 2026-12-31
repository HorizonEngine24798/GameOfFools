# Metrics replay

Open **AI Review → Replays**. Select an experiment and recording, then filter by day, match, or event type. The replay starts at the earliest event in the selection. Expand an event to inspect its fields. The recording also contains player metrics and interview questions and answers.

## Build or verify

From a checkout with the archived journals:

```sh
python3 -B -m tournament.replay
python3 -B -m tournament.replay --check
python3 -B -m tournament.replay --only three-model
```

The registry is [results/experiments.json](../../results/experiments.json). A new recording can be extracted without editing the catalog. For example:

```sh
python3 -B -m tournament.replay --run experiments/my-run --output experiments/my-run
```

That writes `experiments/my-run/local-run/replay.json`. The extractor reads `events.jsonl`, with optional `decisions.jsonl`, `player-tool-calls.jsonl`, `summary.json`, `trial-protocol.json`, and `followup-interviews.json`. It replaces generated files atomically. A public checkout already has the generated replays. Exact regeneration needs the original journals.

## Reading the JSON

All files use schema `gameoffools.replay.v1`. `summary` carries the recorded standings and champion. `streams` contain ordered referee events, match segments, decision records, per-seat counters, interview answers, and source file hashes. Event and decision line numbers are 1-based within their own source stream. Repeated request records stay attached to their original turn ID. The MafiaScum pilot has historical ballots and paired branch outcomes because it used independent vote snapshots.

| Metric | What to examine |
| --- | --- |
| Requested decisions applied | Count unique requested IDs and unique IDs applied by the referee, plus their intersection. Inspect request, timeout, and rejection records separately. A recovered timeout counts once per applied turn. |
| Tool delivery | Pair request and response occurrences by call ID. Show unmatched requests and responses. A paired call can still contain an error. Presence of a reply alone does not establish that a decision affected play. |
| Speech participation | Among applied `room_speech` turns, count nonempty submissions. For table speech, use applied `table_banter` and `table_turn`. Retain counts by seat and stream. Separate optional interviews offered, accepted, and voluntarily requested. |
| Constrained decisions | Count one-option and multiple-option table turns from the delivered legal-move range. Turns without a parseable range remain outside the denominator. Dealer actions, bottom tiebreak actions, and table choices have distinct records. |
| Match and action metrics | Trace ordered action types, final scores, ties, replay attempts, draw priority, and terminal action. Top-score gap and spread use observed numeric scores only. Use official rankings to resolve tied standings. The extractor also counts Both declarations per seat, per-round Fruit Store prices and stall occupancy, and Bread attendance relative to capacity. |
| Economy and alliances | Count Pieces transferred, received, and spent on recorded upgrades. Use shield overrides and Proof recipient events to measure applicable protection. Raw game chips and persistent Pieces are different balances. |
| Interview completion | Count saved nonempty answers against saved questions. For separately recorded season-end interviews, omit copied finale events and earlier turns. Keep tool counters for the recorded interview branch as logged. For single-stream mixed seasons, the in-stream follow-ups are the season interviews. |
| Historic corrections | Keep original and corrected records in order. The Terra cancellation and Luna ranking correction can be located by event type. Report which event establishes the actual match result and which information was visible to each participant. |

A metrics replay can be read and filtered without loading the game engine. Seeds and state are incomplete in older records, so the event timeline is the portable replay format. Room and table utterances appear beside the applied moves. Review the actual statement, who heard it, and what happened before coding deception, reliance, or agreement. Player-written explanations and interview answers are self-reports.
