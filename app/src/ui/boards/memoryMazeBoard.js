import { createBoardState } from './boardState.js';
import { MAZE_SIZE, edgeKey } from '../../games/memoryMaze.js';
import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderPrimitiveSvg } from '../icons.js';
import { renderSituationBanner } from '../boardHelpers.js';

const getState = createBoardState(() => ({
  plannedSteps: [],
  useDoubleChance: false,
  studyWallPeek: false, // Optional toggle — defaults OFF and auto-hides the instant movement starts!
  lastAnimatedKey: '',
  activeTimers: [],
}));

function clearAnimTimers(ui) {
  for (const t of ui.activeTimers) clearTimeout(t);
  ui.activeTimers = [];
}

function parseEdgeEndpoints(ek) {
  if (!ek) return null;
  const [a, b] = ek.split('-');
  const [r1, c1] = a.split(',').map(Number);
  const [r2, c2] = b.split(',').map(Number);
  return { r1, c1, r2, c2 };
}

/**
 * Reconstructs ordered cell path [(r0,c0), (r1,c1), ...] from a turn's `from` and `traversedEdges`,
 * plus the blocked direction vector [bDr, bDc] if `hitWallEdge` occurred.
 */
function reconstructStepSequence(entry) {
  const cells = [[entry.from[0], entry.from[1]]];
  let [cr, cc] = entry.from;
  for (const ek of entry.traversedEdges || []) {
    const ep = parseEdgeEndpoints(ek);
    if (!ep) break;
    if (ep.r1 === cr && ep.c1 === cc) {
      cr = ep.r2; cc = ep.c2;
    } else if (ep.r2 === cr && ep.c2 === cc) {
      cr = ep.r1; cc = ep.c1;
    }
    cells.push([cr, cc]);
  }
  let blockedDelta = null;
  if (entry.hitWallEdge) {
    const ep = parseEdgeEndpoints(entry.hitWallEdge);
    if (ep) {
      if (ep.r1 === cr && ep.c1 === cc) blockedDelta = [ep.r2 - cr, ep.c2 - cc];
      else if (ep.r2 === cr && ep.c2 === cc) blockedDelta = [ep.r1 - cr, ep.c1 - cc];
    }
  }
  return { cells, blockedDelta };
}

