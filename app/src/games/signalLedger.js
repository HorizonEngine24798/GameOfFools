import { createRng } from '../core/rng.js';

const VALUES = [1, 2, 3, 4, 5, 6];
const ROUNDS = 8;
const SCAN_COST = 2;

export const signalLedgerGame = {
  id: 'signal_ledger',
  name: 'Signal Ledger',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {},

  createInitialState(players, seed, config = {}) {
    if (players.length !== 2) throw new Error('Signal Ledger requires two players');
    const rng = createRng(seed);
    const senderId = players.some(({ id }) => id === config.starterId)
      ? config.starterId : players[Math.floor(rng() * players.length)].id;
    return {
      gameId: this.id,
      players: players.map((player) => ({ ...player })),
      round: 1,
      senderId,
      turnPlayerId: senderId,
      phase: 'signal',
      values: Array.from({ length: ROUNDS }, () => VALUES[Math.floor(rng() * VALUES.length)]),
      claim: null,
      scanned: false,
      scores: Object.fromEntries(players.map(({ id }) => [id, 0])),
      credits: Object.fromEntries(players.map(({ id }) => [id, 2])),
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.turnPlayerId !== playerId) return [];
    if (state.phase === 'signal') return VALUES.map((claim) => ({ type: 'SIGNAL', claim }));
    if (state.phase !== 'response') return [];
    const actions = [{ type: 'ACCEPT' }, { type: 'CHALLENGE' }];
    if (!state.scanned && state.credits[playerId] >= SCAN_COST) actions.push({ type: 'SCAN' });
    return actions;
  },

  applyAction(state, playerId, action) {
    if (!this.getLegalActions(state, playerId).some(({ type, claim }) =>
      action?.type === type && action.claim === claim)) throw new Error('Illegal Signal Ledger action');

    if (action.type === 'SIGNAL') {
      const readerId = state.players.find(({ id }) => id !== playerId).id;
      return {
        nextState: { ...state, phase: 'response', turnPlayerId: readerId, claim: action.claim },
        events: [{ type: 'SIGNAL_DECLARED', playerId, claim: action.claim }],
      };
    }

    const credits = { ...state.credits };
    if (action.type === 'SCAN') {
      credits[playerId] -= SCAN_COST;
      return {
        nextState: { ...state, credits, scanned: true },
        events: [{ type: 'CREDITS_SPENT', playerId, amount: SCAN_COST, purpose: 'SCAN' }],
      };
    }

    const sender = state.senderId;
    const value = state.values[state.round - 1];
    const honest = value === state.claim;
    const challenged = action.type === 'CHALLENGE';
    const points = { [sender]: honest ? (challenged ? 2 : 1) : (challenged ? 0 : 2),
      [playerId]: honest ? (challenged ? 0 : 1) : (challenged ? 3 : 0) };
    const earned = { [sender]: Number(honest && !challenged), [playerId]: Number(honest !== challenged) };
    const scores = { ...state.scores };
    for (const { id } of state.players) {
      scores[id] += points[id];
      credits[id] += earned[id];
    }
    const resolution = { round: state.round, sender, reader: playerId, value, claim: state.claim,
      challenged, scanned: state.scanned, points, earned };
    const finished = state.round === ROUNDS;
    return {
      nextState: {
        ...state, scores, credits, claim: null, scanned: false,
        round: finished ? state.round : state.round + 1,
        senderId: playerId,
        turnPlayerId: finished ? null : playerId,
        phase: finished ? 'finished' : 'signal',
        history: [...state.history, resolution],
      },
      events: [{ type: 'SIGNAL_RESOLVED', ...resolution }],
    };
  },

  getPlayerView(state, viewerId) {
    const secret = state.values[state.round - 1];
    return {
      gameId: state.gameId, players: state.players, viewerId, round: state.round, totalRounds: ROUNDS,
      senderId: state.senderId, turnPlayerId: state.turnPlayerId, phase: state.phase,
      claim: state.claim, scores: state.scores, credits: state.credits, scanCost: SCAN_COST,
      myValue: state.phase !== 'finished' && viewerId === state.senderId ? secret : null,
      myClue: state.scanned && viewerId === state.turnPlayerId ? (secret % 2 ? 'Odd' : 'Even') : null,
      history: state.history,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (!this.isTerminal(state)) return null;
    const best = Math.max(...Object.values(state.scores));
    const winners = state.players.filter(({ id }) => state.scores[id] === best).map(({ id }) => id);
    return { winners, scores: { ...state.scores }, isDraw: winners.length > 1 };
  },
};
