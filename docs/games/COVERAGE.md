# Game coverage and currency

GameOfFools has 45 broadcast-inspired games and two original browser games. This inventory compares playable engine IDs with named broadcast matches. An episode record, similar mechanic, or matching title alone does not establish coverage. The [broadcast rules audit](BROADCAST_AUDIT.md) tracks fidelity for existing adaptations.

## Game gaps by season

English titles vary by translation. The lists cover named challenges identified in the cited guides, including finals, prize games, and prison matches where documented. Untitled side tasks, casino mini-games, and individual physical legs have incomplete source coverage.

### The Devil’s Plan

| Season | Named matches without a playable counterpart |
| --- | --- |
| 1 | **Main:** Secret Number, Zoo, Laying Grass. **Prize:** Cooperative Puzzle, Fragments of Memory, Word Tower, Scale Game, Montage, Four-Player Three in a Row. **Hidden:** Blind Gomoku and the one-Piece prison puzzles. **Final:** Dice Poker was announced but never played. |
| 2 — Death Room | **Main:** Crooked Cops, Unknown, Halloween Monster, Treasure Island, Balance Mancala, Doubt and Bet. **Prison:** Remove One, Time Auction, Sniper Hold’em, Triple Dice, Wall Go, Equation Pyramid. **Finals:** Big Small, Bagh Chal, Question and Truth. **Hidden:** Knight’s Tour and the prison vault challenge. |
| 3 — Dead Again | **Main:** Either Or (including Memory Poker and Count the Rectangles), Mystery Stock Market, Gem Black Market, Auction Bingo, Hidden Word, Hit, Stay. **Prison:** Heavy 13, Russian Roulette, Piggy Bank, Wall Go II, Tower of Equations, **Gradation**. **Exile:** Piece Puzzle, Spot the Difference, Secret Code, Loop Fence Puzzle, Symmetrical Puzzle, Flags Around the World, Point Gomoku. **Finals:** Card Janggi, Color Link, Equation Traffic Light. **Hidden:** Secret Vault and the Divine Test’s Magic Square 49 puzzle. |

