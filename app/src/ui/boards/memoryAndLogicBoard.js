import { renderSituationBanner, renderLogBox } from '../boardHelpers.js';
import { HEX_LINES, normalizeLine } from '../../games/hexagon.js';
import { TRANSIT_PALETTE } from '../../core/types.js';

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

let selectedHexes = [];
let hexCountdownTimer = null;
let hexCountdownBoardId = null;
let hexSecondsLeft = 45;
let msInputA = 2;
let msInputB = 5;

export function renderMemoryAndLogicBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. HEXAGON
  if (gid === 'hexagon') {
    if (view.subPhase === 'memorize') {
      selectedHexes = [];
      if (hexCountdownBoardId !== view.boardId) {
        hexCountdownBoardId = view.boardId;
        hexSecondsLeft = view.memorizeSeconds || 45;
        if (hexCountdownTimer) clearInterval(hexCountdownTimer);
        hexCountdownTimer = setInterval(() => {
          hexSecondsLeft = Math.max(0, hexSecondsLeft - 1);
          const badge = container.querySelector('#hex-timer-val');
          if (badge) badge.textContent = `${hexSecondsLeft}s`;
          if (hexSecondsLeft <= 0) {
            clearInterval(hexCountdownTimer);
            hexCountdownTimer = null;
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
          rightMetricLabel: 'Memorize Timer',
          rightMetricValue: `<span id="hex-timer-val">${hexSecondsLeft}s</span>`,
        })}

        <div style="max-width:390px;margin:0 auto;">
          <svg viewBox="0 0 350 300" style="width:100%;height:auto;">
            ${HEX_LAYOUT.map((rowObj) => rowObj.ids.map((id) => {
              const [cx, cy] = hexCenter(id);
              const val = view.digits ? view.digits[id] : '?';
              const letter = String.fromCharCode(65 + id);
              return `
                <g>
                  <polygon points="${hexPoints(cx, cy, 28)}" fill="#FFF9E6" stroke="#26292B" stroke-width="2.2" />
                  <text x="${cx}" y="${cy - 10}" text-anchor="middle" font-size="10" font-weight="700" fill="#646B70">${letter}</text>
                  <text x="${cx}" y="${cy + 10}" text-anchor="middle" font-size="20" font-weight="800" font-family="JetBrains Mono, monospace" fill="#26292B">${val}</text>
                </g>
              `;
            }).join('')).join('')}
          </svg>
        </div>

        ${myTurn ? `
          <div style="text-align:center;margin-top:14px;">
            <button id="btn-hex-ready" class="btn btn-primary">I've Memorized — Hide Numbers & Start Match</button>
          </div>
        ` : ''}
      `;

      container.querySelector('#btn-hex-ready')?.addEventListener('click', () => {
        if (hexCountdownTimer) { clearInterval(hexCountdownTimer); hexCountdownTimer = null; }
        onAction({ type: 'FINISH_MEMORIZE' });
      });
      return;
    }

    // Answering / Finished phase: numbers are STRICTLY HIDDEN during answering!
    if (hexCountdownTimer) { clearInterval(hexCountdownTimer); hexCountdownTimer = null; }
    const validAxisSet = new Set(HEX_LINES.map(normalizeLine));
    const selNorm = selectedHexes.length === 3 ? normalizeLine(selectedHexes) : '';
    const isStraightAxis = selectedHexes.length === 3 && validAxisSet.has(selNorm);
    const alreadyFound = view.foundLines.includes(selNorm);

    let lineOverlay = '';
    if (selectedHexes.length >= 2) {
      const pts = selectedHexes.map((id) => hexCenter(id).join(',')).join(' ');
      lineOverlay = `<polyline points="${pts}" fill="none" stroke="${isStraightAxis ? '#008D4C' : '#E53935'}" stroke-width="4" stroke-linecap="round" opacity="0.7" />`;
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

      <div style="max-width:390px;margin:0 auto;">
        <svg viewBox="0 0 350 300" style="width:100%;height:auto;">
          ${HEX_LAYOUT.map((rowObj) => rowObj.ids.map((id) => {
            const [cx, cy] = hexCenter(id);
            const isSel = selectedHexes.includes(id);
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
          Claimed Triples this Round: ${view.foundLines.map((k) => `<strong>${k.split(',').map((i)=>String.fromCharCode(65+Number(i))).join('-')}</strong>`).join(' · ')}
        </div>
      ` : ''}

      ${myTurn ? `
        <div style="display:flex;gap:8px;justify-content:center;align-items:center;flex-wrap:wrap;margin-top:12px;">
          <button id="btn-hex-submit" class="btn btn-success" ${isStraightAxis && !alreadyFound ? '' : 'disabled'}>
            Submit ${selectedHexes.map((i)=>String.fromCharCode(65+i)).join('-') || '3 Letters'} ${selectedHexes.length === 3 && !isStraightAxis ? '(Not a straight line!)' : alreadyFound ? '(Already claimed!)' : ''}
          </button>
          <button id="btn-hex-clear" class="btn btn-sm" ${selectedHexes.length ? '' : 'disabled'}>Clear</button>
          <button id="btn-hex-pass" class="btn btn-sm">Pass Turn</button>
        </div>
      ` : ''}

      ${view.history?.length ? renderLogBox('Match Log', view.history) : ''}
    `;

    if (myTurn) {
      container.querySelectorAll('g[data-hex]').forEach((g) => {
        g.addEventListener('click', () => {
          const id = Number(g.dataset.hex);
          if (selectedHexes.includes(id)) selectedHexes = selectedHexes.filter((x) => x !== id);
          else if (selectedHexes.length < 3) selectedHexes = [...selectedHexes, id];
          renderMemoryAndLogicBoard(container, view, legalActions, onAction, ctx);
        });
      });
      container.querySelector('#btn-hex-submit')?.addEventListener('click', () => {
        const indices = selectedHexes.slice().sort((a, b) => a - b);
        selectedHexes = [];
        onAction({ type: 'SUBMIT_LINE', indices });
      });
      container.querySelector('#btn-hex-clear')?.addEventListener('click', () => {
        selectedHexes = [];
        renderMemoryAndLogicBoard(container, view, legalActions, onAction, ctx);
      });
      container.querySelector('#btn-hex-pass')?.addEventListener('click', () => {
        selectedHexes = [];
        onAction({ type: 'PASS' });
      });
    }
    return;
  }

  // 2. SAME PICTURE / NUMBER HUNT (Direct 4x4 Tile Flip!)
  if (gid === 'same_picture_number_hunt') {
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

      <div class="grid-board" style="grid-template-columns:repeat(4, 72px);gap:8px;padding:12px;">
        ${view.visibleTiles.map((item, idx) => {
          const letter = String.fromCharCode(65 + idx);
          const isOpen = item !== null;
          const isMatched = view.matched[idx];
          const ownerId = view.matchedBy[idx];
          const ownerColor = ownerId ? TRANSIT_PALETTE[view.players.find((p)=>p.id===ownerId).colorIndex % 16] : '#26292B';
          const clickable = myTurn && !isOpen && view.subPhase !== 'ack_miss';

          return `
            <button
              class="tile-btn ${isOpen ? 'tile-white' : 'tile-hidden'}"
              style="width:72px;height:72px;border-color:${isMatched ? ownerColor : 'var(--color-stroke-default)'};cursor:${clickable ? 'pointer' : 'default'};opacity:1;"
              data-sp-tile="${idx}"
              ${clickable ? '' : 'disabled'}
            >
              ${isOpen
                ? `<span style="font-size:22px;">${item.sym}</span><span style="font-size:11px;color:var(--color-text-secondary);">${letter} · #${item.id}</span>`
                : `<span style="font-size:20px;font-weight:800;">${letter}</span>`}
            </button>
          `;
        }).join('')}
      </div>

      ${myTurn && view.subPhase === 'ack_miss' ? `
        <div style="text-align:center;margin-top:14px;">
          <button id="btn-sp-clear" class="btn btn-primary">Hide Pair & Pass Turn</button>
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
    return;
  }

  // 3. MYSTERY SIGN (Interactive Formula Machine + Candidate Formula Cards)
  if (gid === 'mystery_sign') {
    const opp = view.players.find((p) => p.id !== humanId);
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds} · Hints Revealed: ${view.hints.length}`,
        promptText: isFinished
          ? 'Match Complete!'
          : myTurn
            ? 'Test any two integers (a, b) in the Mystery Machine, OR click a Formula Card below to solve (+1 right / −1 wrong).'
            : `${opp.displayName} is analyzing the hints...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Score',
        rightMetricValue: `${view.scores[humanId]} : ${view.scores[opp.id]}`,
      })}

      <div class="surface-card" style="background:var(--color-bg-primary);margin-bottom:16px;text-align:center;">
        <div class="hud-label">Mystery Sign Test Machine</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:8px;">
          <input id="ms-a" type="number" min="-20" max="50" value="${msInputA}" class="btn tabular-nums" style="width:74px;text-align:center;" ${myTurn ? '' : 'disabled'} />
          <span style="width:36px;height:36px;border-radius:50%;background:#26292B;color:#FFF;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;">?</span>
          <input id="ms-b" type="number" min="-20" max="50" value="${msInputB}" class="btn tabular-nums" style="width:74px;text-align:center;" ${myTurn ? '' : 'disabled'} />
          <button id="btn-ms-query" class="btn btn-accent" ${myTurn ? '' : 'disabled'}>Test Inputs →</button>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:12px;">
          ${view.hints.length === 0
            ? '<span style="font-size:12px;color:var(--color-text-secondary);">No hints queried yet this round.</span>'
            : view.hints.map((h) => `<span class="badge tabular-nums" style="font-size:13px;padding:5px 10px;background:#FFF;"><strong>${h.a}</strong> ? <strong>${h.b}</strong> = <strong style="color:var(--color-line-1);">${h.out}</strong></span>`).join('')}
        </div>
      </div>

      <div>
        <div class="hud-label">Candidate Formula Bank (Click to Guess — Ruled-Out Formulas Dimmed)</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(175px, 1fr));gap:8px;margin-top:8px;">
          ${view.formulas.map((f) => {
            const isWrong = (view.wrongGuesses || []).includes(f.id);
            return `
              <button class="btn btn-sm" style="justify-content:center;font-family:var(--font-mono);${isWrong ? 'text-decoration:line-through;opacity:0.42;border-color:var(--color-error);' : ''}" data-ms-guess="${f.id}" ${myTurn && !isWrong ? '' : 'disabled'}>
                ${f.label}
              </button>
            `;
          }).join('')}
        </div>
      </div>

      ${view.history?.length ? renderLogBox('Deduction Log', view.history) : ''}
    `;

    if (myTurn) {
      container.querySelector('#btn-ms-query')?.addEventListener('click', () => {
        msInputA = Number(container.querySelector('#ms-a')?.value || 0);
        msInputB = Number(container.querySelector('#ms-b')?.value || 0);
        onAction({ type: 'QUERY', a: msInputA, b: msInputB });
      });
      container.querySelectorAll('button[data-ms-guess]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'GUESS', formulaId: b.dataset.msGuess }));
      });
    }
    return;
  }

  // 4. 5:5 GAME (Visual 10-Guest Split Chamber)
  const lastEntry = view.history?.[view.history.length - 1];
  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Round ${view.round} / ${view.totalRounds} · 10 Secret Guests`,
      promptText: isFinished
        ? 'Match Complete!'
        : myTurn
          ? 'Select a Yes/No trait question aiming to divide the 10 guests into an exact 5 YES : 5 NO split (+1 pt)!'
          : `${activePlayer?.displayName} is querying the 10 guests...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Your 5:5 Hits',
      rightMetricValue: `${view.scores[humanId]} pts`,
    })}

    <div class="surface-card" style="background:var(--color-bg-primary);text-align:center;margin-bottom:16px;">
      <div class="hud-label">10-Guest Response Chamber</div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0;">
        ${Array.from({ length: 10 }, (_, i) => {
          const lit = lastEntry?.isExact55 && i < 5;
          return `<div style="width:40px;height:48px;border-radius:8px;border:2px solid var(--color-stroke-default);background:${lit ? '#008D4C' : '#FFFFFF'};color:${lit ? '#FFF' : '#26292B'};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;">G${i + 1}</div>`;
        }).join('')}
      </div>
      ${lastEntry ? `<div style="font-size:12.5px;font-weight:600;color:${lastEntry.isExact55 ? 'var(--color-valid-move)' : 'var(--color-text-secondary)'};">
        Last Query ("HAS ${lastEntry.trait}") → ${lastEntry.isExact55 ? 'EXACT 5:5 SPLIT! (+1 pt)' : 'Imbalanced Split (0 pts)'}
      </div>` : ''}
    </div>

    ${myTurn ? `
      <div class="hud-label">Select Trait Question</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
        ${legalActions.map((a, idx) => `
          <button class="btn btn-accent" data-ff-idx="${idx}">Do 5 guests have: ${a.trait.replace('_', ' ').toUpperCase()}?</button>
        `).join('')}
      </div>
    ` : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-ff-idx]').forEach((b) => {
      b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.ffIdx)]));
    });
  }
}
