import { blackAndWhiteGame } from '../games/blackAndWhite.js';
import { blackAndWhite2Game } from '../games/blackAndWhite2.js';
import { bettingBlackAndWhiteGame } from '../games/bettingBlackAndWhite.js';
import { indianPokerGame } from '../games/indianPoker.js';
import { indianHoldemGame } from '../games/indianHoldem.js';
import { doubleSidedPokerGame } from '../games/doubleSidedPoker.js';
import { bettingRpsGame } from '../games/bettingRps.js';
import { twelveChessGame } from '../games/twelveChess.js';
import { monorailGame } from '../games/monorail.js';
import { quattroGame } from '../games/quattro.js';
import { gyulHapGame } from '../games/gyulHap.js';
import { samePictureNumberHuntGame } from '../games/samePictureNumberHunt.js';
import { memoryMazeGame } from '../games/memoryMaze.js';
import { laserChessGame } from '../games/laserChess.js';
import { mysterySignGame } from '../games/mysterySign.js';
import { numberChessGame } from '../games/numberChess.js';
import { sunMoonStarGame } from '../games/sunMoonStar.js';
import { strategyYutnoriGame } from '../games/strategyYutnori.js';
import { nineMensMorrisGame } from '../games/nineMensMorris.js';
import { hexagonGame } from '../games/hexagon.js';
import { minusAuctionGame } from '../games/minusAuction.js';
import { chainAuctionGame } from '../games/chainAuction.js';
import { expressionAuctionGame } from '../games/expressionAuction.js';
import { fiveFiveGame } from '../games/fiveFiveGame.js';
import { seedPokerGame } from '../games/seedPoker.js';
import { coopHoldemGame } from '../games/coopHoldem.js';
import { howMuchGame } from '../games/howMuch.js';
import { doubtYutnoriGame } from '../games/doubtYutnori.js';
import { equationHiLoGame } from '../games/equationHiLo.js';
import { formulaGame } from '../games/formulaGame.js';
import { foodChainGame } from '../games/foodChainGame.js';
import { zombieGame } from '../games/zombieGame.js';
import { oneTwoThreeGame } from '../games/oneTwoThreeGame.js';
import { abundanceAndFamineGame } from '../games/abundanceAndFamine.js';
import { scammingHorseRaceGame } from '../games/scammingHorseRace.js';
import { openPassGame } from '../games/openPass.js';
import { fruitStoreGame } from '../games/fruitStore.js';
import { juryGame } from '../games/juryGame.js';
import { middleRaceGame } from '../games/middleRace.js';
import { swordsAndShieldsGame } from '../games/swordsAndShields.js';
import { minerGame } from '../games/minerGame.js';
import { stormyStockMarketGame } from '../games/stormyStockMarket.js';
import { virusGame } from '../games/virusGame.js';
import { rulesRaceGame } from '../games/rulesRace.js';
import { distributionGame } from '../games/distributionGame.js';
import { signalLedgerGame } from '../games/signalLedger.js';
import { relayGridGame } from '../games/relayGrid.js';

