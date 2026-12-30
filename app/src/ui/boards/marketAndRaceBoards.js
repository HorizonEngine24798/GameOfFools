import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderSituationBanner, renderLegendBar, playerColor } from '../boardHelpers.js';
import { renderPeekableCard, bindCasinoPeekInteractions } from '../visuals.js';

export function renderMarketAndRaceBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. SCAMMING HORSE RACE
  if (gid === 'scamming_horse_race') {
    const horses = ['A', 'B', 'C', 'D', 'E'];
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Race ${view.round} / ${view.totalRounds}`,
        promptText: isFinished
          ? 'All 3 Races Finished!'
          : myTurn
            ? 'Use your private Insider Clue Card below to wager on Horse A, B, C, D, or E!'
            : `${activePlayer?.displayName} is placing a horse wager...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Chips',
        rightMetricValue: `${view.chips[humanId]}`,
      })}

      <div style="display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:10px 14px;background:#165B43;color:#FFF;border:2.5px solid #1E2226;border-radius:12px;margin-bottom:14px;">
        <div>
          <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#F2B705;">YOUR SECRET INSIDER CLUE CARD (HOVER / CLICK TO PEEK)</div>
          <div style="font-size:12px;opacity:0.86;margin-top:2px;">Keep your card covered from onlookers; observe rivals' past race wagers below!</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          ${renderPeekableCard(view.myClue.replace('Horse ', 'H').slice(0, 3), {
            peekKey: `horse-clue-${humanId}`,
            color: 'blue',
            subLabel: 'CLUE',
            width: 56,
            height: 76,
          })}
          <div class="casino-clue-reveal-pill" title="Hover to read full clue">${view.myClue}</div>
        </div>
      </div>

      ${view.raceHistory?.length ? `
        <div class="info-callout" style="margin-bottom:12px;">
          <strong>Prior Race Wager Board (Deduce Rivals’ Clues!):</strong>
          ${view.raceHistory.map((rh) => {
            const byHorse = {};
            for (const [pid, b] of Object.entries(rh.bets || {})) {
              byHorse[b.horse] = byHorse[b.horse] || [];
              byHorse[b.horse].push(view.players.find((p) => p.id === pid)?.displayName || pid);
            }
            return `<div style="margin-top:4px;font-size:11.5px;"><strong>Race ${rh.round}:</strong> ${Object.entries(byHorse).map(([h, names]) => `Horse ${h} (${names.join(', ')})`).join(' · ')}</div>`;
          }).join('')}
        </div>
      ` : ''}

      <div class="surface-card" style="background:var(--color-bg-primary);margin-bottom:14px;">
        <div class="hud-label">5-Lane Turf Track (1st Place Pays 3× · 2nd Place Pays 1×)</div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
          ${horses.map((h, i) => {
            const actIdx = legalActions.findIndex((a) => a.horse === h);
            return `
              <div style="display:flex;align-items:center;gap:10px;background:var(--color-bg-surface);padding:8px 12px;border-radius:8px;border:1.5px solid var(--color-border-crisp);">
                <span class="player-avatar" style="background:${TRANSIT_PALETTE[i]};">H${h}</span>
                <div style="flex:1;height:10px;background:var(--color-bg-subtle-zone);border-radius:999px;overflow:hidden;">
                  <div style="width:${20 + (view.round - 1) * 25}%;height:100%;background:${TRANSIT_PALETTE[i]};border-radius:999px;"></div>
                </div>
                ${myTurn && actIdx !== -1 ? `<button class="btn btn-sm btn-accent" data-horse-idx="${actIdx}">Bet ${legalActions[actIdx].amount}c on Horse ${h}</button>` : `<span class="badge">Lane ${i + 1}</span>`}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
    bindCasinoPeekInteractions(container);
    if (myTurn) {
      container.querySelectorAll('button[data-horse-idx]').forEach((b) => {
        b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.horseIdx)]));
      });
    }
    return;
  }

  // 2. FRUIT STORE
  if (gid === 'fruit_store') {
    const fruits = ['Apple', 'Grape', 'Watermelon', 'Strawberry'];
    const colors = { Apple: '#FFEBEE', Grape: '#F3E5F5', Watermelon: '#E8F5E9', Strawberry: '#FCE4EC' };
    const lastRound = view.history?.[view.history.length - 1];

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Market Day ${view.round} / ${view.totalRounds}`,
        promptText: isFinished
          ? 'Market Closed!'
          : myTurn
            ? 'Pick 1 Fruit Stall and set your Price ($1–$4). Strict lowest price at each stall captures all 12 buyers (ties split)!'
            : `${activePlayer?.displayName} is setting a stall price...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Revenue',
        rightMetricValue: `$${view.scores[humanId]}`,
      })}

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:12px;">
        ${fruits.map((f) => {
          const prevSellers = lastRound ? Object.entries(lastRound.listings).filter(([, v]) => v.fruit === f) : [];
          return `
            <div class="surface-card" style="background:${colors[f]};">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:15px;">${f} Stall</strong>
                <span class="badge">12 Buyers</span>
              </div>
              ${prevSellers.length
                ? `<div style="font-size:11px;margin-bottom:8px;color:var(--color-text-secondary);">Last Day: ${prevSellers.map(([pid, v]) => `${view.players.find((p) => p.id === pid)?.displayName}=$${v.price}`).join(', ')}</div>`
                : '<div style="font-size:11px;margin-bottom:8px;color:var(--color-text-secondary);">No prior day sales yet</div>'}
              ${myTurn ? `
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${[1, 2, 3, 4].map((pr) => `<button class="btn btn-sm btn-primary" data-fruit="${f}" data-price="${pr}">Sell @$${pr}</button>`).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
    if (myTurn) {
      container.querySelectorAll('button[data-fruit]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'SET_PRICE', fruit: b.dataset.fruit, price: Number(b.dataset.price) }));
      });
    }
    return;
  }

  // 3. STORMY STOCK MARKET
  if (gid === 'stormy_stock_market') {
    const tipTicker = view.myInsiderTip?.ticker;
    const tipDelta = view.myInsiderTip?.delta ?? 0;

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Trading Window ${view.round} / ${view.totalRounds}`,
        promptText: isFinished
          ? 'Closing Bell!'
          : myTurn
            ? 'Check your Insider Bulletin below, then Buy, Sell, or Hold Cash!'
            : `${activePlayer?.displayName} is executing a trade...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Cash / Net Worth',
        rightMetricValue: `$${view.myCash} / $${view.scores[humanId]}`,
      })}

      <div class="rules-special-callout" style="margin-bottom:14px;font-size:13px;">
        <strong>Insider News Bulletin:</strong> Ticker <strong>${tipTicker}</strong> will move <strong style="color:${tipDelta >= 0 ? 'var(--color-valid-move)' : 'var(--color-error)'};">${tipDelta >= 0 ? '+' + tipDelta : tipDelta}</strong> at the end of this trading window!
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(min(100%, 165px), 1fr));gap:10px;margin-bottom:12px;">
        ${Object.entries(view.prices).map(([ticker, price]) => {
          const owned = view.myHoldings[ticker] || 0;
          const isTipped = ticker === tipTicker;
          const canBuy = myTurn && legalActions.some((a) => a.type === 'BUY' && a.ticker === ticker);
          const canSell = myTurn && legalActions.some((a) => a.type === 'SELL' && a.ticker === ticker);
          return `
            <div class="surface-card" style="text-align:center;padding:12px;border-color:${isTipped ? 'var(--color-line-1)' : 'var(--color-border-crisp)'};">
              <div class="hud-label">${ticker}${isTipped ? ' ★TIP' : ''}</div>
              <div class="tabular-nums" style="font-size:24px;font-weight:800;">$${price}</div>
              <div class="tabular-nums" style="font-size:12px;color:var(--color-text-secondary);margin:4px 0 10px 0;">Holdings: <strong>${owned}</strong> / 7</div>
              ${myTurn ? `
                <div style="display:flex;gap:6px;justify-content:center;">
                  <button class="btn btn-sm btn-success" data-buy="${ticker}" ${canBuy ? '' : 'disabled'}>Buy</button>
                  <button class="btn btn-sm btn-danger" data-sell="${ticker}" ${canSell ? '' : 'disabled'}>Sell</button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
      ${myTurn ? `<div style="text-align:center;"><button id="btn-stk-hold" class="btn">Hold Cash (No Trade)</button></div>` : ''}
    `;
    if (myTurn) {
      container.querySelectorAll('button[data-buy]').forEach((b) => b.addEventListener('click', () => onAction({ type: 'BUY', ticker: b.dataset.buy })));
      container.querySelectorAll('button[data-sell]').forEach((b) => b.addEventListener('click', () => onAction({ type: 'SELL', ticker: b.dataset.sell })));
      container.querySelector('#btn-stk-hold')?.addEventListener('click', () => onAction({ type: 'HOLD' }));
    }
    return;
  }

  // 4. MIDDLE RACE & RULES RACE
  const zones = ['Blue', 'Yellow', 'Red', 'Green', 'Purple', 'Office', 'Prison'];
  const zColors = { Blue: '#E1F5FE', Yellow: '#FFFDE7', Red: '#FFEBEE', Green: '#E8F5E9', Purple: '#F3E5F5', Office: '#ECEFF1', Prison: '#CFD8DC' };
  const trackLen = gid === 'rules_race' ? 7 : (view.trackLen + 1);
  const sortedVals = Object.values(view.pos).slice().sort((a, b) => a - b);
  const medianPos = sortedVals[Math.floor(sortedVals.length / 2)];

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: gid === 'middle_race' ? `Round ${view.round} / ${view.totalRounds} · Exact Median Wins!` : `Target Score: ${view.targetScore} pts · Bonus Zone: ${view.myRuleZone}`,
      promptText: isFinished
        ? 'Race Finished!'
        : myTurn
          ? (gid === 'middle_race'
              ? `Current pack median is Step ${medianPos}. Play +1, +3, or +5 to finish closest to the exact middle!`
              : `Roll & Advance (landing on ${view.myRuleZone} scores +4 pts!), or re-tune your Personal Bonus Zone.`)
          : `${activePlayer?.displayName} is moving...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: gid === 'middle_race' ? 'Your Step / Median' : 'Your Score',
      rightMetricValue: gid === 'middle_race' ? `${view.pos[humanId]} / ${medianPos}` : `${view.scores[humanId]} / ${view.targetScore}`,
    })}

    ${gid === 'middle_race'
      ? renderLegendBar([{ label: '<strong>Green ★MID Tile:</strong> Current pack median position (finish on or nearest the median to win!)' }])
      : renderLegendBar([{ label: `<strong>★ Your Bonus Zone (${view.myRuleZone}):</strong> +4 pts` }, { label: '<strong>Color Zones:</strong> +1 pt · <strong>Prison:</strong> −1 pt' }])}

    <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(min(100%, 68px), 1fr));gap:6px;margin-bottom:16px;">
      ${Array.from({ length: trackLen }, (_, step) => {
        const occupants = view.players.filter((p) => view.pos[p.id] === step);
        const isMed = gid === 'middle_race' && step === medianPos;
        const zName = gid === 'rules_race' ? zones[step] : `Step ${step}`;
        const isBonus = gid === 'rules_race' && zName === view.myRuleZone;
        const bg = gid === 'rules_race' ? zColors[zName] : (isMed ? '#E8F5E9' : '#FFFFFF');
        return `
          <div class="surface-card" style="padding:6px;min-height:68px;background:${bg};border-color:${isMed || isBonus ? 'var(--color-valid-move)' : 'var(--color-border-crisp)'};">
            <div style="font-size:10px;font-weight:700;color:var(--color-text-secondary);">${zName}${isMed ? ' ★MID' : isBonus ? ' ★+4' : ''}</div>
            <div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:6px;">
              ${occupants.map((p) => `<span class="player-avatar" style="width:22px;height:22px;font-size:9px;background:${playerColor(p)};" data-flip-id="race-pawn-${p.id}" title="${p.displayName}">${p.monogram}</span>`).join('')}
            </div>
          </div>
        `;
      }).join('')}
    </div>

    ${myTurn ? `
      <div class="action-bar">
        ${legalActions.map((a, idx) => `
          <button class="btn btn-accent" data-race-idx="${idx}">
            ${a.type === 'MOVE_CARD' ? `Play +${a.steps} Step Card` : a.type === 'ROLL_MOVE' ? 'Roll Die & Advance' : `Set Bonus Zone: ${a.zone}`}
          </button>
        `).join('')}
      </div>
    ` : ''}
  `;
  if (myTurn) {
    container.querySelectorAll('button[data-race-idx]').forEach((b) => {
      b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.raceIdx)]));
    });
  }
}
