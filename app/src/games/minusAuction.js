import { createRng, shuffleWithRng } from '../core/rng.js';

export function computeMinusAuctionScore(cubes, chips) {
  if (cubes.length === 0) return chips;
  const sorted = cubes.slice().sort((a, b) => a - b);
  let penalty = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (i === 0 || sorted[i] !== sorted[i - 1] + 1) {
      penalty += sorted[i];
    }
  }
  return -penalty + chips;
}

export const minusAuctionGame = {
  id: 'minus_auction',
  name: 'Minus Auction',
  minPlayers: 3,
  // Seven players are supported as an unverified adaptation of the S4 game.
  maxPlayers: 7,
  defaultConfig: {
    startingChips: 9,
    removedCubes: 1,
  },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const startingChips = config.startingChips ?? this.defaultConfig.startingChips;
    const removedCount = config.removedCubes ?? this.defaultConfig.removedCubes;

    const all = [];
    for (let v = 3; v <= 35; v++) all.push(v);
    const shuffled = shuffleWithRng(all, rng);
    const removed = shuffled.slice(0, removedCount);
    const deck = shuffled.slice(removedCount);

    const chips = {};
    const cubes = {};
    for (const p of players) {
      chips[p.id] = startingChips;
      cubes[p.id] = [];
    }

    const currentCube = deck.pop();
    const starterIdx = Math.floor(rng() * players.length);

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      deck,
      removed, // SECRET!
      currentCube,
      chipsOnCube: 0,
      chips,
      cubes,
      turnIndex: starterIdx,
      turnPlayerId: players[starterIdx].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const actions = [{ type: 'TAKE' }];
    if (state.chips[playerId] > 0) {
      actions.push({ type: 'PASS' });
    }
    return actions;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) {
      throw new Error('Not your turn');
    }

    if (action.type === 'PASS') {
      if (state.chips[playerId] <= 0) throw new Error('No chips to pass');
      const nextIdx = (state.turnIndex + 1) % state.players.length;
      const nextPid = state.players[nextIdx].id;
      return {
        nextState: {
          ...state,
          chips: { ...state.chips, [playerId]: state.chips[playerId] - 1 },
          chipsOnCube: state.chipsOnCube + 1,
          turnIndex: nextIdx,
          turnPlayerId: nextPid,
          history: [...state.history, { playerId, type: 'PASS', cube: state.currentCube }],
        },
        events: [{ type: 'PASS', playerId, cube: state.currentCube }],
      };
    }

    if (action.type === 'TAKE') {
      const takenCube = state.currentCube;
      const gainedChips = state.chipsOnCube;
      const nextCubes = {
        ...state.cubes,
        [playerId]: [...state.cubes[playerId], takenCube].sort((a, b) => a - b),
      };
      const nextChips = {
        ...state.chips,
        [playerId]: state.chips[playerId] + gainedChips,
      };
      const nextDeck = state.deck.slice();
      const nextCube = nextDeck.length > 0 ? nextDeck.pop() : null;
      const finished = nextCube === null;

      return {
        nextState: {
          ...state,
          deck: nextDeck,
          currentCube: nextCube,
          chipsOnCube: 0,
          chips: nextChips,
          cubes: nextCubes,
          turnPlayerId: finished ? null : playerId,
          phase: finished ? 'finished' : 'playing',
          history: [...state.history, { playerId, type: 'TAKE', cube: takenCube, gainedChips }],
        },
        events: [{ type: 'TAKE', playerId, cube: takenCube, gainedChips }],
      };
    }

    throw new Error('Unknown action');
  },

  /**
   * Redacts deck order, removed cube, AND opponents' chip counts (in No Thanks!, chips are hidden/private, though for UI clarity we can hide opponents' exact chips or show '?' until end; wait: in The Genius Minus Auction, chips are kept secret!).
   */
  getPlayerView(state, viewerId) {
    const visibleChips = {};
    for (const p of state.players) {
      visibleChips[p.id] = state.phase === 'finished' || p.id === viewerId ? state.chips[p.id] : null;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      currentCube: state.currentCube,
      chipsOnCube: state.chipsOnCube,
      deckRemaining: state.deck.length,
      chips: visibleChips,
      cubes: state.cubes,
      turnIndex: state.turnIndex,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      removed: state.phase === 'finished' ? state.removed : null,
      history: state.history.slice(-10),
    };
  },

  isTerminal(state) {
    return state.phase === 'finished';
  },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const scores = {};
    let best = -Infinity;
    for (const p of state.players) {
      const s = computeMinusAuctionScore(state.cubes[p.id], state.chips[p.id]);
      scores[p.id] = s;
      if (s > best) best = s;
    }
    const winners = state.players.filter((p) => scores[p.id] === best).map((p) => p.id);
    return { winners, scores, isDraw: winners.length > 1 };
  },
};
