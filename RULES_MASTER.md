# GameOfFools — Master Ruleset Reference (Offline Coding Bundle v2)

This file consolidates all rules fetched from public wikis, web searches, **and the extracted offline NamuWiki HTML files** for all **45 games** in [games.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/games.txt), for an offline coding agent with no internet access.

## Raw Local Sources (`rules_raw/`)
- `rules_raw/the-genius-show/` — **38 pages** from `the-genius-show.fandom.com` (best source for *The Genius* Death Matches)
- `rules_raw/thegenius/` — **26 pages** from `the-genius.fandom.com`
- `rules_raw/geniusrules/` — **16 pages** from `the-geniusrules-of-the-game.fandom.com` (URL linked in `games.txt`)
- `rules_raw/namuwiki/bloody_game_s1.txt` — **650 lines** extracted from offline `Blood Game (Season 1)_Game Rules - NamuWiki.htm` (**exact rules** for *Distribution Game*, *The Formula Game*, *Strategy Formula Game*, plus bonus games)
- `rules_raw/namuwiki/devils_plan_s1.txt` — **240 lines** extracted from offline `Devils Plan (Season 1)_Game Rules - NamuWiki.htm` (meta rules + Secret Room *Blind Gomoku*; note that Day 1/2/6/7 game rules live on separate NamuWiki Day pages, not on this overview page)

---

## Remaining Ambiguities After Disambiguation Pass
Most rules are now concrete and ready to implement. Only these **intentionally open / digital-adaptation** details remain (for each, a concrete recommended default is provided inline below so the coding agent is never blocked):
1. **`Laser Chess`** — Wikipedia's S2 Ep5 summary specifies an **8×8 board** (TV version: 1 King, 1 fixed corner Laser, 5 triangle knights, 2 square knights, 1 splitter), whereas commercial *Khet 2.0* uses a **10×8 board** (different piece counts). **Default:** support `boardSize: '8x8' | '10x8'` config with `'8x8'` as the TV-faithful default; hardcode one verified symmetric starting layout and assert neither King is hit on turn 0.
2. **`Miner Game`** — Wiki vs. broadcast recaps disagree on whether `Diamond (×2)` exists and omit exact bag counts. **Default:** configurable JSON bag manifest (`gold:3pts`, `silver:2pts`, `bronze:1pt`, `bomb`, optional `diamond:x2`).
3. **`Stormy Stock Market`** — Uses 6 companies, 15 shares/company, max 7/player, $10 start, 24 news items/round; exact ticker names and event cards are arbitrary. **Default:** 6 synthetic transit/industrial tickers with deterministic seeded event schedules.
4. **`Mystery Sign`** — Exact 11 TV formulas are not all listed; design a seeded library of 30+ binary math functions.
5. **Live-guest / open-text / physical-scavenge games** — `5:5 Game`, `Coop Hold'em`, `How Much?`, `Formula Game`, `Rules Race`, `Distribution Game` require structured digital replacements (specified below).
6. **`Strategy Formula Game` deck math** — NamuWiki text states "55 total cards" while listing `0–10` (1 each = 11), `11–20` (2 each = 20), `+ - × ÷` (5 each = 20), which totals **51**. Treat as 51 (or add 4 extra cards if strictly matching 55).
7. **`Number Janggi` minus-sign positions** — Exact minus-sign coordinates on the 6×9 board are not in text; default to a symmetric pattern on the middle dividing rows (rows 4–5).

---

## Part 1: `1v1_elimination` (20 games)

### Local Wiki Files in `rules_raw/`
1. **Black and White** — [Black and White.txt (the-genius-show)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Black%20and%20White.txt), [Black and White.txt (thegenius)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/thegenius/Black%20and%20White.txt).
2. **Black and White 2** — [Black and White II.txt (the-genius-show)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Black%20and%20White%20II.txt), [Black and White II.txt (thegenius)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/thegenius/Black%20and%20White%20II.txt).
3. **Betting Black and White** — [Betting Black and White.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Betting%20Black%20and%20White.txt).
4. **Indian Poker** — [Indian Poker.txt (the-genius-show)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Indian%20Poker.txt), [Indian Poker.txt (thegenius)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/thegenius/Indian%20Poker.txt).
5. **Indian Hold'em** — [Indian Hold'em.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Indian%20Hold'em.txt).
6. **Double-Sided Poker** — [Double Sided Poker.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Double%20Sided%20Poker.txt).
   - S3: 90 double-sided cards (1–10, distinct front/back), 30 chips each. S4: 200 cards (4 sets of 50; every card has 1 even side & 1 odd side), 40 chips each. Both-sides bet risks 2× opponent bet, +10 bonus chips on win (even if opponent folds).
