import { createBoardState } from './boardState.js';
import { TRANSIT_PALETTE } from '../../core/types.js';
import { NMM_ADJ } from '../../games/nineMensMorris.js';
import { renderSituationBanner } from '../boardHelpers.js';

// Exact 24-node coordinates on a 320x320 SVG viewBox (3 concentric squares)
const NODE_POS = [
  [30, 30],   [160, 30],  [290, 30],   // 0, 1, 2
  [75, 75],   [160, 75],  [245, 75],   // 3, 4, 5
  [120, 120], [160, 120], [200, 120],  // 6, 7, 8
  [30, 160],  [75, 160],  [120, 160],  // 9, 10, 11
  [200, 160], [245, 160], [290, 160],  // 12, 13, 14
  [120, 200], [160, 200], [200, 200],  // 15, 16, 17
  [75, 245],  [160, 245], [245, 245],  // 18, 19, 20
  [30, 290],  [160, 290], [290, 290],  // 21, 22, 23
];

const getState = createBoardState(() => ({
  selNode: null,
  stoneUidSeq: 1,
  prevStoneIds: Array(24).fill(null),
  prevOwners: Array(24).fill(null),
}));

function syncStoneUids(board, ui) {
  // Detect single-stone slide (1 vacated node + 1 newly occupied node by same owner)
  const nextIds = Array(24).fill(null);
  const vacated = [];
  const added = [];
  for (let i = 0; i < 24; i++) {
    if (board[i] && board[i] === ui.prevOwners[i] && ui.prevStoneIds[i]) {
      nextIds[i] = ui.prevStoneIds[i];
    } else if (ui.prevOwners[i] && !board[i]) {
      vacated.push({ idx: i, owner: ui.prevOwners[i], uid: ui.prevStoneIds[i] });
    } else if (!ui.prevOwners[i] && board[i]) {
      added.push({ idx: i, owner: board[i] });
    }
  }
  for (const a of added) {
    const matchIdx = vacated.findIndex((v) => v.owner === a.owner && v.uid);
    if (matchIdx !== -1) {
      nextIds[a.idx] = vacated[matchIdx].uid;
      vacated.splice(matchIdx, 1);
    } else {
      nextIds[a.idx] = `nmm-stone-${a.owner}-${ui.stoneUidSeq++}`;
    }
  }
  for (let i = 0; i < 24; i++) {
    if (board[i] && !nextIds[i]) nextIds[i] = `nmm-stone-${board[i]}-${ui.stoneUidSeq++}`;
  }
  ui.prevStoneIds = nextIds;
  ui.prevOwners = board.slice();
  return nextIds;
}

