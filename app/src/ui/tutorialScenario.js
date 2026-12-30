import { PLAYABLE_GAMES } from '../core/registry.js';
import { makePlayerMeta } from '../core/types.js';
import { findAllHaps } from '../games/gyulHap.js';

export const VIEWER = 'p1';

const FIRST_ACTION = {
  betting_black_and_white: ['LOCK_SETUP', 'MATCH_BET'],
  indian_poker: ['CALL'],
  indian_holdem: ['CALL'],
  double_sided_poker: ['SIDE', 'CALL'],
  seed_poker: ['KEEP', 'BET'],
  coop_holdem: ['CALL'],
  equation_hi_lo: ['DECLARE'],
  formula_game: ['DRAW_NUM'],
  laser_chess: ['ROTATE', 'MOVE'],
  sun_moon_star: ['BET'],
};

const TRACK = [
  [{ r: 0, c: -1, shape: 'RD' }, { r: 1, c: -1, shape: 'UR' }],
  [{ r: 0, c: 2, shape: 'DL' }, { r: 1, c: 2, shape: 'LU' }],
  [{ r: 1, c: 0, shape: 'LR' }, { r: 1, c: 1, shape: 'LR' }],
];

function quattroSwap(game, state, legal) {
  const view = game.getPlayerView(state, state.turnPlayerId);
  const original = view.visibleHands[state.turnPlayerId];
  return legal.find((move) => {
    if (move.type !== 'SWAP') return false;
    const hand = original.slice();
    hand[move.handIdx] = view.pool[move.poolIdx];
    return new Set(hand.map(({ color }) => color)).size === 4
      && new Set(hand.map(({ num }) => num)).size === 4;
  });
}