7. **Betting Rock Paper Scissors** — [Betting Rock Paper Scissors.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Betting%20Rock%20Paper%20Scissors.txt).
8. **Twelve Chess (Animal Chess / Twelve Janggi)** — [Twelve Janggi.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Twelve%20Janggi.txt).
   - 3×4 grid, 4 pieces/side: King (8-way), Minister (4 diagonals), General (4 orthogonals), Man (forward 1 → promotes to Feudal Lord moving 6 ways: all except diag-back). Drop captured pieces onto any empty square outside opponent's back row (Feudal Lord reverts to Man). Win by capturing enemy King OR entering enemy back row with own King and surviving 1 turn.
9. **Monorail** — [Monorail.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Monorail.txt).
   - Start with 2 adjacent horizontal station tiles + 16 double-sided track tiles (straight front / 90° bend back). Place 1–3 tiles per turn in a straight line touching an existing tile. Complete a single closed loop through the station to win, or declare "Impossible" (opponent must then complete it using remaining tiles to win).
10. **Quattro** — [Quattro.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Quattro.txt).
11. **Find a Set (Gyul! Hap!)** — [Gyul! Hap!.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Gyul!%20Hap!.txt).
12. **Same Picture Hunt / Same Number Hunt** — [Same Picture Hunt.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Same%20Picture%20Hunt.txt), [Same Number Hunt.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Same%20Number%20Hunt.txt).
13. **Memory Maze** — [Memory Maze.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Memory%20Maze.txt).
    - 7×7 grid, 32 hidden walls, equal shortest path from opposite bottom corners to opposite top corners. Move 3 orthogonal steps/turn; hitting a wall resets to start. Two "Double Chance" tokens allow 6 steps.
14. **Laser Chess** — [Laser Chess.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Laser%20Chess.txt) and [The_Genius__Rule_Breaker.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/history_raw/wikipedia/The_Genius__Rule_Breaker.txt).
    - **8×8 grid (TV version)** — commercial *Khet* / ThinkFun *Laser Chess* variant uses **10×8**.
    - *TV piece set (per player):* 1 King, 1 fixed corner Laser (fires end of turn), 5 triangle knights (1-sided diagonal mirror; removed if hit on non-mirror side), 2 square knights (1-sided flat mirror; removed if hit on non-mirror side), 1 splitter (passes through & reflects, immune).
    - *Turn:* Move 1 piece (not laser) 1 step any direction (incl. diagonal) OR rotate 90°. Both lasers fire at end of turn. Hit enemy King = win.
    - *Optional standard variant:* Khet 2.0 10×8 piece counts (1 Sphinx, 1 Pharaoh, 2 Anubis, 2 Scarabs [double-sided & can swap], 7 Pyramids). **Verify layout programmatically** so neither King is struck on turn 0.
15. **Mystery Sign** — [Mystery Sign.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Mystery%20Sign.txt).
    - 11 rounds. Players pick input numbers to receive `(a, b) → f(a, b)` hints (up to 16 hints/round). 1-minute answer timer after each hint reveal; +1 correct, −1 wrong. Optional final items: `Secret`, `Double`, `No Points Lost`.
    - *Default formula bank:* include arithmetic/modular/digit/comparison rules (`a+b+ab`, `2a-b`, `|a-b|²`, `lcm(a,b)`, `gcd(a,b)`, `(a*b)%10`, `max(a,b)² - min(a,b)`, etc.).
16. **Sun, Moon, and Star** — [Sun, Moon, Star.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Sun,%20Moon,%20Star.txt).
    - 4 starting chips each. Spectator/pool cups each hide Sun, Moon, or Star. Each round reveals 1 cup; starter bets up to half of opponent's chips on a symbol; second player must bet ≥ 2× starter's bet. Correct bet pays 3×. Fewer chips at end loses.
