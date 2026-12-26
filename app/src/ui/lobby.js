import { PLAYABLE_GAMES } from '../core/registry.js';
import { AI_DIFFICULTIES } from '../core/types.js';
import { localizeGameName } from '../data/catalog.js';
import { renderPrimitiveSvg } from './icons.js';

let searchQuery = '';
const expandedPresetCards = new Set();

const CARD_CASINO_IDS = new Set([
  'indian_poker',
  'indian_holdem',
  'double_sided_poker',
  'seed_poker',
  'coop_holdem',
  'equation_hi_lo',
  'sun_moon_star',
  'quattro',
  '1_2_3_game',
  'open_pass',
  'betting_rps',
  'formula_game',
  'chain_auction',
  'scamming_horse_race',
]);

function categoryIconIdx(cat) {
  if (cat === '1v1_elimination') return 1;
  if (cat === 'small_multiplayer_elimination_3_to_6') return 3;
  return 5;
}

function categoryColor(cat) {
  if (cat === '1v1_elimination') return '#E53935';
  if (cat === 'small_multiplayer_elimination_3_to_6') return '#0088CC';
  return '#008D4C';
}

function shortCategoryTag(cat) {
  if (cat === '1v1_elimination') return '1v1 Duel';
  if (cat === 'small_multiplayer_elimination_3_to_6') return 'Tactical Table';
  return 'Survival Arena';
}

