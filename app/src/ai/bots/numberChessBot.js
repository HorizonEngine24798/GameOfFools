import { chooseEasyRandom, makeDecision, PERFECTION_MODES } from '../framework.js';
import { MINUS_SQUARES, NJ_ROWS, NJ_COLS, resolveBattle } from '../../games/numberChess.js';
import { shuffleWithRng } from '../../core/rng.js';

const FULL_SET = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'mine', 'mine', 'mine', 'king'];
const N = NJ_ROWS * NJ_COLS;
const WIN = 100000;

// Material worth of each soldier = how many other soldiers it beats on a normal (+) square.
// (10 beats 9, 9 beats 8, 1 beats 7, 8 beats 6, 2 beats 5, 7 beats 4, 3 beats 3, 6 beats 2, 4 beats 1, 5 beats 0)
const WORTH = (() => {
  const w = { mine: 70, king: 0 };
  for (let a = 1; a <= 10; a++) {
    let wins = 0;
    for (let b = 1; b <= 10; b++) if (a !== b && resolveBattle(a, b, false) === 'WIN') wins++;
    w[a] = 80 + wins * 9;
  }
  return w;
})();

const idx = (r, c) => r * NJ_COLS + c;

/**
 * Bayesian marginals for one side's hidden pieces as seen by an observer.
 * Uses only public information: graveyard, revealed pieces, `moved` flags (moved pieces can't be mines),
 * and the public setup rule (King starts somewhere on the back row).
 */
function hiddenMarginals(view, ownerId, isHidden, rng, samples) {
  const backRow = ownerId === view.players[0].id ? NJ_ROWS - 1 : 0;
  const pool = FULL_SET.slice();
  const remove = (v) => { const k = pool.indexOf(v); if (k !== -1) pool.splice(k, 1); };
  for (const v of view.graveyard?.[ownerId] || []) remove(v);
  const hidden = [];
  for (let r = 0; r < NJ_ROWS; r++) {
    for (let c = 0; c < NJ_COLS; c++) {
      const p = view.board[r][c];
      if (!p || p.owner !== ownerId) continue;
      if (isHidden(p)) hidden.push({ i: idx(r, c), moved: p.moved, back: r === backRow && !p.moved });
      else remove(p.val);
    }
  }
  const counts = hidden.map(() => new Map());
  if (hidden.length === 0) return new Map();
  const kingLeft = pool.includes('king');
  const mines = pool.filter((v) => v === 'mine').length;
  const nums = pool.filter((v) => typeof v === 'number');

  for (let s = 0; s < samples; s++) {
    const assign = new Array(hidden.length).fill(null);
    let free = hidden.map((_, k) => k);
    if (kingLeft) {
      let elig = free.filter((k) => hidden[k].back);
      if (elig.length === 0) elig = free.filter((k) => !hidden[k].moved);
      if (elig.length === 0) elig = free;
      const k = elig[Math.floor(rng() * elig.length)];
      assign[k] = 'king';
      free = free.filter((x) => x !== k);
    }
    let unmovedFree = shuffleWithRng(free.filter((k) => !hidden[k].moved), rng);
    let movedFree = free.filter((k) => hidden[k].moved);
    for (let m = 0; m < mines; m++) {
      const k = unmovedFree.length ? unmovedFree.pop() : movedFree.pop();
      if (k === undefined) break;
      assign[k] = 'mine';
    }
    const rest = shuffleWithRng([...unmovedFree, ...movedFree], rng);
    const numShuf = shuffleWithRng(nums, rng);
    rest.forEach((k, j) => { assign[k] = numShuf[j % Math.max(1, numShuf.length)] ?? 5; });
    assign.forEach((v, k) => counts[k].set(v, (counts[k].get(v) || 0) + 1));
  }
  const out = new Map();
  hidden.forEach((h, k) => {
    const d = new Map();
    for (const [v, c] of counts[k]) d.set(v, c / samples);
    out.set(h.i, d);
  });
  return out;
}

