import { PLAYABLE_GAMES } from '../core/registry.js';
import { getMatchVariant, getVariantChoices } from '../core/gameVariants.js';
import { AI_DIFFICULTIES } from '../core/types.js';
import { gameTitle, mountGamePreview, seatRange } from './gamePicker.js';
import { soundFx } from './sound.js';

export function difficultyOptions(selected) {
  return AI_DIFFICULTIES.map(({ id, label }) =>
    `<option value="${id}" ${id === selected ? 'selected' : ''}>${label}</option>`).join('');
}

export function renderVariantField(gameId, variant = '') {
  const variants = getVariantChoices(gameId);
  if (!variants) return '';
  const defaultValue = PLAYABLE_GAMES[gameId].module.defaultConfig[variants.key];
  const standard = variants.standard || (variants.unit && defaultValue
    ? `${defaultValue} ${variants.unit} (standard)`
    : 'Standard');
  return `
    <label class="variant-field">${variants.label}
      <select class="search-input" name="variant">
        <option value="">${standard}</option>
        ${Object.entries(variants.options).map(([id, { label }]) =>
          `<option value="${id}" ${id === variant ? 'selected' : ''}>${label}</option>`).join('')}
      </select>
      <small data-variant-note>${getMatchVariant(gameId, variant)?.detail || ''}</small>
    </label>`;
}

export function bindVariantField(root, gameId, onChange) {
  const input = root.querySelector('[name="variant"]');
  input?.addEventListener('change', () => {
    root.querySelector('[data-variant-note]').textContent = getMatchVariant(gameId, input.value)?.detail || '';
    soundFx.play('select');
    onChange?.(input.value);
  });
}

export function openSoloSetup(trigger, gameId, theme, difficulty, onStart) {
  const page = trigger.ownerDocument;
  const dialog = page.createElement('dialog');
  dialog.className = 'surface-card setup-dialog';
  dialog.setAttribute('aria-labelledby', 'setup-dialog-title');
  const mod = PLAYABLE_GAMES[gameId].module;
  dialog.innerHTML = `
    <header class="chooser-header">
      <h2 id="setup-dialog-title"></h2>
      <button type="button" class="btn btn-sm" data-close>Close</button>
    </header>
    <div data-preview></div>
    <form class="setup-form">
      <div class="setup-fields">
        ${mod.maxPlayers > mod.minPlayers
          ? `<label>Table size<select class="search-input" name="count">
              ${Array.from({ length: mod.maxPlayers - mod.minPlayers + 1 }, (_, i) => mod.minPlayers + i)
                .map((n) => `<option value="${n}">${n} players</option>`).join('')}
            </select></label>`
          : `<p class="setup-fixed-seats">${seatRange(mod)}</p>`}
        <label>Opponent difficulty
          <select class="search-input" name="difficulty">${difficultyOptions(difficulty)}</select>
        </label>
        ${renderVariantField(gameId)}
      </div>
      <button type="submit" class="btn btn-primary">Start match</button>
    </form>`;
  dialog.querySelector('h2').textContent = gameTitle(gameId, theme);
  mountGamePreview(dialog.querySelector('[data-preview]'), gameId, theme);
  bindVariantField(dialog, gameId);
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  let options;
  dialog.querySelector('form').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    options = { difficulty: form.get('difficulty'), count: Number(form.get('count') || mod.minPlayers), variant: form.get('variant') };
    dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (options) onStart(options);
    else (page.getElementById(trigger.id) || trigger).focus({ preventScroll: true });
  }, { once: true });
  page.body.append(dialog);
  dialog.showModal();
  soundFx.play('open');
}
