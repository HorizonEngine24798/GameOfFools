import { createRng, shuffleWithRng } from '../core/rng.js';
import { bestEquationValue } from '../core/mathEval.js';

export const equationHiLoGame = {
  id: 'equation_hi_lo',
  name: 'Equation Hi-Lo',
  minPlayers: 3,
  maxPlayers: 6,
  defaultConfig: { startingChips: 20, rounds: 4 },

  createInitialState(players, seed, config = {}) {
    const rng = createRng(seed);
    const chips = {};
    for (const p of players) chips[p.id] = config.startingChips ?? 20;
    return this._dealRound({
      gameId: this.id,
      seed,
      rngStep: 0,
      players: players.map((p) => ({ ...p })),
      round: 1,
      totalRounds: config.rounds ?? 4,
      chips,
      history: [],
    }, rng);
  },

  _dealRound(state, rng) {
    const nums = [];
    for (let s = 0; s < 4; s++) for (let v = 0; v <= 10; v++) nums.push(v);
    const deck = shuffleWithRng(nums, rng);
    const hidden = {};
    const open = {};
    const chips = { ...state.chips };
    for (const p of state.players) {
      hidden[p.id] = deck.pop();
      open[p.id] = [deck.pop(), deck.pop(), deck.pop()];
      chips[p.id] = Math.max(0, chips[p.id] - 1);
    }
    return {
      ...state,
      hidden,
      open,
      chips,
      pot: state.players.length,
      subPhase: 'bet_or_declare', // 'bet_or_declare'
      declares: {},
      turnIdx: 0,
      turnPlayerId: state.players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const betAmt = Math.min(2, state.chips[playerId]);
    return [
      { type: 'DECLARE', mode: 'HIGH', bet: betAmt },
      { type: 'DECLARE', mode: 'LOW', bet: betAmt },
      { type: 'DECLARE', mode: 'SWING', bet: betAmt },
      { type: 'FOLD' },
    ];
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const rng = createRng(state.seed + (state.rngStep + 1) * 6733);
    const chips = { ...state.chips };
    const declares = { ...state.declares, [playerId]: action };
    let pot = state.pot;
    if (action.type === 'DECLARE') {
      chips[playerId] -= action.bet;
      pot += action.bet;
    }

    const nextIdx = state.turnIdx + 1;
    if (nextIdx < state.players.length) {
      return {
        nextState: { ...state, chips, pot, declares, turnIdx: nextIdx, turnPlayerId: state.players[nextIdx].id, rngStep: state.rngStep + 1 },
        events: [{ type: action.type, playerId }],
      };
    }

    // Resolve High (target 20), Low (target 1), Swing (both)
    const active = state.players.filter((p) => declares[p.id].type === 'DECLARE');
    if (active.length > 0) {
      const hiScores = active.map((p) => ({
        id: p.id,
        mode: declares[p.id].mode,
        dist: bestEquationValue([state.hidden[p.id], ...state.open[p.id]], ['+', '-', '*'], 20).dist,
      })).sort((a, b) => a.dist - b.dist);

      const loScores = active.map((p) => ({
        id: p.id,
        mode: declares[p.id].mode,
        dist: bestEquationValue([state.hidden[p.id], ...state.open[p.id]], ['+', '-', '/'], 1).dist,
      })).sort((a, b) => a.dist - b.dist);

      const hiWin = hiScores.find((x) => x.mode === 'HIGH' || x.mode === 'SWING')?.id;
      const loWin = loScores.find((x) => x.mode === 'LOW' || x.mode === 'SWING')?.id;
      if (hiWin && hiWin === loWin && declares[hiWin].mode === 'SWING') {
        chips[hiWin] += pot;
      } else {
        const half = Math.floor(pot / 2);
        if (hiWin) chips[hiWin] += half;
        if (loWin) chips[loWin] += half;
      }
    }

    const finished = state.round >= state.totalRounds;
    const nextBase = { ...state, chips, rngStep: state.rngStep + 1, history: [...state.history, { round: state.round, pot }] };
    if (finished) return { nextState: { ...nextBase, phase: 'finished', turnPlayerId: null }, events: [{ type: 'SHOWDOWN' }] };
    return { nextState: this._dealRound({ ...nextBase, round: state.round + 1 }, rng), events: [{ type: 'SHOWDOWN' }] };
  },

  getPlayerView(state, viewerId) {
    const visibleHidden = {};
    for (const p of state.players) {
      visibleHidden[p.id] = p.id === viewerId || state.phase === 'finished' ? state.hidden[p.id] : null;
    }
    const seatStatus = {};
    for (const p of state.players) {
      const d = state.declares[p.id];
      if (!d) seatStatus[p.id] = 'Waiting';
      else if (d.type === 'FOLD') seatStatus[p.id] = 'FOLDED';
      else seatStatus[p.id] = state.phase === 'finished' ? d.mode : 'LOCKED IN';
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      totalRounds: state.totalRounds,
      open: state.open,
      visibleHidden,
      seatStatus,
      chips: { ...state.chips },
      scores: { ...state.chips },
      pot: state.pot,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      history: state.history.map((h) => `Hand ${h.round}: Pot of ${h.pot} chips distributed at Showdown.`),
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
