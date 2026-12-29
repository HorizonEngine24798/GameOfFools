import { createRng, shuffleWithRng } from '../core/rng.js';

const ROLES = ['Lion', 'Crocodile', 'Eagle', 'Hyena', 'Snake', 'Deer', 'Rabbit', 'Mouse', 'Crow', 'Chameleon'];
const HABITATS = ['River', 'Sky', 'Forest', 'Field'];
const PREDATORS = {
  Lion: ['Deer', 'Rabbit', 'Hyena'],
  Crocodile: ['Deer', 'Snake', 'Rabbit'],
  Eagle: ['Rabbit', 'Mouse', 'Snake'],
  Hyena: ['Deer', 'Rabbit'],
  Snake: ['Mouse', 'Rabbit'],
};

export const foodChainGame = {
  id: 'food_chain_game',
  name: 'Food Chain Game',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { rounds: 3 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const roles = {};
    const alive = {};
    const habitats = {};
    const shuffledRoles = shuffleWithRng([...ROLES, ...ROLES], rng);
    players.forEach((p, i) => {
      roles[p.id] = shuffledRoles[i % shuffledRoles.length];
      alive[p.id] = true;
      habitats[p.id] = HABITATS[i % HABITATS.length];
    });
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      roles,
      alive,
      habitats,
      round: 1,
      totalRounds: config.rounds ?? 3,
      moves: {},
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    return HABITATS.map((habitat) => ({ type: 'MOVE_HABITAT', habitat }));
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const moves = { ...state.moves, [playerId]: action.habitat };
    let nextIdx = state.turnIdx + 1;
    while (nextIdx < state.players.length && !state.alive[state.players[nextIdx].id]) nextIdx++;

    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, moves, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: 'MOVE', playerId }],
      };
    }

    // Resolve predation in each habitat
    const habitats = { ...state.habitats, ...moves };
    const alive = { ...state.alive };
    const kills = [];
    for (const h of HABITATS) {
      const occupants = state.players.filter((p) => alive[p.id] && habitats[p.id] === h);
      for (const pred of occupants) {
        const preyList = PREDATORS[state.roles[pred.id]] || [];
        const victim = occupants.find((v) => v.id !== pred.id && alive[v.id] && preyList.includes(state.roles[v.id]));
        if (victim) {
          alive[victim.id] = false;
          kills.push(`${victim.displayName} (${state.roles[victim.id]}) was hunted in ${h}`);
        }
      }
    }

    const finished = state.round >= state.totalRounds;
    let firstAlive = 0;
    while (firstAlive < state.players.length && !alive[state.players[firstAlive].id]) firstAlive++;
    if (firstAlive >= state.players.length) firstAlive = 0;

    return {
      nextState: {
        ...state,
        habitats,
        alive,
        moves: {},
        round: finished ? state.totalRounds : state.round + 1,
        turnIdx: firstAlive,
        turnPlayerId: finished ? null : state.players[firstAlive].id,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, { round: state.round, kills }],
      },
      events: [{ type: 'ROUND_RESOLVED', kills }],
    };
  },

  getPlayerView(state, viewerId) {
    const visibleRoles = {};
    const scores = {};
    for (const p of state.players) {
      visibleRoles[p.id] = p.id === viewerId || !state.alive[p.id] || state.phase === 'finished' ? state.roles[p.id] : '?';
      scores[p.id] = state.alive[p.id] ? 1 : 0;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      visibleRoles,
      alive: state.alive,
      habitats: state.habitats,
      scores,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const scores = Object.fromEntries(state.players.map((p) => [p.id, state.alive[p.id] ? 1 : 0]));
    const best = Math.max(...Object.values(scores));
    const winners = state.players.filter((p) => scores[p.id] === best).map((p) => p.id);
    return { winners, scores, isDraw: winners.length > 1 };
  },
};
