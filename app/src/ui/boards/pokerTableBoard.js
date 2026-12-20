import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderPrimitiveSvg } from '../icons.js';
import { renderPlayingCard, renderSymbolSvg, renderChipStack } from '../visuals.js';
import { renderSituationBanner, renderLogBox } from '../boardHelpers.js';
import { bestEquationValue } from '../../core/mathEval.js';

function renderSeatCards(view, p, humanId) {
  const pid = p.id;
  const gid = view.gameId;

  if (gid === 'indian_poker' || gid === 'indian_holdem') {
    const c = view.visibleCards[pid];
    const isMine = pid === humanId;
    return `
      <div data-flip-id="card-${gid}-${view.round}-${pid}" data-slide-enter>
        ${renderPlayingCard(c, {
          faceDown: c === null,
          subLabel: isMine ? 'BLIND' : 'FOREHEAD',
          color: isMine ? 'black' : 'blue',
          width: 56,
          height: 76,
        })}
      </div>
    `;
  }

  if (gid === 'double_sided_poker') {
    const c = view.visibleCards[pid];
    const side = view.sideChoices?.[pid];
    return `
      <div style="display:flex;gap:6px;justify-content:center;" data-flip-id="card-dsp-${view.round}-${pid}" data-slide-enter>
        ${renderPlayingCard(c.front, { subLabel: 'FRONT', color: 'blue', width: 50, height: 70 })}
        ${renderPlayingCard(c.back, { faceDown: c.back === null, subLabel: 'BACK', color: 'red', width: 50, height: 70 })}
      </div>
      ${side ? `<div style="text-align:center;"><span class="badge">Wager: ${side.toUpperCase()}</span></div>` : ''}
    `;
  }

  if (gid === 'seed_poker') {
    const c = view.visibleCards[pid];
    return `
      <div style="display:flex;justify-content:center;" data-flip-id="card-seed-${view.round}-${pid}" data-slide-enter>
        ${renderPlayingCard(c, { faceDown: c === null, subLabel: pid === humanId ? 'PRIVATE' : 'HIDDEN', width: 54, height: 74 })}
      </div>
    `;
  }

  if (gid === 'coop_holdem') {
    const hole = view.visibleHole[pid];
    return `
      <div style="display:flex;gap:6px;justify-content:center;" data-flip-id="card-ch-${view.round}-${pid}" data-slide-enter>
        ${hole
          ? hole.map((v) => renderPlayingCard(v, { width: 48, height: 68 })).join('')
          : `${renderPlayingCard(null, { faceDown: true, width: 48, height: 68 })}${renderPlayingCard(null, { faceDown: true, width: 48, height: 68 })}`}
      </div>
    `;
  }

  if (gid === 'equation_hi_lo') {
    const hid = view.visibleHidden[pid];
    const opn = view.open[pid] || [];
    return `
      <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;" data-flip-id="card-ehl-${view.round}-${pid}" data-slide-enter>
        ${renderPlayingCard(hid, { faceDown: hid === null, subLabel: 'HID', color: 'black', width: 42, height: 60 })}
        ${opn.map((v) => renderPlayingCard(v, { subLabel: 'OPEN', color: 'blue', width: 42, height: 60 })).join('')}
      </div>
    `;
  }

  if (gid === 'sun_moon_star') {
    const fb = view.firstBet;
    if (fb && fb.playerId === pid) {
      return `<div style="display:flex;align-items:center;justify-content:center;gap:6px;">
        ${renderSymbolSvg(fb.symbol, 28)} <strong>Bet ${fb.amount}</strong>
      </div>`;
    }
    return `<div style="font-size:12px;color:var(--color-text-secondary);text-align:center;">Ready to wager</div>`;
  }

  return '';
}