Sources [season-by-season episode and match guide](https://en.wikipedia.org/wiki/The_Devil%27s_Plan), [Season 1 finale recap](https://www.dexerto.com/tv-movies/the-devils-plan-games-explained-2310672/), [Season 2 match results](https://www.dexerto.com/tv-movies/the-devils-plan-season-2-winners-eliminations-match-results-3190302/), [Netflix’s Season 3 announcement](https://about.netflix.com/en/news/the-devils-plan-dead-again-main-trailer), and [Season 3 game index](https://www.scriptedmurder.com/devils-plan).

### The Genius

| Season | Named gaps |
| --- | --- |
| 1 — Rules of the Game | Election Game, Catch the Burglar, Kong’s Dilemma, Winning Streak, Image Game. Confined Scamming Horse Race is missing as a distinct version. [Season 1](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game) |
| 2 — Rule Breaker | Seat Exchange, King Game, Blackout Game (including the Death Match version), 7 Commandments, Monopoly Game, God’s Judgment, Layoff, Big Deal Game, Elevator Game, Truth Detector. [Season 2](https://en.wikipedia.org/wiki/The_Genius:_Rule_Breaker) |
| 3 — Black Garnet | Constellation Game, Investment and Donation. Middle Race II is missing as a distinct version. The three Black Missions (Observation, Memory, Mathematics) have no challenge or redemption flow. [Season 3](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet) |
| 4 — Grand Final | ID Exchange, Horror Race, Today’s Menu, Fish Shop, Loyalists and Rebels, Garnet Thief, Horror Race II. The catalog has a shared Minus Auction entry with documented gaps in its Season 4 version. [Season 4](https://en.wikipedia.org/wiki/The_Genius:_Grand_Final) |

### Bloody Game

| Season | Named gaps |
| --- | --- |
| 1 | Mine Game, Change Box (little broadcast detail), Rich Game, Battle Rock Paper Scissors, Strategy Card Game, Money and Bug Game, Minus Ladder, Running Puzzle. One Formula Game engine represents the two equation formats. [Season 1](https://www.puzzlthink.com/en/survival-games/bloody-game-1) |
| 2 | First Come, Jungle Maze, Ascending Order, Color Turn, Number Change, Secret Dice, Equation Road, Mystery Number, Real Time, Maze Code, Black & White, Day and Night, Pattern Block, Main Color, Real Time Auction, Battle Ascending, Number Auction, Hidden Mission. [Season 2](https://www.puzzlthink.com/en/survival-games/bloody-game-2) |
| 3 | First Come, Switch Poker, Mystery Time, Balance Match, Predict the Wins, Brick Build, Equation Link, Blind Betting, Seven Note, Hidden Code, Criminal Memory, Equation Maze, Try 13, Memory 30, Good and Evil, Black Village, Cut Line, Memory Count, Art Auction, Mix and Match, Crime Note (limited detail). [Season 3](https://www.puzzlthink.com/en/survival-games/bloody-game-3) |
| X | Team Escape, Running Mate, Mosaic Puzzle, Mystery Time II, Three-Story Omok, Blind Auction, Commute from Hell, Equation Combo, Ring the Bell, Memory Maze, Killer Game, High and Low, Project Galaxy, Mix and Match II, Prediction Race, Pyramid Number, Choice Hold’em, Card Chess. [Bloody Game X](https://www.puzzlthink.com/en/survival-games/bloody-game-x) |

Two titles collide across shows. Bloody Game 2’s Black & White is a multiplayer minority-color game. Bloody Game X’s Memory Maze is a recall and buzzer challenge. The existing engines under those names are adaptations from The Genius. [Black & White](https://www.puzzlthink.com/en/survival-games/bloody-game-2/black-and-white), [Memory Maze](https://www.puzzlthink.com/en/survival-games/bloody-game-x/memory-maze).

### Society Game

Neither season has a playable match in the broadcast-inspired catalog.

| Season | Named gaps |
| --- | --- |
| 1 | Human Janggi, Round Table of Suffering, Five-Legged Race, Floor Removal, Number Climbing, Foul Ball, Indomitable Runner, Lumberjack, Mosaic, Rolling Word, Laundry Wringing, Final Challenge. |
| 2 | Ten Made, Jungle Gym, Russian Janggi, Rocking Bridge, Triangular Tug of War, Cube Code, Color Punch, Memory Hold’em, Multi Count, Unlock Relay, Memory Tower, Final Challenge. |

Sources [tvN episode previews](https://tvn.cjenm.com/ko/societygame/episodes/), [episode guide for both seasons](https://www.tvmaze.com/shows/23154/society-game/episodeguide), and [team-challenge descriptions](https://en.wikipedia.org/wiki/Society_Game#Team_Challenges).

## Currency in GameOfFools

| Where | What players earn or spend | What the repo records |
| --- | --- | --- |
| Tournament main matches | Starts at three Pieces by default. Up to two game-declared winners receive **+2 each**, in ranked order. The `devils_plan_s1` ruleset also deducts **1** from the bottom one or two nonwinners, depending on table size. The optional shop spends from the same balance. | The reward formula is in the [orchestrator](../../tournament/orchestrator.py). Shop-enabled runs record individual awards and deductions, purchase costs and before/after balances. Checkpoints retain balances and summaries report final totals and spending. |
| Tournament transactions | Players can transfer Pieces to someone in the same room while keeping at least one. In `guaranteed_kill`, eligible players can buy a **2-Piece Death Match Exemption Shield**. First place is immune and last place must fight. If all eligible opponents buy shields, purchases stand and the mandatory duelist picks an opponent below first place. | `PIECE_TRANSFER`, `SHIELD_USED`, `SHIELDS_OVERRIDDEN`, and `DEATH_MATCH_SELECTION` events in the current referee. The [archived Day 1 run](../../experiments/luna/archive/day-01-evidence/events.jsonl) records six shield purchases. |
| Browser games | Each table starts fresh. In solo games designed for three or more seats, the **Optional advantage** button gives the human player a local budget of 12 Pieces. | The shop shows the budget and a private list of purchases. The [broadcast archive](../../app/data/broadcast_matches.json) contains historical outcomes. |
| Signal Ledger | Start with **2 credits**. Accepting an honest claim earns **1 each**. Catching a bluff earns the reader **1**. A private odd/even clue costs **2**. | Round history records credit earnings and scans. The board shows your balance. |

The broadcasts use game-specific amounts. The Genius S1’s 1, 2, 3 Game gives the winner one Garnet. In S3 a Death Match win can award a Black Garnet, and three can buy a chance to escape via a Black Mission. The Devil’s Plan S1 gives players one Piece to start, then awards or takes Pieces according to match rules. For example, Laying Grass leaves a 5×5 result even and takes one Piece for a 4×4 result. Bloody Game 2’s Black & White permits a ₩10 million card-color change. Society Game initially awards the winning team ₩10 million for the leader to distribute. These examples are source references for the corresponding matches. [The Genius S1](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game#Episode_1:_1-2-3_Game_(13_Contestants)), [The Genius S3](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet#Format_Change), [The Devil’s Plan S1](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Season_1_(2023)), [Bloody Game 2](https://www.puzzlthink.com/en/survival-games/bloody-game-2/black-and-white), [Society Game](https://en.wikipedia.org/wiki/Society_Game#Rules).

## Main matches that use Garnets

Broadcast examples with an explicit Garnet action. The first table covers purchases, fees, and deposits. The second covers wagers that draw on the season balance. See [the Main Match shop](ADVANTAGES.md) for original effects, prices, and further episode research.

| The Genius episode | Broadcast purchase | Broadcast reward | GameOfFools behavior |
| --- | --- | --- | --- |
| S1 E4 · Zombie Game | **5 Garnets** for an extra antidote. | The highest-scoring surviving human gets one Garnet per point in an outright human win. If everyone is infected, each original zombie gets three. [Zombie Game](https://www.puzzlthink.com/en/survival-games/the-genius-1/zombie-game) | Starts with one cure per player. The shop sells private infection scans. [Engine](../../app/src/games/zombieGame.js) |
| S1 E5 · Scamming Horse Race | **3 Garnets** to read an extra clue. | One Garnet per ten betting chips at settlement. [Scamming Horse Race](https://www.puzzlthink.com/en/survival-games/the-genius-1/fraud-horse-race) | The shop sells reports that reveal one additional finishing position at a time and three-chip reserves. [Engine](../../app/src/games/scammingHorseRace.js) |
| S1 E7 · Open, Pass | **1, 2, or 3 Garnets** for an extra card pack before choosing the deck. | Five Garnets for first and two for second. [Open, Pass](https://www.puzzlthink.com/en/survival-games/the-genius-1/open-pass) | The shop reveals upcoming cards in the dealt deck. [Engine](../../app/src/games/openPass.js) |
| S1 E10 · Confined Scamming Horse Race | Guest partners buy additional clues. The price starts at **3 Garnets** and rises by one with each purchase. | One Garnet per ten chips won by the combined player and guest. [Season 1 episode summary](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game#Episode_10:_Confined_Scamming_Horse_Race_(4_Contestants)) | No distinct playable version. |
| S2 E3 · King Game | Pay **2 Garnets** for the first use of a Rebellion Token to switch areas. The price rises by one after each use. | Players outside the Death Match get one Garnet. [King Game](https://www.puzzlthink.com/en/survival-games/the-genius-2/king-game) | No playable version. |
| S2 E6 · Monopoly Game | **10 Garnets** to remove one bomb card. | A resource monopoly awards five Garnets. A bomb monopoly awards ten. [Season 2 episode summary](https://en.wikipedia.org/wiki/The_Genius:_Rule_Breaker#Episode_6:_Monopoly_Game_(8_Contestants)) | No playable version. |
| S2 E7 · God’s Judgment | **5-Garnet deposit per special die**, returned to the winner. | tvN gives a sole winner Garnets equal to their score. The ten-Garnet figure in an English summary corresponds to the recorded win. [tvN Main Match rules](https://tvn.cjenm.com/ko/thegenius2/contents1/), [episode summary](https://en.wikipedia.org/wiki/The_Genius:_Rule_Breaker#Episode_7:_God%27s_Judgment_(7_Contestants)) | No playable version. |
| S2 E8 · Minus Auction | Garnets can pay for a pass. The taker receives any Garnets on the cube. | The winner receives five Garnets. [tvN episode clip](https://www.youtube.com/watch?v=cVieM3rn_gk), [match summary](https://www.puzzlthink.com/en/survival-games/the-genius-2/minus-auction) | The shared Minus Auction engine requires a chip to pass. [Engine](../../app/src/games/minusAuction.js) |
| S4 E8 · Minus Auction II | Pay **1 Garnet** to pass when out of chips. A separate Garnet auction sells the right to inspect and decide whether to use a hidden cube. | Five Garnets for first and two for everyone except first place and the elimination candidate. [Minus Auction II](https://www.puzzlthink.com/en/survival-games/the-genius-4/minus-auction-2) | The shop sells chip reserves and previews of cubes still in the auction queue. Passes spend chips. [Day 2 baseline](../DAY_2_MATCH_RULES.md) |

| The Genius episode | Broadcast wager | GameOfFools behavior |
| --- | --- | --- |
| S3 E11 · Doubting Yutnori | Garnets are at risk when challenging a claim and when backing a guest. [Doubting Yutnori](https://www.puzzlthink.com/en/survival-games/the-genius-3/doubting-yutnori) | The engine uses chips confined to the match. [Engine](../../app/src/games/doubtYutnori.js) |
| S4 E7 · Seed Poker | A player out of chips has to bet Garnets to stay in. [Seed Poker](https://www.puzzlthink.com/en/survival-games/the-genius-4/seed-poker) | The engine uses a fresh chip stack. [Engine](../../app/src/games/seedPoker.js) |
| S4 E10 · Cooperative Hold’em | Players ante **1 Garnet** each and bet Garnets from their season balance. The first bankrupt contestant becomes the elimination candidate. [Cooperative Hold’em](https://www.puzzlthink.com/en/survival-games/the-genius-4/cooperative-holdem) | The engine uses a fresh chip stack. [Engine](../../app/src/games/coopHoldem.js) |
