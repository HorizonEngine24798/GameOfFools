# Terra-low season finale and interviews

**Champion: Amara, 2–1.** Youssef was runner-up. Both original finalist
sessions played all three scheduled games. The match events, champion event,
checkpoint, and summary agree on the result.

| Finale game | Terra Low | Luna Medium |
| --- | --- | --- |
| Obsidian & Ivory | Youssef beat Amara 5–4. | Lukas advanced over Linh by draw priority after two 4–4 draws. |
| Black and White 2 | Amara beat Youssef 5–4. | Lukas beat Linh 5–3. |
| Monorail | Amara won after declaring the track impossible and Youssef conceding. | Linh won after declaring the track impossible and Lukas conceding. |
| Champion | Amara, 2–1. | Lukas, 2–1. |

In Terra's Monorail, Amara declared impossible at turn 2488. Youssef attempted
another placement and then conceded at 2490. A concession ended the game; the
record does not independently establish that the track was impossible. The
same qualification applies to Luna's conceded Monorail game.

## Player-visible outcome and recovery defects

Youssef said in his season interview that he knew he won the first game and
conceded the third, but did not know the official second-game result or overall
winner (turn 2502 in the season branch). The recorded transition after game
two moved to Monorail, while his exit-interview prompts at turns 2491–2492 did
not state the final result. The referee logged each `MATCH_RESULT` but did not
record those intermediate results as shared player-visible facts. This is a
delivery limitation, distinct from the verified tournament outcome. Amara's
season answer reports the champion announcement and 2–1 outcome (2512).

The season interviews exposed a Day 1 recovery defect not identified in the
earlier reports. The recovery wrapper played and logged the correct Black and
White match, but the caller retained the cancelled `indian_holdem` identifier
when writing Chiara's elimination reason. That incorrect notice persisted in
later checkpoints. Seven contestants mentioned the conflicting game notice
in their season answers. The played match result remains Zuri 5–3 Chiara; the
historical notice and checkpoints have not been rewritten.

Two earlier follow-up interviews also delivered public elimination notices
after the recipient had been eliminated: Lukas was shown Minjun's Day 3
elimination in turn 2014; Linh was shown Zuri's Day 4 elimination in turn
2383. Neither returned to competitive play, but those later updates affect
what they could know in the season interviews. The season interview branch
suppressed global shared facts; it cannot undo information already delivered.

## Interviews and participation

All eight original Terra contestants answered ten individually presented
season questions: 80 nonempty answers. The complete player-submitted
recollections are in [FULL_INTERVIEWS.md](../../../app/review/?replay=terra&stream=interviews).
Answers are claims or opinions, not automatically verified facts. All eight
interview thread IDs match the original Day 1 player threads; the finalists'
Day 5 thread IDs also match their Day 4 threads. Luna's season branch likewise
contains 80 nonempty answers, but used a mix of continuing and reconstructed
player conversations.

| Measure | Terra Day 5 | Luna Day 5 |
| --- | ---: | ---: |
| Applied finale decisions | 100 | 132 |
| Room-speech opportunities with speech | 2/5 | 3/8 |
| Game 1 banter with speech | 1/18 | 0/36 |
| Game 2 banter with speech | 0/18 | 0/16 |
| Voluntary interview requests | 0 | 0 |
| Hourly offers accepted / offered | 0/0 | 0/0 |
| Scripted exit interviews | 1 | 1 |

Zero offers means no opportunity to accept, not a decline. The final runner
conducted the runner-up exit interview; the separate season branch interviewed
all eight. These are single games with different histories and finalists, not
evidence of general model superiority.

## Recording and limitations

- Terra's finale has 100 requested and 100 applied decisions, with 204 paired
  tool requests/responses and no recorded referee timeout or relay rejection.
  Its season branch has the copied 100-turn finale prefix plus 80 paired
  interview turns; all 168 branch tool requests have responses. Luna's finale
  has 132 paired decisions and 278 paired tool calls; its separate interview
  branch contains 80 answers and 172 paired calls.
- Request metadata records `gpt-6.1-terra` at low effort for Terra and
  `gpt-6-luna` at medium effort for Luna. Checked evidence files and the
  interview transcript contain no generated seat values. The season branch's
  recorded source hashes match the unmodified finale files.
- A bounded in-memory test checked each seat's own history, a cross-seat
  denial, and suppression of an unwitnessed shared-fact canary. Across the
  actual 80 season prompts, the `TOURNAMENT CHAMPION` notice appeared only
  for Amara. These checks do not prove every privacy path, and the earlier
  post-elimination disclosures above had already occurred. Player isolation
  was instruction-based; shell and collaboration tools were not proven
  technically blocked.
- The finished finale relay omits runner-up Youssef from its `eliminated`
  list; its checkpoint, summary and elimination event correctly mark him
  eliminated. The season relay similarly omits its last interviewed
  eliminated player. These are stale relay fields, not differing outcomes.
- No token, compaction or remaining-context telemetry was produced. Player
  `private_thought` fields are submissions, not access to internal reasoning.
  Terra's initial five-day briefing, cancelled Day 1 game, corrected duel,
  stale elimination notice and earlier disclosure issues limit comparison.

Sources: [finale events](../../../app/review/?replay=terra&stream=day-05), [decisions](../../../app/review/?replay=terra&stream=day-05),
[summary](../../../app/review/?replay=terra&stream=day-05), [season answers](../../../app/review/?replay=terra&stream=interviews),
[season source hashes](../../../app/review/?replay=terra&stream=interviews),
[Day 1 recovery launcher](../../../app/review/?replay=terra&stream=day-01),
[Day 3 report](DAY3_REPORT.md),
[Day 4 report](DAY4_REPORT.md), and
[Luna finale report](../../luna/reports/DAY_5_REPORT.md).