function getPrompt(view, myTurn, humanId) {
  if (view.phase === 'finished') return 'Match complete — see final chip counts and results.';
  if (!myTurn) {
    const actPl = view.players.find((p) => p.id === view.turnPlayerId);
    return `${actPl?.displayName || 'Opponent'} is deciding their wager...`;
  }
  const gid = view.gameId;
  if (gid === 'indian_poker') return 'Inspect opponent’s forehead card & discard counts. Fold (10-card = −10 penalty!), Call, or Raise.';
  if (gid === 'indian_holdem') return 'Combine the 2 Community Cards with opponent’s forehead card. Fold (Straight/Trips = −10 penalty!), Call, or Raise.';
  if (gid === 'double_sided_poker') {
    return view.subPhase === 'choose_side'
      ? 'Step 1: Choose Front, Back, or Both Sides (Both wins +10 bonus only if BOTH sides beat opponent!).'
      : 'Step 2: Call, Raise, or Fold into the pot.';
  }
  if (gid === 'seed_poker') {
    return view.subPhase === 'card_phase'
      ? 'Card Phase: KEEP your card (adds a new center Seed) or CHANGE it (discards face-up to Trash).'
      : 'Bet Phase: Lowest private card pairs with Highest Seed at showdown! Choose BET or FOLD.';
  }
  if (gid === 'coop_holdem') return 'Compare your 2 hole cards with the 3 center Community Cards: Fold, Call (+2), or Raise (+5).';
  if (gid === 'equation_hi_lo') return 'Declare HIGH (closest to 20), LOW (closest to 1), SWING (must win BOTH 20 & 1 to scoop!), or FOLD.';
  if (gid === 'sun_moon_star') {
    return view.firstBet
      ? `Opponent bet ${view.firstBet.amount} on ${view.firstBet.symbol.toUpperCase()}. You must bet ≥2× on a different symbol (3× payout!).`
      : 'Lead Wager: Pick Sun, Moon, or Star and bet up to half of opponent’s chips (3× payout!).';
  }
  return 'Choose your action below.';
}

