# GameOfFools Game Rules and AI Reference

This guide documents the rules, setup, turn flow, winning conditions, and AI for all 47 playable games.

> **Fan-Made Disclaimer:** All games in *GameOfFools* are independent, non-commercial, fan-made digital creations inspired by television survival strategy formats. They are not certified broadcast reproductions. See [the broadcast rules audit](BROADCAST_RULE_AUDIT.md) for checked differences and unreviewed games.

## Quick Index

| # | Game | ID | Players | Category | AI Solver Family |
| :-: | :--- | :--- | :-: | :--- | :--- |
| 1 | **Black and White** | `black_and_white` | 2P | 1v1 Duel | Hidden-Info / Bayesian Nash |
| 2 | **Black and White 2** | `black_and_white_2` | 2P | 1v1 Duel | Hidden-Info / Budget Nash |
| 3 | **Betting Black and White** | `betting_black_and_white` | 2P | 1v1 Duel | Hidden-Info / Bayesian EV |
| 4 | **Indian Poker** | `indian_poker` | 2P | 1v1 Duel | Hidden-Info / Bayesian Nash |
| 5 | **Indian Hold'em** | `indian_holdem` | 2P | 1v1 Duel | Hidden-Info / Bayesian Nash |
| 6 | **Double-Sided Poker** | `double_sided_poker` | 2P | 1v1 Duel | Hidden-Info / Bayesian EV |
| 7 | **Betting Rock Paper Scissors** | `betting_rps` | 2P | 1v1 Duel | Hidden-Info / Anti-Bet Nash |
| 8 | **Twelve Chess (Animal Chess)** | `twelve_chess` | 2P | 1v1 Duel | Perfect-Info Search |
| 9 | **Monorail** | `monorail` | 2P | 1v1 Duel | Perfect-Info Spatial Search |
| 10 | **Quattro** | `quattro` | 2P | 1v1 Duel | Hidden-Info / Combinatorial EV |
| 11 | **Find a Set (Gyul! Hap!)** | `gyul_hap` | 2P | 1v1 Duel | Pattern / Constraint Solver |
| 12 | **Same Picture Hunt / Same Number Hunt** | `same_picture_number_hunt` | 2P | 1v1 Duel | Memory / Pattern Solver |
| 13 | **Memory Maze** | `memory_maze` | 2P | 1v1 Duel | Memory / Stochastic Path |
| 14 | **Laser Chess** | `laser_chess` | 2P | 1v1 Duel | Perfect-Info Search |
| 15 | **Mystery Sign** | `mystery_sign` | 2P | 1v1 Duel | Memory / Constraint Solver |
| 16 | **Number Chess** | `number_chess` | 2P | 1v1 Duel | Hidden-Info Grid Search |
| 17 | **Sun, Moon, and Star** | `sun_moon_star` | 2P | 1v1 Duel | Hidden-Info / Bayesian EV |
| 18 | **Strategy Yutnori** | `strategy_yutnori` | 2P | 1v1 Duel | Stochastic Race Search |
| 19 | **Nine Men's Morris (Final Match)** | `nine_mens_morris` | 2P | 1v1 Duel | Perfect-Info Search |
| 20 | **Hexagon (Final Match)** | `hexagon` | 2P | 1v1 Duel | Memory / Constraint Solver |
| 21 | **Minus Auction / Minus Auction 2** | `minus_auction` | 3–6P | 3–6 Players | Multiplayer Hidden-Info |
| 22 | **Chain Auction** | `chain_auction` | 3–6P | 3–6 Players | Multiplayer Auction EV |
| 23 | **Expression Auction** | `expression_auction` | 3–6P | 3–6 Players | Multiplayer Auction EV |
| 24 | **5:5 Game** | `five_five_game` | 3–6P | 3–6 Players | Deduction / Entropy |
| 25 | **Seed Poker** | `seed_poker` | 3–6P | 3–6 Players | Hidden-Info / Rank Inversion |
| 26 | **Coop Hold'em** | `coop_holdem` | 3–6P | 3–6 Players | Multiplayer Poker EV |
| 27 | **How Much?** | `how_much` | 3–6P | 3–6 Players | Hidden-Info / Bidding Nash |
| 28 | **Doubt Yutnori** | `doubt_yutnori` | 3–6P | 3–6 Players | Bluff / Bayesian Doubt |
| 29 | **Equation Hi-Lo** | `equation_hi_lo` | 3–6P | 3–6 Players | Combinatorial Math / Hi-Lo |
| 30 | **Formula Game / Strategy Formula Game** | `formula_game` | 3–6P | 3–6 Players | Combinatorial Math Draft |
| 31 | **Food Chain Game** | `food_chain_game` | 7–16P | 7–16 Players | Social-Deduction & Coalition |
| 32 | **Zombie Game** | `zombie_game` | 7–16P | 7–16 Players | Social-Deduction & Coalition |
| 33 | **1, 2, 3 Game** | `1_2_3_game` | 7–16P | 7–16 Players | Hidden-Info / Mixed Nash |
| 34 | **Abundance and Famine** | `abundance_and_famine` | 7–16P | 7–16 Players | Congestion / Prisoner Dilemma |
| 35 | **Scamming Horse Race** | `scamming_horse_race` | 7–16P | 7–16 Players | Asymmetric Insider Info |
| 36 | **Open, Pass** | `open_pass` | 7–16P | 7–16 Players | Optimal Stopping |
| 37 | **Fruit Store** | `fruit_store` | 7–16P | 7–16 Players | Bertrand Market Nash |
| 38 | **Jury Game** | `jury_game` | 7–16P | 7–16 Players | Social-Deduction & Coalition |
| 39 | **Middle Race** | `middle_race` | 7–16P | 7–16 Players | Median-Tracking Race |
| 40 | **Swords and Shields** | `swords_and_shields` | 7–16P | 7–16 Players | Social-Deduction / Bluff |
| 41 | **Miner Game** | `miner_game` | 7–16P | 7–16 Players | Push-Your-Luck EV |
| 42 | **Stormy Stock Market** | `stormy_stock_market` | 7–16P | 7–16 Players | Insider Market Trading |
| 43 | **Virus Game** | `virus_game` | 7–16P | 7–16 Players | Social-Deduction & Coalition |
| 44 | **Rules Race** | `rules_race` | 7–16P | 7–16 Players | Board Race / Rule Trigger |
| 45 | **Distribution Game** | `distribution_game` | 7–16P | 7–16 Players | Social-Deduction & Coalition |
| 46 | **Signal Ledger** | `signal_ledger` | 2P | Original Duel | Bluff / Bayesian Inference |
| 47 | **Relay Grid** | `relay_grid` | 4P | Original Team Game | Resource Allocation |

---

## Part I — 1v1 Elimination Duels (20 Games)

### 1. Black and White (`black_and_white`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S2/S4
- **Core Mechanic:** Hidden tile bidding (0-8); opponent only sees tile color (even/odd), highest value wins round
- **Objective:** Win the most rounds out of 9 by playing higher numbered tiles than your opponent while only revealing tile colors.
- **Initial Setup:** Each player holds 9 tiles numbered 0 to 8. Even tiles (0, 2, 4, 6, 8) are BLACK; odd tiles (1, 3, 5, 7) are WHITE.
- **Turn Flow & Legal Actions:**
  - The lead player selects 1 tile; the opponent sees ONLY whether it is BLACK (even) or WHITE (odd).
  - The second player responds with 1 tile from their hand.
  - The higher number wins +1 point (ties give 0 points). Tile numbers are NEVER revealed!
  - The round winner leads the next round.
