import { createRng } from '../core/rng.js';
import { bestEquationValue } from '../core/mathEval.js';

export const expressionAuctionGame = {
  id: 'expression_auction',
  name: 'Expression Auction',
  minPlayers: 3,
  maxPlayers: 6,
  defaultConfig: { targetValue: 10 },

  createInitialState(players, seed, config = {}) {
    const cubes = {};
    const nums = {};
    const ops = {};
    for (const p of players) {
      cubes[p.id] = [1,2,3,4,5,6,7,8,9,10];
      nums[p.id] = [];
      ops[p.id] = [];
    }
    const lots = [
      { kind: 'num', val: 4 }, { kind: 'op', val: '+' }, { kind: 'num', val: 6 },
      { kind: 'num', val: 2 }, { kind: 'op', val: '*' }, { kind: 'num', val: 5 },
      { kind: 'op', val: '-' }, { kind: 'num', val: 8 }, { kind: 'num', val: 3 },
      { kind: 'op', val: '/' },
    ];
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      targetValue: config.targetValue ?? 10,
      lots,
      lotIdx: 0,
      cubes,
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
    return state.cubes[playerId].map((cube) => ({ type: 'BID_CUBE', cube }));
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const bids = { ...state.bids, [playerId]: action.cube };
    const cubes = { ...state.cubes, [playerId]: state.cubes[playerId].filter((c) => c !== action.cube) };
    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, bids, cubes, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: 'BID_CUBE', playerId }],
      };
    }

    // Highest UNIQUE bid wins lot!
    const freq = {};
    for (const v of Object.values(bids)) freq[v] = (freq[v] || 0) + 1;
    let winPid = null, bestBid = -1;
    for (const p of state.players) {
      const b = bids[p.id];
      if (freq[b] === 1 && b > bestBid) { bestBid = b; winPid = p.id; }
    }

    const nums = { ...state.nums };
    const ops = { ...state.ops };
    const lot = state.lots[state.lotIdx];
    if (winPid) {
      if (lot.kind === 'num') nums[winPid] = [...nums[winPid], lot.val];
      else ops[winPid] = [...ops[winPid], lot.val];
    }

    const nextLot = state.lotIdx + 1;
    const finished = nextLot >= state.lots.length || Object.values(cubes).some((c) => c.length === 0);
    return {
      nextState: {
        ...state,
        cubes,
        nums,
        ops,
        bids: {},
        lotIdx: nextLot,
        turnIdx: 0,
        turnPlayerId: finished ? null : state.players[0].id,
        phase: finished ? 'finished' : 'playing',
      },
      events: [{ type: 'LOT_RESOLVED', winnerId: winPid }],
    };
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    for (const p of state.players) {
      const eq = bestEquationValue(state.nums[p.id], state.ops[p.id], state.targetValue);
      scores[p.id] = Math.max(0, 20 - eq.dist);
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      targetValue: state.targetValue,
      currentLot: state.lots[state.lotIdx] || null,
      lotIdx: state.lotIdx,
      totalLots: state.lots.length,
      myCubes: viewerId ? state.cubes[viewerId] : [],
      nums: state.nums,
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
      const eq = bestEquationValue(state.nums[p.id], state.ops[p.id], state.targetValue);
      const s = Math.max(0, 20 - eq.dist);
      scores[p.id] = s;
      if (s > best) best = s;
    }
    const winners = state.players.filter((p) => scores[p.id] === best).map((p) => p.id);
    return { winners, scores, isDraw: winners.length > 1 };
  },
};
