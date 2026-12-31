# Historical episode handoffs

These records preserve the decisions and instructions for earlier Luna and Terra runs. For a fresh run, use the [Codex trial runbook](../research/CODEX_TRIAL.md). For outcomes, open the [Luna](../../results/luna/README.md) or [Terra](../../results/terra/README.md) results. Some shell examples name the original recording layout. The [recording path map](experiment-paths.json) locates moved recordings.

## Luna Day 2 readiness assessment

This assessment predates the Day 2 launch. The completed season has a [results index](../../results/luna/README.md).

The initial preparation and launch steps are recorded in the [Day 2 handoff](#luna-day-2-launch-handoff).

This is a readiness assessment, not a command to launch Day 2. The source episode remains unchanged in `experiments/luna/season/day-01`.

### Recorded state

- Day 1 ended with Amara (`p1`) eliminated. Seven survivors remain: Linh (`p2`), Layla (`p3`), Lukas (`p4`), Youssef (`p5`), Minjun (`p6`), Chiara (`p7`) and Zuri (`p8`). Their respective Piece balances are 1, 1, 1, 1, 3, 6 and 1.
- The source checkpoint says day 1, subphase 5, finished, with Zombie Game and Black and White in the used-game sets. Its single-episode runner did not advance to the next morning or roll over daily memory.
- The source is protocol 2; the present trial start/resume code refuses protocols below 3, and reconstructs earlier decisions under the current rules. Day 1 used older game and tournament rules. Do not relabel its protocol, replay it through changed rules, or overwrite its evidence.
- Post-episode interviews occurred after the checkpoint. Their decisions and answers are recorded in the journal and follow-up artifact, but `episode_followups.py` loads the checkpoint and does not save it afterward. A continuation must explicitly decide how to carry each player's own interview experience and notebook changes without exposing confidential answers to others. Players were told that the episode was over, so a continuation announcement should explain the change and the new rules.

### Current Day 2 game selection

Calling the legacy selector with seven survivors, the saved used-game set and Day 2 seed selects `fruit_store`. This is an inspection of deterministic selection, not an announced or played match. It assumes those inputs remain unchanged. The proposed Day 2 continuation now instead pins `minus_auction`, with the broadcast-readiness gate enabled; see [selection](../DAY_2_SELECTION.json) and [player-count assessment](../games/BROADCAST_AUDIT.md#broadcast-game-selection-and-player-counts). Neither the continuation nor the seven-player auction is ready to run.

Fruit Store is not broadcast-faithful yet. The broadcaster specifies 13 players, two assigned fruit licenses per player, six fruit types, prices from 1,000 to 5,000 won, seller-count-based revenue, private cumulative income, four rounds and a one-time Secret or Change ability. The current engine differs on each of those mechanics except the round count. The 13-player license distribution needs an explicit seven-player adaptation with 14 licenses; different distributions alter competition and must be disclosed. See [broadcast audit](../games/BROADCAST_AUDIT.md) and [tvN's published rules](https://tvn.cjenm.com/ko/thegenius3/contents1/).

The one-episode configuration fixes Black and White as its Death Match. The selected Season 4 version uses a coin toss for opening lead, now implemented; the bounded draw-priority replay still differs from the broadcast. If continuation instead uses the ordinary multi-day selector, `indian_holdem` would be chosen with the current saved set and seed. Its latest listed S2 appearance was the final, with different opening stacks and fold penalties from earlier Death Matches; the current engine has material gaps under either version. Apply the latest final's mechanics and document any adaptation of its finale-specific advantages to a Death Match. Either path needs an explicit choice and a faithful duel implementation before play.

### Changes needed before launch

1. Build a **new continuation branch**, not a resume of the old episode. Record the source run, source checkpoint and journal hashes, old and new protocol versions and the rule-change boundary. Keep the original run read-only. Validate checkpoint and journal against the summary before importing.
2. Import all eight historical seats with Amara marked eliminated; only seven living seats may join as participants, move, speak, trade, receive game actions or be selected. Preserve each survivor's ID, Pieces, wins, own scratchpad and witnessed/private memory, public history, world state and used-game sets. Grant no access to another seat's private history, including interviews. Retaining the historical seat in state is distinct from requiring it to join the relay.
3. Initialize an explicit Day 2 boundary: reset finished and phase fields, clear stale Day 1 ranking and pending actions, handle the skipped night and daily memory rollover, and advance the simulation clock consistently. Checkpoint files currently do not serialize the orchestrator random generator's internal state; loading recreates it from the original seed. Define and log a new deterministic branch seed or preserve the original generator state via an independently verified reconstruction; do not claim exact uninterrupted randomness.
4. Change trial preflight and reconnect logic so it checks the living roster rather than demanding eight joined seats. Recover surviving players' own context and journals, preserve monotonic and unambiguous turn IDs, and avoid mixing the post-episode follow-ups into old referee replay. Reuse the same player conversations when available; if restored into new conversations, disclose that reconstructed context is not identical to uninterrupted memory. Seat access values must remain private.
5. Announce the new score, immunity, last-place and shield rules before decisions. Fix and test the selected Day 2 game's broadcast mechanics and document its seven-player adaptations; do the same for the chosen Death Match. The choice between fixed and ordinary Death Match selection is not determined by the checkpoint alone.
6. Set the intended season length. The saved five-day configuration would reach the Day 5 finale with four players if one player leaves on each of Days 2–4; `_run_day7_grand_finale` would then eliminate two by Piece ranking before the finale. If the intent is to narrow eight contestants one per day until two remain, a seven-day schedule (six Death Matches, then finale) avoids that cutoff. This scheduling decision is separate from the Day 2 launch.
7. Add a synthetic end-to-end continuation test with a copied fixture: verify seven required joins, elimination exclusion, exact balances and private-memory isolation, a legal Day 2 main match and duel, a single recorded elimination, and crash/restart behavior. Validate branch provenance and confirm original artifacts were not modified. Test all-shields behavior and the selected game's seven-player distribution.

No Day 2 player sessions or episode have been started by this assessment.

## Luna Day 2 launch handoff

**Historical handoff.** This records the state before Day 2. See the [completed Day 2 record](../../results/luna/README.md#daily-records) and the [runbook index](../README.md#ai-runbooks-and-handoffs) for future runs.

### Objective

Continue the recorded Day 1 episode with its seven surviving contestants. Do not
rerun Day 1. Preserve historical results and use the user's tournament rules:
highest-scoring first place is immune, lowest must enter the Death Match and
cannot buy a shield, and eligible shield buyers pay even when all buy shields.
If every eligible opponent buys, those shields are ineffective and the last
place player selects an opponent other than first place. Announce the rules to
players. Ties use the documented tournament tiebreaks.

### Verified source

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

### Main match and source audit

Day 2 uses seven-player GameOfFools Minus Auction and the two-player
Obsidian & Ivory duel on Node. The tournament preflight accepts these exact
adaptations. See [the rules and broadcast baselines](../DAY_2_MATCH_RULES.md) for
changes to auction currency, player count, and duel selection and replay.
The [catalog audit](../games/BROADCAST_AUDIT.md) records initial comparisons for
all 45 entries. Detailed verification of other games remains open.

### Prepared continuation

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

### Handover prompt

> Prepare the seven survivors for Day 2 from the verified continuation in
> `experiments/luna/season/day-02`. Run `preflight-day2`, then reconnect the seven GPT-6 Luna Medium player
> seats through the active session. Preserve each seat's own archived context.
> Use the current immunity, mandatory last-place Death Match and shield rules.
> Wait for launch authorization before starting play.

## Luna Day 3 launch handoff

**Historical handoff.** This records the state before Day 3. See the [completed Day 3 report](../../results/luna/reports/DAY_3_REPORT.md) and the [runbook index](../README.md#ai-runbooks-and-handoffs) for future runs.

### Objective

Continue the recorded tournament with the six Day 2 survivors. Complete Day 3,
including both Death Matches and the exit and survivor interviews. Preserve the
recorded results and player histories from Days 1 and 2. The schedule and rules
for later days are in [Days 3–5](../DAYS_3_TO_5.md).

The current request prepared this handover and the continuation. It did not
authorize starting Day 3. Wait for the user's instruction to run it.

### Prepared continuation

The Day 3 directory is `experiments/luna/season/day-03`. It was prepared from the
completed `experiments/luna/season/day-02` run. The six survivors and their
starting Piece balances are Linh `p2` with 1, Layla `p3` with 1, Lukas `p4`
with 3, Youssef `p5` with 1, Minjun `p6` with 3, and Chiara `p7` with 4.
Amara and Zuri are eliminated and have no Day 3 credentials.

The baseline imports the Day 2 checkpoint and both days' decision journals.
The continuation manifest records source file hashes and the previous 1,420
applied turns. Day 3 starts at turn 1,421. Source hashes matched at preparation.
All six saved notebooks matched the Day 2 checkpoint. Each survivor could read
their own sampled turns from both days, while cross-seat turn lookups failed.
The first-turn notebook briefing was checked for all six seats using a copy of
the prepared baseline.

The directory uses protocol 4. It sends the engine's complete redacted private
game view on each game turn. The first turn presents the player's own saved
notebook, alongside their public updates and witnessed-event digest. Full prior
turns remain available through that seat's `read_history` tool. The morning
announcement includes the match setup and rules before pre-match discussions.
Protocol 3 runs retain their earlier presentation behavior.

The game checks passed when the continuation was prepared. All six seats were
waiting to join. Preflight returns status 1 until they join.

```sh
python3 -B -m tournament.codex_trial preflight-next --run-dir experiments/luna/season/day-03
```

### Schedule and decisions

Day 3 uses six-player Minus Auction, then Obsidian & Ivory and Black and White 2
Death Matches. Four contestants survive. The same Main Match ranking applies to
both duels. First place is immune for the day. The lowest-ranked survivor must
fight in each duel. Other candidates are considered from the bottom upward and
may spend two Pieces on a shield for that duel. If every eligible opponent buys
a shield, the purchases stand, the shields provide no protection, and the
mandatory duelist chooses an opponent other than first place. The first duel's
winner can be selected for the second duel. The two duels run consecutively,
with no extra roaming window between them.

The auction keeps the Day 2 adaptation. Six players each receive nine auction
chips, separate from Pieces, and play 32 lots. Its balance at six players has
not been established. Preserve the saved schedule unless the user requests a
change. No extra personality instructions or strategic advice should be added.

For the Day 2 main match, Youssef was forced to take the 18 at turn 1133, then
received one chip. His next take of 5 was voluntary. On turns 1135–1154, pass
remained legal, but he repeatedly stated that he had zero chips and took each
cube. Earlier reports that those later takes were forced are incorrect. The
record does not establish why he lost track of his chip.

### Session launch

Check the active session for the `gameoffools-player` role, the three
GameOfFools MCP tools and capacity for six GPT-6 Luna Medium players plus the
supervisor. The Codex CLI has been reported unable to run these player models.
Use the active session's player agents.

Point the MCP server at the absolute `experiments/luna/season/day-03` path. If the
session cannot inherit `GAMEOFFOOLS_RUN_DIR`, the documented owner-only routing
map under `experiments/luna-five-day` can route the six access values to the
Day 3 directory. Preserve existing routes. Read values locally without printing
them. Give each player only their own fresh value from
`experiments/luna/season/day-03/seat-access.local.json` and no inherited supervisor
history. Each should call `next_turn` and follow the referee. These are new
conversations with restored seat-specific records, unless the original player
conversations are demonstrably available and deliberately resumed.

Once the user has authorized play, wait for all six seats to join and rerun
preflight. Start only when it reports ready.

```sh
python3 -B -m tournament.codex_trial start --run-dir experiments/luna/season/day-03
```

Supervise through both duels and interviews. For interruption recovery, use
`prepare-resume` and `resume` on the same directory. Follow the recovery
instructions in [the trial guide](../research/CODEX_TRIAL.md#choose-a-format), including the distinction
between retaining an existing conversation and restoring a new one.

### Recording and review

The relay writes `decisions.jsonl`, `events.jsonl` and the owner-only
`player-tool-calls.jsonl` in the Day 3 directory. The tool log includes requests
and responses with seat values redacted. Decisions include submitted
`private_thought`, speech and notebook updates. Check completed request/response
pairs and requested/applied turns after the run. Do not expose player notebooks,
confessionals or credentials to another contestant.

The host's automatic approval review occurs before the relay. A blocked call may
therefore be absent from the relay logs. Ask players to report the exact approval
error and turn ID to the supervisor without their decision or access value.
Record the incident and follow the approval result. Do not bypass a rejection.
The relay cannot capture model-internal reasoning. Check the routing root for
misdirected invalid-access calls and preserve relevant records with the run.

Compare Day 3 behavior with the previous days using the actual prompts and
applied decisions. Distinguish choices from forced actions, chance, game rules
and claims made by players. Track whether players use earlier events and current
resources, and whether shared conversational patterns persist. A single
continuation cannot establish a model-wide behavioral tendency.

## Luna Day 4 launch handoff

**Historical handoff.** This records the state before Day 4. See the [completed Day 4 report](../../results/luna/reports/DAY_4_REPORT.md) and the [runbook index](../README.md#ai-runbooks-and-handoffs) for future runs.

### Objective and authorization

Continue the recorded tournament from the completed Day 3 run, observe the
questions below, and ultimately produce two finalists. The canonical schedule
and adaptations are in [Days 3–5](../DAYS_3_TO_5.md); this handover does not
change them. The request that created this document authorized preparation,
not Day 4 play. Wait for the user's instruction before connecting players or
starting the referee.

### Prepared state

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

### Fixed schedule and rule consequence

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
interviews still occur. See [Days 3–5](../DAYS_3_TO_5.md) for the full rules.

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

### What to examine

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

### Launch and supervision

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
procedure in [the trial guide](../research/CODEX_TRIAL.md#choose-a-format). If the referee halts,
use `prepare-resume` and `resume` on this same directory; use
`--keep-seat-context` only for the same player conversations. New restored
conversations are a different continuity condition.

Ask players to report an approval error and turn ID without their decision or
credential. The automatic approval review happens before the relay, so blocked
calls may be absent from the journal. Record incidents and follow the exact
approval result; do not bypass a rejection. Day 1 had recovered turn timeouts,
Day 2 had an approval rejection outside the relay, and Day 3 had an approval
timeout plus two recovered referee timeouts. These are distinct mechanisms.

### Completion and handover

Verify `status` is `finished`, exactly two survivors remain, both scheduled
duels and required interviews are recorded, and the ranking, selections, Piece
balances and scores agree across the checkpoint, events and summary. Check
request/applied turn IDs and tool request/response pairs, inspect any failures,
and preserve routing-root incidents belonging to this run. Keep private
artifacts owner-only. Write a compact evidence-backed Day 4 report with the
observations above, then prepare Day 5 only when requested. Day 5's three-game
finale is already specified in [Days 3–5](../DAYS_3_TO_5.md).

### Ready-to-paste continuation request

> Run Day 4 from `docs/luna/history/DAY_4_HANDOVER.md` and the prepared
> `experiments/luna/season/day-04` continuation. Use four independent GPT-6 Luna Medium
> session players, preserve the fixed schedule and private seat histories,
> supervise both Death Matches and all interviews, and report the requested
> observations and the two finalists.

## Terra Day 1 launch handoff

**Historical handoff:** This run is no longer prepared for launch. The original
run halted after an incorrect duel announcement; a user-approved branch replayed
the completed prefix and finished Day 1. The [season and interviews](../../results/terra/README.md)
are complete. See the [two-day comparison](../../results/terra/reports/TWO_DAY_COMPARISON.md)
and [original halt report](../../results/archive/TERRA_HALT.md).
Do not relaunch or overwrite the original run.

The instructions below record the original launch approval for the prepared Day 1 run, follow-up interviews, and Luna comparison. See the [runbook index](../README.md#ai-runbooks-and-handoffs) for future runs.

### Objective

Continue `experiments/terra/archive/day-01-halted` with eight independent
`gameoffools-terra-player` subagents, each using `gpt-6.1-terra` at low reasoning
effort. Use the active session's agents and the GameOfFools MCP tools. Follow
[`CODEX_EPISODE_RESTART.md`](../research/CODEX_TRIAL.md) for game procedure,
recovery, interviews, and evidence, subject to the run-specific instructions
below. Do not use `codex exec` or the standard Luna-hardcoded launcher.

### User-approved isolation boundary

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

### Prepared state and launch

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

### Evidence and comparison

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

### Original launch request

> Read `docs/TERRA_LOW_DAY1_HANDOFF.md` and carry out the authorized prepared
> Terra-low Day 1 run through completion and interviews. Compare the results with
> the earlier Luna run. Follow the user-approved isolation boundary in that file.
