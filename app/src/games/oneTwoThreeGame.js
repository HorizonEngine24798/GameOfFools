import { createRng } from '../core/rng.js';

export const oneTwoThreeGame = {
  id: '1_2_3_game',
  name: '1, 2, 3 Game',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { rounds: 5 },

  createInitialState(players, seed, config = {}) {
    const hands = {};
    const wins = {};
    for (const p of players) {
      hands[p.id] = [1, 1, 1, 2, 2, 2, 3, 3, 3];
      wins[p.id] = 0;
    }
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      hands,
      wins,
      round: 1,
      totalRounds: config.rounds ?? 5,
      pendingCard: {},
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const unique = Array.from(new Set(state.hands[playerId]));
    return unique.map((card) => ({ type: 'PLAY_CARD', card }));
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const hands = { ...state.hands };
    const idx = hands[playerId].indexOf(action.card);
    hands[playerId] = hands[playerId].slice();
    hands[playerId].splice(idx, 1);

    const pendingCard = { ...state.pendingCard, [playerId]: action.card };
    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, hands, pendingCard, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id },
        events: [{ type: 'CARD_LOCKED', playerId }],
      };
    }

    // Pair adjacent players in duels (0 vs 1, 2 vs 3, ...)
    const wins = { ...state.wins };
    for (let i = 0; i + 1 < state.players.length; i += 2) {
      const pA = state.players[i].id, pB = state.players[i + 1].id;
      const cA = pendingCard[pA], cB = pendingCard[pB];
      if (cA > cB) wins[pA] += 1;
      else if (cB > cA) wins[pB] += 1;
    }

    const finished = state.round >= state.totalRounds;
    return {
      nextState: {
        ...state,
        hands,
        wins,
        pendingCard: {},
        round: finished ? state.totalRounds : state.round + 1,
        turnIdx: 0,
        turnPlayerId: finished ? null : state.players[0].id,
        phase: finished ? 'finished' : 'playing',
        history: [...state.history, { round: state.round, cards: pendingCard }],
      },
      events: [{ type: 'ROUND_DUELS_RESOLVED', round: state.round }],
    };
  },

  getPlayerView(state, viewerId) {
    const handCounts = {};
    const lockedIn = {};
    for (const p of state.players) {
      handCounts[p.id] = state.hands[p.id].length;
      lockedIn[p.id] = p.id in state.pendingCard;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      myHand: viewerId ? state.hands[viewerId] : [],
      handCounts,
      lockedIn,
      muckCount: (state.round - 1) * state.players.length,
      scores: { ...state.wins },
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    let best = -1;
    for (const p of state.players) if (state.wins[p.id] > best) best = state.wins[p.id];
    const winners = state.players.filter((p) => state.wins[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.wins }, isDraw: winners.length > 1 };
  },
};