function choose(game, state, legal, moveNumber) {
  const seat = state.turnPlayerId;
  const own = seat === VIEWER;
  const kind = (type) => legal.find((action) => action.type === type);
  const exact = (type, key, value) => legal.find((action) => action.type === type && action[key] === value);

  switch (game.id) {
    case 'signal_ledger':
      return own ? legal.find(({ claim }) => claim !== state.values[0] && claim % 2 !== state.values[0] % 2)
        : kind('SCAN') || kind('CHALLENGE');
    case 'relay_grid':
      return legal.find(({ route, power }) => route === (['p1', 'p2'].includes(seat) ? 'North' :
        seat === 'p3' ? 'Central' : 'South') && power === (own ? 3 : 2));
    case 'black_and_white':
      return exact('PLAY_TILE', 'tile', own ? 4 : 7);
    case 'black_and_white_2':
      return exact('BID_POINTS', 'amount', own ? 12 : 22);
    case 'monorail':
      return { type: 'PLACE_TILES', tiles: TRACK[moveNumber] };
    case 'nine_mens_morris':
      return kind('REMOVE') || exact('PLACE', 'node', [0, 3, 1, 4, 2][moveNumber]);
    case 'quattro':
      return quattroSwap(game, state, legal) || kind('KEEP');
    case 'gyul_hap': {
      const valid = findAllHaps(state.cards).find((indices) => !state.foundHaps.includes(indices.join(',')));
      return valid ? { type: 'HAP', indices: valid } : kind('GYUL');
    }
    case 'same_picture_number_hunt':
      return exact(moveNumber === 0 ? 'FLIP_FIRST' : 'FLIP_SECOND', 'index', moveNumber);
    case 'memory_maze': {
      if (own) {
        const wall = legal.find((move) => !move.useDoubleChance
          && game.applyAction(state, seat, move).events.some((event) => event.hitWallEdge));
        if (wall) return wall;
      }
      return legal.find((move) => move.steps.length === 1);
    }
    case 'mystery_sign':
      return { type: 'QUERY', a: 2, b: 5 };
    case 'number_chess': {
      const battle = legal.find(({ to: [r, c] }) => state.board[r][c]);
      if (battle) return battle;
      const forward = own ? -1 : 1;
      return legal.find(({ from, to }) => to[0] - from[0] === 2 * forward && to[1] === 1)
        || legal.find(({ from, to }) => to[0] - from[0] === 2 * forward) || legal[0];
    }
    case 'hexagon':
      return kind('FINISH_MEMORIZE') || legal.find((pick) => pick.type === 'SUBMIT_LINE'
        && pick.indices.reduce((sum, cell) => sum + state.digits[cell], 0) === state.targetSum);
    case 'minus_auction':
      return kind(moveNumber === 0 ? 'PASS' : 'TAKE');
    case 'chain_auction':
      return exact('BID', 'amount', own ? 5 : 0);
    case 'expression_auction':
      return exact('BID_CUBE', 'cube', own ? 8 : 10);
    case 'five_five_game':
      return legal.find((action) => state.guests.filter((guest) => guest[action.trait]).length === 5) || legal[0];
    case 'how_much': {
      const target = state.targets[state.round - 1];
      if (seat === 'p2') return legal.find((action) => action.price > target) || legal.at(-1);
      if (own) return legal.findLast((action) => action.price <= target) || legal[0];
      return legal[0];
    }
    case 'doubt_yutnori':
      return kind('ROLL_DIE') || legal.find((action) => action.type === 'DECLARE' && action.val !== state.secretRoll)
        || kind('CALL_DOUBT');
    case 'equation_hi_lo':
      return seat === 'p3' ? kind('FOLD') : exact('DECLARE', 'mode', own ? 'HIGH' : 'LOW');
    case 'zombie_game':
      return own ? exact('TOUCH', 'targetId', state.initialZombies[0]) : legal[0];
    case 'abundance_and_famine':
      return exact('CHOOSE_FIELD', 'field', ['p2', 'p3', 'p4'].includes(seat) ? 'bread' : 'rice');
    case '1_2_3_game':
      return exact('PLAY_CARD', 'card', own ? 3 : 1);
    case 'scamming_horse_race': {
      if (!own) return legal[Number(seat.slice(1)) % legal.length];
      const { myClue } = game.getPlayerView(state, seat);
      const horse = myClue.match(/^Horse ([A-E])/)?.[1];
      return legal.find((move) => myClue.includes('Top 2') ? move.horse === horse : move.horse !== horse);
    }
    case 'open_pass':
      return kind(own && state.slots[seat].length ? 'PASS_CARD' : 'OPEN') || legal[0];
    case 'fruit_store':
      return legal.find((action) => action.fruit === (own || seat === 'p2' ? 'Apple' : 'Grape')
        && action.price === (own ? 2 : 3));
    case 'jury_game':
      return kind('NOMINATE_JURY') || exact('VOTE_VERDICT', 'vote', seat === 'p2' ? 'not_guilty' : 'guilty');
    case 'middle_race':
      return exact('MOVE_CARD', 'steps', own ? 3 : seat < 'p5' ? 1 : 5);
    case 'swords_and_shields': {
      const items = game.getPlayerView(state, seat).visibleHands[seat];
      return legal.find((move) => ['sword', 'dual_sword'].includes(items[move.hand])) || legal[0];
    }
    case 'miner_game':
      return kind(own && moveNumber === 0 ? 'DRAW' : 'BANK');
    case 'stormy_stock_market': {
      const tip = game.getPlayerView(state, seat).myInsiderTip;
      return (own && tip?.delta > 0 && exact('BUY', 'ticker', tip.ticker)) || kind(own ? 'BUY' : 'HOLD');
    }
    case 'virus_game': {
      const antibody = state.players.find((player) => state.roles[player.id] === 'antibody').id;
      return (own && exact('RESEARCH', 'targetId', antibody)) || kind('PASS');
    }
    case 'rules_race':
      return kind('ROLL_MOVE');
    case 'distribution_game':
      return legal.find((move) => move.kingGuess === state.kingId && move.queenGuess === state.queenId) || legal[0];
    default:
      return FIRST_ACTION[game.id]?.map(kind).find(Boolean) || legal[0];
  }
}

const finishOn = {
  signal_ledger: ['SIGNAL_RESOLVED'],
  relay_grid: ['RELAY_RESOLVED'],
  gyul_hap: ['HAP'],
  same_picture_number_hunt: ['MATCH', 'MISS'],
  mystery_sign: ['HINT'],
  number_chess: ['BATTLE'],
  minus_auction: ['TAKE'],
  five_five_game: ['SPLIT_RESULT'],
  doubt_yutnori: ['TURN_END'],
  jury_game: ['VERDICT'],
  swords_and_shields: ['COMBAT'],
  rules_race: ['ROLL_MOVE'],
};

