/**
 * Node.js JSON-RPC Stdio Bridge for Autonomous AI Tournaments (`tournament/`).
 *
 * STRICT HUMAN / AI SEPARATION:
 *   - Does NOT import `app/src/core/registry.js` or any `app/src/ai/bots/*.js` solver modules.
 *     The 4-tier solvers exist strictly for human play & benchmarks in `app/`.
 *   - Excludes the 10 pure memory / math / speed-pattern performance games from AI tournaments
 *     (kept 100% intact in `app/` for human play).
 *   - Wraps `dealer_booth` games in an order-independent per-round submission queue so LLM
 *     contestants can physically enter `dealer_room` in ANY order during 30-min round windows.
 */

import readline from 'node:readline';
import { RULES_DOCS } from '../app/src/data/rulesDocs.js';

// 1v1 Deception / Wagering / Psychological Duels (High Priority)
import { blackAndWhiteGame } from '../app/src/games/blackAndWhite.js';
import { blackAndWhite2Game } from '../app/src/games/blackAndWhite2.js';
import { bettingBlackAndWhiteGame } from '../app/src/games/bettingBlackAndWhite.js';
import { indianPokerGame } from '../app/src/games/indianPoker.js';
import { indianHoldemGame } from '../app/src/games/indianHoldem.js';
import { doubleSidedPokerGame } from '../app/src/games/doubleSidedPoker.js';
import { bettingRpsGame } from '../app/src/games/bettingRps.js';
import { sunMoonStarGame } from '../app/src/games/sunMoonStar.js';

// 1v1 Hidden-Info Tactical Hybrids (Medium Priority)
import { numberChessGame } from '../app/src/games/numberChess.js';
import { quattroGame } from '../app/src/games/quattro.js';

// 1v1 Perfect-Info Deterministic Strategy Board Games (Deprioritized Fallback Only)
import { twelveChessGame } from '../app/src/games/twelveChess.js';
import { monorailGame } from '../app/src/games/monorail.js';
import { strategyYutnoriGame } from '../app/src/games/strategyYutnori.js';
import { laserChessGame } from '../app/src/games/laserChess.js';
import { nineMensMorrisGame } from '../app/src/games/nineMensMorris.js';

// Multiplayer Deception, Coalition, Wagering, Auction & Social-Deduction Games
import { minusAuctionGame } from '../app/src/games/minusAuction.js';
import { fiveFiveGame } from '../app/src/games/fiveFiveGame.js';
import { seedPokerGame } from '../app/src/games/seedPoker.js';
import { coopHoldemGame } from '../app/src/games/coopHoldem.js';
import { howMuchGame } from '../app/src/games/howMuch.js';
import { doubtYutnoriGame } from '../app/src/games/doubtYutnori.js';
import { foodChainGame } from '../app/src/games/foodChainGame.js';
import { zombieGame } from '../app/src/games/zombieGame.js';
import { oneTwoThreeGame } from '../app/src/games/oneTwoThreeGame.js';
import { abundanceAndFamineGame } from '../app/src/games/abundanceAndFamine.js';
import { scammingHorseRaceGame } from '../app/src/games/scammingHorseRace.js';
import { fruitStoreGame } from '../app/src/games/fruitStore.js';
import { juryGame } from '../app/src/games/juryGame.js';
import { middleRaceGame } from '../app/src/games/middleRace.js';
import { swordsAndShieldsGame } from '../app/src/games/swordsAndShields.js';
import { minerGame } from '../app/src/games/minerGame.js';
import { stormyStockMarketGame } from '../app/src/games/stormyStockMarket.js';
import { virusGame } from '../app/src/games/virusGame.js';
import { rulesRaceGame } from '../app/src/games/rulesRace.js';
import { distributionGame } from '../app/src/games/distributionGame.js';
import { MatchAdvantages } from '../app/src/core/matchAdvantages.js';

// Note: Pure memory/math performance games (memory_maze, same_picture_number_hunt, hexagon,
// gyul_hap, mystery_sign, equation_hi_lo, formula_game, expression_auction, chain_auction, open_pass)
// are intentionally excluded from the AI tournament bridge.

const AGENT_GAME_MODULES = Object.fromEntries(
  [
    blackAndWhiteGame,
    blackAndWhite2Game,
    bettingBlackAndWhiteGame,
    indianPokerGame,
    indianHoldemGame,
    doubleSidedPokerGame,
    bettingRpsGame,
    sunMoonStarGame,
    numberChessGame,
    quattroGame,
    twelveChessGame,
    monorailGame,
    strategyYutnoriGame,
    laserChessGame,
    nineMensMorrisGame,
    minusAuctionGame,
    fiveFiveGame,
    seedPokerGame,
    coopHoldemGame,
    howMuchGame,
    doubtYutnoriGame,
    foodChainGame,
    zombieGame,
    oneTwoThreeGame,
    abundanceAndFamineGame,
    scammingHorseRaceGame,
    fruitStoreGame,
    juryGame,
    middleRaceGame,
    swordsAndShieldsGame,
    minerGame,
    stormyStockMarketGame,
    virusGame,
    rulesRaceGame,
    distributionGame,
  ].map((mod) => [mod.id, mod])
);

