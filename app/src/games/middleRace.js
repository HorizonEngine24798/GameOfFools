import { createRng } from '../core/rng.js';

function medianScores(state) {
  const ordered = state.players.map((p) => state.pos[p.id]).sort((a, b) => a - b);
  const middle = ordered[Math.floor(ordered.length / 2)];
  return Object.fromEntries(state.players.map((p) => {
    const distance = Math.abs(state.pos[p.id] - middle);
    return [p.id, distance === 0 ? 0 : -distance];
  }));
}

export const middleRaceGame = {
  id: 'middle_race',
  name: 'Middle Race',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { trackLen: 24, rounds: 6 },

  createInitialState(players, seed, config = {}) {
    const pos = {};
    for (const p of players) pos[p.id] = 0;
    return {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      pos,
      trackLen: config.trackLen ?? 24,
      round: 1,
      totalRounds: config.rounds ?? 6,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    return [
      { type: 'MOVE_CARD', steps: 1 },
      { type: 'MOVE_CARD', steps: 3 },
      { type: 'MOVE_CARD', steps: 5 },
    ];
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const pos = { ...state.pos, [playerId]: Math.min(state.trackLen, state.pos[playerId] + action.steps) };
    const nextIdx = (state.turnIdx + 1) % state.players.length;
    const nextRound = nextIdx === 0 ? state.round + 1 : state.round;
    const finished = nextRound > state.totalRounds;
    return {
      nextState: {
        ...state,
        pos,
        turnIdx: nextIdx,
        round: finished ? state.totalRounds : nextRound,
        turnPlayerId: finished ? null : state.players[nextIdx].id,
        phase: finished ? 'finished' : 'playing',
      },
      events: [{ type: 'MOVED', playerId, steps: action.steps }],
    };
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      pos: { ...state.pos },
      scores: medianScores(state),
      trackLen: state.trackLen,
      round: state.round,
      totalRounds: state.totalRounds,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const sorted = state.players.slice().sort((a, b) => state.pos[a.id] - state.pos[b.id]);
    const midIdx = Math.floor(sorted.length / 2);
    const midVal = state.pos[sorted[midIdx].id];
    const winners = sorted.filter((p) => state.pos[p.id] === midVal).map((p) => p.id);
    return { winners, scores: medianScores(state), isDraw: winners.length > 1, reason: `Exact middle position (${midVal}) wins!` };
  },
};
