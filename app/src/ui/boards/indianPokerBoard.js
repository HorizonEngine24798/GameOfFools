export function renderIndianPokerBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const myTurn = view.turnPlayerId === humanId && view.phase === 'betting';
  const myCard = view.visibleCards[humanId];
  const oppCard = view.visibleCards[opp.id];

  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <div>
        <span class="hud-label">Round ${view.round} · Deck: ${view.deckRemaining} cards</span>
        <div style="font-size:14px;font-weight:600;">
          ${view.phase === 'finished' ? 'Match Complete' : myTurn ? 'Your Turn to Bet' : `Waiting for ${opp.displayName}...`}
        </div>
      </div>
      <div style="text-align:right;">
        <span class="hud-label">Current Pot</span>
        <div class="tabular-nums" style="font-size:22px;font-weight:700;color:var(--color-line-1);">
          ${view.pot} chips ${view.carryPot > 0 ? `<span style="font-size:12px;">(+${view.carryPot} carry)</span>` : ''}
        </div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:18px;">
      <!-- Opponent Card (Visible!) -->
      <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);">
        <div class="hud-label">${opp.displayName}'s Forehead</div>
        <div class="tile-btn tile-white" style="width:76px;height:96px;font-size:32px;margin:8px auto;cursor:default;">
          ${oppCard ?? '?'}
        </div>
        <div class="tabular-nums" style="font-size:13px;">
          Chips: <strong>${view.chips[opp.id]}</strong> · Bet: <strong>${view.bets[opp.id]}</strong>
        </div>
      </div>

      <!-- My Card (Hidden until finished!) -->
      <div class="surface-card" style="text-align:center;">
        <div class="hud-label">Your Forehead (Blind)</div>
        <div class="tile-btn ${myCard !== null ? 'tile-white' : 'tile-hidden'}" style="width:76px;height:96px;font-size:32px;margin:8px auto;cursor:default;">
          ${myCard !== null ? myCard : '?'}
        </div>
        <div class="tabular-nums" style="font-size:13px;">
          Chips: <strong>${view.chips[humanId]}</strong> · Bet: <strong>${view.bets[humanId]}</strong>
        </div>
      </div>
    </div>

    <!-- Action Controls -->
    ${myTurn ? `
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:16px;">
        ${legalActions.map((act, idx) => {
          let label = act.type;
          let cls = 'btn';
          if (act.type === 'FOLD') {
            label = `Fold (-${view.foldTenPenalty} if 10!)`;
            cls = 'btn btn-danger';
          } else if (act.type === 'CALL') {
            label = act.amount > 0 ? `Call (+${act.amount})` : 'Check / Call';
            cls = 'btn btn-success';
          } else if (act.type === 'RAISE') {
            label = act.isAllIn ? `All-In (+${act.raiseBy})` : `Raise +${act.raiseBy}`;
            cls = 'btn btn-accent';
          }
          return `<button class="${cls}" data-act-idx="${idx}">${label}</button>`;
        }).join('')}
      </div>
    ` : ''}

    <!-- Last Resolution -->
    ${view.lastResolution ? `
      <div class="ai-trace-box" style="margin-bottom:12px;">
        <strong>Last Hand (R${view.lastResolution.round}):</strong>
        ${view.lastResolution.type === 'fold'
          ? `${view.players.find((p) => p.id === view.lastResolution.foldedBy)?.displayName} folded (cards: ${view.lastResolution.cards[humanId]} vs ${view.lastResolution.cards[opp.id]})${view.lastResolution.penaltyPaid > 0 ? ` — <strong>10-FOLD PENALTY: -${view.lastResolution.penaltyPaid} chips!</strong>` : ''}`
          : view.lastResolution.winnerId
            ? `${view.players.find((p) => p.id === view.lastResolution.winnerId)?.displayName} won ${view.lastResolution.potWon} chips (${view.lastResolution.cards[humanId]} vs ${view.lastResolution.cards[opp.id]})`
            : `Tie (${view.lastResolution.cards[humanId]} vs ${view.lastResolution.cards[opp.id]}) — ${view.lastResolution.carryPot} chips carried over!`
        }
      </div>
    ` : ''}

    <div style="font-size:12px;color:var(--color-text-secondary);">
      <strong>Seen Discard Pile (${view.discard.length}):</strong>
      <span class="tabular-nums">${view.discard.slice().sort((a,b)=>a-b).join(', ') || 'None yet'}</span>
    </div>
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-act-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onAction(legalActions[Number(btn.dataset.actIdx)]);
      });
    });
  }
}