function isComplete(gameId, first, before, after, actor, action, events, yourMoves) {
  if (finishOn[gameId]?.some((type) => events.some((event) => event.type === type))) return true;
  switch (gameId) {
    case 'miner_game': return actor === VIEWER && action.type === 'BANK';
    case 'memory_maze': return Boolean(after.history.at(-1)?.hitWallEdge);
    case 'laser_chess': return actor === VIEWER;
    case 'number_chess': return Boolean(after.lastBattle);
    case 'monorail': return false; // Show the finished loop, including the last connecting tiles.
    case 'nine_mens_morris': return action.type === 'REMOVE';
    case 'hexagon': return action.type === 'SUBMIT_LINE';
    case 'zombie_game': return actor === VIEWER && !before.myInfected && after.myInfected;
    case 'open_pass': return actor === VIEWER && action.type === 'PASS_CARD';
    case 'strategy_yutnori': return actor === VIEWER && action.type === 'MOVE_PIECE';
    case 'virus_game': return after.cureProgress > before.cureProgress;
    default:
      return ['round', 'lotIdx'].some((key) => Number.isFinite(first[key]) && after[key] > first[key])
        || (yourMoves >= 2 && after.turnPlayerId === VIEWER);
  }
}

function snapshot(game, state) {
  const view = structuredClone(game.getPlayerView(state, VIEWER));
  return {
    view,
    legal: state.turnPlayerId ? structuredClone(game.getLegalActions(state, VIEWER)) : [],
    scores: view.scores || view.chips || {},
  };
}

export function buildExample(gameId) {
  const { module: game } = PLAYABLE_GAMES[gameId];
  const players = Array.from({ length: game.minPlayers }, (_, index) =>
    makePlayerMeta(index, index === 0 ? 'You' : game.minPlayers === 2 ? 'Opponent' : `Player ${index + 1}`, index !== 0, 'easy'));
  const config = { starterId: VIEWER };
  let seed = 4242;
  let state = game.createInitialState(players, seed, config);
  // Choose a reproducible opening in which the learner acts first.
  const seedFits = () => state.turnPlayerId === VIEWER
    && (gameId !== 'virus_game' || state.roles[VIEWER] === 'researcher')
    && (gameId !== 'miner_game' || state.bag.at(-1).type !== 'bomb')
    && (gameId !== 'stormy_stock_market' || game.getPlayerView(state, VIEWER).myInsiderTip.delta > 0)
    && (gameId !== 'zombie_game' || !state.infected[VIEWER])
    && (gameId !== 'quattro' || quattroSwap(game, state, game.getLegalActions(state, VIEWER)))
    && (gameId !== 'distribution_game' || ![state.kingId, state.queenId].includes(VIEWER));
  while (!seedFits() && seed < 4306) state = game.createInitialState(players, ++seed, config);

  const initial = snapshot(game, state);
  const frames = [initial];
  const transcript = [];
  let otherTurns = 0;
  let yourMoves = 0;
  let complete = false;
  for (let played = 0; played < 36 && !game.isTerminal(state); played++) {
    const actor = state.turnPlayerId;
    const legal = game.getLegalActions(state, actor);
    if (!legal.length) break;
    const action = choose(game, state, legal, played);
    if (!action) throw new Error(`Missing tutorial action for ${gameId} on move ${played + 1}.`);

    const before = frames.at(-1);
    const { nextState, events } = game.applyAction(state, actor, action);
    const next = snapshot(game, nextState);
    let reveal = events.some(({ type }) => type === 'ROUND_WIN')
      ? gameId === 'seed_poker' ? { cards: state.cards, seeds: state.seeds }
        : gameId === 'coop_holdem' ? { hole: state.hole, community: state.community } : null
      : null;
    if (gameId === 'equation_hi_lo' && events.some(({ type }) => type === 'SHOWDOWN')) {
      reveal = { pot: state.pot + (action.bet ?? 0), highHand: [state.hidden[VIEWER], ...state.open[VIEWER]] };
    }
    transcript.push({ actor, action, events, reveal });
    if (actor === VIEWER) yourMoves++;
    else otherTurns++;
    complete = game.isTerminal(nextState) || isComplete(gameId, initial.view, before.view, next.view, actor, action, events, yourMoves);

    if (actor === VIEWER || complete || nextState.turnPlayerId === VIEWER) {
      frames.push({
        ...next, actor, action: actor === VIEWER ? action : null, resolved: complete, otherTurns,
      });
      otherTurns = 0;
    }
    state = nextState;
    if (complete) break;
  }

  if (!complete) throw new Error(`The tutorial for ${gameId} never resolved.`);
  return { gameId, seed, config, frames, transcript };
}
