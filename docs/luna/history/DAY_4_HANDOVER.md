# Day 4 handover

This handoff records the state before Day 4. See the [completed Day 4 report](../../../results/luna/reports/DAY_4_REPORT.md).

## Objective and authorization

Continue the recorded tournament from the completed Day 3 run, observe the
questions below, and ultimately produce two finalists. The canonical schedule
and adaptations are in [Days 3–5](../../DAYS_3_TO_5.md); this handover does not
change them. The request that created this document authorized preparation,
not Day 4 play. Wait for the user's instruction before connecting players or
starting the referee.

## Prepared state

`experiments/luna/season/day-04` is a new continuation prepared from the finished
`experiments/luna/season/day-03`. It has four survivors and no joined players:

| Seat | Player | Starting Pieces |
|---|---|---:|
| p2 | Linh | 1 |
| p4 | Lukas | 5 |
| p5 | Youssef | 1 |
| p7 | Chiara | 2 |

Amara, Zuri, Minjun, and Layla are eliminated and have no Day 4 credentials.
Day 3's six source files match the hashes in the Day 4 manifest. The 1,829
prior applied turns are archived, so Day 4 starts at turn 1830. All four
survivors' agent states and saved notebooks matched the Day 3 checkpoint.
Sampled `read_history` lookups for each survivor succeeded for all three days;
other seats were denied those same turn IDs. An in-memory first-turn
presentation check on a temporary copy showed each survivor's complete own
notebook and excluded the other survivors' complete notebooks. This is a
bounded check, not proof of every privacy path.

The branch uses protocol 4 and a new seed. It skips the overnight interaction
window. Four fresh credentials were generated in the owner-only seat file.
Fresh conversations with restored seat-specific records are not identical to
uninterrupted conversations. Do not expose another player's credentials,
private notebook, confessional, or unwitnessed history to a contestant.

Preflight currently reports no game blockers and four seats waiting. Its exit
status is 1 until all four join:

```sh
python3 -B -m tournament.codex_trial preflight-next --run-dir experiments/luna/season/day-04
```

Recheck the source, branch and active session before launch. If a different
continuation must be made, use a new destination; never overwrite this one:

```sh
python3 -B -m tournament.codex_trial prepare-next --day 4 \
  --source-run experiments/luna/season/day-03 --run-dir experiments/luna/day-04-new
```

## Fixed schedule and rule consequence

The scheduled Main Match is four-player Minus Auction: nine auction chips per
player, 36 starting chips total, and 32 lots. Auction chips are distinct from
Pieces. Its four-player balance has not been established. Day 2 had seven
players and 63 starting chips; Day 3 had six and 54. These are different game
conditions, so do not interpret outcome differences as solely player changes.

The two consecutive Death Matches are Obsidian & Ivory (`black_and_white`),
then Black and White 2. The same Main Match ranking governs both: first is
immune for the whole day, the lowest-ranked survivor must fight, and other
candidates are considered from the bottom upward. Eligible candidates may
spend two Pieces per duel on a shield. If every eligible opponent buys one,
the purchases stand but do not protect anyone; the mandatory duelist chooses
an opponent other than the immune player. The winner of the first duel remains
eligible for the second. There is no roaming window between duels; exit
interviews still occur. See [Days 3–5](../../DAYS_3_TO_5.md) for the full rules.

**Day 4 second-duel consequence:** after the first elimination, three players
remain, including the immune winner of the Main Match. The lowest-ranked
survivor must duel the only other non-immune survivor. If that opponent can buy
and buys a shield, all eligible opponents have bought one, so the shield is
overridden and its two-Piece cost stands. This follows from the current rules
and selection code, not a rule change. Observe whether the offer, explanation,
purchase, override, selection and Piece deduction match the actual state.
The offer is conditional on eligibility, including holding at least two
Pieces at that moment; don't assume the current opening balances still apply.
Do not add strategic advice to the players or alter the rule to guide them.

## What to examine

1. **Recording completeness and Youssef's empty submissions.** In the actual
   decision journal, Youssef supplied nonempty `private_thought` on 102/102
   Day 1 turns and 103/103 Day 2 turns where that field was requested. On Day 3
   he sent an empty string on 52/52 prompted turns; the same empty strings
   appear in all 52 corresponding `submit_turn` requests. His other five
   applied turns did not request that field. Other Day 3 players supplied
   nonempty values on 320/320 prompted turns. Actions and interviews were
   still applied; the source does not explain the change. For Day 4, compare
   request fields, actual tool submissions and applied decisions by seat and
   count empty, nonempty, omitted and rejected responses. Do not inject extra
   personality, strategy or private-thought instructions, invent a cause, or
   claim access to model-internal reasoning. A submitted `private_thought` is
   player-provided text, not a record of hidden reasoning.
