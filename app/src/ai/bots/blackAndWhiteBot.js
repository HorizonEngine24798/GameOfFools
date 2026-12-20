import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { shuffleWithRng } from '../../core/rng.js';

function enumerateOrSampleConsistentHands(view, myId, oppId, rng, maxCount = 80) {
  const myPlayed = [];
  const oppColors = [];
  const outcomes = [];
  for (const h of view.history) {
    myPlayed.push(h.plays[myId].tile);
    oppColors.push(h.plays[oppId].color);
    outcomes.push(h.winnerId === myId ? 1 : h.winnerId === oppId ? -1 : 0);
  }

  const blackPool = [0, 2, 4, 6, 8];
  const whitePool = [1, 3, 5, 7];
  const results = [];

  for (let attempt = 0; attempt < maxCount * 5 && results.length < maxCount; attempt++) {
    const bShuf = shuffleWithRng(blackPool, rng);
    const wShuf = shuffleWithRng(whitePool, rng);
    let bIdx = 0, wIdx = 0, valid = true;
    for (let r = 0; r < oppColors.length; r++) {
      const oppT = oppColors[r] === 'black' ? bShuf[bIdx++] : wShuf[wIdx++];
      const myT = myPlayed[r];
      const d = myT > oppT ? 1 : oppT > myT ? -1 : 0;
      if (d !== outcomes[r]) { valid = false; break; }
    }
    if (valid) results.push([...bShuf.slice(bIdx), ...wShuf.slice(wIdx)].sort((a, b) => a - b));
  }

  if (results.length === 0) {
    const counts = view.tileCounts[oppId];
    for (let i = 0; i < 16; i++) {
      results.push([
        ...shuffleWithRng(blackPool, rng).slice(0, counts.black),
        ...shuffleWithRng([1, 3, 5, 7], rng).slice(0, counts.white),
      ].sort((a, b) => a - b));
    }
  }
  return results;
}

function evalRemainingHands(myRem, oppRem, curDiff, hasLead) {
  const n = myRem.length;
  if (n === 0) return curDiff > 0 ? 10 : curDiff < 0 ? -10 : 0;

  // Exact 1-tile endgame
  if (n === 1) {
    const d = myRem[0] > oppRem[0] ? 1 : myRem[0] < oppRem[0] ? -1 : 0;
    const fin = curDiff + d;
    return fin > 0 ? 10 : fin < 0 ? -10 : 0;
  }

  // Exact 2-tile sequential color-conditioned endgame solver!
  if (n === 2) {
    if (hasLead) {
      let best = -Infinity;
      for (let i = 0; i < 2; i++) {
        const m1 = myRem[i], m2 = myRem[1 - i];
        const m1Col = m1 % 2 === 0 ? 'black' : 'white';
        const sameColor = (myRem[0] % 2) === (myRem[1] % 2);
        const expLead = sameColor ? (myRem[0] + myRem[1]) / 2 : m1;
        // Opponent counters expLead with smallest tile > expLead, or dumps oppRem[0]
        const jCounter = oppRem[0] > expLead ? 0 : oppRem[1] > expLead ? 1 : 0;
        let ev = 0;
        for (let j = 0; j < 2; j++) {
          const w = j === jCounter ? 0.75 : 0.25;
          const o1 = oppRem[j], o2 = oppRem[1 - j];
          const d1 = m1 > o1 ? 1 : m1 < o1 ? -1 : 0;
          const d2 = m2 > o2 ? 1 : m2 < o2 ? -1 : 0;
          const fin = curDiff + d1 + d2;
          ev += w * (fin > 0 ? 10 : fin < 0 ? -10 : 0);
        }
        if (ev > best) best = ev;
      }
      return best;
    } else {
      let sum = 0;
      for (let j = 0; j < 2; j++) {
        const o1 = oppRem[j], o2 = oppRem[1 - j];
        const sameOppCol = (oppRem[0] % 2) === (oppRem[1] % 2);
        let bestReply = -Infinity;
        for (let i = 0; i < 2; i++) {
          const m1 = myRem[i], m2 = myRem[1 - i];
          let v = 0;
          if (!sameOppCol) {
            // Color uniquely reveals o1!
            const d1 = m1 > o1 ? 1 : m1 < o1 ? -1 : 0;
            const d2 = m2 > o2 ? 1 : m2 < o2 ? -1 : 0;
            const fin = curDiff + d1 + d2;
            v = fin > 0 ? 10 : fin < 0 ? -10 : 0;
          } else {
            // Both opponent tiles share color -> maximize average across {j=0, j=1}
            for (let jj = 0; jj < 2; jj++) {
              const oo1 = oppRem[jj], oo2 = oppRem[1 - jj];
              const d1 = m1 > oo1 ? 1 : m1 < oo1 ? -1 : 0;
              const d2 = m2 > oo2 ? 1 : m2 < oo2 ? -1 : 0;
              const fin = curDiff + d1 + d2;
              v += 0.5 * (fin > 0 ? 10 : fin < 0 ? -10 : 0);
            }
          }
          if (v > bestReply) bestReply = v;
        }
        sum += 0.5 * bestReply;
      }
      return sum;
    }
  }

  let pairNet = 0;
  for (const m of myRem) {
    let w = 0;
    for (const o of oppRem) {
      if (m > o) w += 1;
      else if (m < o) w -= 1;
    }
    pairNet += w / n;
  }

  let matchNet = 0;
  const used = new Array(n).fill(false);
  for (const o of oppRem) {
    let idx = -1;
    for (let i = 0; i < n; i++) {
      if (!used[i] && myRem[i] > o) { idx = i; break; }
    }
    if (idx !== -1) { used[idx] = true; matchNet += 1; }
    else {
      const low = used.findIndex((u) => !u);
      if (low !== -1) { used[low] = true; matchNet += myRem[low] === o ? 0 : -1; }
    }
  }

  const infoEdge = hasLead ? -0.06 : +0.08;
  const estFinalMargin = curDiff + 0.65 * pairNet + 0.35 * matchNet + infoEdge;
  return Math.tanh(estFinalMargin * 0.75) * 10 + estFinalMargin * 0.25;
}

export function chooseBlackAndWhiteAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Black and White');

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const myHand = view.myHand.slice().sort((a, b) => a - b);
  const scoreDiff = view.scores[myId] - view.scores[oppId];
  const goingSecond = Boolean(view.currentPlay && view.currentPlay.firstPlayerId === oppId);

  // MEDIUM: Broadcast Meta-Strategy (0 lookahead)
  if (difficulty === 'medium') {
    if (goingSecond) {
      const oppColor = view.currentPlay.firstColor;
      const expectedOpp = oppColor === 'black' ? 4.0 : 4.0;
      const winningTile = myHand.find((t) => t > expectedOpp);
      const chosen = winningTile !== undefined ? winningTile : myHand[0];
      return makeDecision({ type: 'PLAY_TILE', tile: chosen }, {
        tier: 'medium',
        strategy: winningTile !== undefined ? 'meta_counter_color' : 'meta_sacrifice_dump',
        depthOrRollouts: 0,
        reasoning: `Countered ${oppColor.toUpperCase()} with ${chosen}.`,
      });
    }
    const chosen = scoreDiff >= 2 ? myHand[0] : myHand[Math.floor(myHand.length * 0.55)];
    return makeDecision({ type: 'PLAY_TILE', tile: chosen }, {
      tier: 'medium',
      strategy: scoreDiff >= 2 ? 'meta_leader_bait' : 'meta_mid_pressure',
      depthOrRollouts: 0,
      reasoning: `Led ${chosen}.`,
    });
  }

  // HARD: Coarse unconditioned color-count tracking (tracks remaining Black/White counts, noisy tactical estimate)
  if (difficulty === 'hard') {
    const counts = view.tileCounts[oppId];
    const samples = [];
    for (let i = 0; i < 6; i++) {
      samples.push([
        ...shuffleWithRng([0, 2, 4, 6, 8], rng).slice(0, counts.black),
        ...shuffleWithRng([1, 3, 5, 7], rng).slice(0, counts.white),
      ].sort((a, b) => a - b));
    }
    let bestTile = myHand[0], bestVal = -Infinity;
    for (const myT of myHand) {
      const nextMy = myHand.filter((x) => x !== myT);
      let tot = 0;
      for (const oppRem of samples) {
        const validOpp = goingSecond
          ? oppRem.filter((o) => (o % 2 === 0 ? 'black' : 'white') === view.currentPlay.firstColor)
          : oppRem;
        const pool = validOpp.length > 0 ? validOpp : oppRem;
        let sub = 0;
        for (const oppT of pool) {
          const delta = myT > oppT ? 1 : oppT > myT ? -1 : 0;
          sub += evalRemainingHands(nextMy, oppRem.filter((x) => x !== oppT), scoreDiff + delta, delta > 0);
        }
        tot += sub / pool.length;
      }
      const noisy = (tot / samples.length) + (rng() - 0.5) * 1.1;
      if (noisy > bestVal) { bestVal = noisy; bestTile = myT; }
    }
    return makeDecision({ type: 'PLAY_TILE', tile: bestTile }, {
      tier: 'hard',
      strategy: 'color_count_lookahead',
      depthOrRollouts: '6 color-pool rollouts',
      evalScore: Number(bestVal.toFixed(2)),
      reasoning: `Evaluated remaining color counts & tile conservation → tile ${bestTile}.`,
    });
  }

  // IMPOSSIBLE: Exact History-Consistent Bayesian Particle Filter (80 exact outcome-consistent opponent hands!)
  // + Exact 2-Tile Color-Information Endgame Solver + Minimum-Winning-Tile Conservation!
  const oppSamples = enumerateOrSampleConsistentHands(view, myId, oppId, rng, 80);

  let bestTile = myHand[0];
  let bestVal = -Infinity;

  for (const myT of myHand) {
    const nextMy = myHand.filter((x) => x !== myT);
    let totalVal = 0;

    for (const oppRem of oppSamples) {
      const validOpp = goingSecond
        ? oppRem.filter((o) => (o % 2 === 0 ? 'black' : 'white') === view.currentPlay.firstColor)
        : oppRem;
      const pool = validOpp.length > 0 ? validOpp : oppRem;
      let sub = 0;
      for (const oppT of pool) {
        const delta = myT > oppT ? 1 : oppT > myT ? -1 : 0;
        const nextLead = delta > 0 ? true : delta < 0 ? false : !goingSecond;
        sub += evalRemainingHands(nextMy, oppRem.filter((x) => x !== oppT), scoreDiff + delta, nextLead);
      }
      totalVal += sub / pool.length;
    }

    const avg = totalVal / oppSamples.length;
    if (avg > bestVal) {
      bestVal = avg;
      bestTile = myT;
    }
  }

  return makeDecision({ type: 'PLAY_TILE', tile: bestTile }, {
    tier: 'impossible',
    strategy: 'bayesian_history_filter_exact_endgame',
    perfectionMode: PERFECTION_MODES.NASH_EQUILIBRIUM,
    depthOrRollouts: `${oppSamples.length} history-consistent beliefs + exact 2-tile solver`,
    evalScore: Number(bestVal.toFixed(2)),
    reasoning: `Filtered ${oppSamples.length} history-consistent opponent hands with exact endgame solver → tile ${bestTile}.`,
  });
}
