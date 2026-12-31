# Broadcast rules audit

This is a working source-to-code audit, not certification of the 45 games. The catalog lists broadcast inspirations, while several implementations are simplified adaptations. Statuses below distinguish specific comparisons from games that still need a full comparison. For games with several listed broadcasts, the user selected the latest broadcast version; any player-count adaptations must be documented. Some comparisons below use an earlier version only as preliminary evidence and do not certify the chosen latest version. The user-requested first-place immunity, mandatory last-place Death Match, purchased shields and all-shields fallback are custom tournament rules, not claims about any one show.

The scoring checks in `tests/test_game_scoring.mjs` and `tests/test_py_scoring.py` test winner/score consistency on sampled engine matches. They do not verify broadcast fidelity, prove all reachable outcomes, or resolve missing broadcast details.

| Catalog game | Catalog source | Audit status |
| --- | --- | --- |
| Black and White | The Genius S2/S4 | Core checked; draw gaps remain |
| Black and White 2 | The Genius S3 | Core and tiebreak checked; gaps remain |
| Betting Black and White | The Genius S3/S4 | Major gaps |
| Indian Poker | The Genius S1/S4 | Core checked; gaps remain |
| Indian Hold'em | The Genius S2 | Major gaps |
| Double-Sided Poker | The Genius S3/S4 | Major gaps |
| Betting Rock Paper Scissors | The Genius S3/S4 | Major gaps |
| Twelve Chess (Animal Chess) | The Genius S3/S4 | Core checked; match format gaps |
| Monorail | The Genius S3/S4 | Major gaps |
| Quattro | The Genius S2/S4 | Major gaps |
| Find a Set (Gyul! Hap!) | The Genius S1/S2/S4 | Major gaps |
| Same Picture Hunt / Same Number Hunt | The Genius S1-S4 | Initial comparison; major gaps |
| Memory Maze | The Genius S3 | Initial comparison; gaps |
| Laser Chess | The Genius S2 | Initial comparison; major gaps |
| Mystery Sign | The Genius S4 | Initial comparison; major gaps |
| Number Chess | The Genius S4 | Initial comparison; major gaps |
| Sun, Moon, and Star | The Genius S2 | Initial comparison; major gaps |
| Strategy Yutnori | The Genius S1 | Major gaps |
| Nine Men's Morris (Final Match) | The Devil's Plan S1 | Initial comparison; match-format gaps |
| Hexagon (Final Match) | The Devil's Plan S1 | Initial comparison; full parity unverified |
| Minus Auction / Minus Auction 2 | The Genius S2/S4 | Core checked; S4 gaps remain |
| Chain Auction | The Genius S3 | Initial comparison; major gaps |
| Expression Auction | The Genius S1 | Initial comparison; major gaps |
| 5:5 Game | The Genius S1 | Major gaps |
| Seed Poker | The Genius S4 | Major gaps |
| Coop Hold'em | The Genius S4 | Initial comparison; major gaps |
| How Much? | The Genius S4 | Initial comparison; major gaps |
| Doubt Yutnori | The Genius S3 | Initial comparison; major gaps |
| Equation Hi-Lo | The Devil's Plan S1 | Initial comparison; major gaps |
| Formula Game / Strategy Formula Game | Bloody Game S1 | Initial comparison; major gaps |
| Food Chain Game | The Genius S2 | Major gaps |
| Zombie Game | The Genius S1 | Major gaps; partially corrected |
| 1, 2, 3 Game | The Genius S1 | Major gaps |
| Abundance and Famine | The Genius S1 | Major gaps |
| Scamming Horse Race | The Genius S1 | Major gaps |
| Open, Pass | The Genius S1 | Initial comparison; parity unverified |
| Fruit Store | The Genius S3 | Major gaps |
| Jury Game | The Genius S3 | Major gaps |
| Middle Race | The Genius S3 | Major gaps |
| Swords and Shields | The Genius S3 | Initial comparison; major gaps |
| Miner Game | The Genius S3 | Major gaps |
| Stormy Stock Market | The Genius S3 | Major gaps |
| Virus Game | The Devil's Plan S1 | Initial comparison; major gaps |
| Rules Race | The Devil's Plan S1 | Initial comparison; major gaps |
| Distribution Game | Bloody Game S1 | Major gaps |