export function renderPokerTableBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  let centerHtml = '';
  if (view.pot !== undefined) {
    centerHtml += `<div style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:var(--color-text-secondary);">Table Pot</div>
      <div class="tabular-nums" style="font-size:24px;font-weight:800;color:var(--color-line-1);" data-flip-id="table-pot">${view.pot} chips ${view.carryPot ? `<span style="font-size:12px;">(+${view.carryPot} tie carry)</span>` : ''}</div>`;
  }
  if (view.community) {
    centerHtml += `<div style="margin-top:10px;"><div class="hud-label">Shared Community Cards</div>
      <div style="display:flex;gap:10px;justify-content:center;">
        ${view.community.map((c, idx) => `<div data-flip-id="comm-${view.round}-${idx}" data-slide-enter>${renderPlayingCard(c, { color: 'blue', width: 54, height: 74 })}</div>`).join('')}
      </div></div>`;
  }
  if (view.seeds) {
    centerHtml += `<div style="margin-top:10px;"><div class="hud-label">Center Seed Pool (Lowest Card → Highest Seed)</div>
      <div style="display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;">
        ${view.seeds.map((c, idx) => `<div data-flip-id="seed-${view.round}-${idx}-${c}" data-slide-enter>${renderPlayingCard(c, { color: 'green', subLabel: 'SEED', width: 54, height: 74 })}</div>`).join('')}
      </div>
      ${view.trash?.length ? `<div style="margin-top:6px;font-size:11px;color:var(--color-text-secondary);">Face-Up Trash: [${view.trash.join(', ')}]</div>` : ''}
    </div>`;
  }
  if (view.gameId === 'sun_moon_star' && view.remainingPool) {
    centerHtml += `<div class="hud-label">Remaining Hidden Cups (${view.rounds - view.round + (isFinished ? 0 : 1)} left)</div>
      <div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:6px;">
        ${['sun', 'moon', 'star'].map((s) => `
          <div style="display:flex;align-items:center;gap:6px;padding:6px 10px;background:#F8FAFC;border:1.5px solid var(--color-border-crisp);border-radius:8px;">
            ${renderSymbolSvg(s, 26)}
            <span class="tabular-nums" style="font-weight:700;">${s.toUpperCase()}: ${view.remainingPool[s]}</span>
          </div>
        `).join('')}
      </div>`;
  }

  // Equation Hi-Lo Live Helper for Human
  let equationHelperHtml = '';
  if (view.gameId === 'equation_hi_lo' && view.visibleHidden?.[humanId] !== null) {
    const myCards = [view.visibleHidden[humanId], ...(view.open[humanId] || [])];
    const bestHi = bestEquationValue(myCards, ['+', '-', '*'], 20);
    const bestLo = bestEquationValue(myCards, ['+', '-', '/'], 1);
    equationHelperHtml = `
      <div class="surface-card" style="padding:8px 12px;background:var(--color-bg-primary);margin-bottom:12px;display:flex;justify-content:space-around;flex-wrap:wrap;gap:8px;font-size:12.5px;">
        <span><strong>Your Best HIGH (→20):</strong> <code>${bestHi.expr} = ${bestHi.bestVal}</code> (off by ${bestHi.dist})</span>
        <span><strong>Your Best LOW (→1):</strong> <code>${bestLo.expr} = ${bestLo.bestVal}</code> (off by ${bestLo.dist})</span>
      </div>
    `;
  }

  // Seen discard tracker for Indian Poker / Indian Hold'em
  let discardHtml = '';
  if (view.discard) {
    const maxCopies = view.gameId === 'indian_holdem' ? 4 : 2;
    const remCounts = Array(11).fill(maxCopies);
    for (const c of view.discard) if (remCounts[c] > 0) remCounts[c]--;
    discardHtml = `
      <div class="surface-card" style="padding:10px 14px;background:var(--color-bg-primary);margin-top:10px;">
        <div class="hud-label">Unseen Deck Card Tracker (1–10 remaining copies)</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${Array.from({ length: 10 }, (_, i) => i + 1).map((v) => `
            <span class="badge tabular-nums" style="opacity:${remCounts[v] === 0 ? 0.35 : 1};">
              <strong>${v}</strong>: ×${remCounts[v]}
            </span>
          `).join('')}
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Hand ${view.round}${view.totalRounds ? ' / ' + view.totalRounds : ''}${view.subPhase ? ' · ' + view.subPhase.replace('_', ' ').toUpperCase() : ''}`,
      promptText: getPrompt(view, myTurn, humanId),
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Your Stack',
      rightMetricValue: `${view.chips[humanId]} chips`,
    })}

    <!-- 2D Stadium Poker Table showing EVERY player seat -->
    <div class="poker-table-felt">
      <div class="poker-seats-grid">
        ${view.players.map((p) => {
          const pColor = TRANSIT_PALETTE[p.colorIndex % 16];
          const isTurn = !isFinished && view.turnPlayerId === p.id;
          const isFolded = Boolean(view.folded?.[p.id]) || view.seatStatus?.[p.id] === 'FOLDED';
          const betAmt = view.bets?.[p.id];
          const statusTxt = isFolded
            ? 'FOLDED'
            : view.seatStatus?.[p.id] || (p.id === humanId ? 'YOU' : isTurn ? 'ACTING...' : 'IN HAND');

          return `
            <div class="poker-seat-card ${isTurn ? 'active-seat' : ''} ${isFolded ? 'folded-seat' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                  <span class="player-avatar" style="width:26px;height:26px;font-size:11px;background:${pColor};">
                    ${p.isBot ? renderPrimitiveSvg(p.primitiveIndex, '#FFF', 12) : p.monogram}
                  </span>
                  <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.displayName}</strong>
                </div>
                <span class="badge" style="font-size:10px;">${statusTxt}</span>
              </div>

              <div style="min-height:76px;display:flex;flex-direction:column;justify-content:center;align-items:center;">
                ${renderSeatCards(view, p, humanId)}
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;border-top:1px solid var(--color-grid-line);padding-top:6px;">
                ${renderChipStack(view.chips[p.id], '')}
                ${betAmt !== undefined ? `<span class="tabular-nums" style="color:var(--color-text-secondary);">Bet: <strong>${betAmt}</strong></span>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${centerHtml ? `<div class="poker-center-pot">${centerHtml}</div>` : ''}
    </div>

    ${equationHelperHtml}

    <!-- Action Bar -->
    ${myTurn ? `
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:14px 0;">
        ${legalActions.map((act, idx) => {
          let label = act.type;
          let cls = 'btn btn-accent';
          if (act.type === 'FOLD') {
            const penNote = view.foldTenPenalty ? ` (−${view.foldTenPenalty} if 10!)` : view.penalty ? ` (−${view.penalty} if Straight+!)` : '';
            label = `Fold${penNote}`;
            cls = 'btn btn-danger';
          } else if (act.type === 'CALL') {
            label = act.amount > 0 ? `Call (+${act.amount})` : 'Check / Call';
            cls = 'btn btn-success';
          } else if (act.type === 'RAISE') {
            label = act.isAllIn ? `All-In (+${act.raiseBy || act.amount})` : `Raise +${act.raiseBy || act.amount}`;
            cls = 'btn btn-accent';
          } else if (act.type === 'SIDE') {
            label = act.side === 'both' ? 'Both Sides (2× Risk / +10 Bonus)' : `${act.side.toUpperCase()} Side`;
            cls = act.side === 'both' ? 'btn btn-primary' : 'btn btn-accent';
          } else if (act.type === 'KEEP') {
            label = 'Keep Card (+1 Center Seed)';
            cls = 'btn btn-success';
          } else if (act.type === 'CHANGE') {
            label = 'Change Card (Discard to Trash)';
            cls = 'btn';
          } else if (act.type === 'BET') {
            label = act.symbol
              ? `${renderSymbolSvg(act.symbol, 18)} Bet ${act.amount} on ${act.symbol.toUpperCase()}`
              : `Bet +${act.amount} Chips`;
            cls = 'btn btn-accent';
          } else if (act.type === 'DECLARE') {
            label = `${act.mode} (Bet ${act.bet})`;
            cls = act.mode === 'SWING' ? 'btn btn-primary' : 'btn btn-accent';
          }
          return `<button class="${cls}" data-poker-act="${idx}">${label}</button>`;
        }).join('')}
      </div>
    ` : ''}

    ${view.lastResolution ? `
      <div class="ai-trace-box" style="margin-top:8px;">
        <strong>Previous Hand (H${view.lastResolution.round}):</strong>
        ${view.lastResolution.type === 'fold'
          ? `Folded — Winner: <strong>${view.players.find((p)=>p.id===view.lastResolution.winnerId)?.displayName}</strong>${view.lastResolution.penaltyPaid ? ` (Penalty paid: <strong>${view.lastResolution.penaltyPaid} chips</strong>!)` : ''}`
          : view.lastResolution.winnerId
            ? `Showdown Winner: <strong>${view.players.find((p)=>p.id===view.lastResolution.winnerId)?.displayName}</strong> (cards: ${Object.entries(view.lastResolution.cards || {}).map(([pid, v]) => `${view.players.find((p)=>p.id===pid)?.displayName}=${v}`).join(', ')})`
            : `Tied Hand — pot carried over!`
        }
      </div>
    ` : ''}

    ${discardHtml}
    ${view.history?.length ? renderLogBox('Hand History', view.history.map((h) => typeof h === 'string' ? h : `Round ${h.round}: ${h.cup ? 'Cup revealed ' + h.cup.toUpperCase() : 'Resolved'}`)) : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-poker-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onAction(legalActions[Number(btn.dataset.pokerAct)]);
      });
    });
  }
}