const point = (v) => new Map([[v, 1]]);

function expWorth(d) {
  let s = 0;
  for (const [v, p] of d) s += p * WORTH[v];
  return s;
}
const pKing = (d) => d.get('king') || 0;
const pMine = (d) => d.get('mine') || 0;

/** Joint battle outcome probabilities + conditioned survivor distributions. */
function battle(attD, defD, isMinus) {
  const res = { win: 0, lose: 0, both: 0, bounce: 0, defKing: 0, attKing: 0, winD: new Map(), loseD: new Map() };
  for (const [a, pa] of attD) {
    for (const [b, pb] of defD) {
      const p = pa * pb;
      if (p === 0) continue;
      const o = resolveBattle(a, b, isMinus);
      if (o === 'WIN') {
        if (b === 'king') res.defKing += p;
        else { res.win += p; res.winD.set(a, (res.winD.get(a) || 0) + p); }
      } else if (o === 'LOSE') {
        res.lose += p; res.loseD.set(b, (res.loseD.get(b) || 0) + p);
      } else if (o === 'LOSE_KING') res.attKing += p;
      else if (o === 'BOUNCE') res.bounce += p;
      else res.both += p;
    }
  }
  const norm = (m, t) => { if (t > 0) for (const [k, v] of m) m.set(k, v / t); };
  norm(res.winD, res.win);
  norm(res.loseD, res.lose);
  return res;
}

/** Internal search board: cells hold { owner, d (my belief), o (opponent's belief, for my pieces), moved }. */
function buildSearchBoard(view, myId, oppId, rng, samples) {
  const myHiddenToOpp = hiddenMarginals(view, myId, (p) => !p.revealed, rng, samples);
  const oppHidden = hiddenMarginals(view, oppId, (p) => p.val === '?', rng, samples);
  const cells = new Array(N).fill(null);
  for (let r = 0; r < NJ_ROWS; r++) {
    for (let c = 0; c < NJ_COLS; c++) {
      const p = view.board[r][c];
      if (!p) continue;
      const i = idx(r, c);
      if (p.owner === myId) {
        cells[i] = { owner: myId, d: point(p.val), o: myHiddenToOpp.get(i) || point(p.val), moved: p.moved };
      } else {
        const d = p.val === '?' ? (oppHidden.get(i) || point(5)) : point(p.val);
        cells[i] = { owner: oppId, d, o: d, moved: p.moved };
      }
    }
  }
  return cells;
}

