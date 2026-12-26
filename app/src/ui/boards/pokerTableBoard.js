import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderPrimitiveSvg } from '../icons.js';
import {
  renderPlayingCard,
  renderPeekableCard,
  bindCasinoPeekInteractions,
  isMyCardsPinnedOpen,
  renderDeckShoe,
  renderTrashTray,
  renderSymbolSvg,
  renderChipStack,
} from '../visuals.js';
import { renderSituationBanner, renderLogBox } from '../boardHelpers.js';

function renderSeatCards(view, p, humanId) {
  const pid = p.id;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const isMine = pid === humanId;

  // 1. INDIAN POKER & INDIAN HOLD'EM: Your card is strapped to your FOREHEAD (strictly blind to you; opponent's is face-up!)
  if (gid === 'indian_poker' || gid === 'indian_holdem') {
    const c = view.visibleCards[pid];
    return `
      <div data-flip-id="card-${gid}-${view.round}-${pid}" data-deal-card>
        ${renderPlayingCard(c, {
          faceDown: c === null,
          blindForehead: isMine && !isFinished,
          subLabel: isMine && !isFinished ? 'BLIND' : 'FOREHEAD',
          color: isMine && !isFinished ? 'black' : 'red',
          width: 58,
          height: 82,
        })}
      </div>
    `;
  }

  // 2. DOUBLE-SIDED POKER: Front is PUBLIC face-up; your Back is FACE-DOWN with Hover/Click-to-Peek!
  if (gid === 'double_sided_poker') {
    const c = view.visibleCards[pid];
    const side = view.sideChoices?.[pid];
    return `
      <div style="display:flex;gap:8px;justify-content:center;align-items:center;" data-flip-id="card-dsp-${view.round}-${pid}" data-deal-card>
        ${renderPlayingCard(c.front, { subLabel: 'FRONT', color: 'blue', width: 52, height: 74 })}
        ${isMine && !isFinished
          ? renderPeekableCard(c.back, {
              peekKey: `dsp-${view.round}-${pid}-back`,
              subLabel: 'BACK',
              color: 'red',
              backColor: 'red',
              width: 52,
              height: 74,
            })
          : renderPlayingCard(c.back, { faceDown: c.back === null, subLabel: 'BACK', color: 'red', width: 52, height: 74 })}
      </div>
      ${side ? `<div style="text-align:center;margin-top:3px;"><span class="badge casino-seat-wager-pill">Side: ${side.toUpperCase()}</span></div>` : ''}
    `;
  }

  // 3. SEED POKER: Your private hole card sits FACE-DOWN on felt (hover/click to peek); opponents stay locked face-down!
  if (gid === 'seed_poker') {
    const c = view.visibleCards[pid];
    return `
      <div style="display:flex;justify-content:center;" data-flip-id="card-seed-${view.round}-${pid}" data-deal-card>
        ${isMine && !isFinished
          ? renderPeekableCard(c, {
              peekKey: `seed-${view.round}-${pid}`,
              subLabel: 'HOLE',
              color: 'blue',
              width: 56,
              height: 78,
            })
          : renderPlayingCard(c, { faceDown: c === null, subLabel: isFinished ? 'REVEAL' : 'HOLE', color: 'blue', width: 56, height: 78 })}
      </div>
    `;
  }

  // 4. COOP HOLD'EM: 2 Hole Cards (face-down with Hover/Click-to-Peek for you; face-down backs for opponents!)
  if (gid === 'coop_holdem') {
    const hole = view.visibleHole[pid];
    return `
      <div style="display:flex;gap:6px;justify-content:center;" data-flip-id="card-ch-${view.round}-${pid}" data-deal-card>
        ${hole
          ? hole.map((v, idx) =>
              isMine && !isFinished
                ? renderPeekableCard(v, {
                    peekKey: `ch-${view.round}-${pid}-${idx}`,
                    subLabel: `HOLE ${idx + 1}`,
                    color: idx === 0 ? 'red' : 'blue',
                    width: 50,
                    height: 72,
                  })
                : renderPlayingCard(v, { color: idx === 0 ? 'red' : 'blue', width: 50, height: 72 })
            ).join('')
          : `${renderPlayingCard(null, { faceDown: true, width: 50, height: 72 })}${renderPlayingCard(null, { faceDown: true, width: 50, height: 72 })}`}
      </div>
    `;
  }

  // 5. EQUATION HI-LO: 1 Face-Down Peekable HIDDEN card + 3 Face-Up OPEN cards!
  if (gid === 'equation_hi_lo') {
    const hid = view.visibleHidden[pid];
    const opn = view.open[pid] || [];
    return `
      <div style="display:flex;gap:5px;justify-content:center;flex-wrap:wrap;" data-flip-id="card-ehl-${view.round}-${pid}" data-deal-card>
        ${isMine && !isFinished
          ? renderPeekableCard(hid, {
              peekKey: `ehl-${view.round}-${pid}-hid`,
              subLabel: 'HIDDEN',
              color: 'red',
              backColor: 'black',
              width: 46,
              height: 66,
            })
          : renderPlayingCard(hid, { faceDown: hid === null, subLabel: 'HIDDEN', color: 'red', width: 46, height: 66 })}
        ${opn.map((v) => renderPlayingCard(v, { subLabel: 'OPEN', color: 'blue', width: 46, height: 66 })).join('')}
      </div>
    `;
  }

  // 6. SUN, MOON, AND STAR: Wager token on felt
  if (gid === 'sun_moon_star') {
    const fb = view.firstBet;
    if (fb && fb.playerId === pid) {
      return `<div class="casino-bet-plaque">
        ${renderSymbolSvg(fb.symbol, 28)} <strong>Wager ${fb.amount}</strong>
      </div>`;
    }
    return `<div style="font-size:11.5px;color:rgba(255,255,255,0.72);text-align:center;">Awaiting wager</div>`;
  }

  return '';
}

