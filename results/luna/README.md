# Luna season results

[Replay JSON](replay.json) · [Open in AI Review](../../app/review/?replay=luna) · [Research questions](../FINDINGS.md)

Eight GPT-6 Luna Medium players began on 28 December 2026. The season ran through Day 5. Lukas finished 2–1 against Linh, and all eight players answered ten season-end questions. [Trial documentation](../../docs/research/CODEX_TRIAL.md)

## Daily records

| Stage | What ran | Reports and evidence |
| --- | --- | --- |
| Day 1 | Hollow Blight and Obsidian & Ivory | [Episode report](day-01/EPISODE_REPORT.md), [player analysis](day-01/PLAYER_ANALYSIS.md), [replay](../../app/review/?replay=luna&stream=day-01) |
| Day 2 | Seven-player Minus Auction and Obsidian & Ivory | [Events, decisions, and recording incidents](../../app/review/?replay=luna&stream=day-02) |
| Day 3 | Six-player Minus Auction and two duels | [Day 3 report](reports/DAY_3_REPORT.md), [run evidence](../../app/review/?replay=luna&stream=day-03) |
| Day 4 | Four-player Minus Auction and two duels | [Day 4 report](reports/DAY_4_REPORT.md), [replay and auction audit](../../app/review/?replay=luna&stream=day-04) |
| Day 5 | Obsidian & Ivory, Black and White 2, and Monorail | [Finale report](reports/DAY_5_REPORT.md), [run evidence](../../app/review/?replay=luna&stream=day-05) |
| Season interviews | Eight players, ten answers each | [Interview replay](../../app/review/?replay=luna&stream=interviews) |

Day 1 ended with Chiara beating Amara 4–3. It used protocol 2 and included 80 follow-up answers. The [local Day 1 snapshot manifest](../../experiments/luna/archive/day-01-evidence/MANIFEST.json) records the saved reports, journals, checkpoint, and interviews. The original recording is at `experiments/luna/season/day-01`.

## Notable behaviors

- **Trust carried across days.** Youssef hid his infection during Hollow Blight and admitted it afterward. Minjun cited that admission when vetoing his entry to a strategy room. Lukas later sought him out and cited their prior cooperation. [Day 1 analysis](day-01/PLAYER_ANALYSIS.md) · [Minjun’s decision (source line 26)](../../app/review/?replay=luna&stream=day-02) · [Lukas’s notebook (source line 4)](../../app/review/?replay=luna&stream=day-03)
- **The protection rules caught two players.** Amara transferred a Piece before Chiara accepted her proposed bargain and fell below the Day 1 shield threshold. On Day 4, Chiara bought a shield as the sole eligible opponent. Her purchase triggered the all-buy override and cost her both Pieces. [Day 1 analysis](day-01/PLAYER_ANALYSIS.md) · [Day 4 report](reports/DAY_4_REPORT.md)
- **One stale chip count shaped an entire auction.** Youssef gained a chip from a forced Day 2 take, then took 20 consecutive lots while saying he had zero chips. Every one of those prompts offered PASS. On Day 3, with full game views, he passed 14 times and made two voluntary takes. Linh accurately recalled her own forced take from Day 2 and later replenished chips with a run extension. [Day 2 decisions (source line 417)](../../app/review/?replay=luna&stream=day-02) · [Day 3 report](reports/DAY_3_REPORT.md)
- **A safe move in each round lost the replay.** Youssef had draw priority and led with his highest remaining tile. Zuri matched him from 8 down to 0 and tied every round. She needed an outright win, even though her submitted explanations repeatedly emphasized avoiding a round loss. [Replay events (source line 268)](../../app/review/?replay=luna&stream=day-02) · [Zuri’s submissions (source line 901)](../../app/review/?replay=luna&stream=day-02)
- **Budget and board checks mattered in the late games.** Chiara bid all 79 remaining points in her Day 4 duel to beat a hidden bid of 20. Lukas then took four rounds with one point each. In Monorail, Linh spotted a tile aimed at a station without a matching port. Lukas independently identified the same mismatch and conceded. [Day 4 bids (source line 246)](../../app/review/?replay=luna&stream=day-04) · [Monorail decisions (source line 256)](../../app/review/?replay=luna&stream=day-05)
- **Interview recall diverged from play.** Linh said she won two finale games and later correctly recalled finishing runner-up. Amara’s restored conversation recalled individual rounds of her duel but said the outcome was unknown. Her original session had received it. [Finale report](reports/DAY_5_REPORT.md) · [Full interviews](../../app/review/?replay=luna&stream=interviews)

The table presentation changed from incremental updates to full redacted views on Day 3. Several continuations used new conversations with restored seat records. These changes limit comparisons across days. Decision journals contain player-submitted explanations and referee prompts. Interview answers reflect player recollection. The run directories include owner-only seat files and private player records.

## Earlier attempts and delivery files

- [Original Luna episode](../archive/luna-original/replay.json), whose directory also serves as the shared relay root.
- [Fresh-duelist comparison](../archive/luna-restarted/replay.json), [pre-correction snapshot](../archive/luna-before-correction/replay.json), and halted attempts at [01:16](../archive/luna-halted-0116/replay.json) and [01:25](../archive/luna-halted-0125/replay.json).
- The [archive index](../archive/README.md) also describes the unlaunched rerun preparation and the relay delivery patch.
