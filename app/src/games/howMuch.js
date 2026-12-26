import { createRng } from '../core/rng.js';

export const howMuchGame = {
  id: 'how_much',
  name: 'How Much?',
  minPlayers: 3,
  maxPlayers: 6,
  defaultConfig: { rounds: 5 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const rounds = config.rounds ?? 5;
    const targets = Array.from({ length: rounds }, () => 30 + Math.floor(rng() * 51)); // 30..80
    // Asymmetric seeded evaluator hint offsets (-13..+13) so hintRange midpoint NEVER leaks exact target!
    const hintOffsets = Array.from({ length: rounds }, () => Math.floor(rng() * 27) - 13);
    const scores = {};
    for (const p of players) scores[p.id] = 0;
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: rounds,
      targets, // SECRET!
      hintOffsets,
      bids: {},
      scores,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    return [25, 35, 45, 55, 65, 75].map((price) => ({ type: 'BID_PRICE', price }));
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const bids = { ...state.bids, [playerId]: action.price };
    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, bids, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: 'BID_SUBMITTED', playerId }],
      };
    }

    const target = state.targets[state.round - 1];
    const scores = { ...state.scores };
    let bestPid = null, bestBid = -1;
    for (const p of state.players) {
      const b = bids[p.id];
      if (b <= target && b > bestBid) { bestBid = b; bestPid = p.id; }
    }
    if (bestPid) scores[bestPid] += bestBid;

    const finished = state.round >= state.totalRounds;
    return {
      nextState: {
        ...state,
        scores,
        bids: {},
        round: finished ? state.totalRounds : state.round + 1,
        turnIdx: 0,
        turnPlayerId: finished ? null : state.players[0].id,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, { round: state.round, target, winnerId: bestPid, bestBid }],
      },
      events: [{ type: 'ROUND_RESOLVED', target, winnerId: bestPid }],
    };
  },

  getPlayerView(state, viewerId) {
    const target = state.targets[state.round - 1];
    const offset = state.hintOffsets?.[state.round - 1] ?? 0;
    const lo = Math.max(10, Math.min(target, target - 18 + offset));
    const hi = Math.min(105, Math.max(target, target + 18 + offset));
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      hintRange: [lo, hi],
      scores: { ...state.scores },
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.slice(-5),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    let best = -Infinity;
    for (const p of state.players) if (state.scores[p.id] > best) best = state.scores[p.id];
    const winners = state.players.filter((p) => state.scores[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.scores }, isDraw: winners.length > 1 };
  },
};
