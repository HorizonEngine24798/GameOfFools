import { NJ_ROWS, NJ_COLS, MINUS_SQUARES } from '../../games/numberChess.js';
import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderSituationBanner, renderLogBox } from '../boardHelpers.js';

let selSq = null;

export function renderNumberChessBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const colorOf = (pid) => TRANSIT_PALETTE[view.players.find((p) => p.id === pid).colorIndex % 16];

  const validTargets = new Set();
  if (myTurn && selSq) {
    for (const a of legalActions) {
      if (a.from[0] === selSq[0] && a.from[1] === selSq[1]) validTargets.add(`${a.to[0]},${a.to[1]}`);
    }
  }

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · Pink (−) Squares Invert High/Low!`,
      promptText: isFinished
        ? (view.winReason || 'Match Complete!')
        : myTurn
          ? (selSq ? 'Click a green target square to advance or attack!' : 'Click one of your Number Soldiers (1–10) or King (★) to move forward/sideways.')
          : `${activePlayer?.displayName} is maneuvering...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Pieces Left',
      rightMetricValue: `${view.scores[humanId]} vs ${view.scores[view.players.find((p)=>p.id!==humanId).id]}`,
    })}

    ${view.lastBattle ? `<div class="rules-special-callout" style="margin-bottom:12px;text-align:center;font-weight:700;">${view.lastBattle}</div>` : ''}

    <div class="grid-board" style="grid-template-columns:repeat(${NJ_COLS},48px);gap:3px;">
      ${Array.from({ length: NJ_ROWS }).map((_, r) => Array.from({ length: NJ_COLS }).map((__, c) => {
        const p = view.board[r][c];
        const isMinus = MINUS_SQUARES.has(`${r},${c}`);
        const isSel = selSq && selSq[0] === r && selSq[1] === c;
        const isValid = validTargets.has(`${r},${c}`);
        const label = !p ? '' : p.val === 'king' ? '★K' : p.val === 'mine' ? '💣' : p.val;
        return `
          <button class="grid-cell ${isValid ? 'valid-target' : ''} ${isSel ? 'selected-cell' : ''}"
            style="width:48px;height:46px;${isMinus && !isValid ? 'background:#FCE4EC;border-color:#F48FB1;' : ''}" data-nr="${r}" data-nc="${c}">
            ${isMinus ? '<span style="position:absolute;top:1px;right:3px;font-size:11px;color:#C2185B;font-weight:800;">−</span>' : ''}
            ${p ? `<span data-flip-id="${p.uid}" style="width:34px;height:34px;border-radius:6px;background:${colorOf(p.owner)};border:2px solid ${p.revealed ? '#F2B705' : '#26292B'};color:#FFF;display:inline-flex;align-items:center;justify-content:center;font-size:12.5px;font-weight:800;font-family:var(--font-mono);">${label}</span>` : ''}
          </button>
        `;
      }).join('')).join('')}
    </div>

    ${view.history?.length ? renderLogBox('Battle Log', view.history) : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-nr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset.nr), c = Number(btn.dataset.nc);
        if (validTargets.has(`${r},${c}`) && selSq) {
          const act = { type: 'MOVE', from: selSq, to: [r, c] };
          selSq = null;
          onAction(act);
          return;
        }
        const p = view.board[r][c];
        selSq = p && p.owner === humanId && p.val !== 'mine' ? [r, c] : null;
        renderNumberChessBoard(container, view, legalActions, onAction, ctx);
      });
    });
  } else selSq = null;
}
