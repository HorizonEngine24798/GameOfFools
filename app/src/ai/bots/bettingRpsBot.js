import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { RPS_SIGNS, rpsOutcome } from '../../games/bettingRps.js';
import { solveZeroSumMatrixGame, sampleFromDistribution } from '../search.js';

// Mirrors engine reward schedule
function rewardFor(round) {
  if (round <= 4) return 1;
  if (round <= 8) return 2;
  return 3;
}

function poolProbs(pool) {
  const total = pool.rock + pool.paper + pool.scissors || 1;
  return { rock: pool.rock / total, paper: pool.paper / total, scissors: pool.scissors / total };
}

function signWinProb(sign, probs) {
  const beats = sign === 'rock' ? 'scissors' : sign === 'paper' ? 'rock' : 'paper';
  return probs[beats];
}

/** Bet options exactly as the engine generates them. */
function betOptions(chips, allowDraw) {
  if (chips <= 0) return [{ outcome: 'win', amount: 0 }];
  const outcomes = allowDraw ? ['win', 'lose', 'draw'] : ['win', 'lose'];
  const amounts = Array.from(new Set([1, Math.min(2, chips), Math.min(4, chips), chips])).sort((a, b) => a - b);
  const out = [];
  for (const o of outcomes) for (const a of amounts) out.push({ outcome: o, amount: a });
  return out;
}

function bettorDelta(bet, outcome) {
  if (bet.amount <= 0) return 0;
  if (bet.outcome === outcome) return bet.outcome === 'draw' ? bet.amount * 2 : bet.amount;
  if (outcome !== 'draw') return -bet.amount;
  return 0; // draw pushes win/lose bets
}

/**
 * Win-probability DP for Betting RPS (zero-sum in "who ends with more chips").
 * Each round is a simultaneous sub-game (player's hidden sign vs bettor's blind bet) solved to a
 * mixed equilibrium with regret matching; the starter's role choice is a max/min node.
 */
