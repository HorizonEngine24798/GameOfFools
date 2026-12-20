import { PLAYABLE_GAMES } from '../core/registry.js';
import { AI_DIFFICULTIES } from '../core/types.js';
import { localizeGameName } from '../data/catalog.js';

export function renderLobby(container, state, callbacks) {
  const { allGames, themeModes, themeMode, broadcastMatches, filter, selectedDifficulty } = state;
  const playableIds = new Set(Object.keys(PLAYABLE_GAMES));

  const filtered = allGames.filter((g) => {
    if (filter === 'playable') return playableIds.has(g.id);
    if (filter === '1v1') return g.category === '1v1_elimination';
    if (filter === 'small') return g.category === 'small_multiplayer_elimination_3_to_6';
    if (filter === 'many') return g.category === 'many_multiplayer_elimination_7_plus';
    return true;
  });

  filtered.sort((a, b) => Number(playableIds.has(b.id)) - Number(playableIds.has(a.id)));

  container.innerHTML = `
    <!-- AI Difficulty Selector Banner -->
    <div class="surface-card" style="margin-bottom:20px;">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;">
        <div>
          <h2 class="hud-label" style="margin:0;">AI Opponent Difficulty</h2>
          <p style="margin:2px 0 0 0;font-size:13px;color:var(--color-text-secondary);">
            Select AI tier below. Complete "How to Play" rules stay pinned beside the board during every match.
          </p>
        </div>
        <button id="btn-open-ailab" class="btn btn-sm">AI Lab & 45-Game Benchmark</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:10px;">
        ${AI_DIFFICULTIES.map((d) => {
          const active = selectedDifficulty === d.id;
          return `
            <button
              class="surface-card"
              data-diff="${d.id}"
              style="text-align:left;cursor:pointer;padding:12px;border-color:${active ? 'var(--color-stroke-default)' : 'var(--color-border-crisp)'};background:${active ? '#FAFCFF' : 'var(--color-bg-surface)'};"
            >
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                <strong style="font-size:14px;">${d.label}</strong>
                <span class="badge ${d.badgeClass}">${d.id.toUpperCase()}</span>
              </div>
              <div style="font-size:12px;color:var(--color-text-secondary);">${d.summary}</div>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Category Filters -->
    <div class="catalog-filters">
      <div class="pill-toggle" role="tablist" aria-label="Game Filters">
        <button data-filter="playable" class="${filter === 'playable' ? 'active' : ''}">All Playable (${playableIds.size})</button>
        <button data-filter="1v1" class="${filter === '1v1' ? 'active' : ''}">1v1 Duels (20)</button>
        <button data-filter="small" class="${filter === 'small' ? 'active' : ''}">3–6 Players (10)</button>
        <button data-filter="many" class="${filter === 'many' ? 'active' : ''}">7–16 Players (15)</button>
      </div>
      <span style="font-size:12px;color:var(--color-text-secondary);">
        Theme: <strong>${themeMode === 'faithful' ? 'Faithful (Show Names)' : 'Imaginative (Origin-Masked)'}</strong>
      </span>
    </div>

    <!-- Game Cards Grid -->
    <div class="catalog-grid">
      ${filtered.map((g) => {
        const isPlayable = playableIds.has(g.id);
        const entry = PLAYABLE_GAMES[g.id];
        const title = localizeGameName(g.id, g.name, themeModes, themeMode);
        const presets = broadcastMatches.filter((m) => m.game === g.name);

        return `
          <div class="game-card ${isPlayable ? 'playable' : 'coming-soon'}">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
                <h3 style="margin:0;font-size:16px;font-weight:700;">${title}</h3>
                <span class="badge">${entry ? `${entry.module.minPlayers === entry.module.maxPlayers ? entry.module.minPlayers : entry.module.minPlayers + '–' + entry.module.maxPlayers}P` : ''}</span>
              </div>
              <div style="font-size:11px;color:var(--color-text-secondary);margin-bottom:8px;">
                ${themeMode === 'faithful' ? g.source_show : 'Masked Origin'} · ${g.categoryLabel.replace(/\s*\(\d+\)/, '')}
              </div>
              <p style="margin:0;font-size:13px;color:var(--color-text-primary);">${g.core_mechanic}</p>
            </div>

            ${isPlayable ? `
              <div style="display:flex;flex-direction:column;gap:6px;padding-top:8px;border-top:1px solid var(--color-grid-line);">
                <button class="btn btn-primary btn-sm" data-play="${g.id}">
                  Play vs ${selectedDifficulty.toUpperCase()} AI
                </button>
                ${presets.length > 0 ? `
                  <div style="display:flex;gap:6px;align-items:center;">
                    <select class="btn btn-sm" style="flex:1;justify-content:flex-start;min-width:0;" data-preset-select="${g.id}">
                      ${presets.map((p) => `<option value="${p.id}">${p.show} Ep${p.episode}: ${(p.players || p.winners || []).slice(0,2).join(' vs ')}</option>`).join('')}
                    </select>
                    <button class="btn btn-accent btn-sm" data-play-preset="${g.id}">Recreate</button>
                  </div>
                ` : ''}
              </div>
            ` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('button[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onSelectDifficulty(btn.dataset.diff));
  });
  container.querySelectorAll('button[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onSelectFilter(btn.dataset.filter));
  });
  container.querySelector('#btn-open-ailab')?.addEventListener('click', () => callbacks.onOpenAiLab());
  container.querySelectorAll('button[data-play]').forEach((btn) => {
    btn.addEventListener('click', () => callbacks.onStartGame(btn.dataset.play, null));
  });
  container.querySelectorAll('button[data-play-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const gid = btn.dataset.playPreset;
      const sel = container.querySelector(`select[data-preset-select="${gid}"]`);
      const preset = broadcastMatches.find((m) => m.id === sel?.value);
      callbacks.onStartGame(gid, preset || null);
    });
  });
}