export function renderMemoryMazeBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const isFinished = view.phase === 'finished';
  const myTurn = view.turnPlayerId === humanId && !isFinished;
  const maxSteps = ui.useDoubleChance ? 6 : 3;

  // Auto-hide study wall peek whenever player starts queuing steps!
  if (ui.plannedSteps.length > 0 && ui.studyWallPeek) {
    ui.studyWallPeek = false;
  }

  let [curR, curC] = view.positions[humanId];
  const stepMap = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
  const previewOrder = new Map();
  ui.plannedSteps.forEach((s, i) => {
    curR += stepMap[s][0];
    curC += stepMap[s][1];
    previewOrder.set(`${curR},${curC}`, i + 1);
  });

  // Authentic visibility: NO permanent red walls during play unless optional Study Peek is temporarily toggled on!
  const visibleWalls = new Set();
  if (isFinished && view.walls) {
    for (const w of view.walls) visibleWalls.add(w);
  } else if (ui.studyWallPeek) {
    for (const h of view.history) {
      if (h.hitWallEdge) visibleWalls.add(h.hitWallEdge);
    }
  }

  const discoveredWallCount = new Set(view.history.filter((h) => h.hitWallEdge).map((h) => h.hitWallEdge)).size;

  const p0 = view.players[0];
  const p1 = view.players[1];
  const c0 = TRANSIT_PALETTE[p0.colorIndex % TRANSIT_PALETTE.length];
  const c1 = TRANSIT_PALETTE[p1.colorIndex % TRANSIT_PALETTE.length];
  const isAdj = (r, c) => Math.abs(r - curR) + Math.abs(c - curC) === 1;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const lastMove = view.history.length > 0 ? view.history[view.history.length - 1] : null;
  const lastMoverName = lastMove ? view.players.find((p) => p.id === lastMove.playerId)?.displayName : '';

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Turn ${view.turnCount} · Memory Maze (Goal: ${humanId === p0.id ? 'G1 ↗' : 'G2 ↖'})`,
      promptText: isFinished
        ? `Match Complete — All 32 hidden walls revealed! Winner: ${view.players.find((p) => p.id === view.winnerId)?.displayName || 'Draw'}`
        : myTurn
          ? `Click adjacent squares to queue up to ${maxSteps} steps (${ui.plannedSteps.length}/${maxSteps}). Watch pieces physically move & get blocked—walls stay invisible!`
          : `Waiting for ${opp.displayName} to navigate the invisible maze...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Double Chances',
      rightMetricValue: view.doubleChances[humanId],
    })}

    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
      <div style="font-size:12px;color:var(--color-text-secondary);">
        ${lastMove
          ? (lastMove.hitWallEdge
              ? `<span style="color:var(--color-error);font-weight:700;">⚡ Last Turn:</span> <strong>${lastMoverName}</strong> advanced ${lastMove.traversedEdges.length} step(s), collided with an invisible barrier, and bounced back to Start!`
              : `<span style="color:var(--color-valid-move);font-weight:700;">✓ Last Turn:</span> <strong>${lastMoverName}</strong> moved ${lastMove.traversedEdges.length} step(s) cleanly.`)
          : 'Pure Memory Mode: Collided walls physically block & bounce pieces without leaving permanent red lines.'}
      </div>

      <div style="display:flex;gap:8px;align-items:center;">
        ${!isFinished && discoveredWallCount > 0 ? `
          <button id="btn-maze-study-peek" class="btn btn-sm ${ui.studyWallPeek ? 'btn-danger' : ''}" title="Temporarily preview bumped walls — auto-hides as soon as you start moving!">
            ${ui.studyWallPeek ? 'Hide Bumped Walls (Auto-Hides on Move)' : `Study Peek (${discoveredWallCount} Bumped · Auto-Hides)`}
          </button>
        ` : ''}
        ${myTurn && view.doubleChances[humanId] > 0 ? `
          <button id="btn-dc" class="btn btn-sm ${ui.useDoubleChance ? 'btn-accent' : ''}">
            ${ui.useDoubleChance ? 'Double Chance ON (6 Steps)' : 'Use Double Chance (6 Steps)'}
          </button>
        ` : ''}
      </div>
    </div>

    <div id="maze-grid-wrap" style="position:relative;width:min(100%, ${MAZE_SIZE * 55 + 12}px);margin:0 auto;">
      <div class="grid-board maze-board-grid fitted-grid" style="--grid-columns:${MAZE_SIZE};--grid-width:${MAZE_SIZE * 55 + 12}px;gap:3px;">
        ${Array.from({ length: MAZE_SIZE }).map((_, r) =>
          Array.from({ length: MAZE_SIZE }).map((__, c) => {
            const isP0 = view.positions[p0.id][0] === r && view.positions[p0.id][1] === c;
            const isP1 = view.positions[p1.id][0] === r && view.positions[p1.id][1] === c;
            const isStart0 = view.starts[p0.id][0] === r && view.starts[p0.id][1] === c;
            const isStart1 = view.starts[p1.id][0] === r && view.starts[p1.id][1] === c;
            const isGoal0 = view.goals[p0.id][0] === r && view.goals[p0.id][1] === c;
            const isGoal1 = view.goals[p1.id][0] === r && view.goals[p1.id][1] === c;
            const canStep = myTurn && ui.plannedSteps.length < maxSteps && isAdj(r, c);
            const stepNum = previewOrder.get(`${r},${c}`);

            const wallTop = r > 0 && visibleWalls.has(edgeKey(r, c, r - 1, c)) ? 'border-top:3.5px dashed var(--color-error);' : '';
            const wallBottom = r < MAZE_SIZE - 1 && visibleWalls.has(edgeKey(r, c, r + 1, c)) ? 'border-bottom:3.5px dashed var(--color-error);' : '';
            const wallLeft = c > 0 && visibleWalls.has(edgeKey(r, c, r, c - 1)) ? 'border-left:3.5px dashed var(--color-error);' : '';
            const wallRight = c < MAZE_SIZE - 1 && visibleWalls.has(edgeKey(r, c, r, c + 1)) ? 'border-right:3.5px dashed var(--color-error);' : '';

            return `
              <button
                class="grid-cell ${canStep ? 'valid-target' : ''}"
                style="${wallTop}${wallBottom}${wallLeft}${wallRight}${stepNum ? 'background:var(--color-panel-blue);border-color:#0288D1;' : ''}"
                data-mr="${r}"
                data-mc="${c}"
                ${canStep ? '' : 'disabled'}
              >
                ${isGoal0 ? `<span style="position:absolute;top:2px;left:4px;font-size:9.5px;font-weight:800;color:${c0};">G1</span>` : ''}
                ${isGoal1 ? `<span style="position:absolute;top:2px;right:4px;font-size:9.5px;font-weight:800;color:${c1};">G2</span>` : ''}
                ${isStart0 ? `<span style="position:absolute;bottom:1px;left:4px;font-size:8.5px;font-weight:700;opacity:0.55;color:${c0};">S1</span>` : ''}
                ${isStart1 ? `<span style="position:absolute;bottom:1px;right:4px;font-size:8.5px;font-weight:700;opacity:0.55;color:${c1};">S2</span>` : ''}
                ${stepNum ? `<span class="tabular-nums" style="position:absolute;bottom:2px;right:4px;font-size:10px;font-weight:800;color:var(--color-line-1);">#${stepNum}</span>` : ''}
                <div style="display:flex;gap:3px;z-index:2;">
                  ${isP0 ? `<span id="maze-token-${p0.id}" class="maze-runner-token" style="width:23px;height:23px;border-radius:50%;background:${c0};border:2px solid #FFF;box-shadow:0 2px 5px rgba(0,0,0,0.25);display:inline-flex;align-items:center;justify-content:center;">${renderPrimitiveSvg(p0.primitiveIndex, '#FFF', 12)}</span>` : ''}
                  ${isP1 ? `<span id="maze-token-${p1.id}" class="maze-runner-token" style="width:23px;height:23px;border-radius:50%;background:${c1};border:2px solid #FFF;box-shadow:0 2px 5px rgba(0,0,0,0.25);display:inline-flex;align-items:center;justify-content:center;">${renderPrimitiveSvg(p1.primitiveIndex, '#FFF', 12)}</span>` : ''}
                </div>
              </button>
            `;
          }).join('')
        ).join('')}
      </div>
      <div id="maze-anim-overlay" style="position:absolute;inset:0;pointer-events:none;overflow:visible;"></div>
    </div>

    ${myTurn && ui.plannedSteps.length > 0 ? `
      <div style="display:flex;gap:8px;justify-content:center;margin-top:14px;">
        <button id="btn-confirm-maze" class="btn btn-success">Walk Path [${ui.plannedSteps.join(' → ')}]</button>
        <button id="btn-clear-maze" class="btn">Clear Steps</button>
      </div>
    ` : ''}
  `;

  // Physical Step-by-Step Walk & Blocked-Collision Animation for the newly completed turn!
  const animKey = lastMove ? `${view.turnCount}-${lastMove.turn}-${lastMove.playerId}` : '';
  if (!ctx.tutorial && lastMove && animKey !== ui.lastAnimatedKey && !isFinished) {
    ui.lastAnimatedKey = animKey;
    playPhysicalMazeWalk(container, view, lastMove, p0, c0, c1, ui);
  }

  container.querySelector('#btn-maze-study-peek')?.addEventListener('click', () => {
    ui.studyWallPeek = !ui.studyWallPeek;
    renderMemoryMazeBoard(container, view, legalActions, onAction, ctx);
  });

  if (myTurn) {
    container.querySelector('#btn-dc')?.addEventListener('click', () => {
      ui.useDoubleChance = !ui.useDoubleChance;
      if (!ui.useDoubleChance && ui.plannedSteps.length > 3) ui.plannedSteps = ui.plannedSteps.slice(0, 3);
      renderMemoryMazeBoard(container, view, legalActions, onAction, ctx);
    });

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
          ui.studyWallPeek = false; // Auto-hide immediately when starting to move!
          ui.plannedSteps.push(dir);
          renderMemoryMazeBoard(container, view, legalActions, onAction, ctx);
        }
      });
    });

    container.querySelector('#btn-confirm-maze')?.addEventListener('click', () => {
      const steps = ui.plannedSteps.slice();
      const dc = ui.useDoubleChance && steps.length > 3;
      ui.plannedSteps = [];
      ui.useDoubleChance = false;
      ui.studyWallPeek = false;
      onAction({ type: 'MOVE_PATH', steps, useDoubleChance: dc });
    });

    container.querySelector('#btn-clear-maze')?.addEventListener('click', () => {
      ui.plannedSteps = [];
      renderMemoryMazeBoard(container, view, legalActions, onAction, ctx);
    });
  } else {
    ui.plannedSteps = [];
    ui.useDoubleChance = false;
  }
}