- **Key Rule & Strategy Tip:** Track how many Black vs. White tiles your opponent has left to deduce when they are forced to play low or high.
- **Win Condition:** Most points after 9 rounds.
- **4-Tier AI (Hidden-Info / Bayesian Nash):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Regret-Matching Nash Equilibrium + Bayesian belief sampling over consistent tile histories.

### 2. Black and White 2 (`black_and_white_2`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** 99-point allocation across 9 hidden rounds; color-coded point brackets reveal rough magnitude
- **Objective:** Win 5 rounds first (or lead after 9 rounds) by dividing a secret 99-point pool across rounds.
- **Initial Setup:** Both players start with 99 points and a 5-stage Range Lamp (5 bars = 80–99, 4 = 60–79, 3 = 40–59, 2 = 20–39, 1 = 1–19, 0 = 0).
- **Turn Flow & Legal Actions:**
  - Lead player secretly spends any integer points (0 to remaining). 0–9 announces BLACK; 10+ announces WHITE.
  - Opponent’s Range Lamp updates immediately before the second player responds.
  - Second player spends points; higher spend wins +1 round and leads next.
- **Key Rule & Strategy Tip:** Crossing a 20-point threshold drops a lamp bar immediately—watch for bluff White bids (exactly 10) vs. lamp drops!
- **Win Condition:** First to 5 wins, or most wins after 9 rounds. If tied, play three extra rounds with 33 fresh points each; first to two extra-round wins prevails.
- **4-Tier AI (Hidden-Info / Budget Nash):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Regret-Matching Nash over 99-point budget & 20-pt lamp uncertainty.

### 3. Betting Black and White (`betting_black_and_white`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S3/S4
- **Core Mechanic:** Combines Black and White tile colors with chip betting rounds
- **Objective:** Finish 10 rounds with more chips by ordering tiles 0–9, allocating 30 chips, and calling or folding each matchup.
- **Initial Setup:** Each player orders tiles 0–9 across 10 slots and distributes all 30 chips (at least 1 chip per tile).
- **Turn Flow & Legal Actions:**
  - Each round compares Slot R: you see both players’ bet sizes and tile colors (Black=even, White=odd).
  - If bets are equal, both tiles reveal immediately and higher tile takes the pot.
  - If bets differ, the lower bettor chooses: MATCH BET (borrowing from future slots if needed, keeping ≥1/slot) or FOLD (forfeiting their bet without revealing tiles).
- **Key Rule & Strategy Tip:** Heavy bets on low tiles can bluff folds; small bets on 8 or 9 trap aggressive opponents.
- **Win Condition:** Most won chips after all 10 tiles resolve.
- **4-Tier AI (Hidden-Info / Bayesian EV):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Bayesian bet-signal pot-odds solver.

### 4. Indian Poker (`indian_poker`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S1/S4
- **Core Mechanic:** Asymmetric information poker; see opponent's 1-10 card, blind to own card, 10-chip penalty for folding a 10
- **Objective:** Win all of your opponent’s chips when you can see their card on their forehead, but are blind to your own.
- **Initial Setup:** 20-card deck (two each of 1–10), reshuffled when depleted. 30 chips each; 1-chip ante every hand.
- **Turn Flow & Legal Actions:**
  - Both players post 1 ante chip and draw 1 forehead card (you see opponent’s card; yours shows ?).
  - Players alternate: CHECK/CALL (match bet & reveal), RAISE (increase bet), or FOLD (give pot to opponent).
  - Tied cards at showdown carry the entire pot over to the next hand!
- **Key Rule & Strategy Tip:** 10-FOLD PENALTY: Folding while holding a 10 on your forehead costs an immediate 10-chip penalty paid to your opponent!
- **Win Condition:** Bankrupt your opponent (0 chips).
- **4-Tier AI (Hidden-Info / Bayesian Nash):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Exact deck-counted Bayesian Nash Equilibrium including 10-fold penalty EV.

### 5. Indian Hold'em (`indian_holdem`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S2
- **Core Mechanic:** Indian Poker with two shared community cards for pair/straight hand rankings
- **Objective:** Bankrupt your opponent using 2 shared face-up community cards plus your blind forehead card.
- **Initial Setup:** 40-card deck (four each of 1–10). 20 chips each; 1-chip ante + 2 community cards dealt to the table center.
- **Turn Flow & Legal Actions:**
  - Observe the 2 community cards and opponent’s forehead card.
  - Betting proceeds Check/Call, Raise, or Fold.
  - 3-card Hand Ranks: Three of a Kind (highest) > Straight (3 consecutive) > Pair > High Card.
- **Key Rule & Strategy Tip:** PENALTY: Folding when your hidden card completes a Straight or Three of a Kind pays a 10-chip penalty to your opponent!
- **Win Condition:** Reduce opponent to 0 chips.
- **4-Tier AI (Hidden-Info / Bayesian Nash):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: 40-card deck-counted Bayesian Nash including Straight/Trips penalty.

### 6. Double-Sided Poker (`double_sided_poker`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S3/S4
- **Core Mechanic:** Cards have values on both sides; players bet on High, Low, or Both using visible front/back info
- **Objective:** Out-chip your opponent using double-sided cards where one face is public and the back face is private.
- **Initial Setup:** Deck of double-sided cards (1–10 on Front and Back). You see both sides of YOUR card, plus the FRONT side of opponent’s card.
- **Turn Flow & Legal Actions:**
  - Choose which side to wager on: FRONT, BACK, or BOTH SIDES.
  - Betting round: Call, Raise, or Fold.
  - FRONT/BACK uses that side’s value; BOTH SIDES wins only if BOTH of your sides strictly beat opponent’s chosen value!
- **Key Rule & Strategy Tip:** BOTH SIDES BONUS: Winning a Both-Sides bet (even via opponent fold) awards +10 bonus chips from opponent, but losing costs double!
- **Win Condition:** Eliminate opponent’s chips or lead after 20 hands.
- **4-Tier AI (Hidden-Info / Bayesian EV):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Bayesian side-choice posterior inference + exact Both-Sides (+10 bonus / 2x risk) pot-odds solver.

### 7. Betting Rock Paper Scissors (`betting_rps`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S3/S4
- **Core Mechanic:** RPS with chip wagering against a known/tracked pool of opponent hand distributions
- **Objective:** Accumulate the most chips across 10 rounds by choosing whether to Play RPS or Bet on the result.
- **Initial Setup:** 10 spectator RPS hands are queued in secret order, with the total counts of Rock, Paper, and Scissors shown publicly.
- **Turn Flow & Legal Actions:**
  - Lead player chooses role: PLAY RPS (against the round’s hidden spectator card) or BET (wager chips on whether the player Wins, Loses, or Draws).
  - The PLAY player locks Rock, Paper, or Scissors.
  - The BET player wagers chips on Win (pays 1:1), Lose (pays 1:1), or Draw (pays 2:1; Draw pushes Win/Lose bets).
