import { createBoardState } from './boardState.js';
import { SHAPE_KEYS, keyOf, isValidLinePlacement } from '../../games/monorail.js';
import { renderMonorailTileSvg } from '../icons.js';
import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderSituationBanner } from '../boardHelpers.js';

const getState = createBoardState(() => ({
  selectedShape: 'LR',
  pendingTiles: [], // up to 3 tiles in a line before confirming
}));

export function renderMonorailBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const myTurn = view.turnPlayerId === humanId && view.phase !== 'finished';

  // Compute bounding box of current board + 1 cell margin
  const coords = Object.keys(view.board).map((k) => k.split(',').map(Number));
  let minR = -2, maxR = 2, minC = -2, maxC = 3;
  for (const [r, c] of coords) {
    minR = Math.min(minR, r - 1);
    maxR = Math.max(maxR, r + 1);
    minC = Math.min(minC, c - 1);
    maxC = Math.max(maxC, c + 1);
  }
  minR = Math.max(-4, minR);
  maxR = Math.min(4, maxR);
  minC = Math.max(-4, minC);
  maxC = Math.min(5, maxC);

  const colsCount = maxC - minC + 1;
  const colorOf = (pid) => {
    if (!pid) return '#26292B';
    const pl = view.players.find((p) => p.id === pid);
    return TRANSIT_PALETTE[pl.colorIndex % TRANSIT_PALETTE.length];
  };

  // Valid single-cell targets (adjacent to existing board)
  const validEmpty = new Set();
  for (const k of Object.keys(view.board)) {
    const [r, c] = k.split(',').map(Number);
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nr = r + dr, nc = c + dc;
      const nk = keyOf(nr, nc);
      if (!view.board[nk] && !ui.pendingTiles.some((t) => t.r === nr && t.c === nc)) {
        validEmpty.add(nk);
      }
    }
  }

  const isFinished = view.phase === 'finished';
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · ${view.phase === 'impossible_challenge' ? 'IMPOSSIBLE CHALLENGE' : 'MONORAIL'}`,
      promptText: isFinished
        ? `Winner: ${view.players.find((p)=>p.id===view.winnerId)?.displayName} (${view.winReason})`
        : view.phase === 'impossible_challenge'
          ? `IMPOSSIBLE CHALLENGE! ${myTurn ? 'Complete the single closed track loop using remaining tiles, or Concede.' : `${opp.displayName} is attempting to complete the loop...`}`
          : myTurn ? 'Select a track shape below, then click 1–3 empty adjacent cells in a single straight contiguous line.' : `Waiting for ${opp.displayName}...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Tiles Left',
      rightMetricValue: view.remainingTiles,
    })}
    <div style="display:flex;justify-content:flex-end;margin-bottom:10px;gap:8px;">
      ${myTurn && view.phase === 'playing' ? `
        <button id="btn-declare-imp" class="btn btn-danger btn-sm">Declare Loop Impossible</button>
      ` : ''}
      ${myTurn && view.phase === 'impossible_challenge' ? `
        <button id="btn-concede-imp" class="btn btn-danger btn-sm">Concede (Impossible)</button>
      ` : ''}
    </div>

    <!-- Track Shape Selector -->
    ${myTurn ? `
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:14px;">
        ${SHAPE_KEYS.map((s) => `
          <button class="btn btn-sm ${ui.selectedShape === s ? 'btn-accent' : ''}" data-shape="${s}" style="padding:4px 8px;">
            ${renderMonorailTileSvg(s, false, ui.selectedShape === s ? '#FFFFFF' : '#26292B', 28)}
          </button>
        `).join('')}
      </div>
    ` : ''}

    <!-- Grid -->
    <div class="grid-board fitted-grid" style="--grid-columns:${colsCount};--grid-width:${colsCount * 60 + 12}px;">
      ${Array.from({ length: maxR - minR + 1 }).map((_, ri) => {
        const r = minR + ri;
        return Array.from({ length: colsCount }).map((__, ci) => {
          const c = minC + ci;
          const k = keyOf(r, c);
          const placed = view.board[k];
          const pend = ui.pendingTiles.find((t) => t.r === r && t.c === c);
          const isValid = myTurn && validEmpty.has(k);
          return `
            <button
              class="grid-cell ${isValid ? 'valid-target' : ''}"
              data-mr="${r}"
              data-mc="${c}"
              ${!isValid && !pend ? 'disabled' : ''}
            >
              ${placed ? renderMonorailTileSvg(placed.shape, placed.isStation, colorOf(placed.owner), 52) : ''}
              ${pend ? renderMonorailTileSvg(pend.shape, false, '#0088CC', 52) : ''}
            </button>
          `;
        }).join('');
      }).join('')}
    </div>

    ${myTurn && ui.pendingTiles.length > 0 ? (() => {
      const validLine = isValidLinePlacement(view.board, ui.pendingTiles);
      return `
        <div style="display:flex;flex-direction:column;align-items:center;gap:6px;margin-top:14px;">
          ${!validLine ? '<div style="font-size:12px;color:var(--color-error);font-weight:600;">Multiple tiles placed in one turn must form a single straight contiguous line!</div>' : '<div style="font-size:11.5px;color:var(--color-text-secondary);">Tip: Click any placed blue preview tile again to cycle its rotation.</div>'}
          <div style="display:flex;gap:8px;justify-content:center;">
            <button id="btn-confirm-mono" class="btn btn-success" ${validLine ? '' : 'disabled'}>Place ${ui.pendingTiles.length} Tile(s)</button>
            <button id="btn-clear-mono" class="btn">Clear</button>
          </div>
        </div>
      `;
    })() : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.selectedShape = btn.dataset.shape;
        renderMonorailBoard(container, view, legalActions, onAction, ctx);
      });
    });

    container.querySelectorAll('button[data-mr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset.mr);
        const c = Number(btn.dataset.mc);
        const existingPendIdx = ui.pendingTiles.findIndex((t) => t.r === r && t.c === c);
        if (existingPendIdx !== -1) {
          // Click an already-placed pending tile to cycle its orientation!
          const curShape = ui.pendingTiles[existingPendIdx].shape;
          const nextShape = SHAPE_KEYS[(SHAPE_KEYS.indexOf(curShape) + 1) % SHAPE_KEYS.length];
          ui.pendingTiles[existingPendIdx] = { r, c, shape: nextShape };
          renderMonorailBoard(container, view, legalActions, onAction, ctx);
          return;
        }
        if (ui.pendingTiles.length < 3 && ui.pendingTiles.length < view.remainingTiles) {
          ui.pendingTiles.push({ r, c, shape: ui.selectedShape });
          renderMonorailBoard(container, view, legalActions, onAction, ctx);
        }
      });
    });

    const confirmBtn = container.querySelector('#btn-confirm-mono');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        const tiles = ui.pendingTiles.slice();
        ui.pendingTiles = [];
        onAction({ type: 'PLACE_TILES', tiles });
      });
    }
    const clearBtn = container.querySelector('#btn-clear-mono');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        ui.pendingTiles = [];
        renderMonorailBoard(container, view, legalActions, onAction, ctx);
      });
    }

    const impBtn = container.querySelector('#btn-declare-imp');
    if (impBtn) {
      impBtn.addEventListener('click', () => {
        ui.pendingTiles = [];
        onAction({ type: 'DECLARE_IMPOSSIBLE' });
      });
    }
    const concedeBtn = container.querySelector('#btn-concede-imp');
    if (concedeBtn) {
      concedeBtn.addEventListener('click', () => {
        ui.pendingTiles = [];
        onAction({ type: 'CONCEDE_IMPOSSIBLE' });
      });
    }
  } else {
    ui.pendingTiles = [];
  }
}
