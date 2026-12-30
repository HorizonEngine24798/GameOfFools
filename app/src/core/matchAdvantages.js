import { createRng } from './rng.js';

export const SOLO_ADVANTAGE_PIECES = 12;

const CHIP_GAMES = new Set(['minus_auction', 'scamming_horse_race', 'seed_poker', 'coop_holdem', 'doubt_yutnori']);
const FINISH_OFFERS = [
  { id: 'finish_boost', label: 'Finish boost', cost: 2, detail: 'Add one ranking point at settlement. Each distinct table score is one ranking point apart.' },
  { id: 'finish_insurance', label: 'Last-place insurance', cost: 1, detail: 'Add one ranking point at settlement if your table score is among the lowest.' },
];

// A preview key identifies the exact information sold. Advancing the game can make new previews available.
function previews(state, id) {
  switch (state.gameId) {
    case 'minus_auction':
      return state.deck.slice().reverse().map((cube, index) => ({
        key: `cube:${state.deck.length - index}`, text: `Upcoming cube ${index + 1}: ${cube}`,
      }));
    case 'open_pass':
      return state.decks[id].map((card, index) => ({
        key: `card:${state.decks[id].length - index}`, text: `Upcoming card ${index + 1}: ${card.val}`,
      }));
    case 'scamming_horse_race':
      return [4, 3, 2, 1].map((index) => ({ key: `horse:${index}`, text: `Horse ${state.ranking[index]} finishes #${index + 1}.` }));
    case 'zombie_game':
      return state.players.filter((player) => player.id !== id).map((player) => ({
        key: `contact:${state.round}:${player.id}`,
        text: `Round ${state.round} scan: ${player.displayName} is ${state.infected[player.id] ? 'infected' : 'uninfected'}.`,
      }));
    case 'stormy_stock_market':
      return Object.entries(state.newsSchedule[state.round - 1]).filter(([ticker]) => ticker !== state.clues[id])
        .map(([ticker, delta]) => ({ key: `ticker:${state.round}:${ticker}`, text: `Round ${state.round} news: ${ticker} changes by ${delta}.` }));
    case 'miner_game':
      return state.bag.slice().reverse().map((item, index) => ({
        key: `haul:${state.bag.length - index}`, text: `Upcoming draw ${index + 1}: ${item.type}.`,
      }));
    case 'how_much': {
      const target = state.targets[state.round - 1];
      return [
        { key: `target_band:${state.round}`, text: `Round ${state.round} target is between ${target - target % 10} and ${target - target % 10 + 9}.` },
        { key: `target:${state.round}`, text: `Round ${state.round} target is ${target}.` },
      ];
    }
    case 'seed_poker':
      return state.deck.slice().reverse().map((card, index) => ({
        key: `seed:${state.round}:${state.deck.length - index}`, text: `Upcoming draw ${index + 1}: ${card}.`,
      }));
    case 'coop_holdem':
      return state.players.filter((player) => player.id !== id && !state.folded[player.id]).map((player) => ({
        key: `hand:${state.round}:${player.id}`, text: `Hand ${state.round}: ${player.displayName} holds ${state.hole[player.id].join(' and ')}.`,
      }));
    case 'doubt_yutnori':
      return state.subPhase === 'doubt_check' ? [{ key: `roll:${state.rngStep}`, text: `Actual roll: ${state.secretRoll}.` }] : [];
    case 'rules_race': {
      const rng = createRng(state.seed + (state.rngStep + 1) * 4441);
      return [{ key: `move:${state.rngStep}`, text: `Your roll on this turn would move ${1 + Math.floor(rng() * 3)} spaces.` }];
    }
    default:
      return [];
  }
}

const PREVIEW_LABELS = {
  minus_auction: 'Scout an upcoming cube', open_pass: 'Read an upcoming card',
  scamming_horse_race: 'Commission a finish report', zombie_game: 'Scan a contestant',
  stormy_stock_market: 'Buy a news tip', miner_game: 'Scan an upcoming draw',
  how_much: 'Buy a valuation', seed_poker: 'Read an upcoming draw', coop_holdem: 'Read an opposing hand',
  doubt_yutnori: 'Verify the roll', rules_race: 'Read your next roll',
};

export class MatchAdvantages {
  #receipts = new Map();

  receiptsFor(playerId) {
    return this.#receipts.get(playerId) || [];
  }

  #options(state, playerId) {
    const options = FINISH_OFFERS.slice();
    if (CHIP_GAMES.has(state.gameId)) {
      options.push({ id: 'chip_reserve', label: 'Chip reserve', cost: 1, detail: 'Add three chips to your current stack.', field: 'chips', amount: 3 });
    }
    if (state.gameId === 'stormy_stock_market') {
      options.push({ id: 'working_capital', label: 'Working capital', cost: 1, detail: 'Add three cash to your trading balance.', field: 'cash', amount: 3 });
    }
    const purchased = new Set(this.receiptsFor(playerId).map(({ key }) => key));
    const preview = previews(state, playerId).find(({ key }) => !purchased.has(key));
    if (preview) {
      options.push({ id: 'scout', label: PREVIEW_LABELS[state.gameId], cost: 2,
        detail: 'Reveal one new piece of game information privately.', preview });
    }
    return options;
  }

  offers(state, playerId) {
    return this.#options(state, playerId).map(({ id, label, cost, detail }) => ({ id, label, cost, detail }));
  }

  purchase(state, playerId, id, balance) {
    const option = this.#options(state, playerId).find((offer) => offer.id === id);
    if (!option || !Number.isSafeInteger(balance) || balance < option.cost) throw new Error('This advantage is unavailable.');
    const { label, cost, preview, field, amount } = option;
    const nextState = field ? { ...state, [field]: { ...state[field], [playerId]: state[field][playerId] + amount } } : state;
    const receipt = { id, label, cost, ...(preview && { key: preview.key, clue: preview.text }) };
    this.#receipts.set(playerId, [...this.receiptsFor(playerId), receipt]);
    return { nextState, receipt, balance: balance - cost };
  }

  resolve(results) {
    if (!results || !this.#receipts.size) return results;
    const baseScores = results.scores;
    const bands = [...new Set(Object.values(baseScores))].sort((a, b) => a - b);
    const rankingPoints = {};
    const advantagePoints = {};
    for (const [playerId, score] of Object.entries(baseScores)) {
      const band = bands.indexOf(score);
      const bonus = this.receiptsFor(playerId).filter(({ id }) => id === 'finish_boost' ||
        (id === 'finish_insurance' && band === 0)).length;
      rankingPoints[playerId] = band + bonus;
      advantagePoints[playerId] = bonus;
    }
    if (!Object.values(advantagePoints).some(Boolean)) return results;
    const best = Math.max(...Object.values(rankingPoints));
    const winners = Object.keys(rankingPoints).filter((playerId) => rankingPoints[playerId] === best);
    const sameWinners = winners.length === results.winners.length && winners.every((id) => results.winners.includes(id));
    return { ...results, winners, isDraw: sameWinners ? results.isDraw : winners.length > 1, scores: rankingPoints,
      baseScores, advantagePoints, reason: 'Finish advantages applied to the table scores.' };
  }
}
