import { createRng, shuffleWithRng } from '../core/rng.js';

export const ROUTES = ['North', 'Central', 'South'];
const SUPPLY = [1, 1, 2, 2, 3, 3];

export const relayGridGame = {
  id: 'relay_grid',
  name: 'Relay Grid',
  minPlayers: 4,
  maxPlayers: 4,
  defaultConfig: {},

  createInitialState(players, seed) {
    if (players.length !== 4) throw new Error('Relay Grid requires four players');
    const rng = createRng(seed);
    return {
      gameId: this.id,
      players: players.map((player) => ({ ...player })),
      teams: Object.fromEntries(players.map(({ id }, index) => [id, index % 2])),
      budgets: Object.fromEntries(players.map(({ id }) => [id, SUPPLY.slice()])),
      schedules: Array.from({ length: SUPPLY.length }, () => shuffleWithRng([1, 2, 3], rng)),
      teamScores: [0, 0],
      round: 1,
      phase: 'playing',
      turnIndex: 0,
      turnPlayerId: players[0].id,
      plans: {},
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    return ROUTES.flatMap((route) => [...new Set(state.budgets[playerId])]
      .map((power) => ({ type: 'DISPATCH', route, power })));
  },

  applyAction(state, playerId, action) {
    if (!this.getLegalActions(state, playerId).some(({ type, route, power }) =>
      action?.type === type && action.route === route && action.power === power)) {
      throw new Error('Illegal Relay Grid action');
    }

    const plans = { ...state.plans, [playerId]: { route: action.route, power: action.power } };
    const turnIndex = state.turnIndex + 1;
    const roundOffset = state.round - 1;
    if (turnIndex < state.players.length) {
      const turnPlayerId = state.players[(roundOffset + turnIndex) % state.players.length].id;
      return { nextState: { ...state, plans, turnIndex, turnPlayerId }, events: [{ type: 'DISPATCH_LOCKED', playerId }] };
    }

    const budgets = { ...state.budgets };
    const routes = ROUTES.map((route, index) => ({ route, value: state.schedules[roundOffset][index], strength: [0, 0] }));
    for (const [id, { route, power }] of Object.entries(plans)) {
      budgets[id] = budgets[id].slice();
      budgets[id].splice(budgets[id].indexOf(power), 1);
      routes[ROUTES.indexOf(route)].strength[state.teams[id]] += power;
    }
    const teamScores = state.teamScores.slice();
    const points = [0, 0];
    for (const lane of routes) {
      const [blue, orange] = lane.strength;
      lane.winner = blue === orange ? null : Number(orange > blue);
      if (lane.winner !== null) points[lane.winner] += lane.value;
    }
    points.forEach((amount, team) => { teamScores[team] += amount; });

    const resolution = { round: state.round, routes, plans, points };
    const finished = state.round === SUPPLY.length;
    return {
      nextState: {
        ...state, budgets, teamScores, plans: {}, turnIndex: 0,
        turnPlayerId: finished ? null : state.players[state.round % state.players.length].id,
        round: finished ? state.round : state.round + 1,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, resolution],
      },
      events: [{ type: 'RELAY_RESOLVED', ...resolution }],
    };
  },

  getPlayerView(state, viewerId) {
    const team = state.teams[viewerId];
    const plans = Object.fromEntries(Object.entries(state.plans).filter(([id]) => state.teams[id] === team));
    return {
      gameId: state.gameId, players: state.players, viewerId, round: state.round, totalRounds: SUPPLY.length,
      turnPlayerId: state.turnPlayerId, phase: state.phase,
      teams: state.teams, budgets: state.budgets, teamScores: state.teamScores, plans,
      scores: Object.fromEntries(state.players.map(({ id }) => [id, state.teamScores[state.teams[id]]])),
      values: state.schedules[state.round - 1], history: state.history,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (!this.isTerminal(state)) return null;
    const { scores } = this.getPlayerView(state, null);
    const isDraw = state.teamScores[0] === state.teamScores[1];
    const best = Math.max(...state.teamScores);
    const winners = state.players.filter(({ id }) => scores[id] === best).map(({ id }) => id);
    return { winners, scores, isDraw };
  },
};
