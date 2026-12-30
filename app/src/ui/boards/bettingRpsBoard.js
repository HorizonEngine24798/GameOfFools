import { createBoardState } from './boardState.js';
import {
  renderSymbolSvg,
  renderChipStack,
  renderPlayingCard,
  renderPeekableCard,
  bindCasinoPeekInteractions,
  renderDeckShoe,
  renderTrashTray,
} from '../visuals.js';
import { renderSituationBanner } from '../boardHelpers.js';

const getState = createBoardState(() => ({
  selectedOutcome: 'win',
}));

export function renderBettingRpsBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId } = ctx;
  const opp = view.players.find((p) => p.id !== humanId);
  const isFinished = view.subPhase === 'finished' || view.phase === 'finished';
  const myTurn = view.turnPlayerId === humanId && !isFinished;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  let promptText = '';
  if (isFinished) {
    promptText = view.chips[humanId] > view.chips[opp.id]
      ? 'Match Complete — You won on total chips!'
      : view.chips[humanId] < view.chips[opp.id]
        ? `Match Complete — ${opp.displayName} won on total chips.`
        : 'Match Complete — Tied on total chips!';
  } else if (myTurn) {
    if (view.subPhase === 'choose_role') promptText = 'Choose your role for this round: PLAY RPS against the Spectator Card (+' + view.rewardThisRound + ' on Win), or BET on the outcome.';
    else if (view.subPhase === 'play_sign') promptText = 'You are the RPS Player! Choose Rock, Paper, or Scissors against the hidden Spectator card.';
    else if (view.subPhase === 'place_bet') promptText = 'You are the Bettor! The Player has secretly locked a sign. Bet on WIN or LOSE (pays 1:1, a draw refunds) or DRAW (pays 2:1).';
  } else {
    promptText = `Waiting for ${opp.displayName} (${view.subPhase.replace('_', ' ')})...`;
  }

  const betActions = legalActions.filter((a) => a.type === 'PLACE_BET');

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Round ${view.round} / ${view.rounds} · Win Bonus +${view.rewardThisRound}`,
      promptText,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Chips (You : Opp)',
      rightMetricValue: `${view.chips[humanId]} : ${view.chips[opp.id]}`,
    })}

    <!-- Both Players & Stacks -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:12px;margin-bottom:14px;">
      ${[view.players.find((p) => p.id === humanId), opp].map((p) => {
        const isPlay = view.playPlayerId === p.id;
        const isBet = view.betPlayerId === p.id;
        return `
          <div style="padding:10px 12px;border-radius:8px;border:2px solid ${view.turnPlayerId === p.id ? 'var(--color-line-1)' : 'var(--color-border-crisp)'};background:var(--color-bg-surface);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <div>
              <strong style="font-size:13px;">${p.displayName}${p.id === humanId ? ' (You)' : ''}</strong>
              <div style="margin-top:3px;">
                ${isPlay ? '<span class="badge" style="background:#E3F2FD;color:#0277BD;border-color:#0288D1;">RPS PLAYER</span>' : ''}
                ${isBet ? '<span class="badge" style="background:#FFF8E1;color:#E65100;border-color:#F57C00;">BETTOR</span>' : ''}
              </div>
            </div>
            ${renderChipStack(view.chips[p.id], 'Garnet')}
          </div>
        `;
      }).join('')}
    </div>

    <!-- Casino Spectator Deck, Clash Mat & Initial 10-Card Distribution (Count Revealed Signs From Memory!) -->
    <div class="poker-table-felt casino-felt-arena" style="margin-bottom:16px;">
      <div class="casino-dealer-bar">
        ${renderDeckShoe(Math.max(0, view.rounds - view.revealedSigns.length), 'SPECTATOR DECK', 'black')}
        <div style="text-align:center;">
          <div class="casino-felt-heading">ROUND ${view.round} CLASH CARDS</div>
          <div style="display:flex;gap:14px;justify-content:center;align-items:center;margin-top:6px;">
            ${renderPlayingCard(null, { faceDown: true, subLabel: 'SPECTATOR', width: 54, height: 74 })}
            <span style="color:#FFF;font-weight:800;font-size:13px;">VS</span>
            ${view.subPhase === 'place_bet'
              ? (view.chosenSign
                  ? renderPeekableCard(view.chosenSign.toUpperCase().slice(0, 3), { peekKey: `rps-${view.round}`, color: 'blue', subLabel: 'YOUR SIGN', width: 54, height: 74 })
                  : renderPlayingCard(null, { faceDown: true, color: 'blue', subLabel: 'LOCKED', width: 54, height: 74 }))
              : `<div class="casino-empty-slot" style="width:54px;height:74px;">SIGN</div>`}
          </div>
        </div>
        ${renderTrashTray({
          totalCount: view.revealedSigns.length,
          faceUp: false,
          label: 'SWEPT ROUNDS',
          flipPrefix: 'rps-trash',
        })}
      </div>

      <div class="casino-center-well" style="margin-top:12px;">
        <div class="casino-felt-heading">INITIAL 10-CARD SPECTATOR POOL (TRACK REVEALS MENTALLY!)</div>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
          ${['rock', 'paper', 'scissors'].map((s) => {
            const initCnt = (view.initialPool || view.remainingPool)[s];
            return `
              <div style="display:flex;align-items:center;gap:8px;padding:6px 12px;background:rgba(255,255,255,0.95);border-radius:8px;color:#26292B;">
                ${renderSymbolSvg(s, 24)}
                <div style="text-align:left;">
                  <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#646B70;">Start ${s}</div>
                  <strong class="tabular-nums" style="font-size:15px;">×${initCnt}</strong>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>

    <!-- Action Controls -->
    ${myTurn && betActions.length > 0 ? (() => {
      const amountsForOutcome = betActions.filter((a) => a.amount > 0 && a.outcome === ui.selectedOutcome);
      const passBet = betActions.find((a) => a.amount === 0);
      return `
        <div style="padding:14px;border-radius:10px;border:2px solid var(--color-border-crisp);background:var(--color-panel-soft);margin-bottom:16px;">
          <div class="hud-label" style="text-align:center;margin-bottom:8px;">Step 1: Select Predicted Outcome & Payout Odds</div>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:12px;">
            ${[
              { id: 'win', label: 'PLAYER WINS', mult: 'pays 1:1 (draw = refund)' },
              { id: 'lose', label: 'PLAYER LOSES', mult: 'pays 1:1 (draw = refund)' },
              ...(view.allowDrawBet ? [{ id: 'draw', label: 'DRAW', mult: 'pays 2:1' }] : []),
            ].map((o) => `
              <button class="btn ${ui.selectedOutcome === o.id ? 'btn-accent' : ''}" data-bet-out="${o.id}" style="min-width:128px;display:flex;flex-direction:column;align-items:center;gap:2px;">
                <strong>${o.label}</strong>
                <span style="font-size:10.5px;opacity:0.85;">${o.mult}</span>
              </button>
            `).join('')}
          </div>
          <div class="hud-label" style="text-align:center;margin-bottom:8px;">Step 2: Choose Wager Amount</div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
            ${passBet ? `<button class="btn" data-bet-amt="0">No chips — Bet 0</button>` : ''}
            ${amountsForOutcome.map((a) => `
              <button class="btn btn-success" data-bet-amt="${a.amount}">Wager ${a.amount} Chip${a.amount > 1 ? 's' : ''} on ${ui.selectedOutcome.toUpperCase()}</button>
            `).join('')}
          </div>
        </div>
      `;
    })() : myTurn ? `
      <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-bottom:16px;">
        ${legalActions.map((act, idx) => {
          let label = '';
          if (act.type === 'CHOOSE_ROLE') {
            label = act.role === 'PLAY'
              ? `Play RPS (+${view.rewardThisRound} on Win)`
              : 'Be the Bettor (1:1 / Draw 2:1)';
          } else if (act.type === 'PLAY_SIGN') {
            label = `<span style="display:inline-flex;align-items:center;gap:8px;">${renderSymbolSvg(act.sign, 22)} <strong>${act.sign.toUpperCase()}</strong></span>`;
          }
          return `<button class="btn btn-accent" style="padding:10px 18px;" data-rps-idx="${idx}">${label}</button>`;
        }).join('')}
      </div>
    ` : ''}

    ${view.history.length > 0 ? (() => {
      const h = view.history[view.history.length - 1];
      const pName = view.players.find((p) => p.id === h.playPlayerId)?.displayName;
      return `
        <div class="info-callout">
          <strong>Previous Round (R${h.round}):</strong> <strong>${pName}</strong> played <strong>${h.chosenSign.toUpperCase()}</strong> vs Spectator <strong>${h.specSign.toUpperCase()}</strong> → <strong>${h.outcome.toUpperCase()}</strong> (Bet: ${h.betAmount} on ${h.betOutcome.toUpperCase()})
        </div>
      `;
    })() : ''}
  `;

  bindCasinoPeekInteractions(container);

  if (myTurn) {
    container.querySelectorAll('button[data-bet-out]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.selectedOutcome = btn.dataset.betOut;
        renderBettingRpsBoard(container, view, legalActions, onAction, ctx);
      });
    });
    container.querySelectorAll('button[data-bet-amt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const amt = Number(btn.dataset.betAmt);
        const found = amt === 0
          ? betActions.find((a) => a.amount === 0)
          : betActions.find((a) => a.amount === amt && a.outcome === ui.selectedOutcome);
        if (found) onAction(found);
      });
    });
    container.querySelectorAll('button[data-rps-idx]').forEach((btn) => {
      btn.addEventListener('click', () => onAction(legalActions[Number(btn.dataset.rpsIdx)]));
    });
  }
}
