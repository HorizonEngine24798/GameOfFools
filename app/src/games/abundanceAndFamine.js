export const abundanceAndFamineGame = {
  id: 'abundance_and_famine',
  name: 'Abundance and Famine',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { rounds: 5 },

  createInitialState(players, seed, config = {}) {
    const scores = {};
    for (const p of players) scores[p.id] = 0;
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: config.rounds ?? 5,
      choices: {},
      scores,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    return [{ type: 'CHOOSE_FIELD', field: 'bread' }, { type: 'CHOOSE_FIELD', field: 'rice' }];
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const choices = { ...state.choices, [playerId]: action.field };
    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, choices, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: 'CHOICE_LOCKED', playerId }],
      };
    }

    // Bread pool = 15 (splits evenly if <= 4 choose bread, else 0!); Rice pool = 10 (always splits)
    const breadPlayers = state.players.filter((p) => choices[p.id] === 'bread');
    const ricePlayers = state.players.filter((p) => choices[p.id] === 'rice');
    const breadCap = Math.max(2, Math.floor(state.players.length / 3));
    const scores = { ...state.scores };

    if (breadPlayers.length > 0 && breadPlayers.length <= breadCap) {
      const share = Math.floor(15 / breadPlayers.length);
      for (const p of breadPlayers) scores[p.id] += share;
    }
    if (ricePlayers.length > 0) {
      const share = Math.max(1, Math.floor(10 / ricePlayers.length));
      for (const p of ricePlayers) scores[p.id] += share;
    }

    const finished = state.round >= state.totalRounds;
    return {
      nextState: {
        ...state,
        scores,
        choices: {},
        round: finished ? state.totalRounds : state.round + 1,
        turnIdx: 0,
        turnPlayerId: finished ? null : state.players[0].id,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, { round: state.round, breadCount: breadPlayers.length, riceCount: ricePlayers.length }],
      },
      events: [{ type: 'HARVEST_RESOLVED', breadCount: breadPlayers.length }],
    };
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      breadCap: Math.max(2, Math.floor(state.players.length / 3)),
      scores: { ...state.scores },
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    let best = -1;
    for (const p of state.players) if (state.scores[p.id] > best) best = state.scores[p.id];
    const winners = state.players.filter((p) => state.scores[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.scores }, isDraw: winners.length > 1 };
  },
};
