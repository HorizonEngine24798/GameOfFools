import { renderTurnHeader, renderActionButtons } from '../boardHelpers.js';

// 19-cell honeycomb coordinates (3-4-5-4-3)
const HEX_LAYOUT = [
  { row: 0, cols: [0, 1, 2], ids: [0, 1, 2] },
  { row: 1, cols: [0, 1, 2, 3], ids: [3, 4, 5, 6] },
  { row: 2, cols: [0, 1, 2, 3, 4], ids: [7, 8, 9, 10, 11] },
  { row: 3, cols: [0, 1, 2, 3], ids: [12, 13, 14, 15] },
  { row: 4, cols: [0, 1, 2], ids: [16, 17, 18] },
];

function hexPoints(cx, cy, r = 27) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

let selectedHexes = [];

export function renderHexagonBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const myTurn = view.turnPlayerId === humanId && view.phase === 'playing';

  const validSet = new Set();
  for (const a of legalActions) {
    if (a.type === 'SUBMIT_LINE') {
      const s = a.indices.slice().sort((x, y) => x - y).join(',');
      validSet.add(s);
    }
  }

  const selKey = selectedHexes.slice().sort((x, y) => x - y).join(',');
  const canSubmit = selectedHexes.length === 3 && validSet.has(selKey);

  container.innerHTML = `
    ${renderTurnHeader(
      `Round ${view.round}/${view.totalRounds}`,
      myTurn ? `Select 3 hex tiles in a straight line summing to ${view.targetSum}` : 'AI thinking...',
      'Target Sum',
      view.targetSum
    )}
    <div style="max-width:360px;margin:0 auto;">
      <svg viewBox="0 0 340 300" style="width:100%;height:auto;">
        ${HEX_LAYOUT.map((rowObj) => {
          const count = rowObj.ids.length;
          const cy = 48 + rowObj.row * 50;
          const startX = 170 - ((count - 1) * 54) / 2;
          return rowObj.ids.map((id, i) => {
            const cx = startX + i * 54;
            const isSel = selectedHexes.includes(id);
            const val = view.digits[id];
            return `
              <g data-hex="${id}" style="cursor:${myTurn ? 'pointer' : 'default'};">
                <polygon points="${hexPoints(cx, cy, 27)}"
                  fill="${isSel ? '#E1F5FE' : '#FFFFFF'}"
                  stroke="${isSel ? '#0088CC' : '#26292B'}"
                  stroke-width="${isSel ? 3 : 2}" />
                <text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="18" font-weight="700" font-family="JetBrains Mono, monospace" fill="#26292B">${val}</text>
                <text x="${cx}" y="${cy - 12}" text-anchor="middle" font-size="8" fill="#646B70">${String.fromCharCode(65 + id)}</text>
              </g>
            `;
          }).join('');
        }).join('')}
      </svg>
    </div>
    ${myTurn ? `
      <div style="display:flex;gap:8px;justify-content:center;margin-top:12px;">
        <button id="btn-hex-sub" class="btn btn-success" ${canSubmit ? '' : 'disabled'}>Submit Line (${selectedHexes.length}/3)</button>
        <button id="btn-hex-clr" class="btn btn-sm">Clear</button>
        <button id="btn-hex-pass" class="btn btn-sm">Pass</button>
      </div>
    ` : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('g[data-hex]').forEach((g) => {
      g.addEventListener('click', () => {
        const id = Number(g.dataset.hex);
        if (selectedHexes.includes(id)) selectedHexes = selectedHexes.filter((x) => x !== id);
        else if (selectedHexes.length < 3) selectedHexes = [...selectedHexes, id];
        renderHexagonBoard(container, view, legalActions, onAction, ctx);
      });
    });
    container.querySelector('#btn-hex-sub')?.addEventListener('click', () => {
      const indices = selectedHexes.slice().sort((a, b) => a - b);
      selectedHexes = [];
      onAction({ type: 'SUBMIT_LINE', indices });
    });
    container.querySelector('#btn-hex-clr')?.addEventListener('click', () => {
      selectedHexes = [];
      renderHexagonBoard(container, view, legalActions, onAction, ctx);
    });
    container.querySelector('#btn-hex-pass')?.addEventListener('click', () => {
      selectedHexes = [];
      onAction({ type: 'PASS' });
    });
  } else selectedHexes = [];
}
