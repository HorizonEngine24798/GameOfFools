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

function renderLanRoomSidePanel(lanClient) {
  if (!lanClient?.room) return '';
  const room = lanClient.room;
  return `
    <div class="surface-card" style="padding:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span class="hud-label" style="margin:0;color:var(--color-valid-move);">LAN Room ${room.code} · Seat ${(lanClient.seatId || '').toUpperCase()}</span>
        <button id="btn-lan-room-lobby" class="btn btn-sm" style="min-height:26px;padding:2px 8px;">Room Setup</button>
      </div>
      <div class="event-log" style="max-height:140px;margin-bottom:8px;">
        ${(room.chat || []).slice(-12).map((c) => `
          <div class="event-log-item">
            <strong>${String(c.sender || '').replace(/</g, '&lt;')}:</strong> ${String(c.text || '').replace(/</g, '&lt;')}
          </div>
        `).join('')}
      </div>
      <form id="form-ingame-chat" style="display:flex;gap:6px;">
        <input id="inp-ingame-chat" type="text" class="search-input" style="flex:1;min-width:0;min-height:32px;padding:4px 8px;font-size:12px;" placeholder="Table chat..." maxlength="200" />
        <button type="submit" class="btn btn-accent btn-sm" style="min-height:32px;">Send</button>
      </form>
    </div>
  `;
}

export function renderGameView(rootEl, appState, { onRematch, onToggleSpoiler, onUnlockHotseat, onOpenLanLobby }) {
  const runner = appState.runner;
  const isHotseat = appState.playMode === 'hotseat';
  const isLan = appState.playMode === 'lan';

  // Determine which human seat's redacted PlayerView to display
  let viewerId = appState.humanId;
  if (isHotseat && runner.state) {
    const turnPid = runner.state.turnPlayerId;
    const turnPl = runner.state.players.find((p) => p.id === turnPid);
    if (turnPl && !turnPl.isBot) {
      viewerId = turnPid;
    } else if (appState.lastHotseatHumanId) {
      viewerId = appState.lastHotseatHumanId;
    }
  }

  const view = runner.getViewFor(viewerId);
  if (!view) {
    rootEl.innerHTML = `<div class="surface-card">Waiting for Host to deal initial table view...</div>`;
    return;
  }

  const legal = runner.getLegalActionsFor(viewerId);
  const results = runner.getResults();
  const entry = runner.entry;
  const title = localizeGameName(entry.module.id, entry.module.name, appState.themeModes, appState.themeMode);
  const doc = getRulesDoc(entry.module.id);
  const scoreMap = view.scores || view.chips || {};

  // Check if Pass-and-Play privacy curtain should shield the board before a new local human acts
  const activeHumanPlayer = view.players.find((p) => p.id === viewerId);
  const needsPrivacyCurtain = isHotseat
    && !runner.isTerminal()
    && view.turnPlayerId === viewerId
    && appState.hotseatUnlockedFor !== viewerId;

  const flipSnapshot = needsPrivacyCurtain ? null : captureFlipSnapshot(rootEl);

  const canRematch = !isLan || appState.lanClient?.isHost;

  rootEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 style="margin:0;font-size:22px;font-weight:700;">${title}</h2>
        ${runner.broadcastPreset ? `<span class="badge" style="margin-top:4px;">Broadcast Setup: ${runner.broadcastPreset.show} Ep ${runner.broadcastPreset.episode}</span>` : ''}
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${isLan && appState.lanClient?.room
          ? `<span class="badge badge-playable tabular-nums">LAN Room ${appState.lanClient.room.code} · You: ${viewerId.toUpperCase()}</span>`
          : isHotseat
            ? `<span class="badge" style="border-color:var(--color-line-6);color:var(--color-line-6);">Pass &amp; Play · Viewing: ${activeHumanPlayer?.displayName || viewerId}</span>`
            : `<span class="badge">AI Tier: ${appState.selectedDifficulty.toUpperCase()}</span>`}
        ${canRematch ? `<button id="btn-rematch" class="btn btn-sm">Restart Match</button>` : ''}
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
        ${isLan ? renderLanRoomSidePanel(appState.lanClient) : ''}
        ${renderAlwaysVisibleHowToPlay(doc)}
      </div>
    </div>
  `;

  const boardMount = document.getElementById('board-mount');
  if (needsPrivacyCurtain) {
    boardMount.innerHTML = `
      <div class="hotseat-curtain">
        <div class="hud-label" style="color:var(--color-line-6);">Pass &amp; Play Privacy Shield</div>
        <h3 style="margin:6px 0 8px 0;font-size:22px;">Pass Device to ${activeHumanPlayer?.displayName || viewerId}</h3>
        <p style="margin:0 0 18px 0;font-size:13.5px;color:var(--color-text-secondary);max-width:380px;">
          Hidden cards, secret roles, and private numbers for previous players are concealed. Click below when only <strong>${activeHumanPlayer?.displayName || viewerId}</strong> is looking at the screen.
        </p>
        <button id="btn-unlock-hotseat" class="btn btn-primary">I am ${activeHumanPlayer?.displayName || viewerId} — Reveal My View</button>
      </div>
    `;
    document.getElementById('btn-unlock-hotseat')?.addEventListener('click', () => {
      if (onUnlockHotseat) onUnlockHotseat(viewerId);
    });
  } else {
    const renderer = BOARD_RENDERERS[entry.module.id];
    renderer(
      boardMount,
      view,
      legal,
      (action) => {
        if (isHotseat) {
          appState.lastHotseatHumanId = viewerId;
          appState.hotseatUnlockedFor = null;
        }
        runner.submitHumanAction(viewerId, action);
      },
      { themeModes: appState.themeModes, themeMode: appState.themeMode, humanId: viewerId }
    );
    playFlipTransition(rootEl, flipSnapshot);
  }

  document.getElementById('btn-rematch')?.addEventListener('click', onRematch);
  document.getElementById('btn-toggle-spoiler')?.addEventListener('click', onToggleSpoiler);
  document.getElementById('btn-lan-room-lobby')?.addEventListener('click', () => {
    if (onOpenLanLobby) onOpenLanLobby();
  });
  document.getElementById('form-ingame-chat')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('inp-ingame-chat');
    if (inp && inp.value.trim()) {
      appState.lanClient?.sendChat(inp.value.trim());
      inp.value = '';
    }
  });
}
