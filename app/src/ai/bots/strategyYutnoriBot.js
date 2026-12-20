import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';

export function chooseStrategyYutnoriAction(view, legalActions, rng, difficulty) {
  if (legalActions.length === 1) {
    return makeDecision(legalActions[0], { tier: difficulty, strategy: 'throw_yut', reasoning: 'Threw Yut sticks.' });
  }
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Strategy Yutnori');

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const roll = view.pendingRoll;
  let best = legalActions[0], bestScore = -Infinity;

  for (const act of legalActions) {
    const pos = view.pieces[myId][act.pieceIdx];
    let nextPos = Math.max(0, Math.min(view.trackLen, pos + roll.steps));
    if (nextPos === 5 || nextPos === 10) nextPos += 2;
    let score = nextPos * 5;
    if (nextPos >= view.trackLen) score += 200; // Finish piece!
    if (view.pieces[oppId].includes(nextPos) && nextPos > 0 && nextPos < view.trackLen) {
      score += 140; // Capture + extra turn!
    }
    if (pos === 0) score += 15; // Deploy from start
    if (score > bestScore) { bestScore = score; best = act; }
  }

  return makeDecision(best, {
    tier: difficulty,
    strategy: difficulty === 'medium' ? 'meta_capture_or_goal' : 'expectimax_yut_race',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.EXACT_SOLVER : null,
    evalScore: bestScore,
    reasoning: `Roll ${roll.name} (${roll.steps}): selected piece ${best.pieceIdx + 1} (score ${bestScore}).`,
  });
}
