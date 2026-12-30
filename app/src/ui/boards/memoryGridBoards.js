import { createBoardState } from './boardState.js';
import { renderSituationBanner, renderLegendBar, renderLogBox, playerColorById } from '../boardHelpers.js';
import { HEX_LINES, normalizeLine } from '../../games/hexagon.js';

const HEX_LAYOUT = [
  { row: 0, ids: [0, 1, 2] },
  { row: 1, ids: [3, 4, 5, 6] },
  { row: 2, ids: [7, 8, 9, 10, 11] },
  { row: 3, ids: [12, 13, 14, 15] },
  { row: 4, ids: [16, 17, 18] },
];

function hexCenter(id) {
  for (const rowObj of HEX_LAYOUT) {
    const idx = rowObj.ids.indexOf(id);
    if (idx !== -1) {
      const count = rowObj.ids.length;
      const cy = 50 + rowObj.row * 50;
      const startX = 175 - ((count - 1) * 56) / 2;
      return [startX + idx * 56, cy];
    }
  }
  return [175, 150];
}

function hexPoints(cx, cy, r = 28) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const getState = createBoardState(() => ({
  selectedHexes: [],
  hexCountdownTimer: null,
  hexCountdownContainer: null,
  hexCountdownBoardId: null,
  hexSecondsLeft: 45,
}));

