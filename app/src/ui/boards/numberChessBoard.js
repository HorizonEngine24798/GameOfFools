import { NJ_ROWS, NJ_COLS, MINUS_SQUARES } from '../../games/numberChess.js';
import { renderSituationBanner, renderLegendBar, renderLogBox, playerColorById } from '../boardHelpers.js';
import { renderNumberChessTokenSvg } from '../icons.js';

let selSq = null;

export function renderNumberChessBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const colorOf = (pid) => playerColorById(view.players, pid);

  const validTargets = new Set();
  if (myTurn && selSq) {
    for (const a of legalActions) {
      if (a.from[0] === selSq[0] && a.from[1] === selSq[1]) validTargets.add(`${a.to[0]},${a.to[1]}`);
    }
  }

  const oppLost = (view.graveyard?.[opp.id] || []).map((v) => v === 'mine' ? 'Mine' : v === 'king' ? 'King' : v);
  const myLost = (view.graveyard?.[humanId] || []).map((v) => v === 'mine' ? 'Mine' : v === 'king' ? 'King' : v);

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · Number Janggi`,
      promptText: isFinished
        ? (view.winReason || 'Match Complete!')
        : myTurn
          ? (selSq ? 'Click a highlighted green square to advance or initiate battle!' : 'Click one of your Soldiers (1–10) or King to move forward/sideways (Mines are immobile).')
          : `${activePlayer?.displayName} is maneuvering...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Pieces Left',
      rightMetricValue: `${view.scores[humanId]} : ${view.scores[opp.id]}`,
    })}

    ${renderLegendBar([
      { label: '<strong>Normal (+):</strong> Sum ≥ 10 → Higher wins; Sum &lt; 10 → Lower wins' },
      { icon: '<span style="display:inline-block;width:14px;height:14px;background:#FCE4EC;border:1.5px solid #F48FB1;border-radius:3px;text-align:center;line-height:11px;color:#C2185B;font-weight:800;">−</span>', label: '<strong>Minus (−) Zone:</strong> Lower ALWAYS wins' },
      { icon: '<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#008D4C;border:1.5px solid #26292B;"></span>', label: 'Green pip = Moved (Not a Mine)' },
      { icon: '<span style="display:inline-block;width:10px;height:10px;border:2px solid #F2B705;border-radius:2px;"></span>', label: 'Gold border = Revealed in battle' },
    ])}

    ${view.lastBattle ? `<div class="rules-special-callout" style="margin-bottom:12px;text-align:center;font-weight:700;">${view.lastBattle}</div>` : ''}

    <div class="grid-board" style="grid-template-columns:repeat(${NJ_COLS},50px);gap:3px;">
      ${Array.from({ length: NJ_ROWS }).map((_, r) => Array.from({ length: NJ_COLS }).map((__, c) => {
        const p = view.board[r][c];
        const isMinus = MINUS_SQUARES.has(`${r},${c}`);
        const isSel = selSq && selSq[0] === r && selSq[1] === c;
        const isValid = validTargets.has(`${r},${c}`);
        return `
          <button class="grid-cell ${isValid ? 'valid-target' : ''} ${isSel ? 'selected-cell' : ''}"
            style="width:50px;height:48px;${isMinus && !isValid ? 'background:#FCE4EC;border-color:#F48FB1;' : ''}" data-nr="${r}" data-nc="${c}"
            aria-label="Row ${r + 1} Col ${c + 1}${isMinus ? ' Minus Zone' : ''}">
            ${isMinus ? '<span style="position:absolute;top:0px;right:3px;font-size:11px;color:#C2185B;font-weight:800;">−</span>' : ''}
            ${p ? `<span data-flip-id="${p.uid}" style="display:inline-flex;">${renderNumberChessTokenSvg(p, colorOf(p.owner))}</span>` : ''}
          </button>
        `;
      }).join('')).join('')}
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;">
      <div class="info-callout">
        <span class="hud-label" style="margin:0;">${opp.displayName}'s Eliminated Pieces (${oppLost.length})</span>
        <div class="tabular-nums" style="margin-top:4px;font-weight:600;">${oppLost.length ? oppLost.join(', ') : 'None yet'}</div>
      </div>
      <div class="info-callout">
        <span class="hud-label" style="margin:0;">Your Eliminated Pieces (${myLost.length})</span>
        <div class="tabular-nums" style="margin-top:4px;font-weight:600;">${myLost.length ? myLost.join(', ') : 'None yet'}</div>
      </div>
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