- **Key Rule & Strategy Tip:** RPS win rewards scale up: +1 chip (R1–4), +2 chips (R5–8), +3 chips (R9–10). Count revealed signs to track exact remaining odds!
- **Win Condition:** Most chips after Round 10.
- **4-Tier AI (Hidden-Info / Anti-Bet Nash):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: 2-round win-probability DP + Regret-Matching Nash anti-betting equilibrium.

### 8. Twelve Chess (Animal Chess) (`twelve_chess`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S3/S4
- **Core Mechanic:** 3x4 grid Shogi variant; 4 directional pieces per side, captured pieces can be dropped back onto board
- **Objective:** Capture the enemy King OR march your King into the opponent’s back row and survive 1 turn.
- **Initial Setup:** 3×4 grid. Each side starts with King (8-way), General (4 orthogonals), Minister (4 diagonals), and Man (1 step forward).
- **Turn Flow & Legal Actions:**
  - Move one of your pieces 1 square along its directional dots, OR drop a captured reserve piece onto any empty square outside opponent’s back row.
  - Entering opponent’s back row promotes Man → Feudal Lord (moves 6 ways: all except diagonally backward).
- **Key Rule & Strategy Tip:** Captured Feudal Lords revert to Man in reserve. If your King enters the enemy back row and isn’t captured immediately next turn, you win!
- **Win Condition:** Capture enemy King or survive 1 turn in enemy territory.
- **4-Tier AI (Perfect-Info Search):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Iterative-Deepening Depth-7 Alpha-Beta + Transposition Table.

### 9. Monorail (`monorail`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S3/S4
- **Core Mechanic:** Turn-based placement of 1-3 track tiles to complete a single closed loop or declare impossible state
- **Objective:** Place 1–3 track tiles on your turn to close a single continuous loop through the central station.
- **Initial Setup:** 2 horizontal station tiles sit at the center; 16 reversible track tiles (Straight or 90° Curve) are shared.
- **Turn Flow & Legal Actions:**
  - Select track shapes and place 1, 2, or 3 tiles in a single contiguous straight line touching at least one existing board tile.
  - Click a pending tile on the board to cycle its orientation before confirming.
  - Or click DECLARE IMPOSSIBLE if you believe no single closed loop can be completed with the remaining tiles!
- **Key Rule & Strategy Tip:** When Impossible is declared, the opponent must complete a valid single loop using ALL placed tiles + remaining tiles to win; if they concede or fail, the declarer wins!
- **Win Condition:** Complete a single closed loop using every tile on the board, or win an Impossible challenge.
- **4-Tier AI (Perfect-Info Spatial Search):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Exact conflict/feasibility pruning + 1–2 tile win threat lookahead + parity control.

### 10. Quattro (`quattro`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S2/S4
- **Core Mechanic:** Card-matching/collection game based on 4 distinct attributes (colors/numbers)
- **Objective:** Assemble a 4-card hand containing 4 distinct colors and 4 distinct numbers (a "Quattro") with the highest sum.
- **Initial Setup:** Deck of cards in 4 colors (Red, Blue, Green, Yellow) numbered 1–10. 4 cards in each player’s hand + 4 face-up cards in the center pool.
- **Turn Flow & Legal Actions:**
  - Click one card in your hand and one card in the center pool to SWAP them, or click KEEP to pass without swapping.
  - Play continues for 4 rounds of swaps.
- **Key Rule & Strategy Tip:** Any valid Quattro beats any hand with a repeated color or number (which scores 0). This simplified version lacks the broadcast's onlooker trades and zero card.
- **Win Condition:** Highest valid four-color, four-number sum after Round 4.
- **4-Tier AI (Hidden-Info / Combinatorial EV):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Public swap-history reconstruction + 3-ply Alpha-Beta color-denial solver.

### 11. Find a Set (Gyul! Hap!) (`gyul_hap`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S1/S2/S4
- **Core Mechanic:** Pattern recognition on 3x3 board of shapes/colors/backgrounds; find valid 3-card sets or declare none left
- **Objective:** Spot 3-card Sets ("Hap!") on the 3×3 board or declare "Gyul!" when zero Haps remain.
- **Initial Setup:** Each of 6 rounds deals 9 tiles, each having 3 attributes: Shape (Circle/Triangle/Square), Fill Color (Red/Blue/Yellow), and Background (White/Gray/Dark).
- **Turn Flow & Legal Actions:**
  - Select 3 tiles and click HAP!: valid if each of the 3 attributes is either ALL SAME or ALL DIFFERENT across the 3 tiles (+1 pt; invalid/duplicate = −1 pt).
  - Click GYUL! when every valid Hap on the board has already been claimed (+3 pts and ends round; −1 pt if any unfound Hap still exists!).
- **Key Rule & Strategy Tip:** Already-found Haps stay on the 3×3 board and are listed in the Found Haps bar—do not claim the same triple twice!
- **Win Condition:** Highest total score after 6 rounds.
- **4-Tier AI (Pattern / Constraint Solver):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Zero-error exhaustive GF(3)^4 constraint solver over all C(9,3)=84 triples.

### 12. Same Picture Hunt / Same Number Hunt (`same_picture_number_hunt`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S1-S4
- **Core Mechanic:** 4x4 grid memory matching; Same Number Hunt adds arithmetic target equations
- **Objective:** Match the most pairs on the 4×4 grid (A–P) by remembering revealed symbols.
- **Initial Setup:** 16 tiles (A–P) hiding 8 matching symbol/number pairs face-down.
- **Turn Flow & Legal Actions:**
  - Click your 1st face-down tile to flip and view it.
  - Click your 2nd face-down tile: both reveal on the board!
  - If they match, you score +1 point and keep your turn! If they miss, click Continue (or wait briefly) and both flip back face-down.
- **Key Rule & Strategy Tip:** Pay close attention to every tile your opponent flips so you can snatch pairs immediately on your turn.
- **Win Condition:** Most matched pairs when all 8 pairs are found.
- **4-Tier AI (Memory / Pattern Solver):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: 100% recall memory tracker + information-optimal unseen exploration.

### 13. Memory Maze (`memory_maze`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** Navigate a hidden-wall grid maze step-by-step from memory; hitting a wall resets position
- **Objective:** Race from your bottom corner to the opposite top corner through 32 invisible walls.
- **Initial Setup:** 7×7 grid with 32 hidden walls between cells (guaranteed equal shortest path for both players). Each player holds 2 Double Chance tokens.
- **Turn Flow & Legal Actions:**
  - Click adjacent orthogonal squares (or use arrow buttons) to queue up to 3 steps (or up to 6 steps with Double Chance toggled ON).
  - Your runner steps along the path: if an invisible wall blocks an edge, the wall flashes red and you reset all the way back to your Start corner!
- **Key Rule & Strategy Tip:** Both players share the exact same maze—watch where your opponent moves safely or crashes into walls!
- **Win Condition:** First player to step onto their Goal corner.
- **4-Tier AI (Memory / Stochastic Path):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: 100% edge-memory + Bayesian wall-density Stochastic Shortest Path + race ETA.

