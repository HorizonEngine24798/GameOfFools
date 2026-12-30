/**
 * In-game rules reference for playable games.
 * Zero generic placeholders — every game explains Objective, Setup, Turn Flow, Special Rules, and Winning.
 */
export const RULES_DOCS = {
  signal_ledger: {
    objective: 'Finish eight rounds with more points than the other player.',
    setup: 'Two players start with two scan credits each. Each round the sender gets a new private number from 1 to 6. Players alternate as sender and reader.',
    turnFlow: [
      'The sender announces any number from 1 to 6. The reader sees the announcement.',
      'The reader accepts or challenges. Before choosing, the reader may spend two credits to learn privately whether the number is odd or even. Only one scan is allowed per round.',
      'Reveal the number. On acceptance, an honest signal gives both players one point and one credit. An accepted bluff gives the sender two points.',
      'On a challenge, an honest signal gives the sender two points. A challenged bluff gives the reader three points and one credit.',
    ],
    special: 'Credits apply to this match. A scan pays for a clue even when it matches the announcement. Matching parity can still hide a bluff.',
    winCondition: 'Most points after eight rounds. Equal totals tie.',
  },
  relay_grid: {
    objective: 'Score more points than the other team by dispatching power to valuable routes.',
    setup: 'Four players form two teams in alternating seat order. Each player starts with two 1-power, two 2-power, and two 3-power tiles.',
    turnFlow: [
      'Each round North, Central, and South are worth one, two, and three points. Check the board for their current values.',
      'Send one of your remaining tiles to any route. Your teammate can see the choice immediately. Opponents see it after everyone dispatches.',
      'Add each team’s power on each route. The team with strictly more power earns the route’s points. Equal power gives neither team points.',
      'All four dispatched tiles are spent. The starting seat moves clockwise for the next round.',
    ],
    special: 'Power placed on the same route combines. Splitting your tiles across routes can score more points when neither route is heavily contested.',
    winCondition: 'Highest team score after six rounds. Equal totals tie.',
  },
  black_and_white: {
    objective: 'Win the most rounds out of 9 by playing higher numbered tiles than your opponent while only revealing tile colors.',
    setup: 'Each player holds 9 tiles numbered 0 to 8. Even tiles (0, 2, 4, 6, 8) are BLACK; odd tiles (1, 3, 5, 7) are WHITE.',
    turnFlow: [
      'The lead player selects 1 tile; the opponent sees ONLY whether it is BLACK (even) or WHITE (odd).',
      'The second player responds with 1 tile from their hand.',
      'The higher number earns one point. Ties score zero. Opposing tile numbers are hidden during play.',
      'The round winner leads next. If the round ties, the same player leads again.',
    ],
    special: 'Track how many Black vs. White tiles your opponent has left to deduce when they are forced to play low or high.',
    winCondition: 'Most points after 9 rounds.',
  },
  black_and_white_2: {
    objective: 'Win 5 rounds first (or lead after 9 rounds) by dividing a secret 99-point pool across rounds.',
    setup: 'Both players start with 99 points and a 5-stage Range Lamp (5 bars = 80–99, 4 = 60–79, 3 = 40–59, 2 = 20–39, 1 = 1–19, 0 = 0).',
    turnFlow: [
      'Lead player secretly spends any integer points (0 to remaining). 0–9 announces BLACK; 10+ announces WHITE.',
      'Opponent’s Range Lamp updates immediately before the second player responds.',
      'Second player spends points; higher spend wins +1 round and leads next.',
    ],
    special: 'Crossing a 20-point threshold drops a lamp bar immediately—watch for bluff White bids (exactly 10) vs. lamp drops!',
    winCondition: 'First to 5 wins, or most wins after 9 rounds. A tie starts three extra rounds with 33 fresh points each; first to 2 extra-round wins prevails.',
  },
  betting_black_and_white: {
    objective: 'Finish 10 rounds with more chips by ordering tiles 0–9, allocating 30 chips, and calling or folding each matchup.',
    setup: 'Each player orders tiles 0–9 across 10 slots and distributes all 30 chips (at least 1 chip per tile).',
    turnFlow: [
      'Each round compares Slot R: you see both players’ bet sizes and tile colors (Black=even, White=odd).',
      'If bets are equal, both tiles reveal immediately and higher tile takes the pot.',
      'If bets differ, the lower bettor chooses: MATCH BET (borrowing from future slots if needed, keeping ≥1/slot) or FOLD (forfeiting their bet without revealing tiles).',
    ],
    special: 'Heavy bets on low tiles can bluff folds; small bets on 8 or 9 trap aggressive opponents.',
    winCondition: 'Most won chips after all 10 tiles resolve.',
  },
  indian_poker: {
    objective: 'Win all of your opponent’s chips when you can see their card on their forehead, but are blind to your own.',
    setup: '20-card deck (two each of 1–10), reshuffled when depleted. 30 chips each; 1-chip ante every hand.',
    turnFlow: [
      'Both players post 1 ante chip and draw 1 forehead card (you see opponent’s card; yours shows ?).',
      'Players alternate: CHECK/CALL (match bet & reveal), RAISE (increase bet), or FOLD (give pot to opponent).',
      'Tied cards at showdown carry the entire pot over to the next hand!',
    ],
    special: '10-FOLD PENALTY: Folding while holding a 10 on your forehead costs an immediate 10-chip penalty paid to your opponent!',
    winCondition: 'Finish with more chips when a player goes broke or hand 60 ends.',
  },
  indian_holdem: {
    objective: 'Bankrupt your opponent using 2 shared face-up community cards plus your blind forehead card.',
    setup: '40-card deck (four each of 1–10). 20 chips each; 1-chip ante + 2 community cards dealt to the table center.',
    turnFlow: [
      'Observe the 2 community cards and opponent’s forehead card.',
      'Betting proceeds Check/Call, Raise, or Fold.',
      '3-card Hand Ranks: Three of a Kind (highest) > Straight (3 consecutive) > Pair > High Card.',
    ],
    special: 'PENALTY: Folding when your hidden card completes a Straight or Three of a Kind pays a 10-chip penalty to your opponent!',
    winCondition: 'Finish with more chips when a player goes broke or hand 50 ends.',
  },
  double_sided_poker: {
    objective: 'Out-chip your opponent using double-sided cards where one face is public and the back face is private.',
    setup: 'Deck of double-sided cards (1–10 on Front and Back). You see both sides of YOUR card, plus the FRONT side of opponent’s card.',
    turnFlow: [
      'Choose which side to wager on: FRONT, BACK, or BOTH SIDES.',
      'Betting round: Call, Raise, or Fold.',
      'FRONT/BACK uses that side’s value; BOTH SIDES wins only if BOTH of your sides strictly beat opponent’s chosen value!',
    ],
    special: 'Choosing Both adds one chip to the pot. Winning with Both, including when the opponent folds, can earn up to ten extra chips.',
    winCondition: 'Eliminate opponent’s chips or lead after 20 hands.',
  },
  betting_rps: {
    objective: 'Accumulate the most chips across 10 rounds by choosing whether to Play RPS or Bet on the result.',
    setup: '10 spectator RPS hands are queued in secret order, with the total counts of Rock, Paper, and Scissors shown publicly.',
    turnFlow: [
      'Lead player chooses role: PLAY RPS (against the round’s hidden spectator card) or BET (wager chips on whether the player Wins, Loses, or Draws).',
      'The PLAY player locks Rock, Paper, or Scissors.',
      'The BET player wagers chips on Win (pays 1:1), Lose (pays 1:1), or Draw (pays 2:1; Draw pushes Win/Lose bets).',
    ],
    special: 'RPS win rewards scale up: +1 chip (R1–4), +2 chips (R5–8), +3 chips (R9–10). Count revealed signs to track exact remaining odds!',
    winCondition: 'Most chips after Round 10.',
  },
  twelve_chess: {
    objective: 'Capture the enemy King OR march your King into the opponent’s back row and survive 1 turn.',
    setup: '3×4 grid. Each side starts with King (8-way), General (4 orthogonals), Minister (4 diagonals), and Man (1 step forward).',
    turnFlow: [
      'Move one of your pieces 1 square along its directional dots, OR drop a captured reserve piece onto any empty square outside opponent’s back row.',
      'Entering opponent’s back row promotes Man → Feudal Lord (moves 6 ways: all except diagonally backward).',
    ],
    special: 'Captured Feudal Lords revert to Man in reserve. If your King enters the enemy back row and isn’t captured immediately next turn, you win!',
    winCondition: 'Capture enemy King or survive 1 turn in enemy territory.',
  },
  monorail: {
    objective: 'Place 1–3 track tiles on your turn to close a single continuous loop through the central station.',
    setup: '2 horizontal station tiles sit at the center; 16 reversible track tiles (Straight or 90° Curve) are shared.',
    turnFlow: [
      'Select track shapes and place 1, 2, or 3 tiles in a single contiguous straight line touching at least one existing board tile.',
      'Click a pending tile on the board to cycle its orientation before confirming.',
      'Or click DECLARE IMPOSSIBLE if you believe no single closed loop can be completed with the remaining tiles!',
    ],
    special: 'When Impossible is declared, the opponent must complete a valid single loop using ALL placed tiles + remaining tiles to win; if they concede or fail, the declarer wins!',
    winCondition: 'Complete a single closed loop using every tile on the board, or win an Impossible challenge.',
  },
  quattro: {
    objective: 'Assemble a 4-card hand containing 4 distinct colors and 4 distinct numbers (a "Quattro") with the highest sum.',
    setup: 'Deck of cards in 4 colors (Red, Blue, Green, Yellow) numbered 1–10. 4 cards in each player’s hand + 4 face-up cards in the center pool.',
    turnFlow: [
      'Click one card in your hand and one card in the center pool to SWAP them, or click KEEP to pass without swapping.',
      'Play continues for 4 rounds of swaps.',
    ],
    special: 'Any valid Quattro beats any hand with a repeated color or number (which scores 0)! This simplified version does not implement broadcast onlooker trades or the zero card.',
    winCondition: 'Highest valid four-color, four-number sum after Round 4.',
  },
  gyul_hap: {
    objective: 'Spot 3-card Sets ("Hap!") on the 3×3 board or declare "Gyul!" when zero Haps remain.',
    setup: 'Each of 6 rounds deals 9 tiles, each having 3 attributes: Shape (Circle/Triangle/Square), Fill Color (Red/Blue/Yellow), and Background (White/Gray/Dark).',
    turnFlow: [
      'Select 3 tiles and click HAP!: valid if each of the 3 attributes is either ALL SAME or ALL DIFFERENT across the 3 tiles (+1 pt; invalid/duplicate = −1 pt).',
      'Click GYUL! when every valid Hap on the board has already been claimed (+3 pts and ends round; −1 pt if any unfound Hap still exists!).',
    ],
    special: 'Already-found Haps stay on the 3×3 board and are listed in the Found Haps bar—do not claim the same triple twice!',
    winCondition: 'Highest total score after 6 rounds.',
  },
  same_picture_number_hunt: {
    objective: 'Match the most pairs on the 4×4 grid (A–P) by remembering revealed symbols.',
    setup: '16 tiles (A–P) hiding 8 matching symbol/number pairs face-down.',
    turnFlow: [
      'Click your 1st face-down tile to flip and view it.',
      'Click your 2nd face-down tile: both reveal on the board!',
      'If they match, you score +1 point and keep your turn! If they miss, click Continue (or wait briefly) and both flip back face-down.',
    ],
    special: 'Pay close attention to every tile your opponent flips so you can snatch pairs immediately on your turn.',
    winCondition: 'Most matched pairs when all 8 pairs are found.',
  },
  memory_maze: {
    objective: 'Race from your bottom corner to the opposite top corner through 32 invisible walls.',
    setup: '7×7 grid with 32 hidden walls between cells (guaranteed equal shortest path for both players). Each player holds 2 Double Chance tokens.',
    turnFlow: [
      'Click adjacent orthogonal squares (or use arrow buttons) to queue up to 3 steps (or up to 6 steps with Double Chance toggled ON).',
      'Your runner steps along the path: if an invisible wall blocks an edge, the wall flashes red and you reset all the way back to your Start corner!',
    ],
    special: 'Both players share the exact same maze—watch where your opponent moves safely or crashes into walls!',
    winCondition: 'First player to step onto their Goal corner.',
  },
  laser_chess: {
    objective: 'Move or rotate mirror knights so your corner laser beam strikes the enemy King.',
    setup: '8×8 board. Fixed corner Lasers, Kings, 1-sided Triangle Mirrors (45°), 1-sided Square Mirrors (flat), and Splitters (pass-through + 90° split).',
    turnFlow: [
      'Click one of your non-laser pieces, then either click an adjacent empty square to MOVE 1 step (8 directions) or click ROTATE ±90°.',
      'At the end of each turn, only the active player’s laser fires. Hitting the unmirrored back of a Triangle or Square Knight destroys it; Splitters split the beam in two and cannot be destroyed.',
    ],
    special: 'Be careful not to rotate a mirror in a way that deflects a beam into your OWN King!',
    winCondition: 'Eliminate the opponent’s King with a laser beam.',
  },
  mystery_sign: {
    objective: 'Deduce the dealer’s secret binary math rule f(a, b) using custom test inputs.',
    setup: '5 rounds. Each round picks a secret formula f(a, b) from the formula bank displayed on the board.',
    turnFlow: [
      'Enter any two integers a and b (0–20) into the Formula Machine and click TEST INPUTS to observe f(a, b), OR',
      'Click one of the candidate Formula Cards to GUESS (+1 pt and advances round if right; −1 pt if wrong).',
    ],
    special: 'Choose diagnostic inputs like (1, 0), (2, 2), or (3, 5) that separate multiple formulas at once.',
    winCondition: 'Highest score after 5 rounds.',
  },
  number_chess: {
    objective: 'Capture the opponent’s hidden King or eliminate all of their movable soldiers on the 6×9 board.',
    setup: '14 face-down pieces per side: Soldiers 1–10, 3 immobile Mines, and 1 King. Each side’s King starts somewhere on its own back row (exact square secret). Pink central squares mark Minus (−) Zones.',
    turnFlow: [
      'Select your King or a 1–10 Soldier and move 1 step (left, right, forward, or diag-forward—NO backward moves) or 2 steps straight forward (no jumping).',
      'Moving onto an enemy piece triggers Battle (both pieces reveal):',
      '• Normal (+) square: if A + B ≥ 10, HIGHER number wins; if A + B < 10, LOWER number wins! Equal numbers destroy both.',
      '• If either piece started on a Minus (−) square, the lower soldier number wins.',
    ],
    special: 'Any piece hitting a Mine destroys both. King loses to ANY Soldier or Mine; King vs King does nothing. A piece that has moved can never be a Mine.',
    winCondition: 'Capture enemy King or leave opponent with 0 legal moves.',
  },
  sun_moon_star: {
    objective: 'Multiply your chips by betting on which symbol (Sun, Moon, or Star) hides under each round’s cup.',
    setup: '4 starting chips each. 8 cups hide a shuffled pool of Sun, Moon, and Star tokens (exact remaining pool counts are shown).',
    turnFlow: [
      'Lead player wagers up to half of opponent’s stack on Sun, Moon, or Star.',
      'Second player must wager at least 2× the lead player’s bet on a DIFFERENT symbol.',
      'The cup lifts: matching bets win 3× total payout (net +2×); wrong bets are lost.',
    ],
    special: 'Track every revealed cup—late rounds let you trap your opponent out of the highest-probability symbol!',
    winCondition: 'Most chips after 8 cups (or opponent hits 0 chips).',
  },
  strategy_yutnori: {
    objective: 'Bring both of your tokens to Home before your opponent.',
    setup: 'Each player starts with two tokens at space 0. Home is space 20.',
    turnFlow: [
      'Click THROW YUT STICKS to roll Do (+1), Gae (+2), Geol (+3), Yut (+4, extra throw!), Mo (+5, extra throw!), or Back-Do (−1).',
      'Pick one token to move. Landing on space 5 or 10 moves it two extra spaces.',
      'Landing on an opponent’s token sends it back to Start and earns another throw.',
    ],
    special: 'Use shortcuts and captures to chain multiple throws in a single turn.',
    winCondition: 'First player to bring both tokens Home.',
  },
  nine_mens_morris: {
    objective: 'Form 3-in-a-row Mills to remove enemy stones until your opponent drops to 2 stones or cannot move.',
    setup: '24 intersections across 3 connected concentric squares; 9 stones per player.',
    turnFlow: [
      'Phase 1 (Placement): Take turns placing 1 stone onto any empty intersection.',
      'Phase 2 (Sliding): Slide 1 stone along a solid black line to an adjacent empty intersection.',
      'Phase 3 (Flying): Once reduced to 3 stones, your stones may jump to ANY empty intersection!',
    ],
    special: 'Completing a straight connected line of 3 stones (a Mill) lets you immediately remove 1 enemy stone (non-Mill stones must be targeted first).',
    winCondition: 'Reduce opponent to 2 stones or trap them with 0 legal moves.',
  },
  hexagon: {
    objective: 'Memorize 19 numbers on the hex grid, then find straight 3-letter lines summing to each round’s target.',
    setup: '19-cell honeycomb labeled A through S, seeded with digits 1–9.',
    turnFlow: [
      'MEMORIZATION PHASE: Study the 19 numbers while the timer runs (or click Hide Numbers & Start early). Selection is disabled while numbers are visible!',
      'PLAY PHASE: All numbers are hidden behind letters A–S. Given the Target Sum, click 3 collinear hexes along any straight axis and click Submit (+1 pt if valid & new; −1 pt if wrong or already claimed).',
      'Click Pass if you cannot recall another valid triple (when all players pass, the next Target Sum begins).',
    ],
    special: 'Watch which 3 letters your opponent scores on—their sum equals the Target, helping you reconstruct forgotten digits!',
    winCondition: 'Highest score after 5 target rounds.',
  },
  minus_auction: {
    objective: 'Finish with the least negative cube score plus remaining chips in this No Thanks! auction.',
    setup: 'Cubes −3 through −35. One cube is set aside, leaving 32 lots. Each player starts with nine private chips. Pieces stay outside the auction.',
    turnFlow: [
      'On your turn, either TAKE the current Minus Cube (plus every chip stacked on it, and take the next turn too), OR',
      'PASS by paying 1 chip onto the cube (passing turn clockwise). If you have 0 chips, you MUST Take!',
    ],
    special: 'CONSECUTIVE RUNS: Adjacent numbers (e.g. −18, −19, −20) merge into one chain and count only the number closest to zero (−18). Each leftover chip is +1 pt.',
    winCondition: 'Highest final score (−sum of run heads + remaining chips).',
  },
  chain_auction: {
    objective: 'Bid coins for math tiles to build an equation close to 10 while saving coins (+2 pts each).',
    setup: 'Each player starts with 20 coins, 1 secret starting number tile, and a "+" operator.',
    turnFlow: [
      'Each of 4 rounds auctions a number or operator lot.',
      'Players place bids around the table; the highest bidder pays their bid and claims the tile.',
    ],
    special: 'Equation scores 20 − |value − 10| points, while every unspent coin is worth +2 points—never overpay more coins than the tile improves your equation!',
    winCondition: 'Highest combined equation + leftover coin score.',
  },
  expression_auction: {
    objective: 'Spend single-use bid cubes (1–10) to win unique highest bids on math tiles targeting 10.',
    setup: 'Every player holds one each of Bid Cubes 1..10. All 10 scheduled tile lots are visible upfront.',
    turnFlow: [
      'Each lot, select one of your remaining Bid Cubes (spent permanently whether you win or lose!).',
      'The HIGHEST UNIQUE bid wins the tile! If the top bid is tied by two players, they cancel out and the next highest unique bid steals the lot!',
    ],
    special: 'Save unique mid-high cubes (7, 8, 9) for critical operators when rivals clash on 10.',
    winCondition: 'Closest valid equation to 10 ( scoring 20 − |val − 10| ).',
  },
  five_five_game: {
    objective: 'Craft Yes/No trait questions that split the 10 secret guests into an exact 5 YES : 5 NO balance.',
    setup: '10 virtual guests each have hidden boolean traits (Glasses, Coffee, Night Owl, Cats, Music, Sports, Travel, Cooking).',
    turnFlow: [
      'Choose a question from the trait buttons.',
      'All 10 guests answer secretly: you only learn whether it hit an EXACT 5:5 SPLIT (+1 pt) or missed (0 pts)!',
    ],
    special: 'Use prior 5:5 hits and misses to combine traits logically without repeating used predicates.',
    winCondition: 'Most 5:5 splits after 5 rounds.',
  },
  seed_poker: {
    objective: 'Win pots where showdown pairs the LOWEST private card with the HIGHEST center Seed card!',
    setup: '15-card deck (1–15). 1 face-up Seed card starts in center; 1 private card dealt to each player (1-chip ante).',
    turnFlow: [
      'Card Phase: Choose KEEP (adds a new face-up Seed card to center; max 3 Seeds, lowest Seed discarded if >3) or CHANGE (discards your old card face-up to Trash and draws a new card).',
      'Bet Phase: Choose BET (+3 chips) or FOLD.',
      'Showdown: Remaining players rank by private card—lowest private gets highest Seed, 2nd-lowest gets 2nd-highest Seed, etc. Highest (Private + Assigned Seed) wins the pot!',
    ],
    special: 'Very low cards (1–4) and very high cards (12–15) are monsters; middle cards (7–9) get stuck with weak Seeds!',
    winCondition: 'Most chips after 5 hands.',
  },
  coop_holdem: {
    objective: 'Win multi-player Hold’em pots across 6 hands using 2 private hole cards and 3 community cards.',
    setup: '26-card paired deck (2–14 × 2). 25 chips per player; 1-chip ante.',
    turnFlow: [
      'Inspect your 2 hole cards against the 3 center community cards and every seat’s bets.',
      'Choose FOLD, CALL (+2), or RAISE (+5).',
      'A pair beats high card. With equal ranks, compare 5 × the higher private card + the lower private card.',
    ],
    special: 'Watch multi-way pot odds—with 3+ callers, strong pairs pay off hugely.',
    winCondition: 'Most chips after 6 hands.',
  },
  how_much: {
    objective: 'Bid as high as possible without exceeding the round’s hidden threshold price.',
    setup: '5 rounds. Evaluators set a hidden target threshold between $30 and $80; players see an approximate valuation range.',
    turnFlow: [
      'Use the price slider/buttons to submit a secret bid.',
      'Anyone bidding OVER the hidden target BUSTS (0 pts). The highest non-busted bidder scores their bid amount!',
    ],
    special: 'Trailing players must push closer to the upper range risk; leaders can bid conservatively below the midpoint.',
    winCondition: 'Highest cumulative points after 5 rounds.',
  },
  doubt_yutnori: {
    objective: 'Bluff private die rolls to race across the 20-step Yutnori board while catching liars with Doubt!',
    setup: '10-sided die: Do(1)×2, Gae(2)×2, Geol(3)×2, Yut(4)×1, Mo(5)×1, BUST(0)×2. 10 chips each.',
    turnFlow: [
      'Active runner rolls the 10-sided die in secret, then publicly DECLARES a move of 1..5 (even if they rolled BUST!).',
      'Next player decides: ACCEPT (runner advances declared steps) or CALL DOUBT!',
      '• Caught Lying: Runner resets back to 0 and doubter takes +1 chip from pot!',
      '• False Doubt (Runner told truth): Doubter pays 1 chip to pot and runner advances!',
    ],
    special: 'Since Bust is 20% of the die, runners MUST bluff 1 in 5 turns—watch big 4/5 claims near the finish line!',
    winCondition: 'First runner to reach step 20 (or furthest after 60 turns).',
  },
  equation_hi_lo: {
    objective: 'Build equations from 1 hidden + 3 open cards to scoop High (target 20), Low (target 1), or Swing (both!).',
    setup: '0–10 number deck; every player has +, −, ×, ÷. 20 chips each; 1-chip ante.',
    turnFlow: [
      'Inspect your 1 Hidden card + 3 Open cards (and every opponent’s 3 face-up Open cards!).',
      'Declare HIGH (closest to 20), LOW (closest to 1), SWING (enter both targets), or FOLD.',
      'High and Low each pay half the pot, rounded down. A Swing player who wins both targets takes the whole pot.',
    ],
    special: 'High compares distance from 20. Low compares distance from 1.',
    winCondition: 'Most chips after 4 hands.',
  },
  formula_game: {
    objective: 'Draft number (0–20) and operator (+ − × ÷) envelopes over 5 rounds to build an equation hitting 37.',
    setup: '1 starting number + 1 starting operator per player; Target = 37.',
    turnFlow: [
      'On your turn, DRAW NUMBER envelope, DRAW OPERATOR envelope, or CLAIM a card from the public Discard Pool.',
      'Your live best equation toward 37 updates automatically.',
    ],
    special: 'Keep numbers and operators balanced (N numbers need up to N−1 operators).',
    winCondition: 'Closest valid PEMDAS expression to 37 after Round 5.',
  },
  food_chain_game: {
    objective: 'Survive 3 rounds of habitat migration in an asymmetric predator-prey ecosystem.',
    setup: 'Players receive secret animal roles (Apex Predators: Lion, Crocodile, Eagle; Mid: Hyena, Snake; Prey: Deer, Rabbit, Mouse, Crow, Chameleon) across 4 habitats (River, Sky, Forest, Field).',
    turnFlow: [
      'Each round, choose which Habitat (River, Sky, Forest, or Field) to migrate into.',
      'Once all living players move, predators automatically hunt vulnerable prey sharing their habitat!',
    ],
    special: 'Predators want crowded habitats; prey survive by dodging into low-density habitats.',
    winCondition: 'All living animals after Round 3 win.',
  },
  zombie_game: {
    objective: 'Gain contact points with fellow Humans while avoiding the two hidden initial Zombies.',
    setup: '2 secret initial Zombies; all other players start as Humans. The initial Zombies cannot be cured.',
    turnFlow: [
      'Touch another player: Human + Human gives BOTH +1 pt; Zombie + Human secretly infects the Human without scoring for the Zombie.',
      'If infected, you may spend your 1 CURE action to revert back to Human.',
      'Current adaptation: one private move per player per round, without the broadcast’s mutual multi-touch and ten-minute cure window.',
    ],
    special: 'Watch who aggressively touches new targets every round—Zombies want unique touches!',
    winCondition: 'The highest-scoring surviving Human after Round 3 wins. Infected players have zero final points under this tournament rule; if all are infected, the initial Zombies win.',
  },
  '1_2_3_game': {
    objective: 'Win the most 1v1 card duels across 5 rounds using a fixed pool of 1s, 2s, and 3s.',
    setup: 'Every player begins with nine cards: three [1]s, three [2]s, and three [3]s.',
    turnFlow: [
      'Select a [1], [2], or [3] card from your hand for this round’s paired table duels.',
      'Higher card wins +1 point; equal cards tie (both cards are discarded).',
    ],
    special: 'Track global 3s burned early so your saved 2s and 3s dominate late rounds.',
    winCondition: 'Most duel victories after Round 5.',
  },
  abundance_and_famine: {
    objective: 'Harvest the most grain in a crowd-congestion Prisoner’s Dilemma between Bread and Rice fields.',
    setup: '5 harvest rounds with all players choosing simultaneously.',
    turnFlow: [
      'Choose BREAD FIELD (High yield 15 total—splits among visitors ONLY IF visitors ≤ Capacity Cap; if overcrowded, yields ZERO!) or',
      'Choose RICE FIELD (Safe yield 10 total—always splits safely regardless of crowd size).',
    ],
    special: 'When Bread busts from overcrowding one round, players often flee to Rice next round—creating a contrarian opening!',
    winCondition: 'Highest cumulative grain after 5 rounds.',
  },
  scamming_horse_race: {
    objective: 'Use your private insider clue and observe rivals’ bets to profit across 3 horse races.',
    setup: '5 horses (A–E) with a secret true speed ranking. Each player receives 10 chips and 1 private Clue Card.',
    turnFlow: [
      'Place chip bets on Horse A, B, C, D, or E.',
      '1st-place horse pays 3×; 2nd-place horse pays 1×; other horses lose the bet.',
    ],
    special: 'Watch which horses other players bet on in Race 1—their bets leak their secret clues for Races 2 & 3!',
    winCondition: 'Most chips after 3 races.',
  },
  open_pass: {
    objective: 'Fill 10 expression slots from a 20-card colored-back deck to evaluate the largest PEMDAS total.',
    setup: '20-card personal deck with color-coded backs: BLACK (1–5, +, −), RED (5–8, +, ×), BLUE (7–10, ×). 10 Expression Slots & up to 10 Passes.',
    turnFlow: [
      'Inspect the next face-down card’s BACK COLOR (Black, Red, or Blue).',
      'Click OPEN to place it permanently into your next Expression Slot (1..10), OR click PASS to discard it unseen (up to 10 Passes).',
      'Adjacent numbers or adjacent operators collapse to ONLY the leftmost one (wasting duplicate slots!). Ending Slot 10 with an operator turns the preceding number to 0!',
    ],
    special: 'Pass low Black cards early and alternate high Blue/Red numbers with × operators to build massive multiplication chains!',
    winCondition: 'Highest evaluated 10-slot PEMDAS expression value.',
  },
  fruit_store: {
    objective: 'Capture market demand by setting the lowest price at your chosen fruit stall without destroying margin.',
    setup: '4 fruit stalls (Apple, Grape, Watermelon, Strawberry), each with 12 units of customer demand per round.',
    turnFlow: [
      'Secretly pick 1 Fruit Stall and a Price ($1, $2, $3, or $4).',
      'At each stall, ONLY the seller(s) offering the LOWEST price capture all 12 buyers (splitting 12 × minPrice evenly)! Higher-priced sellers earn $0.',
    ],
    special: 'Abandon overcrowded $1 price-war stalls for uncontested stalls where $3 or $4 wins unchallenged!',
    winCondition: 'Highest total revenue after 4 market rounds.',
  },
  jury_game: {
    objective: 'Deduce hidden Criminals so Citizens pass 3 unanimous Guilty verdicts (or Criminals slip onto Juries for 3 Not Guilty verdicts).',
    setup: 'Hidden factions: Citizens + Citizen Leader (sees regular Criminals, NOT Criminal Boss) vs. Criminals + Criminal Boss.',
    turnFlow: [
      'Rotating Foreperson nominates a Jury Slate.',
      'Seated Jurors vote secretly: GUILTY requires 100% UNANIMOUS Guilty votes; even ONE Not Guilty vote renders NOT GUILTY!',
    ],
    special: 'If a Jury returns Not Guilty, at least one Juror on that slate is a Criminal (or Criminal Boss)!',
    winCondition: 'First faction to reach 3 verdicts (3 Guilty = Citizens, 3 Not Guilty = Criminals).',
  },
  middle_race: {
    objective: 'Cross the finish of Round 6 in the EXACT MIDDLE position—neither first nor last!',
    setup: 'All racers start at step 0 on a 24-step track.',
    turnFlow: [
      'Each round, play a movement step (+1, +3, or +5) while watching the live pack median.',
    ],
    special: 'Being way ahead in 1st place is a loss! Pace yourself right onto the median cluster.',
    winCondition: 'Player(s) at the median position after Round 6 win. Score is minus the distance from that median: 0 is highest.',
  },
  swords_and_shields: {
    objective: 'Eliminate the enemy Team’s secret Leader in a two-handed weapon bluffing duel.',
    setup: 'Team A vs. Team B. Teammates see their own team’s Left/Right hand items (Swords, Dual Sword, Shields, Bare Hands), while enemies’ hands are hidden.',
    turnFlow: [
      'Choose an enemy target and attack using your Left or Right hand (claiming Sword!).',
      'If you actually hold a Sword, unshielded enemies are eliminated (Shields block); if you bluffed with a Bare Hand/Shield and are caught, YOU are eliminated!',
    ],
    special: 'Probe unshielded enemies to uncover and strike down the opposing Team Leader.',
    winCondition: 'Eliminate the opposing team’s Leader.',
  },
  miner_game: {
    objective: 'Push your luck drawing Gold (3), Silver (2), and Bronze (1) from the mine bag—banking before drawing a 3rd Bomb!',
    setup: '4 rounds. Shared mine bag holds 6 Gold, 8 Silver, 10 Bronze, and 4 Bombs per round.',
    turnFlow: [
      'On your turn, DRAW MINERAL from the bag into your unbanked cart, OR click BANK HAUL to lock your points safely for the round.',
      'Drawing your 3rd Bomb in a round explodes your cart (0 points for the round)!',
    ],
    special: 'Watch the shrinking bag size and total bombs already drawn by other miners to calculate exact bust odds.',
    winCondition: 'Highest banked score after 4 rounds.',
  },
  stormy_stock_market: {
    objective: 'Grow your $10 starting cash into the largest portfolio using private insider news bulletins.',
    setup: '6 transit/tech companies (TRN, MTN, AIR, PWR, BIO, FIN) starting at $5/share. Max 7 shares per company.',
    turnFlow: [
      'Check your secret Insider News Bulletin showing one company’s exact upcoming price delta (+ or −).',
      'Click BUY, SELL, or HOLD on the stock exchange board; at round end, all 6 news deltas move market prices!',
    ],
    special: 'Watch which tickers rivals aggressively buy early in the round—their trades reveal their insider tips!',
    winCondition: 'Highest net worth (Cash + Share Value) after 4 rounds.',
  },
  virus_game: {
    objective: 'Citizens/Researchers cure the virus or eliminate Terrorists; Terrorists infect the ring across 4 rounds.',
    setup: 'Players sit in a numbered Circle Ring. Roles: 2 Terrorists, 2 Researchers, 1 Antibody Carrier (immune), 1 Officer, and Citizens.',
    turnFlow: [
      'Terrorists secretly INFECT targets; Researchers RESEARCH candidates (finding the Antibody Carrier twice completes the Cure!); Officer may SHOOT a suspect.',
    ],
    special: 'Researchers know each other; Terrorists know each other—watch who avoids targeting whom around the ring!',
    winCondition: 'Citizens win if Cure reaches 2/2 or both Terrorists fall; Terrorists win if they survive/infect through Round 4.',
  },
  rules_race: {
    objective: 'First racer to score 15 points on the looped colored zone track by triggering Personal Rule bonus zones.',
    setup: '7-zone loop (Blue, Yellow, Red, Green, Purple, Office, Prison). Each player has a Personal Rule bonus color.',
    turnFlow: [
      'Click ROLL & MOVE (advances 1–3 spaces: +4 pts on your Personal Rule color, 0 in Prison, +2 elsewhere), OR',
      'Re-tune your Personal Rule color to match the zone ahead of you!',
    ],
    special: 'Align your Personal Rule zone 2 steps ahead of your pawn before rolling for double-rate scoring.',
    winCondition: 'First player to reach 15 points.',
  },
  distribution_game: {
    objective: 'Regular players must identify the secret King & Queen from the prize distribution order; King & Queen try to stay hidden.',
    setup: '1 secret King and 1 secret Queen set the 1..N prize distribution order across the 20M pool.',
    turnFlow: [
      'Inspect the full 1..N Distribution Order and how much prize money each seat received.',
      'Select your King Guess and Queen Guess to cast your deduction vote.',
    ],
    special: 'If >50% of regular players identify a royal, Regular Players win; if ≤50% succeed, King & Queen steal victory!',
    winCondition: 'The faction that wins detection or stealth wins together. For tournament ranking, faction victory scores 1 and defeat scores 0.',
  },
};

export function getRulesDoc(gameId) {
  return RULES_DOCS[gameId] || RULES_DOCS.black_and_white;
}