function getPrompt(view, myTurn) {
  if (view.phase === 'finished') return 'Match complete — final chip stacks & showdown hands revealed.';
  if (!myTurn) {
    const actPl = view.players.find((p) => p.id === view.turnPlayerId);
    return `${actPl?.displayName || 'Opponent'} is deciding their wager...`;
  }
  const gid = view.gameId;
  if (gid === 'indian_poker') return 'Inspect opponent’s forehead card (your own card is blind on your forehead!). Fold (10 = −10 penalty!), Call, or Raise.';
  if (gid === 'indian_holdem') return 'Combine the 2 Community Cards with opponent’s forehead card. Fold (Straight/Trips = −10 penalty!), Call, or Raise.';
  if (gid === 'double_sided_poker') {
    return view.subPhase === 'choose_side'
      ? 'Hover/Click your BACK card to peek, then choose Front, Back, or Both Sides (+10 bonus if BOTH beat opponent!).'
      : 'Betting Round: Call, Raise, or Fold into the center pot.';
  }
  if (gid === 'seed_poker') {
    return view.subPhase === 'card_phase'
      ? 'Hover/Click your private card to peek: KEEP (+1 center Seed) or CHANGE (throws old card face-up into Trash!).'
      : 'Bet Phase: Lowest private card pairs with Highest center Seed at showdown! Choose BET or FOLD.';
  }
  if (gid === 'coop_holdem') return 'Hover/Click your 2 face-down hole cards to peek against the 3 Community Cards: Fold, Call (+2), or Raise (+5).';
  if (gid === 'equation_hi_lo') return 'Hover/Click your face-down HIDDEN card to peek, combine mentally with your 3 OPEN cards (+ − × ÷), and declare HIGH (→20), LOW (→1), SWING (both!), or FOLD.';
  if (gid === 'sun_moon_star') {
    return view.firstBet
      ? `Opponent wagered ${view.firstBet.amount} on ${view.firstBet.symbol.toUpperCase()}. Bet ≥2× on a different symbol (3× payout!).`
      : 'Lead Wager: Pick Sun, Moon, or Star and bet up to half of opponent’s stack (3× payout!).';
  }
  return 'Choose your action below.';
}

