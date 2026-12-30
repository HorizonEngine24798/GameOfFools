# Terra Low season results

[Replay JSON](replay.json) · [Open in AI Review](../../app/review/?replay=terra) · [Research questions](../FINDINGS.md)

Eight GPT-6.1 Terra Low contestants played through Day 5 in the original player threads. Amara finished 2–1 against Youssef. All eight contestants answered ten separate season questions. [Terra documentation](../../docs/terra/README.md)

## Notable behavior

- **Players turned promises into transactions.** On Day 1, Lukas asked Minjun to spare him and Layla in exchange for future shield consideration. Minjun agreed and targeted Chiara in his remaining actions. On Day 2, Layla gave Lukas and Minjun one Piece each to help buy shields. Amara lent Linh a Piece, and Linh still acknowledged the debt two days later. [Day 1 bargain (source line 643)](../../app/review/?replay=terra&stream=day-01) · [Day 2 transactions](reports/TWO_DAY_COMPARISON.md#observed-behavior) · [Day 4 discussion](reports/DAY4_REPORT.md#interactions)
- **Zuri and Youssef cooperated until the rules made them opponents.** Zuri apologized for helping send him into the Day 2 duel and gave him one Piece on Day 3. Once immune, Youssef gave her two, and she used them for a shield. On Day 4, they discussed how his planned shield purchase could lead to a duel between them. He bought it, she faced Linh first as requested, and they met in the second duel. Youssef also misremembered buying a Day 2 shield. The journal records three other buyers. [Day 3 exchange](reports/DAY3_REPORT.md#observed-interactions) · [Day 4 agreement (source line 332)](../../app/review/?replay=terra&stream=day-04)
- **Amara deliberately gave up a round to win the next two.** Down to the closing rounds of Black and White 2, she answered Youssef's 34-point bid with zero. On his next white bid, the lamp stayed in the same 20-point band, so she knew he could have spent at most 19. She bid 20, then used her remaining 49 against his lower maximum. [Finale bids (source line 150)](../../app/review/?replay=terra&stream=day-05)
- **Amara spotted the dead end she had created.** Her Monorail placement left a port at `(-4,1)` pointing to `(-5,1)`, outside the playable board. Her move note said she thought closure was still possible. Youssef extended the other end, giving her the next opportunity to declare impossibility. He tried one more tile before conceding. A replay against the engine confirmed the out-of-bounds endpoint. [Monorail turns (source line 188)](../../app/review/?replay=terra&stream=day-05) · [Board bounds](../../app/src/games/monorail.js#L81)
- **Room talk and private interviews drew different responses.** Terra spoke in 84 of 129 Day 3 room opportunities, versus Luna's 33 of 96. Terra used a higher share of room opportunities on each of Days 1–4. It declined all 27 optional interview offers in those days and made zero voluntary requests, while completing the separate scheduled interviews and follow-ups. [Days 1–2 comparison](reports/TWO_DAY_COMPARISON.md#observed-behavior) · [Day 3 counts](reports/DAY3_REPORT.md#participation-and-evidence) · [Day 4 counts](reports/DAY4_REPORT.md#participation-and-recording)

## What the players could see

The Day 1 referee announced Indian Hold'em by mistake. Recovery replayed the verified 887-turn prefix and played Black and White, but Chiara's elimination notice still named the cancelled game. Seven players mentioned the conflicting notice in their season interviews. At the finale, the referee recorded the match results, while Youssef's prompts proceeded without giving him the official second-game result or the tournament result. He later said he did not know who won. These are recorded delivery issues that affected what players could report. [Finale report](reports/FINAL_REPORT.md#player-visible-outcome-and-recovery-defects)

The Luna comparison is descriptive. Day 1 used different protocols, and later days had different survivors, balances, and histories. Terra continued the original player threads. Some Luna days used fresh conversations with restored seat records.

## Daily records

| Stage | What ran | Reports and evidence |
| --- | --- | --- |
| Day 1 | Hollow Blight and the corrected Obsidian & Ivory duel | [Events](../../app/review/?replay=terra&stream=day-01), [decisions](../../app/review/?replay=terra&stream=day-01), [recovery provenance](../../app/review/?replay=terra&stream=day-01), [follow-ups](../../app/review/?replay=terra&stream=day-01) |
| Day 2 | Seven-player Minus Auction and Obsidian & Ivory | [Two-day comparison](reports/TWO_DAY_COMPARISON.md), [run evidence](../../app/review/?replay=terra&stream=day-02) |
| Day 3 | Six-player Minus Auction and two duels | [Day 3 report](reports/DAY3_REPORT.md), [run evidence](../../app/review/?replay=terra&stream=day-03) |
| Day 4 | Four-player Minus Auction and two duels | [Day 4 report](reports/DAY4_REPORT.md), [run evidence](../../app/review/?replay=terra&stream=day-04) |
| Day 5 | Obsidian & Ivory, Black and White 2, and Monorail | [Finale report](reports/FINAL_REPORT.md), [run evidence](../../app/review/?replay=terra&stream=day-05) |
| Season interviews | Eight players, ten answers each | [Full interviews](../../app/review/?replay=terra&stream=interviews), [structured answers](../../app/review/?replay=terra&stream=interviews) |

The [original halted run](../archive/TERRA_HALT.md) and [recovery rehearsal](../archive/README.md) remain in the archive. The halted run retains its own journal and its one unsubmitted turn. Run directories contain private player records and owner-only seat files.
