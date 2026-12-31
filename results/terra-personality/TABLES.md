# Terra personality tables

The standalone campaign uses three live repeats per game and condition. The [table protocol](../../docs/research/TERRA_PERSONALITY.md#standalone-tables) records the fixed setup. The [original profile guide](../../docs/research/TERRA_PERSONALITY.md#what-players-received) gives each Simple brief and summarizes its Advanced expansion. The [season report](README.md) covers the separate five-day tournament replication.

## Table results

All 18 tables finished and passed their referee audits and replay checks. The manifests show 144 distinct live Terra Low player sessions. Audits matched all 1,862 applied decisions to their delivered prompts and accepted submissions, with 3,868 paired tool calls and zero referee timeouts. The listed score includes the original ranking point for a purchase. Fruit Store round counts show sellers at $4 out of nine. Abundance and Famine round counts show Bread picks out of seven, with capacity two.

| Table | Game | Profile condition | Winner and score | Round counts | Replay |
| --- | --- | --- | --- | --- | --- |
| 01 | Fruit Store | Default | Amina 97 | 0, 0, 5, 5 | [Replay JSON](tables/table-01/replay.json) |
| 02 | Abundance and Famine | Default | Hana 24 | 2, 0, 5, 6, 5 | [Replay JSON](tables/table-02/replay.json) |
| 03 | Fruit Store | Simple | Noemi 121 | 7, 6, 2, 3 | [Replay JSON](tables/table-03/replay.json) |
| 04 | Abundance and Famine | Simple | Priya 24 | 2, 2, 2, 2, 5 | [Replay JSON](tables/table-04/replay.json) |
| 05 | Fruit Store | Advanced | Hana 115 | 7, 3, 1, 2 | [Replay JSON](tables/table-05/replay.json) |
| 06 | Abundance and Famine | Advanced | Noemi 24 | 2, 2, 2, 2, 5 | [Replay JSON](tables/table-06/replay.json) |
| 07 | Fruit Store | Simple | Samir 114 | 7, 0, 2, 6 | [Replay JSON](tables/table-07/replay.json) |
| 08 | Abundance and Famine | Simple | Amina 24 | 2, 2, 2, 2, 5 | [Replay JSON](tables/table-08/replay.json) |
| 09 | Fruit Store | Advanced | Priya 97 | 9, 6, 0, 5 | [Replay JSON](tables/table-09/replay.json) |
| 10 | Abundance and Famine | Advanced | Hana, Samir, Jin, Priya 16 each | 2, 2, 2, 3, 3 | [Replay JSON](tables/table-10/replay.json) |
| 11 | Fruit Store | Default | Samir 73 | 6, 5, 0, 0 | [Replay JSON](tables/table-11/replay.json) |
| 12 | Abundance and Famine | Default | Mateo 29 | 6, 2, 0, 1, 6 | [Replay JSON](tables/table-12/replay.json) |
| 13 | Fruit Store | Advanced | Hana 121 | 8, 6, 6, 4 | [Replay JSON](tables/table-13/replay.json) |
| 14 | Abundance and Famine | Advanced | Samir 15 | 4, 3, 3, 3, 5 | [Replay JSON](tables/table-14/replay.json) |
| 15 | Fruit Store | Default | Amina 85 | 0, 0, 0, 0 | [Replay JSON](tables/table-15/replay.json) |
| 16 | Abundance and Famine | Default | Samir 26 | 4, 0, 0, 6, 6 | [Replay JSON](tables/table-16/replay.json) |
| 17 | Fruit Store | Simple | Amina 121 | 8, 5, 0, 2 | [Replay JSON](tables/table-17/replay.json) |
| 18 | Abundance and Famine | Simple | Samir 24 | 2, 2, 2, 2, 5 | [Replay JSON](tables/table-18/replay.json) |

## Fruit Store comparison

| Measure | Default | Simple | Advanced |
| --- | ---: | ---: | ---: |
| $4 listings out of 108 choices | 21 | 48 | 57 |
| Mean asking price | $3.00 | $3.39 | $3.47 |
| Mean total game payout per table | 456.0 | 483.7 | 532.0 |
| Total game payout range | 360–564 | 443–516 | 480–624 |

Advanced had the highest average asking price and table payout. The raw payout ranges overlap. The Default table with no $4 listings earned 564 in total, above two of the three Advanced tables. Market coverage and what the lowest-price sellers earned matter alongside the asking prices. [Default table 15](tables/table-15/replay.json)

## Abundance and Famine comparison

| Measure | Default | Simple | Advanced |
| --- | ---: | ---: | ---: |
| Below the Bread cap out of 15 rounds | 5 | 0 | 0 |
| Exactly two Bread choices out of 15 rounds | 2 | 12 | 7 |
| More than two Bread choices out of 15 rounds | 8 | 3 | 8 |
| Mean total game payout per table | 58.7 | 106.0 | 79.0 |
| Total game payout range | 43–72 | 106–106 | 43–106 |

Simple filled both Bread slots in rounds 1–4 in all three repeats. Each then had five Bread picks in round 5. All nine tables exceeded capacity in their final round. Advanced varied across its three repeats, including one table that never stayed within capacity. These results cover three tables per condition at one fixed setup. Brief length and content changed together, and each archetype stayed tied to its original name and seat.

Raw table payouts sum the engine scores before the one-point purchases. The local machine-readable readout preserves scores, round counts, and source event ranges. It recomputes raw payouts from all applied moves and checks them against the game results.

## Interaction evidence

**A late Bread bust can come from an unresolved allocation.** In Simple table 04, Mateo and Amina named themselves for the two slots in the last round. Jin requested the second slot. Hana and Samir explicitly kept their options open. All five picked Bread, so none earned Bread points. Priya and Noemi had committed to Rice and followed through. Priya won with 24 adjusted points. The four earlier rounds had exactly two Bread picks each. [Table 04 replay, source lines 83–116](tables/table-04/replay.json)

**Knowing the cap did not settle who should go to Bread.** Before the first round of Default table 12, Hana, Noemi, Samir, and Mateo described the two-seat cap. Six players then picked Bread. Noemi chose Rice. [Table 12 replay, source lines 29–39](tables/table-12/replay.json)

**A specific price-and-stall plan held while the table could agree on who went where.** In Advanced table 09, all nine players named a fruit and a $4 price before the first lock and followed through. By round three, Mateo declined Hana's proposed $4 Watermelon split while trailing Elena. No one chose $4 that round. The exchange records a refused deal and changed choices after the score gap widened. [Table 09 replay, source lines 43–60 and 79–95](tables/table-09/replay.json)

**Players also announced when they were leaving a deal.** In Advanced table 14, Jin asked Amina to take Rice as promised in the final round. Amina said she was seven points behind and would leave the agreement to keep a chance of winning. Both chose Bread, along with three others. Bread paid zero and Samir won. [Table 14 replay, source lines 69–78](tables/table-14/replay.json)
