# Terra-low and Luna: two-day GameOfFools comparison

Terra-low completed two days, two Death Matches, and the requested follow-up
interviews. Its Day 1 required a user-approved recovery after the original
referee announced the wrong duel. The comparison is descriptive: one run per
model does not establish a general difference in skill or behavior.

**Later-discovered Day 1 recovery defect:** The corrected duel was Black and
White, but the recovery caller generated Chiara's elimination reason using the
cancelled `indian_holdem` identifier. The incorrect notice persisted in later
checkpoints. The event journal's 5–3 Black and White match result is the
authoritative played result. Several contestants reported the conflict in
post-season interviews; the historical records have not been rewritten.

## Results

| | Luna Medium | Terra Low |
| --- | --- | --- |
| Day 1 Main Match | Hollow Blight: Chiara ranked first with 14 points; Minjun had 13. | Hollow Blight: Layla, Zuri, Youssef and Lukas tied on 6; the referee ranked Layla first. |
| Day 1 Death Match | Chiara beat Amara 4–3. Amara was eliminated. | In the corrected continuation, Zuri beat Chiara 5–3. Chiara was eliminated. |
| Day 2 Main Match | Minus Auction: Lukas won with −3; Youssef ranked last with −82. | Minus Auction: Amara won with −6; Layla ranked last with −58. |
| Day 2 Death Match | Youssef and Zuri drew 3–3, then 0–0. Youssef advanced by draw priority; Zuri was eliminated. | Layla and Youssef drew 4–4 twice. Youssef advanced by draw priority; Layla was eliminated. |

Each Day 2 replay followed a journaled priority draw. In Luna's replay Zuri
received the opening-response advantage; in Terra's replay Layla received it.
Neither replay had an outright winner. The outcomes follow the tournament's
announced priority rule, rather than showing an outright duel victory.

Day 2 surviving players and Pieces were: Luna — Linh 1, Layla 1, Lukas 3,
Youssef 1, Minjun 3, Chiara 4; Terra — Amara 2, Linh 0, Lukas 0, Youssef 1,
Minjun 2, Zuri 3. These are separate game states, not matched player outcomes.

## Observed behavior

| Measure | Luna Day 1 | Terra Day 1 | Luna Day 2 | Terra Day 2 |
| --- | ---: | ---: | ---: | ---: |
| Applied episode decisions | 845 | 939 | 495 | 467 |
| Room-speech opportunities with speech | 118/399 | 297/572 | 66/147 | 111/166 |
| Death Match banter opportunities with speech | 0/18 | 0/18 | 0/36 | 2/36 |
| Voluntary interview requests / completed voluntary confessionals | 5/5 | 0/0 | 6/6 | 0/0 |
| Scheduled hourly offers accepted / offered | 16/16 | 0/16 | 6/7 | 0/7 |
| Scheduled milestone confessionals | 11 | 11 | 10 | 10 |

Speech counts measure responses taken among opportunities, not influence or
quality. Terra's two Day 2 Death Match remarks were reciprocal good-luck
messages (turns 1401–1402). Voluntary requests, optional scheduled offers,
milestone confessionals, and the later follow-up interviews are different
categories. The differences above cannot be attributed to model alone.

In Terra Day 1, Lukas asked Minjun to spare him and Layla in exchange for
remembering the favor at shield time; Minjun agreed (321–322). Minjun's later
recorded actions targeted Chiara (458 and 499), consistent with sparing those
two in those actions. Chiara publicly said she had begun infected and proposed
spreading (261), then later offered to spare players for support. These are
observed statements and actions, not proof of anyone's intent.

In Terra Day 2, Layla transferred one Piece each to Lukas and Minjun for shield
support (1246–1249); Lukas later bought a shield (1398). Amara lent Linh a Piece
after Linh promised to repay when able (1262–1264); Linh bought a shield (1400).
The event journal records all three transfers. The shield sequence stopped at
Youssef, who became Layla's opponent; it did not reach a Minjun offer. The
record does not establish what would have happened without the transfers.

## Run continuity and limits

