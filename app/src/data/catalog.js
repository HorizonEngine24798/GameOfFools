const NAME_TO_ID = {
  'Black and White': 'black_and_white',
  'Black and White 2': 'black_and_white_2',
  'Betting Black and White': 'betting_black_and_white',
  'Indian Poker': 'indian_poker',
  "Indian Hold'em": 'indian_holdem',
  'Double-Sided Poker': 'double_sided_poker',
  'Betting Rock Paper Scissors': 'betting_rps',
  'Twelve Chess (Animal Chess)': 'twelve_chess',
  'Monorail': 'monorail',
  'Quattro': 'quattro',
  'Find a Set (Gyul! Hap!)': 'gyul_hap',
  'Same Picture Hunt / Same Number Hunt': 'same_picture_number_hunt',
  'Memory Maze': 'memory_maze',
  'Laser Chess': 'laser_chess',
  'Mystery Sign': 'mystery_sign',
  'Number Chess': 'number_chess',
  'Sun, Moon, and Star': 'sun_moon_star',
  'Strategy Yutnori': 'strategy_yutnori',
  "Nine Men's Morris (Final Match)": 'nine_mens_morris',
  'Hexagon (Final Match)': 'hexagon',
  'Minus Auction / Minus Auction 2': 'minus_auction',
  'Chain Auction': 'chain_auction',
  'Expression Auction': 'expression_auction',
  '5:5 Game': 'five_five_game',
  'Seed Poker': 'seed_poker',
  "Coop Hold'em": 'coop_holdem',
  'How Much?': 'how_much',
  'Doubt Yutnori': 'doubt_yutnori',
  'Equation Hi-Lo': 'equation_hi_lo',
  'Formula Game / Strategy Formula Game': 'formula_game',
  'Food Chain Game': 'food_chain_game',
  'Zombie Game': 'zombie_game',
  '1, 2, 3 Game': '1_2_3_game',
  'Abundance and Famine': 'abundance_and_famine',
  'Scamming Horse Race': 'scamming_horse_race',
  'Open, Pass': 'open_pass',
  'Fruit Store': 'fruit_store',
  'Jury Game': 'jury_game',
  'Middle Race': 'middle_race',
  'Swords and Shields': 'swords_and_shields',
  'Miner Game': 'miner_game',
  'Stormy Stock Market': 'stormy_stock_market',
  'Virus Game': 'virus_game',
  'Rules Race': 'rules_race',
  'Distribution Game': 'distribution_game',
};

export async function loadPlatformData() {
  const [gamesRes, themeRes, broadcastRes] = await Promise.all([
    fetch(new URL('../../data/games.json', import.meta.url)),
    fetch(new URL('../../data/theme_modes.json', import.meta.url)),
    fetch(new URL('../../data/broadcast_matches.json', import.meta.url)),
  ]);
  const gamesJson = await gamesRes.json();
  const themeJson = await themeRes.json();
  const broadcastJson = await broadcastRes.json();

  const allGames = [];
  const categories = [
    { key: '1v1_elimination', label: '1v1 Elimination (20)' },
    { key: 'small_multiplayer_elimination_3_to_6', label: 'Small Multiplayer 3–6 (10)' },
    { key: 'many_multiplayer_elimination_7_plus', label: 'Large Multiplayer 7–16 (15)' },
  ];

  for (const cat of categories) {
    for (const g of gamesJson[cat.key] || []) {
      const id = NAME_TO_ID[g.name] || g.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
      allGames.push({
        ...g,
        id,
        category: cat.key,
        categoryLabel: cat.label,
      });
    }
  }

  return {
    allGames,
    themeModes: themeJson,
    broadcastMatches: broadcastJson.matches || [],
  };
}

export function localizeGameName(gameId, fallbackName, themeModes, mode) {
  const entry = themeModes?.games?.[gameId];
  if (entry && entry[mode]?.name) return entry[mode].name;
  return fallbackName;
}

export function localizeTerm(gameId, termKey, fallback, themeModes, mode) {
  const entry = themeModes?.games?.[gameId]?.[mode]?.terms;
  if (entry && entry[termKey]) return entry[termKey];
  const globalEntry = themeModes?.global_terms?.[termKey];
  if (globalEntry && globalEntry[mode]) return globalEntry[mode];
  return fallback;
}
