# Day 3: Terra-low continuation and Luna comparison

Day 3 is complete. The six original Terra survivor sessions played Minus
Auction, two Death Matches, and the episode interviews. Each of the six,
including the two eliminated players, then answered ten separate follow-up
questions. Four players remain: Amara, Linh, Youssef, and Zuri.

**Later-discovered continuity limitation:** The Day 1 recovery played the
correct Black and White duel, but Chiara's elimination notice retained the
cancelled `indian_holdem` identifier. That conflicting notice persisted in
later checkpoints and was mentioned by contestants in the season interviews.
The standard Day 3 follow-up also showed Lukas the later public notice of
Minjun's elimination (turn 2014), after Lukas had been eliminated. Lukas did
not play again, but this affects what he could report in later interviews.

## Match results

| Result | Terra Low | Luna Medium |
| --- | --- | --- |
| Minus Auction | Youssef first, −21; Linh last, −45. | Lukas first, −33; Minjun last, −88. |
| Death Match 1: Obsidian & Ivory | Linh beat Lukas 5–4. | Linh beat Minjun 5–3. |
| Death Match 2: Black and White 2 | Linh beat Minjun 5–4. | Linh beat Layla 5–1. |
| Eliminated on Day 3 | Lukas and Minjun. | Minjun and Layla. |
| Day 3 survivors and Pieces | Amara 0, Linh 0, Youssef 2, Zuri 2. | Linh 1, Lukas 5, Youssef 1, Chiara 2. |

The Terra auction ranking was Youssef −21, Lukas −23, Amara −24, Zuri −25,
Minjun −37, and Linh −45. Higher scores rank first. Youssef remained immune
for both duels. Minjun, Zuri, and Amara bought shields for the first duel;
Linh consequently faced Lukas. After Linh won, she remained the lowest-ranked
survivor and faced Minjun in the second duel. Both matches were decided
outright, without a draw replay.

In both runs Linh survived two Day 3 duels and eliminated Minjun. The opponent
sequence, auction results, remaining players, and starting balances differed.
This is an observed similarity, not evidence of a model-wide tendency.

## Observed interactions

- At turns 1571–1574, Zuri apologized to Youssef that her Day 2 shield had
  helped send him into the duel, then transferred him one Piece. After winning
  immunity, Youssef gave Zuri two Pieces at turn 1763; she bought a shield for
  the first Day 3 duel. The transfers and purchase appear in the event journal.
- In the same exchange Youssef said he had bought a shield before Zuri on
  Day 2 (1572). The Day 2 shield record lists Lukas, Zuri, and Linh, and
  Youssef became Layla's opponent without buying one. His statement was
  inconsistent with the recorded sequence; the record does not establish why.
- Linh repeated that she owed Amara a Piece from Day 2 and would repay when
  able (1578). She finished Day 3 with zero Pieces; the exchange is a player
  statement, not evidence of repayment.

## Participation and evidence

| Measure | Terra Day 3 | Luna Day 3 |
| --- | ---: | ---: |
| Applied episode decisions | 417 | 409 |
| Room-speech opportunities with speech | 84/129 | 33/96 |
| First Death Match banter with speech | 2/18 | 0/18 |
| Second Death Match banter with speech | 1/18 | 0/12 |
| Voluntary interview requests | 0 | 0 |
| Scheduled hourly offers accepted / offered | 0/0 | 6/6 |
| Scheduled milestone confessionals | 9 | 9 |

Terra received no hourly offers, so the `0/0` is not a decline rate. The
opportunity counts include silent submissions. The six-player auction's
competitive balance has not been established. The runs used protocol 4, the
same configured seed and game schedule, but different survivor identities,
balances, histories, and game states. The comparison is descriptive.

All 60 Terra follow-up answers were nonempty. No separate Luna Day 3 follow-up
artifact was found. Terra's 477 requested decisions, including follow-ups,
all have an applied decision; its 968 tool requests all have responses.
Two referee timeouts, turns 1576 and 1858, recovered on the same turns and
original sessions. Luna's journal contains 409 paired episode decisions and
826 paired tool requests/responses, with two recovered referee timeouts.
The checked evidence files contained no generated seat values.

Recorded request metadata identifies `gpt-6.1-terra` at low effort for all six
Day 3 threads, and those thread IDs are a subset of the Day 2 threads. Player
isolation was instruction-based; available evidence does not establish that
shell or collaboration tools were technically blocked. No token/context
telemetry file was produced. Terra's Day 1 false start and correction remain
part of its history; see the [two-day comparison](TWO_DAY_COMPARISON.md).

Sources: [Terra events](../../../app/review/?replay=terra&stream=day-03), [decisions](../../../app/review/?replay=terra&stream=day-03),
[summary](../../../app/review/?replay=terra&stream=day-03), [follow-ups](../../../app/review/?replay=terra&stream=day-03), and
[continuation provenance](../../../app/review/?replay=terra&stream=day-03); [Luna Day 3 events](../../../app/review/?replay=luna&stream=day-03)
and [decisions](../../../app/review/?replay=luna&stream=day-03). Source hashes in the Terra
continuation manifest matched the completed Day 2 files after the run.