import { chooseBlackAndWhiteAction } from '../ai/bots/blackAndWhiteBot.js';
import { chooseBlackAndWhite2Action } from '../ai/bots/blackAndWhite2Bot.js';
import { chooseBettingBlackAndWhiteAction } from '../ai/bots/bettingBlackAndWhiteBot.js';
import { chooseIndianPokerAction } from '../ai/bots/indianPokerBot.js';
import { chooseIndianHoldemAction } from '../ai/bots/indianHoldemBot.js';
import { chooseDoubleSidedPokerAction } from '../ai/bots/doubleSidedPokerBot.js';
import { chooseBettingRpsAction } from '../ai/bots/bettingRpsBot.js';
import { chooseTwelveChessAction } from '../ai/bots/twelveChessBot.js';
import { chooseMonorailAction } from '../ai/bots/monorailBot.js';
import { chooseQuattroAction } from '../ai/bots/quattroBot.js';
import { chooseGyulHapAction } from '../ai/bots/gyulHapBot.js';
import { chooseSamePictureNumberHuntAction } from '../ai/bots/samePictureNumberHuntBot.js';
import { chooseMemoryMazeAction } from '../ai/bots/memoryMazeBot.js';
import { chooseLaserChessAction } from '../ai/bots/laserChessBot.js';
import { chooseMysterySignAction } from '../ai/bots/mysterySignBot.js';
import { chooseNumberChessAction } from '../ai/bots/numberChessBot.js';
import { chooseSunMoonStarAction } from '../ai/bots/sunMoonStarBot.js';
import { chooseStrategyYutnoriAction } from '../ai/bots/strategyYutnoriBot.js';
import { chooseNineMensMorrisAction } from '../ai/bots/nineMensMorrisBot.js';
import { chooseHexagonAction } from '../ai/bots/hexagonBot.js';
import { chooseMinusAuctionAction } from '../ai/bots/minusAuctionBot.js';
import { chooseChainAuctionAction } from '../ai/bots/chainAuctionBot.js';
import { chooseExpressionAuctionAction } from '../ai/bots/expressionAuctionBot.js';
import { chooseFiveFiveGameAction } from '../ai/bots/fiveFiveGameBot.js';
import { chooseSeedPokerAction } from '../ai/bots/seedPokerBot.js';
import { chooseCoopHoldemAction } from '../ai/bots/coopHoldemBot.js';
import { chooseHowMuchAction } from '../ai/bots/howMuchBot.js';
import { chooseDoubtYutnoriAction } from '../ai/bots/doubtYutnoriBot.js';
import { chooseEquationHiLoAction } from '../ai/bots/equationHiLoBot.js';
import { chooseFormulaGameAction } from '../ai/bots/formulaGameBot.js';
import { chooseSignalLedgerAction } from '../ai/bots/signalLedgerBot.js';
import { chooseRelayGridAction } from '../ai/bots/relayGridBot.js';
import {
  chooseFoodChainAction,
  chooseZombieAction,
  chooseSwordsAndShieldsAction,
} from '../ai/bots/survivalArenaBots.js';
import {
  chooseJuryAction,
  chooseVirusAction,
  chooseDistributionAction,
} from '../ai/bots/hiddenRoleBots.js';
import {
  chooseFruitStoreAction,
  chooseStormyStockAction,
  chooseMinerAction,
  chooseAbundanceAndFamineAction,
  chooseScammingHorseRaceAction,
} from '../ai/bots/marketBots.js';
import {
  chooseOneTwoThreeAction,
  chooseOpenPassAction,
  chooseMiddleRaceAction,
  chooseRulesRaceAction,
} from '../ai/bots/raceAndCardBots.js';