export function renderLobby(container, state, callbacks) {
  const { allGames, themeModes, themeMode, broadcastMatches, filter, selectedDifficulty } = state;
  const q = searchQuery.trim().toLowerCase();
  const activeTier = AI_DIFFICULTIES.find((d) => d.id === selectedDifficulty) || AI_DIFFICULTIES[1];

  const filtered = allGames.filter((g) => {
    if (!PLAYABLE_GAMES[g.id]) return false;
    if (filter === '1v1' && g.category !== '1v1_elimination') return false;
    if (filter === 'small' && g.category !== 'small_multiplayer_elimination_3_to_6') return false;
    if (filter === 'many' && g.category !== 'many_multiplayer_elimination_7_plus') return false;
    if (filter === 'cards' && !CARD_CASINO_IDS.has(g.id)) return false;
    if (q) {
      const locTitle = localizeGameName(g.id, g.name, themeModes, themeMode).toLowerCase();
      const hay = `${locTitle} ${g.name} ${g.core_mechanic} ${g.source_show} ${PLAYABLE_GAMES[g.id]?.aiFamily || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalPlayable = Object.keys(PLAYABLE_GAMES).length;

  container.innerHTML = `
    <!-- Clean, Streamlined Editorial Hero & Compact AI Tier Bar -->
    <section class="lobby-hero-banner">
      <div class="lobby-hero-main">
        <div>
          <div class="lobby-eyebrow">Zero-Build Strategy Collection · Honest Information-Redacted AI</div>
          <h2 class="lobby-headline">Choose a Survival Table</h2>
          <p class="lobby-subcopy">
            Play ${totalPlayable} mathematical, casino-wagering, memory, auction, and social-deduction games solo against 4-tier AI, host friends over local Wi-Fi, or run multi-agent deception experiments.
          </p>
        </div>

        <div class="lobby-tier-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
            <span class="hud-label" style="margin:0;">AI Opponent Strength</span>
            <span class="badge ${activeTier.badgeClass}">${activeTier.label}</span>
          </div>
          <div class="pill-toggle lobby-tier-pills" role="radiogroup" aria-label="AI Difficulty">
            ${AI_DIFFICULTIES.map((d) => `
              <button data-diff="${d.id}" class="${selectedDifficulty === d.id ? 'active' : ''}">${d.label}</button>
            `).join('')}
          </div>
          <div class="lobby-tier-caption">${activeTier.summary}</div>
        </div>
      </div>

      <div class="lobby-quick-strip">
        <div class="pill-toggle" role="tablist" aria-label="Game Categories">
          <button data-filter="all" class="${filter === 'all' || filter === 'playable' ? 'active' : ''}">All (${totalPlayable})</button>
          <button data-filter="1v1" class="${filter === '1v1' ? 'active' : ''}">1v1 Duels (20)</button>
          <button data-filter="small" class="${filter === 'small' ? 'active' : ''}">3–6P Table (10)</button>
          <button data-filter="many" class="${filter === 'many' ? 'active' : ''}">7–16P Arena (15)</button>
          <button data-filter="cards" class="${filter === 'cards' ? 'active' : ''}">Casino &amp; Cards (${CARD_CASINO_IDS.size})</button>
        </div>

        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <input id="lobby-search" type="search" class="search-input lobby-search-refined" placeholder="Search title, show, or mechanic..." value="${searchQuery.replace(/"/g, '&quot;')}" aria-label="Search games" />
          <span class="tabular-nums" style="font-size:12px;color:var(--color-text-secondary);">
            <strong>${filtered.length}</strong> shown
          </span>
        </div>
      </div>
    </section>

    <!-- Polished Game Cards Grid -->
    <div class="catalog-grid">
      ${filtered.map((g) => {
        const entry = PLAYABLE_GAMES[g.id];
        const title = localizeGameName(g.id, g.name, themeModes, themeMode);
        const presets = broadcastMatches.filter((m) => m.game === g.name);
        const catCol = categoryColor(g.category);
        const isCardGame = CARD_CASINO_IDS.has(g.id);
        const showPresets = expandedPresetCards.has(g.id);
        const pCountLabel = entry.module.minPlayers === entry.module.maxPlayers
          ? `${entry.module.minPlayers}P`
          : `${entry.module.minPlayers}–${entry.module.maxPlayers}P`;

        return `
          <article class="game-card game-card-polished" style="--card-cat-color:${catCol};">
            <div>
              <div class="game-card-toprow">
                <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                  <span class="game-cat-icon" style="background:${catCol};">
                    ${renderPrimitiveSvg(categoryIconIdx(g.category), '#FFFFFF', 12)}
                  </span>
                  <h3 class="game-card-title">${title}</h3>
                </div>
                <span class="badge tabular-nums game-pcount-pill">${pCountLabel}</span>
              </div>

              <div class="game-card-meta">
                <span>${themeMode === 'faithful' ? g.source_show : 'Transit Original'}</span>
                <span class="meta-dot">·</span>
                <span>${shortCategoryTag(g.category)}</span>
                ${isCardGame ? `<span class="meta-dot">·</span><span style="color:#165B43;font-weight:700;">Casino Felt</span>` : ''}
              </div>

              <p class="game-card-desc" title="${g.core_mechanic.replace(/"/g, '&quot;')}">${g.core_mechanic}</p>
            </div>

            <div class="game-card-actions">
              <div style="display:flex;gap:6px;align-items:center;">
                <button class="btn btn-primary btn-sm" style="flex:1;" data-play="${g.id}">
                  Play Match
                </button>
                ${presets.length > 0 ? `
                  <button class="btn btn-sm ${showPresets ? 'btn-accent' : ''}" data-toggle-presets="${g.id}" title="Recreate historical broadcast episode setup">
                    TV (${presets.length}) ${showPresets ? '▴' : '▾'}
                  </button>
                ` : ''}
              </div>

              ${presets.length > 0 && showPresets ? `
                <div class="game-preset-drawer">
                  <select class="btn btn-sm" style="flex:1;justify-content:flex-start;min-width:0;font-size:11.5px;" data-preset-select="${g.id}" aria-label="Broadcast preset for ${title}">
                    ${presets.map((p) => `<option value="${p.id}">${p.show} Ep${p.episode}: ${(p.players || p.winners || []).slice(0, 2).join(' vs ')}</option>`).join('')}
                  </select>
                  <button class="btn btn-accent btn-sm" data-play-preset="${g.id}">Launch</button>
                </div>
              ` : ''}
            </div>
          </article>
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
  container.querySelectorAll('button[data-toggle-presets]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const gid = btn.dataset.togglePresets;
      if (expandedPresetCards.has(gid)) expandedPresetCards.delete(gid);
      else expandedPresetCards.add(gid);
      renderLobby(container, state, callbacks);
    });
  });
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
