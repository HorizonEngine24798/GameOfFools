import { renderBlackAndWhiteBoard } from './blackAndWhiteBoard.js';
import { renderTwelveChessBoard } from './twelveChessBoard.js';
import { renderMonorailBoard } from './monorailBoard.js';
import { renderMemoryMazeBoard } from './memoryMazeBoard.js';
import { renderBettingRpsBoard } from './bettingRpsBoard.js';
import { renderGyulHapBoard } from './gyulHapBoard.js';
import { renderLaserChessBoard } from './laserChessBoard.js';
import { renderNumberChessBoard } from './numberChessBoard.js';
import { renderNineMensMorrisBoard } from './nineMensMorrisBoard.js';
import { renderYutnoriBoard } from './yutnoriBoard.js';
import { renderPokerTableBoard } from './pokerTableBoard.js';
import { renderPointAndScheduleBoard } from './pointAndScheduleBoards.js';
import { renderAuctionHouseBoard } from './auctionHouseBoards.js';
import { renderMemoryGridBoard } from './memoryGridBoards.js';
import { renderDeductionMachineBoard } from './deductionMachineBoards.js';
import { renderEcosystemAndFieldBoard } from './ecosystemAndFieldBoards.js';
import { renderMarketAndRaceBoard } from './marketAndRaceBoards.js';
import { renderCardExpressionBoard } from './cardExpressionBoards.js';
import { renderSocialRingAndTeamBoard } from './socialRingAndTeamBoards.js';
import { renderRelayGridBoard, renderSignalLedgerBoard } from './originalGamesBoards.js';

/**
 * Unified 2D Visual Board Renderer Registry for playable games.
 */
export const BOARD_RENDERERS = {
  signal_ledger: renderSignalLedgerBoard,
  relay_grid: renderRelayGridBoard,
  // 1v1 Spatial, Grid, Graph & Tactical Boards
  black_and_white: renderBlackAndWhiteBoard,
  twelve_chess: renderTwelveChessBoard,
  monorail: renderMonorailBoard,
  memory_maze: renderMemoryMazeBoard,
  betting_rps: renderBettingRpsBoard,
  gyul_hap: renderGyulHapBoard,
  laser_chess: renderLaserChessBoard,
  number_chess: renderNumberChessBoard,
  nine_mens_morris: renderNineMensMorrisBoard,
  strategy_yutnori: renderYutnoriBoard,
  doubt_yutnori: renderYutnoriBoard,

  // 2D Stadium Poker & Wagering Table (All Seats Visible)
  indian_poker: renderPokerTableBoard,
  indian_holdem: renderPokerTableBoard,
  double_sided_poker: renderPokerTableBoard,
  seed_poker: renderPokerTableBoard,
  coop_holdem: renderPokerTableBoard,
  equation_hi_lo: renderPokerTableBoard,
  sun_moon_star: renderPokerTableBoard,

  // Point Dials, Schedules & 4-Color Combinatorics
  black_and_white_2: renderPointAndScheduleBoard,
  betting_black_and_white: renderPointAndScheduleBoard,
  quattro: renderPointAndScheduleBoard,

  // Auction Podiums & Math Lot Houses
  minus_auction: renderAuctionHouseBoard,
  chain_auction: renderAuctionHouseBoard,
  expression_auction: renderAuctionHouseBoard,
  how_much: renderAuctionHouseBoard,
  formula_game: renderAuctionHouseBoard,

  // Memory Honeycombs & Flip Grids
  hexagon: renderMemoryGridBoard,
  same_picture_number_hunt: renderMemoryGridBoard,

  // Formula & Predicate Deduction Machines
  mystery_sign: renderDeductionMachineBoard,
  five_five_game: renderDeductionMachineBoard,

  // Ecosystems, Quarantine, Harvest Fields & Mines
  food_chain_game: renderEcosystemAndFieldBoard,
  zombie_game: renderEcosystemAndFieldBoard,
  abundance_and_famine: renderEcosystemAndFieldBoard,
  miner_game: renderEcosystemAndFieldBoard,

  // Markets, Stock Tickers & Multi-Lane Race Tracks
  fruit_store: renderMarketAndRaceBoard,
  stormy_stock_market: renderMarketAndRaceBoard,
  scamming_horse_race: renderMarketAndRaceBoard,
  middle_race: renderMarketAndRaceBoard,
  rules_race: renderMarketAndRaceBoard,

  // Card Duels & 10-Slot PEMDAS Expression Builders
  '1_2_3_game': renderCardExpressionBoard,
  open_pass: renderCardExpressionBoard,

  // Circular Seating Rings, Royal Orders & Facing Team Columns
  swords_and_shields: renderSocialRingAndTeamBoard,
  distribution_game: renderSocialRingAndTeamBoard,
  virus_game: renderSocialRingAndTeamBoard,
  jury_game: renderSocialRingAndTeamBoard,
};