function genMoves(cells, pid, fwd) {
  const moves = [];
  for (let i = 0; i < N; i++) {
    const p = cells[i];
    if (!p || p.owner !== pid) continue;
    if (pMine(p.d) >= 0.999) continue;
    const r = Math.floor(i / NJ_COLS), c = i % NJ_COLS;
    for (const [dr, dc] of [[0, -1], [0, 1], [fwd, 0], [fwd, -1], [fwd, 1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= NJ_ROWS || nc < 0 || nc >= NJ_COLS) continue;
      const t = cells[idx(nr, nc)];
      if (!t || t.owner !== pid) moves.push([i, idx(nr, nc)]);
    }
    const r1 = r + fwd, r2 = r + 2 * fwd;
    if (r2 >= 0 && r2 < NJ_ROWS && !cells[idx(r1, c)]) {
      const t = cells[idx(r2, c)];
      if (!t || t.owner !== pid) moves.push([i, idx(r2, c)]);
    }
  }
  return moves;
}

function withoutMine(d) {
  const pm = pMine(d);
  if (pm === 0) return d;
  if (pm >= 0.999) return d;
  const nd = new Map();
  for (const [v, p] of d) if (v !== 'mine') nd.set(v, p / (1 - pm));
  return nd;
}

/**
 * Expand a move into weighted child outcomes: [{ p, cells, terminal }] where terminal = +WIN/-WIN from `myId` view.
 * `useOppBelief`: when the mover is me, the opponent's knowledge of my piece doesn't matter for outcomes;
 * outcomes always use my belief `d` (my pieces are exact).
 */
function expand(cells, mv, myId) {
  const [from, to] = mv;
  const att = cells[from];
  const def = cells[to];
  const moverIsMe = att.owner === myId;
  const sign = moverIsMe ? 1 : -1;
  const movedAtt = { ...att, d: att.owner === myId ? att.d : withoutMine(att.d), moved: true };
  if (!def) {
    const nc = cells.slice();
    nc[to] = movedAtt; nc[from] = null;
    return [{ p: 1, cells: nc, terminal: 0 }];
  }
  const fr = Math.floor(from / NJ_COLS), fc = from % NJ_COLS;
  const tr = Math.floor(to / NJ_COLS), tc = to % NJ_COLS;
  const isMinus = MINUS_SQUARES.has(`${tr},${tc}`) || MINUS_SQUARES.has(`${fr},${fc}`);
  const b = battle(movedAtt.d, def.d, isMinus);
  const outs = [];
  if (b.defKing > 0) outs.push({ p: b.defKing, cells: null, terminal: sign * WIN });
  if (b.attKing > 0) outs.push({ p: b.attKing, cells: null, terminal: -sign * WIN });
  if (b.win > 0) {
    const nc = cells.slice();
    nc[to] = { ...movedAtt, d: b.winD, o: b.winD }; nc[from] = null;
    outs.push({ p: b.win, cells: nc, terminal: 0 });
  }
  if (b.lose > 0) {
    const nc = cells.slice();
    nc[to] = { ...def, d: b.loseD, o: b.loseD }; nc[from] = null;
    outs.push({ p: b.lose, cells: nc, terminal: 0 });
  }
  if (b.both > 0) {
    const nc = cells.slice();
    nc[to] = null; nc[from] = null;
    outs.push({ p: b.both, cells: nc, terminal: 0 });
  }
  if (b.bounce > 0) {
    const nc = cells.slice();
    nc[from] = { ...movedAtt, d: point('king'), o: point('king') };
    nc[to] = { ...def, d: point('king'), o: point('king') };
    outs.push({ p: b.bounce, cells: nc, terminal: 0 });
  }
  return outs;
}

/** Static evaluation from my perspective. */
function evaluate(cells, myId, p0Id, kingSafety) {
  let s = 0;
  let mySoldiers = 0, oppSoldiersExp = 0;
  let myKingIdx = -1;
  for (let i = 0; i < N; i++) {
    const p = cells[i];
    if (!p) continue;
    const r = Math.floor(i / NJ_COLS);
    const adv = p.owner === p0Id ? (NJ_ROWS - 1 - r) : r;
    if (p.owner === myId) {
      const v = p.d.keys().next().value;
      if (v === 'king') myKingIdx = i;
      if (typeof v === 'number') mySoldiers++;
      s += WORTH[v] + (typeof v === 'number' ? adv * 3 : 0);
      // Concealment value: an opponent unsure what my piece is can't target it precisely
      if (kingSafety && v !== 'king') s += (1 - Math.max(...p.o.values())) * 6;
    } else {
      const ew = expWorth(p.d);
      oppSoldiersExp += 1 - pMine(p.d) - pKing(p.d);
      s -= ew + adv * 3;
    }
  }
  if (mySoldiers === 0) return -WIN / 2;
  if (oppSoldiersExp < 0.05) return WIN / 2;
  if (kingSafety && myKingIdx >= 0) {
    // Penalize enemy pieces that can reach my King next move
    const kr = Math.floor(myKingIdx / NJ_COLS), kc = myKingIdx % NJ_COLS;
    const oppFwd = myId === p0Id ? 1 : -1;
    for (const [dr, dc] of [[0, -1], [0, 1], [-oppFwd, 0], [-oppFwd, -1], [-oppFwd, 1], [-2 * oppFwd, 0]]) {
      const r = kr + dr, c = kc + dc;
      if (r < 0 || r >= NJ_ROWS || c < 0 || c >= NJ_COLS) continue;
      const q = cells[idx(r, c)];
      if (q && q.owner !== myId) s -= 260 * (1 - pMine(q.d)) * (cells[myKingIdx].o.get('king') || 0.15) * 4;
    }
  }
  return s;
}

/** How the opponent perceives its own move: uses its belief `o` of my pieces. */
function oppPerceivedScore(cells, mv, myId, p0Id) {
  const [from, to] = mv;
  const att = cells[from];
  const def = cells[to];
  const r = Math.floor(to / NJ_COLS), rf = Math.floor(from / NJ_COLS);
  const advGain = (att.owner === p0Id ? (rf - r) : (r - rf)) * 3;
  if (!def) return advGain;
  const tr = Math.floor(to / NJ_COLS), tc = to % NJ_COLS;
  const fr = Math.floor(from / NJ_COLS), fc = from % NJ_COLS;
  const isMinus = MINUS_SQUARES.has(`${tr},${tc}`) || MINUS_SQUARES.has(`${fr},${fc}`);
  const b = battle(withoutMine(att.d), def.o, isMinus);
  return advGain + b.defKing * WIN * 0.02 - b.attKing * WIN * 0.02
    + b.win * expWorth(def.o) - b.lose * expWorth(att.d)
    + b.both * (expWorth(def.o) - expWorth(att.d));
}

function bestMyValue(cells, myId, oppId, p0Id, fwdMe, kingSafety) {
  const baseEval = evaluate(cells, myId, p0Id, kingSafety);
  const moves = genMoves(cells, myId, fwdMe);
  if (moves.length === 0) return -WIN / 2;
  let best = baseEval + 3; // quiet advance baseline without cloning 54 cells 35 times
  for (const mv of moves) {
    // Only full-expand tactical capture/battle moves at ply 3!
    if (!cells[mv[1]]) continue;
    let v = 0;
    for (const o of expand(cells, mv, myId)) {
      v += o.p * (o.terminal !== 0 ? o.terminal : evaluate(o.cells, myId, p0Id, kingSafety));
    }
    if (v > best) best = v;
  }
  return best;
}

/** Value of a position where it is the opponent's turn. */
function oppReplyValue(cells, myId, oppId, p0Id, cfg) {
  const fwdOpp = oppId === p0Id ? -1 : 1;
  const fwdMe = -fwdOpp;
  const moves = genMoves(cells, oppId, fwdOpp);
  if (moves.length === 0) return WIN / 2;
  const scored = moves.map((mv) => ({ mv, s: oppPerceivedScore(cells, mv, myId, p0Id) }));
  scored.sort((a, b) => b.s - a.s);
  const top = scored.slice(0, cfg.oppTopK);
  const weights = cfg.oppTopK === 1 ? [1] : [0.55, 0.25, 0.12, 0.08].slice(0, top.length);
  const wSum = weights.reduce((a, b) => a + b, 0);
  let total = 0;
  top.forEach(({ mv }, k) => {
    let v = 0;
    for (const o of expand(cells, mv, myId)) {
      if (o.terminal !== 0) { v += o.p * o.terminal; continue; }
      v += o.p * (cfg.depth >= 3
        ? bestMyValue(o.cells, myId, oppId, p0Id, fwdMe, cfg.kingSafety)
        : evaluate(o.cells, myId, p0Id, cfg.kingSafety));
    }
    total += (weights[k] / wSum) * v;
  });
  return total;
}

function mediumChoice(view, legalActions, rng) {
  const myId = view.viewerId;
  const fwd = myId === view.players[0].id ? -1 : 1;
  let best = legalActions[0], bestS = -Infinity;
  for (const act of legalActions) {
    const [fr, fc] = act.from;
    const [tr, tc] = act.to;
    const me = view.board[fr][fc];
    const def = view.board[tr][tc];
    let s = (tr - fr) * fwd * 12 + (rng() - 0.5) * 8;
    if (me.val === 'king') s -= 60;
    if (def) {
      const isMinus = MINUS_SQUARES.has(`${tr},${tc}`) || MINUS_SQUARES.has(`${fr},${fc}`);
      if (def.val === 'king') s += 9000;
      else if (def.val === 'mine') s -= 400;
      else if (def.val !== '?' && typeof me.val === 'number') {
        const out = resolveBattle(me.val, def.val, isMinus);
        s += out === 'WIN' ? 250 : out === 'BOTH_DIE' ? -20 : -250;
      } else if (typeof me.val === 'number') {
        s += isMinus ? (me.val <= 3 ? 85 : -30) : (me.val <= 3 || me.val >= 8 ? 40 : 10);
      }
    }
    if (s > bestS) { bestS = s; best = act; }
  }
  return best;
}

export function chooseNumberChessAction(view, legalActions, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legalActions, rng, 'Number Chess');

  // MEDIUM: 1-ply meta heuristic (scout with strong numbers, favour low numbers on Minus squares, guard King). No lookahead.
  if (difficulty === 'medium') {
    return makeDecision(mediumChoice(view, legalActions, rng), {
      tier: 'medium', strategy: 'meta_1ply_scout', depthOrRollouts: 0, reasoning: '1-ply Minus-zone & scout heuristic.',
    });
  }

  const myId = view.viewerId;
  const oppId = view.players.find((p) => p.id !== myId).id;
  const p0Id = view.players[0].id;
  const cfg2Ply = difficulty === 'impossible'
    ? { depth: 2, oppTopK: 2, kingSafety: true, samples: 120 }
    : { depth: 2, oppTopK: 1, kingSafety: false, samples: 60 };

  const cells = buildSearchBoard(view, myId, oppId, rng, cfg2Ply.samples);
  const prelim = legalActions.map((act) => {
    const mv = [idx(act.from[0], act.from[1]), idx(act.to[0], act.to[1])];
    let v = 0;
    for (const o of expand(cells, mv, myId)) {
      v += o.p * (o.terminal !== 0 ? o.terminal : oppReplyValue(o.cells, myId, oppId, p0Id, cfg2Ply));
    }
    return { act, mv, v: v + rng() * 0.4 };
  });
  prelim.sort((a, b) => b.v - a.v);

  let bestAct = prelim[0].act;
  let bestVal = prelim[0].v;

  // IMPOSSIBLE refines the top 6 candidates with 3-ply tactical battle verification!
  if (difficulty === 'impossible') {
    const cfg3Ply = { depth: 3, oppTopK: 2, kingSafety: true };
    bestVal = -Infinity;
    for (const cand of prelim.slice(0, 6)) {
      let v = 0;
      for (const o of expand(cells, cand.mv, myId)) {
        v += o.p * (o.terminal !== 0 ? o.terminal : oppReplyValue(o.cells, myId, oppId, p0Id, cfg3Ply));
      }
      if (v > bestVal) { bestVal = v; bestAct = cand.act; }
    }
  }
  const cfg = difficulty === 'impossible' ? { depth: 3, samples: 120 } : { depth: 2, samples: 60 };

  return makeDecision(bestAct, {
    tier: difficulty,
    strategy: difficulty === 'impossible' ? 'bayesian_belief_expectimax_3ply' : 'bayesian_belief_lookahead_2ply',
    perfectionMode: difficulty === 'impossible' ? PERFECTION_MODES.ISMCTS_APPROX : null,
    depthOrRollouts: `${cfg.depth}-ply belief expectimax (${cfg.samples} setup samples)`,
    evalScore: Math.round(bestVal),
    reasoning: `Bayesian piece beliefs (mines can't move, King starts on back row) + ${cfg.depth}-ply expectimax modelling the opponent's own uncertainty.`,
  });
}
