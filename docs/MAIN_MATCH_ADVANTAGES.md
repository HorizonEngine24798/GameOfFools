# Main Match advantages

## Playing with the shop

In a solo game designed for three or more seats, open **Optional advantage**. You get **12 Pieces** for that match. Buy on your turn, then make your move. You can buy an offer repeatedly while you can afford it. A new match resets the budget. The AI uses its ordinary actions.

For a new full tournament, set `"main_match_advantages": true` in its config or pass `--main-match-advantages` to `run_tournament.py`:

```sh
python3 run_tournament.py --config tournament/configs/guaranteed_kill_mixed.json --main-match-advantages
```

This uses the Node game engine. Contestants can buy on their turn at the table or before locking their move in the Dealer Room. The referee offers only the game move during an overdue booth submission. Both tournament rulesets support the shop. `devils_plan_s1` reserves each contestant’s last Piece when buying. Awards, penalties, transfers and Death Match shields use the same persistent balance. Death Matches and finals have no shop.

`events.jsonl` records purchases, prices, and balances before and after. `MATCH_RESULT` records awards and deductions by seat with the option enabled. `summary.json` and AI Review show each contestant’s season spending. Checkpoints retain balances and cumulative spending. Private clues appear in the buyer’s game view and notes. Old configs without the setting use their existing rules. A resumed run uses its saved setting.

| Offer | Cost | Effect |
| --- | ---: | --- |
| Finish boost | 2 | Adds one ranking point at settlement. Available in every shop-enabled match. |
| Last-place insurance | 1 | Adds one ranking point if the buyer’s table score is the lowest, including ties. Available in every shop-enabled match. |
| Chip reserve | 1 | Adds three chips in Minus Auction, Scamming Horse Race, Seed Poker, Cooperative Hold’em, and Doubt Yutnori. |
| Working capital | 1 | Adds three cash to the buyer’s trading balance in Stormy Stock Market. |
| Private scouting | 2 | Reveals one new piece of game information only to the buyer. |

If a finish purchase pays out, the referee assigns one ranking point per distinct table-score step, from zero at the bottom. It adds each player’s purchased points and ranks by the new totals. This can reorder individual standings in team games. The settlement retains the table scores and the bonus points.

Scouting covers upcoming cubes in Minus Auction, card faces in Open, Pass and Seed Poker, race placings in Scamming Horse Race, infection in Zombie Game, price changes in Stormy Stock Market, upcoming draws in Miner Game, opposing hands in Cooperative Hold’em, the concealed roll in Doubt Yutnori, the next roll in Rules Race, and target valuation in How Much? Each reveal leaves the game move open.

## Broadcast research

The broadcasts used direct purchases, refundable deposits, wagers, and payout thresholds. The tables record the program’s costs and rewards. GameOfFools uses the prices above. A price marked unconfirmed was absent from the sources consulted or lacked enough detail to verify.

### The Genius

