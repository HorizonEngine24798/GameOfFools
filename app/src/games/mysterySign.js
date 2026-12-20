import { createRng, shuffleWithRng } from '../core/rng.js';

export const FORMULA_BANK = [
  { id: 'f1', label: 'a + b + 3', fn: (a, b) => a + b + 3 },
  { id: 'f2', label: '2a − b', fn: (a, b) => 2 * a - b },
  { id: 'f3', label: 'a×b − (a + b)', fn: (a, b) => a * b - (a + b) },
  { id: 'f4', label: '(a − b)²', fn: (a, b) => (a - b) * (a - b) },
  { id: 'f5', label: 'max(a,b)² − min(a,b)', fn: (a, b) => Math.max(a, b) ** 2 - Math.min(a, b) },
  { id: 'f6', label: 'a² + b', fn: (a, b) => a * a + b },
  { id: 'f7', label: '3a + 2b', fn: (a, b) => 3 * a + 2 * b },
  { id: 'f8', label: '|a − b| × 4', fn: (a, b) => Math.abs(a - b) * 4 },
  { id: 'f9', label: '(a + b) × 2', fn: (a, b) => (a + b) * 2 },
  { id: 'f10', label: 'a×b + 1', fn: (a, b) => a * b + 1 },
  { id: 'f11', label: 'a + b + a×b', fn: (a, b) => a + b + a * b },
  { id: 'f12', label: '(a×b) mod 10', fn: (a, b) => ((a * b) % 10 + 10) % 10 },
  { id: 'f13', label: 'a² − b²', fn: (a, b) => a * a - b * b },
  { id: 'f14', label: '2×max(a,b) + min(a,b)', fn: (a, b) => 2 * Math.max(a, b) + Math.min(a, b) },
];

export const mysterySignGame = {
  id: 'mystery_sign',
  name: 'Mystery Sign',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: { rounds: 5 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const rounds = config.rounds ?? 5;
    const roundFormulas = shuffleWithRng(FORMULA_BANK, rng).slice(0, rounds).map((f) => f.id);
    const scores = {};
    for (const p of players) scores[p.id] = 0;

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: rounds,
      roundFormulas, // SECRET!
      hints: [],
      wrongGuesses: [],
      scores,
      turnPlayerId: players[0].id,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const diagnosticPairs = [
      [1, 2], [2, 3], [3, 5], [4, 4], [5, 1], [2, 7], [6, 3], [0, 4],
    ];
    const acts = [];
    for (const [a, b] of diagnosticPairs) {
      if (!state.hints.some((h) => h.a === a && h.b === b)) {
        acts.push({ type: 'QUERY', a, b });
      }
    }
    if (acts.length === 0) acts.push({ type: 'QUERY', a: 7, b: 2 });
    const wrong = state.wrongGuesses || [];
    for (const f of FORMULA_BANK) {
      if (!wrong.includes(f.id)) acts.push({ type: 'GUESS', formulaId: f.id });
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const oppId = state.players.find((p) => p.id !== playerId).id;
    const pName = state.players.find((p) => p.id === playerId)?.displayName || playerId;
    const secretId = state.roundFormulas[state.round - 1];
    const formula = FORMULA_BANK.find((f) => f.id === secretId);

    if (action.type === 'QUERY') {
      const a = Math.max(-20, Math.min(50, Math.trunc(Number(action.a) || 0)));
      const b = Math.max(-20, Math.min(50, Math.trunc(Number(action.b) || 0)));
      const out = formula.fn(a, b);
      return {
        nextState: {
          ...state,
          hints: [...state.hints, { a, b, out, by: playerId }],
          turnPlayerId: oppId,
          history: [...state.history, `R${state.round}: ${pName} tested (${a} ? ${b}) → ${out}`],
        },
        events: [{ type: 'HINT', a, b, out }],
      };
    }

    if (action.type === 'GUESS') {
      const guessed = FORMULA_BANK.find((f) => f.id === action.formulaId);
      const correct = action.formulaId === secretId;
      const scores = { ...state.scores, [playerId]: state.scores[playerId] + (correct ? 1 : -1) };
      if (!correct && state.hints.length < 10) {
        return {
          nextState: {
            ...state,
            scores,
            wrongGuesses: [...(state.wrongGuesses || []), action.formulaId],
            turnPlayerId: oppId,
            history: [...state.history, `R${state.round}: ${pName} guessed [${guessed?.label}] — WRONG (−1 pt)`],
          },
          events: [{ type: 'WRONG_GUESS', playerId }],
        };
      }
      const finished = state.round >= state.totalRounds;
      return {
        nextState: {
          ...state,
          scores,
          round: finished ? state.totalRounds : state.round + 1,
          hints: [],
          wrongGuesses: [],
          turnPlayerId: finished ? null : oppId,
          phase: finished ? 'finished' : 'playing',
          history: [
            ...state.history,
            correct
              ? `R${state.round}: ${pName} solved [${formula.label}]! (+1 pt)`
              : `R${state.round}: Round limit reached — formula was [${formula.label}].`,
          ],
        },
        events: [{ type: 'ROUND_END', correct }],
      };
    }
    throw new Error('Unknown action');
  },

  getPlayerView(state, viewerId) {
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      formulas: FORMULA_BANK.map((f) => ({ id: f.id, label: f.label })),
      hints: state.hints.slice(),
      wrongGuesses: (state.wrongGuesses || []).slice(),
      scores: { ...state.scores },
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.slice(-8),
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
