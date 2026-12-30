import { createBoardState } from './boardState.js';
import { LC_ROWS, LC_COLS } from '../../games/laserChess.js';
import { renderSituationBanner, renderLegendBar, playerColorById } from '../boardHelpers.js';

const getState = createBoardState(() => ({
  selCell: null,
}));

function renderLaserPieceSvg(piece, color, size = 40) {
  const rot = piece.dir * 90;
  let shape = '';
  if (piece.type === 'king') {
    shape = `
      <polygon points="16,5 26,12.5 22.5,25.5 9.5,25.5 6,12.5" fill="${color}" stroke="#26292B" stroke-width="2"/>
      <polygon points="12,18 11,13 14,15 16,11 18,15 21,13 20,18" fill="#F2B705"/>
    `;
  } else if (piece.type === 'laser') {
    shape = `
      <rect x="7" y="9" width="18" height="17" rx="3" fill="${color}" stroke="#26292B" stroke-width="2"/>
      <polygon points="16,2 22,11 10,11" fill="#E53935" stroke="#26292B" stroke-width="1.5"/>
      <circle cx="16" cy="17.5" r="3" fill="#FFFFFF"/>
    `;
  } else if (piece.type === 'square') {
    shape = `
      <rect x="7" y="10" width="18" height="14" rx="2" fill="${color}" stroke="#26292B" stroke-width="2"/>
      <line x1="6" y1="8.5" x2="26" y2="8.5" stroke="#F2B705" stroke-width="4.5" stroke-linecap="round"/>
    `;
  } else if (piece.type === 'triangle') {
    shape = `
      <polygon points="7,7 7,25 25,25" fill="${color}" stroke="#26292B" stroke-width="2"/>
      <line x1="7" y1="7" x2="25" y2="25" stroke="#F2B705" stroke-width="4.2" stroke-linecap="round"/>
    `;
  } else {
    shape = `
      <circle cx="16" cy="16" r="10.5" fill="rgba(0,136,204,0.14)" stroke="${color}" stroke-width="2.3"/>
      <line x1="7" y1="25" x2="25" y2="7" stroke="#0088CC" stroke-width="3.8" stroke-linecap="round"/>
    `;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-label="${piece.type}"><title>${piece.type.toUpperCase()}</title><g transform="rotate(${rot} 16 16)">${shape}</g></svg>`;
}

export function renderLaserChessBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId } = ctx;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const colorOf = (pid) => playerColorById(view.players, pid);

  const validTargets = new Set();
  if (myTurn && ui.selCell) {
    for (const a of legalActions) {
      if (a.type === 'MOVE' && a.from[0] === ui.selCell[0] && a.from[1] === ui.selCell[1]) {
        validTargets.add(`${a.to[0]},${a.to[1]}`);
      }
    }
  }

  const beamLines = [];
  for (const beam of view.lastBeams || []) {
    const bColor = colorOf(beam.owner);
    for (const [[r1, c1], [r2, c2]] of beam.segments) {
      const x1 = c1 * 48 + 24, y1 = r1 * 48 + 24;
      const x2 = c2 * 48 + 24, y2 = r2 * 48 + 24;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const ang = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
      beamLines.push(`
        <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${bColor}" stroke-width="3.2" stroke-dasharray="6 3" opacity="0.9" />
        <polygon points="-3.5,-3 3.5,0 -3.5,3" transform="translate(${mx},${my}) rotate(${ang})" fill="${bColor}" />
      `);
    }
  }

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · Laser Chess`,
      promptText: isFinished
        ? (view.winReason || 'Match Complete!')
        : myTurn
          ? (ui.selCell ? 'Click a highlighted adjacent square to Move, or click Rotate ±90° below!' : 'Click any of your Mirrors, Shields, Splitter, or King to Move or Rotate 90°.')
          : `${activePlayer?.displayName} is aligning mirrors...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Pieces',
      rightMetricValue: view.players.map((p) => view.scores[p.id]).join(' : '),
    })}

    ${renderLegendBar([
      { icon: renderLaserPieceSvg({ type: 'laser', dir: 0 }, '#26292B', 22), label: 'Fixed Laser (fires end of turn)' },
      { icon: renderLaserPieceSvg({ type: 'king', dir: 0 }, '#0088CC', 22), label: 'King (hit = lose)' },
      { icon: renderLaserPieceSvg({ type: 'square', dir: 0 }, '#0088CC', 22), label: 'Shield (yellow reflects, dark breaks)' },
      { icon: renderLaserPieceSvg({ type: 'triangle', dir: 0 }, '#0088CC', 22), label: '45° Mirror (yellow deflects 90°)' },
      { icon: renderLaserPieceSvg({ type: 'splitter', dir: 0 }, '#0088CC', 22), label: 'Splitter (splits into 2 beams, immune)' },
    ])}

    <div style="position:relative;width:392px;max-width:100%;margin:0 auto;">
      ${beamLines.length ? `
        <svg viewBox="0 0 384 384" class="laser-overlay">
          ${beamLines.join('')}
        </svg>
      ` : ''}
      <div class="grid-board fitted-grid" style="--grid-columns:${LC_COLS};--grid-width:392px;gap:2px;padding:4px;">
        ${Array.from({ length: LC_ROWS }).map((_, r) => Array.from({ length: LC_COLS }).map((__, c) => {
          const p = view.board[r][c];
          const isSel = ui.selCell && ui.selCell[0] === r && ui.selCell[1] === c;
          const isValid = validTargets.has(`${r},${c}`);
          return `
            <button class="grid-cell ${isValid ? 'valid-target' : ''} ${isSel ? 'selected-cell' : ''}"
              data-lr="${r}" data-lc="${c}">
              ${p ? `<div data-flip-id="${p.uid}">${renderLaserPieceSvg(p, colorOf(p.owner))}</div>` : ''}
            </button>
          `;
        }).join('')).join('')}
      </div>
    </div>

    ${myTurn && ui.selCell ? `
      <div class="action-bar">
        <button id="btn-rot-l" class="btn btn-accent">Rotate ⟲ −90°</button>
        <button id="btn-rot-r" class="btn btn-accent">Rotate ⟳ +90°</button>
      </div>
    ` : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-lr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset.lr), c = Number(btn.dataset.lc);
        if (validTargets.has(`${r},${c}`) && ui.selCell) {
          const act = { type: 'MOVE', from: ui.selCell, to: [r, c] };
          ui.selCell = null;
          onAction(act);
          return;
        }
        const p = view.board[r][c];
        ui.selCell = p && p.owner === humanId && p.type !== 'laser' ? [r, c] : null;
        renderLaserChessBoard(container, view, legalActions, onAction, ctx);
      });
    });
    container.querySelector('#btn-rot-l')?.addEventListener('click', () => {
      const at = ui.selCell; ui.selCell = null; onAction({ type: 'ROTATE', at, delta: -1 });
    });
    container.querySelector('#btn-rot-r')?.addEventListener('click', () => {
      const at = ui.selCell; ui.selCell = null; onAction({ type: 'ROTATE', at, delta: 1 });
    });
  } else ui.selCell = null;
}
