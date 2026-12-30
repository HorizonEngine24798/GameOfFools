import { localizeGameName } from '../data/catalog.js';
import { getRulesDoc } from '../data/rulesDocs.js';
import { renderPlayerStrip } from './components.js';
import { captureFlipSnapshot, playFlipTransition } from './animator.js';
import { BOARD_RENDERERS } from './boards/index.js';

import { openGameGuide, renderGameGuide } from './gameGuide.js';
import { openAdvantageShop } from './advantageShop.js';
import { soundFx } from './sound.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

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
            <strong>${escapeHtml(c.sender)}:</strong> ${escapeHtml(c.text)}
          </div>
        `).join('')}
      </div>
      <form id="form-ingame-chat" style="display:flex;gap:6px;">
        <input id="inp-ingame-chat" type="text" class="search-input" style="flex:1;min-width:0;min-height:32px;padding:4px 8px;font-size:12px;" placeholder="Write a message…" aria-label="Table chat message" maxlength="200" />
        <button type="submit" class="btn btn-accent btn-sm" style="min-height:32px;">Send</button>
      </form>
    </div>
  `;
}

export function renderGameView(rootEl, appState, { onRematch, onHowToPlay, onUnlockHotseat, onOpenLanLobby, onPlayFull, onActionError }) {
  const runner = appState.runner;
  const isHotseat = appState.playMode === 'hotseat';
  const isLan = appState.playMode === 'lan';
  const practice = Boolean(appState.practice);
  const online = appState.playMode === 'room';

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
  const tutorialQuery = new URLSearchParams({ tutorial: entry.module.id, theme: appState.themeMode });
  const tutorialUrl = `${online ? '/app/' : ''}?${tutorialQuery}`;
  const scoreMap = view.scores || view.chips || {};
  const shop = appState.playMode === 'solo' && runner.getAdvantageShop(viewerId);

  // Check if Pass-and-Play privacy curtain should shield the board before a new local human acts
  const activeHumanPlayer = view.players.find((p) => p.id === viewerId);
  const needsPrivacyCurtain = isHotseat
    && !runner.isTerminal()
    && appState.hotseatUnlockedFor !== viewerId;
  const waitingForBot = needsPrivacyCurtain && view.turnPlayerId !== viewerId;
  const playerName = escapeHtml(activeHumanPlayer?.displayName || viewerId);

  const flipSnapshot = needsPrivacyCurtain ? null : captureFlipSnapshot(rootEl);

  const canRematch = online ? Boolean(onRematch) : !isLan || appState.lanClient?.isHost;
  const prevGuide = rootEl.querySelector('.rules-guide');
  const matchKey = `${title}:${appState.playMode}:${practice}`;
  const guideOpen = prevGuide && rootEl.dataset.matchKey === matchKey
    ? new Map([...prevGuide.querySelectorAll('details[data-guide]')].map((item) => [item.dataset.guide, item.open]))
    : null;
  const chatInput = rootEl.querySelector('#inp-ingame-chat');
  const chatDraft = chatInput?.value || '';
  const chatFocused = chatInput && document.activeElement === chatInput;
  const draftSelection = chatFocused ? [chatInput.selectionStart, chatInput.selectionEnd] : [];
  rootEl.dataset.matchKey = matchKey;

  rootEl.innerHTML = `
    <header class="match-heading">
      <div>
        <h1>${title}</h1>
        <p>${online ? 'Multiplayer'
          : isLan ? `Room ${escapeHtml(appState.lanClient?.room?.code)} · Seat ${viewerId.toUpperCase()}`
          : isHotseat ? 'Pass &amp; Play'
          : practice ? 'Practice match'
          : `Singleplayer · ${activeHumanPlayer?.difficulty || appState.selectedDifficulty} AI`}
        </p>
      </div>
      <div class="club-actions">
        ${onHowToPlay
          ? '<button class="btn btn-sm" id="btn-how-to-play">How to Play</button>'
          : `<a class="btn btn-sm" id="btn-how-to-play" href="${escapeHtml(tutorialUrl)}" target="_blank" rel="noopener" aria-label="How to Play (opens in a new tab)">How to Play</a>`}
        <button class="btn btn-sm" id="btn-win-condition" aria-haspopup="dialog">Win Condition</button>
        ${shop ? '<button type="button" class="btn btn-sm" id="btn-optional-advantage" aria-haspopup="dialog">Optional advantage</button>' : ''}
        ${practice ? '<button class="btn btn-primary btn-sm" id="btn-play-full">Play vs AI</button>' : ''}
        ${canRematch ? `<button id="btn-rematch" class="btn btn-sm">${practice ? 'Reset practice' : results ? 'Play again' : 'Restart match'}</button>` : ''}
      </div>
    </header>

    ${needsPrivacyCurtain ? '' : renderPlayerStrip(view.players, view.turnPlayerId, scoreMap)}
    <div class="game-workspace">
      <div class="match-board">
        <div id="board-mount" class="board-canvas"></div>
        ${results ? `
          <section class="surface-card match-result">
            <h2>${results.isDraw
              ? 'Match tied'
              : `Winner · ${escapeHtml(results.winners.map((id) => view.players.find((p) => p.id === id)?.displayName).join(', '))}`}</h2>
            ${results.reason ? `<p>${escapeHtml(results.reason)}</p>` : ''}
            ${results.advantagePoints ? `<table><caption>Match settlement</caption>
              <thead><tr><th scope="col">Player</th><th scope="col">Table score</th><th scope="col">Purchased points</th><th scope="col">Ranking points</th></tr></thead>
              <tbody>${view.players.map(({ id, displayName }) => `<tr><th scope="row">${escapeHtml(displayName)}</th>
                <td>${results.baseScores[id]}</td><td>+${results.advantagePoints[id]}</td><td>${results.scores[id]}</td></tr>`).join('')}</tbody>
            </table>` : ''}
          </section>
        ` : ''}
      </div>
      <div class="side-panel">
        ${isLan ? renderLanRoomSidePanel(appState.lanClient) : ''}
        ${renderGameGuide(doc, entry.module.id, appState.variant)}
      </div>
    </div>`;

  rootEl.querySelectorAll('details[data-guide]').forEach((item) => {
    if (guideOpen?.has(item.dataset.guide)) item.open = guideOpen.get(item.dataset.guide);
  });
  rootEl.querySelector('#btn-play-full')?.addEventListener('click', onPlayFull);
  rootEl.querySelector('#btn-how-to-play').addEventListener('click', onHowToPlay ?? null);
  rootEl.querySelector('#btn-win-condition').addEventListener('click', () => openGameGuide(rootEl, doc, entry.module.id, appState.variant));
  rootEl.querySelector('#btn-optional-advantage')?.addEventListener('click', (event) =>
    openAdvantageShop(event.currentTarget, runner, viewerId));
  const restoredChat = rootEl.querySelector('#inp-ingame-chat');
  if (restoredChat) {
    restoredChat.value = chatDraft;
    if (chatFocused) {
      restoredChat.focus({ preventScroll: true });
      restoredChat.setSelectionRange(...draftSelection);
    }
  }

  const boardMount = rootEl.querySelector('#board-mount');
  if (needsPrivacyCurtain) {
    boardMount.innerHTML = `
      <div class="hotseat-curtain">
        <h2>${waitingForBot ? 'AI turn' : `Pass the device to ${playerName}`}</h2>
        <p>${waitingForBot ? 'The table will open for the next player after the AI finishes.' : 'Reveal the board when only you can see the screen.'}</p>
        ${waitingForBot ? '' : `<button id="btn-unlock-hotseat" class="btn btn-primary">I’m ${playerName}. Reveal my view</button>`}
      </div>
    `;
    rootEl.querySelector('#btn-unlock-hotseat')?.addEventListener('click', () => {
      soundFx.play('turn');
      onUnlockHotseat?.(viewerId);
    });
  } else {
    const renderer = BOARD_RENDERERS[entry.module.id];
    renderer(
      boardMount,
      view,
      legal,
      (action) => {
        if (isHotseat) appState.lastHotseatHumanId = viewerId;
        try {
          runner.submitHumanAction(viewerId, action);
        } catch (error) {
          soundFx.play('error');
          if (isHotseat) appState.hotseatUnlockedFor = viewerId;
          if (onActionError) onActionError(error);
          else {
            const status = document.createElement('p');
            status.className = 'info-callout';
            status.setAttribute('role', 'alert');
            status.textContent = error.message || 'This move is unavailable.';
            boardMount.querySelector('[role="alert"]')?.remove();
            boardMount.prepend(status);
          }
        }
      },
      { themeModes: appState.themeModes, themeMode: appState.themeMode, humanId: viewerId, stateKey: appState.boardStateKey || runner }
    );
    playFlipTransition(rootEl, flipSnapshot);
  }

  rootEl.querySelector('#btn-rematch')?.addEventListener('click', onRematch);
  rootEl.querySelector('#btn-lan-room-lobby')?.addEventListener('click', () => {
    if (onOpenLanLobby) onOpenLanLobby();
  });
  rootEl.querySelector('#form-ingame-chat')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = rootEl.querySelector('#inp-ingame-chat');
    if (inp && inp.value.trim()) {
      appState.lanClient?.sendChat(inp.value.trim());
      inp.value = '';
    }
  });
}