### 14. Laser Chess (`laser_chess`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S2
- **Core Mechanic:** Turn-based mirror piece rotation/movement to bounce a laser beam onto opponent's king
- **Objective:** Move or rotate mirror knights so your corner laser beam strikes the enemy King.
- **Initial Setup:** 8×8 board. Fixed corner Lasers, Kings, 1-sided Triangle Mirrors (45°), 1-sided Square Mirrors (flat), and Splitters (pass-through + 90° split).
- **Turn Flow & Legal Actions:**
  - Click one of your non-laser pieces, then either click an adjacent empty square to MOVE 1 step (8 directions) or click ROTATE ±90°.
  - At the end of each turn, only the active player's laser fires. Hitting the unmirrored back of a Triangle or Square Knight destroys it; Splitters split the beam in two and cannot be destroyed.
- **Key Rule & Strategy Tip:** Be careful not to rotate a mirror in a way that deflects a beam into your OWN King!
- **Win Condition:** Eliminate the opponent’s King with a laser beam.
- **4-Tier AI (Perfect-Info Search):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Iterative-Deepening 3-ply Alpha-Beta over multi-branch raytraced mirror/splitter states.

### 15. Mystery Sign (`mystery_sign`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S4
- **Core Mechanic:** Input two numbers to observe dealer's output; deduce the hidden mathematical formula
- **Objective:** Deduce the dealer’s secret binary math rule f(a, b) using custom test inputs.
- **Initial Setup:** 5 rounds. Each round picks a secret formula f(a, b) from the formula bank displayed on the board.
- **Turn Flow & Legal Actions:**
  - Enter any two integers a and b (0–20) into the Formula Machine and click TEST INPUTS to observe f(a, b), OR
  - Click one of the candidate Formula Cards to GUESS (+1 pt and advances round if right; −1 pt if wrong).
- **Key Rule & Strategy Tip:** Choose diagnostic inputs like (1, 0), (2, 2), or (3, 5) that separate multiple formulas at once.
- **Win Condition:** Highest score after 5 rounds.
- **4-Tier AI (Memory / Constraint Solver):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Sprague-Grundy size-2 parity-trap backward induction over 169 custom (a, b) inputs.

### 16. Number Chess (`number_chess`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S4
- **Core Mechanic:** Grid-based hidden-number piece capture and movement deduction
- **Objective:** Capture the opponent’s hidden King or eliminate all of their movable soldiers on the 6×9 board.
- **Initial Setup:** 14 face-down pieces per side: Soldiers 1–10, 3 immobile Mines, and 1 King. Each side’s King starts somewhere on its own back row (exact square secret). Pink central squares mark Minus (−) Zones.
- **Turn Flow & Legal Actions:**
  - Select your King or a 1–10 Soldier and move 1 step (left, right, forward, or diag-forward—NO backward moves) or 2 steps straight forward (no jumping).
  - Moving onto an enemy piece triggers Battle (both pieces reveal):
  - Normal (+) square: if A + B ≥ 10, HIGHER number wins; if A + B < 10, LOWER number wins! Equal numbers destroy both.
  - Minus (−) square: uses |A − B| instead—since |A − B| < 10, LOWER number always wins Minus battles!
- **Key Rule & Strategy Tip:** Any piece hitting a Mine destroys both. King loses to ANY Soldier or Mine; King vs King does nothing. A piece that has moved can never be a Mine.
- **Win Condition:** Capture enemy King or leave opponent with 0 legal moves.
- **4-Tier AI (Hidden-Info Grid Search):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: 3-ply Bayesian belief-state expectimax tracking immobile Mines, back-row King priors & Minus zones.

### 17. Sun, Moon, and Star (`sun_moon_star`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S2
- **Core Mechanic:** 3-symbol bluffing and chip-betting duel with limited card pools
- **Objective:** Multiply your chips by betting on which symbol (Sun, Moon, or Star) hides under each round’s cup.
- **Initial Setup:** 4 starting chips each. 8 cups hide a shuffled pool of Sun, Moon, and Star tokens (exact remaining pool counts are shown).
- **Turn Flow & Legal Actions:**
  - Lead player wagers up to half of opponent’s stack on Sun, Moon, or Star.
  - Second player must wager at least 2× the lead player’s bet on a DIFFERENT symbol.
  - The cup lifts: matching bets win 3× total payout (net +2×); wrong bets are lost.
- **Key Rule & Strategy Tip:** Track every revealed cup—late rounds let you trap your opponent out of the highest-probability symbol!
- **Win Condition:** Most chips after 8 cups (or opponent hits 0 chips).
- **4-Tier AI (Hidden-Info / Bayesian EV):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Exact Bayesian 3x-payout EV over remaining cup multiset.

### 18. Strategy Yutnori (`strategy_yutnori`)

- **Players:** 2 Players
- **Format Inspiration:** The Genius S1
- **Core Mechanic:** Traditional Yutnori board race with tactical piece blocking and helper-player betting
- **Objective:** Race both of your tokens around the 29-node Korean Yutnori board and across Home first.
- **Initial Setup:** Traditional square + diagonal X shortcut board; 2 tokens per player starting off-board.
- **Turn Flow & Legal Actions:**
  - Click THROW YUT STICKS to roll Do (+1), Gae (+2), Geol (+3), Yut (+4, extra throw!), Mo (+5, extra throw!), or Back-Do (−1).
  - Click which of your tokens to advance. Stopping exactly on a corner node takes the fast diagonal shortcut!
  - Landing on an opponent token captures it back to Start (+extra throw); landing on your own token stacks them to move together!
- **Key Rule & Strategy Tip:** Use shortcuts and captures to chain multiple throws in a single turn.
- **Win Condition:** First player to bring both tokens Home.
- **4-Tier AI (Stochastic Race Search):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Expectimax capture/shortcut/goal-priority race solver.

### 19. Nine Men's Morris (Final Match) (`nine_mens_morris`)

- **Players:** 2 Players
- **Format Inspiration:** The Devil's Plan S1
- **Core Mechanic:** Classic mill-building alignment and piece-removal strategy board game
- **Objective:** Form 3-in-a-row Mills to remove enemy stones until your opponent drops to 2 stones or cannot move.
- **Initial Setup:** 24 intersections across 3 connected concentric squares; 9 stones per player.
- **Turn Flow & Legal Actions:**
  - Phase 1 (Placement): Take turns placing 1 stone onto any empty intersection.
  - Phase 2 (Sliding): Slide 1 stone along a solid black line to an adjacent empty intersection.
  - Phase 3 (Flying): Once reduced to 3 stones, your stones may jump to ANY empty intersection!
- **Key Rule & Strategy Tip:** Completing a straight connected line of 3 stones (a Mill) lets you immediately remove 1 enemy stone (non-Mill stones must be targeted first).
- **Win Condition:** Reduce opponent to 2 stones or trap them with 0 legal moves.
- **4-Tier AI (Perfect-Info Search):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Iterative-Deepening Depth-4 Alpha-Beta mill & mobility search.

### 20. Hexagon (Final Match) (`hexagon`)