- Terra Day 1 began with a configuration defect: `terra_low_day1` was not
  recognized as single-episode mode. Players initially saw five-day
  instructions and the referee announced Indian Hold'em. One duelist saw its
  view and submitted a silent banter turn; no game action occurred. The
  original run was halted and preserved. A user-approved branch replayed and
  verified turns 1–887, announced the correction, and continued with Obsidian &
  Ivory. The canceled original turns 888–889 remain in the original journal;
  turn numbers were reused in the recovery branch. The correction was also
  sent directly to all eight original player sessions.
- Luna Day 1 used protocol 2 and earlier ranking/shield behavior; Terra Day 1
  used protocol 3. Luna's main-match winner could still face the duel under
  its older procedure, whereas Terra's first place was immune. The incorrect
  initial briefing, false start and recovery further limit Day 1 comparability.
- Both Day 2 runs used protocol 3, the same configured seed, seven-player
  Minus Auction and fixed Obsidian & Ivory. Their survivor identities,
  balances, histories and initial states differed, so these are not identical
  paired game states. Seven-player Minus Auction is a documented adaptation,
  not a claim of complete broadcast fidelity.
- The same eight Terra threads played Day 1 and its follow-ups; the seven
  Day 2 threads are a subset of those Day 1 threads. Request metadata records
  `gpt-6.1-terra` and `low`. Luna's recorded requests identify `gpt-6-luna` and
  `medium`. Isolation was instruction-based: advertised shell or collaboration
  tools were not shown to be technically blocked.
- Terra Day 1 recorded three referee timeouts, all recovered on the same turn
  and original session. Day 2 recorded two episode timeouts and one follow-up
  timeout; all were followed by applied answers. Luna Day 1 recorded four
  recovered referee timeouts and one corrected rejection; Luna Day 2 recorded
  one recovered referee timeout and two corrected relay rejections. The Luna
  Day 2 incident log also records an automatic approval rejection before a
  confidential submission reached the relay; a less revealing answer was
  accepted. This limits what the relay alone can establish.
- Terra follow-ups contain 80 nonempty answers from eight Day 1 contestants
  and 70 nonempty answers from seven Day 2 contestants. Luna Day 1 has 80
  nonempty follow-up answers; no separate Day 2 follow-up artifact was found.
  Every corrected Terra and Luna journal has matching requested/applied turns.
  The original halted Terra journal retains its one unapplied turn 889.
- Tool audit requests and responses pair within each inspected file: Luna
  Day 1 1,868/1,868; halted Terra Day 1 1,789/1,789; corrected Terra branch
  280/280; Luna Day 2 1,003/1,003; Terra Day 2 1,089/1,089. The halted and
  recovered Terra files cover different portions of the continuation and
  should not be treated as independent full episodes. None of the checked
  evidence files contained a generated seat access value. Model token usage,
  remaining context, and internal reasoning were not measured; no
  `codex-telemetry.jsonl` was found.

## Evidence

- [Terra original halt report](../../archive/TERRA_HALT.md) and
  original journals in that directory; source hashes were unchanged after
  recovery.
- [Terra Day 1 recovery provenance](../../../app/review/?replay=terra&stream=day-01),
  [events](../../../app/review/?replay=terra&stream=day-01),
  [decisions](../../../app/review/?replay=terra&stream=day-01),
  [summary](../../../app/review/?replay=terra&stream=day-01), and
  [follow-ups](../../../app/review/?replay=terra&stream=day-01).
- Terra Day 2 [events](../../../app/review/?replay=terra&stream=day-02), [decisions](../../../app/review/?replay=terra&stream=day-02),
  [summary](../../../app/review/?replay=terra&stream=day-02), and [follow-ups](../../../app/review/?replay=terra&stream=day-02).
- Luna Day 1 [episode report](../../../app/review/?replay=luna&stream=day-01)
  and [player analysis](../../../app/review/?replay=luna&stream=day-01);
  Luna Day 2 [events](../../../app/review/?replay=luna&stream=day-02),
  [decisions](../../../app/review/?replay=luna&stream=day-02), and
  [recording incidents](../../../app/review/?replay=luna&stream=day-02).
