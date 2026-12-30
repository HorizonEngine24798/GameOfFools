import { createBoardState } from './boardState.js';
import { NJ_ROWS, NJ_COLS, MINUS_SQUARES } from '../../games/numberChess.js';
import { renderSituationBanner, renderLegendBar, renderLogBox, playerColorById } from '../boardHelpers.js';
import { renderNumberChessTokenSvg } from '../icons.js';

const getState = createBoardState(() => ({
  selSq: null,
}));

export function renderNumberChessBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const colorOf = (pid) => playerColorById(view.players, pid);

  const validTargets = new Set();
  if (myTurn && ui.selSq) {
    for (const a of legalActions) {
      if (a.from[0] === ui.selSq[0] && a.from[1] === ui.selSq[1]) validTargets.add(`${a.to[0]},${a.to[1]}`);
    }
  }

  const oppLostCount = (view.graveyard?.[opp.id] || []).length;
  const myLost = (view.graveyard?.[humanId] || []).map((v) => v === 'mine' ? 'Mine' : v === 'king' ? 'King' : v);

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · Number Janggi`,
      promptText: isFinished
        ? (view.winReason || 'Match Complete!')
        : myTurn
          ? (ui.selSq ? 'Click a highlighted green square to advance or initiate battle!' : 'Click one of your Soldiers (1–10) or King to move forward/sideways (Mines are immobile).')
          : `${activePlayer?.displayName} is maneuvering...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Pieces Left',
      rightMetricValue: `${view.scores[humanId]} : ${view.scores[opp.id]}`,
    })}

    ${renderLegendBar([
      { label: '<strong>Normal (+):</strong> Sum ≥ 10 → Higher wins; Sum &lt; 10 → Lower wins' },
      { icon: '<span style="display:inline-block;width:14px;height:14px;background:var(--color-panel-rose);border:1.5px solid #F48FB1;border-radius:3px;text-align:center;line-height:11px;color:#C2185B;font-weight:800;">−</span>', label: '<strong>Minus (−) Zone:</strong> Lower ALWAYS wins' },
      { label: '<strong>Memory Rule:</strong> Surviving enemy blocks turn face-down again after battle—remember their numbers!' },
    ])}

    ${view.lastBattle ? `<div class="rules-special-callout" style="margin-bottom:12px;text-align:center;font-weight:700;">${view.lastBattle}</div>` : ''}

    <div class="grid-board fitted-grid" style="--grid-columns:${NJ_COLS};--grid-width:${NJ_COLS * 53 + 12}px;gap:3px;">
      ${Array.from({ length: NJ_ROWS }).map((_, r) => Array.from({ length: NJ_COLS }).map((__, c) => {
        const p = view.board[r][c];
        const isMinus = MINUS_SQUARES.has(`${r},${c}`);
        const isSel = ui.selSq && ui.selSq[0] === r && ui.selSq[1] === c;
        const isValid = validTargets.has(`${r},${c}`);
        return `
          <button class="grid-cell ${isValid ? 'valid-target' : ''} ${isSel ? 'selected-cell' : ''}"
            style="${isMinus && !isValid ? 'background:var(--color-panel-rose);border-color:#F48FB1;' : ''}" data-nr="${r}" data-nc="${c}"
            aria-label="Row ${r + 1} Col ${c + 1}${isMinus ? ' Minus Zone' : ''}">
            ${isMinus ? '<span style="position:absolute;top:0px;right:3px;font-size:11px;color:#C2185B;font-weight:800;">−</span>' : ''}
            ${p ? `<span data-flip-id="${p.uid}" style="display:inline-flex;">${renderNumberChessTokenSvg(p, colorOf(p.owner), p.owner === humanId, isFinished)}</span>` : ''}
          </button>
        `;
      }).join('')).join('')}
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:10px;margin-top:12px;">
      <div class="info-callout">
        <span class="hud-label" style="margin:0;">${opp.displayName}'s Eliminated Pieces</span>
        <div class="tabular-nums" style="margin-top:4px;font-weight:600;">${oppLostCount} piece${oppLostCount === 1 ? '' : 's'} removed face-down</div>
      </div>
      <div class="info-callout">
        <span class="hud-label" style="margin:0;">Your Eliminated Pieces (${myLost.length})</span>
        <div class="tabular-nums" style="margin-top:4px;font-weight:600;">${myLost.length ? myLost.join(', ') : 'None yet'}</div>
      </div>
    </div>
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-nr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset.nr), c = Number(btn.dataset.nc);
        if (validTargets.has(`${r},${c}`) && ui.selSq) {
          const act = { type: 'MOVE', from: ui.selSq, to: [r, c] };
          ui.selSq = null;
          onAction(act);
          return;
        }
        const p = view.board[r][c];
        ui.selSq = p && p.owner === humanId && p.val !== 'mine' ? [r, c] : null;
        renderNumberChessBoard(container, view, legalActions, onAction, ctx);
      });
    });
  } else ui.selSq = null;
}