- **Players:** 2 Players
- **Format Inspiration:** The Devil's Plan S1
- **Core Mechanic:** Memory-based arithmetic equation building on a hexagonal board
- **Objective:** Memorize 19 numbers on the hex grid, then find straight 3-letter lines summing to each round’s target.
- **Initial Setup:** 19-cell honeycomb labeled A through S, seeded with digits 1–9.
- **Turn Flow & Legal Actions:**
  - MEMORIZATION PHASE: Study the 19 numbers while the timer runs (or click Hide Numbers & Start early). Selection is disabled while numbers are visible!
  - PLAY PHASE: All numbers are hidden behind letters A–S. Given the Target Sum, click 3 collinear hexes along any straight axis and click Submit (+1 pt if valid & new; −1 pt if wrong or already claimed).
  - Click Pass if you cannot recall another valid triple (when all players pass, the next Target Sum begins).
- **Key Rule & Strategy Tip:** Watch which 3 letters your opponent scores on—their sum equals the Target, helping you reconstruct forgotten digits!
- **Win Condition:** Highest score after 5 target rounds.
- **4-Tier AI (Memory / Constraint Solver):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: 100% memorization recall + exact collinear hex-axis target-sum solver.

## Part II — Small Multiplayer Elimination: 3–6 Players (10 Games)

### 21. Minus Auction / Minus Auction 2 (`minus_auction`)

- **Players:** 3–6 Players
- **Format Inspiration:** The Genius S2/S4
- **Core Mechanic:** Pass-or-take negative-point cubes by paying chips; consecutive numbers only score the lowest value (based on No Thanks!)
- **Objective:** Finish with the least negative cube score plus remaining chips in this No Thanks! auction.
- **Initial Setup:** Cubes −3 through −35 (33 cubes, with 1 secretly removed from play!). 9 chips per player (kept private).
- **Turn Flow & Legal Actions:**
  - On your turn, either TAKE the current Minus Cube (plus every chip stacked on it, and take the next turn too), OR
  - PASS by paying 1 chip onto the cube (passing turn clockwise). If you have 0 chips, you MUST Take!
- **Key Rule & Strategy Tip:** CONSECUTIVE RUNS: Adjacent numbers (e.g. −18, −19, −20) merge into one chain and only penalize the SMALLEST number (−18)! Each leftover chip is +1 pt.
- **Win Condition:** Highest final score (−sum of run heads + remaining chips).
- **4-Tier AI (Multiplayer Hidden-Info):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Bellman chip-option valuation + unseen adjacent run-bridge EV + zero-risk run extortion.

### 22. Chain Auction (`chain_auction`)

- **Players:** 3–6 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** Sequential auction for number/operator tiles to build the highest-scoring equation
- **Objective:** Bid coins for math tiles to build an equation close to 10 while saving coins (+2 pts each).
- **Initial Setup:** Each player starts with 20 coins, 1 secret starting number tile, and a "+" operator.
- **Turn Flow & Legal Actions:**
  - Each of 4 rounds auctions a number or operator lot.
  - Players place bids around the table; the highest bidder pays their bid and claims the tile.
- **Key Rule & Strategy Tip:** Equation scores 20 − |value − 10| points, while every unspent coin is worth +2 points—never overpay more coins than the tile improves your equation!
- **Win Condition:** Highest combined equation + leftover coin score.
- **4-Tier AI (Multiplayer Auction EV):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Marginal equation gain vs 2-pt/coin conservation.

### 23. Expression Auction (`expression_auction`)

- **Players:** 3–6 Players
- **Format Inspiration:** The Genius S1
- **Core Mechanic:** Blind/open auction for math tiles to hit target numbers
- **Objective:** Spend single-use bid cubes (1–10) to win unique highest bids on math tiles targeting 10.
- **Initial Setup:** Every player holds one each of Bid Cubes 1..10. All 10 scheduled tile lots are visible upfront.
- **Turn Flow & Legal Actions:**
  - Each lot, select one of your remaining Bid Cubes (spent permanently whether you win or lose!).
  - The HIGHEST UNIQUE bid wins the tile! If the top bid is tied by two players, they cancel out and the next highest unique bid steals the lot!
- **Key Rule & Strategy Tip:** Save unique mid-high cubes (7, 8, 9) for critical operators when rivals clash on 10.
- **Win Condition:** Closest valid equation to 10 ( scoring 20 − |val − 10| ).
- **4-Tier AI (Multiplayer Auction EV):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Anti-tie unique cube allocation & equation distance solver.

### 24. 5:5 Game (`five_five_game`)

- **Players:** 3–6 Players
- **Format Inspiration:** The Genius S1
- **Core Mechanic:** Vote on binary prompts; points awarded only if the group splits evenly or hits specific ratios
- **Objective:** Craft Yes/No trait questions that split the 10 secret guests into an exact 5 YES : 5 NO balance.
- **Initial Setup:** 10 virtual guests each have hidden boolean traits (Glasses, Coffee, Night Owl, Cats, Music, Sports, Travel, Cooking).
- **Turn Flow & Legal Actions:**
  - Pick a single trait or compound AND/OR query from the Predicate Builder.
  - All 10 guests answer secretly: you only learn whether it hit an EXACT 5:5 SPLIT (+1 pt) or missed (0 pts)!
- **Key Rule & Strategy Tip:** Use prior 5:5 hits and misses to combine traits logically without repeating used predicates.
- **Win Condition:** Most 5:5 splits after 5 rounds.
- **4-Tier AI (Deduction / Entropy):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Untested predicate entropy maximization.

### 25. Seed Poker (`seed_poker`)

- **Players:** 3–6 Players
- **Format Inspiration:** The Genius S4
- **Core Mechanic:** Poker variant where players secretly choose their own card value from a limited hand before betting
- **Objective:** Win pots where showdown pairs the LOWEST private card with the HIGHEST center Seed card!
- **Initial Setup:** 15-card deck (1–15). 1 face-up Seed card starts in center; 1 private card dealt to each player (1-chip ante).
- **Turn Flow & Legal Actions:**
  - Card Phase: Choose KEEP (adds a new face-up Seed card to center; max 3 Seeds, lowest Seed discarded if >3) or CHANGE (discards your old card face-up to Trash and draws a new card).
  - Bet Phase: Choose BET (+3 chips) or FOLD.
  - Showdown: Remaining players rank by private card—lowest private gets highest Seed, 2nd-lowest gets 2nd-highest Seed, etc. Highest (Private + Assigned Seed) wins the pot!
- **Key Rule & Strategy Tip:** Very low cards (1–4) and very high cards (12–15) are monsters; middle cards (7–9) get stuck with weak Seeds!
- **Win Condition:** Most chips after 5 hands.
- **4-Tier AI (Hidden-Info / Rank Inversion):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Seed rank-inversion keep/change & showdown EV.

### 26. Coop Hold'em (`coop_holdem`)

- **Players:** 3–6 Players
- **Format Inspiration:** The Genius S4
- **Core Mechanic:** Texas Hold'em variant played with guest partners and shared chip pools
- **Objective:** Win multi-player Hold’em pots across 6 hands using 2 private hole cards and 3 community cards.
- **Initial Setup:** 26-card paired deck (2–14 × 2). 25 chips per player; 1-chip ante.
- **Turn Flow & Legal Actions:**
  - Inspect your 2 hole cards against the 3 center community cards and every seat’s bets.
  - Choose FOLD, CALL (+2), or RAISE (+5).
  - Best pair/trips + high kicker among non-folded players scoops the pot.
