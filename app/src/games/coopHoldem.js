import { createRng, shuffleWithRng } from '../core/rng.js';

export const coopHoldemGame = {
  id: 'coop_holdem',
  name: "Coop Hold'em",
  minPlayers: 3,
  maxPlayers: 6,
  defaultConfig: { startingChips: 25, rounds: 6 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const chips = {};
    for (const p of players) chips[p.id] = config.startingChips ?? 25;
    return this._dealRound({
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: config.rounds ?? 6,
      chips,
      history: [],
    }, rng);
  },

  _dealRound(state, rng) {
    const deck = shuffleWithRng(Array.from({ length: 13 }, (_, i) => i + 2).flatMap((v) => [v, v]), rng);
    const hole = {};
    const chips = { ...state.chips };
    for (const p of state.players) {
      hole[p.id] = [deck.pop(), deck.pop()].sort((a, b) => b - a);
      chips[p.id] = Math.max(0, chips[p.id] - 1);
    }
    const community = [deck.pop(), deck.pop(), deck.pop()];
    return {
      ...state,
      hole,
      community,
      chips,
      pot: state.players.length,
      folded: {},
      turnIdx: 0,
      turnPlayerId: state.players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const acts = [{ type: 'CALL', amount: Math.min(2, state.chips[playerId]) }, { type: 'FOLD' }];
    if (state.chips[playerId] >= 5) acts.push({ type: 'RAISE', amount: 5 });
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const rng = createRng(state.seed + (state.rngStep + 1) * 2999);
    const chips = { ...state.chips };
    const folded = { ...state.folded };
    let pot = state.pot;
    if (action.type === 'FOLD') folded[playerId] = true;
    else { chips[playerId] -= action.amount; pot += action.amount; }

    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, chips, folded, pot, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id, rngStep: state.rngStep + 1 },
        events: [{ type: action.type, playerId }],
      };
    }

    const active = state.players.filter((p) => !folded[p.id]);
    let winnerId = state.players[0].id;
    let bestScore = -1;
    for (const p of active) {
      const all = [...state.hole[p.id], ...state.community];
      const counts = {};
      for (const c of all) counts[c] = (counts[c] || 0) + 1;
      const maxPair = Math.max(...Object.values(counts));
      const score = maxPair * 100 + state.hole[p.id][0] * 5 + state.hole[p.id][1];
      if (score > bestScore) { bestScore = score; winnerId = p.id; }
    }
    chips[winnerId] += pot;

    const finished = state.round >= state.totalRounds;
    const nextBase = { ...state, chips, rngStep: state.rngStep + 1, history: [...state.history, { round: state.round, winnerId, pot }] };
    if (finished) return { nextState: { ...nextBase, phase: 'finished', turnPlayerId: null }, events: [{ type: 'ROUND_WIN', winnerId }] };
    return { nextState: this._dealRound({ ...nextBase, round: state.round + 1 }, rng), events: [{ type: 'ROUND_WIN', winnerId }] };
  },

  getPlayerView(state, viewerId) {
    const visibleHole = {};
    for (const p of state.players) {
      visibleHole[p.id] = p.id === viewerId || state.phase === 'finished' ? state.hole[p.id] : null;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      community: state.community,
      visibleHole,
      chips: { ...state.chips },
      scores: { ...state.chips },
      folded: { ...state.folded },
      pot: state.pot,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.map((h) => {
        const w = state.players.find((p) => p.id === h.winnerId)?.displayName || h.winnerId;
        return `Hand ${h.round}: ${w} won pot of ${h.pot} chips.`;
      }),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    let best = -Infinity;
    for (const p of state.players) if (state.chips[p.id] > best) best = state.chips[p.id];
    const winners = state.players.filter((p) => state.chips[p.id] === best).map((p) => p.id);
    return { winners, scores: { ...state.chips }, isDraw: winners.length > 1 };
  },
};
