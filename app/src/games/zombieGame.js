import { createRng, shuffleWithRng } from '../core/rng.js';

export const zombieGame = {
  id: 'zombie_game',
  name: 'Zombie Game',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { rounds: 3 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const initialZombies = shuffleWithRng(players.map((p) => p.id), rng).slice(0, Math.min(2, players.length));
    const infected = {};
    const cures = {};
    const points = {};
    players.forEach((p) => {
      infected[p.id] = initialZombies.includes(p.id);
      cures[p.id] = 1;
      points[p.id] = 0;
    });
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      infected,
      initialZombies,
      cures,
      points,
      round: 1,
      totalRounds: config.rounds ?? 3,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const acts = state.players.filter((p) => p.id !== playerId).map((p) => ({ type: 'TOUCH', targetId: p.id }));
    if (state.cures[playerId] > 0 && state.infected[playerId]) {
      acts.push({ type: 'USE_CURE' });
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const infected = { ...state.infected };
    const cures = { ...state.cures };
    const points = { ...state.points };

    if (action.type === 'USE_CURE') {
      cures[playerId] -= 1;
      if (!state.initialZombies.includes(playerId)) infected[playerId] = false;
    } else if (action.type === 'TOUCH') {
      if (infected[playerId] && !infected[action.targetId]) {
        infected[action.targetId] = true;
      } else if (!infected[playerId] && infected[action.targetId]) {
        infected[playerId] = true;
      } else if (!infected[playerId] && !infected[action.targetId]) {
        points[playerId] += 1;
        points[action.targetId] += 1;
      }
    }

    const nextIdx = (state.turnIdx + 1) % state.players.length;
    const nextRound = nextIdx === 0 ? state.round + 1 : state.round;
    const finished = nextRound > state.totalRounds;
    return {
      nextState: {
        ...state,
        infected,
        cures,
        points,
        turnIdx: nextIdx,
        round: finished ? state.totalRounds : nextRound,
        turnPlayerId: finished ? null : state.players[nextIdx].id,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, { playerId, type: action.type, targetId: action.targetId || null }],
      },
      events: [{ type: action.type, playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    for (const p of state.players) {
      scores[p.id] = state.phase === 'finished' ? (state.infected[p.id] ? 0 : state.points[p.id]) : p.id === viewerId ? state.points[p.id] : '?';
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      myInfected: viewerId ? state.infected[viewerId] : false,
      myCures: viewerId ? state.cures[viewerId] : 0,
      scores,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.slice(-8),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const scores = Object.fromEntries(state.players.map((p) => [p.id, state.infected[p.id] ? 0 : state.points[p.id]]));
    const humans = state.players.filter((p) => !state.infected[p.id]);
    const pool = humans.length ? humans : state.players.filter((p) => state.initialZombies.includes(p.id));
    const best = Math.max(...pool.map((p) => scores[p.id]));
    const winners = pool.filter((p) => scores[p.id] === best).map((p) => p.id);
    return { winners, scores, isDraw: winners.length > 1 };
  },
};
