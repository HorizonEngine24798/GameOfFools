import { createRng, shuffleWithRng } from '../core/rng.js';

const SYMBOLS = ['★', '◆', '▲', '●', '■', '✚', '⬟', '✦'];

export const samePictureNumberHuntGame = {
  id: 'same_picture_number_hunt',
  name: 'Same Picture / Number Hunt',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { gridSize: 16 },

  createInitialState(players, seed) {
    const rng = createRng(seed);
    const deck = [];
    for (let i = 0; i < 8; i++) {
      deck.push({ id: i + 1, sym: SYMBOLS[i] });
      deck.push({ id: i + 1, sym: SYMBOLS[i] });
    }
    const grid = shuffleWithRng(deck, rng);
    const scores = {};
    for (const p of players) scores[p.id] = 0;

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      grid, // SECRET!
      matched: Array(16).fill(false),
      matchedBy: Array(16).fill(null),
      subPhase: 'pick_first', // 'pick_first' | 'pick_second' | 'ack_miss'
      firstPick: null,
      secondPick: null,
      scores,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    if (state.subPhase === 'ack_miss') {
      return [{ type: 'CLEAR_MISS' }];
    }
    const acts = [];
    for (let i = 0; i < 16; i++) {
      if (state.matched[i]) continue;
      if (state.subPhase === 'pick_second' && i === state.firstPick) continue;
      acts.push({ type: state.subPhase === 'pick_first' ? 'FLIP_FIRST' : 'FLIP_SECOND', index: i });
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;
    const pName = state.players.find((p) => p.id === playerId)?.displayName || playerId;

    if (state.subPhase === 'pick_first' && action.type === 'FLIP_FIRST') {
      if (state.matched[action.index]) throw new Error('Already matched');
      return {
        nextState: {
          ...state,
          subPhase: 'pick_second',
          firstPick: action.index,
          secondPick: null,
        },
        events: [{ type: 'FLIP_FIRST', playerId, index: action.index }],
      };
    }

    if (state.subPhase === 'pick_second' && action.type === 'FLIP_SECOND') {
      const i = state.firstPick;
      const j = action.index;
      if (i === j || state.matched[j]) throw new Error('Invalid second tile');
      const isMatch = state.grid[i].id === state.grid[j].id;
      const l1 = String.fromCharCode(65 + i);
      const l2 = String.fromCharCode(65 + j);

      if (isMatch) {
        const matched = state.matched.slice();
        const matchedBy = state.matchedBy.slice();
        matched[i] = true;
        matched[j] = true;
        matchedBy[i] = playerId;
        matchedBy[j] = playerId;
        const scores = { ...state.scores, [playerId]: state.scores[playerId] + 1 };
        const finished = matched.every(Boolean);
        return {
          nextState: {
            ...state,
            matched,
            matchedBy,
            scores,
            subPhase: 'pick_first',
            firstPick: null,
            secondPick: null,
            turnPlayerId: finished ? null : playerId, // Bonus turn on match!
            phase: finished ? 'finished' : 'playing',
            history: [
              ...state.history,
              {
                playerId,
                indices: [i, j],
                items: [state.grid[i], state.grid[j]],
                isMatch: true,
                text: `${pName} matched ${l1} & ${l2} (${state.grid[i].sym} ${state.grid[i].id})! (+1 pt)`,
              },
            ],
          },
          events: [{ type: 'MATCH', playerId, indices: [i, j] }],
        };
      }

      // Miss -> enter ack_miss so both tiles stay visibly flipped on screen before closing!
      return {
        nextState: {
          ...state,
          subPhase: 'ack_miss',
          secondPick: j,
          history: [
            ...state.history,
            {
              playerId,
              indices: [i, j],
              items: [state.grid[i], state.grid[j]],
              isMatch: false,
              text: `${pName} flipped ${l1} (${state.grid[i].sym}${state.grid[i].id}) & ${l2} (${state.grid[j].sym}${state.grid[j].id}) — no match.`,
            },
          ],
        },
        events: [{ type: 'MISS_REVEAL', playerId, indices: [i, j] }],
      };
    }

    if (state.subPhase === 'ack_miss' && action.type === 'CLEAR_MISS') {
      return {
        nextState: {
          ...state,
          subPhase: 'pick_first',
          firstPick: null,
          secondPick: null,
          turnPlayerId: oppId,
        },
        events: [{ type: 'CLEAR_MISS' }],
      };
    }

    throw new Error('Invalid action');
  },

  /**
   * STRICT REDACTION: Unflipped, unmatched tiles are ALWAYS null in visibleTiles!
   */
  getPlayerView(state, viewerId) {
    const visibleTiles = state.grid.map((item, idx) => {
      if (state.phase === 'finished' || state.matched[idx] || idx === state.firstPick || idx === state.secondPick) {
        return item;
      }
      return null;
    });
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      visibleTiles,
      matched: state.matched.slice(),
      matchedBy: state.matchedBy.slice(),
      subPhase: state.subPhase,
      firstPick: state.firstPick,
      secondPick: state.secondPick,
      scores: { ...state.scores },
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const [p0, p1] = state.players;
    const s0 = state.scores[p0.id], s1 = state.scores[p1.id];
    const winners = s0 > s1 ? [p0.id] : s1 > s0 ? [p1.id] : [p0.id, p1.id];
    return { winners, scores: { ...state.scores }, isDraw: s0 === s1 };
  },
};