export const PLAYABLE_GAMES = {
  signal_ledger: { module: signalLedgerGame, bot: chooseSignalLedgerAction, aiFamily: 'Bluff / Bayesian Inference', impossibleSummary: 'Estimates truth and bluff parity from revealed rounds and values scans by their expected score impact.' },
  relay_grid: { module: relayGridGame, bot: chooseRelayGridAction, aiFamily: 'Team Planning / Resource Allocation', impossibleSummary: 'Estimates route strength from public tile reserves, revealed plans, and visible teammate commitments.' },
  black_and_white: { module: blackAndWhiteGame, bot: chooseBlackAndWhiteAction, aiFamily: 'Hidden-Info / Bayesian Nash', impossibleSummary: 'Regret-Matching Nash Equilibrium + Bayesian belief sampling over consistent tile histories.' },
  black_and_white_2: { module: blackAndWhite2Game, bot: chooseBlackAndWhite2Action, aiFamily: 'Hidden-Info / Budget Nash', impossibleSummary: 'Regret-Matching Nash over 99-point budget & 20-pt lamp uncertainty.' },
  betting_black_and_white: { module: bettingBlackAndWhiteGame, bot: chooseBettingBlackAndWhiteAction, aiFamily: 'Hidden-Info / Bayesian EV', impossibleSummary: 'Bayesian bet-signal pot-odds solver.' },
  indian_poker: { module: indianPokerGame, bot: chooseIndianPokerAction, aiFamily: 'Hidden-Info / Bayesian Nash', impossibleSummary: 'Exact deck-counted Bayesian Nash Equilibrium including 10-fold penalty EV.' },
  indian_holdem: { module: indianHoldemGame, bot: chooseIndianHoldemAction, aiFamily: 'Hidden-Info / Bayesian Nash', impossibleSummary: '40-card deck-counted Bayesian Nash including Straight/Trips penalty.' },
  double_sided_poker: { module: doubleSidedPokerGame, bot: chooseDoubleSidedPokerAction, aiFamily: 'Hidden-Info / Bayesian EV', impossibleSummary: 'Bayesian side-choice posterior inference + exact Both-Sides (+10 bonus / 2x risk) pot-odds solver.' },
  betting_rps: { module: bettingRpsGame, bot: chooseBettingRpsAction, aiFamily: 'Hidden-Info / Anti-Bet Nash', impossibleSummary: '2-round win-probability DP + Regret-Matching Nash anti-betting equilibrium.' },
  twelve_chess: { module: twelveChessGame, bot: chooseTwelveChessAction, aiFamily: 'Perfect-Info Search', impossibleSummary: 'Iterative-Deepening Depth-7 Alpha-Beta + Transposition Table.' },
  monorail: { module: monorailGame, bot: chooseMonorailAction, aiFamily: 'Perfect-Info Spatial Search', impossibleSummary: 'Exact conflict/feasibility pruning + 1–2 tile win threat lookahead + parity control.' },
  quattro: { module: quattroGame, bot: chooseQuattroAction, aiFamily: 'Hidden-Info / Combinatorial EV', impossibleSummary: 'Public swap-history reconstruction + 3-ply Alpha-Beta color-denial solver.' },
  gyul_hap: { module: gyulHapGame, bot: chooseGyulHapAction, aiFamily: 'Pattern / Constraint Solver', impossibleSummary: 'Zero-error exhaustive GF(3)^4 constraint solver over all C(9,3)=84 triples.' },
  same_picture_number_hunt: { module: samePictureNumberHuntGame, bot: chooseSamePictureNumberHuntAction, aiFamily: 'Memory / Pattern Solver', impossibleSummary: '100% recall memory tracker + information-optimal unseen exploration.' },
  memory_maze: { module: memoryMazeGame, bot: chooseMemoryMazeAction, aiFamily: 'Memory / Stochastic Path', impossibleSummary: '100% edge-memory + Bayesian wall-density Stochastic Shortest Path + race ETA.' },
  laser_chess: { module: laserChessGame, bot: chooseLaserChessAction, aiFamily: 'Perfect-Info Search', impossibleSummary: 'Iterative-Deepening 3-ply Alpha-Beta over multi-branch raytraced mirror/splitter states.' },
  mystery_sign: { module: mysterySignGame, bot: chooseMysterySignAction, aiFamily: 'Memory / Constraint Solver', impossibleSummary: 'Sprague-Grundy size-2 parity-trap backward induction over 169 custom (a, b) inputs.' },
  number_chess: { module: numberChessGame, bot: chooseNumberChessAction, aiFamily: 'Hidden-Info Grid Search', impossibleSummary: '3-ply Bayesian belief-state expectimax tracking immobile Mines, back-row King priors & Minus zones.' },
  sun_moon_star: { module: sunMoonStarGame, bot: chooseSunMoonStarAction, aiFamily: 'Hidden-Info / Bayesian EV', impossibleSummary: 'Exact Bayesian 3x-payout EV over remaining cup multiset.' },
  strategy_yutnori: { module: strategyYutnoriGame, bot: chooseStrategyYutnoriAction, aiFamily: 'Stochastic Race Search', impossibleSummary: 'Expectimax capture/shortcut/goal-priority race solver.' },
  nine_mens_morris: { module: nineMensMorrisGame, bot: chooseNineMensMorrisAction, aiFamily: 'Perfect-Info Search', impossibleSummary: 'Iterative-Deepening Depth-4 Alpha-Beta mill & mobility search.' },
  hexagon: { module: hexagonGame, bot: chooseHexagonAction, aiFamily: 'Memory / Constraint Solver', impossibleSummary: '100% memorization recall + exact collinear hex-axis target-sum solver.' },
  minus_auction: { module: minusAuctionGame, bot: chooseMinusAuctionAction, aiFamily: 'Multiplayer Hidden-Info', impossibleSummary: 'Bellman chip-option valuation + unseen adjacent run-bridge EV + zero-risk run extortion.' },
  chain_auction: { module: chainAuctionGame, bot: chooseChainAuctionAction, aiFamily: 'Multiplayer Auction EV', impossibleSummary: 'Marginal equation gain vs 2-pt/coin conservation.' },
  expression_auction: { module: expressionAuctionGame, bot: chooseExpressionAuctionAction, aiFamily: 'Multiplayer Auction EV', impossibleSummary: 'Anti-tie unique cube allocation & equation distance solver.' },
  five_five_game: { module: fiveFiveGame, bot: chooseFiveFiveGameAction, aiFamily: 'Deduction / Entropy', impossibleSummary: 'Untested predicate entropy maximization.' },
  seed_poker: { module: seedPokerGame, bot: chooseSeedPokerAction, aiFamily: 'Hidden-Info / Rank Inversion', impossibleSummary: 'Seed rank-inversion keep/change & showdown EV.' },
  coop_holdem: { module: coopHoldemGame, bot: chooseCoopHoldemAction, aiFamily: 'Multiplayer Poker EV', impossibleSummary: 'Multi-player pair/kicker pot-odds evaluator.' },
  how_much: { module: howMuchGame, bot: chooseHowMuchAction, aiFamily: 'Hidden-Info / Bidding Nash', impossibleSummary: 'Bayesian bust-avoidance underbid solver.' },
  doubt_yutnori: { module: doubtYutnoriGame, bot: chooseDoubtYutnoriAction, aiFamily: 'Bluff / Bayesian Doubt', impossibleSummary: '10-sided die prior bluff/doubt Nash equilibrium.' },
  equation_hi_lo: { module: equationHiLoGame, bot: chooseEquationHiLoAction, aiFamily: 'Combinatorial Math / Hi-Lo', impossibleSummary: 'Exact PEMDAS High(20)/Low(1)/Swing equation solver.' },
  formula_game: { module: formulaGame, bot: chooseFormulaGameAction, aiFamily: 'Combinatorial Math Draft', impossibleSummary: 'Discard-claim & operator-balance target solver.' },
  food_chain_game: { module: foodChainGame, bot: chooseFoodChainAction, aiFamily: 'Social-Deduction & Coalition', impossibleSummary: 'Predator/prey habitat density equilibrium.' },
  zombie_game: { module: zombieGame, bot: chooseZombieAction, aiFamily: 'Social-Deduction & Coalition', impossibleSummary: 'Trust-matrix human/zombie contact & cure policy.' },
  '1_2_3_game': { module: oneTwoThreeGame, bot: chooseOneTwoThreeAction, aiFamily: 'Hidden-Info / Mixed Nash', impossibleSummary: 'Symmetric [1,2,3] mixed Nash duel policy.' },
  abundance_and_famine: { module: abundanceAndFamineGame, bot: chooseAbundanceAndFamineAction, aiFamily: 'Congestion / Prisoner Dilemma', impossibleSummary: 'Mixed Nash congestion-avoidance equilibrium.' },
  scamming_horse_race: { module: scammingHorseRaceGame, bot: chooseScammingHorseRaceAction, aiFamily: 'Asymmetric Insider Info', impossibleSummary: 'Clue-elimination Bayesian horse-betting EV.' },
  open_pass: { module: openPassGame, bot: chooseOpenPassAction, aiFamily: 'Optimal Stopping', impossibleSummary: '96-rollout colored-back queue PEMDAS Expectimax with operator-bust protection.' },
  fruit_store: { module: fruitStoreGame, bot: chooseFruitStoreAction, aiFamily: 'Bertrand Market Nash', impossibleSummary: 'Bertrand price-undercutting equilibrium.' },
  jury_game: { module: juryGame, bot: chooseJuryAction, aiFamily: 'Social-Deduction & Coalition', impossibleSummary: 'Unanimous-Guilty slate locking + exact hypergeometric criminal world enumeration.' },
  middle_race: { module: middleRaceGame, bot: chooseMiddleRaceAction, aiFamily: 'Median-Tracking Race', impossibleSummary: '160-rollout multi-round median-convergence Monte Carlo solver.' },
  swords_and_shields: { module: swordsAndShieldsGame, bot: chooseSwordsAndShieldsAction, aiFamily: 'Social-Deduction / Bluff', impossibleSummary: 'Shield-memory tracking & real-weapon leader-hunt strike policy.' },
  miner_game: { module: minerGame, bot: chooseMinerAction, aiFamily: 'Push-Your-Luck EV', impossibleSummary: 'Exact hypergeometric remaining-bag bomb risk optimal stopping policy.' },
  stormy_stock_market: { module: stormyStockMarketGame, bot: chooseStormyStockAction, aiFamily: 'Insider Market Trading', impossibleSummary: 'Exact insider-delta buy/sell arbitrage.' },
  virus_game: { module: virusGame, bot: chooseVirusAction, aiFamily: 'Social-Deduction & Coalition', impossibleSummary: 'Confirmed-Antibody lock + immunity-filtered Bayesian scan & restraint policy.' },
  rules_race: { module: rulesRaceGame, bot: chooseRulesRaceAction, aiFamily: 'Board Race / Rule Trigger', impossibleSummary: 'Personal-rule zone maximization.' },
  distribution_game: { module: distributionGame, bot: chooseDistributionAction, aiFamily: 'Social-Deduction & Coalition', impossibleSummary: 'Distribution-order Bayesian royalty inference.' },
};

export function getGameEntry(gameId) {
  return PLAYABLE_GAMES[gameId] || null;
}

export function chooseBotDecision(gameId, view, legalActions, rng, difficulty) {
  const entry = PLAYABLE_GAMES[gameId];
  if (!entry) throw new Error(`No bot for ${gameId}`);
  return entry.bot(view, legalActions, rng, difficulty);
}
