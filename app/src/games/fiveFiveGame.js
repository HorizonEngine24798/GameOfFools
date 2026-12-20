import { createRng } from '../core/rng.js';

const TRAITS = ['glasses', 'coffee', 'night_owl', 'cats', 'music', 'sports', 'travel', 'cooking'];

export const fiveFiveGame = {
  id: 'five_five_game',
  name: '5:5 Game',
  minPlayers: 3,
  maxPlayers: 6,
  defaultConfig: { rounds: 5, guestCount: 10 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const guests = Array.from({ length: config.guestCount ?? 10 }, (_, i) => {
      const obj = { id: i };
      for (const t of TRAITS) obj[t] = rng() < 0.5;
      return obj;
    });
    const scores = {};
    for (const p of players) scores[p.id] = 0;

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      guests, // SECRET!
      round: 1,
      totalRounds: config.rounds ?? 5,
      scores,
      usedPredicates: [],
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const acts = [];
    for (const t of TRAITS) {
      if (!state.usedPredicates.includes(`HAS:${t}`)) acts.push({ type: 'ASK', mode: 'HAS', trait: t });
    }
    if (acts.length === 0) acts.push({ type: 'ASK', mode: 'HAS', trait: TRAITS[0] });
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const yesCount = state.guests.filter((g) => g[action.trait]).length;
    const isExact55 = yesCount === 5;
    const scores = { ...state.scores, [playerId]: state.scores[playerId] + (isExact55 ? 1 : 0) };
    const nextIdx = (state.turnIdx + 1) % state.players.length;
    const nextRound = nextIdx === 0 ? state.round + 1 : state.round;
    const finished = nextRound > state.totalRounds;

    return {
      nextState: {
        ...state,
        scores,
        usedPredicates: [...state.usedPredicates, `${action.mode}:${action.trait}`],
        turnIdx: nextIdx,
        round: finished ? state.totalRounds : nextRound,
        turnPlayerId: finished ? null : state.players[nextIdx].id,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, { playerId, trait: action.trait, isExact55 }],
      },
      events: [{ type: 'SPLIT_RESULT', playerId, isExact55 }],
    };
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      scores: { ...state.scores },
      usedPredicates: state.usedPredicates,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.slice(-8),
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