17. **Strategy Yutnori** — [Tactical Yutnori.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Tactical%20Yutnori.txt).

### Disambiguated 1v1 Rules
#### 18. Number Chess / Number Janggi (*The Genius S4 Finale*)
- **Board:** 6 columns × 9 rows (54 squares). Setup territory = closest 3 rows per player. Certain squares/boundaries on the board carry **minus signs (`-`)**.
- **Pieces (14 per player, hidden face-down from opponent):** `1–10` soldiers (10), `Mines` (3, immobile), `King` (1).
- **Movement:** 1 step left, right, forward, left-diag-forward, right-diag-forward (**no backward moves**). Special: **2 steps straight forward** (no jumping). Cannot enter own occupied square.
- **Battle (triggered on moving adjacent/onto opponent piece; both reveal):**
  - **Number vs. Number (standard `+`):** `sum = A + B`. If `sum ≥ 10`, **higher** wins; if `sum < 10`, **lower** wins; if equal, **both destroyed**.
  - **Number vs. Number (across a minus sign `-`):** `diff = |A - B|`. If `diff ≥ 10`, **higher** wins; if `diff < 10`, **lower** wins (so lower almost always wins minus battles).
  - **Any piece vs. Mine:** Both destroyed.
  - **King vs. Number or Mine:** King loses and is captured → **immediate loss**. **King vs. King:** nothing happens.
- **Win:** Capture enemy King OR capture all non-King enemy pieces.

#### 19. Nine Men's Morris (*The Devil's Plan S1 Final Match 1*)
- **Board:** 24 nodes (3 concentric squares connected at midpoints). 9 pieces/player.
- **Phases:** (1) Place 1 piece/turn (90s timer); (2) Slide along line to adjacent empty node; (3) **Flying** when reduced to 3 pieces (jump to any empty node).
- **Mills:** 3 in a straight line removes 1 enemy piece (cannot remove from an active enemy mill unless all enemy pieces are in mills).
- **Win / Deadlock:** Reduce opponent to 2 pieces OR trap with 0 legal moves. Show deadlock rule: if both have 3 pieces and 10 rounds pass without a capture, game ends (fewer pieces loses; tie = draw).

#### 20. Hexagon (*The Devil's Plan S1 Final Match 2*)
- **Board:** 19-cell hexagonal grid (3-4-5-4-3).
- **Flow:** Display random digits `1–9` for 60 seconds, then mask with letters `A–S`. Given a target sum, players select 3 cells in a **straight line** along any of the 3 hex axes summing to target.
- **Scoring:** `+1` valid new triple; `-1` wrong sum or duplicate submission.

---

## Part 2: `small_multiplayer_elimination_3_to_6` (10 games)

### 21. Minus Auction / Minus Auction 2 (*The Genius S2/S4*)
- Based on *No Thanks!*. 33 cubes (`-3` to `-35`), 9 starting chips/player.
  - *Classic:* 1 cube secretly removed (32 in play).
  - *v2:* 2 cubes removed (1 stays hidden, 1 auctioned mid-game); secondary currency can be used to pass when out of chips.
- **Turn:** Take revealed cube + all chips on it (become next lead), OR pay 1 chip onto cube & pass clockwise.
- **Scoring:** Consecutive runs count only the **least-negative** cube (e.g., `-10, -11, -12` → `-10`). Final score = `sum(runs) + remaining_chips`. Highest wins.

### 22. Chain Auction (*The Genius S3 Ep 10*)
- Fixed seating ring. Start with **20 coins** + **1 hidden number tile**.
- 4 auction rounds for number/operator tiles. Bidding runs clockwise; highest bidder **drafts first**, then draft continues **counter-clockwise**. Free trading/gifting allowed.
- **Scoring:** Valid equation (PEMDAS, fractional parts truncated): max **20 pts** at `10`, minus distance from `10`. Leftover coins: **+2 pts/coin**. Secret guess phase: guess each opponent's hidden starting number (`+3 pts` stolen per correct guess).