The [Garnet match audit](GAME_COVERAGE.md#main-matches-that-use-garnets) records the confirmed costs, payouts, and corresponding GameOfFools behavior. These are the four seasons’ Main Match lineups and findings.

| Season | Confirmed spending or wagering | Other Main Matches reviewed |
| --- | --- | --- |
| 1 | E4 Zombie Game sold antidotes for **5**. E5 Scamming Horse Race sold clues at **3** each. E7 Open, Pass sold card packs at **1, 2, or 3**. E10 Confined Scamming Horse Race started clue pricing at **3** and raised later prices. | E1 1, 2, 3 Game, E2 Election Game, E3 Abundance and Famine, E6 Catch the Burglar, E8 Kong’s Dilemma, E9 Expression Auction, and E11 5:5 Game have no dealer purchase price confirmed. Election Game used campaign chips to buy support. Abundance and Famine awarded one Garnet per three units of earned food. [Season 1 episode rules](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game), [Election Game](https://www.puzzlthink.com/en/survival-games/the-genius-1/election-game) |
| 2 | E3 King Game charged **2** for the first rebellion and raised the price. E6 Monopoly Game charged **10** to discard a bomb. E7 God’s Judgment charged a **5-Garnet deposit per special die**. tvN confirms the winner gets the deposit back and a sole winner receives their score in Garnets. The separable dice made obtaining several especially valuable. E8 Minus Auction took Garnets for cube refusals. | E1 Food Chain, E2 Seat Exchange, E4 Blackout Game, E5 7 Commandments, E9 Layoff, E10 Big Deal Game, and E11 Elevator Game have no dealer purchase price confirmed. [tvN Main Match rules](https://tvn.cjenm.com/ko/thegenius2/contents1/), [God’s Judgment broadcast](https://www.youtube.com/watch?v=P3KOozxxgSU), [season overview](https://en.wikipedia.org/wiki/The_Genius:_Rule_Breaker) |
| 3 | E11 Doubting Yutnori charged **1** for a wrong challenge. Guest wagers could risk **1–5** on a first finisher and **1–10** on the assigned winner. A Black Mission used separate Black Garnets outside the Main Match. | E1 Fruit Stand, E2 Jury Game, E3 Middle Race, E4 Swords and Shields, E5 Miner Game, E6 Stormy Stock Market, E7 Constellation, E8 Investment and Donation, E9 Middle Race II, and E10 Chain Auction have no dealer purchase price confirmed. Fruit Stand granted Secret or Change as an item and paid 1 Garnet at ₩40,000 and 2 at ₩50,000. Chain Auction used supplied coins. [tvN Main Match rules](https://tvn.cjenm.com/ko/thegenius3/contents1/), [Doubting Yutnori](https://www.puzzlthink.com/en/survival-games/the-genius-3/doubting-yutnori) |
| 4 | E7 Seed Poker fell back to Garnet bets at zero chips. E8 Minus Auction II allowed a **1-Garnet** pass at zero chips and auctioned control of a hidden cube. E10 Cooperative Hold’em used season balances for a **1-Garnet** ante and subsequent bets. | E1 ID Exchange, E2 Horror Race, E3 Today’s Menu, E4 Fish Shop, E5 Loyalists and Rebels, E6 Garnet Thief, E9 Horror Race II, and E11 How Much? have no dealer purchase price confirmed. Horror Race and Garnet Thief used balances for ranking. Garnet Thief also used a penalty for an unsuccessful false declaration and limited transfers. [tvN rules](https://tvn.cjenm.com/ko/thegenius4/contents/), [Garnet Thief](https://www.puzzlthink.com/en/survival-games/the-genius-4/garnet-thief), [season overview](https://en.wikipedia.org/wiki/The_Genius:_Grand_Final) |

### The Devil’s Plan

| Day | Main Match | Spending and settlement |
| --- | --- | --- |
| S1 D1 | Virus Game | Role objectives and survival could award Pieces. No dealer purchase confirmed. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_1_Main_Match:_The_Virus_Game) |
| S1 D2 | Rules Race | The group adopted a rule allowing **1 Piece** for a special die roll. The top three received **3, 2, 1** and the bottom three lost **1, 3, 5**, in finish order. [Episode transcript](https://www.springfieldspringfield.co.uk/view_episode_scripts.php?episode=s01e03&tv-show=the-devils-plan-2023) |
| S1 D3 | Secret Number | **1 Piece** bought another set of four clue tickets. Scores at **6, 11, 16** earned **1, 2, 3** Pieces. Low scores incurred deductions. Last place lost three. [Episode transcript](https://www.springfieldspringfield.co.uk/view_episode_scripts.php?episode=s01e05&tv-show=the-devils-plan-2023) |
| S1 D4 | Zoo | Piece awards depended on score and bonus conditions. No purchase confirmed. The separate Scale Game prize match charged **1 Piece** for a weight guess and awarded two for success. [Zoo transcript](https://www.springfieldspringfield.co.uk/view_episode_scripts.php?episode=s01e07&tv-show=the-devils-plan-2023), [Scale Game transcript](https://www.springfieldspringfield.co.uk/view_episode_scripts.php?episode=s01e08&tv-show=the-devils-plan-2023) |
| S1 D5 | Laying Grass | A **5×5** square broke even. Each step in square size increased or decreased the award by one Piece. Board position unlocked special actions. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_5_Main_Match:_Laying_Grass) |
| S1 D6 | Equation High-Low | Each Piece converted to **5 wagering chips**. Losing the stack could eliminate a player. [Episode transcript](https://www.springfieldspringfield.co.uk/view_episode_scripts.php?episode=s01e10&tv-show=the-devils-plan-2023) |
| S2 D1 | Crooked Cops | Piece awards followed arrests and role outcomes. Police could earn one per thief arrest and one for correctly outing a corrupt cop. The four successful adversaries got three each in the episode. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_1_Main_Match:_Crooked_Cops) |
| S2 D2 | Unknown | Three Pieces for reaching the center first and one each for the next four by square rank. No dealer purchase confirmed. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_2_Main_Match:_Unknown) |
| S2 D3 | Halloween Monster | The leading players shared six Pieces. The three episode winners got two each. No dealer purchase confirmed. [Match results](https://www.dexerto.com/tv-movies/the-devils-plan-season-2-winners-eliminations-match-results-3190302/) |
| S2 D4 | Treasure Island | **1 Piece** bought a box clue. The treasure gave the right to take **4 Pieces** from a player. Scores at 31 and 41 earned **1** and **2**. Scores at 20 or lower and 10 or lower lost **1** and **2**. [Episode transcript](https://www.subtitlecat.com/subs/1740/The.Devil%27s.Plan.S02E07.en.html) |
| S2 D5 | Balance Mancala | A **15-point** threshold governed a Piece penalty. The lowest finisher owed four Pieces. No dealer purchase confirmed. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_5_Main_Match:_Balance_Mancala) |
| S2 D6 | Doubt and Bet | Bets could risk card slots or Pieces. Calling or raising a challenge could risk more Pieces. Recurring deductions began at round 15. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_6_Main_Match:_Doubt_and_Bet) |
| S3 D1 | Either Or | A collective **8-Piece** payment could reduce eliminations from two to one. The solo Count the Rectangles challenge could award three Pieces. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_1_Main_Match:_Either_Or) |
| S3 D2 | Mystery Stock Market | **1 Piece** bought an advance rule clue for one stock or **₩10,000** virtual cash. Purchases closed after round 20. Asset thresholds of ₩1.5m, ₩3m, and ₩6m paid **1, 2, 3** Pieces. [Episode transcript](https://www.subtitlecat.com/subs/1789/The.Devil%27s.Plan.S03E04.en.html) |
| S3 D3 | Gem Black Market | A Piece auction decided who went first. Once during the match, **1 Piece** could reveal a buyer-slot or discard card. Scoring with a diamond paid one Piece. [Episode transcript](https://www.subtitlecat.com/subs/1797/The.Devil%27s.Plan.S03E07.en.html) |
| S3 D4 | Auction Bingo | Players bid with 30 supplied coins. No separate Piece purchase price confirmed. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_4_Main_Match:_Auction_Bingo) |
| S3 D5 | Hidden Word | The match ranked clues and guesses. A Piece purchase price and full Piece payout schedule were not confirmed. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_5_Main_Match:_Hidden_Word) |
| S3 D6 | Hit, Stay | Each Piece added one chip to a base stack of 30. The episode’s Personal Gain choice added ten more chips. Players then wagered chips. [Match overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan#Day_6_Main_Match:_Hit,_Stay) |

### Bloody Game and Society Game

| Show or Money Challenge | Confirmed price or currency use | Payout or context |
| --- | --- | --- |
| Bloody Game S1 · Distribution Game | **₩10m** bought an extra public question after the initial questioning. | The result awarded ₩20m and immunity passes to the winning side. [Distribution Game](https://www.puzzlthink.com/en/survival-games/bloody-game-1/distribution-game) |
| Bloody Game S1 · Equation Game | **₩3m** to discard a registered card. | The winner got ₩20m and an immunity pass. [Equation Game](https://www.puzzlthink.com/en/survival-games/bloody-game-1/equation-game) |
| Bloody Game S1 · Rich Game | **₩5m** for an identity reveal or an extra chip. **₩3m** for the direction of one asset’s next move. | The winner got ₩20m and an immunity pass. [Rich Game](https://www.puzzlthink.com/en/survival-games/bloody-game-1/rich-game) |
| Bloody Game S2 · Real Time | **₩10m** for two game coins, up to three purchases. | The leader got ₩20m and expulsion authority. [Real Time](https://www.puzzlthink.com/en/survival-games/bloody-game-2/real-time) |
| Bloody Game S2 · Black & White | **₩10m** to change a card color, once per round. | The leader got ₩20m and became ruler. [Black & White](https://www.puzzlthink.com/en/survival-games/bloody-game-2/black-and-white) |
| Bloody Game S2 · Day and Night | Up to five extra coins at **₩10m each**. | First to ten points got ₩20m and an exemption. [Day and Night](https://www.puzzlthink.com/en/survival-games/bloody-game-2/day-and-night) |
| Bloody Game S2 · Main Color | **₩10m** for an extra vote or a card color change. | The majority color affected scoring each round. [Main Color](https://www.puzzlthink.com/en/survival-games/bloody-game-2/main-color) |
| Bloody Game S2 · Real Time Auction | Mansion players could buy up to five extra coins at **₩10m each**. | A mansion winner got ₩20m and two exemptions. A ghost winner got ₩2m and one. [Real Time Auction](https://www.puzzlthink.com/en/survival-games/bloody-game-2/real-time-auction) |
| Bloody Game S2 · Number Auction semifinal | **₩10m** bought one extra 11-value bid block once per game. | The extra block expands the player’s bidding denominations. [Number Auction](https://www.puzzlthink.com/en/survival-games/bloody-game-2/number-auction) |
| Bloody Game S3 · season format | A **₩20m** extra vote applied to elimination voting. Equation Link and Seven Note used local coins that could contribute to the award. | The usual challenge win paid ₩20m, two immunity passes and a Pandora’s box key, with game-specific additions. [Season 3 guide](https://www.puzzlthink.com/en/survival-games/bloody-game-3), [Equation Link](https://www.puzzlthink.com/en/survival-games/bloody-game-3/equation-link), [Seven Note](https://www.puzzlthink.com/en/survival-games/bloody-game-3/seven-note) |
| Bloody Game X · Running Mate | Team funds could buy an extra hand card or reverse play order. The match guide does not give a price. | The winning team earned ₩50m and immunity. [Running Mate](https://www.puzzlthink.com/en/survival-games/bloody-game-x/running-mate) |
| Bloody Game X · Mystery Time II | **₩10m each** for a picture replay or keyword check. | First place won ₩50m and an extra vote. [Mystery Time II](https://www.puzzlthink.com/en/survival-games/bloody-game-x/mystery-time-2) |
| Bloody Game X · Blind Auction | **₩20m** for an extra bidding cube or for the identity and price of the median item. | First place won ₩50m. [Blind Auction](https://www.puzzlthink.com/en/survival-games/bloody-game-x/blind-auction) |
| Bloody Game X · Equation Combo | **₩10m** for a +10 tile or an additional searcher in the next round. | Each team in the winning alliance got ₩50m and immunity. [Equation Combo](https://www.puzzlthink.com/en/survival-games/bloody-game-x/equation-combo) |
| Bloody Game X · Killer Game | **₩10m** for room choice or immediate release from detention. | Players meeting their role objective got ₩20m and immunity. [Killer Game](https://www.puzzlthink.com/en/survival-games/bloody-game-x/killer-game) |
| Bloody Game X · Project Galaxy | **₩10m** for a location check or five local coins. | The top scorer got ₩20m and two immunity passes. [Project Galaxy](https://www.puzzlthink.com/en/survival-games/bloody-game-x/project-galaxy) |
| Society Game S1 and S2 · team challenges | No personal-wallet advantage price confirmed in the episode previews. Mini-challenge prizes could include equipment or other help. | S1 started with ₩10m for the winning village, allocated by its leader. Later challenges paid ₩15m or ₩20m. S2 awarded ₩10m to one villager chosen by the winning leader. [tvN episode previews](https://tvn.cjenm.com/ko/societygame/episodes/), [S1 results](https://en.wikipedia.org/wiki/Society_Game#Result_chart), [S2 production briefing](https://www.nocutnews.co.kr/news/4836643) |

The [game inventory](GAME_COVERAGE.md) lists the remaining named challenges across those seasons. It includes Bloody Game S1’s Mine Game and Change Box, S2’s First Come, Ascending Order, Number Change and Equation Road, and S3’s Mystery Time, Criminal Memory, Try 13, and Good and Evil. These sources establish some game-specific payouts. For example, Equation Road paid ₩10m per five unspent game coins and Criminal Memory paid each winner ₩20m plus immunity. A dealer purchase price was not established for these examples. Treat unlisted prices as unverified. [Bloody Game S1](https://www.puzzlthink.com/en/survival-games/bloody-game-1), [Equation Road](https://www.puzzlthink.com/en/survival-games/bloody-game-2/equation-road), [Criminal Memory](https://www.puzzlthink.com/en/survival-games/bloody-game-3/criminal-memory).
