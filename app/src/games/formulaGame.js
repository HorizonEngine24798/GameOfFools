import { createRng, shuffleWithRng } from '../core/rng.js';
import { bestEquationValue } from '../core/mathEval.js';

export const formulaGame = {
  id: 'formula_game',
  name: 'Formula Game',
  minPlayers: 3,
  maxPlayers: 6,
  defaultConfig: { target: 37, rounds: 5 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const numDeck = shuffleWithRng(Array.from({ length: 21 }, (_, i) => i), rng);
    const opDeck = shuffleWithRng(['+','+','+','-','-','-','*','*','*','/','/','/'], rng);
    const nums = {}, ops = {}, discardPool = [];
    for (const p of players) {
      nums[p.id] = [numDeck.pop()];
      ops[p.id] = [opDeck.pop()];
    }
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      target: config.target ?? 37,
      numDeck,
      opDeck,
      discardPool,
      nums,
      ops,
      round: 1,
      totalRounds: config.rounds ?? 5,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const acts = [];
    if (state.numDeck.length > 0) acts.push({ type: 'DRAW_NUM' });
    if (state.opDeck.length > 0) acts.push({ type: 'DRAW_OP' });
    for (let i = 0; i < state.discardPool.length; i++) {
      acts.push({ type: 'CLAIM_DISCARD', idx: i });
    }
    if (acts.length === 0) acts.push({ type: 'PASS' });
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const numDeck = state.numDeck.slice();
    const opDeck = state.opDeck.slice();
    const discardPool = state.discardPool.slice();
    const nums = { ...state.nums, [playerId]: state.nums[playerId].slice() };
    const ops = { ...state.ops, [playerId]: state.ops[playerId].slice() };

    if (action.type === 'DRAW_NUM') nums[playerId].push(numDeck.pop());
    else if (action.type === 'DRAW_OP') ops[playerId].push(opDeck.pop());
    else if (action.type === 'CLAIM_DISCARD') {
      const card = discardPool.splice(action.idx, 1)[0];
      if (typeof card === 'number') nums[playerId].push(card);
      else ops[playerId].push(card);
    }

    const nextIdx = (state.turnIdx + 1) % state.players.length;
    const nextRound = nextIdx === 0 ? state.round + 1 : state.round;
    const finished = nextRound > state.totalRounds;
    return {
      nextState: {
        ...state,
        numDeck,
        opDeck,
        discardPool,
        nums,
        ops,
        turnIdx: nextIdx,
        round: finished ? state.totalRounds : nextRound,
        turnPlayerId: finished ? null : state.players[nextIdx].id,
        phase: finished ? 'finished' : 'playing',
      },
      events: [{ type: action.type, playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    const nums = {};
    const ops = {};
    const handCounts = {};
    for (const p of state.players) {
      handCounts[p.id] = { nums: state.nums[p.id].length, ops: state.ops[p.id].length };
      if (state.phase === 'finished' || p.id === viewerId) {
        const eq = bestEquationValue(state.nums[p.id], state.ops[p.id], state.target);
        scores[p.id] = Math.max(0, 50 - eq.dist);
        nums[p.id] = state.nums[p.id].slice();
        ops[p.id] = state.ops[p.id].slice();
      } else {
        scores[p.id] = '?';
        nums[p.id] = null;
        ops[p.id] = null;
      }
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      target: state.target,
      round: state.round,
      totalRounds: state.totalRounds,
      numDeckRemaining: state.numDeck.length,
      opDeckRemaining: state.opDeck.length,
      discardPool: state.discardPool,
      nums,
      ops,
      handCounts,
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
      const eq = bestEquationValue(state.nums[p.id], state.ops[p.id], state.target);
      const s = Math.max(0, 50 - eq.dist);
      scores[p.id] = s;
      if (s > best) best = s;
    }
    const winners = state.players.filter((p) => scores[p.id] === best).map((p) => p.id);
    return { winners, scores, isDraw: winners.length > 1 };
  },
};