### 23. Expression Auction (*The Genius S1 Ep 9*)
- **10 single-use bidding cubes** (`1–10`) per player (spent whether you win or lose the lot).
- **24 scheduled lots** of numbers, operators (`+ - × ÷`), and combined tiles (e.g., `10÷`), full schedule visible upfront.
- **Bidding:** 5s open window → 5s raise (higher cube) or match (equal cube). Highest unique bid wins lot; tied top bid voids/discards lot. All bid cubes forfeited.
- **Win:** First to form a valid equation using acquired tiles equaling **exactly `10`** (no digit concatenation). After 24 lots, closest to `10` wins; invalid/no expression = 0.

### 24. 5:5 Game (*The Genius S1 Ep 11*)
- 10 "guests" with boolean attributes. Players submit Yes/No statements; guests respond privately. Players only learn whether result is **exact `5:5`** (`+1 pt`). Most points wins.
- *Digital adaptation:* Use 10 generated/curated guest profiles with 12–16 boolean traits + structured predicate builder (`HAS trait`, `NOT trait`, `traitA AND/OR traitB`).

### 25. Seed Poker (*The Genius S4 Ep 7*)
- Deck: `1–15` (15 cards). Start: 1 face-up **Seed** card in center + 1 private card/player.
- **Card Phase:** Each player chooses **Keep** or **Change** (old card goes face-up to Trash, draw new card). Each Keep adds a new Seed card; if Seed pool > 3, discard lowest Seed card.
- **Betting:** Single round of **Bet** or **Fold** (no raising).
- **Showdown:** Non-folded players ranked by private card: **lowest private gets highest Seed**, 2nd-lowest gets 2nd-highest, etc. Score = `private + assigned Seed`. Highest total wins pot.

### 26. Coop Hold'em (*The Genius S4 Ep 10*)
- 20 rounds total, pairs of (Main Player + Helper); swap roles after round 10.
- Helpers compete in a quick mini-game (e.g., mental arithmetic/memory/pattern sprint). Winners inspect their partner's hole cards and select favorable community cards from a pool. Main players then bet Texas Hold'em style.

### 27. How Much? (*The Genius S4 Ep 11*)
- Price-estimation bidding against a hidden average/threshold set by evaluators (or AI/multiplayer hidden inputs). Bid closest to target **without going over** (over = bust/0 pts). Highest cumulative score wins.

### 28. Doubt Yutnori (*The Genius S3 Ep 11*)
- 4 runners race on a standard 29-node Yutnori board (first to get **2 pieces** home wins). Main players bet secretly & can call **Doubt**.
- **EXACT 10-sided die faces:**
  - `Do` (1): **2 faces**
  - `Gae` (2): **2 faces**
  - `Geol` (3): **2 faces**
  - `Yut` (4): **1 face**
  - `Mo` (5): **1 face**
  - `Bust` (꽝 — piece removed): **2 faces**
- Rolls are private; runner announces any value (may bluff).
- **Doubt:** Doubt a truth → doubter pays 1 chip/garnet into table pot. Doubt a lie → runner's piece is busted & doubter takes 1 from pot. Leftover pot goes to race winner (cap 10).
- **Bets:** Secret win bet on assigned runner (**3×** payout) + rolling finish-order bets (**2×** payout).

### 29. Equation Hi-Lo (*The Devil's Plan S1 Day 6*)
- **Deck (52 cards):** 44 numbers (`0–10` × 4 suit tiers: `Gold > Silver > Bronze > Black`), 4 `×` cards (if dealt open, must replace `+` or `-`, never `÷`), 4 `√` cards (applies to 1 number & grants 1 extra number card). Permanent operators for every player: `+`, `-`, `÷`.
- **Deal:** 1-chip ante → 1 hidden number (redraw if operator) + 2 open cards → Bet Round 1 → 3rd open card → Bet Round 2 (bet cap = smallest stack).
- **Equation (90s):** PEMDAS, divide-by-zero invalid. Secretly declare **High** (closest to `20`), **Low** (closest to `1`), or **Swing** (2 separate equations targeting both `20` and `1`).
- **Payout:** High & Low winners split pot 50/50 (odd chip burned). Swing takes **whole pot** if winning both, else 0. Tie-breaker: highest (for High) or lowest (for Low) single number card, then suit tier (`Gold > Silver > Bronze > Black`).

