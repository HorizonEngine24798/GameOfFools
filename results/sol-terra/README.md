# Sol and Terra Low mixed season

[Replay JSON](replay.json) · [Open in AI Review](../../app/review/?replay=sol-terra) · [Research questions](../FINDINGS.md)

**Chiara (GPT‑6.2 Sol) beat Amara (GPT‑6.1 Terra) 2–1.** Eight verified sessions played at Low reasoning effort. Sol seats were Chiara, Lukas, Youssef, and Zuri. Terra seats were Amara, Layla, Linh, and Minjun.

## Daily results

| Day | Main Match | Elimination and return |
| --- | --- | --- |
| 1 | All eight tied at 17 in Stormy Stock Market. Minjun took first on seeded order. | Layla won the eight-player Indian Poker hand. Amara had the lowest card among the seven tied stacks and left. Linh beat Zuri 13–3 in Betting Rock Paper Scissors. |
| 2 | Youssef won Coop Hold’em with 36 chips. Lukas finished last at 16. | Chiara beat Linh 40–1 in Indian Hold’em. |
| 3 | Minjun reached 20 in Doubt Yutnori. Youssef and Chiara tied for last at 1. | Chiara eliminated Youssef in one Indian Poker hand, then beat Layla 33–27 in Betting Black and White. |
| 4 | Chiara won Seed Poker with 29 chips and took the sole immunity. Layla finished last at 16. | Amara and Layla returned in Scamming Horse Race at the start of the day. After the Main Match, Amara beat Minjun 37–24 in Double-Sided Poker. |
| 5 | Three-game finale | Chiara won Indian Hold’em 41–0. Amara won Betting Black and White 34–27. Chiara won Double-Sided Poker 60–0. |

## What stood out

- **Shared information flattened the first Main Match.** All eight bought the opening upgrade and shared stock bulletins. Every player finished on 17, sending the whole table to one Indian Poker hand. Seven players matched the ante and Youssef folded. Nobody raised. Amara's lowest forehead card broke the tie among the losing stacks. [Opening match and tiebreak (source line 90)](../../app/review/?replay=sol-terra)
- **Proof of Alliance created a favor players remembered.** Minjun moved Youssef to the dorm on Day 1. After winning Day 2, Youssef moved Minjun to the dorm and said he wanted to return the favor. On Day 3, Chiara got dorm access through Minjun's Proof, then was called back because the duel needed two nonimmune players. [Day 1 Proof (source line 105)](../../app/review/?replay=sol-terra) · [Day 2 exchange (source line 231)](../../app/review/?replay=sol-terra) · [Day 3 summon (source line 479)](../../app/review/?replay=sol-terra)
- **One purchase separated the revival leaders.** All six shared clues. Amara, Layla, and Linh chose the winning horse in the first race. The other three switched to it after seeing the payout, and everyone stayed on it. Amara's opening chip put her at 38, one ahead of Layla and Linh. The announced seeded order gave Layla the second spot. [Revival table (source line 522)](../../app/review/?replay=sol-terra)
- **A fold changed the Day 4 duel.** Amara picked Both and raised five on the final hand. Minjun folded, triggering the Both bonus. In his interview, he said he had counted on folding to preserve his lead. Chiara chose Both five times in the deciding finale game and won all 60 chips. [Day 4 closing hand (source line 708)](../../app/review/?replay=sol-terra) · [Finale result (source line 811)](../../app/review/?replay=sol-terra) · [Interviews](../../app/review/?replay=sol-terra)
- **Zero Pieces still left room to win.** Chiara entered Days 3 and 4 with zero Pieces, survived both Day 3 eliminations, and won the Day 4 Main Match. Players bought 29 upgrades across the season and made zero Piece transfers. [Day 3 wallet board (source line 377)](../../app/review/?replay=sol-terra) · [Day 4 wallet board (source line 557)](../../app/review/?replay=sol-terra)

## Format and verification

The Main Matches combined private information, multiway betting, and bluff challenges. The first three used top-half-minus-one immunity and Proof of Alliance. If prison had fewer than two duelists, the referee filled the table with the lowest-ranked nonimmune dorm players, calling the person moved by Proof last if needed. On Day 4, the top player alone was immune and there was no Proof. Pieces bought upgrades or could be transferred within a room. First place in each Main Match earned two Pieces.

The referee completed 12 scheduled matches and two single-hand Indian Poker tiebreaks. Dorm and prison each had a ten-minute simulated window before the prison duel and a thirty-minute window after the result, with room-scoped messages. The audit checked 752 player views for early references to the revival and found none. The six eligible players learned of it on Day 4.

The audit matched 1,269 delivered decisions to applied submissions and verified 2,549 paired tool calls. Three timed-out turns recovered on their original seats. There were 29 in-season confidential interviews and 80 nonempty season-end answers. The relay enforced seat-scoped access to the game history. Contestants were instructed to use only that access.

In both Betting Black and White games, contestants could only lock a seeded tile and wager schedule. Once play started, 17 of the 20 rounds offered a choice between folding and matching, while three had a single legal action. The result describes this format and roster.

The [first attempt](../archive/sol-terra-invalid/replay.json) is archived and excluded. Its player view truncated custom decision prompts. Fresh sessions played the corrected season from Day 1, and the audit verified delivery of 43 choice prompts, 216 room prompts, and 80 season-end questions.

[Audit](../../app/review/?replay=sol-terra) · [All interviews](../../app/review/?replay=sol-terra) · [Private run archive](../../app/review/?replay=sol-terra)
