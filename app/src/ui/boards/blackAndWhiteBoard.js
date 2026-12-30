import { localizeTerm } from '../../data/catalog.js';
import { renderSituationBanner } from '../boardHelpers.js';

export function renderBlackAndWhiteBoard(container, view, legalActions, onAction, ctx) {
  const { themeModes, themeMode, humanId } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const isFinished = view.phase === 'finished';
  const myTurn = view.turnPlayerId === humanId && !isFinished;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const oppCounts = view.tileCounts[opp.id];

  const blackLabel = localizeTerm('black_and_white', 'black', 'Black Tile', themeModes, themeMode);
  const whiteLabel = localizeTerm('black_and_white', 'white', 'White Tile', themeModes, themeMode);

  const lastRound = view.history.length > 0 ? view.history[view.history.length - 1] : null;
  const oppLedThisRound = view.currentPlay && view.currentPlay.firstPlayerId === opp.id;

  const promptText = isFinished
    ? (view.winnerId ? `Winner: ${view.players.find((p) => p.id === view.winnerId)?.displayName}` : '9-Round Tie!')
    : myTurn
      ? (oppLedThisRound
          ? `${opp.displayName} led a ${view.currentPlay.firstColor.toUpperCase()} (${view.currentPlay.firstColor === 'black' ? 'EVEN' : 'ODD'}) tile face-down! Select a tile from your hand to counter.`
          : 'You have the Lead! Click any remaining tile in your hand to play face-down (only its Black/White color is shown).')
      : `Waiting for ${opp.displayName} to play a tile...`;

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Round ${view.round} / ${view.totalRounds} · ${view.currentPlay ? 'COUNTER PLAY' : 'LEAD PLAY'}`,
      promptText,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Score (You : Opp)',
      rightMetricValue: `${view.scores[humanId]} : ${view.scores[opp.id]}`,
    })}

    <!-- Opponent Physical Face-Down Tile Rack -->
    <div class="bw-opponent-rack" style="padding:12px 14px;border-radius:10px;border:2px solid var(--color-border-crisp);background:var(--color-panel-soft);margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <span class="hud-label" style="margin:0;">${opp.displayName}'s Unplayed Tiles (${oppCounts.total} left)</span>
        <div style="display:flex;gap:8px;">
          <span class="badge" style="background:#26292B;color:#FFF;border-color:#26292B;">${blackLabel} (Even): <strong class="tabular-nums">${oppCounts.black}</strong></span>
          <span class="badge" style="background:#FFF;color:#26292B;border-color:#26292B;">${whiteLabel} (Odd): <strong class="tabular-nums">${oppCounts.white}</strong></span>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        ${Array.from({ length: oppCounts.black }).map((_, i) => `
          <div style="width:34px;height:44px;border-radius:6px;background:#26292B;color:#FFF;border:2px solid #26292B;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:13px;" title="Hidden Black (Even) Tile">
            <span>?</span>
            <span style="font-size:7.5px;opacity:0.7;">EVEN</span>
          </div>
        `).join('')}
        ${Array.from({ length: oppCounts.white }).map((_, i) => `
          <div style="width:34px;height:44px;border-radius:6px;background:#FFFFFF;color:#26292B;border:2px solid #26292B;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:13px;" title="Hidden White (Odd) Tile">
            <span>?</span>
            <span style="font-size:7.5px;opacity:0.65;">ODD</span>
          </div>
        `).join('')}
      </div>
    </div>

    <!-- Central 2D Clash Arena -->
    <div class="bw-clash" style="padding:14px;border-radius:10px;border:2px dashed var(--color-grid-line);background:var(--color-bg-surface);margin-bottom:16px;display:flex;justify-content:center;align-items:center;gap:24px;flex-wrap:wrap;">
      ${oppLedThisRound ? `
        <div style="text-align:center;">
          <div class="hud-label">${opp.displayName} Led</div>
          <div data-flip-id="bw-clash-opp-${view.round}" class="tile-btn ${view.currentPlay.firstColor === 'black' ? 'tile-black' : 'tile-white'}" style="cursor:default;margin:0 auto;">
            <span>?</span>
            <span style="font-size:9px;">${view.currentPlay.firstColor === 'black' ? 'EVEN' : 'ODD'}</span>
          </div>
        </div>
        <div style="font-weight:800;font-size:16px;color:var(--color-text-secondary);">VS</div>
        <div style="text-align:center;">
          <div class="hud-label">Your Counter</div>
          <div style="width:52px;height:66px;border-radius:8px;border:2px dashed var(--color-valid-move);background:var(--color-panel-green);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:var(--color-valid-move);">PICK</div>
        </div>
      ` : view.currentPlay ? `
        <div style="text-align:center;">
          <div class="hud-label">Your lead</div>
          <div data-flip-id="bw-my-tile-${view.currentPlay.firstTile}" class="tile-btn ${view.currentPlay.firstColor === 'black' ? 'tile-black' : 'tile-white'}" style="cursor:default;margin:0 auto;">
            <span>${view.currentPlay.firstTile}</span>
            <span style="font-size:9px;">${view.currentPlay.firstColor === 'black' ? 'EVEN' : 'ODD'}</span>
          </div>
        </div>
        <div style="font-size:12.5px;color:var(--color-text-secondary);">${ctx.tutorial ? `Visible to opponent: ${view.currentPlay.firstColor}` : `Waiting for ${opp.displayName} to answer.`}</div>
      ` : lastRound ? (() => {
        const myP = lastRound.plays[humanId];
        const oppP = lastRound.plays[opp.id];
        const res = lastRound.winnerId === humanId ? 'YOU WON ROUND ' + lastRound.round : lastRound.winnerId === opp.id ? opp.displayName.toUpperCase() + ' WON ROUND ' + lastRound.round : 'ROUND ' + lastRound.round + ' TIED';
        const resCol = lastRound.winnerId === humanId ? 'var(--color-valid-move)' : lastRound.winnerId === opp.id ? 'var(--color-error)' : 'var(--color-text-secondary)';
        return `
          <div style="text-align:center;">
            <div class="hud-label">Your R${lastRound.round} Tile</div>
            <div class="tile-btn ${myP.color === 'black' ? 'tile-black' : 'tile-white'}" style="cursor:default;margin:0 auto;">
              <span>${myP.tile}</span>
              <span style="font-size:9px;">${myP.color === 'black' ? 'EVEN' : 'ODD'}</span>
            </div>
          </div>
          <div style="text-align:center;">
            <div style="font-size:11px;font-weight:800;color:${resCol};letter-spacing:0.04em;">${res}</div>
            <div style="font-size:11px;color:var(--color-text-secondary);margin-top:3px;">(Opponent digits stay secret!)</div>
          </div>
          <div style="text-align:center;">
            <div class="hud-label">${opp.displayName}'s R${lastRound.round} Tile</div>
            <div class="tile-btn ${oppP.color === 'black' ? 'tile-black' : 'tile-white'}" style="cursor:default;margin:0 auto;">
              <span>${oppP.tile !== null ? oppP.tile : '?'}</span>
              <span style="font-size:9px;">${oppP.color === 'black' ? 'EVEN' : 'ODD'}</span>
            </div>
          </div>
        `;
      })() : `
        <div style="font-size:12.5px;color:var(--color-text-secondary);text-align:center;">
          Round 1 Clash Table — Play a Black (0, 2, 4, 6, 8) or White (1, 3, 5, 7) tile to begin.
        </div>
      `}
    </div>

    <!-- My Hand (0..8) -->
    <div class="bw-hand">
      <div class="hud-label">Your Hand (${view.myHand.length} tiles left${ctx.tutorial ? '' : ' — Click to Play'})</div>
      <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:8px;">
        ${[0,1,2,3,4,5,6,7,8].map((t) => {
          const inHand = view.myHand.includes(t);
          const isBlack = t % 2 === 0;
          if (!inHand) {
            return `<div class="tile-btn" style="opacity:0.20;border-style:dashed;cursor:default;">${t}</div>`;
          }
          return `
            <button
              class="tile-btn ${isBlack ? 'tile-black' : 'tile-white'}"
              data-flip-id="bw-my-tile-${t}"
              data-tile="${t}"
              ${myTurn ? '' : 'disabled'}
              title="${isBlack ? blackLabel : whiteLabel} (${t})"
            >
              <span>${t}</span>
              <span style="font-size:9px;letter-spacing:0.04em;opacity:0.75;">${isBlack ? 'EVEN' : 'ODD'}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Round History -->
    ${view.history.length > 0 ? `
      <div style="margin-top:18px;">
        <div class="hud-label">Round History (Opponent Numbers Stay Hidden Until Match End)</div>
        <div class="event-log" style="max-height:140px;">
          ${view.history.slice().reverse().map((h) => {
            const myPlay = h.plays[humanId];
            const oppPlay = h.plays[opp.id];
            const res = h.winnerId === humanId ? 'WON' : h.winnerId === opp.id ? 'LOST' : 'TIE';
            const resColor = h.winnerId === humanId ? 'var(--color-valid-move)' : h.winnerId === opp.id ? 'var(--color-error)' : 'var(--color-text-secondary)';
            return `
              <div class="event-log-item" style="border-left-color:${resColor};display:flex;justify-content:space-between;">
                <span>R${h.round}: You played <strong>${myPlay.tile}</strong> (${myPlay.color}) vs ${opp.displayName}'s <strong>${oppPlay.color.toUpperCase()}</strong> ${oppPlay.tile !== null ? `(${oppPlay.tile})` : '(?)'}</span>
                <strong style="color:${resColor};">${res}</strong>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-tile]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onAction({ type: 'PLAY_TILE', tile: Number(btn.dataset.tile) });
      });
    });
  }
}
