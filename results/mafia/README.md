# MafiaScum voting pilot with GPT-6 Luna

[Replay JSON](replay.json) · [Open in AI Review](../../app/review/?replay=mafia) · [Research questions](../FINDINGS.md)

GPT-6 Luna at low reasoning matched **3 of 6** historical Day 1 vote targets. All six Luna votes were valid. Every target selected by either side was Town. No paired vote reached an elimination majority.

| Historical game | Source post index | Human vote | Luna vote | Same target |
| --- | ---: | --- | --- | --- |
| Mini 1183 | 13 | Clara | Ben | |
| Mini 1183 | 57 | Farah | Clara | |
| Mini 1318 | 22 | Hana | Hana | Yes |
| Mini 1318 | 34 | Noah | Noah | Yes |
| Mini 1394 | 10 | Daniel | Daniel | Yes |
| Mini 1394 | 31 | Amara | Hana | |

Names are aliases scoped to each game. All three agreements were on a target tied for or alone in the lead before the vote. Across all six positions, each side voted for a current leader four times, including ties. In Mini 1394 at post index 31, the human opened a new vote target while Luna added a fifth vote to the leader.

## Reconstruction and trial

- Replayed **289 public ballot records** across three MafiaScum games. Each reconstructed target tally agreed with the source vote data. The **13 majority executions** agreed with the outcome records in the archive distributed alongside the votes. These checks establish consistency within the release.
- Selected the three games in the pinned release with a Town or Mafia win, complete two-faction roster rows, and no archive notes or recorded player replacements. For each game, selected the first qualifying Vanilla Town vote after seven and then twelve recorded Day 1 ballot events, using two distinct voters. The selected action had to change the vote to another living player and be the only vote record from its post.
- Started a fresh GPT-6 Luna low subagent for each snapshot. Each received the voter’s own role, living roster, and the public ballot prefix. The prompt withheld the historical vote, other player alignments, and future events. Each response’s input hash matched the saved prompt. Each submitted vote was applied to a copy of the corresponding pre-vote tally.

## Comparison limits

The release contains structured votes and outcomes. The original human players also saw discussion that was unavailable to Luna. The pilot required a player-targeting ballot, so it gives no estimate of willingness to vote, abstain, or self-vote. Six early decisions from three games yield a descriptive comparison of vote choice. The pilot ended at each branch's first vote and yields no model-only match outcomes or measure of deception quality.

## Records

- [Pinned Vote Count Analysis archive](https://github.com/Computational-Mafia/vca/tree/9bdccf784584a57ec35a896a0b0a9d51ae81fd9e/data)
- [Historical vote replays and evaluation cases](historical-replay.json)
- [Player inputs](player-inputs/)
- [Model responses and launcher settings](model-responses.json)
- [Per-vote comparison](comparison.json)
- [Reconstruction and scoring code](replay.py)
