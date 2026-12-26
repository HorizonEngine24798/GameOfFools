import { createRng, shuffleWithRng } from '../core/rng.js';

function buildDeck(rng) {
  const cards = [];
  for (let s = 0; s < 2; s++) {
    for (let v = 1; v <= 10; v++) cards.push(v);
  }
  return shuffleWithRng(cards, rng);
}

function dealNextRound(state, rng) {
  let deck = state.deck.slice();
  let discard = state.discard.slice();
  if (deck.length < 2) {
    deck = shuffleWithRng([...deck, ...discard], rng);
    discard = [];
  }
  const [p1, p2] = state.players;
  const chips = { ...state.chips };
  const ante1 = Math.min(1, chips[p1.id]);
  const ante2 = Math.min(1, chips[p2.id]);
  chips[p1.id] -= ante1;
  chips[p2.id] -= ante2;

  const bets = { [p1.id]: ante1, [p2.id]: ante2 };
  const cards = { [p1.id]: deck.pop(), [p2.id]: deck.pop() };
  const pot = state.carryPot + ante1 + ante2;

  // If either player is already all-in from the ante, resolve immediately
  const bothCanAct = chips[p1.id] > 0 && chips[p2.id] > 0;
  const starterId = state.players[state.starterIdx].id;

  return {
    ...state,
    deck,
    discard,
    chips,
    bets,
    cards,
    pot,
    carryPot: 0,
    raiseCount: 0,
    hasActedThisRound: { [p1.id]: false, [p2.id]: false },
    turnPlayerId: bothCanAct ? starterId : null,
    phase: bothCanAct ? 'betting' : 'auto_showdown',
  };
}

