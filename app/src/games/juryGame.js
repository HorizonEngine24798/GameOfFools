import { createRng, shuffleWithRng } from '../core/rng.js';

export const juryGame = {
  id: 'jury_game',
  name: 'Jury Game',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: {},

  createInitialState(players, seed) {
    const rng = createRng(seed);
    const ids = shuffleWithRng(players.map((p) => p.id), rng);
    const crimCount = Math.max(2, Math.floor(players.length / 3));
    const roles = {};
    ids.forEach((id, i) => {
      if (i === 0) roles[id] = 'citizen_leader';
      else if (i === 1) roles[id] = 'criminal_boss';
      else if (i <= crimCount) roles[id] = 'criminal';
      else roles[id] = 'citizen';
    });

    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      roles, // SECRET!
      round: 1,
      guiltyCount: 0,
      notGuiltyCount: 0,
      forepersonIdx: 0,
      jurySize: Math.min(4, Math.max(3, Math.floor(players.length / 2))),
      subPhase: 'nominate', // 'nominate' -> 'vote_verdict'
      nominatedJury: [],
      verdictVotes: {},
      juryTurnIdx: 0,
      turnPlayerId: players[0].id,
      winnerTeam: null,
      phase: 'playing',
      history: [],
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    if (state.subPhase === 'nominate') {
      // Generate distinct jury combinations of size `state.jurySize` (capped at 45 slates for large tables)
      const ids = state.players.map((p) => p.id);
      const k = state.jurySize;
      const acts = [];
      function comb(start, cur) {
        if (acts.length >= 45) return;
        if (cur.length === k) {
          acts.push({ type: 'NOMINATE_JURY', jury: cur.slice() });
          return;
        }
        for (let i = start; i <= ids.length - (k - cur.length); i++) {
          cur.push(ids[i]);
          comb(i + 1, cur);
          cur.pop();
        }
      }
      comb(0, []);
      return acts;
    }
    return [{ type: 'VOTE_VERDICT', vote: 'guilty' }, { type: 'VOTE_VERDICT', vote: 'not_guilty' }];
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');

    if (state.subPhase === 'nominate' && action.type === 'NOMINATE_JURY') {
      if (!Array.isArray(action.jury) || action.jury.length !== state.jurySize || new Set(action.jury).size !== state.jurySize) {
        throw new Error(`Jury must contain ${state.jurySize} distinct players`);
      }
      return {
        nextState: {
          ...state,
          nominatedJury: action.jury.slice(),
          subPhase: 'vote_verdict',
          verdictVotes: {},
          juryTurnIdx: 0,
          turnPlayerId: action.jury[0],
        },
        events: [{ type: 'JURY_NOMINATED', jury: action.jury }],
      };
    }

    if (state.subPhase === 'vote_verdict' && action.type === 'VOTE_VERDICT') {
      const verdictVotes = { ...state.verdictVotes, [playerId]: action.vote };
      const nextJIdx = state.juryTurnIdx + 1;
      if (nextJIdx < state.nominatedJury.length) {
        return {
          nextState: { ...state, verdictVotes, juryTurnIdx: nextJIdx, turnPlayerId: state.nominatedJury[nextJIdx] },
          events: [{ type: 'VOTE_CAST' }],
        };
      }

      // Unanimous Guilty = Guilty; 1+ Not Guilty = Not Guilty!
      const isGuilty = Object.values(verdictVotes).every((v) => v === 'guilty');
      const notGuiltyBallots = Object.values(verdictVotes).filter((v) => v !== 'guilty').length;
      const guiltyCount = state.guiltyCount + (isGuilty ? 1 : 0);
      const notGuiltyCount = state.notGuiltyCount + (isGuilty ? 0 : 1);

      let winnerTeam = null;
      if (guiltyCount >= 3) winnerTeam = 'citizens';
      else if (notGuiltyCount >= 3) winnerTeam = 'criminals';

      const nextFore = (state.forepersonIdx + 1) % state.players.length;
      const finished = Boolean(winnerTeam);
      return {
        nextState: {
          ...state,
          guiltyCount,
          notGuiltyCount,
          forepersonIdx: nextFore,
          subPhase: 'nominate',
          nominatedJury: [],
          verdictVotes: {},
          round: state.round + 1,
          turnPlayerId: finished ? null : state.players[nextFore].id,
          winnerTeam,
          phase: finished ? 'finished' : 'playing',
          history: [...state.history, { round: state.round, forepersonId: state.players[state.forepersonIdx].id, jury: state.nominatedJury, verdict: isGuilty ? 'GUILTY' : 'NOT GUILTY', notGuiltyBallots }],
        },
        events: [{ type: 'VERDICT', isGuilty }],
      };
    }
    throw new Error('Unknown action');
  },

  getPlayerView(state, viewerId) {
    const myRole = viewerId ? state.roles[viewerId] : null;
    const knownRoles = {};
    for (const p of state.players) {
      if (state.phase === 'finished' || p.id === viewerId) knownRoles[p.id] = state.roles[p.id];
      else if (myRole === 'citizen_leader' && state.roles[p.id] === 'criminal') knownRoles[p.id] = 'criminal';
      else if (myRole === 'criminal' && state.roles[p.id] === 'criminal') knownRoles[p.id] = 'criminal';
      else knownRoles[p.id] = '?';
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      round: state.round,
      jurySize: state.jurySize,
      forepersonId: state.players[state.forepersonIdx]?.id,
      guiltyCount: state.guiltyCount,
      notGuiltyCount: state.notGuiltyCount,
      subPhase: state.subPhase,
      nominatedJury: state.nominatedJury,
      knownRoles,
      scores: Object.fromEntries(state.players.map((p) => [p.id, state.guiltyCount])),
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
      winnerTeam: state.winnerTeam,
      history: state.history,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const winners = state.players.filter((p) => {
      const r = state.roles[p.id];
      const isCit = r === 'citizen' || r === 'citizen_leader';
      return state.winnerTeam === 'citizens' ? isCit : !isCit;
    }).map((p) => p.id);
    const scores = Object.fromEntries(state.players.map((p) => [p.id, winners.includes(p.id) ? 1 : 0]));
    return { winners, scores, isDraw: winners.length > 1, reason: `${state.winnerTeam?.toUpperCase()} won 3 verdicts` };
  },
};
