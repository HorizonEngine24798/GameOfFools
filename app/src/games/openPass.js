import { createRng, shuffleWithRng } from '../core/rng.js';

/**
 * Authentic Open, Pass (The Genius S1 Ep 7):
 * - 20-card personal deck with color-coded backs:
 *   • 'black' (8 cards): low numbers [1, 2, 3, 4, 5] & ['+', '+', '-']
 *   • 'red'   (6 cards): mid numbers [5, 6, 7, 8] & ['+', '*']
 *   • 'blue'  (6 cards): high numbers [7, 8, 9, 10] & ['*', '*']
 * - Table has 10 Expression Slots. Up to 10 Passes allowed (20 cards = 10 OPEN + up to 10 PASS).
 * - Evaluation rule from broadcast:
 *   • Adjacent numbers or adjacent symbols collapse to ONLY the leftmost one (duplicates discarded!).
 *   • If the final (10th) opened card is a symbol, the number immediately before it becomes 0 (and trailing symbol is dropped)!
 *   • Valid alternating expression evaluates with standard PEMDAS (* before + and -).
 */
export function buildOpenPassDeck(rng) {
  const raw = [
    { kind: 'num', val: 1, back: 'black' },
    { kind: 'num', val: 2, back: 'black' },
    { kind: 'num', val: 3, back: 'black' },
    { kind: 'num', val: 4, back: 'black' },
    { kind: 'num', val: 5, back: 'black' },
    { kind: 'op', val: '+', back: 'black' },
    { kind: 'op', val: '+', back: 'black' },
    { kind: 'op', val: '-', back: 'black' },

    { kind: 'num', val: 5, back: 'red' },
    { kind: 'num', val: 6, back: 'red' },
    { kind: 'num', val: 7, back: 'red' },
    { kind: 'num', val: 8, back: 'red' },
    { kind: 'op', val: '+', back: 'red' },
    { kind: 'op', val: '*', back: 'red' },

    { kind: 'num', val: 7, back: 'blue' },
    { kind: 'num', val: 8, back: 'blue' },
    { kind: 'num', val: 9, back: 'blue' },
    { kind: 'num', val: 10, back: 'blue' },
    { kind: 'op', val: '*', back: 'blue' },
    { kind: 'op', val: '*', back: 'blue' },
  ];
  return shuffleWithRng(raw, rng);
}

export function evaluateOpenPassSlots(slots) {
  if (!slots || slots.length === 0) return { value: 0, text: '0' };
  const items = slots.map((c) => ({ ...c }));

  // Broadcast penalty: if 10th slot is an operator, number before it becomes 0!
  if (items.length === 10 && items[9].kind === 'op') {
    for (let k = 8; k >= 0; k--) {
      if (items[k].kind === 'num') {
        items[k] = { ...items[k], val: 0 };
        break;
      }
    }
  }

  // Collapse adjacent same-kind cards (keep leftmost!)
  const collapsed = [];
  for (const c of items) {
    if (collapsed.length === 0) {
      if (c.kind === 'num') collapsed.push(c); // Leading operator before any number is ignored
      continue;
    }
    if (c.kind !== collapsed[collapsed.length - 1].kind) {
      collapsed.push(c);
    }
  }
  if (collapsed.length > 0 && collapsed[collapsed.length - 1].kind === 'op') {
    collapsed.pop();
  }
  if (collapsed.length === 0) return { value: 0, text: '0' };

  const text = collapsed.map((c) => (c.val === '*' ? '×' : c.val)).join(' ');

  // PEMDAS: resolve '*' first, then '+' and '-'
  const addTerms = [];
  const addOps = [];
  let curVal = collapsed[0].val;
  for (let i = 1; i + 1 < collapsed.length; i += 2) {
    const op = collapsed[i].val;
    const nxt = collapsed[i + 1].val;
    if (op === '*') {
      curVal *= nxt;
    } else {
      addTerms.push(curVal);
      addOps.push(op);
      curVal = nxt;
    }
  }
  addTerms.push(curVal);

  let total = addTerms[0];
  for (let i = 0; i < addOps.length; i++) {
    total = addOps[i] === '+' ? total + addTerms[i + 1] : total - addTerms[i + 1];
  }
  return { value: total, text };
}