export function renderNineMensMorrisBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId } = ctx;
  const isFinished = view.phase === 'finished';
  const myTurn = view.turnPlayerId === humanId && !isFinished;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const colorOf = (pid) => pid ? TRANSIT_PALETTE[view.players.find((p) => p.id === pid).colorIndex % 16] : null;
  const stoneUids = syncStoneUids(view.board, ui);

  const validTargets = new Set();
  if (myTurn) {
    for (const a of legalActions) {
      if (a.type === 'PLACE' || a.type === 'REMOVE') validTargets.add(a.node);
      else if (a.type === 'MOVE' && ui.selNode === a.from) validTargets.add(a.to);
    }
  }

  // Build unique edges
  const edges = [];
  for (let u = 0; u < 24; u++) {
    for (const v of NMM_ADJ[u]) {
      if (u < v) edges.push([u, v]);
    }
  }

  const promptText = isFinished
    ? (view.winnerId ? `Winner: ${view.players.find((p) => p.id === view.winnerId)?.displayName}` : 'Draw Game')
    : myTurn
      ? (view.pendingCapture
          ? 'MILL FORMED (3-in-a-row)! Click any highlighted opponent stone to remove it.'
          : view.toPlace[humanId] > 0
            ? `Placement Phase (${view.toPlace[humanId]} unplaced left): Click any highlighted intersection to place a stone.`
            : (view.scores[humanId] <= 3
                ? 'Flying Phase (3 stones left): Click one of your stones, then click ANY empty intersection to jump.'
                : 'Movement Phase: Click one of your stones, then click an adjacent highlighted intersection to slide.'))
      : `${activePlayer?.displayName || 'Opponent'} is thinking...`;

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · ${view.pendingCapture ? 'CAPTURE MILL' : view.toPlace[humanId] > 0 || view.toPlace[view.players.find((p) => p.id !== humanId).id] > 0 ? 'PLACEMENT' : 'MOVEMENT'}`,
      promptText,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Total Stones',
      rightMetricValue: view.players.map((p) => view.scores[p.id]).join(' : '),
    })}

    <!-- Player Stone Reserves Strip -->
    <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
      ${view.players.map((p) => {
        const col = colorOf(p.id);
        const onBoard = view.board.filter((x) => x === p.id).length;
        const unplaced = view.toPlace[p.id];
        return `
          <div style="flex:1;min-width:160px;padding:8px 12px;border-radius:8px;border:2px solid ${view.turnPlayerId === p.id ? col : 'var(--color-grid-line)'};background:var(--color-bg-surface);display:flex;justify-content:space-between;align-items:center;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="width:14px;height:14px;border-radius:50%;background:${col};border:2px solid #26292B;display:inline-block;"></span>
              <strong style="font-size:12.5px;">${p.displayName}${p.id === humanId ? ' (You)' : ''}</strong>
            </div>
            <div style="font-size:11.5px;color:var(--color-text-secondary);" class="tabular-nums">
              Board: <strong>${onBoard}</strong> · Unplaced: <strong>${unplaced}</strong>
            </div>
          </div>
        `;
      }).join('')}
    </div>

    <div style="max-width:390px;margin:0 auto;">
      <svg viewBox="0 0 320 320" style="width:100%;height:auto;background:var(--color-panel-soft);border:2px solid var(--color-border-crisp);border-radius:8px;">
        <!-- Connecting lines -->
        ${edges.map(([u, v]) => `
          <line x1="${NODE_POS[u][0]}" y1="${NODE_POS[u][1]}" x2="${NODE_POS[v][0]}" y2="${NODE_POS[v][1]}"
            stroke="#26292B" stroke-width="2.5" />
        `).join('')}

        <!-- 24 Intersections & Stones -->
        ${NODE_POS.map(([x, y], idx) => {
          const owner = view.board[idx];
          const fill = colorOf(owner);
          const isValid = validTargets.has(idx);
          const isSel = ui.selNode === idx;
          const ringColor = view.pendingCapture ? '#D32F2F' : '#008D4C';
          const ringFill = view.pendingCapture ? 'rgba(211,47,47,0.18)' : 'rgba(0,141,76,0.18)';
          return `
            <g data-nmm="${idx}" style="cursor:${myTurn ? 'pointer' : 'default'};">
              <circle cx="${x}" cy="${y}" r="18" fill="transparent" />
              <circle cx="${x}" cy="${y}" r="5" fill="#FFFFFF" stroke="#26292B" stroke-width="2" />
              ${isValid ? `<circle cx="${x}" cy="${y}" r="15" fill="${ringFill}" stroke="${ringColor}" stroke-width="2.5" stroke-dasharray="3 2" />` : ''}
              ${isSel ? `<circle cx="${x}" cy="${y}" r="16" fill="none" stroke="#0088CC" stroke-width="3" />` : ''}
              ${owner ? `
                <g data-flip-id="${stoneUids[idx]}">
                  <circle cx="${x}" cy="${y}" r="11.5" fill="${fill}" stroke="#26292B" stroke-width="2.5" />
                  <circle cx="${x}" cy="${y}" r="5" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.5" />
                </g>
              ` : ''}
            </g>
          `;
        }).join('')}
      </svg>
    </div>
  `;

  if (myTurn) {
    container.querySelectorAll('g[data-nmm]').forEach((g) => {
      g.addEventListener('click', () => {
        const node = Number(g.dataset.nmm);
        if (view.pendingCapture && validTargets.has(node)) { onAction({ type: 'REMOVE', node }); return; }
        if (view.toPlace[humanId] > 0 && validTargets.has(node)) { onAction({ type: 'PLACE', node }); return; }
        if (ui.selNode !== null && validTargets.has(node)) {
          const from = ui.selNode; ui.selNode = null;
          onAction({ type: 'MOVE', from, to: node });
          return;
        }
        ui.selNode = view.board[node] === humanId ? node : null;
        renderNineMensMorrisBoard(container, view, legalActions, onAction, ctx);
      });
    });
  } else ui.selNode = null;
}
