import { createRng, shuffleWithRng } from '../core/rng.js';

export const seedPokerGame = {
  id: 'seed_poker',
  name: 'Seed Poker',
  minPlayers: 3,
  maxPlayers: 6,
  defaultConfig: { startingChips: 20, rounds: 5 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const chips = {};
    for (const p of players) chips[p.id] = config.startingChips ?? 20;
    const base = {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: config.rounds ?? 5,
      chips,
      history: [],
    };
    return this._dealRound(base, rng);
  },

  _dealRound(state, rng) {
    const deck = shuffleWithRng(Array.from({ length: 15 }, (_, i) => i + 1), rng);
    const seeds = [deck.pop()];
    const cards = {};
    const chips = { ...state.chips };
    for (const p of state.players) {
      cards[p.id] = deck.pop();
      chips[p.id] -= 1;
    }
    return {
      ...state,
      deck,
      seeds,
      trash: [],
      cards,
      chips,
      pot: state.players.length,
      folded: {},
      subPhase: 'card_phase', // 'card_phase' -> 'bet_phase'
      turnIdx: 0,
      turnPlayerId: state.players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    if (state.subPhase === 'card_phase') return [{ type: 'KEEP' }, { type: 'CHANGE' }];
    return [{ type: 'BET', amount: Math.min(3, state.chips[playerId]) }, { type: 'FOLD' }];
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const rng = createRng(state.seed + (state.rngStep + 1) * 4129);
    const nextIdx = state.turnIdx + 1;

    if (state.subPhase === 'card_phase') {
      const deck = state.deck.slice();
      const seeds = state.seeds.slice();
      const trash = state.trash.slice();
      const cards = { ...state.cards };

      if (action.type === 'KEEP') {
        if (deck.length > 0) seeds.push(deck.pop());
        if (seeds.length > 3) {
          seeds.sort((a, b) => a - b);
          const droppedSeed = seeds.shift();
          trash.push(droppedSeed);
        }
      } else {
        trash.push(cards[playerId]);
        if (deck.length > 0) cards[playerId] = deck.pop();
      }

      if (nextIdx < state.players.length) {
        return {
          nextState: { ...state, deck, seeds, trash, cards, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id, rngStep: state.rngStep + 1 },
          events: [{ type: action.type, playerId }],
        };
      }
      return {
        nextState: { ...state, deck, seeds, trash, cards, subPhase: 'bet_phase', turnIdx: 0, turnPlayerId: state.players[0].id, rngStep: state.rngStep + 1 },
        events: [{ type: 'BET_PHASE_START' }],
      };
    }

    // Bet phase
    const chips = { ...state.chips };
    const folded = { ...state.folded };
    let pot = state.pot;
    if (action.type === 'FOLD') folded[playerId] = true;
    else { chips[playerId] -= action.amount; pot += action.amount; }

    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, chips, folded, pot, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id, rngStep: state.rngStep + 1 },
        events: [{ type: action.type, playerId }],
      };
    }

    // Showdown: lowest private card gets highest Seed!
    const active = state.players.filter((p) => !folded[p.id]);
    let winnerId = state.players[0].id;
    if (active.length > 0) {
      active.sort((a, b) => state.cards[a.id] - state.cards[b.id]);
      const sortedSeeds = state.seeds.slice().sort((a, b) => b - a);
      let bestTotal = -1;
      active.forEach((p, idx) => {
        const seedVal = sortedSeeds[idx] || 0;
        const total = state.cards[p.id] + seedVal;
        if (total > bestTotal) { bestTotal = total; winnerId = p.id; }
      });
    }
    chips[winnerId] += pot;

    const finished = state.round >= state.totalRounds;
    const nextBase = { ...state, chips, rngStep: state.rngStep + 1, history: [...state.history, { round: state.round, winnerId, pot }] };
    if (finished) return { nextState: { ...nextBase, phase: 'finished', turnPlayerId: null }, events: [{ type: 'ROUND_WIN', winnerId }] };
    return { nextState: this._dealRound({ ...nextBase, round: state.round + 1 }, rng), events: [{ type: 'ROUND_WIN', winnerId }] };
  },

  getPlayerView(state, viewerId) {
    const visibleCards = {};
    for (const p of state.players) {
      visibleCards[p.id] = p.id === viewerId || state.phase === 'finished' ? state.cards[p.id] : null;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      seeds: state.seeds,
      trash: state.trash,
      deckRemaining: state.deck.length,
      visibleCards,
      chips: { ...state.chips },
      scores: { ...state.chips },
      folded: { ...state.folded },
      pot: state.pot,
      subPhase: state.subPhase,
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
