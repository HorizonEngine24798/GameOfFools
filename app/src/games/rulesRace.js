import { createRng } from '../core/rng.js';

const ZONES = ['Blue', 'Yellow', 'Red', 'Green', 'Purple', 'Office', 'Prison'];

export const rulesRaceGame = {
  id: 'rules_race',
  name: 'Rules Race',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { targetScore: 15 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const pos = {};
    const scores = {};
    const personalRules = {};
    players.forEach((p) => {
      pos[p.id] = 0;
      scores[p.id] = 0;
      personalRules[p.id] = ZONES[Math.floor(rng() * 5)]; // Secret seeded bonus zone!
    });
    return {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      pos,
      scores,
      personalRules,
      targetScore: config.targetScore ?? 15,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      winnerId: null,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    return [
      { type: 'ROLL_MOVE' },
      { type: 'SET_RULE', zone: 'Blue' },
      { type: 'SET_RULE', zone: 'Red' },
      { type: 'SET_RULE', zone: 'Green' },
    ];
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const rng = createRng(state.seed + (state.rngStep + 1) * 4441);
    const pos = { ...state.pos };
    const scores = { ...state.scores };
    const personalRules = { ...state.personalRules };

    if (action.type === 'SET_RULE') {
      personalRules[playerId] = action.zone;
    } else {
      const step = 1 + Math.floor(rng() * 3);
      pos[playerId] = (pos[playerId] + step) % ZONES.length;
      const landed = ZONES[pos[playerId]];
      scores[playerId] += landed === personalRules[playerId] ? 4 : landed === 'Prison' ? 0 : 2;
    }

    const won = scores[playerId] >= state.targetScore;
    const nextIdx = (state.turnIdx + 1) % state.players.length;
    const finished = won || state.rngStep >= 60;

    return {
      nextState: {
        ...state,
        pos,
        scores,
        personalRules,
        turnIdx: nextIdx,
        turnPlayerId: finished ? null : state.players[nextIdx].id,
        winnerId: won ? playerId : null,
        phase: finished ? 'finished' : 'playing',
        rngStep: state.rngStep + 1,
      },
      events: [{ type: action.type, playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      pos: state.pos,
      scores: { ...state.scores },
      myRuleZone: viewerId ? state.personalRules[viewerId] : null,
      targetScore: state.targetScore,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    if (state.winnerId) return { winners: [state.winnerId], scores: { ...state.scores }, isDraw: false };
    let best = -1;
    for (const p of state.players) if (state.scores[p.id] > best) best = state.scores[p.id];
    const winners = state.players.filter((p) => state.scores[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.scores }, isDraw: winners.length > 1 };
  },
};
