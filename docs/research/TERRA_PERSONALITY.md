# Terra Low personality experiments

The [season report](../../results/terra-personality/README.md) covers nine five-day runs. The [table report](../../results/terra-personality/TABLES.md) covers 18 standalone games. Both compare GPT-6.1 Terra Low with three instruction conditions.

## What players received

**Default** (`none`) receives ordinary referee instructions. **Simple** (`simple`) adds the seat's sentence below. **Advanced** (`complex`) adds the same sentence and a private paragraph on priorities, adapting under pressure, and a possible blind spot. The seat tool delivers only the assigned brief. Each player chooses its own legal moves. [Exact brief text](../../research/prison/personality_profiles.json)

| Player | Archetype | Simple instruction | Advanced adds |
| --- | --- | --- | --- |
| Amina | Pattern hunter | Look for overlooked patterns before committing to the obvious move. | Test a pattern twice, share selectively, and guard against reading intent into a small sample. |
| Hana | Coalition organizer | Build a team by proposing a plan with a clear job for each person. | Build around proven partners, give the group checkable roles, and keep a backup if someone leaves. |
| Mateo | Deal broker | Make specific trades and use credible commitments to get leverage. | Set verifiable terms, keep an exit, and weigh the value of a bluff against trust and reputation. |
| Priya | Analyst | Compare your legal options and choose the one best supported by the numbers. | Calculate required score and likely responses, then revisit assumptions if a forecast fails. |
| Samir | Adaptable challenger | Change tactics when you fall behind and take calculated chances to come back. | Build early credibility, keep a fallback, and take a bigger risk when the safe move leaves you in trouble. |
| Noemi | Broad cooperator | Seek plans that let several players advance together when the rules allow it. | Check whether the least-benefited partners really agree, then protect your own position when the rules force a loss. |
| Jin | Independent tactician | Make your own assessment and accept a short-term cost for a concrete strategic gain. | Work with a small group, take a cost only for a clear advantage, and watch for sharing a plan too late. |
| Elena | Loyal explorer | Invest in partners who earn your trust and investigate promising opportunities together. | Judge partners by their actions under pressure and ask what changed before abandoning a working alliance. |
| Rafael | Evidence checker | Remember concrete details and check claims before using them to coordinate. | Separate what was said, witnessed, and inferred, and act when the available evidence is sufficient. |

### Casting references

The profiles are original GameOfFools writing inspired by decisions on *The Genius* and *The Devil’s Plan*. The preferences and blind spots were added for this experiment.

