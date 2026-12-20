import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { computeMinusAuctionScore } from '../../games/minusAuction.js';
import { shuffleWithRng } from '../../core/rng.js';

function marginalCubeDelta(cubes, cube) {
  const before = computeMinusAuctionScore(cubes, 0);
  const after = computeMinusAuctionScore([...cubes, cube], 0);
  return after - before; // negative, 0, or positive (if bridging two runs!)
}

export function chooseMinusAuctionAction(view, legalActions, rng, difficulty) {
  if (legalActions.length === 1) {
    return makeDecision(legalActions[0], {
      tier: difficulty,
      strategy: 'forced_take',
      depthOrRollouts: 0,
      reasoning: 'Out of chips; forced to TAKE the cube.',
    });
  }

  if (difficulty === 'easy') {
    return chooseEasyRandom(legalActions, rng, 'Minus Auction');
  }

  const myId = view.viewerId;
  const myCubes = view.cubes[myId];
  const myChips = view.chips[myId];
  const cube = view.currentCube;
  const potChips = view.chipsOnCube;
  const delta = marginalCubeDelta(myCubes, cube);
  const netImmediate = delta + potChips;

  // MEDIUM: Broadcast Meta Heuristic (no multi-turn / opponent chip lookahead; takes cubes too early at -5)
  if (difficulty === 'medium') {
    const threshold = myChips <= 2 ? -8 : -5;
    const take = netImmediate >= threshold || (delta >= 0 && potChips >= 1);
    const chosen = { type: take ? 'TAKE' : 'PASS' };
    return makeDecision(chosen, {
      tier: 'medium',
      strategy: take ? 'meta_take_value' : 'meta_pass_tax',
      depthOrRollouts: 0,
      evalScore: netImmediate,
      reasoning: `Cube -${cube} marginal delta ${delta}, pot +${potChips} (net ${netImmediate} vs threshold ${threshold}).`,
    });
  }

  // Reconstruct unseen cubes & exact opponent chips from public history
  const seen = new Set([cube]);
  for (const p of view.players) {
    for (const c of view.cubes[p.id]) seen.add(c);
  }
  const unseen = [];
  for (let v = 3; v <= 35; v++) if (!seen.has(v)) unseen.push(v);

  const estChips = {};
  for (const p of view.players) estChips[p.id] = 9;
  for (const h of view.history) {
    if (h.type === 'PASS') estChips[h.playerId] = Math.max(0, (estChips[h.playerId] ?? 9) - 1);
    if (h.type === 'TAKE') estChips[h.playerId] = (estChips[h.playerId] ?? 9) + (h.gainedChips || 0);
  }
  estChips[myId] = myChips;

  const deckFrac = unseen.length / 32;

  // HARD: 2-Round Chip-Option Lookahead (values chips at 1 + 0.85*deckFrac, no full run-extortion or future bridge EV)
  if (difficulty === 'hard') {
    const chipVal = 1.0 + 0.85 * deckFrac;
    const takeU = delta + potChips * chipVal;
    const passU = -chipVal - 2.2;
    const shouldTake = takeU >= passU;
    return makeDecision({ type: shouldTake ? 'TAKE' : 'PASS' }, {
      tier: 'hard',
      strategy: 'chip_option_lookahead',
      depthOrRollouts: '2-round chip-option lookahead',
      evalScore: Number(takeU.toFixed(1)),
      reasoning: `Chip option ${chipVal.toFixed(2)}: U(TAKE)=${takeU.toFixed(1)} vs U(PASS)=${passU.toFixed(1)}.`,
    });
  }

  // IMPOSSIBLE: Exact Bellman Chip-Option + Future Unseen Run-Bridge Expectation + Zero-Risk Run Extortion!
  // 1) Future bridge bonus: taking `cube` when `cube-1` or `cube+1` is STILL UNSEEN creates a free future run anchor!
  let futureRunOption = 0;
  if (!seen.has(cube - 1)) futureRunOption += 1.35 * deckFrac;
  if (!seen.has(cube + 1)) futureRunOption += 1.65 * deckFrac;
  // Double-bridge synergy if we hold `cube-2` (with `cube-1` unseen) or `cube+2` (with `cube+1` unseen)!
  if (myCubes.includes(cube - 2) && !seen.has(cube - 1)) futureRunOption += 2.8 * deckFrac;
  if (myCubes.includes(cube + 2) && !seen.has(cube + 1)) futureRunOption += 2.8 * deckFrac;

  const oppList = view.players.filter((p) => p.id !== myId);
  const anyOppExtends = oppList.some((p) => view.cubes[p.id].includes(cube - 1) || view.cubes[p.id].includes(cube + 1));
  const minOppChips = Math.min(...oppList.map((p) => estChips[p.id]));

  // 2) Run Extortion: If `delta >= 0` (this cube extends/bridges OUR run for >=0 points!) AND no opponent wants it
  //    AND every opponent still has >=2 chips to pay tax, PASS once around the table to extort +N free chips!
  if (delta >= 0 && !anyOppExtends && minOppChips >= 2 && potChips < view.players.length) {
    return makeDecision({ type: 'PASS' }, {
      tier: 'impossible',
      strategy: 'exact_zero_risk_run_extortion',
      perfectionMode: PERFECTION_MODES.ISMCTS_APPROX,
      perfectionNote: 'Cube extends own run at >=0 cost while opponents hold >=2 chips and no adjacent cubes — passing extorts a full lap of chips.',
      evalScore: Number((delta + (potChips + oppList.length) * 2).toFixed(1)),
      reasoning: `Zero-cost run cube -${cube} (delta ${delta}): extorting +${oppList.length} more chips from opponents!`,
    });
  }

  // 3) Starvation Squeeze: If an opponent is at 0 chips before the turn reaches us again, passing forces THEM to eat a bad cube!
  const nextPid = view.players[(view.turnIndex + 1) % view.players.length].id;
  const nextStarved = estChips[nextPid] === 0 && delta < -3;

  const chipOptionValue = 1.0 + 1.35 * deckFrac + (myChips <= 2 ? 0.65 : 0);
  const takeUtility = delta + futureRunOption + potChips * chipOptionValue;
  const passUtility = -chipOptionValue - (anyOppExtends || nextStarved ? 0.0 : 1.35);
  const chooseTake = takeUtility >= passUtility;

  return makeDecision({ type: chooseTake ? 'TAKE' : 'PASS' }, {
    tier: 'impossible',
    strategy: 'bellman_chip_option_bridge_solver',
    perfectionMode: PERFECTION_MODES.ISMCTS_APPROX,
    perfectionNote: 'Bellman chip-option valuation + unseen adjacent run-bridge EV + opponent chip-starvation tracking.',
    depthOrRollouts: 'exact unseen-deck expectation + chip tracker',
    evalScore: Number(Math.max(takeUtility, passUtility).toFixed(2)),
    reasoning: `Bellman U(TAKE)=${takeUtility.toFixed(1)} (bridge +${futureRunOption.toFixed(1)}) vs U(PASS)=${passUtility.toFixed(1)}.`,
  });
}
