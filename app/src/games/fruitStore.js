const FRUITS = ['Apple', 'Grape', 'Watermelon', 'Strawberry'];

export const fruitStoreGame = {
  id: 'fruit_store',
  name: 'Fruit Store',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { rounds: 4 },

  createInitialState(players, seed, config = {}) {
    const profits = {};
    for (const p of players) profits[p.id] = 0;
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: config.rounds ?? 4,
      profits,
      listings: {},
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const acts = [];
    for (const fruit of FRUITS) {
      for (const price of [1, 2, 3, 4]) {
        acts.push({ type: 'SET_PRICE', fruit, price });
      }
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const listings = { ...state.listings, [playerId]: { fruit: action.fruit, price: action.price } };
    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, listings, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: 'LISTING_SET', playerId }],
      };
    }

    // Lowest-priced seller(s) of each fruit capture demand (12 per fruit)
    const profits = { ...state.profits };
    for (const f of FRUITS) {
      const sellers = state.players.filter((p) => listings[p.id].fruit === f);
      if (sellers.length === 0) continue;
      const minP = Math.min(...sellers.map((s) => listings[s.id].price));
      const winners = sellers.filter((s) => listings[s.id].price === minP);
      const rev = Math.floor((12 * minP) / winners.length);
      for (const w of winners) profits[w.id] += rev;
    }

    const finished = state.round >= state.totalRounds;
    return {
      nextState: {
        ...state,
        profits,
        listings: {},
        round: finished ? state.totalRounds : state.round + 1,
        turnIdx: 0,
        turnPlayerId: finished ? null : state.players[0].id,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, { round: state.round, listings }],
      },
      events: [{ type: 'MARKET_CLEARED', round: state.round }],
    };
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      scores: { ...state.profits },
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.slice(-3),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    let best = -1;
    for (const p of state.players) if (state.profits[p.id] > best) best = state.profits[p.id];
    const winners = state.players.filter((p) => state.profits[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.profits }, isDraw: winners.length > 1 };
  },
};
