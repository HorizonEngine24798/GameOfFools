import { createRng, shuffleWithRng } from '../core/rng.js';

function buildDoubleDeck(rng) {
  const cards = [];
  // S3/S4 authentic deck: distinct front/back 1..10 (1 even, 1 odd side)
  const evens = [2, 4, 6, 8, 10];
  const odds = [1, 3, 5, 7, 9];
  for (let s = 0; s < 2; s++) {
    for (const e of evens) {
      for (const o of odds) {
        if (rng() < 0.5) cards.push({ front: e, back: o });
        else cards.push({ front: o, back: e });
      }
    }
  }
  return shuffleWithRng(cards, rng);
}

export const doubleSidedPokerGame = {
  id: 'double_sided_poker',
  name: 'Double-Sided Poker',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { startingChips: 30 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const chips = {};
    for (const p of players) chips[p.id] = config.startingChips ?? 30;
    const base = {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      round: 1,
      starterIdx: rng() < 0.5 ? 0 : 1,
      deck: buildDoubleDeck(rng),
      chips,
      lastResolution: null,
      history: [],
    };
    return this._dealRound(base, rng);
  },

  _dealRound(state, rng) {
    let deck = state.deck.length < 2 ? buildDoubleDeck(rng) : state.deck.slice();
    const [p0, p1] = state.players;
    const chips = { ...state.chips };
    const a0 = Math.min(1, chips[p0.id]);
    const a1 = Math.min(1, chips[p1.id]);
    chips[p0.id] -= a0;
    chips[p1.id] -= a1;
    return {
      ...state,
      deck,
      chips,
      cards: { [p0.id]: deck.pop(), [p1.id]: deck.pop() },
      pot: a0 + a1,
      subPhase: 'choose_side',
      sideChoices: {},
      bets: { [p0.id]: a0, [p1.id]: a1 },
      hasActed: { [p0.id]: false, [p1.id]: false },
      raiseCount: 0,
      turnPlayerId: state.players[state.starterIdx].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    if (state.subPhase === 'choose_side') {
      const acts = [
        { type: 'SIDE', side: 'front' },
        { type: 'SIDE', side: 'back' },
      ];
      if (state.chips[playerId] >= 2) acts.push({ type: 'SIDE', side: 'both' });
      return acts;
    }
    const opp = state.players.find((p) => p.id !== playerId);
    const toCall = Math.max(0, state.bets[opp.id] - state.bets[playerId]);
    const acts = [{ type: 'CALL', amount: Math.min(toCall, state.chips[playerId]) }];
    if (toCall > 0) acts.push({ type: 'FOLD' });
    if (state.raiseCount < 3 && state.chips[playerId] > toCall + 1) {
      for (const s of [2, 5]) {
        if (state.chips[playerId] >= toCall + s && state.chips[opp.id] >= s) {
          acts.push({ type: 'RAISE', raiseBy: s, totalAdd: toCall + s });
        }
      }
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const opp = state.players.find((p) => p.id !== playerId);
    const rng = createRng(state.seed + (state.rngStep + 1) * 3571);

    if (state.subPhase === 'choose_side' && action.type === 'SIDE') {
      const sideChoices = { ...state.sideChoices, [playerId]: action.side };
      // Both-sides bet costs an extra matching risk chip into the pot!
      const chips = { ...state.chips };
      const bets = { ...state.bets };
      let pot = state.pot;
      if (action.side === 'both' && chips[playerId] >= 1) {
        chips[playerId] -= 1;
        bets[playerId] += 1;
        pot += 1;
      }
      if (!sideChoices[opp.id]) {
        return {
          nextState: { ...state, chips, bets, pot, sideChoices, turnPlayerId: opp.id },
          events: [{ type: 'SIDE_CHOSEN', playerId }],
        };
      }
      return {
        nextState: { ...state, chips, bets, pot, sideChoices, subPhase: 'betting', turnPlayerId: state.players[state.starterIdx].id },
        events: [{ type: 'BETTING_START' }],
      };
    }

    if (action.type === 'FOLD') {
      const chips = { ...state.chips };
      chips[opp.id] += state.pot;
      let bonus = 0;
      if (state.sideChoices[opp.id] === 'both') {
        bonus = Math.min(10, chips[playerId]);
        chips[playerId] -= bonus;
        chips[opp.id] += bonus;
      }
      const finished = chips[playerId] <= 0 || chips[opp.id] <= 0 || state.round >= 20;
      const msg = `R${state.round}: ${state.players.find((p)=>p.id===playerId)?.displayName} folded (${state.players.find((p)=>p.id===opp.id)?.displayName} won ${state.pot}${bonus ? ` +${bonus} Both-Sides bonus` : ''} chips).`;
      const nextBase = { ...state, chips, rngStep: state.rngStep + 1, history: [...state.history, msg] };
      if (finished) return { nextState: { ...nextBase, phase: 'finished', turnPlayerId: null }, events: [{ type: 'FOLD', playerId }] };
      return { nextState: this._dealRound({ ...nextBase, round: state.round + 1, starterIdx: 1 - state.starterIdx }, rng), events: [{ type: 'FOLD', playerId }] };
    }

    const add = action.type === 'CALL' ? action.amount : action.totalAdd;
    const chips = { ...state.chips, [playerId]: state.chips[playerId] - add };
    const bets = { ...state.bets, [playerId]: state.bets[playerId] + add };
    const hasActed = { ...state.hasActed, [playerId]: true };
    const pot = state.pot + add;

    if (action.type === 'CALL' && ((hasActed[opp.id] && bets[playerId] === bets[opp.id]) || chips[playerId] === 0 || chips[opp.id] === 0)) {
      const [p0, p1] = state.players.map((p) => p.id);
      const s0 = state.sideChoices[p0];
      const s1 = state.sideChoices[p1];
      const c0 = state.cards[p0];
      const c1 = state.cards[p1];

      // Authentic Both-Sides rule: 'both' requires BOTH front and back to strictly beat opponent!
      const singleVal = (c, s) => (s === 'front' ? c.front : s === 'back' ? c.back : Math.max(c.front, c.back));
      let wId = null;
      if (s0 === 'both' && s1 !== 'both') {
        const v1 = singleVal(c1, s1);
        wId = (c0.front > v1 && c0.back > v1) ? p0 : p1;
      } else if (s1 === 'both' && s0 !== 'both') {
        const v0 = singleVal(c0, s0);
        wId = (c1.front > v0 && c1.back > v0) ? p1 : p0;
      } else if (s0 === 'both' && s1 === 'both') {
        const m0 = Math.min(c0.front, c0.back), m1 = Math.min(c1.front, c1.back);
        wId = m0 > m1 ? p0 : m1 > m0 ? p1 : null;
      } else {
        const v0 = singleVal(c0, s0), v1 = singleVal(c1, s1);
        wId = v0 > v1 ? p0 : v1 > v0 ? p1 : null;
      }

      let bonus = 0;
      if (wId) {
        chips[wId] += pot;
        const lId = wId === p0 ? p1 : p0;
        if (state.sideChoices[wId] === 'both') {
          bonus = Math.min(10, chips[lId]);
          chips[lId] -= bonus;
          chips[wId] += bonus;
        }
      } else {
        chips[p0] += Math.floor(pot / 2);
        chips[p1] += Math.ceil(pot / 2);
      }

      const wName = wId ? state.players.find((p) => p.id === wId)?.displayName : 'Tie';
      const fmtCard = (c, s) => (s === 'front' ? `${c.front}/?` : `${c.front}/${c.back}`);
      const msg = `R${state.round}: Showdown (${fmtCard(c0, s0)} [${s0}] vs ${fmtCard(c1, s1)} [${s1}]) → ${wName} (${pot}${bonus ? `+${bonus}` : ''} chips).`;
      const finished = chips[p0] <= 0 || chips[p1] <= 0 || state.round >= 20;
      const nextBase = { ...state, chips, rngStep: state.rngStep + 1, history: [...state.history, msg] };
      if (finished) return { nextState: { ...nextBase, phase: 'finished', turnPlayerId: null }, events: [{ type: 'SHOWDOWN', winnerId: wId }] };
      return { nextState: this._dealRound({ ...nextBase, round: state.round + 1, starterIdx: 1 - state.starterIdx }, rng), events: [{ type: 'SHOWDOWN', winnerId: wId }] };
    }

    return {
      nextState: {
        ...state,
        chips,
        bets,
        pot,
        hasActed,
        raiseCount: state.raiseCount + (action.type === 'RAISE' ? 1 : 0),
        turnPlayerId: opp.id,
        rngStep: state.rngStep + 1,
      },
      events: [{ type: action.type, playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const visibleCards = {};
    for (const p of state.players) {
      visibleCards[p.id] = p.id === viewerId || state.phase === 'finished'
        ? state.cards[p.id]
        : { front: state.cards[p.id].front, back: null };
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      subPhase: state.subPhase,
      phase: state.phase,
      visibleCards,
      sideChoices: state.subPhase === 'betting' || state.phase === 'finished'
        ? state.sideChoices
        : (viewerId && state.sideChoices[viewerId] ? { [viewerId]: state.sideChoices[viewerId] } : {}),
      chips: { ...state.chips },
      scores: { ...state.chips },
      bets: { ...state.bets },
      pot: state.pot,
      deckRemaining: state.deck.length,
      muckCount: Math.max(0, (state.round - 1) * 2),
      turnPlayerId: state.turnPlayerId,
      history: state.history.slice(-6),
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    const c0 = state.chips[p0.id], c1 = state.chips[p1.id];
    const winners = c0 > c1 ? [p0.id] : c1 > c0 ? [p1.id] : [p0.id, p1.id];
    return { winners, scores: { ...state.chips }, isDraw: c0 === c1 };
  },
};
