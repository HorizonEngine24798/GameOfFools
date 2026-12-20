import { MAZE_SIZE, edgeKey } from '../../games/memoryMaze.js';
import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderPrimitiveSvg } from '../icons.js';
import { renderSituationBanner } from '../boardHelpers.js';

let plannedSteps = []; // e.g. ['U', 'R', 'R']
let useDoubleChance = false;

export function renderMemoryMazeBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const myTurn = view.turnPlayerId === humanId && view.phase === 'playing';
  const maxSteps = useDoubleChance ? 6 : 3;

  // Compute current preview position after plannedSteps
  let [curR, curC] = view.positions[humanId];
  const stepMap = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
  const previewCoords = new Set();
  for (const s of plannedSteps) {
    curR += stepMap[s][0];
    curC += stepMap[s][1];
    previewCoords.add(`${curR},${curC}`);
  }

  // Discovered walls (only if game is finished, show all; otherwise show only walls hit in history if user wants, or keep pure memory! Let's show a toggleable "Noteboard" of hit walls? Actually showing your own hit walls as subtle red borders is great UX, or keeping it clean: let's show walls YOU personally hit!)
  const myHitWalls = new Set();
  for (const h of view.history) {
    if (h.hitWallEdge) myHitWalls.add(h.hitWallEdge);
  }
  const allWalls = view.phase === 'finished' && view.walls ? new Set(view.walls) : myHitWalls;

  const p0 = view.players[0];
  const p1 = view.players[1];
  const c0 = TRANSIT_PALETTE[p0.colorIndex % TRANSIT_PALETTE.length];
  const c1 = TRANSIT_PALETTE[p1.colorIndex % TRANSIT_PALETTE.length];

  const isAdj = (r, c) => Math.abs(r - curR) + Math.abs(c - curC) === 1;

  const isFinished = view.phase === 'finished';
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · Memory Maze (Goal: ${humanId === p0.id ? 'G1' : 'G2'})`,
      promptText: isFinished
        ? `Winner: ${view.players.find((p)=>p.id===view.winnerId)?.displayName || 'Draw'}`
        : myTurn ? `Click orthogonal adjacent cells to queue up to ${maxSteps} steps (${plannedSteps.length}/${maxSteps}). Hitting an invisible wall resets you to start!` : `Waiting for ${opp.displayName}...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Double Chances',
      rightMetricValue: view.doubleChances[humanId],
    })}
    ${myTurn && view.doubleChances[humanId] > 0 ? `
      <div style="display:flex;justify-content:flex-end;margin-bottom:10px;">
        <button id="btn-dc" class="btn btn-sm ${useDoubleChance ? 'btn-accent' : ''}">
          ${useDoubleChance ? 'Double Chance ON (Up to 6 Steps)' : 'Use Double Chance (6 Steps)'}
        </button>
      </div>
    ` : ''}

    <div class="grid-board" style="grid-template-columns: repeat(${MAZE_SIZE}, 1fr);gap:2px;">
      ${Array.from({ length: MAZE_SIZE }).map((_, r) =>
        Array.from({ length: MAZE_SIZE }).map((__, c) => {
          const isP0 = view.positions[p0.id][0] === r && view.positions[p0.id][1] === c;
          const isP1 = view.positions[p1.id][0] === r && view.positions[p1.id][1] === c;
          const isGoal0 = view.goals[p0.id][0] === r && view.goals[p0.id][1] === c;
          const isGoal1 = view.goals[p1.id][0] === r && view.goals[p1.id][1] === c;
          const canStep = myTurn && plannedSteps.length < maxSteps && isAdj(r, c);
          const inPreview = previewCoords.has(`${r},${c}`);

          // Wall borders
          const wallTop = r > 0 && allWalls.has(edgeKey(r, c, r - 1, c)) ? 'border-top:3px solid var(--color-error);' : '';
          const wallBottom = r < MAZE_SIZE - 1 && allWalls.has(edgeKey(r, c, r + 1, c)) ? 'border-bottom:3px solid var(--color-error);' : '';
          const wallLeft = c > 0 && allWalls.has(edgeKey(r, c, r, c - 1)) ? 'border-left:3px solid var(--color-error);' : '';
          const wallRight = c < MAZE_SIZE - 1 && allWalls.has(edgeKey(r, c, r, c + 1)) ? 'border-right:3px solid var(--color-error);' : '';

          return `
            <button
              class="grid-cell ${canStep ? 'valid-target' : ''}"
              style="width:46px;height:46px;${wallTop}${wallBottom}${wallLeft}${wallRight}${inPreview ? 'background:#E1F5FE;' : ''}"
              data-mr="${r}"
              data-mc="${c}"
              ${canStep ? '' : 'disabled'}
            >
              ${isGoal0 ? `<span style="position:absolute;top:2px;left:3px;font-size:9px;font-weight:700;color:${c0};">G1</span>` : ''}
              ${isGoal1 ? `<span style="position:absolute;top:2px;right:3px;font-size:9px;font-weight:700;color:${c1};">G2</span>` : ''}
              <div style="display:flex;gap:2px;">
                ${isP0 ? `<span data-flip-id="maze-runner-p0" style="width:20px;height:20px;border-radius:50%;background:${c0};display:inline-flex;align-items:center;justify-content:center;">${renderPrimitiveSvg(p0.primitiveIndex, '#FFF', 12)}</span>` : ''}
                ${isP1 ? `<span data-flip-id="maze-runner-p1" style="width:20px;height:20px;border-radius:50%;background:${c1};display:inline-flex;align-items:center;justify-content:center;">${renderPrimitiveSvg(p1.primitiveIndex, '#FFF', 12)}</span>` : ''}
              </div>
            </button>
          `;
        }).join('')
      ).join('')}
    </div>

    ${myTurn && plannedSteps.length > 0 ? `
      <div style="display:flex;gap:8px;justify-content:center;margin-top:14px;">
        <button id="btn-confirm-maze" class="btn btn-success">Execute [${plannedSteps.join(' → ')}]</button>
        <button id="btn-clear-maze" class="btn">Reset Path</button>
      </div>
    ` : ''}

    ${view.history.length > 0 ? `
      <div style="margin-top:16px;">
        <div class="hud-label">Recent Moves</div>
        <div class="event-log" style="max-height:130px;">
          ${view.history.slice(-6).reverse().map((h) => {
            const pName = view.players.find((p) => p.id === h.playerId)?.displayName;
            return `
              <div class="event-log-item" style="border-left-color:${h.hitWallEdge ? 'var(--color-error)' : 'var(--color-valid-move)'};">
                T${h.turn}: <strong>${pName}</strong> ${h.hitWallEdge ? 'hit a HIDDEN WALL and reset to start!' : `moved ${h.traversedEdges.length} step(s) to (${h.to[0]},${h.to[1]})`}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : ''}
  `;

  if (myTurn) {
    const dcBtn = container.querySelector('#btn-dc');
    if (dcBtn) {
      dcBtn.addEventListener('click', () => {
        useDoubleChance = !useDoubleChance;
        if (!useDoubleChance && plannedSteps.length > 3) plannedSteps = plannedSteps.slice(0, 3);
        renderMemoryMazeBoard(container, view, legalActions, onAction, ctx);
      });
    }

    container.querySelectorAll('button[data-mr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nr = Number(btn.dataset.mr);
        const nc = Number(btn.dataset.mc);
        const dr = nr - curR;
        const dc = nc - curC;
        let dir = null;
        if (dr === -1 && dc === 0) dir = 'U';
        else if (dr === 1 && dc === 0) dir = 'D';
        else if (dr === 0 && dc === -1) dir = 'L';
        else if (dr === 0 && dc === 1) dir = 'R';
        if (dir) {
          plannedSteps.push(dir);
          renderMemoryMazeBoard(container, view, legalActions, onAction, ctx);
        }
      });
    });

    const confirmBtn = container.querySelector('#btn-confirm-maze');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        const steps = plannedSteps.slice();
        const dc = useDoubleChance && steps.length > 3;
        plannedSteps = [];
        useDoubleChance = false;
        onAction({ type: 'MOVE_PATH', steps, useDoubleChance: dc });
      });
    }

    const clearBtn = container.querySelector('#btn-clear-maze');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        plannedSteps = [];
        renderMemoryMazeBoard(container, view, legalActions, onAction, ctx);
      });
    }
  } else {
    plannedSteps = [];
    useDoubleChance = false;
  }
}