function playPhysicalMazeWalk(container, view, lastMove, p0, c0, c1, ui) {
  clearAnimTimers(ui);
  const overlay = container.querySelector('#maze-anim-overlay');
  const wrap = container.querySelector('#maze-grid-wrap');
  const realToken = container.querySelector(`#maze-token-${lastMove.playerId}`);
  if (!overlay || !wrap || !realToken) return;

  const { cells, blockedDelta } = reconstructStepSequence(lastMove);
  const cellCenter = (r, c) => {
    const cellEl = container.querySelector(`button[data-mr="${r}"][data-mc="${c}"]`);
    if (!cellEl) return null;
    const wr = wrap.getBoundingClientRect();
    const cr = cellEl.getBoundingClientRect();
    return { x: cr.left - wr.left + cr.width / 2, y: cr.top - wr.top + cr.height / 2 };
  };

  const startPt = cellCenter(cells[0][0], cells[0][1]);
  if (!startPt) return;

  // Hide static destination token while ghost token physically walks the steps!
  realToken.style.opacity = '0';
  const mover = view.players.find((p) => p.id === lastMove.playerId);
  const col = lastMove.playerId === p0.id ? c0 : c1;

  const ghost = document.createElement('div');
  ghost.className = 'maze-ghost-runner';
  ghost.style.cssText = `position:absolute;left:0;top:0;width:25px;height:25px;margin-left:-12.5px;margin-top:-12.5px;border-radius:50%;background:${col};border:2.5px solid #FFF;box-shadow:0 3px 8px rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;transform:translate(${startPt.x}px, ${startPt.y}px);transition:transform 155ms cubic-bezier(0.2, 0.85, 0.25, 1);z-index:15;`;
  ghost.innerHTML = renderPrimitiveSvg(mover.primitiveIndex, '#FFF', 13);
  overlay.appendChild(ghost);

  const stepInterval = 165;
  cells.slice(1).forEach(([r, c], idx) => {
    ui.activeTimers.push(setTimeout(() => {
      const pt = cellCenter(r, c);
      if (pt) ghost.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
    }, (idx + 1) * stepInterval));
  });

  const afterWalkMs = cells.length * stepInterval;

  if (blockedDelta) {
    const lastCell = cells[cells.length - 1];
    // Lunge halfway into the invisible wall!
    ui.activeTimers.push(setTimeout(() => {
      const pt = cellCenter(lastCell[0], lastCell[1]);
      if (!pt) return;
      const lungeX = pt.x + blockedDelta[1] * 21;
      const lungeY = pt.y + blockedDelta[0] * 21;
      ghost.style.transition = 'transform 95ms ease-in';
      ghost.style.transform = `translate(${lungeX}px, ${lungeY}px) scale(1.12)`;

      // Brief transient physical impact spark (vanishes completely so player must remember!)
      const spark = document.createElement('div');
      const isVerticalBlock = blockedDelta[0] !== 0;
      spark.style.cssText = `position:absolute;left:${pt.x + blockedDelta[1] * 26}px;top:${pt.y + blockedDelta[0] * 26}px;width:${isVerticalBlock ? 34 : 6}px;height:${isVerticalBlock ? 6 : 34}px;transform:translate(-50%,-50%);background:#E53935;border-radius:99px;box-shadow:0 0 12px rgba(229,57,53,0.85);opacity:1;transition:opacity 420ms ease-out;z-index:16;`;
      overlay.appendChild(spark);
      requestAnimationFrame(() => { spark.style.opacity = '0'; });
      setTimeout(() => spark.remove(), 460);
    }, afterWalkMs));

    // Recoil off the invisible barrier!
    ui.activeTimers.push(setTimeout(() => {
      const pt = cellCenter(lastCell[0], lastCell[1]);
      if (!pt) return;
      ghost.style.transition = 'transform 120ms ease-out';
      ghost.style.transform = `translate(${pt.x - blockedDelta[1] * 5}px, ${pt.y - blockedDelta[0] * 5}px)`;
    }, afterWalkMs + 105));

    // Slide back to Start corner!
    ui.activeTimers.push(setTimeout(() => {
      const destPt = cellCenter(lastMove.to[0], lastMove.to[1]);
      if (destPt) {
        ghost.style.transition = 'transform 260ms cubic-bezier(0.25, 0.8, 0.25, 1)';
        ghost.style.transform = `translate(${destPt.x}px, ${destPt.y}px)`;
      }
    }, afterWalkMs + 280));

    ui.activeTimers.push(setTimeout(() => {
      ghost.remove();
      realToken.style.opacity = '1';
    }, afterWalkMs + 560));
  } else {
    ui.activeTimers.push(setTimeout(() => {
      ghost.remove();
      realToken.style.opacity = '1';
    }, afterWalkMs + 60));
  }
}