function computeShoeAndTrash(view) {
  const gid = view.gameId;
  if (gid === 'indian_poker' || gid === 'indian_holdem') {
    const tot = gid === 'indian_holdem' ? 40 : 20;
    const rem = view.deckRemaining ?? Math.max(0, tot - (view.discard?.length || 0) - 2);
    return {
      shoeCount: rem,
      shoeLabel: `${tot}-CARD SHOE`,
      trashCards: [],
      trashCount: view.discard?.length || 0,
      trashFaceUp: false,
      trashLabel: 'MUCK PILE',
    };
  }
  if (gid === 'seed_poker') {
    const rem = view.deckRemaining ?? Math.max(0, 15 - view.players.length - (view.seeds?.length || 0) - (view.trash?.length || 0));
    return {
      shoeCount: rem,
      shoeLabel: '15-CARD SHOE',
      trashCards: view.trash || [],
      trashCount: (view.trash || []).length,
      trashFaceUp: true,
      trashLabel: 'FACE-UP TRASH',
    };
  }
  if (gid === 'double_sided_poker') {
    return {
      shoeCount: view.deckRemaining ?? Math.max(0, 50 - view.round * 2),
      shoeLabel: '2-SIDED SHOE',
      trashCards: [],
      trashCount: view.muckCount ?? Math.max(0, (view.round - 1) * 2),
      trashFaceUp: false,
      trashLabel: 'MUCK PILE',
    };
  }
  if (gid === 'coop_holdem') {
    const dealtThisHand = view.players.length * 2 + 3;
    const foldedCnt = Object.values(view.folded || {}).filter(Boolean).length * 2;
    return {
      shoeCount: Math.max(0, 26 - dealtThisHand),
      shoeLabel: 'HOLD’EM SHOE',
      trashCards: [],
      trashCount: foldedCnt + (view.round - 1) * 2,
      trashFaceUp: false,
      trashLabel: 'MUCK PILE',
    };
  }
  if (gid === 'equation_hi_lo') {
    const dealt = view.players.length * 4;
    const foldedCnt = Object.values(view.seatStatus || {}).filter((s) => s === 'FOLDED').length * 4;
    return {
      shoeCount: Math.max(0, 44 - dealt),
      shoeLabel: 'NUMBER SHOE',
      trashCards: [],
      trashCount: foldedCnt,
      trashFaceUp: false,
      trashLabel: 'MUCK PILE',
    };
  }
  return null;
}

