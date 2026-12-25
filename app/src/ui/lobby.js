import { PLAYABLE_GAMES } from '../core/registry.js';
import { AI_DIFFICULTIES } from '../core/types.js';
import { localizeGameName } from '../data/catalog.js';
import { renderPrimitiveSvg } from './icons.js';

let searchQuery = '';

function categoryIconIdx(cat) {
  if (cat === '1v1_elimination') return 1; // triangle (duel)
  if (cat === 'small_multiplayer_elimination_3_to_6') return 3; // diamond (tactical table)
  return 5; // pentagon (arena)
}

function categoryColor(cat) {
  if (cat === '1v1_elimination') return '#E53935';
  if (cat === 'small_multiplayer_elimination_3_to_6') return '#0088CC';
  return '#008D4C';
}

export function renderLobby(container, state, callbacks) {
  const { allGames, themeModes, themeMode, broadcastMatches, filter, selectedDifficulty } = state;
  const q = searchQuery.trim().toLowerCase();

  const filtered = allGames.filter((g) => {
    if (!PLAYABLE_GAMES[g.id]) return false;
    if (filter === '1v1' && g.category !== '1v1_elimination') return false;
    if (filter === 'small' && g.category !== 'small_multiplayer_elimination_3_to_6') return false;
    if (filter === 'many' && g.category !== 'many_multiplayer_elimination_7_plus') return false;
    if (q) {
      const locTitle = localizeGameName(g.id, g.name, themeModes, themeMode).toLowerCase();
      const hay = `${locTitle} ${g.name} ${g.core_mechanic} ${g.source_show} ${PLAYABLE_GAMES[g.id]?.aiFamily || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalPlayable = Object.keys(PLAYABLE_GAMES).length;

  container.innerHTML = `
    <!-- AI Opponent Difficulty Selector -->
    <div class="surface-card" style="margin-bottom:20px;">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;">
        <div>
          <h2 class="hud-label" style="margin:0;">AI Opponent Difficulty · ${totalPlayable} Playable Survival Games</h2>
          <p style="margin:2px 0 0 0;font-size:13px;color:var(--color-text-secondary);">
            Choose an AI tier below. Complete "How to Play" rules &amp; visual legends remain pinned beside the board in every match.
          </p>
        </div>
        <button id="btn-open-ailab" class="btn btn-sm">AI Lab &amp; 45-Game Benchmark</button>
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

    <!-- Category Filters & Instant Search -->
    <div class="catalog-filters">
      <div class="pill-toggle" role="tablist" aria-label="Game Filters">
        <button data-filter="all" class="${filter === 'all' || filter === 'playable' ? 'active' : ''}">All Games (${totalPlayable})</button>
        <button data-filter="1v1" class="${filter === '1v1' ? 'active' : ''}">1v1 Duels (20)</button>
        <button data-filter="small" class="${filter === 'small' ? 'active' : ''}">3–6 Players (10)</button>
        <button data-filter="many" class="${filter === 'many' ? 'active' : ''}">7–16 Players (15)</button>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <input id="lobby-search" type="search" class="search-input" placeholder="Search games, mechanics, AI..." value="${searchQuery.replace(/"/g, '&quot;')}" aria-label="Search games" />
        <span style="font-size:12px;color:var(--color-text-secondary);">
          Showing <strong>${filtered.length}</strong> / ${totalPlayable}
        </span>
      </div>
    </div>

    <!-- Game Cards Grid -->
    <div class="catalog-grid">
      ${filtered.map((g) => {
        const entry = PLAYABLE_GAMES[g.id];
        const title = localizeGameName(g.id, g.name, themeModes, themeMode);
        const presets = broadcastMatches.filter((m) => m.game === g.name);
        const catCol = categoryColor(g.category);
        const pCountLabel = entry.module.minPlayers === entry.module.maxPlayers
          ? `${entry.module.minPlayers}P`
          : `${entry.module.minPlayers}–${entry.module.maxPlayers}P`;

        return `
          <div class="game-card">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px;">
                <div style="display:flex;align-items:center;gap:7px;">
                  <span style="width:22px;height:22px;border-radius:5px;background:${catCol};display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
                    ${renderPrimitiveSvg(categoryIconIdx(g.category), '#FFFFFF', 13)}
                  </span>
                  <h3 style="margin:0;font-size:15.5px;font-weight:700;">${title}</h3>
                </div>
                <span class="badge tabular-nums">${pCountLabel}</span>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin-bottom:8px;">
                <span style="font-size:11px;color:var(--color-text-secondary);">
                  ${themeMode === 'faithful' ? g.source_show : 'Transit Original'} · ${g.categoryLabel.replace(/\s*\(\d+\)/, '')}
                </span>
                <span class="badge" style="font-size:10px;padding:1px 6px;">${entry.aiFamily}</span>
              </div>
              <p style="margin:0;font-size:12.8px;color:var(--color-text-primary);">${g.core_mechanic}</p>
            </div>

            <div style="display:flex;flex-direction:column;gap:6px;padding-top:8px;border-top:1px solid var(--color-grid-line);">
              <button class="btn btn-primary btn-sm" data-play="${g.id}">
                Play vs ${selectedDifficulty.toUpperCase()} AI
              </button>
              ${presets.length > 0 ? `
                <div style="display:flex;gap:6px;align-items:center;">
                  <select class="btn btn-sm" style="flex:1;justify-content:flex-start;min-width:0;" data-preset-select="${g.id}" aria-label="Broadcast preset for ${title}">
                    ${presets.map((p) => `<option value="${p.id}">${p.show} Ep${p.episode}: ${(p.players || p.winners || []).slice(0, 2).join(' vs ')}</option>`).join('')}
                  </select>
                  <button class="btn btn-accent btn-sm" data-play-preset="${g.id}">Recreate</button>
                </div>
              ` : ''}
            </div>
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
  const searchEl = container.querySelector('#lobby-search');
  if (searchEl) {
    searchEl.addEventListener('input', (e) => {
      const pos = e.target.selectionStart;
      searchQuery = e.target.value;
      renderLobby(container, state, callbacks);
      const nextEl = container.querySelector('#lobby-search');
      if (nextEl) {
        nextEl.focus();
        try { nextEl.setSelectionRange(pos, pos); } catch (_) {}
      }
    });
  }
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