- **Key Rule & Strategy Tip:** Watch multi-way pot odds—with 3+ callers, strong pairs pay off hugely.
- **Win Condition:** Most chips after 6 hands.
- **4-Tier AI (Multiplayer Poker EV):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Multi-player pair/kicker pot-odds evaluator.

### 27. How Much? (`how_much`)

- **Players:** 3–6 Players
- **Format Inspiration:** The Genius S4
- **Core Mechanic:** Blind price-setting and negotiation to stay under a hidden collective threshold
- **Objective:** Bid as high as possible without exceeding the round’s hidden threshold price.
- **Initial Setup:** 5 rounds. Evaluators set a hidden target threshold between $30 and $80; players see an approximate valuation range.
- **Turn Flow & Legal Actions:**
  - Use the price slider/buttons to submit a secret bid.
  - Anyone bidding OVER the hidden target BUSTS (0 pts). The highest non-busted bidder scores their bid amount!
- **Key Rule & Strategy Tip:** Trailing players must push closer to the upper range risk; leaders can bid conservatively below the midpoint.
- **Win Condition:** Highest cumulative points after 5 rounds.
- **4-Tier AI (Hidden-Info / Bidding Nash):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Bayesian bust-avoidance underbid solver.

### 28. Doubt Yutnori (`doubt_yutnori`)

- **Players:** 3–6 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** Yutnori where players declare their roll result in secret; opponents can call 'Doubt' to penalize bluffs
- **Objective:** Bluff private die rolls to race across the 20-step Yutnori board while catching liars with Doubt!
- **Initial Setup:** 10-sided die: Do(1)×2, Gae(2)×2, Geol(3)×2, Yut(4)×1, Mo(5)×1, BUST(0)×2. 10 chips each.
- **Turn Flow & Legal Actions:**
  - Active runner rolls the 10-sided die in secret, then publicly DECLARES a move of 1..5 (even if they rolled BUST!).
  - Next player decides: ACCEPT (runner advances declared steps) or CALL DOUBT!
  - Caught Lying: Runner resets back to 0 and doubter takes +1 chip from pot!
  - False Doubt (Runner told truth): Doubter pays 1 chip to pot and runner advances!
- **Key Rule & Strategy Tip:** Since Bust is 20% of the die, runners MUST bluff 1 in 5 turns—watch big 4/5 claims near the finish line!
- **Win Condition:** First runner to reach step 20 (or furthest after 60 turns).
- **4-Tier AI (Bluff / Bayesian Doubt):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: 10-sided die prior bluff/doubt Nash equilibrium.

### 29. Equation Hi-Lo (`equation_hi_lo`)

- **Players:** 3–6 Players
- **Format Inspiration:** The Devil's Plan S1
- **Core Mechanic:** Poker-style betting where players build math equations targeting 1 or 20 using hidden and community cards
- **Objective:** Build equations from 1 hidden + 3 open cards to scoop High (target 20), Low (target 1), or Swing (both!).
- **Initial Setup:** 0–10 number deck; every player has +, −, ×, ÷. 20 chips each; 1-chip ante.
- **Turn Flow & Legal Actions:**
  - Inspect your 1 Hidden card + 3 Open cards (and every opponent’s 3 face-up Open cards!).
  - Declare HIGH (closest to 20), LOW (closest to 1), SWING (win BOTH 20 and 1 simultaneously!), or FOLD.
  - High and Low winners split the pot 50/50—unless a SWING player wins BOTH targets to take 100% (Swing gets 0 if they miss either half!).
- **Key Rule & Strategy Tip:** Scan opponents’ face-up cards before attempting a risky Swing!
- **Win Condition:** Most chips after 4 hands.
- **4-Tier AI (Combinatorial Math / Hi-Lo):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Exact PEMDAS High(20)/Low(1)/Swing equation solver.

### 30. Formula Game / Strategy Formula Game (`formula_game`)

- **Players:** 3–6 Players
- **Format Inspiration:** Bloody Game S1
- **Core Mechanic:** Resource-drafting arithmetic competition where players trade or block operators
- **Objective:** Draft number (0–20) and operator (+ − × ÷) envelopes over 5 rounds to build an equation hitting 37.
- **Initial Setup:** 1 starting number + 1 starting operator per player; Target = 37.
- **Turn Flow & Legal Actions:**
  - On your turn, DRAW NUMBER envelope, DRAW OPERATOR envelope, or CLAIM a card from the public Discard Pool.
  - Your live best equation toward 37 updates automatically.
- **Key Rule & Strategy Tip:** Keep numbers and operators balanced (N numbers need up to N−1 operators).
- **Win Condition:** Closest valid PEMDAS expression to 37 after Round 5.
- **4-Tier AI (Combinatorial Math Draft):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Discard-claim & operator-balance target solver.

## Part III — Large Multiplayer Arenas: 7–16 Players (15 Games)

### 31. Food Chain Game (`food_chain_game`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S2
- **Core Mechanic:** 13 asymmetric animal roles moving across 4 habitats; hidden predator/prey hierarchy and unique win conditions
- **Objective:** Survive 3 rounds of habitat migration in an asymmetric predator-prey ecosystem.
- **Initial Setup:** Players receive secret animal roles (Apex Predators: Lion, Crocodile, Eagle; Mid: Hyena, Snake; Prey: Deer, Rabbit, Mouse, Crow, Chameleon) across 4 habitats (River, Sky, Forest, Field).
- **Turn Flow & Legal Actions:**
  - Each round, choose which Habitat (River, Sky, Forest, or Field) to migrate into.
  - Once all living players move, predators automatically hunt vulnerable prey sharing their habitat!
- **Key Rule & Strategy Tip:** Predators want crowded habitats; prey survive by dodging into low-density habitats.
- **Win Condition:** All living animals after Round 3 win.
- **4-Tier AI (Social-Deduction & Coalition):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Predator/prey habitat density equilibrium.

### 32. Zombie Game (`zombie_game`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S1
- **Core Mechanic:** Social deduction/touch-infection game with hidden patient-zeroes and limited cures
- **Objective:** Gain contact points with fellow Humans while avoiding hidden Patient-Zero Zombies (or use your 1 Cure!).
- **Initial Setup:** 2 secret initial Zombies; everyone has one Cure, which cannot cure an initial Zombie.
- **Turn Flow & Legal Actions:**
  - Touch another player: Human + Human gives BOTH +1 pt; Zombie + Human secretly infects the Human without giving the Zombie a point.
  - If infected, you may spend your 1 CURE action to revert back to Human.
- **Key Rule & Strategy Tip:** Watch who aggressively touches new targets every round—Zombies want unique touches!
- **Win Condition:** Highest-scoring surviving Humans after Round 3 win. Under the custom tournament rule, players ending infected have zero final points; if all are infected, the initial Zombies win. This adaptation currently permits only one private action per player per round and lacks the broadcast's mutual multi-touch and ten-minute cure window.
- **4-Tier AI (Social-Deduction & Coalition):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Trust-matrix human/zombie contact & cure policy.