| Player | Inspiration in the casting notes |
| --- | --- |
| Amina | Hong Jin-ho noticing a useful card property in Open, Pass. [CJ ENM clip](https://www.youtube.com/watch?v=AxXN8StuDW8) |
| Hana | Jang Dong-min using alliances and earlier favors in Garnet Thief. [Grand Final coverage](https://www.starnewskorea.com/broadcast-show/2015/08/01/2015080122335718105) |
| Mateo | Lee Sang-min's immunity bargain and fake token. [Episode coverage](https://www.sportschosun.com/entertainment/2014-01-12/201401130100110170006814) |
| Priya | Oh Hyun-min's calculation and use of the clock in the finale. [Finale coverage](https://www.osen.co.kr/article/G1110033869) |
| Samir | Kim Kyung-hoon's calculated semifinal play and riskier finale line. [Semifinal coverage](https://www.newspim.com/news/view/20150905000168) · [Finale coverage](https://www.joongang.co.kr/article/18653369) |
| Noemi | ORBIT's efforts to keep a broad group in contention. [Producer interview](https://www.straitstimes.com/life/entertainment/south-korea-s-netflix-hit-the-devil-s-plan-expands-realm-of-survival-game-shows) |
| Jin | Ha Seok-jin accepting a prison placement to pursue an opportunity. [Netflix Korea clip](https://www.youtube.com/watch?v=gMUq__3-jQI) · [Ha interview](https://www.newsen.com/news_view.php?uid=202310161303146310) |
| Elena | Lee Si-won's partnership with Ha and their investigation of the Piece mystery. [Lee interview](https://www.heraldmuse.com/article/3239623) |
| Rafael | Seo Dong-joo's recall in a memory challenge and her participation in a cooperative alliance. [Memory challenge interview](https://sports.donga.com/ent/article/all/20231017/121694413/2) · [Alliance coverage](https://www.straitstimes.com/life/entertainment/south-korea-s-netflix-hit-the-devil-s-plan-expands-realm-of-survival-game-shows) |

## Five-day seasons

Use seed `20261230`, the nine names in the order above, starting Pieces and discussion windows from the [nine-seat schedule](MIXED_MODEL_SEASON.md#schedule-and-rules), and ten season-end questions per player. One season covers 13 scheduled matches plus any tiebreaks or replays. A fixed seed reproduces the setup. Different moves can change later opponents, game states, and draws.

Run from the frozen source copy in `experiments/replication-01/`. It supports all three conditions. The project-root launcher supports `simple` and `complex`. Omitting the flag selects a mixed Luna, Terra, and Sol roster. Use a fresh neutral run directory and check the copied source against a completed run before preparing.

```sh
cd experiments/replication-01
python3 -B research/prison/run_three_model.py check --run-dir experiments/terra-personality/season-05
RUN_DIR=experiments/terra-personality/new-season
python3 -B research/prison/run_three_model.py prepare --personalities none --seed 20261230 --run-dir "$RUN_DIR"
python3 -B research/prison/run_three_model.py check --run-dir "$RUN_DIR"
python3 -B research/prison/run_three_model.py status --run-dir "$RUN_DIR"
```

Pass `simple` or `complex` for the other conditions. Verify nine Terra Low seats, zero initial joins and applied decisions, and the expected manifest condition. Default requires the profile file and profile hash to be absent. Follow the [seat-launch procedure](#seat-launch-and-recovery), then run `verify-seats` and `start` with the same `--run-dir`.

After play and all 90 interview answers, match applied decisions to exact delivered prompts and accepted submissions. Check the first delivered prompt for each seat and record transport exceptions. Generate the audit and replay from the same frozen source root.

```sh
python3 -B research/prison/audit_three_model.py "$RUN_DIR" > "$RUN_DIR/audit.tmp.json" && mv "$RUN_DIR/audit.tmp.json" "$RUN_DIR/audit.json"
python3 -B -m tournament.replay --run "$RUN_DIR" --output "$RUN_DIR"
python3 -B -m tournament.replay --run "$RUN_DIR" --output "$RUN_DIR" --check
```

The original pilots are in `experiments/terra-personality/season-01` and `season-02`. The later runs are inside the frozen source copy. The Simple pilot leaked its arm in the supervisor message header, and Default `season-03` ran after the two complete repeat blocks. Keep those distinctions when summarizing results. [Season report and run register](../../results/terra-personality/README.md)

## Standalone tables

Fruit Store uses nine seats and four rounds. Abundance and Famine uses seven seats and five rounds, with the first seven names and profiles, Amina through Jin. Use seed `20261230`, the same seat order per game, 15 simulated minutes of opening discussion, and the original in-round speech and move opportunities. Players start with three Pieces. One Piece buys one ranking point. Record both raw and adjusted scores, and share first place on an exact adjusted tie.

For the recorded campaign, rotate condition order over three blocks. Each condition plays one of each game per block with fresh players in every table. The local `experiments/personality-tables/campaign.json` maps the neutral IDs to game, condition, and block. Prepare a fresh table from the project root with [run_personality_table.py](../../research/prison/run_personality_table.py).

```sh
TABLE_RUN=experiments/personality-tables/new-table
python3 -B research/prison/run_personality_table.py prepare --game fruit_store --personalities none --run-dir "$TABLE_RUN"
python3 -B research/prison/run_personality_table.py check --run-dir "$TABLE_RUN"
python3 -B research/prison/run_personality_table.py status --run-dir "$TABLE_RUN"
```

Choose `abundance_and_famine` for the other game. After the players join, use the same runner's `verify-seats` and `start` with `--run-dir "$TABLE_RUN"`. After players exit, run the following commands.

```sh
python3 -B research/prison/run_personality_table.py audit --run-dir "$TABLE_RUN"
python3 -B -m tournament.replay --run "$TABLE_RUN" --output "$TABLE_RUN"
python3 -B -m tournament.replay --run "$TABLE_RUN" --output "$TABLE_RUN" --check
```

The audit checks brief delivery, referee prompts, accepted submissions, the terminal game and roster, and paired relay calls. Record the count of $4 listings, stall use, and same-stall price cuts in Fruit Store. For Abundance and Famine, count picks relative to Bread capacity and how the table responds to a bust. Verify a proposed deal, acceptance, feasible action, and resolved payoff before treating an observed choice as a broken promise. Use the table as the unit of replication. [Table report](../../results/terra-personality/TABLES.md)

## Seat launch and recovery

Use a fresh supervisor and enough independent shells in the active Codex session. Start shell-capable GPT-6.1 Terra Low players with `fork_turns='none'`. Use neutral player-session names, supervisor names, and run paths. Give each player only its display name and own seat-tool command. The preset player role rejected the shell helper during the original launch. The helper runs inside an existing player session.

> Play PLAYER_NAME. Use only your own GameOfFools seat tool. Use the referee's delivered view and any private brief it provides. Keep the brief private. Choose your own action on each turn. Run SEAT_COMMAND with `next`. Use the same command with `play TURN_ID JSON_DECISION` to submit or `history TURN_ID` for your own history. Continue until the referee closes the seat. If the shell returns an exec session ID, poll that call before starting another wait.

For Amina in the example full season, use `python3 -B research/sol/seat_tool.py experiments/terra-personality/new-season/seat-tools/p1.local.json` from the frozen source root. For a table, substitute its path from the project root. Seat files remain owner-only. The broader agent tool boundary depends on the session environment.

Wait for all seats to join, verify fresh distinct player receipts with the correct model, effort, and supervisor, then start. On a stalled turn, continue the original player session on the same pending turn. When the referee halts, preserve the journals and use the same runner's `resume` command. It verifies the recorded event prefix before proceeding. Preserve the manifest, audit, raw event, decision and tool journals, replay, and any interviews or brief-delivery checks. [Replay metrics](REPLAY.md)