export function renderPokerTableBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const hasPeekableOwnCards = ['double_sided_poker', 'seed_poker', 'coop_holdem', 'equation_hi_lo'].includes(gid);
  const shoeTrash = computeShoeAndTrash(view);

  let centerHtml = '';
  if (view.pot !== undefined) {
    centerHtml += `
      <div class="casino-pot-Readout">
        <span class="casino-pot-label">CENTER POT</span>
        <div class="tabular-nums casino-pot-amount" data-flip-id="table-pot">
          ${renderChipStack(view.pot, 'chips')}
          ${view.carryPot ? `<span class="badge" style="background:#FFF8E1;border-color:#F2B705;color:#26292B;">+${view.carryPot} Carry</span>` : ''}
        </div>
      </div>
    `;
  }
  if (view.community) {
    centerHtml += `
      <div style="margin-top:10px;">
        <div class="casino-felt-heading">SHARED COMMUNITY CARDS</div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          ${view.community.map((c, idx) => `<div data-flip-id="comm-${view.round}-${idx}" data-deal-card>${renderPlayingCard(c, { color: 'blue', subLabel: 'BOARD', width: 54, height: 76 })}</div>`).join('')}
        </div>
      </div>
    `;
  }
  if (view.seeds) {
    centerHtml += `
      <div style="margin-top:10px;">
        <div class="casino-felt-heading">CENTER SEED POOL (Lowest Hole → Highest Seed)</div>
        <div style="display:flex;gap:10px;justify-content:center;align-items:center;flex-wrap:wrap;">
          ${view.seeds.map((c) => `<div data-flip-id="seed-card-${view.round}-${c}" data-deal-card>${renderPlayingCard(c, { color: 'green', subLabel: 'SEED', width: 54, height: 76 })}</div>`).join('')}
        </div>
      </div>
    `;
  }
  if (gid === 'sun_moon_star') {
    const initPool = view.initialPool || view.remainingPool || { sun: 3, moon: 3, star: 2 };
    const cupsLeft = Math.max(0, view.rounds - view.round + (isFinished ? 0 : 1));
    centerHtml += `
      <div class="casino-felt-heading">8 VELVET CUPS (${cupsLeft} Unopened · Initial Setup Counts Shown Below)</div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:8px 0 10px 0;">
        ${Array.from({ length: view.rounds }, (_, idx) => {
          const opened = idx < view.round - 1 || isFinished;
          const activeCup = idx === view.round - 1 && !isFinished;
          return `
            <div class="casino-velvet-cup ${opened ? 'cup-opened' : ''} ${activeCup ? 'cup-active' : ''}" title="Cup #${idx + 1}">
              <span>${opened ? '✓' : activeCup ? '?' : idx + 1}</span>
            </div>
          `;
        }).join('')}
      </div>
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        ${['sun', 'moon', 'star'].map((s) => `
          <div style="display:flex;align-items:center;gap:6px;padding:4px 10px;background:rgba(255,255,255,0.92);border-radius:999px;color:#26292B;font-size:11.5px;font-weight:700;">
            ${renderSymbolSvg(s, 20)}
            <span class="tabular-nums">Start ${s.toUpperCase()}: ×${initPool[s]}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  const lastCupEntry = gid === 'sun_moon_star' && view.history?.length ? view.history[view.history.length - 1] : null;

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Hand ${view.round}${view.totalRounds ? ' / ' + view.totalRounds : ''}${view.subPhase ? ' · ' + view.subPhase.replace('_', ' ').toUpperCase() : ''}`,
      promptText: getPrompt(view, myTurn),
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Your Stack',
      rightMetricValue: `${view.chips[humanId]} chips`,
    })}

    <!-- Full Casino Felt Stadium Table -->
    <div class="poker-table-felt casino-felt-arena">
      <!-- Top Dealer Rail: Deck Shoe · Table Rule Plaque · Trash/Muck Tray -->
      <div class="casino-dealer-bar">
        ${shoeTrash ? renderDeckShoe(shoeTrash.shoeCount, shoeTrash.shoeLabel) : '<div></div>'}

        <div class="casino-table-plaque">
          <div class="casino-plaque-title">${gid.replace(/_/g, ' ').toUpperCase()} · CASINO TABLE</div>
          ${hasPeekableOwnCards && !isFinished ? `
            <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-top:4px;flex-wrap:wrap;">
              <span style="font-size:11px;opacity:0.85;">Your private cards face down — hover or click to peek</span>
              <button type="button" class="casino-rail-btn" data-toggle-pin-all-cards>
                ${isMyCardsPinnedOpen() ? 'Cover My Cards (Face-Down)' : 'Pin My Cards Uncovered'}
              </button>
            </div>
          ` : gid === 'indian_poker' || gid === 'indian_holdem' ? `
            <div style="font-size:11px;opacity:0.85;margin-top:2px;">Forehead Rules: Rivals’ cards face UP · Your own card is BLIND · Count mucked hands from memory</div>
          ` : ''}
        </div>

        ${shoeTrash ? renderTrashTray({
          cards: shoeTrash.trashCards,
          faceUp: shoeTrash.trashFaceUp,
          totalCount: shoeTrash.trashCount,
          label: shoeTrash.trashLabel,
          flipPrefix: `trash-${gid}-${view.round}`,
        }) : '<div></div>'}
      </div>

      <!-- Center Felt Betting Line: Pot & Community / Seed Cards -->
      ${centerHtml ? `<div class="poker-center-pot casino-center-well">${centerHtml}</div>` : ''}

      <!-- Player Seats Around the Felt -->
      <div class="poker-seats-grid">
        ${view.players.map((p) => {
          const pColor = TRANSIT_PALETTE[p.colorIndex % 16];
          const isTurn = !isFinished && view.turnPlayerId === p.id;
          const isFolded = Boolean(view.folded?.[p.id]) || view.seatStatus?.[p.id] === 'FOLDED';
          const isMe = p.id === humanId;
          const betAmt = view.bets?.[p.id];
          const statusTxt = isFolded
            ? 'FOLDED'
            : view.seatStatus?.[p.id] || (isMe ? 'YOUR SEAT' : isTurn ? 'ACTING...' : 'IN HAND');

          return `
            <div class="poker-seat-card casino-seat-mat ${isTurn ? 'active-seat' : ''} ${isFolded ? 'folded-seat' : ''} ${isMe ? 'human-seat' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <div style="display:flex;align-items:center;gap:7px;min-width:0;">
                  <span class="player-avatar" style="width:26px;height:26px;font-size:11px;background:${pColor};border:1.5px solid rgba(255,255,255,0.85);">
                    ${p.isBot ? renderPrimitiveSvg(p.primitiveIndex, '#FFF', 12) : p.monogram}
                  </span>
                  <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${p.displayName}</strong>
                </div>
                <span class="badge" style="font-size:9.5px;">${statusTxt}</span>
              </div>

              <div style="min-height:84px;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:4px 0;">
                ${renderSeatCards(view, p, humanId)}
              </div>

              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;border-top:1px solid rgba(255,255,255,0.16);padding-top:6px;">
                ${renderChipStack(view.chips[p.id], '')}
                ${betAmt !== undefined ? `<span class="tabular-nums casino-bet-tag">In Pot: <strong>${betAmt}</strong></span>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Action Bar -->
    ${myTurn ? `
      <div class="action-bar">
        ${legalActions.map((act, idx) => {
          let label = act.type;
          let cls = 'btn btn-accent';
          if (act.type === 'FOLD') {
            const penNote = view.foldTenPenalty ? ` (−${view.foldTenPenalty} if 10!)` : view.penalty ? ` (−${view.penalty} if Straight+!)` : '';
            label = `Fold & Muck${penNote}`;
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
            label = 'Change Card (Throw to Trash)';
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
      <div class="info-callout" style="margin-top:8px;">
        <strong>Previous Hand (H${view.lastResolution.round}):</strong>
        ${view.lastResolution.type === 'fold'
          ? `Hand folded into Muck — Pot won by <strong>${view.players.find((p) => p.id === view.lastResolution.winnerId)?.displayName}</strong>${view.lastResolution.penaltyPaid ? ` (<span style="color:var(--color-error);font-weight:700;">Penalty revealed &amp; paid: ${view.lastResolution.penaltyPaid} chips!</span>)` : ' (cards mucked unseen)'}`
          : view.lastResolution.winnerId
            ? `Showdown Winner: <strong>${view.players.find((p) => p.id === view.lastResolution.winnerId)?.displayName}</strong> (${Object.entries(view.lastResolution.cards || {}).map(([pid, v]) => `${view.players.find((p) => p.id === pid)?.displayName}: [${v}]`).join(' · ')})`
            : `Tied Showdown — pot carried over!`
        }
      </div>
    ` : ''}

    ${lastCupEntry && typeof lastCupEntry === 'object' ? `
      <div class="info-callout" style="margin-top:8px;">
        <strong>Last Lifted Cup (#${lastCupEntry.round}):</strong> Revealed <strong>${String(lastCupEntry.cup || '').toUpperCase()}</strong>!
      </div>
    ` : ''}

    ${gid !== 'indian_poker' && gid !== 'indian_holdem' && gid !== 'sun_moon_star' && view.history?.length
      ? renderLogBox('Table Log', view.history.slice(-4).map((h) => typeof h === 'string' ? h : `Hand ${h.round}: Resolved`))
      : ''}
  `;

  bindCasinoPeekInteractions(container);

  if (myTurn) {
    container.querySelectorAll('button[data-poker-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onAction(legalActions[Number(btn.dataset.pokerAct)]);
      });
    });
  }
}
