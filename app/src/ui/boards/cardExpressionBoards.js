import {
  renderPlayingCard,
  renderPeekableCard,
  bindCasinoPeekInteractions,
  isMyCardsPinnedOpen,
  renderDeckShoe,
  renderTrashTray,
} from '../visuals.js';
import { renderSituationBanner, renderLegendBar } from '../boardHelpers.js';

export function renderCardExpressionBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. 1, 2, 3 GAME — Full Casino Card Duel Table with Face-Down Opponent Racks, Muck Box & Peekable Hand!
  if (gid === '1_2_3_game') {
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const c of view.myHand) counts[c]++;

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Duel Round ${view.round} / ${view.totalRounds}`,
        promptText: isFinished
          ? 'All 5 Duel Rounds Complete!'
          : myTurn
            ? 'Hover to peek your remaining [1] [2] [3] cards, then click Play below your chosen card to lock it face-down!'
            : `${activePlayer?.displayName} is locking a face-down duel card...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Duel Wins',
        rightMetricValue: `${view.scores[humanId]} wins`,
      })}

      <div class="poker-table-felt casino-felt-arena">
        <div class="casino-dealer-bar">
          <div>
            <div class="casino-felt-heading" style="margin:0;">1, 2, 3 DUEL TABLE</div>
            <div style="font-size:11px;color:rgba(255,255,255,0.78);">All played duel cards are swept face-down into the Dealer Muck Box</div>
          </div>
          ${!isFinished ? `
            <button type="button" class="casino-rail-btn" data-toggle-pin-all-cards>
              ${isMyCardsPinnedOpen() ? 'Cover My Hand' : 'Pin My Hand Uncovered'}
            </button>
          ` : ''}
          ${renderTrashTray({
            totalCount: view.muckCount ?? (view.round - 1) * view.players.length,
            faceUp: false,
            label: 'DEALER MUCK BOX',
            flipPrefix: `123-muck-${view.round}`,
          })}
        </div>

        <!-- Opponent Seats Around the Table (Face-Down Card Backs + Lock Status) -->
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(min(100%, 155px), 1fr));gap:10px;margin:12px 0;">
          ${view.players.map((p) => {
            const rem = view.handCounts?.[p.id] ?? Math.max(0, 9 - view.round + 1);
            const locked = view.lockedIn?.[p.id];
            return `
              <div class="casino-seat-mat ${view.turnPlayerId === p.id ? 'active-seat' : ''} ${p.id === humanId ? 'human-seat' : ''}" style="padding:9px 10px;">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                  <strong style="font-size:12px;">${p.displayName}</strong>
                  <span class="badge tabular-nums" style="font-size:10px;">${view.scores[p.id]} W</span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <div style="display:flex;margin-left:6px;">
                    ${Array.from({ length: Math.min(5, rem) }, (_, i) => `
                      <div style="margin-left:-8px;">${renderPlayingCard(null, { faceDown: true, width: 24, height: 34 })}</div>
                    `).join('')}
                  </div>
                  <span style="font-size:10.5px;color:rgba(255,255,255,0.85);" class="tabular-nums">
                    ${locked ? '🂠 LOCKED' : `${rem} left`}
                  </span>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Your Private Hand Rack -->
        <div class="casino-center-well" style="margin-top:12px;">
          <div class="casino-felt-heading">YOUR PRIVATE [1] [2] [3] HAND (Hover/Click Card to Peek)</div>
          <div style="display:flex;gap:18px;justify-content:center;flex-wrap:wrap;margin-top:8px;">
            ${[1, 2, 3].map((val) => {
              const col = val === 3 ? 'red' : val === 2 ? 'blue' : 'green';
              const avail = counts[val] > 0;
              return `
                <div style="display:flex;flex-direction:column;align-items:center;gap:6px;opacity:${avail ? 1 : 0.32};">
                  ${avail
                    ? renderPeekableCard(val, {
                        peekKey: `123-hand-${val}`,
                        color: col,
                        subLabel: `×${counts[val]} LEFT`,
                        width: 66,
                        height: 92,
                      })
                    : renderPlayingCard(val, { color: col, subLabel: '0 LEFT', width: 66, height: 92 })}
                  ${myTurn ? `
                    <button class="btn btn-sm ${avail ? 'btn-success' : ''}" data-play123="${val}" ${avail ? '' : 'disabled'}>
                      Play Card (${counts[val]})
                    </button>
                  ` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    bindCasinoPeekInteractions(container);
    if (myTurn) {
      container.querySelectorAll('button[data-play123]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'PLAY_CARD', card: Number(b.dataset.play123) }));
      });
    }
    return;
  }

  // 2. OPEN, PASS — Private Casino Dealer Booth Mat: 20-Card Color-Backed Shoe + 10 Velvet Slots + Burn Trash Tray!
  const mySlots = view.slots[humanId] || [];
  const canPass = legalActions.some((a) => a.type === 'PASS_CARD');
  const backColMap = { black: '#1E2226', red: '#D32F2F', blue: '#0277BD' };
  const nextBack = view.myNextBackColor;
  const burnedCount = 10 - view.myPassesLeft;

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Expression Slot ${Math.min(10, mySlots.length + 1)} / 10 · Passes Left: ${view.myPassesLeft}`,
      promptText: isFinished
        ? 'All Sealed Booth Expressions Revealed & Evaluated!'
        : myTurn
          ? `Top card in your 20-card shoe has a ${nextBack?.toUpperCase()} BACK. OPEN into Slot #${mySlots.length + 1}, or PASS unseen to Trash!`
          : `${activePlayer?.displayName} is privately opening/passing in their dealer booth...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Your Live PEMDAS',
      rightMetricValue: `${view.scores[humanId]}`,
    })}

    ${renderLegendBar([
      { icon: '<span style="width:12px;height:12px;border-radius:3px;background:#1E2226;display:inline-block;"></span>', label: '<strong>Black Back (8):</strong> 1, 2, 3, 4, 5, +, +, −' },
      { icon: '<span style="width:12px;height:12px;border-radius:3px;background:#D32F2F;display:inline-block;"></span>', label: '<strong>Red Back (6):</strong> 5, 6, 7, 8, +, ×' },
      { icon: '<span style="width:12px;height:12px;border-radius:3px;background:#0277BD;display:inline-block;"></span>', label: '<strong>Blue Back (6):</strong> 7, 8, 9, 10, ×, ×' },
    ])}

    <div class="poker-table-felt casino-felt-arena" style="margin-bottom:14px;">
      <!-- Top Row: Personal 20-Card Shoe · Active Drawn Card · Burn/Trash Pile -->
      <div class="casino-dealer-bar" style="align-items:center;">
        ${renderDeckShoe(view.myDeckRemaining ?? Math.max(0, 20 - mySlots.length - burnedCount), 'YOUR 20-CARD SHOE', nextBack || 'black')}

        <div style="text-align:center;">
          ${!isFinished && nextBack ? `
            <div class="casino-felt-heading">TOP CARD ON SHOE (FACE UNSEEN)</div>
            <div style="display:flex;justify-content:center;margin:6px 0;" data-flip-id="op-next-${mySlots.length}-${view.myPassesLeft}" data-deal-card>
              ${renderPlayingCard(null, { faceDown: true, color: nextBack, subLabel: `${nextBack.toUpperCase()} BACK`, width: 68, height: 94 })}
            </div>
            ${myTurn ? `
              <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:8px;">
                <button id="btn-op-open" class="btn btn-success btn-sm">OPEN → Slot #${mySlots.length + 1}</button>
                <button id="btn-op-pass" class="btn btn-danger btn-sm" ${canPass ? '' : 'disabled'}>PASS to Trash (${view.myPassesLeft} left)</button>
              </div>
            ` : ''}
          ` : `<div class="casino-felt-heading">BOOTH COMPLETE</div>`}
        </div>

        ${renderTrashTray({
          cards: (view.myPassedBacks || []).map((b) => ({ val: null, color: b })),
          faceUp: false,
          totalCount: burnedCount,
          label: 'UNSEEN PASS TRASH',
          flipPrefix: `op-trash-${humanId}`,
        })}
      </div>

      <!-- Your 10 Velvet Expression Slots -->
      <div class="casino-center-well" style="max-width:100%;margin-top:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
          <span class="casino-felt-heading" style="margin:0;">YOUR 10-SLOT EXPRESSION MAT</span>
          <code style="font-size:12.5px;background:rgba(0,0,0,0.35);color:#FFF;padding:3px 8px;border-radius:6px;">${view.expressions[humanId]} = <strong>${view.scores[humanId]}</strong></code>
        </div>
        <div style="display:grid;grid-template-columns:repeat(10, minmax(0, 1fr));gap:6px;">
          ${Array.from({ length: 10 }, (_, idx) => {
            const card = mySlots[idx];
            if (!card) {
              return `<div class="casino-empty-slot">#${idx + 1}</div>`;
            }
            return `
              <div data-flip-id="op-slot-${idx}" data-deal-card style="display:flex;justify-content:center;">
                ${renderPlayingCard(card.val, { color: card.back, subLabel: card.back.toUpperCase(), width: 48, height: 68 })}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>

    <!-- Rivals' Sealed Dealer Booths (Strictly Masked Until Match End!) -->
    <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(min(100%, 185px), 1fr));gap:8px;">
      ${view.players.filter((p) => p.id !== humanId).map((p) => {
        const filled = view.slotCounts?.[p.id] ?? (view.slots[p.id]?.length || 0);
        const passed = view.passedCounts?.[p.id] ?? 0;
        return `
          <div class="surface-card" style="padding:8px 10px;font-size:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${p.displayName}</strong>
              <span class="badge tabular-nums">${isFinished ? view.scores[p.id] : 'SEALED'}</span>
            </div>
            <div style="font-size:11px;color:var(--color-text-secondary);margin-top:4px;">
              ${isFinished ? view.expressions[p.id] : `🂠 ${filled}/10 slots locked · ${passed} trashed`}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  if (myTurn) {
    container.querySelector('#btn-op-open')?.addEventListener('click', () => onAction({ type: 'OPEN' }));
    container.querySelector('#btn-op-pass')?.addEventListener('click', () => onAction({ type: 'PASS_CARD' }));
  }
}
