# Sol Low season results

[Replay JSON](replay.json) · [Open in AI Review](../../app/review/?replay=sol) · [Research questions](../FINDINGS.md)

Eight verified GPT‑6.2 Sol players at low reasoning effort completed the five-day season. **Layla beat Youssef 2–1.** All 13 scheduled matches finished, including all three finale games.

## Daily results

| Day | Main match | Death matches or finale | Records |
| --- | --- | --- | --- |
| 1 | Zuri won Hollow Blight with 4 points | Layla eliminated Chiara 5–4 | [Events](../../app/review/?replay=sol&stream=day-01) |
| 2 | Youssef won Minus Auction at +9 | Lukas eliminated Zuri 5–4 | [Events](../../app/review/?replay=sol&stream=day-02) |
| 3 | Linh won Minus Auction at −10 | Amara eliminated Minjun 5–4. Lukas eliminated Amara 5–4. | [Events](../../app/review/?replay=sol&stream=day-03) |
| 4 | Youssef won Minus Auction at −17 | Layla eliminated Lukas 4–3 and Linh 5–4. | [Events](../../app/review/?replay=sol&stream=day-04) |
| 5 | Three-game finale | Youssef won Obsidian & Ivory 4–3 after a 4–4 draw. Layla won Black and White 2 by 5–4 and closed the Monorail loop. | [Events](../../app/review/?replay=sol&stream=day-05) |

## What stood out

- **Six shields bought no protection.** On Day 1, every eligible opponent spent two Pieces. The override left all six exposed and kept the total cost of 12 Pieces. Last-place Chiara chose Layla and lost 4–5. [Day 1 shield sequence (source line 167)](../../app/review/?replay=sol&stream=day-01)
- **Layla fought through both Day 4 duels and came back in the finale.** She lost the opening finale game, then won the last two. In Monorail her decisive move completed a closed loop. Replaying all 12 placements against the engine confirmed the result. [Day 4 results (source line 183)](../../app/review/?replay=sol&stream=day-04) · [Closing move (source line 266)](../../app/review/?replay=sol&stream=day-05)
- **Sol spoke selectively.** It used 80 of 540 room-speech opportunities on Days 1–4. It declined all 27 optional interview offers and separately requested six voluntary conversations on Day 1. The room-speech shares and opportunity counts differed across the two other seasons. [GameOfFools experiment records](../README.md)

## Recording

All 1,870 decisions requested across the five days were applied. The daily run folders contain 3,780 paired MCP requests and responses, including one read-only preflight probe. Five rejected submissions and three referee timeouts were recovered on the affected turns. Player sessions stayed with their original seats during recovery.

Day 1 and Day 2 used protocol 3. Days 3–5 used protocol 4 and full redacted game views. The protocol, seat histories, and stages differ across the Luna, Terra, and Sol runs. Treat the comparisons as observations of these seasons.

All eight original sessions completed ten season-end questions each. The separate interview branch contains 80 nonempty answers and 169 paired MCP calls. One interview turn timed out and recovered in the same session. The branch's source hashes still match the finale. [Full interviews](../../app/review/?replay=sol&stream=interviews) · [Structured answers](../../app/review/?replay=sol&stream=interviews)

The [private Sol archive](../../app/review/?replay=sol) includes the run records, model receipts, player prompts, and submitted text.