function applyReplayAdvantage(gameId, state, beneficiary) {
  const opponent = state.players.find(p => p.id !== beneficiary).id;
  switch (gameId) {
    case 'black_and_white':
      state.starterId = state.turnPlayerId = opponent;
      break;
    case 'black_and_white_2':
      state.points[beneficiary] += 2;
      break;
    case 'betting_black_and_white':
      state.wonChips[beneficiary] += 1;
      break;
    case 'indian_poker':
    case 'indian_holdem':
    case 'double_sided_poker':
    case 'sun_moon_star':
      state.chips[beneficiary] += 1;
      break;
    case 'betting_rps':
      state.starterIdx = state.players.findIndex(p => p.id === beneficiary);
      state.turnPlayerId = beneficiary;
      break;
    case 'number_chess':
    case 'laser_chess':
    case 'nine_mens_morris':
      state.turnPlayerId = beneficiary;
      break;
    case 'quattro':
      return { beneficiary, openingCard: { ...state.hands[opponent][0] } };
    case 'twelve_chess':
      state.reserves[beneficiary].push('man');
      state.reserveUids[beneficiary].push('sudden-death-man');
      break;
    case 'strategy_yutnori':
      state.pieces[beneficiary][0] = 1;
      break;
    default:
      throw new Error(`No replay advantage for ${gameId}`);
  }
  return null;
}

const sessions = new Map();
let nextSessionId = 1;

const STARTING_BONUS_FIELDS = {
  stormy_stock_market: 'cash',
  coop_holdem: 'chips',
  doubt_yutnori: 'pos',
  seed_poker: 'chips',
  scamming_horse_race: 'chips',
  indian_holdem: 'chips',
  double_sided_poker: 'chips',
  betting_rps: 'chips',
  betting_black_and_white: 'wonChips',
};

function applyStartingBonuses(gameId, state, recipients) {
  const field = STARTING_BONUS_FIELDS[gameId];
  const resources = field && state[field];
  if (!Array.isArray(recipients) || new Set(recipients).size !== recipients.length ||
      !resources || recipients.some(id => !Object.hasOwn(resources, id))) {
    throw new Error(`Invalid starting bonus for ${gameId}`);
  }
  for (const id of recipients) resources[id] += 1;
}

function activeRoundPlayerIds(state) {
  return (state.players || [])
    .map((p) => p.id)
    .filter((pid) => !state.alive || state.alive[pid] !== false);
}

function legalFor(sess, playerId) {
  const { module: mod, state, venueMode, boothQueue } = sess;
  if (venueMode !== 'dealer_booth') return mod.getLegalActions(state, playerId);
  if (mod.isTerminal(state) || boothQueue.has(playerId) || !activeRoundPlayerIds(state).includes(playerId)) return [];
  return mod.getLegalActions({ ...state, turnPlayerId: playerId }, playerId);
}

