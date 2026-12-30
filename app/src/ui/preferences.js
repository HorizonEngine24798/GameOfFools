import { soundFx } from './sound.js';

function readAppearance() {
  try { return localStorage.getItem('gof-appearance'); } catch { return null; }
}

export function installPreferences(host, { onNames } = {}) {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const appearances = ['system', 'light', 'dark'];
  let appearance = readAppearance();
  if (!appearances.includes(appearance)) appearance = 'system';
  let naming = 'faithful';

  host.innerHTML = `
    <details class="club-settings">
      <summary>Settings</summary>
      <div class="club-settings-panel">
        <label for="appearance-mode">Appearance</label>
        <select class="search-input" id="appearance-mode">
          <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
        </select>
        ${onNames ? `
          <span class="hud-label">Game names</span>
          <div class="pill-toggle" aria-label="Game names">
            <button id="btn-theme-faithful" type="button" data-name-mode="faithful">Faithful</button>
            <button id="btn-theme-imaginative" type="button" data-name-mode="imaginative">Imaginative</button>
          </div>` : ''}
        <button id="btn-sound" type="button" class="btn btn-sm"></button>
        <label class="sound-volume" for="sound-volume">Volume
          <input id="sound-volume" type="range" min="0" max="100" step="5">
        </label>
      </div>
    </details>`;
  const select = host.querySelector('#appearance-mode');
  const sound = host.querySelector('#btn-sound');
  const volume = host.querySelector('#sound-volume');

  const applyAppearance = () => {
    document.documentElement.dataset.colorMode = appearance === 'system'
      ? system.matches ? 'dark' : 'light'
      : appearance;
    select.value = appearance;
  };
  applyAppearance();
  select.addEventListener('change', () => {
    appearance = select.value;
    try { localStorage.setItem('gof-appearance', appearance); } catch {}
    applyAppearance();
    soundFx.play('select');
  });
  system.addEventListener('change', applyAppearance);
  window.addEventListener('storage', ({ key }) => {
    if (key !== 'gof-appearance') return;
    const value = readAppearance();
    appearance = appearances.includes(value) ? value : 'system';
    applyAppearance();
  });

  const updateSound = () => {
    sound.textContent = soundFx.enabled ? 'Sound on' : 'Sound off';
    sound.setAttribute('aria-pressed', String(soundFx.enabled));
    volume.value = Math.round(soundFx.volume * 100);
  };
  updateSound();
  sound.addEventListener('click', () => {
    soundFx.enabled = !soundFx.enabled;
    updateSound();
    soundFx.play('select');
  });
  volume.addEventListener('input', () => { soundFx.volume = Number(volume.value) / 100; });
  volume.addEventListener('change', () => soundFx.play('select'));

  const setNames = (mode) => {
    naming = mode;
    host.querySelectorAll('[data-name-mode]').forEach((button) => {
      const pressed = button.dataset.nameMode === naming;
      button.setAttribute('aria-pressed', String(pressed));
      button.classList.toggle('active', pressed);
    });
  };
  setNames(naming);
  host.querySelectorAll('[data-name-mode]').forEach((button) => {
    button.addEventListener('click', () => {
      setNames(button.dataset.nameMode);
      onNames(naming);
      soundFx.play('select');
    });
  });
  const details = host.querySelector('details');
  document.addEventListener('pointerdown', (event) => {
    if (details.open && !details.contains(event.target)) details.open = false;
  });
  details.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && details.open) {
      details.open = false;
      details.querySelector('summary').focus();
    }
  });
  return { setNames, updateSound };
}