export const openPassGame = {
  id: 'open_pass',
  name: 'Open, Pass',
  minPlayers: 7,
  maxPlayers: 16,
  defaultConfig: { maxSlots: 10, maxPasses: 10 },

  createInitialState(players, seed) {
    const rng = createRng(seed);
    const decks = {};
    const slots = {};
    const passesLeft = {};
    const passedBacks = {};
    for (const p of players) {
      decks[p.id] = buildOpenPassDeck(rng);
      slots[p.id] = [];
      passesLeft[p.id] = 10;
      passedBacks[p.id] = [];
    }
    return {
      gameId: this.id,
      players: players.map((p) => ({ ...p })),
      decks, // SECRET card faces (only top card's back color is visible before OPEN)!
      slots,
      passesLeft,
      passedBacks,
      turnIdx: 0,
      turnPlayerId: players[0].id,
      phase: 'playing',
    };
  },

  getLegalActions(state, playerId) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) return [];
    const needSlots = 10 - state.slots[playerId].length;
    const cardsLeft = state.decks[playerId].length;
    if (needSlots <= 0 || cardsLeft <= 0) return [];

    const acts = [{ type: 'OPEN' }];
    // Can only PASS if remaining cards after passing is still >= needSlots AND passesLeft > 0!
    if (state.passesLeft[playerId] > 0 && cardsLeft > needSlots) {
      acts.push({ type: 'PASS_CARD' });
    }
    return acts;
  },

  applyAction(state, playerId, action) {
    if (state.phase !== 'playing' || state.turnPlayerId !== playerId) throw new Error('Not your turn');
    const decks = { ...state.decks, [playerId]: state.decks[playerId].slice() };
    const slots = { ...state.slots, [playerId]: state.slots[playerId].slice() };
    const passesLeft = { ...state.passesLeft };
    const passedBacks = { ...state.passedBacks, [playerId]: (state.passedBacks?.[playerId] || []).slice() };

    const top = decks[playerId].shift();
    if (action.type === 'OPEN') {
      slots[playerId].push(top);
    } else if (action.type === 'PASS_CARD') {
      if (passesLeft[playerId] <= 0 || decks[playerId].length < 10 - slots[playerId].length) {
        throw new Error('Cannot pass — must fill remaining expression slots');
      }
      passesLeft[playerId] -= 1;
      passedBacks[playerId].push(top.back);
    } else {
      throw new Error('Unknown action');
    }

    // Advance to next player who still has < 10 slots filled
    const n = state.players.length;
    let nextIdx = (state.turnIdx + 1) % n;
    let found = false;
    for (let k = 0; k < n; k++) {
      const idx = (state.turnIdx + 1 + k) % n;
      const pid = state.players[idx].id;
      if (slots[pid].length < 10 && decks[pid].length > 0) {
        nextIdx = idx;
        found = true;
        break;
      }
    }

    return {
      nextState: {
        ...state,
        decks,
        slots,
        passesLeft,
        passedBacks,
        turnIdx: nextIdx,
        turnPlayerId: found ? state.players[nextIdx].id : null,
        phase: found ? 'playing' : 'finished',
      },
      events: [{ type: action.type, playerId }],
    };
  },

  getPlayerView(state, viewerId) {
    const scores = {};
    const expressions = {};
    const redactedSlots = {};
    const slotCounts = {};
    const passedCounts = {};
    for (const p of state.players) {
      slotCounts[p.id] = state.slots[p.id].length;
      passedCounts[p.id] = 10 - state.passesLeft[p.id];
      if (state.phase === 'finished' || p.id === viewerId) {
        const ev = evaluateOpenPassSlots(state.slots[p.id]);
        scores[p.id] = ev.value;
        expressions[p.id] = ev.text;
        redactedSlots[p.id] = state.slots[p.id];
      } else {
        scores[p.id] = '?';
        expressions[p.id] = `${state.slots[p.id].length}/10 sealed`;
        redactedSlots[p.id] = [];
      }
    }
    const myDeck = viewerId ? state.decks[viewerId] : [];
    const myPassedBacks = viewerId ? (state.passedBacks?.[viewerId] || []) : [];
    const remainingBackCounts = { black: 8, red: 6, blue: 6 };
    if (viewerId) {
      for (const c of state.slots[viewerId]) remainingBackCounts[c.back]--;
      for (const b of myPassedBacks) remainingBackCounts[b]--;
    }
    return {
      gameId: state.gameId,
      viewerId,
      players: state.players,
      slots: redactedSlots,
      slotCounts,
      passedCounts,
      myPassedBacks,
      remainingBackCounts,
      myDeckRemaining: myDeck.length,
      expressions,
      scores,
      myNextBackColor: myDeck.length > 0 ? myDeck[0].back : null,
      myPassesLeft: viewerId ? state.passesLeft[viewerId] : 0,
      turnPlayerId: state.turnPlayerId,
      phase: state.phase,
    };
  },

  isTerminal(state) { return state.phase === 'finished'; },

  getResults(state) {
    if (state.phase !== 'finished') return null;
    const scores = {};
    let best = -Infinity;
    for (const p of state.players) {
      const s = evaluateOpenPassSlots(state.slots[p.id]).value;
      scores[p.id] = s;
      if (s > best) best = s;
    }
    const winners = state.players.filter((p) => scores[p.id] === best).map((p) => p.id);
    return { winners, scores, isDraw: winners.length > 1 };
  },
};