## Checked comparisons

**Zombie Game — Major gaps; partially corrected.** Original has two initial zombies, three 30-minute rounds, multiple mutual touches and a ten-minute cure window. The implementation now uses two and three and removes zombie infection points, but still has one unilateral private submission per player per round and no ten-minute window. The zero final tally for infected players is the user-specified tournament rule, not independently established as a broadcast rule. Sources: [episode account](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game#Episode_4:_Zombie_Game_(10_Contestants)); [independent rules summary](https://www.puzzlthink.com/en/survival-games/the-genius-1/zombie-game).

**Black and White — Core checked; draw gaps.** Nine 0–8 tiles, color-only information and the winner leading are implemented. The [S4 rules comparison](https://www.puzzlthink.com/en/survival-games/the-genius-4/black-and-white) says S4 used a coin toss for the opening lead, whereas in S2 the player with more garnets chose. The tournament now uses a seeded coin toss. The source says S4-specific details were confirmed in one fan wiki; further broadcast verification is desirable. The bounded draw-priority replay is a separate project convention; the summary describes a fresh nine-tile game on a match tie. [S2 episode account](https://en.wikipedia.org/wiki/The_Genius:_Rule_Breaker#Episodes_9,_11:_Black_and_White).

**Black and White 2 — Core and tiebreak checked; gaps remain.** The 99-point, nine-round and first-to-five rules are implemented. A 33-point three-round tiebreak was added; the broadcast nominated contestant chooses the opening player, but the implementation still chooses a seeded starter. Project draw-priority after an unresolved replay is custom. Sources: [rules summary](https://www.puzzlthink.com/en/survival-games/the-genius-3/black-and-white-2); [S3 account](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet).

**1, 2, 3 Game — Major gaps.** Broadcast pairs chose opponents freely, could transfer cards, and unused cards made the final score zero. The implementation fixes adjacent pairings, five rounds and has no trades or unused-card penalty. Sources: [rules summary](https://www.puzzlthink.com/en/survival-games/the-genius-1/one-two-three-game); [S1 account](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game).

**Abundance and Famine — Major gaps.** Broadcast used five tickets and food pools of six and three, with discretionary ticket timing. The implementation uses different pools, mandatory per-round choices and an always-paying rice field. Python and JS also use different round counts and capacity rules. Sources: [rules summary](https://www.puzzlthink.com/en/survival-games/the-genius-1/feast-and-famine); [S1 account](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game#Episode_3:_Abundance_and_Famine_(11_Contestants)).

**Food Chain Game — Major gaps.** Broadcast used four rounds, role-specific goals, peeks and strategic attacks; the implementation uses three rounds, automatic hunting and a survival-only result. Sources: [rules summary](https://www.puzzlthink.com/en/survival-games/the-genius-2/food-chain); [S2 account](https://en.wikipedia.org/wiki/The_Genius:_Rule_Breaker).

**Fruit Store — Major gaps.** The [broadcaster's S3 rules](https://tvn.cjenm.com/ko/thegenius3/contents1/) specify 13 players, two randomly assigned fruits apiece, six types, prices 1–5 thousand won, seller-count-based revenue, private running totals, four rounds and a once-per-game choice of Secret or Change. An all-player tie triggers an extra round after deducting 10,000 won from everyone. The implementation allows one chosen listing, four fruits and prices 1–4, uses fixed demand of 12 rather than seller count, exposes running scores, lacks the powers and stops after four rounds on a tie. Seven players need a documented fruit-license distribution and corresponding tests; the original 26 licenses cannot simply be reused unchanged. [Independent rules summary](https://www.puzzlthink.com/en/survival-games/the-genius-3/fruit-stand).

**Middle Race — Major gaps.** Broadcast used a 30-space race, eleven asymmetric roles and first/last as losers. The implementation uses a six-round 24-space simplified race and the median as winner; its numeric median-distance score is a project adaptation, not the broadcast scoring system. Sources: [rules summary](https://www.puzzlthink.com/en/survival-games/the-genius-3/middle-race); [S3 account](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet#Episode_3:_Middle_Race_(11_Contestants)).

**Distribution Game — Major gaps.** Broadcast had royalty set the order, player-determined distributions, immunity passes, questions and a final vote. The implementation randomly creates order and shares and simplifies the vote. Its binary team result score is a project adaptation. The detailed outside summary reports only one underlying written source. Sources: [rules summary](https://www.puzzlthink.com/en/survival-games/bloody-game-1/distribution-game); [episode transcript](https://www.subtitlecat.com/subs/477/%5BEnglish%5D%20Bloody%20Game%20E02.html).

**Quattro — Major gaps.** The selected S4 broadcast used six virtual traders, a 26-card deck, optional redeals and a zero-card rule. The implementation uses a two-player simplified hand game and does not recreate the required trades. Its previously missing distinct-number check is now enforced. Sources: [S2 rules](https://www.puzzlthink.com/en/survival-games/the-genius-2/quattro); [S4 variant](https://www.puzzlthink.com/en/survival-games/the-genius-4/quattro).

**Betting Black and White — Major gaps.** The implementation has ten tiles, precommitted chip allocations and matching/folding, but its only offered setup action locks a pre-generated schedule instead of letting players choose their own ordering and allocation. Full edge-case parity remains unverified. The catalog lists S4, but the S4 final announced this game without playing it; the S3 episode is the latest verified played version. Sources: [S3 rules](https://www.puzzlthink.com/en/survival-games/the-genius-3/betting-black-and-white); [S3 account](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet).

**Betting Rock Paper Scissors — Major gaps.** The selected S4 version had eleven rounds, nine spectators choosing their own signs, two public virtual-player signs, increasing duel payouts and a tie replay. The implementation has ten rounds, randomly preselected signs, a different payout schedule and a tied result rather than the broadcast replay; it also restricts bet sizes. The published summary says the S4-specific payout and draw-bet changes were confirmed from one fan wiki only. Sources: [S4 rules and source limits](https://www.puzzlthink.com/en/survival-games/the-genius-4/betting-rock-paper-scissors); [S4 episode account](https://en.wikipedia.org/wiki/The_Genius:_Grand_Final).

**Strategy Yutnori — Major gaps.** The catalog lists S1, where four players chose sticks each turn in two partnerships; the candidates' own pieces determined the winner. The implementation uses only the two candidates and randomly generated throws, changing the central strategic mechanic and board rules. A player-count adaptation and partner-selection protocol are needed. Sources: [S1 rules](https://www.puzzlthink.com/en/survival-games/the-genius-1/strategic-yut); [S1 episode account](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game). The game also appeared in [S4](https://www.puzzlthink.com/en/survival-games/the-genius-4/tactical-yutnori), though that season is not currently listed for this catalog entry.

**Monorail — Major gaps.** The selected S4 version allowed one to three tiles per turn and an Impossible challenge requiring the opponent to demonstrate a complete loop. The code only offers one- or two-tile ordinary moves; its challenge permits incremental one-tile moves, and it awards a winner when tiles run out, a situation the source says broadcast rules did not cover. The source describes S4 rules as unchanged from S3. Sources: [S4 rules](https://www.puzzlthink.com/en/survival-games/the-genius-4/monorail); [S3 comparison](https://www.puzzlthink.com/en/survival-games/the-genius-3/monorail).

**Find a Set (Gyul! Hap!) — Major gaps.** The selected S4 version used ten rounds and allowed the finder five seconds to call Gyul after a correct Hap. The code defaults to six rounds, passes the turn immediately and ends a round after four passes. Its biased board generation is also a project choice. The source says the S4-specific change was confirmed only in a fan wiki. Sources: [S4 rules and source limits](https://www.puzzlthink.com/en/survival-games/the-genius-4/gyul-hap); [S4 season account](https://en.wikipedia.org/wiki/The_Genius:_Grand_Final).

**Jury Game — Major gaps.** The broadcaster describes a full-group vote to approve each proposed jury, changing jury sizes, and asymmetric roles. The code skips the approval vote, uses a fixed jury size and restricts the displayed combinations to 45. It also ends on three verdicts without implementing the broadcast's subsequent opposing-leader identification. A seven-player adaptation needs an explicit role distribution and jury sizes. Sources: [tvN official rules](https://tvn.cjenm.com/ko/thegenius3/contents1/); [S3 account](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet).

**Miner Game — Major gaps.** The broadcast used three teams of three, three rounds and secret claims by other teams on each mining haul. The code uses individual draws over four rounds and has no team or claim settlement. A seven-player team structure would be an adaptation. Sources: [S3 rules](https://www.puzzlthink.com/en/survival-games/the-genius-3/miner-game); [S3 account](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet).

**Stormy Stock Market — Major gaps.** Broadcast used eight players, five companies, two timed rounds, continuously updating prices and overlapping information shared with neighbors. The code has six tickers, four rounds, one action per player per round and one private per-round tip. A seven-player information allocation and timing model would need documenting. Sources: [S3 rules](https://www.puzzlthink.com/en/survival-games/the-genius-3/stormy-stock-market); [S3 account](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet).

**Indian Hold'em — Major gaps.** The last S2 appearance was a final, which used 20 chips per player and a five-chip penalty for folding a double in addition to the strong-hand penalty. The engine uses equal 20-chip stacks but omits that pair penalty; it also omits wraparound straights, restricts bet sizes and raises, ends after 50 rounds, and antes again when a pot carries over. The S2 Death Match appearances used garnet-dependent starting chips and a different fold-penalty rule. The selected latest version is the final; document how its finale-specific advantages are adapted when used as a Death Match. Sources: [S2 detailed comparison](https://www.puzzlthink.com/en/survival-games/the-genius-2/indian-holdem); [S2 episode account](https://en.wikipedia.org/wiki/The_Genius:_Rule_Breaker).

**Seed Poker — Major gaps.** The S4 broadcast had seven players, seven rotating leaders, 15 starting chips and a choice to keep either the original card or a newly drawn card. The engine allows at most six players, uses five rounds and 20 chips, fixes the leader and forces a replacement when changing cards. Betting and all-in/garnet handling also differ. It therefore excludes the exact seven-player size used on television. The detailed source says its rules come from only one written fan-wiki transcription. Sources: [S4 rules and source limits](https://www.puzzlthink.com/en/survival-games/the-genius-4/seed-poker); [S4 episode account](https://en.wikipedia.org/wiki/The_Genius:_Grand_Final).

**Indian Poker — Core checked; gaps remain.** The engine uses a twenty-card deck, hidden own card, equal initial stacks and the ten-chip fold penalty, but imposes a 60-hand cap and a restricted betting menu. The S4 rules summary describes the match ending when someone loses all chips and a new penalty for a player intentionally seeing their own card; the digital engine prevents viewing that card and has no equivalent action. The exact S4 starting stack is unconfirmed by this source, so the engine's 30 chips should not be labeled broadcast-confirmed. Sources: [S4 rules and source limits](https://www.puzzlthink.com/en/survival-games/the-genius-4/indian-poker); [S1 account](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game).

**Double-Sided Poker — Major gaps.** S4 used 200 opposite-parity cards and 40 chips per player. The engine builds 50 cards, starts each with 30 chips, caps play at 20 hands and simplifies double-sided betting to one extra chip rather than matching the wager twice. The source says S4-specific changes were confirmed only in a fan wiki. Sources: [S4 rules and source limits](https://www.puzzlthink.com/en/survival-games/the-genius-4/double-sided-poker); [S3 account](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet).

**Twelve Chess — Core checked; match format gaps.** The 3-by-4 board, moves, promotion, captured-piece drops and king capture/entry win conditions are represented. S4 played best of three with a 30-second move limit, but the engine runs one game and declares a draw after 120 turns. A model-turn time policy is a distinct adaptation; a broadcast clock should not be assumed to map directly to API latency. Source: [S4 rules and source limits](https://www.puzzlthink.com/en/survival-games/the-genius-4/twelve-janggi).

**Minus Auction II — Core checked; S4 gaps remain.** Six players had nine chips each; cubes −3 through −35 were offered in turn and consecutive runs scored only the closest to zero. The Node engine implements that core and now accepts seven as an unverified adaptation, but removes only one hidden cube and lacks the S4 second hidden cube, its midgame Piece-equivalent auction and Piece-funded passes. It also exposes the permanently removed cube at the end. The Python fallback additionally shortens the deck to −3 through −20. Retaining 33 cubes at seven changes the per-player share; balance and broadcast fidelity are not verified. The detailed S4 rules are traced to one fan-wiki transcription, corroborated in part by an [independent episode recap](https://www.tumgik.com/geniusgames). Sources: [S4 rules](https://www.puzzlthink.com/en/survival-games/the-genius-4/minus-auction-2); [S2 account](https://en.wikipedia.org/wiki/The_Genius:_Rule_Breaker).

**5:5 Game — Major gaps.** Three contestants questioned ten guests before proposing private original statements, rather than five repeated rounds of predefined traits. The engine has no research conversations, limits questions to eight traits, exposes question history and can repeat questions. Adapting it to seven players and simulated guests would change the social-information structure. The outside summaries disagree on how many statements are made in the second round. Sources: [S1 rules and source limits](https://www.puzzlthink.com/en/survival-games/the-genius-1/five-to-five); [S1 account](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game).

**Scamming Horse Race — Major gaps.** The catalog lists S1; its later round-10 broadcast paired four players with four guests in locked rooms. The code instead has individual betting, five horses and three rounds, with no guests or lock-in. Even the earlier round-5 version used eight horses and twelve rounds, with payout determined by the pooled bets. The correct selected version is the later S1 broadcast; a seven-player partner allocation would need substantial adaptation. Sources: [later S1 version](https://www.puzzlthink.com/en/survival-games/the-genius-1/locked-fraud-horse-race); [earlier S1 version](https://www.puzzlthink.com/en/survival-games/the-genius-1/fraud-horse-race).

## Further initial comparisons

These comparisons identify concrete differences, but do not complete a full
three-source audit or certify every rule and edge case. In particular, several
sources describe only an earlier version or depend on one fan transcription.

- **Same Picture / Number Hunt:** The later S4 appearance is Same Picture Hunt, with a shared picture board and individual conveyor belts. The engine is instead a picture-pair matching game without the belt race. S4 also had a distinct [Same Number Hunt](https://www.puzzlthink.com/en/survival-games/the-genius-4/same-number-hunt) earlier in the season. [S4 Same Picture rules](https://www.puzzlthink.com/en/survival-games/the-genius-4/same-picture-hunt).
- **Memory Maze:** Source specifies exactly three moves or six for a double chance and a contestant-selected opening; engine offers shorter paths and a seeded starter. Source accounts disagree about the number of double chances. [S3 rules](https://www.puzzlthink.com/en/survival-games/the-genius-3/memory-maze).
- **Laser Chess:** Source says only the active player's laser fires; the engine was corrected to do so. Piece counts are disputed between source implementations, and complete board-rule parity remains unverified. [S2 rules](https://www.puzzlthink.com/en/survival-games/the-genius-2/laser-janggi).
- **Mystery Sign:** S4 used eleven puzzles and jointly chosen hint inputs; engine defaults to five and lets each player select both inputs from a fixed menu. [S4 rules](https://www.puzzlthink.com/en/survival-games/the-genius-4/mystery-sign).
- **Number Chess:** Source describes contestant-chosen placement across the camp and eighteen minus marks; engine uses a random setup and four minus squares. Some broadcast movement and difference-battle details remain ambiguous. [S4 rules](https://www.puzzlthink.com/en/survival-games/the-genius-4/number-janggi).
- **Sun, Moon, and Star:** Broadcast onlookers chose symbols and players could split bets; engine generates symbols randomly and offers a single symbol per bet. Sources disagree on opening and second-bet details. [S2 rules](https://www.puzzlthink.com/en/survival-games/the-genius-2/sun-moon-star).
- **Nine Men's Morris:** The engine implements a single board with a 120-turn cap; the show's final used multiple rounds. A complete official rule-card comparison remains outstanding. [Final overview](https://www.dexerto.com/tv-movies/the-devils-plan-games-explained-2310672/), [independent rules discussion](https://mindverse.games/games/nine-mens-morris/).
- **Hexagon:** The engine represents a 19-cell number-memory board, line answers and scores. Whether its five-round and timing defaults match the final is not established by the sources checked. [Final overview](https://www.dexerto.com/tv-movies/the-devils-plan-games-explained-2310672/), [independent summary](https://onix.games/games/hexagon).
- **Chain Auction:** Broadcast priority bidding determined tile-picking order and included trades and hidden-number guesses; engine auctions a single lot per round and lacks the guessing/trade stages. Source accounts disagree on remaining-coin value. [S3 rules](https://www.puzzlthink.com/en/survival-games/the-genius-3/chain-auction).
- **Expression Auction:** Broadcast had 24 lots, optional repeated open bids and immediate cancellation by matching cubes. Engine has ten lots and compulsory simultaneous single bids. [S1 rules](https://www.puzzlthink.com/en/survival-games/the-genius-1/equation-auction).
- **Coop Hold'em:** Broadcast had four contestants with four guest partners, puzzle-controlled community cards and 20 rounds; engine has no guest partners or puzzle selection and defaults to six rounds. [S4 rules](https://www.puzzlthink.com/en/survival-games/the-genius-4/cooperative-holdem).
- **How Much?:** Broadcast had ten items, guest discussions and a shared per-player budget, with points weighted by round; engine has five rounds, generated hints and scores by bid amount. [S4 rules](https://www.puzzlthink.com/en/survival-games/the-genius-4/how-much).
- **Doubt Yutnori:** Broadcast separated three betting contestants from four guest racers and included secret outcome bets; engine makes contestants the racers and omits that structure. Source accounts differ on treatment of removed guest pieces. [S3 rules](https://www.puzzlthink.com/en/survival-games/the-genius-3/doubting-yutnori).
- **Equation Hi-Lo:** The broadcast used arithmetic cards and wagering over hands until the field narrowed; engine defaults to four rounds and 20 chips. Full card, betting and elimination parity remains unverified. [Broadcast transcript](https://www.springfieldspringfield.co.uk/view_episode_scripts.php?episode=s01e10&tv-show=the-devils-plan-2023), [independent rules](https://devilstable.app/games/equation-high-low).
- **Formula Game / Strategy Formula Game:** Latest listed S1 version was a five-round team search-and-equation contest targeting 37; engine uses individual actions with no search teams. The source is a Korean fan transcription, not independently verified footage. [S1 day-8 rules](https://d.namu.moe/w/%ED%94%BC%EC%9D%98%20%EA%B2%8C%EC%9E%84%28%EC%8B%9C%EC%A6%8C%201%29/8%EC%9D%BC%EC%B0%A8).
- **Open, Pass:** Broadcast involved player deck construction and optional purchased cards; the existing implementation's full deck construction, Piece costs and turn-order parity still need checking. [S1 rules](https://www.puzzlthink.com/en/survival-games/the-genius-1/open-pass).
- **Swords and Shields:** Broadcast teams allocated weapons and could challenge claims, with leaders hidden from teammates; engine automatically assigns weapons, immediately resolves attacks and reveals the team leader to teammates. [S3 rules](https://www.puzzlthink.com/en/survival-games/the-genius-3/swords-and-shields).
- **Virus Game:** Broadcast infection spread through adjacent assigned numbers and included more role-specific abilities; engine directly infects chosen targets and lacks number-based spread. Full role and scoring parity still needs source verification. [Season overview](https://en.wikipedia.org/wiki/The_Devil%27s_Plan), [episode transcript](https://www.springfieldspringfield.co.uk/view_episode_scripts.php?episode=s01e01&tv-show=the-devils-plan-2023).
- **Rules Race:** Broadcast contestants constructed secret condition/action rules and could change group rules at offices; engine uses simple color bonuses. [Episode transcript](https://www.springfieldspringfield.co.uk/view_episode_scripts.php?episode=s01e03&tv-show=the-devils-plan-2023), [independent summary](https://onix.games/games/rules-race).

## Source and scope limits

- The official [Netflix overview of The Devil’s Plan](https://www.netflix.com/tudum/articles/the-devils-plan-release-date-news) describes its original Piece and elimination format, which is different from the user-requested custom Death Match overlay.
- Season summaries: [The Genius S1](https://en.wikipedia.org/wiki/The_Genius:_Rules_of_the_Game), [S2](https://en.wikipedia.org/wiki/The_Genius:_Rule_Breaker), [S3](https://en.wikipedia.org/wiki/The_Genius:_Black_Garnet), and [S4](https://en.wikipedia.org/wiki/The_Genius:_Grand_Final). These sources are useful starting points, not proof every variant was fully checked.
- Some summaries disagree or omit details. The Zombie Game sources, for example, differ on repeat-touch frequency. Do not invent a broadcast rule where evidence is inconclusive.
- A completed historical run retains its actual decisions and results; rule changes do not retroactively change that run. Protocol version 3 prevents replaying earlier runs under the revised code.

## Broadcast game selection and player counts

The catalog's engine minimum and maximum only say what a simplified implementation accepts. They do not prove that the broadcast rules work or remain balanced with that number of contestants. A variant should be selected automatically only after its broadcast version, backend and exact player count or documented adaptation have been checked and tested.

### Selected Day 2 matches

[Day 2 selection](../DAY_2_SELECTION.json) pins the seven-player Node auction
and the two-player Node duel. The [match rules](../DAY_2_MATCH_RULES.md) record
the broadcast baselines and the adapted rules. The auction chip supply grows
from 54 to 63. The adaptation has a functional seven-player test, while its
competitive balance remains unmeasured.

### Other audited games

| Game | Broadcast size and possible treatment | Risk and current status |
| --- | --- | --- |
| Seed Poker | Seven players in S4, so no participant-count adaptation at seven. | The current engine caps play at six, and has major card-choice, betting, chip and round differences. Correct and validate before use. |
| Fruit Store | Thirteen players and 26 fruit licenses. At seven, 14 licenses would need allocation across six fruits. | Different seller counts alter undercutting rewards and information. Do not select until a specific allocation and its incentives have been analyzed and tested; fixing player count alone is insufficient. |
| Miner Game | Nine players in three teams of three. | Seven cannot make equal teams without changing the game or adding guests. Avoid automatic adaptation; current engine also lacks core team claims. |
| Jury Game | Twelve players with asymmetric role information and changing jury sizes. | A seven-player role and jury design requires balancing and preserves neither the original ratios nor the same knowledge network automatically. Current engine also lacks key procedures. |
| Stormy Stock Market | Eight players receive overlapping information. | Seven requires a new clue-sharing graph and timing design; information coverage and bargaining power must be checked. The market engine also differs substantially. |
| Zombie Game | Ten participants in the cited broadcast, two initial zombies and mutual contacts. | Simply retaining two initial zombies changes infection ratio at seven; no proportional rule is validated. Contacts, cure and time mechanics are still missing. |
| 1, 2, 3 Game | Thirteen contestants and nine cards each. | Free pairing and card transfers may scale to seven, but the rules and parity/unused-card outcomes must be analyzed rather than inferred from engine acceptance. Core mechanics remain missing. |
| Black and White | Two duelists. | Player-count adaptation is unnecessary; fix the latest S4 opening and draw rules. |
| Strategy Yutnori | Two candidates and two partners. | Seven survivors supply enough potential partners, but selecting partners and the possible role of eliminated contestants need an explicit policy. The current engine has no strategic four-player stick choices. |
| Quattro | Two candidates and six virtual traders in S4. | The six traders are game components, not six extra live contestants; implement their fixed behavior. The current simplified engine is missing the trading structure. |

These are design assessments, not approved configurations. Source comparisons and detailed gaps are in [BROADCAST_RULE_AUDIT.md](BROADCAST_AUDIT.md).

### Selector behavior

`require_broadcast_ready=true` makes the main-match selector fail closed unless the exact game, player count and active backend are present in the verified readiness registry. A fixed override is subject to the same gate and cannot fall back silently. The registry approves the seven-player Node auction for the documented rules.
Day 2 preflight also checks the specific Death Match and backend. Existing
configurations default to legacy selection.

To approve a combination, record the source version and any unresolved source conflicts; implement and disclose the adaptation; verify game actions, scoring, privacy, currency settlement and player-visible instructions on the actual backend; run focused multiplayer and edge-case tests; and put a traceable evidence reference in the registry. When none qualify, report the block instead of choosing a lower-fidelity game silently.
