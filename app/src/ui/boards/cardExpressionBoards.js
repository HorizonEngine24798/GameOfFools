import { renderPlayingCard } from '../visuals.js';
import { renderSituationBanner, renderLegendBar } from '../boardHelpers.js';

export function renderCardExpressionBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. 1, 2, 3 GAME
  if (gid === '1_2_3_game') {
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const c of view.myHand) counts[c]++;
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds}`,
        promptText: isFinished
          ? 'All Duels Complete!'
          : myTurn
            ? 'Click a [1], [2], or [3] card from your remaining hand to lock in your duel card!'
            : `${activePlayer?.displayName} is locking a duel card...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Duel Wins',
        rightMetricValue: `${view.scores[humanId]} wins`,
      })}

      <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);margin-bottom:16px;">
        <div class="hud-label">Your Remaining [1] [2] [3] Cards (Click to Play)</div>
        <div style="display:flex;gap:16px;justify-content:center;margin-top:10px;">
          ${[1, 2, 3].map((val) => `
            <button style="background:none;border:none;padding:0;cursor:${myTurn && counts[val] > 0 ? 'pointer' : 'not-allowed'};opacity:${counts[val] > 0 ? 1 : 0.3};"
              data-play123="${val}" ${myTurn && counts[val] > 0 ? '' : 'disabled'}>
              ${renderPlayingCard(val, { color: val === 3 ? 'red' : val === 2 ? 'blue' : 'green', subLabel: `×${counts[val]} LEFT`, width: 68, height: 92 })}
            </button>
          `).join('')}
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(150px, 1fr));gap:8px;">
        ${view.players.map((p) => `
          <div class="surface-card" style="padding:10px;display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:12.5px;">${p.displayName}</strong>
            <span class="badge tabular-nums">${view.scores[p.id]} W</span>
          </div>
        `).join('')}
      </div>
    `;
    if (myTurn) {
      container.querySelectorAll('button[data-play123]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'PLAY_CARD', card: Number(b.dataset.play123) }));
      });
    }
    return;
  }

  // 2. OPEN, PASS (Authentic 10-Slot Expression Board + Colored Card Backs!)
  const mySlots = view.slots[humanId] || [];
  const canPass = legalActions.some((a) => a.type === 'PASS_CARD');
  const backColMap = { black: '#26292B', red: '#E53935', blue: '#0088CC' };
  const nextBack = view.myNextBackColor;

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Expression Slot ${Math.min(10, mySlots.length + 1)} / 10 · Passes Remaining: ${view.myPassesLeft}`,
      promptText: isFinished
        ? 'All 10-Slot Expressions Evaluated!'
        : myTurn
          ? `Next card back is ${nextBack?.toUpperCase()}. OPEN to place permanently in Slot #${mySlots.length + 1}, or PASS to discard unseen!`
          : `${activePlayer?.displayName} is building their expression...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Live PEMDAS Value',
      rightMetricValue: `${view.scores[humanId]}`,
    })}

    ${renderLegendBar([
      { icon: '<span style="width:12px;height:12px;border-radius:3px;background:#26292B;display:inline-block;"></span>', label: '<strong>Black Back (8):</strong> 1, 2, 3, 4, 5, +, +, −' },
      { icon: '<span style="width:12px;height:12px;border-radius:3px;background:#E53935;display:inline-block;"></span>', label: '<strong>Red Back (6):</strong> 5, 6, 7, 8, +, ×' },
      { icon: '<span style="width:12px;height:12px;border-radius:3px;background:#0088CC;display:inline-block;"></span>', label: '<strong>Blue Back (6):</strong> 7, 8, 9, 10, ×, ×' },
    ])}

    <div class="surface-card" style="margin-bottom:14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
        <span class="hud-label" style="margin:0;">Your 10-Slot Left-to-Right Expression Table</span>
        <code style="font-size:12.5px;">${view.expressions[humanId]} = <strong>${view.scores[humanId]}</strong></code>
      </div>
      <div style="display:grid;grid-template-columns:repeat(10, 1fr);gap:6px;">
        ${Array.from({ length: 10 }, (_, idx) => {
          const card = mySlots[idx];
          if (!card) {
            return `<div style="height:66px;border:2px dashed var(--color-border-crisp);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:var(--color-text-secondary);">#${idx + 1}</div>`;
          }
          return `
            <div class="tile-btn" style="min-width:0;min-height:66px;font-size:18px;border-color:${backColMap[card.back]};cursor:default;" data-flip-id="op-slot-${idx}" data-slide-enter>
              <span>${card.val === '*' ? '×' : card.val}</span>
              <span style="font-size:8px;color:${backColMap[card.back]};">${card.back.toUpperCase()}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    ${!isFinished && nextBack ? `
      <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);margin-bottom:14px;">
        <div class="hud-label">Current Face-Down Card From Your 20-Card Deck</div>
        <div style="display:flex;justify-content:center;margin:10px 0;" data-flip-id="op-next-${mySlots.length}-${view.myPassesLeft}" data-slide-enter>
          ${renderPlayingCard(null, { faceDown: true, color: nextBack, subLabel: `${nextBack.toUpperCase()} BACK`, width: 74, height: 100 })}
        </div>
        ${myTurn ? `
          <div class="action-bar">
            <button id="btn-op-open" class="btn btn-success">OPEN (Lock Into Slot #${mySlots.length + 1})</button>
            <button id="btn-op-pass" class="btn btn-danger" ${canPass ? '' : 'disabled'}>PASS (Discard Unseen · ${view.myPassesLeft} left)</button>
          </div>
        ` : ''}
      </div>
    ` : ''}

    <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(185px, 1fr));gap:8px;">
      ${view.players.map((p) => `
        <div class="surface-card" style="padding:8px 10px;font-size:12px;">
          <div style="display:flex;justify-content:space-between;"><strong>${p.displayName}</strong><span class="tabular-nums"><strong>${view.scores[p.id]}</strong></span></div>
          <div style="font-size:11px;color:var(--color-text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${view.expressions[p.id]}</div>
        </div>
      `).join('')}
    </div>
  `;
  if (myTurn) {
    container.querySelector('#btn-op-open')?.addEventListener('click', () => onAction({ type: 'OPEN' }));
    container.querySelector('#btn-op-pass')?.addEventListener('click', () => onAction({ type: 'PASS_CARD' }));
  }
}
