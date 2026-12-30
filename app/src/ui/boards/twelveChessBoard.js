import { createBoardState } from './boardState.js';
import { renderTwelveChessPieceSvg } from '../icons.js';
import { localizeTerm } from '../../data/catalog.js';
import { ROWS, COLS } from '../../games/twelveChess.js';
import { renderSituationBanner, renderLegendBar, playerColorById } from '../boardHelpers.js';

const getState = createBoardState(() => ({
  selectedSquare: null,
  selectedReserve: null,
}));

export function renderTwelveChessBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId, themeModes, themeMode } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const isFinished = view.phase === 'finished';
  const myTurn = view.turnPlayerId === humanId && !isFinished;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const p0Id = view.players[0].id;
  const colorOf = (pid) => playerColorById(view.players, pid);

  const labelMap = {
    king: localizeTerm('twelve_chess', 'king', 'King', themeModes, themeMode),
    minister: localizeTerm('twelve_chess', 'minister', 'Minister', themeModes, themeMode),
    general: localizeTerm('twelve_chess', 'general', 'General', themeModes, themeMode),
    man: localizeTerm('twelve_chess', 'man', 'Man', themeModes, themeMode),
    feudal_lord: localizeTerm('twelve_chess', 'feudal_lord', 'Feudal Lord', themeModes, themeMode),
  };

  const validTargets = new Set();
  if (myTurn && ui.selectedSquare) {
    for (const a of legalActions) {
      if (a.type === 'MOVE' && a.from[0] === ui.selectedSquare[0] && a.from[1] === ui.selectedSquare[1]) {
        validTargets.add(`${a.to[0]},${a.to[1]}`);
      }
    }
  } else if (myTurn && ui.selectedReserve) {
    for (const a of legalActions) {
      if (a.type === 'DROP' && a.pieceType === ui.selectedReserve) {
        validTargets.add(`${a.to[0]},${a.to[1]}`);
      }
    }
  }

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · Twelve Janggi`,
      promptText: isFinished
        ? `Winner: ${view.players.find((p) => p.id === view.winnerId)?.displayName || 'Draw'} (${view.winReason})`
        : myTurn
          ? 'Select one of your pieces on the 4×3 grid (perimeter arrows show legal move directions) or drop a captured piece.'
          : `Waiting for ${opp.displayName}...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Reserves',
      rightMetricValue: `${view.reserves[humanId].length} : ${view.reserves[opp.id].length}`,
    })}

    ${renderLegendBar([
      { label: '<strong>KNG:</strong> 8-way (+ enemy zone survival win)' },
      { label: '<strong>GEN:</strong> 4 orthogonals' },
      { label: '<strong>MIN:</strong> 4 diagonals' },
      { label: '<strong>MAN → LRD:</strong> 1 forward (promotes in enemy back row)' },
    ])}

    <div style="text-align:center;margin-bottom:10px;">
      <span class="hud-label">${opp.displayName}'s Captured Reserve:</span>
      <span style="font-size:12px;">
        ${view.reserves[opp.id].length > 0 ? view.reserves[opp.id].map((t) => labelMap[t]).join(', ') : 'Empty'}
      </span>
    </div>

    <div class="grid-board" style="grid-template-columns: repeat(3, 1fr);">
      ${Array.from({ length: ROWS }).map((_, r) =>
        Array.from({ length: COLS }).map((__, c) => {
          const piece = view.board[r][c];
          const isTarget = validTargets.has(`${r},${c}`);
          const isSel = ui.selectedSquare && ui.selectedSquare[0] === r && ui.selectedSquare[1] === c;
          const zoneBg = r === 0 ? 'background:var(--color-panel-rose);' : r === 3 ? 'background:var(--color-panel-blue);' : '';
          return `
            <button
              class="grid-cell ${isTarget ? 'valid-target' : ''} ${isSel ? 'selected-cell' : ''}"
              style="${!isTarget ? zoneBg : ''}"
              data-r="${r}"
              data-c="${c}"
              aria-label="Row ${r + 1} Column ${c + 1}"
            >
              ${piece ? `<div data-flip-id="${piece.uid || `${r}-${c}`}">${renderTwelveChessPieceSvg(
                piece.type,
                piece.owner === p0Id ? 0 : 1,
                colorOf(piece.owner),
                labelMap[piece.type]
              )}</div>` : ''}
            </button>
          `;
        }).join('')
      ).join('')}
    </div>

    <div style="margin-top:14px;text-align:center;">
      <div class="hud-label">Your Captured Reserve (Click to Drop outside opponent's back row)</div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
        ${view.reserves[humanId].length === 0
          ? '<span style="font-size:12px;color:var(--color-text-secondary);">No captured pieces</span>'
          : view.reserves[humanId].map((t) => `
              <button class="btn btn-sm ${ui.selectedReserve === t ? 'btn-accent' : ''}" data-drop="${t}" ${myTurn ? '' : 'disabled'}>
                Drop ${labelMap[t]}
              </button>
            `).join('')}
      </div>
    </div>
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-r]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset.r);
        const c = Number(btn.dataset.c);
        if (validTargets.has(`${r},${c}`)) {
          if (ui.selectedSquare) {
            const act = { type: 'MOVE', from: ui.selectedSquare, to: [r, c] };
            ui.selectedSquare = null;
            onAction(act);
            return;
          }
          if (ui.selectedReserve) {
            const act = { type: 'DROP', pieceType: ui.selectedReserve, to: [r, c] };
            ui.selectedReserve = null;
            onAction(act);
            return;
          }
        }
        const piece = view.board[r][c];
        if (piece && piece.owner === humanId) {
          ui.selectedSquare = [r, c];
          ui.selectedReserve = null;
        } else {
          ui.selectedSquare = null;
          ui.selectedReserve = null;
        }
        renderTwelveChessBoard(container, view, legalActions, onAction, ctx);
      });
    });

    container.querySelectorAll('button[data-drop]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.selectedReserve = btn.dataset.drop;
        ui.selectedSquare = null;
        renderTwelveChessBoard(container, view, legalActions, onAction, ctx);
      });
    });
  } else {
    ui.selectedSquare = null;
    ui.selectedReserve = null;
  }
}
