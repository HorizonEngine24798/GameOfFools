import { createBoardState } from './boardState.js';
import { renderSituationBanner, renderLegendBar, renderLogBox } from '../boardHelpers.js';
import {
  renderPlayingCard,
  renderPeekableCard,
  bindCasinoPeekInteractions,
  isMyCardsPinnedOpen,
  renderDeckShoe,
} from '../visuals.js';
import { isQuattro, quattroScore } from '../../games/quattro.js';

const getState = createBoardState(() => ({
  bnw2BidVal: 10,
  bbnwSwapIdx: null,
  bbnwDraftQueue: null,
  bbnwDraftAlloc: null,
  quattroSelHand: null,
}));

function renderRangeLamp(stages) {
  return `
    <div class="range-lamp" title="${stages} / 5 Lamp Stages lit">
      ${[1, 2, 3, 4, 5].map((i) => `<span class="lamp-bar ${i <= stages ? 'lit' : ''}"></span>`).join('')}
    </div>
  `;
}

export function renderPointAndScheduleBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. BLACK AND WHITE 2
  if (gid === 'black_and_white_2') {
    const opp = view.players.find((p) => p.id !== humanId);
    const myRem = view.points[humanId] ?? 0;
    ui.bnw2BidVal = Math.max(0, Math.min(myRem, ui.bnw2BidVal));
    const bidPreview = ctx.exampleAction?.type === 'BID_POINTS' ? ctx.exampleAction.amount : ui.bnw2BidVal;
    const bidColor = bidPreview <= 9 ? 'BLACK (0–9)' : 'WHITE (10+)';

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds} · First to 5 Wins`,
        promptText: isFinished
          ? 'Match Complete!'
          : myTurn
            ? (view.currentPlay ? `${opp.displayName} led a ${view.currentPlay.firstColor.toUpperCase()} bid! Set your counter points (0–${myRem}).` : `You lead Round ${view.round}: choose how many of your ${myRem} points to spend.`)
            : `${opp.displayName} is allocating points...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Round Score',
        rightMetricValue: `${view.wins[humanId]} : ${view.wins[opp.id]}`,
      })}

      ${renderLegendBar([
        { label: '<strong>5-Stage Lamp:</strong> 5=80–99 · 4=60–79 · 3=40–59 · 2=20–39 · 1=1–19 · 0=0 pts' },
        { label: '<strong>Announced Color:</strong> 0–9 = BLACK · 10–99 = WHITE' },
      ])}

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:14px;margin-bottom:18px;">
        <div class="surface-card" style="background:var(--color-bg-primary);">
          <div class="hud-label">${opp.displayName}'s 20-Point Range Lamp</div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;">
            ${renderRangeLamp(view.lamps[opp.id])}
            <span class="tabular-nums" style="font-size:13px;font-weight:700;">
              ${view.points[opp.id] !== null ? `${view.points[opp.id]} pts` : view.lamps[opp.id] === 0 ? '0 pts' : `~${Math.max(1, (view.lamps[opp.id] - 1) * 20)}–${Math.min(99, view.lamps[opp.id] * 20 - 1)} pts`}
            </span>
          </div>
          ${view.currentPlay?.firstPlayerId === opp.id ? `<div style="margin-top:10px;"><span class="badge">Announced: ${view.currentPlay.firstColor.toUpperCase()}</span></div>` : ''}
        </div>

        <div class="surface-card">
          <div class="hud-label">Your Remaining Budget &amp; Lamp</div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;">
            ${renderRangeLamp(view.lamps[humanId])}
            <span class="tabular-nums" style="font-size:20px;font-weight:800;">${myRem} pts</span>
          </div>
        </div>
      </div>

      ${myTurn ? `
        <div class="surface-card" style="text-align:center;">
          <div class="hud-label">Allocate Points for Round ${view.round}</div>
          <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin:12px 0;flex-wrap:wrap;">
            <button class="btn btn-sm" data-step="-10">-10</button>
            <button class="btn btn-sm" data-step="-1">-1</button>
            <div class="tile-btn ${bidPreview <= 9 ? 'tile-black' : 'tile-white'}" style="width:86px;height:72px;cursor:default;">
              <span>${bidPreview}</span>
              <span style="font-size:9px;opacity:0.8;">${bidPreview <= 9 ? 'BLACK' : 'WHITE'}</span>
            </div>
            <button class="btn btn-sm" data-step="1">+1</button>
            <button class="btn btn-sm" data-step="10">+10</button>
          </div>
          <input id="bnw2-slider" type="range" min="0" max="${myRem}" value="${bidPreview}" style="width:100%;max-width:360px;margin-bottom:12px;" />
          <div>
            <button id="btn-bnw2-confirm" class="btn btn-primary">Confirm ${bidPreview} Points (Announces ${bidColor})</button>
          </div>
        </div>
      ` : ''}

      ${view.history.length ? renderLogBox('Round History', view.history.map((h) => {
        const res = h.winnerId === humanId ? 'YOU WON' : h.winnerId ? 'OPPONENT WON' : 'TIE';
        return `R${h.round}: You spent ${h.plays[humanId].amount} (${h.plays[humanId].color}) vs Opp ${h.plays[opp.id].color.toUpperCase()}${h.plays[opp.id].amount !== null ? ` (${h.plays[opp.id].amount})` : ''} → ${res}`;
      })) : ''}
    `;

    if (myTurn) {
      container.querySelectorAll('button[data-step]').forEach((b) => {
        b.addEventListener('click', () => {
          ui.bnw2BidVal = Math.max(0, Math.min(myRem, ui.bnw2BidVal + Number(b.dataset.step)));
          renderPointAndScheduleBoard(container, view, legalActions, onAction, ctx);
        });
      });
      container.querySelector('#bnw2-slider')?.addEventListener('input', (e) => {
        ui.bnw2BidVal = Number(e.target.value);
        renderPointAndScheduleBoard(container, view, legalActions, onAction, ctx);
      });
      container.querySelector('#btn-bnw2-confirm')?.addEventListener('click', () => {
        onAction({ type: 'BID_POINTS', amount: ui.bnw2BidVal });
      });
    }
    return;
  }

  // 2. BETTING BLACK AND WHITE
  if (gid === 'betting_black_and_white') {
    const opp = view.players.find((p) => p.id !== humanId);
    if (view.subPhase === 'setup') {
      if (!ui.bbnwDraftQueue) ui.bbnwDraftQueue = view.myQueue.slice();
      if (!ui.bbnwDraftAlloc || ui.bbnwDraftAlloc.reduce((total, amount) => total + amount, 0) !== view.startingChips) {
        ui.bbnwDraftAlloc = view.myAllocs.slice();
      }

      container.innerHTML = `
        ${renderSituationBanner({
          phaseLabel: `Pre-Match Setup · Arrange 10 Tiles & ${view.startingChips} Chips`,
          promptText: myTurn
            ? `Swap any two tiles or use + / − to move chips between rounds. Keep all ${view.startingChips} chips in play and at least one on each tile.`
            : `${opp.displayName} is locking their schedule...`,
          isMyTurn: myTurn,
          isFinished: false,
          activePlayer,
          rightMetricLabel: 'Total Allocated',
          rightMetricValue: `${ui.bbnwDraftAlloc.reduce((a, b) => a + b, 0)} / ${view.startingChips}`,
        })}

        <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 88px), 1fr));gap:8px;margin-bottom:16px;">
          ${ui.bbnwDraftQueue.map((tile, idx) => {
            const isBlack = tile % 2 === 0;
            const isSel = ui.bbnwSwapIdx === idx;
            return `
              <div class="surface-card" style="padding:10px;text-align:center;border-color:${isSel ? 'var(--color-focus-ring)' : 'var(--color-border-crisp)'};">
                <div class="hud-label">Round ${idx + 1}</div>
                <button class="tile-btn ${isBlack ? 'tile-black' : 'tile-white'} ${isSel ? 'selected' : ''}"
                  style="margin:6px auto;width:54px;height:62px;" data-swap-slot="${idx}" ${myTurn ? '' : 'disabled'}>
                  ${tile}
                </button>
                <div style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:6px;">
                  <button class="btn btn-sm" style="padding:2px 7px;min-height:26px;" data-chip-sub="${idx}" ${myTurn && ui.bbnwDraftAlloc[idx] > 1 ? '' : 'disabled'}>−</button>
                  <strong class="tabular-nums" style="font-size:13px;">${ui.bbnwDraftAlloc[idx]}c</strong>
                  <button class="btn btn-sm" style="padding:2px 7px;min-height:26px;" data-chip-add="${idx}" ${myTurn ? '' : 'disabled'}>+</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        ${myTurn ? `
          <div class="action-bar">
            <button id="btn-bbnw-lock" class="btn btn-primary">Lock 10-Round Schedule &amp; Start Match</button>
          </div>
        ` : ''}
      `;

      if (myTurn) {
        container.querySelectorAll('button[data-swap-slot]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.dataset.swapSlot);
            if (ui.bbnwSwapIdx === null) ui.bbnwSwapIdx = idx;
            else {
              const tmp = ui.bbnwDraftQueue[ui.bbnwSwapIdx];
              ui.bbnwDraftQueue[ui.bbnwSwapIdx] = ui.bbnwDraftQueue[idx];
              ui.bbnwDraftQueue[idx] = tmp;
              ui.bbnwSwapIdx = null;
            }
            renderPointAndScheduleBoard(container, view, legalActions, onAction, ctx);
          });
        });
        container.querySelectorAll('button[data-chip-sub]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.dataset.chipSub);
            if (ui.bbnwDraftAlloc[idx] > 1) {
              ui.bbnwDraftAlloc[idx]--;
              ui.bbnwDraftAlloc[(idx + 1) % 10]++;
              renderPointAndScheduleBoard(container, view, legalActions, onAction, ctx);
            }
          });
        });
        container.querySelectorAll('button[data-chip-add]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.dataset.chipAdd);
            const donor = ui.bbnwDraftAlloc.findIndex((v, k) => k !== idx && v > 1);
            if (donor !== -1) {
              ui.bbnwDraftAlloc[donor]--;
              ui.bbnwDraftAlloc[idx]++;
              renderPointAndScheduleBoard(container, view, legalActions, onAction, ctx);
            }
          });
        });
        container.querySelector('#btn-bbnw-lock')?.addEventListener('click', () => {
          const q = ui.bbnwDraftQueue.slice();
          const a = ui.bbnwDraftAlloc.slice();
          ui.bbnwDraftQueue = null;
          ui.bbnwDraftAlloc = null;
          ui.bbnwSwapIdx = null;
          onAction({ type: 'LOCK_SETUP', queue: q, alloc: a });
        });
      }
      return;
    }

    ui.bbnwDraftQueue = null;
    ui.bbnwDraftAlloc = null;
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / 10`,
        promptText: isFinished
          ? 'All 10 rounds resolved!'
          : myTurn
            ? (view.autoReveal ? 'Equal bets on this slot! Click Reveal Tiles.' : `Your bet (${view.currentBets[humanId]}) < Opponent's bet (${view.currentBets[opp.id]}). Match Bet or Fold!`)
            : `Waiting for ${opp.displayName}...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Won Chips',
        rightMetricValue: `${view.wonChips[humanId]} vs ${view.wonChips[opp.id]}`,
      })}

      <div class="hud-label">${opp.displayName}'s 10-Slot Schedule</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 42px), 1fr));gap:6px;margin-bottom:14px;">
        ${view.schedule[opp.id].map((s, idx) => `
          <div style="text-align:center;padding:6px 2px;border-radius:6px;border:2px solid ${idx + 1 === view.round && !isFinished ? 'var(--color-focus-ring)' : 'var(--color-border-crisp)'};opacity:${idx + 1 < view.round ? 0.5 : 1};">
            <div class="tile-btn ${s.color === 'black' ? 'tile-black' : 'tile-white'}" style="min-width:34px;min-height:44px;font-size:15px;margin:0 auto;cursor:default;">
              ${s.tile !== null ? s.tile : '?'}
            </div>
            <div class="tabular-nums" style="font-size:11px;font-weight:700;margin-top:4px;">${s.bet}c</div>
          </div>
        `).join('')}
      </div>

      <div class="hud-label">Your 10-Slot Schedule</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 42px), 1fr));gap:6px;margin-bottom:16px;">
        ${view.schedule[humanId].map((s, idx) => `
          <div style="text-align:center;padding:6px 2px;border-radius:6px;border:2px solid ${idx + 1 === view.round && !isFinished ? 'var(--color-valid-move)' : 'var(--color-border-crisp)'};opacity:${idx + 1 < view.round ? 0.5 : 1};">
            <div class="tile-btn ${s.color === 'black' ? 'tile-black' : 'tile-white'}" style="min-width:34px;min-height:44px;font-size:15px;margin:0 auto;cursor:default;">
              ${s.tile}
            </div>
            <div class="tabular-nums" style="font-size:11px;font-weight:700;margin-top:4px;">${s.bet}c</div>
          </div>
        `).join('')}
      </div>

      ${myTurn ? `
        <div class="action-bar">
          ${legalActions.map((a, idx) => `
            <button class="btn ${a.type === 'FOLD' ? 'btn-danger' : 'btn-success'}" data-bbnw-act="${idx}">
              ${a.type === 'REVEAL' ? 'Reveal Equal-Bet Tiles' : a.type === 'MATCH_BET' ? `Match Bet (${view.currentBets[opp.id]} chips)` : 'Fold Slot'}
            </button>
          `).join('')}
        </div>
      ` : ''}
    `;

    if (myTurn) {
      container.querySelectorAll('button[data-bbnw-act]').forEach((b) => {
        b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.bbnwAct)]));
      });
    }
    return;
  }

  // 3. QUATTRO — Full Casino Card-Swap Felt Table (4 Opponent Face-Down Cards, Shoe, Pool & Peekable Hand!)
  const myHand = view.visibleHands[humanId];
  const opp = view.players.find((p) => p.id !== humanId);
  const oppHand = view.visibleHands[opp.id];
  const hasQ = isQuattro(myHand);
  const qSum = quattroScore(myHand);
  const selectedHand = ctx.exampleAction?.type === 'SWAP' ? ctx.exampleAction.handIdx : ui.quattroSelHand;

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Swap Round ${view.round} / ${view.totalRounds}`,
      promptText: isFinished
        ? 'Final Hands Revealed at Showdown!'
        : myTurn
          ? (selectedHand !== null
              ? 'Now click a Center Pool card on the felt to swap with your selected hand card!'
              : 'Hover your 4 face-down hand cards to peek, click Swap Card # below one to exchange with the Center Pool, or Keep Hand.')
          : `${opp.displayName} is considering a swap...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: isFinished ? 'Your Final Score' : 'Hand Status',
      rightMetricValue: isFinished ? (hasQ ? `${qSum} pts (QUATTRO)` : '0 pts') : 'Hover Hand to Peek',
    })}

    ${renderLegendBar([
      { label: '<strong>Quattro Goal:</strong> Hold four different colors and four different numbers to score their sum.' },
    ])}

    <div class="poker-table-felt casino-felt-arena">
      <div class="casino-dealer-bar">
        ${renderDeckShoe(28, 'UNDEALT SHOE', 'black')}
        <div style="text-align:center;">
          <div class="casino-felt-heading">${opp.displayName.toUpperCase()}’S 4-CARD HAND ${oppHand ? `(${isQuattro(oppHand) ? quattroScore(oppHand) + ' PTS' : 'NO QUATTRO — 0 PTS'})` : '(FACE-DOWN)'}</div>
          <div style="display:flex;gap:10px;justify-content:center;margin-top:6px;">
            ${oppHand
              ? oppHand.map((c) => renderPlayingCard(c.num, { color: c.color, subLabel: c.color.toUpperCase(), width: 52, height: 74 })).join('')
              : Array.from({ length: 4 }, (_, i) => `<div data-flip-id="qopp-slot-${i}">${renderPlayingCard(null, { faceDown: true, subLabel: 'OPP', width: 52, height: 74 })}</div>`).join('')}
          </div>
        </div>
        ${!isFinished ? `
          <button type="button" class="casino-rail-btn" data-toggle-pin-all-cards>
            ${isMyCardsPinnedOpen() ? 'Cover My Hand' : 'Pin My Hand Uncovered'}
          </button>
        ` : '<div></div>'}
      </div>

      <!-- Center Face-Up Swap Pool -->
      <div class="casino-center-well" style="margin:14px auto;">
        <div class="casino-felt-heading">CENTER FACE-UP SWAP POOL ${selectedHand !== null ? '— CLICK A CARD TO COMPLETE SWAP' : ''}</div>
        <div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:8px;">
          ${view.pool.map((c, pIdx) => `
            <button style="background:none;border:none;padding:0;cursor:${myTurn && selectedHand !== null ? 'pointer' : 'default'};transform:${myTurn && selectedHand !== null ? 'scale(1.04)' : 'none'};"
              data-q-pool="${pIdx}" data-flip-id="qcard-${c.color}-${c.num}">
              ${renderPlayingCard(c.num, { color: c.color, subLabel: c.color.toUpperCase(), width: 60, height: 84 })}
            </button>
          `).join('')}
        </div>
      </div>

      <!-- Your 4-Card Private Hand (Face-Down Peekable!) -->
      <div style="text-align:center;margin-top:10px;">
        <div class="casino-felt-heading">YOUR 4-CARD HAND (HOVER/CLICK TO PEEK · SELECT SLOT TO SWAP)</div>
        <div style="display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:8px;">
          ${myHand.map((c, hIdx) => `
            <div style="display:flex;flex-direction:column;align-items:center;gap:6px;" data-flip-id="qcard-${c.color}-${c.num}">
              <div style="border-radius:9px;outline:${selectedHand === hIdx ? '3px solid #F2B705' : 'none'};">
                ${isFinished || ctx.tutorial
                  ? renderPlayingCard(c.num, { color: c.color, subLabel: c.color.toUpperCase(), width: 60, height: 84 })
                  : renderPeekableCard(c.num, {
                      peekKey: `q-my-${hIdx}-${c.color}-${c.num}`,
                      color: c.color,
                      subLabel: c.color.toUpperCase(),
                      width: 60,
                      height: 84,
                    })}
              </div>
              ${myTurn ? `
                <button class="btn btn-sm ${selectedHand === hIdx ? 'btn-accent' : ''}" style="min-height:28px;padding:2px 9px;" data-q-hand="${hIdx}">
                  ${selectedHand === hIdx ? 'Selected ✓' : `Swap #${hIdx + 1}`}
                </button>
              ` : ''}
            </div>
          `).join('')}
        </div>
        ${myTurn ? `<div class="action-bar" style="margin-bottom:0;"><button id="btn-q-keep" class="btn btn-success btn-sm">Keep Current Hand</button></div>` : ''}
      </div>
    </div>
  `;

  bindCasinoPeekInteractions(container);

  if (myTurn) {
    container.querySelectorAll('button[data-q-hand]').forEach((b) => {
      b.addEventListener('click', () => {
        const idx = Number(b.dataset.qHand);
        ui.quattroSelHand = ui.quattroSelHand === idx ? null : idx;
        renderPointAndScheduleBoard(container, view, legalActions, onAction, ctx);
      });
    });
    container.querySelectorAll('button[data-q-pool]').forEach((b) => {
      b.addEventListener('click', () => {
        if (ui.quattroSelHand === null) return;
        const handIdx = ui.quattroSelHand;
        ui.quattroSelHand = null;
        onAction({ type: 'SWAP', handIdx, poolIdx: Number(b.dataset.qPool) });
      });
    });
    container.querySelector('#btn-q-keep')?.addEventListener('click', () => {
      ui.quattroSelHand = null;
      onAction({ type: 'KEEP' });
    });
  } else ui.quattroSelHand = null;
}
