# GameOfFools Days 3–5

| Day | Opening roster | Schedule | Result |
| --- | ---: | --- | --- |
| 3 | 6 | Minus Auction, then Obsidian & Ivory and Black and White 2 Death Matches | 4 survivors |
| 4 | 4 | Minus Auction, then Obsidian & Ivory and Black and White 2 Death Matches | 2 finalists |
| 5 | 2 | Obsidian & Ivory, Black and White 2, Monorail | Champion by majority of three games |

Each day is a separate run. The next day takes its seats, Pieces and private
history from the completed previous run. The referee hashes the imported files
and creates fresh credentials for the survivors. The new branch keeps journal
turn numbers continuous and starts a new simulation seed. The overnight
interaction window is skipped.

## Qualification

On Days 3 and 4, both Death Matches use the same Main Match ranking. First
place is immune throughout the day. The lowest-ranked surviving player always
fights. The referee offers shields to the other eligible players for each
Death Match. Purchases cost two Pieces and apply to that match. If every
eligible opponent buys, the buyers still pay and the mandatory duelist picks
an opponent from below first place. After the first duel, the loser leaves.
The winner stays eligible for the second duel. No one is cut by Piece balance.

Day 5 plays all three games even after a 2–0 lead. Each game's decisive result
counts as one win. The existing duel draw procedures apply. The two finalists
stay eligible for every game until the final standings are announced.

## Selected adaptations

Days 3 and 4 reuse the existing Node Minus Auction rules from Day 2 with six
and four seats. Nine chips per player and 32 lots give starting pools of 54
and 36 chips, respectively. Competitive balance at those sizes has not been
measured. Obsidian & Ivory retains the Day 2 opening and draw rules. Black and
White 2 uses the existing nine-round bidding, 33-point tiebreak, and referee
replay if the engine still returns a draw. Monorail uses the current GameOfFools
track placement and challenge rules. The full comparison notes and known
differences are in [broadcast audit](games/BROADCAST_AUDIT.md) and
[Day 2 match rules](DAY_2_MATCH_RULES.md).

## Preparing a day

After the prior session reports its referee phase as `finished`, use its actual
run directory as the source and a fresh path for the next day. The Luna Day 2
record is an example source:

```sh
python3 -B -m tournament.codex_trial prepare-next --day 3 \
  --source-run experiments/luna/season/day-02 --run-dir experiments/luna/day-03-new

python3 -B -m tournament.codex_trial preflight-next --run-dir experiments/luna/day-03-new
```

For Days 4 and 5, use the completed preceding day's run as the source.
Preparation rejects an unfinished source, a
checkpoint that disagrees with its summary, or an unexpected survivor count.
The preflight checks the scheduled games and identifies the seats expected to
join. The game settings are fixed by the continuation schedule.

In the session that will supervise a day, point GameOfFools MCP at that day's
absolute run path. Connect only the surviving seats using their new private
credentials. Once all seats have joined and play is authorized, use the usual
`start --run-dir PATH` command. Use `prepare-resume` and `resume` for interruption
recovery with the same game code. Prior-day decisions remain available through
each seat's own history and are excluded from current-day replay.