### 30. Formula Game / Strategy Formula Game (*Bloody Game S1 Days 3 & 8 — from offline NamuWiki!*)
See full text in [bloody_game_s1.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/namuwiki/bloody_game_s1.txt#L383-L395) and [L540-L558](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/namuwiki/bloody_game_s1.txt#L540-L558).
- **Formula Game (Day 3):** Target **`43`**. Open hidden envelopes via dealer/butler to register cards; free trading of registered cards; discard via butler costs fee (3M in show). One final formula per player (≥1 operator, digit concatenation allowed). Tie-breaker: more operator symbols → highest number card used. (Adapt physical factory hunt to timed envelope draw/draft rounds.)
- **Strategy Formula Game (Day 8, 2-team variant):** Target **`37`**. 5 rounds × 15 min + 10 min final assembly. Red envelopes = numbers (`0–10` ×1, `11–20` ×2 → 31 cards), green envelopes = operators (`+ - × ÷` ×5 → 20 cards). Total listed in text as "55" (sum of itemized counts = **51** — configure cleanly). Opened cards can be discarded; **opponents may claim discarded cards for free**. Tie-breaker: more cards used → highest number card.

---

## Part 3: `many_multiplayer_elimination_7_plus` (15 games)

### Local Wiki Files in `rules_raw/`
31. **Food Chain Game** — [Food Chain.txt (the-genius-show)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Food%20Chain.txt), [Food Chain.txt (thegenius)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/thegenius/Food%20Chain.txt), [Food chain game.txt (geniusrules)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/geniusrules/Food%20chain%20game.txt).
32. **Zombie Game** — [Zombie Game.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Zombie%20Game.txt).
33. **1, 2, 3 Game** — [1.2.3 Game.txt (the-genius-show)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/1.2.3%20Game.txt), [1, 2, 3 Game.txt (thegenius)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/thegenius/1,%202,%203%20Game.txt).
34. **Abundance and Famine** — [Abundance and Famine.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Abundance%20and%20Famine.txt).
35. **Scamming Horse Race** — [Scamming Horse Race.txt (the-genius-show)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/the-genius-show/Scamming%20Horse%20Race.txt), [Scamming Horse Race.txt (thegenius)](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/thegenius/Scamming%20Horse%20Race.txt).
36. **Open, Pass** — [Open, Pass.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/thegenius/Open,%20Pass.txt).
37. **Fruit Store (Fruit Stand)** — [Fruit Stand.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/thegenius/Fruit%20Stand.txt).
38. **Middle Race** — [Middle Race.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/thegenius/Middle%20Race.txt).
39. **Miner Game** — [Miner game.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/geniusrules/Miner%20game.txt).
    - **Clarified:** Gold = `3 pts`, Silver = `2 pts`, Bronze/Star = `1 pt`, Bomb (3 bombs = `0 pts` for haul). Note discrepancy: `geniusrules` mentions `Diamond (×2)` while some broadcast recaps omit it — make `includeDiamonds` a config toggle. Replenish ~7 minerals + 1 bomb per round cycle.
40. **Stormy Stock Market** — [Stormy stock market.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/geniusrules/Stormy%20stock%20market.txt).
    - **Clarified (from *Hab & Gut*):** **$10** starting cash, **6 companies**, **15 shares/company** in market, max **7 shares/company per player**, **2 rounds**, **24 pre-scheduled news events/round** (price deltas revealed in staggered neighboring pairs), **40s** dealer room buy/sell window. Compress round lengths for digital play (e.g., 3–5 min/round).

### Disambiguated 7+ Multiplayer Rules
#### 41. Jury Game (*The Genius S3 Ep 2*)
- *Avalon*-style deduction: Citizens + Citizen Leader (knows regular Criminals, not Criminal Boss) vs. Criminals (know each other) + Criminal Boss (hidden from regular Criminals & Citizen Leader).
- Rotating Foreperson nominates Jury → table approves/rejects → approved Jury votes anonymously (`Guilty` requires unanimity; 1+ `Not Guilty` = Not Guilty). First to 3 verdicts wins; losing team gets 1 final guess at the opposing secret Leader/Boss to steal victory.

#### 42. Swords and Shields (*The Genius S3 Ep 4*)
- 2 teams of 5 (scalable to 2–8/team for up to 16 players), each with 1 secret **Leader**.
- **EXACT 10 items per team of 5 (equipped 1 per Left/Right hand = 2 slots/player):**
  - **4 Swords**, **1 Dual Sword**, **3 Shields**, **2 Bare Hands** (`4 + 1 + 3 + 2 = 10`).
- **Combat:** Active team declares Sword attack with chosen hand at target. Defenders may **Doubt** weapon (liar eliminated; truthful caller eliminated). Unchallenged attack → defender declares Shield block in chosen hand; attackers may **Doubt** shield. Shields absorb **3 hits** before breaking. First team to eliminate enemy **Leader** wins.

#### 43. Virus Game (*The Devil's Plan S1 Day 1*)
- **12 players** (ring `1–12`, `12` adjacent to `1`):
  - **2 Terrorists** (know each other; 1 infect [once per target], 1 bullet, 1 antidote each). Win when all non-terrorists except Antibody holder are dead.
  - **8 Citizens:** **2 Researchers** (know each other; 1 research/round; cure finishes after researching Antibody holder twice), **1 Journalist** (inspect 1 player/round), **5 Ordinary Citizens** (1 hidden **Antibody** carrier — infected for 1 round, passes virus, cannot die). Win if both Terrorists die OR cure finishes.
  - **1 Officer** (1 bullet/round; score scales down each round until Terrorists eliminated).
  - **1 Fanatic** (score scales down each round — wants to die as early as possible).
- Infection spreads to immediate living ring neighbors each round; untreated infection kills after 2 rounds.

#### 44. Rules Race (*The Devil's Plan S1 Day 2*)
- Looped board with colored zones (`Blue, Yellow, Red, Green, Purple`), **Office** spaces (register/modify **Group Rules**), and **Prison** space.
- Special die includes movement values (`1, 2, 3`), **Prison**, and **Escape** faces. Escape via rolling `Escape` or spending an **Escape Ticket**.
- Players secretly assemble a **Personal Rule** from finite word/action blocks (`IF <trigger> THEN <effect>`); landing on Office lets players edit **Group Rules**.
- *Digital safeguard:* Use a typed DSL with a hard chain-reaction cap (e.g., max 20 rule triggers/turn) to prevent infinite loops.

#### 45. Distribution Game (*Bloody Game S1 Day 2 — EXACT rules from offline NamuWiki!*)
See full text in [bloody_game_s1.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/rules_raw/namuwiki/bloody_game_s1.txt#L367-L382).
- **Roles:** 1 secret **King** (random note holder) chooses 1 secret **Queen**.
- **Distribution Phase:** King & Queen agree on the distribution order (`1..N`) for all players. Players claim shares of prize pool (`20M`, `1M` increments) + elimination exemption tickets in order.
- **Private Interrogation:** The **last 3 players in distribution order** (7, 8, 9 in a 9-player game) have their identities revealed and each asks the truthful "butler" **1 private Yes/No question** about the King & Queen.
- **Public Interrogation:** After distribution, any player may buy additional **public** Yes/No question tickets (`10M` each; Q&A broadcast to everyone).
- **Vote & Win:** Open discussion → vote for King & Queen.
  - **>50% guess correctly:** regular players win prize + exemptions for each correct guesser.
  - **≤50% (more than half fail):** King & Queen win `20M` + 2 elimination tickets.
- **Digital note:** Use a structured Yes/No predicate builder (position, parity, role relation, group membership) instead of free text.

---

## Bonus Games Included in `rules_raw/` (Not in `games.txt`, Ready for Later)
- **From `rules_raw/namuwiki/bloody_game_s1.txt`:** `Mines Game` (Day 4), `The Rich Game` (Day 6), `Battle Rock Paper Scissors` (Day 7), `Strategy card game` (Day 9), `The money and bug game` / *Skull* variant (Day 10), `Minus Ladder` (Final R1), `Running Puzzle` (Final R2).
- **From `rules_raw/namuwiki/devils_plan_s1.txt`:** `Blind Gomoku` (Secret Room).
- **From `rules_raw/the-genius-show/` & `thegenius/`:** `Catch The Burglar`, `Election Game`, `Layoff`, `Truth Detector`, `Winning Streak`, `Image Game`, `Blackout Game (Death Match)`.
