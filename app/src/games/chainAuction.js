import { createRng } from '../core/rng.js';
import { bestEquationValue } from '../core/mathEval.js';

export const chainAuctionGame = {
  id: 'chain_auction',
  name: 'Chain Auction',
  minPlayers: 3,
  maxPlayers: 6,
  defaultConfig: { startingCoins: 20, rounds: 4 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const coins = {};
    const secretNums = {};
    const nums = {};
    const ops = {};
    for (const p of players) {
      coins[p.id] = config.startingCoins ?? 20;
      const sn = 1 + Math.floor(rng() * 9);
      secretNums[p.id] = sn;
      nums[p.id] = [sn];
      ops[p.id] = ['+'];
    }
    const lots = [
      { kind: 'num', val: 5 },
      { kind: 'op', val: '*' },
      { kind: 'num', val: 3 },
      { kind: 'op', val: '-' },
    ];
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: config.rounds ?? 4,
      lots,
      coins,
      secretNums,
      nums,
      ops,
      bids: {},
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const c = state.coins[playerId];
    return [0, 1, 3, 5, 8].filter((b) => b <= c).map((amount) => ({ type: 'BID', amount }));
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const bids = { ...state.bids, [playerId]: action.amount };
    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, bids, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: 'BID', playerId, amount: action.amount }],
      };
    }

    // Resolve round: highest bidder wins lot
    let bestPid = state.players[0].id;
    let bestBid = -1;
    for (const p of state.players) {
      if (bids[p.id] > bestBid) { bestBid = bids[p.id]; bestPid = p.id; }
    }
    const coins = { ...state.coins, [bestPid]: state.coins[bestPid] - bestBid };
    const lot = state.lots[state.round - 1];
    const nums = { ...state.nums, [bestPid]: state.nums[bestPid].slice() };
    const ops = { ...state.ops, [bestPid]: state.ops[bestPid].slice() };
    if (lot.kind === 'num') nums[bestPid].push(lot.val);
    else ops[bestPid].push(lot.val);

    const finished = state.round >= state.totalRounds;
    return {
      nextState: {
        ...state,
        coins,
        nums,
        ops,
        bids: {},
        round: finished ? state.totalRounds : state.round + 1,
        turnIdx: 0,
        turnPlayerId: finished ? null : state.players[0].id,
        phase: finished ? 'finished' : 'playing',
      },
      events: [{ type: 'LOT_WON', winnerId: bestPid, lot }],
    };
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    for (const p of state.players) {
      if (state.phase === 'finished' || p.id === viewerId) {
        const eq = bestEquationValue(state.nums[p.id], state.ops[p.id], 10);
        scores[p.id] = Math.max(0, 20 - eq.dist) + state.coins[p.id] * 2;
      } else {
        scores[p.id] = `${state.coins[p.id] * 2}+?`;
      }
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      currentLot: state.lots[state.round - 1],
      coins: { ...state.coins },
      nums: Object.fromEntries(state.players.map((p) => [p.id, p.id === viewerId || state.phase === 'finished' ? state.nums[p.id] : state.nums[p.id].slice(1)])),
      hasSecretNum: true,
      ops: state.ops,
      scores,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const scores = {};
    let best = -Infinity;
    for (const p of state.players) {
      const eq = bestEquationValue(state.nums[p.id], state.ops[p.id], 10);
      const s = Math.max(0, 20 - eq.dist) + state.coins[p.id] * 2;
      scores[p.id] = s;
      if (s > best) best = s;
    }
    const winners = state.players.filter((p) => scores[p.id] === best).map((p) => p.id);
    return { winners, scores, isDraw: winners.length > 1 };
  },
};
