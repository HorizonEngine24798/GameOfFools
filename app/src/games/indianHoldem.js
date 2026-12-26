import { createRng, shuffleWithRng } from '../core/rng.js';

export function evalHoldemHand(c1, c2, c3) {
  const s = [c1, c2, c3].sort((a, b) => a - b);
  if (s[0] === s[1] && s[1] === s[2]) return { rank: 3, name: 'Trips', score: 3000 + s[0] };
  if (s[0] + 1 === s[1] && s[1] + 1 === s[2]) return { rank: 2, name: 'Straight', score: 2000 + s[2] };
  if (s[0] === s[1] || s[1] === s[2]) {
    const pair = s[0] === s[1] ? s[0] : s[1];
    const kicker = s[0] === s[1] ? s[2] : s[0];
    return { rank: 1, name: 'Pair', score: 1000 + pair * 20 + kicker };
  }
  return { rank: 0, name: 'High', score: s[2] * 100 + s[1] * 10 + s[0] };
}

function buildDeck(rng) {
  const d = [];
  for (let s = 0; s < 4; s++) for (let v = 1; v <= 10; v++) d.push(v);
  return shuffleWithRng(d, rng);
}

export const indianHoldemGame = {
  id: 'indian_holdem',
  name: "Indian Hold'em",
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { startingChips: 20, straightOrTripsFoldPenalty: 10 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const chips = {};
    for (const p of players) chips[p.id] = config.startingChips ?? 20;
    const base = {
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      penalty: config.straightOrTripsFoldPenalty ?? 10,
      round: 1,
      starterIdx: rng() < 0.5 ? 0 : 1,
      deck: buildDeck(rng),
      discard: [],
      chips,
      carryPot: 0,
      history: [],
      lastResolution: null,
    };
    return this._dealRound(base, rng);
  },

  _dealRound(state, rng) {
    let deck = state.deck.slice();
    let discard = state.discard.slice();
    if (deck.length < 4) {
      deck = shuffleWithRng([...deck, ...discard], rng);
      discard = [];
    }
    const [p0, p1] = state.players;
    const chips = { ...state.chips };
    const a0 = Math.min(1, chips[p0.id]);
    const a1 = Math.min(1, chips[p1.id]);
    chips[p0.id] -= a0;
    chips[p1.id] -= a1;
    const cards = { [p0.id]: deck.pop(), [p1.id]: deck.pop() };
    const community = [deck.pop(), deck.pop()];
    const pot = state.carryPot + a0 + a1;
    const bothCanAct = chips[p0.id] > 0 && chips[p1.id] > 0;

    const dealt = {
      ...state,
      deck,
      discard,
      chips,
      cards,
      community,
      bets: { [p0.id]: a0, [p1.id]: a1 },
      pot,
      carryPot: 0,
      raiseCount: 0,
      hasActed: { [p0.id]: false, [p1.id]: false },
      turnPlayerId: bothCanAct ? state.players[state.starterIdx].id : null,
      phase: bothCanAct ? 'betting' : 'auto_showdown',
    };
    return bothCanAct ? dealt : this._resolveShowdown(dealt, rng);
  },

  _resolveShowdown(state, rng) {
    const [p0, p1] = state.players;
    const h0 = evalHoldemHand(state.cards[p0.id], state.community[0], state.community[1]);
    const h1 = evalHoldemHand(state.cards[p1.id], state.community[0], state.community[1]);
    const chips = { ...state.chips };
    let winnerId = null;
    let carryPot = 0;

    if (h0.score > h1.score) { winnerId = p0.id; chips[p0.id] += state.pot; }
    else if (h1.score > h0.score) { winnerId = p1.id; chips[p1.id] += state.pot; }
    else carryPot = state.pot;

    const discard = [...state.discard, state.cards[p0.id], state.cards[p1.id], ...state.community];
    const finished = chips[p0.id] <= 0 || chips[p1.id] <= 0 || state.round >= 50;
    const res = { round: state.round, type: 'showdown', winnerId, h0: h0.name, h1: h1.name, cards: state.cards, community: state.community };
    const next = { ...state, chips, discard, carryPot, pot: 0, lastResolution: res, history: [...state.history, res], rngStep: state.rngStep + 1 };
    if (finished) return { ...next, phase: 'finished', turnPlayerId: null };
    return this._dealRound({ ...next, round: state.round + 1, starterIdx: 1 - state.starterIdx }, rng);
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'betting' || state.turnPlayerId !== playerId) return [];
    const opp = state.players.find((p) => p.id !== playerId);
    const toCall = Math.max(0, state.bets[opp.id] - state.bets[playerId]);
    const maxAdd = Math.min(state.chips[playerId], state.chips[opp.id] + toCall);
    const acts = [];
    if (toCall > 0) acts.push({ type: 'FOLD' });
    acts.push({ type: 'CALL', amount: Math.min(toCall, state.chips[playerId]) });
    if (state.raiseCount < 4 && maxAdd > toCall) {
      for (const s of [1, 2, 5]) {
        if (toCall + s <= maxAdd) acts.push({ type: 'RAISE', raiseBy: s, totalAdd: toCall + s });
      }
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'betting' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const opp = state.players.find((p) => p.id !== playerId);
    const rng = createRng(state.seed + (state.rngStep + 1) * 7919);

    if (action.type === 'FOLD') {
      const chips = { ...state.chips };
      chips[opp.id] += state.pot;
      const myHand = evalHoldemHand(state.cards[playerId], state.community[0], state.community[1]);
      let pen = 0;
      if (myHand.rank >= 2) {
        pen = Math.min(state.penalty, chips[playerId]);
        chips[playerId] -= pen;
        chips[opp.id] += pen;
      }
      const discard = [...state.discard, state.cards[playerId], state.cards[opp.id], ...state.community];
      const finished = chips[playerId] <= 0 || chips[opp.id] <= 0 || state.round >= 50;
      const res = {
        round: state.round,
        type: 'fold',
        winnerId: opp.id,
        penaltyPaid: pen,
        cards: { [playerId]: pen > 0 ? state.cards[playerId] : '?', [opp.id]: '?' },
        community: state.community,
      };
      const next = { ...state, chips, discard, carryPot: 0, pot: 0, lastResolution: res, history: [...state.history, res], rngStep: state.rngStep + 1 };
      if (finished) return { nextState: { ...next, phase: 'finished', turnPlayerId: null }, events: [{ type: 'FOLD', playerId, pen }] };
      return { nextState: this._dealRound({ ...next, round: state.round + 1, starterIdx: 1 - state.starterIdx }, rng), events: [{ type: 'FOLD', playerId, pen }] };
    }

    const add = action.type === 'CALL' ? action.amount : action.totalAdd;
    const chips = { ...state.chips, [playerId]: state.chips[playerId] - add };
    const bets = { ...state.bets, [playerId]: state.bets[playerId] + add };
    const pot = state.pot + add;
    const hasActed = { ...state.hasActed, [playerId]: true };

    if (action.type === 'CALL' && ((hasActed[opp.id] && bets[playerId] === bets[opp.id]) || chips[playerId] === 0 || chips[opp.id] === 0)) {
      return { nextState: this._resolveShowdown({ ...state, chips, bets, pot, hasActed }, rng), events: [{ type: 'SHOWDOWN' }] };
    }
    return {
      nextState: { ...state, chips, bets, pot, hasActed, raiseCount: state.raiseCount + (action.type === 'RAISE' ? 1 : 0), turnPlayerId: opp.id, rngStep: state.rngStep + 1 },
      events: [{ type: action.type, playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const visibleCards = {};
    for (const p of state.players) {
      visibleCards[p.id] = state.phase === 'finished' || p.id !== viewerId ? state.cards[p.id] : null;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      phase: state.phase,
      community: state.community,
      visibleCards,
      chips: { ...state.chips },
      bets: { ...state.bets },
      pot: state.pot,
      carryPot: state.carryPot,
      penalty: state.penalty,
      deckRemaining: state.deck.length,
      discard: state.discard.slice(),
      turnPlayerId: state.turnPlayerId,
      lastResolution: state.lastResolution,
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
