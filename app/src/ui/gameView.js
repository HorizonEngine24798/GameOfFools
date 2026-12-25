import { localizeGameName } from '../data/catalog.js';
import { getRulesDoc } from '../data/rulesDocs.js';
import { renderPlayerStrip, renderBroadcastOutcomeCard } from './components.js';
import { captureFlipSnapshot, playFlipTransition } from './animator.js';
import { BOARD_RENDERERS } from './boards/index.js';

function renderAlwaysVisibleHowToPlay(doc) {
  return `
    <aside class="rules-dock" aria-label="How to Play">
      <div>
        <span class="hud-label" style="color:var(--color-line-1);">How to Play · Always Visible</span>
        <div style="font-size:13.5px;font-weight:700;margin-top:2px;">${doc.objective}</div>
      </div>

      <div style="border-top:1px solid var(--color-grid-line);padding-top:8px;">
        <div class="hud-label">Setup</div>
        <div style="font-size:12.5px;color:var(--color-text-secondary);">${doc.setup}</div>
      </div>

      <div style="border-top:1px solid var(--color-grid-line);padding-top:8px;">
        <div class="hud-label">Turn Flow &amp; Legal Actions</div>
        <ul class="rules-dock-list">
          ${doc.turnFlow.map((step) => `<li>${step}</li>`).join('')}
        </ul>
      </div>

      ${doc.special ? `
        <div class="rules-special-callout">
          <strong>Key Rule / Strategy Tip:</strong> ${doc.special}
        </div>
      ` : ''}

      <div style="border-top:1px solid var(--color-grid-line);padding-top:8px;font-size:12.5px;">
        <strong>Winning:</strong> ${doc.winCondition}
      </div>
    </aside>
  `;
}

export function renderGameView(rootEl, appState, { onRematch, onToggleSpoiler }) {
  const runner = appState.runner;
  const view = runner.getViewFor(appState.humanId);
  const legal = runner.getLegalActionsFor(appState.humanId);
  const results = runner.getResults();
  const entry = runner.entry;
  const title = localizeGameName(entry.module.id, entry.module.name, appState.themeModes, appState.themeMode);
  const doc = getRulesDoc(entry.module.id);
  const scoreMap = view.scores || view.chips || {};

  // Capture 2D FLIP bounding rects before DOM update for flat piece/card sliding
  const flipSnapshot = captureFlipSnapshot(rootEl);

  rootEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 style="margin:0;font-size:22px;font-weight:700;">${title}</h2>
        ${runner.broadcastPreset ? `<span class="badge" style="margin-top:4px;">Broadcast Setup: ${runner.broadcastPreset.show} Ep ${runner.broadcastPreset.episode}</span>` : ''}
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <span class="badge">AI Tier: ${appState.selectedDifficulty.toUpperCase()}</span>
        <button id="btn-rematch" class="btn btn-sm">Restart Match</button>
      </div>
    </div>

    ${renderPlayerStrip(view.players, view.turnPlayerId, scoreMap)}

    <div class="game-workspace">
      <div>
        <div id="board-mount" class="board-canvas"></div>
        ${results ? `
          <div class="surface-card" style="border-color:var(--color-valid-move);margin-top:14px;">
            <h3 class="hud-label" style="margin:0 0 6px 0;color:var(--color-valid-move);">Final Result</h3>
            <div style="font-size:16px;font-weight:700;">
              ${results.isDraw
                ? 'Match Tied!'
                : `Winner: ${results.winners.map((id) => view.players.find((p) => p.id === id)?.displayName).join(', ')}`}
            </div>
            ${results.reason ? `<div style="font-size:12.5px;color:var(--color-text-secondary);margin-top:4px;">${results.reason}</div>` : ''}
          </div>
          ${renderBroadcastOutcomeCard(runner.broadcastPreset, results, view.players, appState.showSpoiler)}
        ` : ''}
      </div>

      <div class="side-panel">
        ${renderAlwaysVisibleHowToPlay(doc)}
      </div>
    </div>
  `;

  const boardMount = document.getElementById('board-mount');
  const renderer = BOARD_RENDERERS[entry.module.id];
  renderer(
    boardMount,
    view,
    legal,
    (action) => runner.submitHumanAction(appState.humanId, action),
    { themeModes: appState.themeModes, themeMode: appState.themeMode, humanId: appState.humanId }
  );

  playFlipTransition(rootEl, flipSnapshot);

  document.getElementById('btn-rematch')?.addEventListener('click', onRematch);
  document.getElementById('btn-toggle-spoiler')?.addEventListener('click', onToggleSpoiler);
}
