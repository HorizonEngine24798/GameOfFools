import { renderSituationBanner, renderLegendBar, renderLogBox } from '../boardHelpers.js';
import {
  renderPlayingCard,
  renderPeekableCard,
  bindCasinoPeekInteractions,
  renderDeckShoe,
  renderTrashTray,
  renderChipStack,
} from '../visuals.js';
import { computeMinusAuctionScore } from '../../games/minusAuction.js';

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

export function renderAuctionHouseBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. MINUS AUCTION (Visual Consecutive Run Chains!)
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

      ${renderLegendBar([
        { label: '<strong>Run Shielding:</strong> In consecutive chains (e.g. −10, −11, −12), ONLY the smallest penalty (−10) counts; crossed-out cubes cost 0!' },
      ])}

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
            <div class="action-bar">
              <button id="btn-ma-take" class="btn btn-primary">Take −${view.currentCube} (+${view.chipsOnCube} chips)</button>
              <button id="btn-ma-pass" class="btn btn-accent" ${canPass ? '' : 'disabled'}>Pass (−1 chip)</button>
            </div>
          ` : ''}
        </div>
      ` : ''}

      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(min(100%, 220px), 1fr));gap:10px;">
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

    bindCasinoPeekInteractions(container);
  if (myTurn) {
      container.querySelector('#btn-ma-take')?.addEventListener('click', () => onAction({ type: 'TAKE' }));
      container.querySelector('#btn-ma-pass')?.addEventListener('click', () => onAction({ type: 'PASS' }));
    }
    return;
  }

  // 2. CHAIN AUCTION, EXPRESSION AUCTION, HOW MUCH?, FORMULA GAME
  const target = view.target || view.targetValue || 10;

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: view.lotIdx !== undefined ? `Lot ${Math.min(view.lotIdx + 1, view.totalLots)} / ${view.totalLots}` : `Round ${view.round} / ${view.totalRounds}`,
      promptText: isFinished
        ? 'Competition Complete — All Hidden Cards & Equations Revealed!'
        : myTurn
          ? (gid === 'how_much'
              ? `Evaluator window is $${view.hintRange[0]}–$${view.hintRange[1]} (true target sits secretly inside). Bid high without busting!`
              : gid === 'formula_game'
                ? `Target = ${target}. Hover your drafted cards to peek, then draw a Number/Operator envelope or claim from Face-Up Discard!`
                : `Calculate mentally toward Target = ${target} and place your bid for the current lot!`)
          : `Waiting for ${activePlayer?.displayName}...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: isFinished ? 'Final Score' : 'Target Goal',
      rightMetricValue: isFinished ? `${view.scores[humanId]}` : `→ ${target}`,
    })}

    ${gid === 'formula_game' ? `
      <div class="poker-table-felt casino-felt-arena" style="margin-bottom:14px;">
        <div class="casino-dealer-bar">
          ${renderDeckShoe(view.numDeckRemaining ?? 10, 'NUMBER ENVELOPES', 'blue')}
          ${renderDeckShoe(view.opDeckRemaining ?? 6, 'OPERATOR ENVELOPES', 'red')}
          ${renderTrashTray({
            cards: (view.discardPool || []).map((v) => ({ val: v, color: typeof v === 'number' ? 'blue' : 'red' })),
            faceUp: true,
            label: 'PUBLIC DISCARD POOL',
            flipPrefix: 'fg-discard',
          })}
        </div>
      </div>
    ` : ''}

    ${view.currentLot ? `
      <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);margin-bottom:14px;">
        <div class="hud-label">Current Lot Up For Bid</div>
        <div style="display:flex;justify-content:center;margin:8px 0;" data-flip-id="auc-lot-${view.round || view.lotIdx}" data-deal-card>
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
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 215px), 1fr));gap:10px;margin-bottom:14px;">
        ${view.players.map((p) => {
          const isMe = p.id === humanId;
          const pNums = view.nums[p.id];
          const pOps = view.ops[p.id];
          const hc = view.handCounts?.[p.id];

          return `
            <div class="surface-card" style="padding:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:12.5px;">${p.displayName}</strong>
                ${view.coins ? renderChipStack(view.coins[p.id], 'coins') : `<span class="badge tabular-nums">Score: ${view.scores[p.id]}</span>`}
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                ${pNums === null && hc ? `
                  ${Array.from({ length: hc.nums }, () => renderPlayingCard(null, { faceDown: true, color: 'blue', subLabel: 'NUM', width: 36, height: 52 })).join('')}
                  ${Array.from({ length: hc.ops }, () => renderPlayingCard(null, { faceDown: true, color: 'red', subLabel: 'OP', width: 36, height: 52 })).join('')}
                ` : `
                  ${!isMe && !isFinished && view.hasSecretNum ? renderPlayingCard(null, { faceDown: true, color: 'black', subLabel: 'SECRET', width: 36, height: 52 }) : ''}
                  ${(pNums || []).map((n, idx) =>
                    isMe && !isFinished && (gid === 'formula_game' || (gid === 'chain_auction' && idx === 0))
                      ? renderPeekableCard(n, { peekKey: `${gid}-${p.id}-n-${idx}`, color: 'blue', subLabel: idx === 0 && gid === 'chain_auction' ? 'SECRET' : 'NUM', width: 42, height: 58 })
                      : renderPlayingCard(n, { color: 'blue', width: 38, height: 54 })
                  ).join('')}
                  ${(pOps || []).map((o, idx) =>
                    isMe && !isFinished && gid === 'formula_game'
                      ? renderPeekableCard(o, { peekKey: `${gid}-${p.id}-o-${idx}`, color: 'red', subLabel: 'OP', width: 42, height: 58 })
                      : renderPlayingCard(o, { color: 'red', width: 38, height: 54 })
                  ).join('')}
                `}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : ''}

    ${myTurn ? `
      <div class="action-bar">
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

  bindCasinoPeekInteractions(container);
  if (myTurn) {
    container.querySelectorAll('button[data-auc-idx]').forEach((b) => {
      b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.aucIdx)]));
    });
  }
}
