import { renderSituationBanner, renderLogBox } from '../boardHelpers.js';
import { renderPlayingCard, renderChipStack } from '../visuals.js';
import { computeMinusAuctionScore } from '../../games/minusAuction.js';
import { isQuattro, quattroScore } from '../../games/quattro.js';
import { bestEquationValue } from '../../core/mathEval.js';

let bnw2BidVal = 10;
let bbnwSwapIdx = null;
let bbnwDraftQueue = null;
let bbnwDraftAlloc = null;
let quattroSelHand = null;

function renderRangeLamp(stages) {
  return `
    <div class="range-lamp" title="${stages} / 5 Lamp Stages lit">
      ${[1, 2, 3, 4, 5].map((i) => `<span class="lamp-bar ${i <= stages ? 'lit' : ''}"></span>`).join('')}
    </div>
  `;
}

function groupConsecutiveRuns(cubes) {
  const sorted = cubes.slice().sort((a, b) => a - b);
  const runs = [];
  for (const c of sorted) {
    const last = runs[runs.length - 1];
    if (last && c === last[last.length - 1] + 1) last.push(c);
    else runs.push([c]);
  }
  return runs;
}

export function renderAuctionAndTileBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. BLACK AND WHITE 2
  if (gid === 'black_and_white_2') {
    const opp = view.players.find((p) => p.id !== humanId);
    const myRem = view.points[humanId] ?? 0;
    bnw2BidVal = Math.max(0, Math.min(myRem, bnw2BidVal));
    const bidColor = bnw2BidVal <= 9 ? 'BLACK (0–9)' : 'WHITE (10+)';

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

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px;">
        <div class="surface-card" style="background:var(--color-bg-primary);">
          <div class="hud-label">${opp.displayName}'s 20-Point Range Lamp</div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;">
            ${renderRangeLamp(view.lamps[opp.id])}
            <span class="tabular-nums" style="font-size:13px;font-weight:700;">
              ${view.points[opp.id] !== null ? `${view.points[opp.id]} pts` : view.lamps[opp.id] === 0 ? '0 pts' : `~${(view.lamps[opp.id] - 1) * 20}–${Math.min(99, view.lamps[opp.id] * 20 - 1)} pts`}
            </span>
          </div>
          ${view.currentPlay?.firstPlayerId === opp.id ? `<div style="margin-top:10px;"><span class="badge">Announced: ${view.currentPlay.firstColor.toUpperCase()}</span></div>` : ''}
        </div>

        <div class="surface-card">
          <div class="hud-label">Your Remaining Budget & Lamp</div>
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
            <div class="tile-btn ${bnw2BidVal <= 9 ? 'tile-black' : 'tile-white'}" style="width:86px;height:72px;cursor:default;">
              <span>${bnw2BidVal}</span>
              <span style="font-size:9px;opacity:0.8;">${bnw2BidVal <= 9 ? 'BLACK' : 'WHITE'}</span>
            </div>
            <button class="btn btn-sm" data-step="1">+1</button>
            <button class="btn btn-sm" data-step="10">+10</button>
          </div>
          <input id="bnw2-slider" type="range" min="0" max="${myRem}" value="${bnw2BidVal}" style="width:100%;max-width:360px;margin-bottom:12px;" />
          <div>
            <button id="btn-bnw2-confirm" class="btn btn-primary">Confirm ${bnw2BidVal} Points (Announces ${bidColor})</button>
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
          bnw2BidVal = Math.max(0, Math.min(myRem, bnw2BidVal + Number(b.dataset.step)));
          renderAuctionAndTileBoard(container, view, legalActions, onAction, ctx);
        });
      });
      container.querySelector('#bnw2-slider')?.addEventListener('input', (e) => {
        bnw2BidVal = Number(e.target.value);
        renderAuctionAndTileBoard(container, view, legalActions, onAction, ctx);
      });
      container.querySelector('#btn-bnw2-confirm')?.addEventListener('click', () => {
        onAction({ type: 'BID_POINTS', amount: bnw2BidVal });
      });
    }
    return;
  }

  // 2. BETTING BLACK AND WHITE
  if (gid === 'betting_black_and_white') {
    const opp = view.players.find((p) => p.id !== humanId);
    if (view.subPhase === 'setup') {
      if (!bbnwDraftQueue) bbnwDraftQueue = view.myQueue.slice();
      if (!bbnwDraftAlloc) bbnwDraftAlloc = view.myAllocs.slice();

      container.innerHTML = `
        ${renderSituationBanner({
          phaseLabel: 'Pre-Match Setup · Arrange 10 Tiles & 30 Chips',
          promptText: myTurn
            ? 'Click any two tiles to swap their round order, or click + / − to shift chips between rounds (total must stay 30, ≥1/tile).'
            : `${opp.displayName} is locking their schedule...`,
          isMyTurn: myTurn,
          isFinished: false,
          activePlayer,
          rightMetricLabel: 'Total Allocated',
          rightMetricValue: `${bbnwDraftAlloc.reduce((a, b) => a + b, 0)} / ${view.startingChips}`,
        })}

        <div style="display:grid;grid-template-columns:repeat(5, 1fr);gap:10px;margin-bottom:16px;">
          ${bbnwDraftQueue.map((tile, idx) => {
            const isBlack = tile % 2 === 0;
            const isSel = bbnwSwapIdx === idx;
            return `
              <div class="surface-card" style="padding:10px;text-align:center;border-color:${isSel ? 'var(--color-focus-ring)' : 'var(--color-border-crisp)'};">
                <div class="hud-label">Round ${idx + 1}</div>
                <button class="tile-btn ${isBlack ? 'tile-black' : 'tile-white'} ${isSel ? 'selected' : ''}"
                  style="margin:6px auto;width:54px;height:62px;" data-swap-slot="${idx}" ${myTurn ? '' : 'disabled'}>
                  ${tile}
                </button>
                <div style="display:flex;align-items:center;justify-content:center;gap:6px;margin-top:6px;">
                  <button class="btn btn-sm" style="padding:2px 7px;min-height:26px;" data-chip-sub="${idx}" ${myTurn && bbnwDraftAlloc[idx] > 1 ? '' : 'disabled'}>−</button>
                  <strong class="tabular-nums" style="font-size:13px;">${bbnwDraftAlloc[idx]}c</strong>
                  <button class="btn btn-sm" style="padding:2px 7px;min-height:26px;" data-chip-add="${idx}" ${myTurn ? '' : 'disabled'}>+</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        ${myTurn ? `
          <div style="display:flex;justify-content:center;gap:10px;">
            <button id="btn-bbnw-lock" class="btn btn-primary">Lock 10-Round Schedule & Start Match</button>
          </div>
        ` : ''}
      `;

      if (myTurn) {
        container.querySelectorAll('button[data-swap-slot]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.dataset.swapSlot);
            if (bbnwSwapIdx === null) bbnwSwapIdx = idx;
            else {
              const tmp = bbnwDraftQueue[bbnwSwapIdx];
              bbnwDraftQueue[bbnwSwapIdx] = bbnwDraftQueue[idx];
              bbnwDraftQueue[idx] = tmp;
              bbnwSwapIdx = null;
            }
            renderAuctionAndTileBoard(container, view, legalActions, onAction, ctx);
          });
        });
        container.querySelectorAll('button[data-chip-sub]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.dataset.chipSub);
            if (bbnwDraftAlloc[idx] > 1) {
              bbnwDraftAlloc[idx]--;
              bbnwDraftAlloc[(idx + 1) % 10]++;
              renderAuctionAndTileBoard(container, view, legalActions, onAction, ctx);
            }
          });
        });
        container.querySelectorAll('button[data-chip-add]').forEach((b) => {
          b.addEventListener('click', () => {
            const idx = Number(b.dataset.chipAdd);
            const donor = bbnwDraftAlloc.findIndex((v, k) => k !== idx && v > 1);
            if (donor !== -1) {
              bbnwDraftAlloc[donor]--;
              bbnwDraftAlloc[idx]++;
              renderAuctionAndTileBoard(container, view, legalActions, onAction, ctx);
            }
          });
        });
        container.querySelector('#btn-bbnw-lock')?.addEventListener('click', () => {
          const q = bbnwDraftQueue.slice();
          const a = bbnwDraftAlloc.slice();
          bbnwDraftQueue = null;
          bbnwDraftAlloc = null;
          bbnwSwapIdx = null;
          onAction({ type: 'LOCK_SETUP', queue: q, alloc: a });
        });
      }
      return;
    }

    // Match subPhase: show both 10-slot tracks!
    bbnwDraftQueue = null;
    bbnwDraftAlloc = null;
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
      <div style="display:grid;grid-template-columns:repeat(10, 1fr);gap:6px;margin-bottom:14px;">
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
      <div style="display:grid;grid-template-columns:repeat(10, 1fr);gap:6px;margin-bottom:16px;">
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
        <div style="display:flex;gap:10px;justify-content:center;">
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

  // 3. QUATTRO (Direct Card Click Swap!)
  if (gid === 'quattro') {
    const myHand = view.visibleHands[humanId];
    const opp = view.players.find((p) => p.id !== humanId);
    const oppHand = view.visibleHands[opp.id];
    const hasQ = isQuattro(myHand);
    const qSum = quattroScore(myHand);

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds}`,
        promptText: isFinished
          ? 'Final Hands Revealed!'
          : myTurn
            ? (quattroSelHand !== null ? 'Now click a Center Pool card to swap with your selected hand card!' : 'Click one of Your Hand cards to swap with the Center Pool, or click Keep Hand.')
            : `${opp.displayName} is choosing a swap...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: hasQ ? 'QUATTRO ACTIVE!' : 'Missing Colors',
        rightMetricValue: hasQ ? `${qSum} pts` : '0 pts (Need 4 Colors)',
      })}

      ${oppHand ? `
        <div style="margin-bottom:14px;text-align:center;">
          <div class="hud-label">${opp.displayName}'s Final Hand (${isQuattro(oppHand) ? quattroScore(oppHand) + ' pts' : 'No Quattro'})</div>
          <div style="display:flex;gap:10px;justify-content:center;">
            ${oppHand.map((c) => renderPlayingCard(c.num, { color: c.color, subLabel: c.color.toUpperCase() })).join('')}
          </div>
        </div>
      ` : ''}

      <div class="surface-card" style="background:var(--color-bg-primary);text-align:center;margin-bottom:16px;">
        <div class="hud-label">Center Pool (Click after selecting a hand card)</div>
        <div style="display:flex;gap:12px;justify-content:center;margin-top:8px;">
          ${view.pool.map((c, pIdx) => `
            <button style="background:none;border:none;padding:0;cursor:${myTurn && quattroSelHand !== null ? 'pointer' : 'default'};"
              data-q-pool="${pIdx}" data-flip-id="qpool-${c.color}-${c.num}">
              ${renderPlayingCard(c.num, { color: c.color, subLabel: c.color.toUpperCase() })}
            </button>
          `).join('')}
        </div>
      </div>

      <div style="text-align:center;">
        <div class="hud-label">Your 4-Card Hand (Need Red + Blue + Green + Yellow)</div>
        <div style="display:flex;gap:12px;justify-content:center;margin-top:8px;">
          ${myHand.map((c, hIdx) => `
            <button style="background:none;border:none;padding:0;cursor:${myTurn ? 'pointer' : 'default'};outline:${quattroSelHand === hIdx ? '3px solid var(--color-focus-ring)' : 'none'};border-radius:8px;"
              data-q-hand="${hIdx}" data-flip-id="qhand-${c.color}-${c.num}">
              ${renderPlayingCard(c.num, { color: c.color, subLabel: c.color.toUpperCase() })}
            </button>
          `).join('')}
        </div>
        ${myTurn ? `<div style="margin-top:14px;"><button id="btn-q-keep" class="btn btn-success">Keep Current Hand</button></div>` : ''}
      </div>
    `;

    if (myTurn) {
      container.querySelectorAll('button[data-q-hand]').forEach((b) => {
        b.addEventListener('click', () => {
          const idx = Number(b.dataset.qHand);
          quattroSelHand = quattroSelHand === idx ? null : idx;
          renderAuctionAndTileBoard(container, view, legalActions, onAction, ctx);
        });
      });
      container.querySelectorAll('button[data-q-pool]').forEach((b) => {
        b.addEventListener('click', () => {
          if (quattroSelHand === null) return;
          const handIdx = quattroSelHand;
          quattroSelHand = null;
          onAction({ type: 'SWAP', handIdx, poolIdx: Number(b.dataset.qPool) });
        });
      });
      container.querySelector('#btn-q-keep')?.addEventListener('click', () => {
        quattroSelHand = null;
        onAction({ type: 'KEEP' });
      });
    } else quattroSelHand = null;
    return;
  }

  // 4. MINUS AUCTION (Visual Consecutive Run Chains!)
  if (gid === 'minus_auction') {
    const canPass = legalActions.some((a) => a.type === 'PASS');
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Deck Remaining: ${view.deckRemaining} Cubes (1 Secretly Removed)`,
        promptText: isFinished
          ? `Auction Complete! Hidden removed cube was [${view.removed?.map((c) => '-' + c).join(', ')}].`
          : myTurn
            ? `Current Cube is −${view.currentCube} with +${view.chipsOnCube} chips on it. Take it or pay 1 chip to Pass!`
            : `${activePlayer?.displayName} is deciding whether to Take −${view.currentCube} or Pass...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Private Chips',
        rightMetricValue: `${view.chips[humanId]} chips`,
      })}

      ${!isFinished ? `
        <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);margin-bottom:18px;">
          <div class="hud-label">Center Auction Podium</div>
          <div style="display:flex;justify-content:center;align-items:center;gap:20px;margin:10px 0;">
            <div class="tile-btn tile-black" style="width:84px;height:84px;font-size:30px;cursor:default;" data-flip-id="ma-cube-${view.currentCube}" data-slide-enter>
              −${view.currentCube}
            </div>
            <div style="text-align:left;">
              <div class="hud-label">Stacked Chips</div>
              <div class="tabular-nums" style="font-size:28px;font-weight:800;color:var(--color-valid-move);">+${view.chipsOnCube}</div>
            </div>
          </div>
          ${myTurn ? `
            <div style="display:flex;gap:10px;justify-content:center;margin-top:12px;">
              <button id="btn-ma-take" class="btn btn-primary">Take −${view.currentCube} (+${view.chipsOnCube} chips)</button>
              <button id="btn-ma-pass" class="btn btn-accent" ${canPass ? '' : 'disabled'}>Pass (−1 chip)</button>
            </div>
          ` : ''}
        </div>
      ` : ''}

      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(220px, 1fr));gap:10px;">
        ${view.players.map((p) => {
          const runs = groupConsecutiveRuns(view.cubes[p.id]);
          const chips = view.chips[p.id];
          const score = chips !== null ? computeMinusAuctionScore(view.cubes[p.id], chips) : computeMinusAuctionScore(view.cubes[p.id], 0);
          return `
            <div class="surface-card" style="padding:12px;border-color:${p.id === view.turnPlayerId ? 'var(--color-stroke-default)' : 'var(--color-border-crisp)'};">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:13px;">${p.displayName}</strong>
                <span class="tabular-nums" style="font-size:12px;">
                  ${chips !== null ? `Total: <strong>${score}</strong> (${chips}c)` : `Cubes: <strong>${score}</strong> (+?c)`}
                </span>
              </div>
              <div style="min-height:28px;display:flex;flex-wrap:wrap;gap:4px;">
                ${runs.length === 0 ? '<span style="font-size:12px;color:var(--color-text-secondary);">No cubes</span>' : runs.map((run) => `
                  <span class="cube-run-group">
                    ${run.map((v, idx) => `<span class="cube-run-item ${idx > 0 ? 'shielded' : ''}" data-flip-id="ma-cube-${v}">−${v}</span>`).join('')}
                  </span>
                `).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    if (myTurn) {
      container.querySelector('#btn-ma-take')?.addEventListener('click', () => onAction({ type: 'TAKE' }));
      container.querySelector('#btn-ma-pass')?.addEventListener('click', () => onAction({ type: 'PASS' }));
    }
    return;
  }

  // 5. CHAIN AUCTION, EXPRESSION AUCTION, HOW MUCH?, FORMULA GAME
  const target = view.target || view.targetValue || 10;
  const myEq = view.nums?.[humanId] ? bestEquationValue(view.nums[humanId], view.ops?.[humanId] || ['+'], target) : null;

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: view.lotIdx !== undefined ? `Lot ${Math.min(view.lotIdx + 1, view.totalLots)} / ${view.totalLots}` : `Round ${view.round} / ${view.totalRounds}`,
      promptText: isFinished
        ? 'Competition Complete!'
        : myTurn
          ? (gid === 'how_much' ? `Evaluator hint range is $${view.hintRange[0]}–$${view.hintRange[1]}. Bid high without going over!` : gid === 'formula_game' ? `Build an equation hitting ${target}. Draw a Number/Operator or claim a free Discard!` : `Place your bid for the current lot (Target = ${target})!`)
          : `Waiting for ${activePlayer?.displayName}...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: myEq ? `Best Eq (→${target})` : 'Your Score',
      rightMetricValue: myEq ? `${myEq.expr} = ${myEq.bestVal}` : `${view.scores[humanId]}`,
    })}

    ${view.currentLot ? `
      <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);margin-bottom:14px;">
        <div class="hud-label">Current Lot Up For Bid</div>
        <div style="display:flex;justify-content:center;margin:8px 0;">
          ${renderPlayingCard(view.currentLot.val, { color: view.currentLot.kind === 'op' ? 'red' : 'blue', subLabel: view.currentLot.kind.toUpperCase() })}
        </div>
      </div>
    ` : ''}

    ${gid === 'how_much' && !isFinished ? `
      <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);margin-bottom:14px;">
        <div class="hud-label">Estimated Evaluator Threshold Window</div>
        <div class="tabular-nums" style="font-size:26px;font-weight:800;color:var(--color-line-1);">$${view.hintRange[0]} — $${view.hintRange[1]}</div>
        <div style="font-size:12px;color:var(--color-text-secondary);">Bidding above the true hidden price scores $0 (BUST)!</div>
      </div>
    ` : ''}

    ${view.nums ? `
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:10px;margin-bottom:14px;">
        ${view.players.map((p) => `
          <div class="surface-card" style="padding:10px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
              <strong style="font-size:12.5px;">${p.displayName}</strong>
              ${view.coins ? renderChipStack(view.coins[p.id], 'coins') : `<span class="badge tabular-nums">Score: ${view.scores[p.id]}</span>`}
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${(view.nums[p.id] || []).map((n) => `<span class="badge tabular-nums" style="background:#E1F5FE;border-color:#0088CC;">${n}</span>`).join('')}
              ${(view.ops[p.id] || []).map((o) => `<span class="badge tabular-nums" style="background:#FFEBEE;border-color:#E53935;">${o}</span>`).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    ` : ''}

    ${myTurn ? `
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:14px 0;">
        ${legalActions.map((a, idx) => {
          let label = a.type;
          if (a.type === 'BID') label = `Bid ${a.amount} Coins`;
          else if (a.type === 'BID_CUBE') label = `Spend Cube [${a.cube}]`;
          else if (a.type === 'BID_PRICE') label = `Bid $${a.price}`;
          else if (a.type === 'DRAW_NUM') label = 'Draw Number Envelope';
          else if (a.type === 'DRAW_OP') label = 'Draw Operator Envelope';
          else if (a.type === 'CLAIM_DISCARD') label = `Claim Discard [${view.discardPool[a.idx]}]`;
          return `<button class="btn btn-accent" data-auc-idx="${idx}">${label}</button>`;
        }).join('')}
      </div>
    ` : ''}

    ${view.history?.length ? renderLogBox('Round Log', view.history.map((h) => typeof h === 'string' ? h : `R${h.round}: Hidden Target was $${h.target} — Winner bid $${h.bestBid || 0}`)) : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-auc-idx]').forEach((b) => {
      b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.aucIdx)]));
    });
  }
}
