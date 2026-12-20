import { LC_ROWS, LC_COLS } from '../../games/laserChess.js';
import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderSituationBanner } from '../boardHelpers.js';

let selCell = null;

function renderLaserPieceSvg(piece, color) {
  const rot = piece.dir * 90;
  let shape = '';
  if (piece.type === 'king') {
    shape = `<polygon points="16,6 25,13 22,25 10,25 7,13" fill="${color}" stroke="#26292B" stroke-width="2"/><circle cx="16" cy="16" r="3" fill="#FFF"/>`;
  } else if (piece.type === 'laser') {
    shape = `<rect x="7" y="8" width="18" height="18" rx="3" fill="#26292B"/><polygon points="16,3 22,12 10,12" fill="#E53935"/>`;
  } else if (piece.type === 'square') {
    // 1-sided flat mirror facing North (dir=0), rotated by dir*90
    shape = `<rect x="7" y="10" width="18" height="14" rx="2" fill="${color}" stroke="#26292B" stroke-width="2"/><line x1="6" y1="9" x2="26" y2="9" stroke="#F2B705" stroke-width="4.5" stroke-linecap="round"/>`;
  } else if (piece.type === 'triangle') {
    // 1-sided 45° mirror open to North & East when dir=0
    shape = `<polygon points="7,7 7,25 25,25" fill="${color}" stroke="#26292B" stroke-width="2"/><line x1="7" y1="7" x2="25" y2="25" stroke="#F2B705" stroke-width="4" stroke-linecap="round"/>`;
  } else {
    // Splitter: passes through & reflects 90°
    shape = `<circle cx="16" cy="16" r="10" fill="rgba(0,136,204,0.12)" stroke="${color}" stroke-width="2.5"/><line x1="7" y1="25" x2="25" y2="7" stroke="#0088CC" stroke-width="3.5" stroke-linecap="round"/>`;
  }
  return `<svg width="40" height="40" viewBox="0 0 32 32"><g transform="rotate(${rot} 16 16)">${shape}</g></svg>`;
}

export function renderLaserChessBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const colorOf = (pid) => TRANSIT_PALETTE[view.players.find((p) => p.id === pid).colorIndex % 16];

  const validTargets = new Set();
  if (myTurn && selCell) {
    for (const a of legalActions) {
      if (a.type === 'MOVE' && a.from[0] === selCell[0] && a.from[1] === selCell[1]) {
        validTargets.add(`${a.to[0]},${a.to[1]}`);
      }
    }
  }

  const beamLines = [];
  for (const beam of view.lastBeams || []) {
    const bColor = colorOf(beam.owner);
    for (const [[r1, c1], [r2, c2]] of beam.segments) {
      beamLines.push(`<line x1="${c1 * 48 + 24}" y1="${r1 * 48 + 24}" x2="${c2 * 48 + 24}" y2="${r2 * 48 + 24}" stroke="${bColor}" stroke-width="3.2" stroke-dasharray="6 3" opacity="0.88" />`);
    }
  }

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · Yellow Edges Reflect / Solid Sides Break`,
      promptText: isFinished
        ? (view.winReason || 'Match Complete!')
        : myTurn
          ? (selCell ? 'Click a highlighted adjacent square to Move, or click Rotate ±90° below!' : 'Click any of your Knights, Splitter, or King to Move or Rotate 90°.')
          : `${activePlayer?.displayName} is aligning mirrors...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
    })}

    <div style="position:relative;width:392px;margin:0 auto;">
      ${beamLines.length ? `
        <svg viewBox="0 0 384 384" style="position:absolute;top:4px;left:4px;width:384px;height:384px;pointer-events:none;z-index:10;">
          ${beamLines.join('')}
        </svg>
      ` : ''}
      <div class="grid-board" style="grid-template-columns:repeat(${LC_COLS},46px);gap:2px;padding:4px;">
        ${Array.from({ length: LC_ROWS }).map((_, r) => Array.from({ length: LC_COLS }).map((__, c) => {
          const p = view.board[r][c];
          const isSel = selCell && selCell[0] === r && selCell[1] === c;
          const isValid = validTargets.has(`${r},${c}`);
          return `
            <button class="grid-cell ${isValid ? 'valid-target' : ''} ${isSel ? 'selected-cell' : ''}"
              style="width:46px;height:46px;padding:0;" data-lr="${r}" data-lc="${c}">
              ${p ? `<div data-flip-id="${p.uid}">${renderLaserPieceSvg(p, colorOf(p.owner))}</div>` : ''}
            </button>
          `;
        }).join('')).join('')}
      </div>
    </div>

    ${myTurn && selCell ? `
      <div style="display:flex;gap:10px;justify-content:center;margin-top:14px;">
        <button id="btn-rot-l" class="btn btn-accent">Rotate ⟲ −90°</button>
        <button id="btn-rot-r" class="btn btn-accent">Rotate ⟳ +90°</button>
      </div>
    ` : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-lr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const r = Number(btn.dataset.lr), c = Number(btn.dataset.lc);
        if (validTargets.has(`${r},${c}`) && selCell) {
          const act = { type: 'MOVE', from: selCell, to: [r, c] };
          selCell = null;
          onAction(act);
          return;
        }
        const p = view.board[r][c];
        selCell = p && p.owner === humanId && p.type !== 'laser' ? [r, c] : null;
        renderLaserChessBoard(container, view, legalActions, onAction, ctx);
      });
    });
    container.querySelector('#btn-rot-l')?.addEventListener('click', () => {
      const at = selCell; selCell = null; onAction({ type: 'ROTATE', at, delta: -1 });
    });
    container.querySelector('#btn-rot-r')?.addEventListener('click', () => {
      const at = selCell; selCell = null; onAction({ type: 'ROTATE', at, delta: 1 });
    });
  } else selCell = null;
}
