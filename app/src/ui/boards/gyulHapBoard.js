import { renderGyulHapCardSvg } from '../icons.js';
import { renderSituationBanner } from '../boardHelpers.js';

let selectedIndices = [];

export function renderGyulHapBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const isFinished = view.phase === 'finished';
  const myTurn = view.turnPlayerId === humanId && !isFinished;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const bgMap = { white: '#FFFFFF', gray: '#E8EAEB', dark: '#26292B' };

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Round ${view.round} / ${view.totalRounds} · Haps Found: ${view.foundHaps.length}`,
      promptText: isFinished
        ? `Match Complete — Final Score ${view.scores[humanId]} : ${view.scores[opp.id]}`
        : myTurn ? 'Click 3 cards to call Hap! (+1 pt, −1 if wrong), call Gyul! (+3 pts if zero unfound Haps remain), or Pass.' : `Waiting for ${opp.displayName}...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Score (You : Opp)',
      rightMetricValue: `${view.scores[humanId]} : ${view.scores[opp.id]}`,
    })}

    <div class="grid-board" style="grid-template-columns: repeat(3, 1fr);gap:8px;padding:10px;">
      ${view.cards.map((card, i) => {
        const isSel = selectedIndices.includes(i);
        return `
          <button
            class="grid-cell ${isSel ? 'selected-cell' : ''}"
            style="width:82px;height:82px;background:${bgMap[card.bg]};position:relative;"
            data-card-idx="${i}"
            ${myTurn ? '' : 'disabled'}
          >
            <span style="position:absolute;top:3px;left:5px;font-size:10px;font-weight:700;color:${card.bg === 'dark' ? '#FFF' : '#646B70'};">${i + 1}</span>
            ${renderGyulHapCardSvg(card, 52)}
          </button>
        `;
      }).join('')}
    </div>

    ${myTurn ? `
      <div style="display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap;">
        <button id="btn-hap" class="btn btn-success" ${selectedIndices.length === 3 ? '' : 'disabled'}>Call Hap! (${selectedIndices.length}/3)</button>
        <button id="btn-gyul" class="btn btn-accent">Call Gyul! (None Left)</button>
        <button id="btn-pass-gh" class="btn">Pass</button>
      </div>
    ` : ''}

    ${view.foundHaps.length > 0 ? `
      <div style="margin-top:12px;font-size:12px;color:var(--color-text-secondary);text-align:center;">
        Found Haps: ${view.foundHaps.map((h) => `[${h.split(',').map((x) => Number(x) + 1).join(',')}]`).join(' · ')}
      </div>
    ` : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-card-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cardIdx);
        if (selectedIndices.includes(idx)) {
          selectedIndices = selectedIndices.filter((x) => x !== idx);
        } else if (selectedIndices.length < 3) {
          selectedIndices = [...selectedIndices, idx];
        }
        renderGyulHapBoard(container, view, legalActions, onAction, ctx);
      });
    });

    container.querySelector('#btn-hap')?.addEventListener('click', () => {
      const indices = selectedIndices.slice().sort((a, b) => a - b);
      selectedIndices = [];
      onAction({ type: 'HAP', indices });
    });
    container.querySelector('#btn-gyul')?.addEventListener('click', () => {
      selectedIndices = [];
      onAction({ type: 'GYUL' });
    });
    container.querySelector('#btn-pass-gh')?.addEventListener('click', () => {
      selectedIndices = [];
      onAction({ type: 'PASS' });
    });
  } else {
    selectedIndices = [];
  }
}
