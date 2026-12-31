import { PLAYABLE_GAMES } from '../core/registry.js';
import { makePlayerMeta } from '../core/types.js';
import { localizeGameName } from '../data/catalog.js';
import { getRulesDoc } from '../data/rulesDocs.js';
import { BOARD_RENDERERS } from './boards/index.js';
import { buildExample, VIEWER } from './tutorialScenario.js';
import { TUTORIAL_CONTENT } from './tutorialContent.js';
import { soundFx } from './sound.js';

const examples = new Map();
const escape = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function normalizeGameSearch(value) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replaceAll('&', ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function gameTitle(id, { themeModes, themeMode } = {}) {
  return localizeGameName(id, PLAYABLE_GAMES[id].module.name, themeModes, themeMode);
}

export function seatRange(game) {
  return game.minPlayers === game.maxPlayers
    ? `${game.minPlayers} players`
    : `${game.minPlayers}–${game.maxPlayers} players`;
}

export function renderGameChoice(id, gameId, theme, { disabled = false } = {}) {
  return `
    <button type="button" class="btn game-choice" id="${id}" aria-haspopup="dialog" ${disabled ? 'disabled' : ''}>
      <span><strong>${escape(gameTitle(gameId, theme))}</strong><small>${seatRange(PLAYABLE_GAMES[gameId].module)}</small></span>
      <span>Change game</span>
    </button>`;
}

export function mountGamePreview(root, gameId, theme = {}) {
  const doc = getRulesDoc(gameId);
  root.innerHTML = `
    <div class="game-preview" aria-hidden="true" inert><div class="game-preview-stage"></div></div>
    <p class="game-preview-goal">${escape(doc.objective)}</p>`;
  if (!examples.has(gameId)) {
    if (Object.hasOwn(TUTORIAL_CONTENT, gameId)) {
      const { frames } = buildExample(gameId);
      examples.set(gameId, frames[1]?.resolved ? frames[0] : frames[1]);
    } else {
      const game = PLAYABLE_GAMES[gameId].module;
      const players = Array.from({ length: game.minPlayers }, (_, index) => makePlayerMeta(index, `Player ${index + 1}`));
      const state = game.createInitialState(players, 4242);
      examples.set(gameId, { view: game.getPlayerView(state, VIEWER), legal: game.getLegalActions(state, VIEWER) });
    }
  }
  const frame = examples.get(gameId);
  // A preview gets its own board instance and carries no state from a live table.
  const stage = root.querySelector('.game-preview-stage');
  BOARD_RENDERERS[gameId](stage, frame.view, frame.legal, () => {}, { ...theme, humanId: VIEWER, tutorial: true });
  stage.querySelectorAll('[id], [for]').forEach((element) => {
    element.removeAttribute('id');
    element.removeAttribute('for');
  });
  stage.querySelectorAll('button, input, select, textarea').forEach((control) => {
    control.disabled = true;
    if (control.tagName === 'BUTTON') control.type = 'button';
  });
}

export function openGamePicker(trigger, currentId, { theme = {}, minimumSeats = 1, onSelect }) {
  const page = trigger.ownerDocument;
  const dialog = page.createElement('dialog');
  dialog.className = 'surface-card game-picker';
  dialog.setAttribute('aria-labelledby', 'game-picker-title');
  const games = Object.values(PLAYABLE_GAMES).map(({ module, aiFamily }) => ({
    module,
    title: gameTitle(module.id, theme),
    search: normalizeGameSearch([gameTitle(module.id, theme), module.name, module.id, aiFamily].join(' ')),
  })).filter(({ module }) => Object.hasOwn(BOARD_RENDERERS, module.id) && module.maxPlayers >= minimumSeats)
    .sort((a, b) => a.title.localeCompare(b.title));
  let selected = games.find(({ module }) => module.id === currentId) || games[0];

  dialog.innerHTML = `
    <header class="chooser-header">
      <h2 id="game-picker-title" tabindex="-1">Choose a game</h2>
      <button type="button" class="btn btn-sm" data-close>Close</button>
    </header>
    <input class="search-input chooser-search" type="search" aria-label="Search games" placeholder="Search games">
    <div class="chooser-content">
      <div class="chooser-results">
        <p class="chooser-count" role="status"></p>
        <ul class="chooser-list" aria-label="Search results"></ul>
      </div>
      <section class="chooser-preview" aria-label="Game preview">
        <h3></h3>
        <div data-preview></div>
      </section>
    </div>
    <footer class="chooser-footer"><button type="button" class="btn btn-primary" data-choose>Choose game</button></footer>`;
  const search = dialog.querySelector('input');
  const autofocus = page.defaultView.matchMedia('(pointer: coarse)').matches ? dialog.querySelector('h2') : search;
  autofocus.setAttribute('autofocus', '');
  const list = dialog.querySelector('.chooser-list');
  const count = dialog.querySelector('.chooser-count');
  const detail = dialog.querySelector('.chooser-preview');
  const choose = dialog.querySelector('[data-choose]');

  function refreshPreview() {
    detail.hidden = !selected;
    choose.disabled = !selected;
    if (!selected) return;
    detail.querySelector('h3').textContent = selected.title;
    mountGamePreview(detail.querySelector('[data-preview]'), selected.module.id, theme);
  }

  function filter() {
    const words = normalizeGameSearch(search.value).split(/\s+/);
    const matches = games.filter(({ search: index }) => words.every((word) => index.includes(word)));
    if (!matches.includes(selected)) selected = matches[0];
    count.textContent = matches.length ? `${matches.length} games` : 'No games found.';
    list.innerHTML = matches.map(({ module, title }) => `
      <li><button type="button" data-game-option="${module.id}" tabindex="${module === selected?.module ? 0 : -1}" aria-pressed="${module === selected?.module}">
        <strong>${escape(title)}</strong><small>${seatRange(module)}</small>
      </button></li>`).join('');
    refreshPreview();
  }

  search.addEventListener('input', filter);
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'Enter') return;
    event.preventDefault();
    list.querySelector('[aria-pressed="true"]')?.focus();
  });
  list.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const row = event.target.closest('li');
    const next = event.key === 'ArrowDown' ? row?.nextElementSibling : row?.previousElementSibling;
    event.preventDefault();
    if (next) next.querySelector('button').focus();
    else if (event.key === 'ArrowUp') search.focus();
  });
  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-game-option]');
    if (!button) return;
    const previous = list.querySelector('[aria-pressed="true"]');
    previous?.setAttribute('aria-pressed', 'false');
    if (previous) previous.tabIndex = -1;
    button.tabIndex = 0;
    selected = games.find(({ module }) => module.id === button.dataset.gameOption);
    button.setAttribute('aria-pressed', 'true');
    refreshPreview();
    soundFx.play('select');
  });
  let committed = null;
  choose.addEventListener('click', () => {
    committed = selected.module.id;
    dialog.close();
  });
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (committed) {
      soundFx.play('select');
      onSelect(committed);
    }
    page.getElementById(trigger.id)?.focus({ preventScroll: true });
  }, { once: true });

  filter();
  page.body.append(dialog);
  dialog.showModal();
  soundFx.play('open');
  const selectedRow = list.querySelector('[aria-pressed="true"]');
  if (selectedRow) {
    list.scrollTop = selectedRow.getBoundingClientRect().top - list.getBoundingClientRect().top
      - (list.clientHeight - selectedRow.offsetHeight) / 2;
  }
}

export function bindGamePicker(root, id, gameId, settings) {
  const trigger = root.querySelector(`#${id}`);
  trigger?.addEventListener('click', () => openGamePicker(trigger, gameId, settings));
}
