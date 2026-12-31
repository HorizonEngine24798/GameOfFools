import { PLAYABLE_GAMES } from '../core/registry.js';
import { AI_DIFFICULTIES } from '../core/types.js';
import { localizeGameName } from '../data/catalog.js';
import { getRulesDoc } from '../data/rulesDocs.js';
import { normalizeGameSearch } from './gamePicker.js';

const FILTERS = [
  ['all', 'All games'],
  ['1v1_elimination', 'Duels'],
  ['small_multiplayer_elimination_3_to_6', 'Small tables'],
  ['many_multiplayer_elimination_7_plus', 'Arenas'],
  ['cards', 'Cards &amp; wagers'],
];

const CARD_GAMES = new Set([
  'indian_poker', 'indian_holdem', 'double_sided_poker', 'seed_poker', 'coop_holdem',
  'equation_hi_lo', 'sun_moon_star', 'quattro', '1_2_3_game', 'open_pass',
  'betting_rps', 'formula_game', 'chain_auction', 'scamming_horse_race',
]);

const GAME_TYPES = {
  '1v1_elimination': ['Duel', 'duel'],
  'small_multiplayer_elimination_3_to_6': ['Small table', 'table'],
  'many_multiplayer_elimination_7_plus': ['Arena', 'arena'],
};

const DIFFICULTY_HINTS = {
  easy: 'Room to learn the controls and try ideas.',
  medium: 'Opponents look for strong immediate moves.',
  hard: 'Opponents plan ahead where the game allows.',
  impossible: 'The strongest built-in opponents.',
};

export function renderLobby(container, state, callbacks) {
  const { allGames, themeModes, themeMode, selectedDifficulty } = state;
  const games = allGames.filter((game) => Object.hasOwn(PLAYABLE_GAMES, game.id));
  const titleFor = (game) => localizeGameName(game.id, game.name, themeModes, themeMode);
  const searchIndex = new Map(games.map((game) => [game.id, normalizeGameSearch(
    [titleFor(game), game.name, game.core_mechanic, game.source_show, PLAYABLE_GAMES[game.id].aiFamily].join(' ')
  )]));
  const featured = games.find((game) => game.id === 'black_and_white');
  container.innerHTML = `
    <section class="club-hero">
      <div class="club-hero-content">
        <h1>Take a seat.</h1>
        <p>${games.length} strategy games, from quick duels to full tables. Try an opening, then take on the AI.</p>
        <div class="club-actions">
          <button class="btn club-cta" data-practice="${featured.id}">Try ${titleFor(featured)} <span aria-hidden="true">↗</span></button>
          <a class="club-hero-link" href="#game-library">Browse games <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <div class="club-hero-art" aria-hidden="true">
        <div class="hero-orbit"></div>
        <div class="hero-piece hero-piece-back"><i></i><i></i><i></i></div>
        <div class="hero-piece hero-piece-front"><i></i><i></i></div>
        <div class="hero-counter"></div>
      </div>
    </section>

    <section class="game-library" id="game-library" aria-labelledby="library-title">
      <div class="club-section-head">
        <div><h2 id="library-title">Game library</h2><p id="catalog-count" role="status"></p></div>
        <div class="solo-difficulty">
          <label for="solo-difficulty">AI difficulty</label>
          <select class="search-input" id="solo-difficulty" aria-describedby="difficulty-hint">
            ${AI_DIFFICULTIES.map((d) => `<option value="${d.id}" ${d.id === selectedDifficulty ? 'selected' : ''}>${d.label}</option>`).join('')}
          </select>
          <span id="difficulty-hint">${DIFFICULTY_HINTS[selectedDifficulty]}</span>
        </div>
      </div>
      <div class="library-tools">
        <div class="club-segment" role="group" aria-label="Filter games">
          ${FILTERS.map(([id, label]) => `<button data-filter="${id}" aria-pressed="${state.filter === id}">${label}</button>`).join('')}
        </div>
        <input id="lobby-search" type="search" class="search-input" placeholder="Search games…" aria-label="Search games by title, show, or mechanic">
      </div>
      <div class="catalog-grid" id="catalog-grid"></div>
    </section>
  `;

  const search = container.querySelector('#lobby-search');
  search.value = state.searchQuery || '';
  const grid = container.querySelector('#catalog-grid');

  function updateCards() {
    const words = normalizeGameSearch(search.value).split(/\s+/);
    const results = games.filter((g) => (
      (state.filter === 'all' || g.category === state.filter || (state.filter === 'cards' && CARD_GAMES.has(g.id)))
      && words.every((word) => searchIndex.get(g.id).includes(word))
    ));
    container.querySelector('#catalog-count').textContent = `${results.length} of ${games.length} games`;
    grid.innerHTML = results.map((g) => {
      const { minPlayers: min, maxPlayers: max } = PLAYABLE_GAMES[g.id].module;
      const [type, style] = GAME_TYPES[g.category];
      return `
        <article class="game-card club-game-card" data-game="${g.id}">
          <div class="game-card-heading">
            <span class="game-emblem game-emblem-${style}" aria-hidden="true"></span>
            <div><span class="game-kind">${type}</span><h3 id="title-${g.id}">${titleFor(g)}</h3></div>
            <span class="seat-count">${min === max ? min : `${min}–${max}`} players</span>
          </div>
          <p>${getRulesDoc(g.id).objective}</p>
          <div class="club-actions">
            <button class="btn btn-primary" data-play="${g.id}" aria-describedby="title-${g.id}">Play vs AI</button>
            <button class="btn" data-practice="${g.id}" aria-describedby="title-${g.id}">How to Play</button>
          </div>
        </article>`;
    }).join('') || '<p class="surface-card">No games match your filters. Try a different search or category.</p>';
  }

  updateCards();
  search.addEventListener('input', () => {
    state.searchQuery = search.value;
    updateCards();
  });
  container.querySelectorAll('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      state.filter = button.dataset.filter;
      container.querySelectorAll('[data-filter]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      updateCards();
    });
  });
  container.querySelector('#solo-difficulty').addEventListener('change', (event) => {
    state.selectedDifficulty = event.target.value;
    container.querySelector('#difficulty-hint').textContent = DIFFICULTY_HINTS[state.selectedDifficulty];
  });
  function playFromButton(event) {
    const button = event.target.closest('button');
    if (button?.dataset.play) callbacks.onStartGame(button.dataset.play, button);
    if (button?.dataset.practice) callbacks.onPractice(button.dataset.practice, button);
  }
  grid.addEventListener('click', playFromButton);
  container.querySelector('.club-hero').addEventListener('click', playFromButton);
}
