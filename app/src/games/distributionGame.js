import { createRng, shuffleWithRng } from '../core/rng.js';

export const distributionGame = {
  id: 'distribution_game',
  name: 'Distribution Game',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { prizePool: 20 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const ids = shuffleWithRng(players.map((p) => p.id), rng);
    const kingId = ids[0];
    const queenId = ids[1];
    const order = shuffleWithRng(players.map((p) => p.id), rng);
    const shares = {};
    let rem = config.prizePool ?? 20;
    order.forEach((id, i) => {
      const amt = i === 0 ? 5 : Math.min(rem, Math.max(1, Math.floor(rem / (order.length - i))));
      shares[id] = amt;
      rem = Math.max(0, rem - amt);
    });

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      kingId, // SECRET!
      queenId, // SECRET!
      order,
      shares,
      votes: {},
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
      winners: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const others = state.players.filter((p) => p.id !== playerId);
    const acts = [];
    for (let i = 0; i < others.length; i++) {
      for (let j = 0; j < others.length; j++) {
        if (i === j) continue;
        acts.push({ type: 'VOTE_ROYALTY', kingGuess: others[i].id, queenGuess: others[j].id });
      }
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const votes = { ...state.votes, [playerId]: action };
    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, votes, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: 'VOTE_CAST', playerId }],
      };
    }

    // >50% guess correctly -> regular players win; <=50% -> King & Queen win!
    let correct = 0;
    const regCount = state.players.length - 2;
    for (const p of state.players) {
      if (p.id === state.kingId || p.id === state.queenId) continue;
      const v = votes[p.id];
      if (v.kingGuess === state.kingId || v.queenGuess === state.queenId) correct++;
    }
    const citizensWin = correct > regCount / 2;
    const winners = citizensWin
      ? state.players.filter((p) => p.id !== state.kingId && p.id !== state.queenId).map((p) => p.id)
      : [state.kingId, state.queenId];

    return {
      nextState: {
        ...state,
        votes,
        winners,
        turnPlayerId: null,
        phase: 'finished',
      },
      events: [{ type: 'GAME_OVER', citizensWin }],
    };
  },

  getPlayerView(state, viewerId) {
    const isRoyal = viewerId === state.kingId || viewerId === state.queenId;
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      order: state.order,
      shares: state.shares,
      scores: state.phase === 'finished' ? this.getResults(state).scores : state.shares,
      knownRoyals: state.phase === 'finished' || isRoyal ? { kingId: state.kingId, queenId: state.queenId } : null,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const scores = Object.fromEntries(state.players.map((p) => [p.id, state.winners.includes(p.id) ? 1 : 0]));
    return { winners: state.winners, scores, isDraw: state.winners.length > 1, shares: { ...state.shares } };
  },
};