export function renderMemoryGridBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId, tutorial } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. HEXAGON
  if (gid === 'hexagon') {
    if (view.subPhase === 'memorize') {
      ui.selectedHexes = [];
      if (!tutorial && (ui.hexCountdownBoardId !== view.boardId || ui.hexCountdownContainer !== container)) {
        if (ui.hexCountdownBoardId !== view.boardId) ui.hexSecondsLeft = view.memorizeSeconds || 45;
        ui.hexCountdownBoardId = view.boardId;
        ui.hexCountdownContainer = container;
        if (ui.hexCountdownTimer) clearInterval(ui.hexCountdownTimer);
        ui.hexCountdownTimer = setInterval(() => {
          if (!container.isConnected) {
            clearInterval(ui.hexCountdownTimer);
            ui.hexCountdownTimer = null;
            return;
          }
          ui.hexSecondsLeft = Math.max(0, ui.hexSecondsLeft - 1);
          const badge = container.querySelector('#hex-timer-val');
          if (badge) badge.textContent = `${ui.hexSecondsLeft}s`;
          if (ui.hexSecondsLeft <= 0) {
            clearInterval(ui.hexCountdownTimer);
            ui.hexCountdownTimer = null;
            if (view.turnPlayerId === humanId && view.subPhase === 'memorize') {
              onAction({ type: 'FINISH_MEMORIZE' });
            }
          }
        }, 1000);
      }

      container.innerHTML = `
        ${renderSituationBanner({
          phaseLabel: 'Memorization Phase · Study the 19 Hex Tiles',
          promptText: 'Memorize which digit (1–9) sits under each letter A–S! Numbers will vanish completely once play starts.',
          isMyTurn: myTurn,
          isFinished: false,
          activePlayer,
          rightMetricLabel: tutorial ? '' : 'Memorize Timer',
          rightMetricValue: tutorial ? '' : `<span id="hex-timer-val">${ui.hexSecondsLeft}s</span>`,
        })}

        <div style="max-width:390px;margin:0 auto;">
          <svg viewBox="0 0 350 300" style="width:100%;height:auto;">
            ${HEX_LAYOUT.map((rowObj) => rowObj.ids.map((id) => {
              const [cx, cy] = hexCenter(id);
              const val = view.digits ? view.digits[id] : '?';
              const letter = String.fromCharCode(65 + id);
              return `
                <g data-hex-study="${id}">
                  <polygon points="${hexPoints(cx, cy, 28)}" fill="#FFF9E6" stroke="#26292B" stroke-width="2.2" />
                  <text x="${cx}" y="${cy - 10}" text-anchor="middle" font-size="10" font-weight="700" fill="#646B70">${letter}</text>
                  <text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="20" font-weight="800" font-family="JetBrains Mono, monospace" fill="#26292B">${val}</text>
                </g>
              `;
            }).join('')).join('')}
          </svg>
        </div>

        ${myTurn ? `
          <div class="action-bar">
            <button id="btn-hex-ready" class="btn btn-primary">I've Memorized — Hide Numbers &amp; Start Match</button>
          </div>
        ` : ''}
      `;

      container.querySelector('#btn-hex-ready')?.addEventListener('click', () => {
        if (ui.hexCountdownTimer) { clearInterval(ui.hexCountdownTimer); ui.hexCountdownTimer = null; }
        onAction({ type: 'FINISH_MEMORIZE' });
      });
      return;
    }

    if (!tutorial && ui.hexCountdownTimer) { clearInterval(ui.hexCountdownTimer); ui.hexCountdownTimer = null; }
    const validAxisSet = new Set(HEX_LINES.map(normalizeLine));
    const selNorm = ui.selectedHexes.length === 3 ? normalizeLine(ui.selectedHexes) : '';
    const isStraightAxis = ui.selectedHexes.length === 3 && validAxisSet.has(selNorm);
    const alreadyFound = view.foundLines.includes(selNorm);

    let lineOverlay = '';
    if (ui.selectedHexes.length >= 2) {
      const pts = ui.selectedHexes.map((id) => hexCenter(id).join(',')).join(' ');
      lineOverlay = `<polyline points="${pts}" fill="none" stroke="${isStraightAxis ? '#008D4C' : '#E53935'}" stroke-width="4" stroke-linecap="round" opacity="0.75" />`;
    }

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds} · Numbers Masked`,
        promptText: isFinished
          ? 'Match Complete — true digits revealed!'
          : myTurn
            ? `Click 3 collinear letters (A–S) whose hidden numbers sum to ${view.targetSum}, or Pass.`
            : `${activePlayer?.displayName} is recalling a 3-letter line for ${view.targetSum}...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Target Sum',
        rightMetricValue: view.targetSum,
      })}

      ${renderLegendBar([
        { label: '<strong>3 Hex Axes:</strong> Horizontal (—) or 60° Diagonals (╱ ╲) of 3 adjacent tiles · Green line = valid straight triple' },
      ])}

      <div style="max-width:390px;margin:0 auto;">
        <svg viewBox="0 0 350 300" style="width:100%;height:auto;">
          ${HEX_LAYOUT.map((rowObj) => rowObj.ids.map((id) => {
            const [cx, cy] = hexCenter(id);
            const isSel = ui.selectedHexes.includes(id);
            const letter = String.fromCharCode(65 + id);
            const revDigit = isFinished && view.digits ? view.digits[id] : null;
            return `
              <g data-hex="${id}" style="cursor:${myTurn ? 'pointer' : 'default'};">
                <polygon points="${hexPoints(cx, cy, 28)}"
                  fill="${isSel ? '#E1F5FE' : '#26292B'}"
                  stroke="${isSel ? '#0088CC' : '#FFFFFF'}"
                  stroke-width="${isSel ? 3 : 2}" />
                <text x="${cx}" y="${revDigit !== null ? cy - 2 : cy + 7}" text-anchor="middle" font-size="19" font-weight="800" font-family="JetBrains Mono, monospace" fill="${isSel ? '#26292B' : '#FFFFFF'}">${letter}</text>
                ${revDigit !== null ? `<text x="${cx}" y="${cy + 15}" text-anchor="middle" font-size="12" font-weight="700" fill="${isSel ? '#0088CC' : '#F2B705'}">(${revDigit})</text>` : ''}
              </g>
            `;
          }).join('')).join('')}
          ${lineOverlay}
        </svg>
      </div>

      ${view.foundLines.length > 0 ? `
        <div style="text-align:center;font-size:12px;margin-top:8px;color:var(--color-text-secondary);">
          Claimed Triples this Round: ${view.foundLines.map((k) => `<strong>${k.split(',').map((i) => String.fromCharCode(65 + Number(i))).join('-')}</strong>`).join(' · ')}
        </div>
      ` : ''}

      ${myTurn ? `
        <div class="action-bar">
          <button id="btn-hex-submit" class="btn btn-success" ${isStraightAxis && !alreadyFound ? '' : 'disabled'}>
            Submit ${ui.selectedHexes.map((i) => String.fromCharCode(65 + i)).join('-') || '3 Letters'} ${ui.selectedHexes.length === 3 && !isStraightAxis ? '(Not a straight line!)' : alreadyFound ? '(Already claimed!)' : ''}
          </button>
          <button id="btn-hex-clear" class="btn btn-sm" ${ui.selectedHexes.length ? '' : 'disabled'}>Clear</button>
          <button id="btn-hex-pass" class="btn btn-sm">Pass Turn</button>
        </div>
      ` : ''}

      ${view.history?.length ? renderLogBox('Match Log', view.history) : ''}
    `;

    if (myTurn) {
      container.querySelectorAll('g[data-hex]').forEach((g) => {
        g.addEventListener('click', () => {
          const id = Number(g.dataset.hex);
          if (ui.selectedHexes.includes(id)) ui.selectedHexes = ui.selectedHexes.filter((x) => x !== id);
          else if (ui.selectedHexes.length < 3) ui.selectedHexes = [...ui.selectedHexes, id];
          renderMemoryGridBoard(container, view, legalActions, onAction, ctx);
        });
      });
      container.querySelector('#btn-hex-submit')?.addEventListener('click', () => {
        const indices = ui.selectedHexes.slice().sort((a, b) => a - b);
        ui.selectedHexes = [];
        onAction({ type: 'SUBMIT_LINE', indices });
      });
      container.querySelector('#btn-hex-clear')?.addEventListener('click', () => {
        ui.selectedHexes = [];
        renderMemoryGridBoard(container, view, legalActions, onAction, ctx);
      });
      container.querySelector('#btn-hex-pass')?.addEventListener('click', () => {
        ui.selectedHexes = [];
        onAction({ type: 'PASS' });
      });
    }
    return;
  }

  // 2. SAME PICTURE / NUMBER HUNT (Direct 4x4 Tile Flip!)
  const opp = view.players.find((p) => p.id !== humanId);
  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Pairs Found: ${view.scores[humanId] + view.scores[opp.id]} / 8`,
      promptText: isFinished
        ? 'All 8 pairs matched!'
        : myTurn
          ? (view.subPhase === 'ack_miss'
              ? 'No match! Memorize both revealed tiles, then click Hide Pair & Pass Turn.'
              : view.subPhase === 'pick_first'
                ? 'Click any face-down letter panel (A–P) to flip your 1st tile.'
                : 'Now click a 2nd face-down panel to look for a match!')
          : `${opp.displayName} is flipping tiles...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Pairs Score',
      rightMetricValue: `${view.scores[humanId]} : ${view.scores[opp.id]}`,
    })}

    <div class="grid-board fitted-grid" style="--grid-columns:4;--grid-width:336px;gap:8px;padding:8px;">
      ${view.visibleTiles.map((item, idx) => {
        const letter = String.fromCharCode(65 + idx);
        const isOpen = item !== null;
        const isMatched = view.matched[idx];
        const ownerColor = view.matchedBy[idx] ? playerColorById(view.players, view.matchedBy[idx]) : '#26292B';
        const clickable = myTurn && !isOpen && view.subPhase !== 'ack_miss';

        return `
          <button
            class="tile-btn ${isOpen ? 'tile-white' : 'tile-hidden'}"
            style="border-color:${isMatched ? ownerColor : 'var(--color-stroke-default)'};cursor:${clickable ? 'pointer' : 'default'};opacity:1;"
            data-sp-tile="${idx}"
            ${clickable ? '' : 'disabled'}
          >
            ${isOpen
              ? `<span style="font-size:22px;">${item.sym}</span><span style="font-size:11px;color:var(--color-tile-dark);">${letter} · #${item.id}</span>`
              : `<span style="font-size:20px;font-weight:800;">${letter}</span>`}
          </button>
        `;
      }).join('')}
    </div>

    ${myTurn && view.subPhase === 'ack_miss' ? `
      <div class="action-bar">
        <button id="btn-sp-clear" class="btn btn-primary">Hide Pair &amp; Pass Turn</button>
      </div>
    ` : ''}

    ${view.history?.length ? renderLogBox('Flip History', view.history.slice(-6).map((h) => h.text)) : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-sp-tile]').forEach((b) => {
      b.addEventListener('click', () => {
        const index = Number(b.dataset.spTile);
        onAction({ type: view.subPhase === 'pick_first' ? 'FLIP_FIRST' : 'FLIP_SECOND', index });
      });
    });
    container.querySelector('#btn-sp-clear')?.addEventListener('click', () => {
      onAction({ type: 'CLEAR_MISS' });
    });
  }
}