function makeSolver({ totalRounds, allowDraw, depthLimit, iters }) {
  const memo = new Map();

  function leaf(round, myC, oppC) {
    const diff = myC - oppC;
    if (round > totalRounds) return diff > 0 ? 1 : diff < 0 ? 0 : 0.5;
    let varSum = 0.5;
    for (let r = round; r <= totalRounds; r++) varSum += rewardFor(r) ** 2 * 0.55 + 0.6;
    return 1 / (1 + Math.exp(-1.7 * diff / Math.sqrt(varSum)));
  }

  function subgameMatrix(round, myC, oppC, pool, iAmStarter, myRole, depth) {
    const probs = poolProbs(pool);
    const reward = rewardFor(round);
    const iAmPlayer = myRole === 'PLAY';
    const bets = betOptions(iAmPlayer ? oppC : myC, allowDraw);
    const cards = RPS_SIGNS.filter((c) => pool[c] > 0);
    // rows = my options, cols = opponent options
    const rows = iAmPlayer ? RPS_SIGNS : bets;
    const cols = iAmPlayer ? bets : RPS_SIGNS;
    const matrix = rows.map((rowOpt) => cols.map((colOpt) => {
      const sign = iAmPlayer ? rowOpt : colOpt;
      const bet = iAmPlayer ? colOpt : rowOpt;
      let v = 0;
      for (const card of cards) {
        const outcome = rpsOutcome(sign, card);
        const playerGain = outcome === 'win' ? reward : 0;
        const bDelta = bettorDelta(bet, outcome);
        const nMy = myC + (iAmPlayer ? playerGain : bDelta);
        const nOpp = oppC + (iAmPlayer ? bDelta : playerGain);
        const nPool = { ...pool, [card]: pool[card] - 1 };
        v += probs[card] * value(round + 1, nMy, nOpp, nPool, !iAmStarter, depth - 1);
      }
      return v;
    }));
    return { matrix, rows, cols };
  }

  function subgameValue(round, myC, oppC, pool, iAmStarter, myRole, depth) {
    const { matrix } = subgameMatrix(round, myC, oppC, pool, iAmStarter, myRole, depth);
    return solveZeroSumMatrixGame(matrix, iters).gameValue;
  }

  function value(round, myC, oppC, pool, iAmStarter, depth) {
    if (round > totalRounds) return leaf(round, myC, oppC);
    if (depth <= 0) return leaf(round, myC, oppC);
    const key = `${round}|${myC}|${oppC}|${pool.rock},${pool.paper},${pool.scissors}|${iAmStarter ? 1 : 0}|${depth}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    const vPlay = subgameValue(round, myC, oppC, pool, iAmStarter, 'PLAY', depth);
    const vBet = subgameValue(round, myC, oppC, pool, iAmStarter, 'BET', depth);
    // If I'm starter I pick my role; otherwise opponent picks theirs (= the complement of mine) to minimise my value.
    const v = iAmStarter ? Math.max(vPlay, vBet) : Math.min(vPlay, vBet);
    memo.set(key, v);
    return v;
  }

  return { value, subgameMatrix, subgameValue };
}

export function chooseBettingRpsAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Betting RPS');

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const probs = poolProbs(view.remainingPool);
  const reward = view.rewardThisRound;
  const myChips = view.chips[myId];

  let bestSign = 'rock';
  let bestSignWin = -1;
  for (const s of RPS_SIGNS) {
    const w = signWinProb(s, probs);
    if (w > bestSignWin) { bestSignWin = w; bestSign = s; }
  }

  // MEDIUM: broadcast meta — count the remaining spectator signs, play the best-odds sign, bet on the most likely result. No lookahead.
  if (difficulty === 'medium') {
    if (view.subPhase === 'choose_role') {
      const playEv = bestSignWin * reward;
      const betEv = myChips > 0 ? Math.max(0.35, 1 - bestSignWin) * Math.min(myChips, 2) * 0.5 : 0;
      const choosePlay = playEv >= betEv || myChips === 0;
      return makeDecision({ type: 'CHOOSE_ROLE', role: choosePlay ? 'PLAY' : 'BET' }, {
        tier: 'medium', strategy: 'meta_pool_ev_role', depthOrRollouts: 0,
        reasoning: `Play EV ${playEv.toFixed(2)} vs bet EV ${betEv.toFixed(2)}.`,
      });
    }
    if (view.subPhase === 'play_sign') {
      return makeDecision({ type: 'PLAY_SIGN', sign: bestSign }, {
        tier: 'medium', strategy: 'meta_best_pool_sign', depthOrRollouts: 0,
        reasoning: `Picked ${bestSign} (${(bestSignWin * 100).toFixed(0)}% win vs remaining pool).`,
      });
    }
    const pWin = signWinProb(bestSign, probs);
    const pDraw = probs[bestSign];
    const pLose = 1 - pWin - pDraw;
    let bestAct = legalActions[0], bestVal = -Infinity;
    for (const act of legalActions) {
      let ev = 0;
      if (act.amount > 0) {
        if (act.outcome === 'win') ev = (pWin - pLose) * act.amount;
        else if (act.outcome === 'lose') ev = (pLose - pWin) * act.amount;
        else ev = (pDraw * 3 - 1) * act.amount;
      }
      if (ev > bestVal) { bestVal = ev; bestAct = act; }
    }
    return makeDecision(bestAct, {
      tier: 'medium', strategy: 'meta_assume_best_sign_bet', depthOrRollouts: 0,
      reasoning: `Assumed opponent plays ${bestSign}; bet ${bestAct.amount} on ${bestAct.outcome}.`,
    });
  }

  // HARD: 1-round equilibrium sub-game + win-probability leaf.  IMPOSSIBLE: 2-round exact equilibrium DP.
  const depth = difficulty === 'impossible' ? 2 : 1;
  const solver = makeSolver({
    totalRounds: view.rounds,
    allowDraw: view.allowDrawBet,
    depthLimit: depth,
    iters: difficulty === 'impossible' ? 110 : 60,
  });
  const pool = { ...view.remainingPool };
  const myC = view.chips[myId];
  const oppC = view.chips[oppId];
  const meta = {
    tier: difficulty,
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.NASH_EQUILIBRIUM : null,
    depthOrRollouts: `${depth}-round win-probability equilibrium DP`,
  };

  if (view.subPhase === 'choose_role') {
    const vPlay = solver.subgameValue(view.round, myC, oppC, pool, true, 'PLAY', depth);
    const vBet = solver.subgameValue(view.round, myC, oppC, pool, true, 'BET', depth);
    const role = vPlay >= vBet ? 'PLAY' : 'BET';
    return makeDecision({ type: 'CHOOSE_ROLE', role }, {
      ...meta, strategy: 'equilibrium_role_choice', evalScore: Number(Math.max(vPlay, vBet).toFixed(3)),
      reasoning: `Win prob as Player ${(vPlay * 100).toFixed(1)}% vs as Bettor ${(vBet * 100).toFixed(1)}%.`,
    });
  }

  const iAmPlayer = view.subPhase === 'play_sign';
  const iAmStarter = view.starterId ? view.starterId === myId : true;
  const { matrix, rows } = solver.subgameMatrix(view.round, myC, oppC, pool, iAmStarter, iAmPlayer ? 'PLAY' : 'BET', depth);
  const { rowStrategy, gameValue } = solveZeroSumMatrixGame(matrix, difficulty === 'impossible' ? 240 : 100);
  const pick = rows[sampleFromDistribution(rowStrategy, rng)];

  if (iAmPlayer) {
    return makeDecision({ type: 'PLAY_SIGN', sign: pick }, {
      ...meta, strategy: 'mixed_equilibrium_sign', evalScore: Number(gameValue.toFixed(3)),
      reasoning: `Sampled ${pick} from equilibrium mix [${rowStrategy.map((p) => (p * 100).toFixed(0) + '%').join(', ')}] so the bettor can't read the result.`,
    });
  }
  const act = legalActions.find((a) => a.amount === pick.amount && (a.amount === 0 || a.outcome === pick.outcome)) || legalActions[0];
  return makeDecision(act, {
    ...meta, strategy: 'equilibrium_bet_sizing', evalScore: Number(gameValue.toFixed(3)),
    reasoning: `Equilibrium bet: ${act.amount} on ${act.outcome} (win prob ${(gameValue * 100).toFixed(1)}%).`,
  });
}