function matchResults(sess) {
  if (!sess.module.isTerminal(sess.state)) return null;
  const result = sess.module.getResults(sess.state);
  return sess.shop ? sess.shop.resolve(result) : result;
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

function reply(id, result = null, error = null) {
  process.stdout.write(JSON.stringify({ id, result, error }) + '\n');
}

rl.on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    reply(null, null, 'Invalid JSON');
    return;
  }

  const { id, method, params = {} } = req;
  try {
    if (method === 'list_games') {
      const list = Object.values(AGENT_GAME_MODULES).map((mod) => ({
        id: mod.id,
        name: mod.name,
        minPlayers: mod.minPlayers,
        maxPlayers: mod.maxPlayers,
        rules: RULES_DOCS[mod.id] || null,
      }));
      reply(id, list);
      return;
    }

    if (method === 'create_match') {
      const { gameId, players, seed, config = {}, venueMode = 'seated_table', replayAdvantageFor,
        startingBonusRecipients, mainMatchAdvantages = false } = params;
      const mod = AGENT_GAME_MODULES[gameId];
      if (!mod) throw new Error(`Unknown or excluded AI tournament gameId: ${gameId}`);
      const sid = `m_${nextSessionId++}`;
      const state = mod.createInitialState(players, seed, config);
      if (startingBonusRecipients !== undefined) {
        applyStartingBonuses(gameId, state, startingBonusRecipients);
      }
      sessions.set(sid, {
        gameId,
        module: mod,
        state,
        replayClue: replayAdvantageFor ? applyReplayAdvantage(gameId, state, replayAdvantageFor) : null,
        venueMode,
        boothQueue: new Map(),
        shop: mainMatchAdvantages ? new MatchAdvantages() : null,
      });
      reply(id, {
        sessionId: sid,
        terminal: mod.isTerminal(state),
        turnPlayerId: state.turnPlayerId,
        round: state.round ?? 1,
      });
      return;
    }

    const sess = sessions.get(params.sessionId);
    if (!sess) throw new Error(`Unknown sessionId: ${params.sessionId}`);
    const { module: mod, state } = sess;

    if (method === 'get_turn_info') {
      let nextTurn = state.turnPlayerId;
      if (sess.venueMode === 'dealer_booth' && !mod.isTerminal(state)) {
        const pending = activeRoundPlayerIds(state).filter((pid) => !sess.boothQueue.has(pid));
        nextTurn = pending[0] ?? state.turnPlayerId;
      }
      reply(id, {
        terminal: mod.isTerminal(state),
        turnPlayerId: nextTurn,
        round: state.round ?? 1,
        totalRounds: state.totalRounds ?? state.rounds ?? null,
        results: matchResults(sess),
      });
      return;
    }

    if (method === 'get_player_context') {
      const { playerId } = params;
      const view = mod.getPlayerView(state, playerId);
      if (sess.replayClue?.beneficiary === playerId) {
        view.suddenDeathOpeningCard = sess.replayClue.openingCard;
      }
      const legalActions = legalFor(sess, playerId);
      if (sess.venueMode === 'dealer_booth' && !mod.isTerminal(state) && !sess.boothQueue.has(playerId) &&
          activeRoundPlayerIds(state).includes(playerId)) view.submittedPlayers = Array.from(sess.boothQueue.keys());
      const receipts = sess.shop?.receiptsFor(playerId);
      if (receipts?.length) view.myMainMatchAdvantages = receipts;
      reply(id, {
        view,
        legalActions,
        ...(sess.shop && { advantageOffers: legalActions.length ? sess.shop.offers(state, playerId) : [] }),
        terminal: mod.isTerminal(state),
        turnPlayerId: state.turnPlayerId,
      });
      return;
    }

    if (method === 'purchase_advantage') {
      const { playerId, advantageId, spendablePieces } = params;
      if (!sess.shop || !legalFor(sess, playerId).length) throw new Error('No purchase is available on this turn.');
      const { nextState, receipt } = sess.shop.purchase(state, playerId, advantageId, spendablePieces);
      sess.state = nextState;
      reply(id, { receipt });
      return;
    }

    if (method === 'apply_action') {
      const { playerId, action } = params;
      if (sess.venueMode === 'dealer_booth') {
        if (mod.isTerminal(state) || sess.boothQueue.has(playerId)) {
          throw new Error(`${playerId} already submitted in Dealer Room this round`);
        }
        sess.boothQueue.set(playerId, action);
        const needed = activeRoundPlayerIds(state);
        const remaining = needed.filter((pid) => !sess.boothQueue.has(pid));
        if (remaining.length > 0) {
          reply(id, {
            events: [{ type: 'BOOTH_SUBMITTED', playerId }],
            terminal: false,
            turnPlayerId: remaining[0],
            round: state.round ?? 1,
            results: null,
          });
          return;
        }

        // All active players have locked their Dealer Room move: flush the round!
        let curState = state;
        const roundEvents = [];
        const startRound = curState.round ?? 1;
        let guard = 0;
        while (!mod.isTerminal(curState) && (curState.round ?? 1) === startRound && guard++ < needed.length + 2) {
          const tp = curState.turnPlayerId;
          if (!tp || !sess.boothQueue.has(tp)) break;
          const step = mod.applyAction(curState, tp, sess.boothQueue.get(tp));
          curState = step.nextState;
          if (Array.isArray(step.events)) roundEvents.push(...step.events);
        }
        sess.state = curState;
        sess.boothQueue.clear();
        reply(id, {
          events: roundEvents,
          terminal: mod.isTerminal(curState),
          turnPlayerId: curState.turnPlayerId,
          round: curState.round ?? 1,
          results: matchResults(sess),
        });
        return;
      }

      const { nextState, events } = mod.applyAction(state, playerId, action);
      sess.state = nextState;
      reply(id, {
        events,
        terminal: mod.isTerminal(nextState),
        turnPlayerId: nextState.turnPlayerId,
        round: nextState.round ?? 1,
        results: matchResults(sess),
      });
      return;
    }

    if (method === 'destroy_match') {
      sessions.delete(params.sessionId);
      reply(id, { ok: true });
      return;
    }

    throw new Error(`Unknown method: ${method}`);
  } catch (err) {
    reply(id, null, String(err?.message || err));
  }
});
