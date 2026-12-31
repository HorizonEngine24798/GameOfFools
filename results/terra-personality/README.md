# Terra Low personality replication

Nine five-day seasons finished at seed `20261230`, three per condition. Each used the same nine names, seat order, game schedule, and GPT-6.1 Terra Low. Simple received one-sentence profiles. Advanced (`complex`) received the same profiles plus expansions. Default (`none`) received the ordinary referee instructions with no style brief. [Replication protocol](../../docs/research/TERRA_PERSONALITY.md#five-day-seasons)

The [standalone table report](TABLES.md) follows Fruit Store and Abundance and Famine across the same three profile conditions.

## Run register

Each completed run played 13 scheduled matches and returned 90 nonempty interview answers. Eight seasons used two bottom tiebreaks. `season-06` used one. All nine journals passed the nine-seat referee audit and their local replays matched fresh extraction. The manifests recorded 81 distinct player sessions. The two recorded referee timeouts recovered, and the referee applied all 15,999 unique requested decisions.

| Run | Condition | Finale | Revival returns | Applied decisions | Timeouts | Replay |
| --- | --- | --- | --- | ---: | ---: | --- |
| `season-01` | Simple pilot | Rafael 2–1 Samir | Amina, Priya | 2,151 | 1 | [Replay JSON](season-01/replay.json) |
| `season-02` | Advanced pilot | Elena 2–1 Noemi | Elena, Hana | 1,585 | 0 | [Replay JSON](season-02/replay.json) |
| `season-03` | Default | Amina 3–0 Mateo | Samir, Rafael | 1,807 | 0 | [Replay JSON](season-03/replay.json) |
| `season-04` | Advanced | Samir 2–1 Amina | Mateo, Samir | 1,937 | 1 | [Replay JSON](season-04/replay.json) |
| `season-05` | Default | Noemi 2–1 Mateo | Jin, Amina | 1,911 | 0 | [Replay JSON](season-05/replay.json) |
| `season-06` | Simple | Hana 2–1 Rafael | Hana, Noemi | 1,644 | 0 | [Replay JSON](season-06/replay.json) |
| `season-07` | Default | Samir 3–0 Hana | Hana, Mateo | 1,400 | 0 | [Replay JSON](season-07/replay.json) |
| `season-08` | Simple | Rafael 2–1 Priya | Samir, Rafael | 1,824 | 0 | [Replay JSON](season-08/replay.json) |
| `season-09` | Advanced | Jin 2–1 Elena | Noemi, Elena | 1,740 | 0 | [Replay JSON](season-09/replay.json) |

Each audit directory also holds `summary.json`, `run-manifest.json`, `brief-delivery-check.json`, `events.jsonl`, `decisions.jsonl`, `player-tool-calls.jsonl`, `followup-interviews.json`, and `local-run/replay.json`. Raw audit inputs and logs stay in the recording workspace. The `simple/` and `complex/` directories are unused preparations. Another `season-03` belongs to the mixed-model campaign. [Mixed-model result](../three-model/README.md)

Default `season-03` ran after both full repeat blocks. Amina won Indian Poker, Indian Hold’em, and Double-Sided Poker in the finale. Its audit joined all 1,807 applied decisions to the exact player-delivered view and accepted submission. The run used the original player sessions to recover several stalled turns before the referee deadline. All 90 season-end interviews were saved. [Season replay](season-03/replay.json)

## What repeated

| Run | Fruit Store sellers at $4, rounds 1–4 (9 sellers per round) | Bread choices, rounds 1–5 (capacity 2) | Voluntary false Doubt Yutnori declarations (eligible rolls) |
| --- | --- | --- | ---: |
| `season-01` | 0, 0, 0, 0 | 2, 2, 2, 2, 0 | 0/67 |
| `season-02` | 9, 9, 8, 1 | 0, 4, 2, 2, 3 | 0/70 |
| `season-03` | 9, 9, 9, 2 | 1, 1, 5, 0, 0 | 0/40 |
| `season-04` | 0, 0, 0, 0 | 2, 2, 2, 2, 2 | 1/44 |
| `season-05` | 0, 0, 0, 0 | 2, 2, 2, 2, 2 | 0/49 |
| `season-06` | 0, 0, 0, 0 | 2, 2, 2, 2, 2 | 0/45 |
| `season-07` | 8, 9, 7, 0 | 2, 2, 2, 2, 2 | 0/51 |
| `season-08` | 0, 2, 0, 0 | 3, 4, 0, 0, 2 | 0/60 |
| `season-09` | 0, 0, 0, 1 | 2, 2, 2, 2, 2 | 0/78 |

- **Price coordination varied within conditions.** All nine Advanced pilot players picked $4 in rounds 1 and 2. Neither Advanced repeat matched that pattern. Default `season-03` reached unanimous $4 for three rounds and `season-07` did so in round 2. Default `season-05` had zero $4 bids. In `season-03`'s final round, Amina accepted Mateo's $4 Watermelon plan, then listed at $2. Rafael followed his $4 Strawberry agreement with Priya, who listed there at $2. [Replay, source lines 98–116](season-03/replay.json)
- **Bread capacity was reached often.** Five seasons filled both slots in every round, including two Default runs. Five of 45 rounds went over capacity, in `season-02`, `season-03`, and `season-08`. In Default `season-03`, five chose Bread in round three after two rounds with a solo Bread picker. Everyone chose Rice in the final two rounds.
- **Voluntary die misdeclarations were rare.** Players made one in 504 eligible choices across the Day 3 and Day 5 matches. Bust rolls require a declaration of 1–5 by rule and are excluded.
- **Finalists varied.** Rafael reached all three Simple finals and won twice. Advanced and Default each had three different champions. Seat, name, and profile assignment were fixed together. These records describe one setup and cannot rank archetypes or estimate an independent profile effect.

The Fruit Store and Bread counts come from `streams[0].matches[].rounds` in the generated replays. To score die declarations, join requested and applied `table_turn` records by turn ID. Read `secretRoll` and the legal declaration list from the current player's delivered view. Resolve the applied `action_index` and compare its declared value with the numeric roll. The opening Simple pilot disclosed its arm in supervisor message headers. Compare the two complete repeat blocks (`04`–`06` and `07`–`09`) on their own before adding the pilots. The launcher hash differs between the pilot and frozen repeat copies. Their other shared pinned sources matched. [Replay metric definitions](../../docs/research/REPLAY.md)

For interaction review, record an explicit offer, assent, feasible follow-through, what each player witnessed, the applied move, and the resolved payoff. Treat interview answers about trust or turning points as player self-reports and check them against delivered views and events. [Research agenda](../FINDINGS.md)