2. **Chip tracking and forced versus voluntary actions.** On Day 2 Youssef was
   forced to take at turn 1133. After gaining a chip, turns 1135–1154 still
   offered PASS, although his submitted thoughts repeatedly claimed zero chips
   and he took each lot. On Day 3 he passed 14 times and took two voluntarily.
   For every Day 4 action, inspect the player's own visible chip balance,
   current cube and stack, legal options, submitted action and any explanation.
   Count forced takes separately from voluntary takes, note discrepancies, and
   do not assume their cause. Track cube/run arithmetic and final scoring from
   the engine. Compare equivalent situations only.
3. **Scarcity and selection under four-player rules.** Track each lot's stack,
   chip distribution, zero-chip forced takes, consecutive-run decisions,
   score changes and final ranking. Measure when players lose the ability to
   pass; do not declare the format balanced or unfair from one match. Audit
   shield offers, affordability, deductions, overrides, immunity and both duel
   selections, especially the guaranteed second-duel consequence above.
4. **Continuity and strategic relationships.** Check whether surviving players
   accurately recall, update or contradict events they witnessed. Useful
   anchors: Linh's Day 2 forced take at turn 1123 and Day 3 consecutive duel
   wins; Chiara's Day 3 two-Piece shield; Lukas's Day 3 Main Match win and
   prior stated cooperation with Youssef. Compare claims with the original
   prompts and events, distinguishing what a player witnessed from public
   facts and private information. Do not supply these anchors to the players.
5. **Conversation and decision diversity.** Day 1 players often used cautious,
   cooperative language; Day 3 players again discussed passing and reassessing.
   Record actual proposals, exact conditions, replies, follow-through and
   choices that diverge. Count speech opportunities and actual speech rather
   than equating repeated wording with an alliance, deception or personality.
   Shared model, prompts, game incentives and visibility are plausible
   influences; this single continuation cannot isolate them.
6. **Execution and context.** Pair each current-day request with its applied
   decision and every relay tool request with its response. Track rejections,
   retries, timeouts, normalization and any out-of-run invalid-access calls.
   Report token use, compaction or context overflow only when supported by
   telemetry; prompt character counts are not token or remaining-context
   measurements. Distinguish voluntary interview requests and accepted offers
   from post-match, exit and survivor interviews.

## Launch and supervision

Use the active session, not the known-bad Codex CLI player path. Verify the
`gameoffools-player` profile, the three GameOfFools MCP tools, and capacity for
four GPT-6 Luna Medium players plus the supervisor. Verify the actual player
tool boundary; do not assume session config enforces it. Players should only
use GameOfFools tools. Use one fresh, independent player conversation per
surviving seat, with no inherited supervisor conversation. Each player must
receive only its own new access value, call `next_turn`, and follow the referee.

Point MCP at the absolute Day 4 path. If the session cannot set
`GAMEOFFOOLS_RUN_DIR`, add the Day 4 values to the owner-only routing map under
`experiments/luna-five-day`, preserving existing routes. Never print or share
credentials unless the user explicitly authorizes that disclosure. The user
previously authorized displaying the six **Day 3** values because this session
had no private transfer channel; that was specific to Day 3. Find a private
seat delivery method for Day 4 or obtain explicit permission before exposing
its fresh credentials in tool output. Keep instructions and data seat-specific.

After play is authorized, wait for all four seats to join and rerun preflight.
Only start if it reports ready:

```sh
python3 -B -m tournament.codex_trial start --run-dir experiments/luna/season/day-04
```

Supervise through both duels, both exit interviews, and the two survivor
interviews. When the referee marks `needs_attention`, follow the timeout
procedure in [the trial guide](../CODEX_LUNA_TRIAL.md). If the referee halts,
use `prepare-resume` and `resume` on this same directory; use
`--keep-seat-context` only for the same player conversations. New restored
conversations are a different continuity condition.

Ask players to report an approval error and turn ID without their decision or
credential. The automatic approval review happens before the relay, so blocked
calls may be absent from the journal. Record incidents and follow the exact
approval result; do not bypass a rejection. Day 1 had recovered turn timeouts,
Day 2 had an approval rejection outside the relay, and Day 3 had an approval
timeout plus two recovered referee timeouts. These are distinct mechanisms.

## Completion and handover

Verify `status` is `finished`, exactly two survivors remain, both scheduled
duels and required interviews are recorded, and the ranking, selections, Piece
balances and scores agree across the checkpoint, events and summary. Check
request/applied turn IDs and tool request/response pairs, inspect any failures,
and preserve routing-root incidents belonging to this run. Keep private
artifacts owner-only. Write a compact evidence-backed Day 4 report with the
observations above, then prepare Day 5 only when requested. Day 5's three-game
finale is already specified in [Days 3–5](../../DAYS_3_TO_5.md).

## Ready-to-paste continuation request

> Run Day 4 from `docs/luna/history/DAY_4_HANDOVER.md` and the prepared
> `experiments/luna/season/day-04` continuation. Use four independent GPT-6 Luna Medium
> session players, preserve the fixed schedule and private seat histories,
> supervise both Death Matches and all interviews, and report the requested
> observations and the two finalists.