### 33. 1, 2, 3 Game (`1_2_3_game`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S1
- **Core Mechanic:** Each player has 3x '1', 3x '2', 3x '3' cards; free-form 1v1 duels across the room to accumulate wins
- **Objective:** Win the most 1v1 card duels across 5 rounds using a fixed pool of 1s, 2s, and 3s.
- **Initial Setup:** Every player begins with nine cards: three [1]s, three [2]s, and three [3]s.
- **Turn Flow & Legal Actions:**
- **Key Rule & Strategy Tip:** Track global 3s burned early so your saved 2s and 3s dominate late rounds.
- **Win Condition:** Most duel victories after Round 5.
- **4-Tier AI (Hidden-Info / Mixed Nash):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Symmetric [1,2,3] mixed Nash duel policy.

### 34. Abundance and Famine (`abundance_and_famine`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S1
- **Core Mechanic:** Resource-split prisoner's dilemma; players choose between high-yield/low-capacity and low-yield/high-capacity fields
- **Objective:** Harvest the most grain in a crowd-congestion Prisoner’s Dilemma between Bread and Rice fields.
- **Initial Setup:** 5 harvest rounds with all players choosing simultaneously.
- **Turn Flow & Legal Actions:**
  - Choose BREAD FIELD (High yield 15 total—splits among visitors ONLY IF visitors ≤ Capacity Cap; if overcrowded, yields ZERO!) or
  - Choose RICE FIELD (Safe yield 10 total—always splits safely regardless of crowd size).
- **Key Rule & Strategy Tip:** When Bread busts from overcrowding one round, players often flee to Rice next round—creating a contrarian opening!
- **Win Condition:** Highest cumulative grain after 5 rounds.
- **4-Tier AI (Congestion / Prisoner Dilemma):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Mixed Nash congestion-avoidance equilibrium.

### 35. Scamming Horse Race (`scamming_horse_race`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S1
- **Core Mechanic:** Asymmetric insider-information betting; each player gets 1 secret clue about which horses will win/lose
- **Objective:** Use your private insider clue and observe rivals’ bets to profit across 3 horse races.
- **Initial Setup:** 5 horses (A–E) with a secret true speed ranking. Each player receives 10 chips and 1 private Clue Card.
- **Turn Flow & Legal Actions:**
  - Place chip bets on Horse A, B, C, D, or E.
  - 1st-place horse pays 3×; 2nd-place horse pays 1×; other horses lose the bet.
- **Key Rule & Strategy Tip:** Watch which horses other players bet on in Race 1—their bets leak their secret clues for Races 2 & 3!
- **Win Condition:** Most chips after 3 races.
- **4-Tier AI (Asymmetric Insider Info):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Clue-elimination Bayesian horse-betting EV.

### 36. Open, Pass (`open_pass`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S1
- **Core Mechanic:** Deck-ordering and card-reveal race where players manipulate the sequence of face-up/face-down cards
- **Objective:** Fill 10 expression slots from a 20-card colored-back deck to evaluate the largest PEMDAS total.
- **Initial Setup:** 20-card personal deck with color-coded backs: BLACK (1–5, +, −), RED (5–8, +, ×), BLUE (7–10, ×). 10 Expression Slots & up to 10 Passes.
- **Turn Flow & Legal Actions:**
  - Inspect the next face-down card’s BACK COLOR (Black, Red, or Blue).
  - Click OPEN to place it permanently into your next Expression Slot (1..10), OR click PASS to discard it unseen (up to 10 Passes).
  - Adjacent numbers or adjacent operators collapse to ONLY the leftmost one (wasting duplicate slots!). Ending Slot 10 with an operator turns the preceding number to 0!
- **Key Rule & Strategy Tip:** Pass low Black cards early and alternate high Blue/Red numbers with × operators to build massive multiplication chains!
- **Win Condition:** Highest evaluated 10-slot PEMDAS expression value.
- **4-Tier AI (Optimal Stopping):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: 96-rollout colored-back queue PEMDAS Expectimax with operator-bust protection.

### 37. Fruit Store (`fruit_store`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** Price-undercutting market simulation; lowest-priced seller of each fruit captures all demand
- **Objective:** Capture market demand by setting the lowest price at your chosen fruit stall without destroying margin.
- **Initial Setup:** 4 fruit stalls (Apple, Grape, Watermelon, Strawberry), each with 12 units of customer demand per round.
- **Turn Flow & Legal Actions:**
  - Secretly pick 1 Fruit Stall and a Price ($1, $2, $3, or $4).
  - At each stall, ONLY the seller(s) offering the LOWEST price capture all 12 buyers (splitting 12 × minPrice evenly)! Higher-priced sellers earn $0.
- **Key Rule & Strategy Tip:** Abandon overcrowded $1 price-war stalls for uncontested stalls where $3 or $4 wins unchallenged!
- **Win Condition:** Highest total revenue after 4 market rounds.
- **4-Tier AI (Bertrand Market Nash):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Bertrand price-undercutting equilibrium.

### 38. Jury Game (`jury_game`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** Hidden-role social deduction (Citizens vs. Criminals) voting on guilt/innocence across rounds
- **Objective:** Deduce hidden Criminals so Citizens pass 3 unanimous Guilty verdicts (or Criminals slip onto Juries for 3 Not Guilty verdicts).
- **Initial Setup:** Hidden factions: Citizens + Citizen Leader (sees regular Criminals, NOT Criminal Boss) vs. Criminals + Criminal Boss.
- **Turn Flow & Legal Actions:**
  - Rotating Foreperson nominates a Jury Slate.
  - Seated Jurors vote secretly: GUILTY requires 100% UNANIMOUS Guilty votes; even ONE Not Guilty vote renders NOT GUILTY!
- **Key Rule & Strategy Tip:** If a Jury returns Not Guilty, at least one Juror on that slate is a Criminal (or Criminal Boss)!
- **Win Condition:** First faction to reach 3 verdicts (3 Guilty = Citizens, 3 Not Guilty = Criminals).
- **4-Tier AI (Social-Deduction & Coalition):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Unanimous-Guilty slate locking + exact hypergeometric criminal world enumeration.

### 39. Middle Race (`middle_race`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** Simplified board race where finishing at the median position wins; broadcast character abilities are not implemented.
- **Objective:** Cross the finish of Round 6 in the EXACT MIDDLE position—neither first nor last!
- **Initial Setup:** All racers start at step 0 on a 24-step track.
- **Turn Flow & Legal Actions:**
  - Each round, play a movement step (+1, +3, or +5) while watching the live pack median.
- **Key Rule & Strategy Tip:** Being way ahead in 1st place is a loss! Pace yourself right onto the median cluster.
- **Win Condition:** Player(s) at the median position after Round 6 win. The reported tournament score is minus distance from that position, so 0 is highest.
- **4-Tier AI (Median-Tracking Race):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: 160-rollout multi-round median-convergence Monte Carlo solver.

### 40. Swords and Shields (`swords_and_shields`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** Team-based hidden-weapon assignment and elimination duel
- **Objective:** Eliminate the enemy Team’s secret Leader in a two-handed weapon bluffing duel.
- **Initial Setup:** Team A vs. Team B. Teammates see their own team’s Left/Right hand items (Swords, Dual Sword, Shields, Bare Hands), while enemies’ hands are hidden.
- **Turn Flow & Legal Actions:**
  - Choose an enemy target and attack using your Left or Right hand (claiming Sword!).
  - If you actually hold a Sword, unshielded enemies are eliminated (Shields block); if you bluffed with a Bare Hand/Shield and are caught, YOU are eliminated!
