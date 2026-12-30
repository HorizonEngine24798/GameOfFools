const option = (label, detail, config) => ({ label, detail, config });

const shorter = (rounds, key = 'rounds') => ({
  label: 'Match length',
  key,
  unit: 'rounds',
  options: { short: option(`${rounds} rounds`, `Play up to ${rounds} scheduled rounds.`, { [key]: rounds }) },
});

const stack = (size) => ({
  label: 'Starting stack',
  key: 'startingChips',
  unit: 'chips',
  options: { deep: option(`${size} chips`, `Each player starts with ${size} chips.`, { startingChips: size }) },
});

const variants = {
  black_and_white: {
    label: 'Opening lead',
    standard: 'Random',
    options: { first_seat: option('Seat 1', 'Seat 1 leads the opening round.', { starterId: 'p1' }) },
  },
  black_and_white_2: shorter(5, 'totalRounds'),
  betting_black_and_white: stack(45),
  indian_poker: stack(45),
  indian_holdem: stack(35),
  double_sided_poker: stack(45),
  betting_rps: {
    label: 'Draw wagers',
    standard: 'Allowed',
    options: { decisive: option('Disabled', 'The bettor can predict a win or loss. Draw wagers are disabled.', { allowDrawBet: false }) },
  },
  seed_poker: stack(30),
  coop_holdem: stack(40),
  equation_hi_lo: stack(30),
  monorail: {
    label: 'Track supply',
    key: 'trackTiles',
    unit: 'track tiles',
    options: { extended: option('20 track tiles', 'The track supply starts with 20 tiles.', { trackTiles: 20 }) },
  },
  hexagon: shorter(3),
  memory_maze: {
    label: 'Maze walls',
    key: 'wallCount',
    unit: 'walls',
    options: { open_maze: option('24 walls', 'The maze starts with 24 walls.', { wallCount: 24 }) },
  },
  gyul_hap: shorter(3, 'totalRounds'),
  rules_race: {
    label: 'Target score',
    key: 'targetScore',
    unit: 'points',
    options: { sprint: option('10 points', 'The winning target is 10 points.', { targetScore: 10 }) },
  },
  formula_game: shorter(3),
  mystery_sign: shorter(3),
  chain_auction: {
    label: 'Auction budget',
    key: 'startingCoins',
    unit: 'coins',
    options: { high_budget: option('30 coins', 'Each player starts with 30 coins.', { startingCoins: 30 }) },
  },
  minus_auction: stack(12),
  abundance_and_famine: shorter(3),
  '1_2_3_game': shorter(3),
  sun_moon_star: shorter(5),
  miner_game: shorter(3),
  fruit_store: shorter(3),
  how_much: shorter(3),
  middle_race: shorter(4),
  quattro: shorter(3),
  five_five_game: shorter(3),
  scamming_horse_race: shorter(2),
  stormy_stock_market: shorter(3),
  food_chain_game: shorter(2),
  zombie_game: shorter(2),
  virus_game: shorter(3),
};

export function getVariantChoices(gameId) {
  return Object.hasOwn(variants, gameId) ? variants[gameId] : null;
}

export function getMatchVariant(gameId, id) {
  const choices = getVariantChoices(gameId)?.options;
  return choices && Object.hasOwn(choices, id) ? { id, ...choices[id] } : null;
}
