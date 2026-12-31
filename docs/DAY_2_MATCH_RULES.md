# Day 2 broadcast baselines and GameOfFools rules

This records all rules described by the available sources for the two selected
broadcasts. Unspecified procedures are identified below. The catalog-wide
comparison is in [the broadcast audit](games/BROADCAST_AUDIT.md).

## Main Match broadcast baseline

The Genius Grand Final, episode 8, played Minus Auction II with six contestants.

1. Draw the seating order by lot and give each player nine chips. The 33 cubes
   have values −3 through −35. Randomly set aside two cubes before play. The
   first stays out of the match. The second is reserved for a special auction.
2. Reveal a randomly drawn cube and offer it in seating order. A player may
   pass by putting one chip on it. With no chips left they may pay one garnet
   instead. With neither resource they must take the cube. A pass sends the
   offer to the next seat.
3. The taker keeps the cube and everything accumulated on it, including
   garnets. Taken cubes are public. The taker gets the first offer on the next
   cube. Cube and chip transfers are forbidden. Garnet transfers are allowed.
   A player can keep their chip count private.
4. After 17 cube auctions, sell the right to inspect the second hidden cube in
   a garnet auction. The highest bidder sees it privately and decides whether
   to put it back into the auction pool or remove it.
5. Add the signed cube values and one point per unspent chip. Each contiguous
   run contributes only its value closest to zero. Garnets do not count toward
   score. Highest score wins. Lowest becomes the elimination candidate.
   Sources report five garnets for the winner and two for other players except
   the elimination candidate. The show's general rules awarded Tokens of Life
   and used winner selection to break a tie for last.

The written accounts leave the special-auction bid tie and no-bid procedures
unclear. The Korean account describes the first cube as hidden through the end
of the auction. The English summary describes it as never shown. Neither
settles whether it was revealed after scoring.

Sources [broadcaster's rules video](https://www.youtube.com/watch?v=LM-8P8Srxcc),
[episode rules transcription](https://d.namu.moe/w/%EB%8D%94%20%EC%A7%80%EB%8B%88%EC%96%B4%EC%8A%A4%3A%EA%B7%B8%EB%9E%9C%EB%93%9C%20%ED%8C%8C%EC%9D%B4%EB%84%90/8%ED%99%94),
[English rules summary](https://www.puzzlthink.com/en/survival-games/the-genius-4/minus-auction-2),
and [tvN season rules](https://tvn.cjenm.com/ko/thegenius4/contents/).

## Day 2 Main Match

Use the existing GameOfFools Minus Auction on Node with seven players. Keep nine
chips per player, the same cube values, take-or-pass play, and consecutive-run
scoring. Use seeded seating and starting order. Set aside one cube and auction
32. A player with no chips must take. The removed cube is hidden during play
and visible in the engine's terminal view. Pieces remain outside the auction.
There is no special auction or broadcast garnet award. The tournament's normal
Piece rewards and elimination rules apply.

The seventh seat raises the starting chip supply from 54 to 63. Removing garnet
spending also removes the advantage of entering the game with a large Piece
balance. The test validates operation at seven seats. Competitive balance at
seven has yet to be measured.

## Death Match broadcast baseline

The Genius Grand Final, episode 1, played Black and White between two duelists.

1. Each duelist gets nine tiles, numbered 0 to 8. Even tiles are black and odd
   tiles white. A coin toss selects the first leader.
2. The leader plays a tile face down. The other duelist sees its color and
   responds with a face-down tile. A used tile cannot be played again that match.
3. The dealer compares the numbers. The higher number scores one point. A tie
   gives neither player a point. Contestants see the opposing color and the
   result. The dealer keeps the actual number hidden.
4. The round winner leads the next round. On a tied round, the previous leader
   leads again. After nine rounds the higher total wins and the loser leaves.
   A tied match is replayed with fresh tiles.
5. Season 4 selected Death Matches from a preannounced pool. Unwanted matches
   could be struck according to the episode limits, then the dealer drew from
   remaining options. The season pool excluded games already used.

The sources do not specify the replay's opening procedure. The Season 4 opening
coin toss comes from the Korean rules account summarized in English.

Sources [Season 4 game rules](https://www.puzzlthink.com/en/survival-games/the-genius-4/black-and-white)
and [tvN season rules](https://tvn.cjenm.com/ko/thegenius4/contents/).

## Day 2 Death Match

Use the existing GameOfFools Obsidian & Ivory on Node. Day 2 fixes the duel in
advance and allows the game to repeat from Day 1. The opening lead is drawn by
the seeded referee coin toss. The engine's terminal view can reveal played
values. On a tied match, the referee announces who has draw priority and who
responds to the first tile in the replay. An outright replay win decides the
match. A second tie goes to the priority player.

## Tournament overlay

Highest score earns first-place immunity. Lowest place must fight and cannot
buy a shield. Ranking ties favor game-declared winners, then more Pieces, then
prior main-match wins, then seeded order. Eligible opponents are offered
two-Piece shields from the bottom of the remaining standings upward. If all
eligible opponents buy, payments stand, their shields lose effect, and last
place chooses a challenger from the players below first place.