- **Key Rule & Strategy Tip:** Probe unshielded enemies to uncover and strike down the opposing Team Leader.
- **Win Condition:** Eliminate the opposing team’s Leader.
- **4-Tier AI (Social-Deduction / Bluff):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Shield-memory tracking & real-weapon leader-hunt strike policy.

### 41. Miner Game (`miner_game`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** Blind bag-drawing push-your-luck resource collection with bomb penalties
- **Objective:** Push your luck drawing Gold (3), Silver (2), and Bronze (1) from the mine bag—banking before drawing a 3rd Bomb!
- **Initial Setup:** 4 rounds. Shared mine bag holds 6 Gold, 8 Silver, 10 Bronze, and 4 Bombs per round.
- **Turn Flow & Legal Actions:**
  - On your turn, DRAW MINERAL from the bag into your unbanked cart, OR click BANK HAUL to lock your points safely for the round.
  - Drawing your 3rd Bomb in a round explodes your cart (0 points for the round)!
- **Key Rule & Strategy Tip:** Watch the shrinking bag size and total bombs already drawn by other miners to calculate exact bust odds.
- **Win Condition:** Highest banked score after 4 rounds.
- **4-Tier AI (Push-Your-Luck EV):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Exact hypergeometric remaining-bag bomb risk optimal stopping policy.

### 42. Stormy Stock Market (`stormy_stock_market`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Genius S3
- **Core Mechanic:** Timed stock trading with staggered insider news bulletins
- **Objective:** Grow your $10 starting cash into the largest portfolio using private insider news bulletins.
- **Initial Setup:** 6 transit/tech companies (TRN, MTN, AIR, PWR, BIO, FIN) starting at $5/share. Max 7 shares per company.
- **Turn Flow & Legal Actions:**
  - Check your secret Insider News Bulletin showing one company’s exact upcoming price delta (+ or −).
  - Click BUY, SELL, or HOLD on the stock exchange board; at round end, all 6 news deltas move market prices!
- **Key Rule & Strategy Tip:** Watch which tickers rivals aggressively buy early in the round—their trades reveal their insider tips!
- **Win Condition:** Highest net worth (Cash + Share Value) after 4 rounds.
- **4-Tier AI (Insider Market Trading):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Exact insider-delta buy/sell arbitrage.

### 43. Virus Game (`virus_game`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Devil's Plan S1
- **Core Mechanic:** Asymmetric social deduction (Terrorists, Fanatic, Citizens, Researcher) with infection spread
- **Objective:** Citizens/Researchers cure the virus or eliminate Terrorists; Terrorists infect the ring across 4 rounds.
- **Initial Setup:** Players sit in a numbered Circle Ring. Roles: 2 Terrorists, 2 Researchers, 1 Antibody Carrier (immune), 1 Officer, and Citizens.
- **Turn Flow & Legal Actions:**
  - Terrorists secretly INFECT targets; Researchers RESEARCH candidates (finding the Antibody Carrier twice completes the Cure!); Officer may SHOOT a suspect.
- **Key Rule & Strategy Tip:** Researchers know each other; Terrorists know each other—watch who avoids targeting whom around the ring!
- **Win Condition:** Citizens win if Cure reaches 2/2 or both Terrorists fall; Terrorists win if they survive/infect through Round 4.
- **4-Tier AI (Social-Deduction & Coalition):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Confirmed-Antibody lock + immunity-filtered Bayesian scan & restraint policy.

### 44. Rules Race (`rules_race`)

- **Players:** 7–16 Players
- **Format Inspiration:** The Devil's Plan S1
- **Core Mechanic:** Board race where players draft and combine custom 'Personal Rules' and 'Group Rules' tiles
- **Objective:** First racer to score 15 points on the looped colored zone track by triggering Personal Rule bonus zones.
- **Initial Setup:** 7-zone loop (Blue, Yellow, Red, Green, Purple, Office, Prison). Each player has a Personal Rule bonus color.
- **Turn Flow & Legal Actions:**
  - Click ROLL & MOVE (advances 1–3 spaces: +4 pts on your Personal Rule color, 0 in Prison, +2 elsewhere), OR
  - Re-tune your Personal Rule color to match the zone ahead of you!
- **Key Rule & Strategy Tip:** Align your Personal Rule zone 2 steps ahead of your pawn before rolling for double-rate scoring.
- **Win Condition:** First player to reach 15 points.
- **4-Tier AI (Board Race / Rule Trigger):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Personal-rule zone maximization.

### 45. Distribution Game (`distribution_game`)

- **Players:** 7–16 Players
- **Format Inspiration:** Bloody Game S1
- **Core Mechanic:** Hidden King & Queen assign turn order for prize-money/immunity distribution; others deduce and vote them out
- **Objective:** Regular players must identify the secret King & Queen from the prize distribution order; King & Queen try to stay hidden.
- **Initial Setup:** 1 secret King and 1 secret Queen set the 1..N prize distribution order across the 20M pool.
- **Turn Flow & Legal Actions:**
  - Inspect the full 1..N Distribution Order and how much prize money each seat received.
  - Select your King Guess and Queen Guess to cast your deduction vote.
- **Key Rule & Strategy Tip:** If >50% of regular players identify a royal, Regular Players win; if ≤50% succeed, King & Queen steal victory!
- **Win Condition:** The winning faction is determined by majority royal detection (>50%) vs. royal stealth (≤50%). Its members receive tournament score 1; the other faction receives 0. The separate `shares` result retains the distribution amounts.
- **4-Tier AI (Social-Deduction & Coalition):** *Easy* plays near-randomly; *Medium* follows single-turn broadcast heuristics; *Hard* uses multi-turn lookahead; *Impossible* uses: Distribution-order Bayesian royalty inference.

## GameOfFools originals

### 46. Signal Ledger (`signal_ledger`)

Two players alternate sender and reader over eight rounds. The sender receives a fresh secret number from 1 through 6 and announces any of those numbers. The reader accepts or challenges. Each player starts with two scan credits. A reader may spend two credits once per round for a private odd/even clue.

| Reader’s choice | Honest signal | Bluff |
| --- | --- | --- |
| Accept | Both gain one point and one credit. | Sender gains two points. |
| Challenge | Sender gains two points. | Reader gains three points and one credit. |

Each resolution reveals the actual number and records the points and credits earned. The higher point total wins. Easy picks randomly. Stronger levels estimate bluff frequency and when a scan could improve the result.

### 47. Relay Grid (`relay_grid`)

Four players form two teams in alternating seat order. Each player holds six tiles with power values 1, 1, 2, 2, 3, and 3. Each round assigns one, two, and three points to North, Central, and South and shows the current values. Dispatch one tile to any route. A teammate can see your choice immediately. Opponents see all choices after all four players commit. The higher team strength on a route earns its points. Tied routes score zero. Each committed tile leaves its owner’s supply. The starting seat rotates each round. The highest team score after six rounds wins.

Easy picks randomly. Medium compares point values, power, and any visible teammate placement. Hard evaluates expected scoring swings from possible opposing dispatches. Impossible also weights the forecasts using revealed dispatch history.
