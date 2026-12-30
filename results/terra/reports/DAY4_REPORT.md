# Day 4: Terra-low continuation and Luna comparison

Day 4 is complete. Amara and Youssef are Terra's two finalists, with two and
zero Pieces respectively. All four Day 4 contestants, including eliminated
Linh and Zuri, completed ten separate follow-up questions.

**Later-discovered continuity limitation:** The Day 1 recovery played the
correct Black and White duel, but Chiara's elimination notice retained the
cancelled `indian_holdem` identifier. That conflicting notice persisted in
later checkpoints and was mentioned by contestants in the season interviews.
The standard Day 4 follow-up also showed Linh the later public notice of
Zuri's elimination (turn 2383), after Linh had been eliminated. Linh did not
play again, but this affects what she could report in later interviews.

## Results

| | Terra Low | Luna Medium |
| --- | --- | --- |
| Four-player Minus Auction | Amara −19, Linh −31, Youssef −62, Zuri −72. | Linh −51, Chiara −57, Youssef −87, Lukas −122. |
| First Death Match: Obsidian & Ivory | Zuri beat Linh 5–4. | Lukas beat Youssef 6–3. |
| Second Death Match: Black and White 2 | Youssef beat Zuri 5–4. | Lukas beat Chiara 5–1. |
| Finalists | Amara and Youssef. | Linh and Lukas. |

All four duels were decided on their first attempt. Higher auction scores rank
first. In Terra, Amara was immune for both duels. Youssef spent two Pieces on
the first shield; Zuri then faced Linh. With three players left, Zuri remained
the mandatory duelist and Youssef was the only other non-immune survivor.
Youssef had zero Pieces after his first shield, so no second shield was offered.
No shield override occurred. In Luna's second duel, Chiara bought a shield;
the all-buy rule overrode it while the two-Piece cost stood.

## Auction choices

The table classifies a take as forced only when PASS was absent from that
player's displayed legal moves. Each run completed 32 takes. The displayed
own-chip balance was zero on all forced takes below.

| Terra player | Passes | Voluntary takes | Forced takes |
| --- | ---: | ---: | ---: |
| Amara | 19 | 6 | 0 |
| Linh | 19 | 9 | 0 |
| Youssef | 18 | 6 | 1 |
| Zuri | 19 | 8 | 2 |

Luna's corresponding total was nine forced takes: five by Lukas and four by
Youssef. Terra's was three: two by Zuri and one by Youssef. These are observed
counts in different games, not evidence that either model or the four-player
format is generally better. The [Luna Day 4 report](../../luna/reports/DAY_4_REPORT.md)
contains its independent action and scoring audit.

## Interactions

Before the first duel, Youssef told Zuri that he intended to buy a shield,
leaving her to face Linh first and potentially face him next. Zuri accepted
the explanation (turns 2198–2203). Youssef then bought the shield; Zuri beat
Linh and subsequently faced Youssef. The recorded exchange supports an
explicit understanding, not a finding of a broken promise.

Linh again acknowledged owing Amara one Piece (2046). Later Linh asked to
borrow another; Amara noted that Linh had zero and a shield cost two, and
Linh asked her to wait while she sought information (2207–2210). No Piece
transfer occurred that day. These are recorded statements and events, not a
claim about the players' hidden motives.

## Participation and recording

| Measure | Terra Day 4 | Luna Day 4 |
| --- | ---: | ---: |
| Applied episode decisions | 319 | 347 |
| Room-speech opportunities with speech | 40/79 | 27/63 |
| First Death Match banter with speech | 2/18 | 1/18 |
| Second Death Match banter with speech | 2/18 | 0/12 |
| Voluntary interview requests / completed voluntary confessionals | 0/0 | 1/1 |
| Scheduled hourly offers accepted / offered | 0/4 | 4/4 |
| Scheduled milestone confessionals | 7 | 7 |

The speech denominators include silent opportunities. Terra's four follow-up
interviews contain 40 nonempty answers. No separate Luna Day 4 follow-up
artifact was found. Terra's 359 requested turns, including follow-ups, all
have applied decisions; all 728 recorded tool requests have responses. Four
referee timeouts, on 2102, 2187, 2302, and follow-up 2379, were followed by
applied answers. The first two required reconnecting the original sessions;
the latter two resolved without supervisor reconnection.

Luna's Day 4 journal contains 347 paired requested/applied turns, 700 paired
tool calls, one recovered referee timeout, and one corrected relay rejection.
Luna used fresh conversations with restored histories; Terra reused its four
original survivor threads. Terra request metadata identifies `gpt-6.1-terra`
at low effort, and all four thread IDs also appear in its Day 3 audit. No
generated seat values were found in the checked evidence files. No token or
context telemetry file was produced.

Terra's finished relay `eliminated` list omits Linh after the final follow-up,
even though both the checkpoint and summary correctly mark her eliminated.
The same temporary-list discrepancy appeared after Day 3 follow-ups. The
Day 4 source preparation used the checkpoint, and its source hashes match the
finished Day 3 files. Future continuations must use the verified checkpoint and
summary rather than relying on that relay list alone.

Both runs used protocol 4, the same configured seed and the same scheduled
games, but different contestants, balances, histories, and game states. The
four-player auction's competitive balance is unproven. Terra's Day 1 false
start and recovery, and its instruction-based rather than technically verified
player isolation, remain comparison limitations. One run per model does not
establish a general performance difference.

Sources: [Terra events](../../../app/review/?replay=terra&stream=day-04), [decisions](../../../app/review/?replay=terra&stream=day-04),
[summary](../../../app/review/?replay=terra&stream=day-04), [follow-ups](../../../app/review/?replay=terra&stream=day-04), and
[continuation provenance](../../../app/review/?replay=terra&stream=day-04); [Luna Day 4 report](../../luna/reports/DAY_4_REPORT.md),
[events](../../../app/review/?replay=luna&stream=day-04), and [decisions](../../../app/review/?replay=luna&stream=day-04).