export const indianPokerGame = {
  id: 'indian_poker',
  name: 'Indian Poker',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {
    startingChips: 30,
    foldTenPenalty: 10,
  },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const startingChips = config.startingChips || this.defaultConfig.startingChips;
    const foldTenPenalty = config.foldTenPenalty ?? this.defaultConfig.foldTenPenalty;
    const chips = {};
    for (const p of players) chips[p.id] = startingChips;

    const base = {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      foldTenPenalty,
      round: 1,
      starterIdx: rng() < 0.5 ? 0 : 1,
      deck: buildDeck(rng),
      discard: [],
      chips,
      bets: {},
      cards: {},
      pot: 0,
      carryPot: 0,
      raiseCount: 0,
      hasActedThisRound: {},
      turnPlayerId: null,
      lastResolution: null,
      history: [],
      phase: 'betting',
    };

    const dealt = dealNextRound(base, rng);
    if (dealt.phase === 'auto_showdown') {
      return this._resolveShowdown(dealt, rng);
    }
    return dealt;
  },

  _nextRng(state) {
    return createRng(state.seed + (state.rngStep + 1) * 7919);
  },

  _resolveShowdown(state, rng) {
    const [p1, p2] = state.players;
    const c1 = state.cards[p1.id];
    const c2 = state.cards[p2.id];
    const chips = { ...state.chips };
    let carryPot = 0;
    let winnerId = null;

    if (c1 > c2) {
      winnerId = p1.id;
      chips[p1.id] += state.pot;
    } else if (c2 > c1) {
      winnerId = p2.id;
      chips[p2.id] += state.pot;
    } else {
      carryPot = state.pot;
    }

    const discard = [...state.discard, c1, c2];
    const finished = chips[p1.id] <= 0 || chips[p2.id] <= 0 || state.round >= 60;
    const resolution = {
      round: state.round,
      type: 'showdown',
      cards: { [p1.id]: c1, [p2.id]: c2 },
      winnerId,
      potWon: winnerId ? state.pot : 0,
      carryPot,
      penaltyPaid: 0,
    };

    const nextBase = {
      ...state,
      chips,
      discard,
      carryPot,
      pot: 0,
      lastResolution: resolution,
      history: [...state.history, resolution],
      rngStep: state.rngStep + 1,
    };

    if (finished) {
      return { ...nextBase, phase: 'finished', turnPlayerId: null };
    }

    const nextRoundState = dealNextRound(
      {
        ...nextBase,
        round: state.round + 1,
        starterIdx: 1 - state.starterIdx,
      },
      rng
    );
    if (nextRoundState.phase === 'auto_showdown') {
      return this._resolveShowdown(nextRoundState, rng);
    }
    return nextRoundState;
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'betting' || state.turnPlayerId !== playerId) return [];
    const opp = state.players.find((p) => p.id !== playerId);
    const myBet = state.bets[playerId];
    const oppBet = state.bets[opp.id];
    const toCall = Math.max(0, oppBet - myBet);
    const maxAdditional = Math.min(state.chips[playerId], state.chips[opp.id] + toCall);

    const actions = [];
    // Can always fold if facing a bet, or even check/call
    if (toCall > 0) {
      actions.push({ type: 'FOLD' });
    }
    actions.push({ type: 'CALL', amount: Math.min(toCall, state.chips[playerId]) });

    // Raise options (capped at 4 raises per round to prevent infinite min-raise loops)
    if (state.raiseCount < 4 && maxAdditional > toCall) {
      const sizes = [1, 2, 5, 10];
      const added = new Set();
      for (const s of sizes) {
        const totalAdd = toCall + s;
        if (totalAdd <= maxAdditional) {
          added.add(totalAdd);
          actions.push({ type: 'RAISE', raiseBy: s, totalAdd });
        }
      }
      if (!added.has(maxAdditional) && maxAdditional > toCall) {
        actions.push({ type: 'RAISE', raiseBy: maxAdditional - toCall, totalAdd: maxAdditional, isAllIn: true });
      }
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'betting' || state.turnPlayerId !== playerId) {
      throw new Error('Not your turn');
    }
    const opp = state.players.find((p) => p.id !== playerId);
    const rng = this._nextRng(state);
    const myBet = state.bets[playerId];
    const oppBet = state.bets[opp.id];
    const toCall = Math.max(0, oppBet - myBet);
    const events = [];

    if (action.type === 'FOLD') {
      const chips = { ...state.chips };
      const myCard = state.cards[playerId];
      const oppCard = state.cards[opp.id];
      let penaltyPaid = 0;

      // Opponent wins pot
      chips[opp.id] += state.pot;
      // 10-card fold penalty!
      if (myCard === 10) {
        penaltyPaid = Math.min(state.foldTenPenalty, chips[playerId]);
        chips[playerId] -= penaltyPaid;
        chips[opp.id] += penaltyPaid;
      }

      const discard = [...state.discard, myCard, oppCard];
      const finished = chips[playerId] <= 0 || chips[opp.id] <= 0 || state.round >= 60;
      const resolution = {
        round: state.round,
        type: 'fold',
        foldedBy: playerId,
        // Keep non-penalty folded card mucked face-down ('?') so folding doesn't reveal unpenalized blind card!
        cards: { [playerId]: penaltyPaid > 0 ? myCard : '?', [opp.id]: '?' },
        winnerId: opp.id,
        potWon: state.pot,
        carryPot: 0,
        penaltyPaid,
      };
      events.push({ type: 'FOLD', playerId, penaltyPaid });

      const nextBase = {
        ...state,
        chips,
        discard,
        carryPot: 0,
        pot: 0,
        lastResolution: resolution,
        history: [...state.history, resolution],
        rngStep: state.rngStep + 1,
      };

      if (finished) {
        return { nextState: { ...nextBase, phase: 'finished', turnPlayerId: null }, events };
      }
      let nextState = dealNextRound(
        { ...nextBase, round: state.round + 1, starterIdx: 1 - state.starterIdx },
        rng
      );
      if (nextState.phase === 'auto_showdown') {
        nextState = this._resolveShowdown(nextState, rng);
      }
      return { nextState, events };
    }

    if (action.type === 'CALL') {
      const add = Math.min(toCall, state.chips[playerId]);
      const chips = { ...state.chips, [playerId]: state.chips[playerId] - add };
      const bets = { ...state.bets, [playerId]: myBet + add };
      const pot = state.pot + add;
      const hasActed = { ...state.hasActedThisRound, [playerId]: true };
      events.push({ type: 'CALL', playerId, amount: add });

      // If both have acted and bets are equal (or all-in), go to showdown
      if ((hasActed[opp.id] && bets[playerId] === bets[opp.id]) || chips[playerId] === 0 || chips[opp.id] === 0) {
        const nextState = this._resolveShowdown({ ...state, chips, bets, pot, hasActedThisRound: hasActed }, rng);
        events.push({ type: 'SHOWDOWN', resolution: nextState.lastResolution });
        return { nextState, events };
      }

      return {
        nextState: {
          ...state,
          chips,
          bets,
          pot,
          hasActedThisRound: hasActed,
          turnPlayerId: opp.id,
          rngStep: state.rngStep + 1,
        },
        events,
      };
    }

    if (action.type === 'RAISE') {
      const add = action.totalAdd;
      if (add <= toCall || add > state.chips[playerId]) {
        throw new Error('Invalid raise amount');
      }
      const chips = { ...state.chips, [playerId]: state.chips[playerId] - add };
      const bets = { ...state.bets, [playerId]: myBet + add };
      const pot = state.pot + add;
      const hasActed = { ...state.hasActedThisRound, [playerId]: true };
      events.push({ type: 'RAISE', playerId, raiseBy: action.raiseBy, totalAdd: add });

      return {
        nextState: {
          ...state,
          chips,
          bets,
          pot,
          raiseCount: state.raiseCount + 1,
          hasActedThisRound: hasActed,
          turnPlayerId: opp.id,
          rngStep: state.rngStep + 1,
        },
        events,
      };
    }

    throw new Error('Unknown action');
  },

  /**
   * NEVER leaks viewer's own forehead card or deck order!
   */
  getPlayerView(state, viewerId) {
    const visibleCards = {};
    for (const p of state.players) {
      if (state.phase === 'finished' || p.id !== viewerId) {
        visibleCards[p.id] = state.cards[p.id];
      } else {
        visibleCards[p.id] = null; // Blind to own forehead card!
      }
    }

    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      phase: state.phase,
      foldTenPenalty: state.foldTenPenalty,
      turnPlayerId: state.turnPlayerId,
      chips: { ...state.chips },
      bets: { ...state.bets },
      pot: state.pot,
      carryPot: state.carryPot,
      raiseCount: state.raiseCount,
      deckRemaining: state.deck.length,
      discard: state.discard.slice(),
      visibleCards,
      lastResolution: state.lastResolution,
      history: state.history.slice(-8),
    };
  },

  isTerminal(state) {
    return state.phase === 'finished';
  },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p1, p2] = state.players;
    const c1 = state.chips[p1.id];
    const c2 = state.chips[p2.id];
    const winners = c1 > c2 ? [p1.id] : c2 > c1 ? [p2.id] : [p1.id, p2.id];
    return { winners, scores: { ...state.chips }, isDraw: c1 === c2 };
  },
};
