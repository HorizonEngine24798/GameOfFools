import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderPlayingCard } from '../visuals.js';
import { renderSituationBanner, renderLogBox } from '../boardHelpers.js';

let draftJury = [];
let draftKing = null;
let draftQueen = null;

export function renderMultiplayerArenaBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const pColor = (p) => TRANSIT_PALETTE[p.colorIndex % 16];

  // 1. FOOD CHAIN GAME
  if (gid === 'food_chain_game') {
    const myRole = view.visibleRoles[humanId];
    const killLogs = (view.history || []).flatMap((h) => (h.kills || []).map((k) => `R${h.round}: ${k}`));
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds} · Your Animal: ${myRole.toUpperCase()}`,
        promptText: isFinished ? 'Ecosystem Survival Complete!' : myTurn ? `You are a ${myRole}. Click one of the 4 Habitats to migrate!` : `${activePlayer?.displayName} is choosing a habitat...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Status',
        rightMetricValue: view.alive[humanId] ? 'ALIVE' : 'EATEN',
      })}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:14px;">
        ${['River', 'Sky', 'Forest', 'Field'].map((hab) => {
          const bgMap = { River: '#E1F5FE', Sky: '#F3E5F5', Forest: '#E8F5E9', Field: '#FFFDE7' };
          const occ = view.players.filter((p) => view.alive[p.id] && view.habitats[p.id] === hab);
          return `
            <div class="surface-card" style="background:${bgMap[hab]};display:flex;flex-direction:column;justify-content:space-between;min-height:130px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:15px;">${hab}</strong>
                ${myTurn ? `<button class="btn btn-sm btn-primary" data-hab="${hab}">Migrate Here →</button>` : `<span class="badge">${occ.length} animals</span>`}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">
                ${occ.map((p) => `
                  <span class="badge" style="background:#FFF;border-color:${pColor(p)};padding:4px 8px;" data-flip-id="fc-${p.id}">
                    <span style="width:10px;height:10px;border-radius:50%;background:${pColor(p)};display:inline-block;"></span>
                    ${p.displayName} ${view.visibleRoles[p.id] !== '?' ? `(${view.visibleRoles[p.id]})` : ''}
                  </span>
                `).join('') || '<span style="font-size:12px;color:var(--color-text-secondary);">No animals here</span>'}
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="ai-trace-box" style="font-size:11.5px;">
        <strong>Predation Hierarchy:</strong> Lion → Deer/Rabbit/Hyena · Crocodile → Deer/Snake/Rabbit · Eagle → Rabbit/Mouse/Snake · Hyena → Deer/Rabbit · Snake → Mouse/Rabbit
      </div>
      ${killLogs.length ? renderLogBox('Predation Events', killLogs) : ''}
    `;
    if (myTurn) {
      container.querySelectorAll('button[data-hab]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'MOVE_HABITAT', habitat: b.dataset.hab }));
      });
    }
    return;
  }

  // 2. ZOMBIE GAME
  if (gid === 'zombie_game') {
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds}`,
        promptText: isFinished ? 'Quarantine Lifted!' : myTurn ? 'Click any player card below to TOUCH them (or spend your Cure syringe if infected)!' : `${activePlayer?.displayName} is moving...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Status',
        rightMetricValue: view.myInfected ? 'ZOMBIE' : `HUMAN (${view.myCures} Cure)`,
      })}

      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(165px, 1fr));gap:10px;margin-bottom:14px;">
        ${view.players.map((p) => {
          const isMe = p.id === humanId;
          return `
            <div class="surface-card" style="padding:12px;border-color:${isMe ? (view.myInfected ? 'var(--color-error)' : 'var(--color-valid-move)') : 'var(--color-border-crisp)'};">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                <span class="player-avatar" style="width:28px;height:28px;background:${pColor(p)};">${p.monogram}</span>
                <div>
                  <strong style="font-size:13px;">${p.displayName}</strong>
                  <div class="tabular-nums" style="font-size:11px;color:var(--color-text-secondary);">Pts: ${view.scores[p.id]}</div>
                </div>
              </div>
              ${myTurn && !isMe ? `<button class="btn btn-sm btn-accent" style="width:100%;" data-touch="${p.id}">Touch ${p.displayName}</button>` : ''}
              ${myTurn && isMe && view.myInfected && view.myCures > 0 ? `<button id="btn-z-cure" class="btn btn-sm btn-success" style="width:100%;">Inject Cure!</button>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
    if (myTurn) {
      container.querySelectorAll('button[data-touch]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'TOUCH', targetId: b.dataset.touch }));
      });
      container.querySelector('#btn-z-cure')?.addEventListener('click', () => onAction({ type: 'USE_CURE' }));
    }
    return;
  }

  // 3. 1, 2, 3 GAME
  if (gid === '1_2_3_game') {
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const c of view.myHand) counts[c]++;
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds}`,
        promptText: isFinished ? 'All Duels Complete!' : myTurn ? 'Click a [1], [2], or [3] card from your remaining hand to lock in your duel card!' : `${activePlayer?.displayName} is locking a duel card...`,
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

  // 4. ABUNDANCE AND FAMINE
  if (gid === 'abundance_and_famine') {
    const last = view.history?.[view.history.length - 1];
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Harvest Round ${view.round} / ${view.totalRounds}`,
        promptText: isFinished ? 'All 5 Harvests Complete!' : myTurn ? `Choose BREAD (15 grain split ONLY if ≤ ${view.breadCap} players visit, else 0!) or RICE (10 grain always split safely).` : `${activePlayer?.displayName} is choosing a field...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Grain',
        rightMetricValue: `${view.scores[humanId]}`,
      })}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:16px;">
        <div class="surface-card" style="background:#FFF8E1;border-color:#F2B705;text-align:center;">
          <div class="hud-label">High-Risk Field</div>
          <h3 style="margin:4px 0;">BREAD FIELD</h3>
          <div class="tabular-nums" style="font-size:22px;font-weight:800;">15 Grain Pool</div>
          <p style="font-size:12px;color:#BF360C;margin:6px 0 12px 0;">STRICT CAP: Max <strong>${view.breadCap}</strong> visitors! Overcrowding = <strong>0 Grain</strong>!</p>
          ${last ? `<div class="badge" style="margin-bottom:10px;">Last Round: ${last.breadCount} visitors ${last.breadCount > view.breadCap ? '(FAMINE!)' : '(HARVESTED)'}</div>` : ''}
          ${myTurn ? `<div><button class="btn btn-primary" data-field="bread">Enter Bread Field</button></div>` : ''}
        </div>

        <div class="surface-card" style="background:#E8F5E9;border-color:#008D4C;text-align:center;">
          <div class="hud-label">Safe-Yield Field</div>
          <h3 style="margin:4px 0;">RICE FIELD</h3>
          <div class="tabular-nums" style="font-size:22px;font-weight:800;">10 Grain Pool</div>
          <p style="font-size:12px;color:#1B5E20;margin:6px 0 12px 0;">NO CAPACITY LIMIT: Always splits safely (min 1 grain/visitor).</p>
          ${last ? `<div class="badge" style="margin-bottom:10px;">Last Round: ${last.riceCount} visitors</div>` : ''}
          ${myTurn ? `<div><button class="btn btn-success" data-field="rice">Enter Rice Field</button></div>` : ''}
        </div>
      </div>
    `;
    if (myTurn) {
      container.querySelectorAll('button[data-field]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'CHOOSE_FIELD', field: b.dataset.field }));
      });
    }
    return;
  }

  // 5. SCAMMING HORSE RACE
  if (gid === 'scamming_horse_race') {
    const horses = ['A', 'B', 'C', 'D', 'E'];
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Race ${view.round} / ${view.totalRounds}`,
        promptText: isFinished ? 'All 3 Races Finished!' : myTurn ? 'Use your private Insider Clue Card below to wager on Horse A, B, C, D, or E!' : `${activePlayer?.displayName} is placing a horse wager...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Chips',
        rightMetricValue: `${view.chips[humanId]}`,
      })}

      <div class="rules-special-callout" style="margin-bottom:14px;font-size:13px;">
        <strong>Your Secret Insider Clue:</strong> ${view.myClue}
      </div>

      <div class="surface-card" style="background:var(--color-bg-primary);margin-bottom:14px;">
        <div class="hud-label">5-Lane Turf Track (1st Pays 3× · 2nd Pays 1×)</div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">
          ${horses.map((h, i) => {
            const actIdx = legalActions.findIndex((a) => a.horse === h);
            return `
              <div style="display:flex;align-items:center;gap:10px;background:#FFF;padding:8px 12px;border-radius:8px;border:1.5px solid var(--color-border-crisp);">
                <span class="player-avatar" style="background:${TRANSIT_PALETTE[i]};">H${h}</span>
                <div style="flex:1;height:8px;background:var(--color-bg-subtle-zone);border-radius:999px;">
                  <div style="width:${20 + (view.round - 1) * 25}%;height:100%;background:${TRANSIT_PALETTE[i]};border-radius:999px;"></div>
                </div>
                ${myTurn && actIdx !== -1 ? `<button class="btn btn-sm btn-accent" data-horse-idx="${actIdx}">Bet ${legalActions[actIdx].amount}c on Horse ${h}</button>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
    if (myTurn) {
      container.querySelectorAll('button[data-horse-idx]').forEach((b) => {
        b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.horseIdx)]));
      });
    }
    return;
  }

  // 6. OPEN, PASS (Authentic 10-Slot Expression Board + Colored Card Backs!)
  if (gid === 'open_pass') {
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
            ? `Next card back is ${nextBack?.toUpperCase()} (Black=1–5/+−, Red=5–8/+×, Blue=7–10/×). OPEN into Slot ${mySlots.length + 1} or PASS!`
            : `${activePlayer?.displayName} is building their expression...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Live Expression Value',
        rightMetricValue: `${view.scores[humanId]}`,
      })}

      <!-- Your 10 Expression Slots -->
      <div class="surface-card" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span class="hud-label" style="margin:0;">Your 10-Card Expression Table</span>
          <code style="font-size:12px;">${view.expressions[humanId]} = <strong>${view.scores[humanId]}</strong></code>
        </div>
        <div style="display:grid;grid-template-columns:repeat(10, 1fr);gap:6px;">
          ${Array.from({ length: 10 }, (_, idx) => {
            const card = mySlots[idx];
            if (!card) {
              return `<div style="height:64px;border:2px dashed var(--color-border-crisp);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--color-text-secondary);">#${idx + 1}</div>`;
            }
            return `
              <div class="tile-btn" style="min-width:0;min-height:64px;font-size:18px;border-color:${backColMap[card.back]};cursor:default;" data-flip-id="op-slot-${idx}" data-slide-enter>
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
          <div style="width:74px;height:100px;margin:10px auto;border-radius:8px;background:${backColMap[nextBack]};border:3px solid #26292B;color:#FFF;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;" data-flip-id="op-next-${mySlots.length}-${view.myPassesLeft}" data-slide-enter>
            <span style="font-size:13px;">${nextBack.toUpperCase()}</span>
            <span style="font-size:10px;opacity:0.8;">BACK</span>
          </div>
          ${myTurn ? `
            <div style="display:flex;gap:12px;justify-content:center;">
              <button id="btn-op-open" class="btn btn-success">OPEN (Fill Slot #${mySlots.length + 1})</button>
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
    return;
  }

  // 7. FRUIT STORE
  if (gid === 'fruit_store') {
    const fruits = ['Apple', 'Grape', 'Watermelon', 'Strawberry'];
    const colors = { Apple: '#FFEBEE', Grape: '#F3E5F5', Watermelon: '#E8F5E9', Strawberry: '#FCE4EC' };
    const lastRound = view.history?.[view.history.length - 1];

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Market Day ${view.round} / ${view.totalRounds}`,
        promptText: isFinished ? 'Market Closed!' : myTurn ? 'Pick 1 Fruit Stall and set your Price ($1–$4). Lowest price at each stall captures all 12 buyers!' : `${activePlayer?.displayName} is setting a stall price...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Revenue',
        rightMetricValue: `$${view.scores[humanId]}`,
      })}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
        ${fruits.map((f) => {
          const prevSellers = lastRound ? Object.entries(lastRound.listings).filter(([, v]) => v.fruit === f) : [];
          return `
            <div class="surface-card" style="background:${colors[f]};">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <strong style="font-size:15px;">${f} Stall</strong>
                <span class="badge">Demand: 12</span>
              </div>
              ${prevSellers.length ? `<div style="font-size:11px;margin-bottom:8px;color:var(--color-text-secondary);">Last Day: ${prevSellers.map(([pid, v]) => `${view.players.find((p)=>p.id===pid)?.displayName}=$${v.price}`).join(', ')}</div>` : '<div style="font-size:11px;margin-bottom:8px;color:var(--color-text-secondary);">No prior day sales yet</div>'}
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

  // 8. STORMY STOCK MARKET
  if (gid === 'stormy_stock_market') {
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Trading Window ${view.round} / ${view.totalRounds}`,
        promptText: isFinished ? 'Closing Bell!' : myTurn ? 'Check your Insider Tip below, then click Buy, Sell, or Hold!' : `${activePlayer?.displayName} is executing a trade...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Cash / Net Worth',
        rightMetricValue: `$${view.myCash} / $${view.scores[humanId]}`,
      })}

      <div class="rules-special-callout" style="margin-bottom:14px;font-size:13px;">
        <strong>Insider News Bulletin:</strong> Company <strong>${view.myInsiderTip.ticker}</strong> will move <strong>${view.myInsiderTip.delta >= 0 ? '+' + view.myInsiderTip.delta : view.myInsiderTip.delta}</strong> at the end of this round!
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(165px, 1fr));gap:10px;margin-bottom:12px;">
        ${Object.entries(view.prices).map(([ticker, price]) => {
          const owned = view.myHoldings[ticker] || 0;
          const canBuy = myTurn && legalActions.some((a) => a.type === 'BUY' && a.ticker === ticker);
          const canSell = myTurn && legalActions.some((a) => a.type === 'SELL' && a.ticker === ticker);
          return `
            <div class="surface-card" style="text-align:center;padding:12px;">
              <div class="hud-label">${ticker}</div>
              <div class="tabular-nums" style="font-size:24px;font-weight:800;">$${price}</div>
              <div class="tabular-nums" style="font-size:12px;color:var(--color-text-secondary);margin:4px 0 10px 0;">You own: <strong>${owned}</strong> / 7</div>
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

  // 9. MINER GAME
  if (gid === 'miner_game') {
    const canDraw = legalActions.some((a) => a.type === 'DRAW');
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Shift ${view.round} / ${view.totalRounds} · Bag Remaining: ${view.bagRemaining} Stones`,
        promptText: isFinished ? 'All 4 Shifts Complete!' : myTurn ? 'Draw another mineral stone from the bag, or Bank your cart before hitting a 3rd Bomb!' : `${activePlayer?.displayName} is mining...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Banked Vault',
        rightMetricValue: `${view.scores[humanId]} pts`,
      })}

      <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);margin-bottom:16px;">
        <div class="hud-label">Your Current Unbanked Mine Cart</div>
        <div style="display:flex;justify-content:center;align-items:center;gap:24px;margin:10px 0;">
          <div>
            <div class="tabular-nums" style="font-size:30px;font-weight:800;color:var(--color-valid-move);">+${view.roundHaul[humanId]} pts</div>
            <div style="font-size:11px;color:var(--color-text-secondary);">Gold=3 · Silver=2 · Bronze=1</div>
          </div>
          <div>
            <div class="hud-label">Bomb Danger (${view.bombs[humanId]}/3)</div>
            <div style="display:flex;gap:6px;justify-content:center;">
              ${[1, 2, 3].map((i) => `<span style="width:24px;height:24px;border-radius:50%;border:2px solid #26292B;background:${i <= view.bombs[humanId] ? '#E53935' : '#FFF'};display:inline-block;"></span>`).join('')}
            </div>
          </div>
        </div>
        ${myTurn ? `
          <div style="display:flex;gap:12px;justify-content:center;margin-top:12px;">
            <button id="btn-mine-draw" class="btn btn-accent" ${canDraw ? '' : 'disabled'}>Draw Mineral from Bag</button>
            <button id="btn-mine-bank" class="btn btn-success">Bank +${view.roundHaul[humanId]} Points Safely</button>
          </div>
        ` : ''}
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(165px, 1fr));gap:8px;">
        ${view.players.map((p) => `
          <div class="surface-card" style="padding:10px;font-size:12px;">
            <strong>${p.displayName}</strong>
            <div class="tabular-nums">Vault: <strong>${view.scores[p.id]}</strong> · Cart: +${view.roundHaul[p.id]} (${view.bombs[p.id]} bombs)</div>
          </div>
        `).join('')}
      </div>
    `;
    if (myTurn) {
      container.querySelector('#btn-mine-draw')?.addEventListener('click', () => onAction({ type: 'DRAW' }));
      container.querySelector('#btn-mine-bank')?.addEventListener('click', () => onAction({ type: 'BANK' }));
    }
    return;
  }

  // 10. MIDDLE RACE & RULES RACE
  if (gid === 'middle_race' || gid === 'rules_race') {
    const zones = ['Blue', 'Yellow', 'Red', 'Green', 'Purple', 'Office', 'Prison'];
    const zColors = { Blue: '#E1F5FE', Yellow: '#FFFDE7', Red: '#FFEBEE', Green: '#E8F5E9', Purple: '#F3E5F5', Office: '#ECEFF1', Prison: '#CFD8DC' };
    const trackLen = gid === 'rules_race' ? 7 : (view.trackLen + 1);
    const sortedVals = Object.values(view.pos).slice().sort((a, b) => a - b);
    const medianPos = sortedVals[Math.floor(sortedVals.length / 2)];

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: gid === 'middle_race' ? `Round ${view.round} / ${view.totalRounds} · Exact Median Wins!` : `Target Score: ${view.targetScore} pts · Bonus Zone: ${view.myRuleZone}`,
        promptText: isFinished ? 'Race Finished!' : myTurn ? (gid === 'middle_race' ? `Current pack median is Step ${medianPos}. Pick +1, +3, or +5 to stay in the exact middle!` : `Roll & Move (landing on ${view.myRuleZone} scores +4 pts!), or re-tune your Personal Rule color.`) : `${activePlayer?.displayName} is moving...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: gid === 'middle_race' ? 'Your Step / Median' : 'Your Score',
        rightMetricValue: gid === 'middle_race' ? `${view.pos[humanId]} / ${medianPos}` : `${view.scores[humanId]} / ${view.targetScore}`,
      })}

      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(66px, 1fr));gap:6px;margin-bottom:16px;">
        ${Array.from({ length: trackLen }, (_, step) => {
          const occupants = view.players.filter((p) => view.pos[p.id] === step);
          const isMed = gid === 'middle_race' && step === medianPos;
          const zName = gid === 'rules_race' ? zones[step] : `Step ${step}`;
          const bg = gid === 'rules_race' ? zColors[zName] : (isMed ? '#E8F5E9' : '#FFFFFF');
          return `
            <div class="surface-card" style="padding:6px;min-height:68px;background:${bg};border-color:${isMed ? 'var(--color-valid-move)' : 'var(--color-border-crisp)'};">
              <div style="font-size:10px;font-weight:700;color:var(--color-text-secondary);">${zName}${isMed ? ' ★MID' : ''}</div>
              <div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:6px;">
                ${occupants.map((p) => `<span class="player-avatar" style="width:22px;height:22px;font-size:9px;background:${pColor(p)};" data-flip-id="race-pawn-${p.id}" title="${p.displayName}">${p.monogram}</span>`).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${myTurn ? `
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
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
    return;
  }

  // 11. SWORDS AND SHIELDS (Facing Team A vs Team B Columns!)
  if (gid === 'swords_and_shields') {
    const teamA = view.players.filter((p) => view.teams[p.id] === 'A');
    const teamB = view.players.filter((p) => view.teams[p.id] === 'B');
    const myTeam = view.teams[humanId];

    const renderFighter = (p) => {
      const dead = !view.alive[p.id];
      const hands = view.visibleHands[p.id];
      const isLeader = p.id === view.myLeader;
      const canStrike = myTurn && !dead && view.teams[p.id] !== myTeam;
      return `
        <div class="surface-card" style="padding:10px;opacity:${dead ? 0.42 : 1};">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="player-avatar" style="width:26px;height:26px;font-size:11px;background:${pColor(p)};">${p.monogram}</span>
              <strong style="font-size:13px;">${p.displayName}</strong>
            </div>
            ${isLeader ? '<span class="badge" style="background:#FFF9E6;border-color:#F2B705;">★ LEADER</span>' : ''}
            ${dead ? '<span class="badge">OUT</span>' : ''}
          </div>
          <div style="display:flex;gap:6px;margin-top:8px;">
            <span class="badge">Left: <strong>${hands ? hands.left.toUpperCase() : '?'}</strong></span>
            <span class="badge">Right: <strong>${hands ? hands.right.toUpperCase() : '?'}</strong></span>
          </div>
          ${canStrike ? `
            <div style="display:flex;gap:6px;margin-top:8px;">
              <button class="btn btn-sm btn-danger" data-strike="${p.id}" data-hand="left">Strike w/ My Left</button>
              <button class="btn btn-sm btn-danger" data-strike="${p.id}" data-hand="right">Strike w/ My Right</button>
            </div>
          ` : ''}
        </div>
      `;
    };

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Team A vs Team B · Your Leader: ${view.players.find((p)=>p.id===view.myLeader)?.displayName}`,
        promptText: isFinished ? `Team ${view.winnerTeam} Wins!` : myTurn ? 'Pick an enemy fighter and strike with your Left or Right hand (bluffing without a Sword eliminates YOU)!' : `${activePlayer?.displayName} is attacking...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
      })}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
        <div>
          <div class="hud-label">Team A ${myTeam === 'A' ? '(Your Team)' : '(Enemy)'}</div>
          <div style="display:flex;flex-direction:column;gap:8px;">${teamA.map(renderFighter).join('')}</div>
        </div>
        <div>
          <div class="hud-label">Team B ${myTeam === 'B' ? '(Your Team)' : '(Enemy)'}</div>
          <div style="display:flex;flex-direction:column;gap:8px;">${teamB.map(renderFighter).join('')}</div>
        </div>
      </div>
      ${view.history?.length ? renderLogBox('Combat Log', view.history) : ''}
    `;
    if (myTurn) {
      container.querySelectorAll('button[data-strike]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'ATTACK', targetId: b.dataset.strike, hand: b.dataset.hand, claimWeapon: 'sword' }));
      });
    }
    return;
  }

  // 12. DISTRIBUTION GAME (1..N Royal Banquet Order + Full Any-Pair Royalty Voter!)
  if (gid === 'distribution_game') {
    const others = view.players.filter((p) => p.id !== humanId);
    if (!draftKing || draftKing === humanId) draftKing = others[0]?.id;
    if (!draftQueen || draftQueen === humanId || draftQueen === draftKing) draftQueen = others[1]?.id;

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: 'Royal Banquet · 20M Distribution Order',
        promptText: isFinished
          ? `True King was ${view.players.find((p)=>p.id===view.knownRoyals?.kingId)?.displayName} & Queen was ${view.players.find((p)=>p.id===view.knownRoyals?.queenId)?.displayName}!`
          : myTurn
            ? 'Study the 1st → Last prize distribution order set by the secret King & Queen, then cast your deduction vote below!'
            : `${activePlayer?.displayName} is voting...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Share',
        rightMetricValue: `${view.shares[humanId]}M`,
      })}

      ${view.knownRoyals && !isFinished ? `<div class="rules-special-callout" style="margin-bottom:12px;"><strong>You are Royalty!</strong> King: ${view.players.find((p)=>p.id===view.knownRoyals.kingId)?.displayName} · Queen: ${view.players.find((p)=>p.id===view.knownRoyals.queenId)?.displayName}</div>` : ''}

      <div class="hud-label">Official Distribution Order (1st → ${view.order.length}th)</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(150px, 1fr));gap:8px;margin-bottom:16px;">
        ${view.order.map((pid, idx) => {
          const p = view.players.find((x) => x.id === pid);
          return `
            <div class="surface-card" style="padding:10px;display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div class="hud-label" style="margin:0;">#${idx + 1} in Order</div>
                <strong style="font-size:13px;">${p.displayName}</strong>
              </div>
              <span class="badge tabular-nums" style="font-size:13px;">${view.shares[pid]}M</span>
            </div>
          `;
        }).join('')}
      </div>

      ${myTurn ? `
        <div class="surface-card" style="background:var(--color-bg-primary);text-align:center;">
          <div class="hud-label">Cast Your King & Queen Vote (Any 2 Players)</div>
          <div style="display:flex;gap:12px;justify-content:center;align-items:center;flex-wrap:wrap;margin-top:8px;">
            <label style="font-size:12.5px;font-weight:600;">King:
              <select id="sel-dist-king" class="btn btn-sm">
                ${others.map((p) => `<option value="${p.id}" ${draftKing === p.id ? 'selected' : ''}>${p.displayName}</option>`).join('')}
              </select>
            </label>
            <label style="font-size:12.5px;font-weight:600;">Queen:
              <select id="sel-dist-queen" class="btn btn-sm">
                ${others.map((p) => `<option value="${p.id}" ${draftQueen === p.id ? 'selected' : ''}>${p.displayName}</option>`).join('')}
              </select>
            </label>
            <button id="btn-dist-vote" class="btn btn-primary" ${draftKing !== draftQueen ? '' : 'disabled'}>Submit Royal Vote</button>
          </div>
        </div>
      ` : ''}
    `;
    if (myTurn) {
      container.querySelector('#sel-dist-king')?.addEventListener('change', (e) => {
        draftKing = e.target.value;
        if (draftQueen === draftKing) draftQueen = others.find((p) => p.id !== draftKing)?.id;
        renderMultiplayerArenaBoard(container, view, legalActions, onAction, ctx);
      });
      container.querySelector('#sel-dist-queen')?.addEventListener('change', (e) => {
        draftQueen = e.target.value;
        if (draftKing === draftQueen) draftKing = others.find((p) => p.id !== draftQueen)?.id;
        renderMultiplayerArenaBoard(container, view, legalActions, onAction, ctx);
      });
      container.querySelector('#btn-dist-vote')?.addEventListener('click', () => {
        onAction({ type: 'VOTE_ROYALTY', kingGuess: draftKing, queenGuess: draftQueen });
      });
    }
    return;
  }

  // 13. VIRUS GAME & JURY GAME (True 2D Circular Ring Table!)
  const n = view.players.length;
  const cx = 210, cy = 175, rx = 165, ry = 132;
  const jSize = view.jurySize || 3;
  if (gid === 'jury_game' && view.subPhase === 'nominate' && myTurn && draftJury.length === 0) {
    draftJury = [humanId];
  }

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: gid === 'jury_game'
        ? `Trial ${view.round} · Guilty ${view.guiltyCount}/3 vs Not Guilty ${view.notGuiltyCount}/3`
        : `Round ${view.round}/${view.totalRounds} · Cure Progress: ${view.cureProgress}/2`,
      promptText: isFinished
        ? 'Match Complete!'
        : myTurn
          ? (gid === 'jury_game'
              ? (view.subPhase === 'nominate' ? `You are Foreperson! Click seats around the ring to select ${jSize} Jurors (${draftJury.length}/${jSize}).` : 'You are on the Jury! Cast your secret Verdict below.')
              : `Your Role is ${view.knownRoles[humanId].toUpperCase()}. Click a target around the ring or Pass!`)
          : `${activePlayer?.displayName} is acting...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Your Secret Role',
      rightMetricValue: view.knownRoles[humanId]?.replace('_', ' ').toUpperCase(),
    })}

    <!-- 2D Circular Ring Diagram -->
    <div style="position:relative;width:420px;height:350px;max-width:100%;margin:0 auto 14px auto;background:#F8FAFC;border:2px solid var(--color-border-crisp);border-radius:16px;">
      <svg viewBox="0 0 420 350" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
        <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#C4C9CE" stroke-width="2.5" stroke-dasharray="6 4" />
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#646B70">
          ${gid === 'virus_game' ? `CURE: ${view.cureProgress} / 2` : `VERDICTS: ${view.guiltyCount}G - ${view.notGuiltyCount}NG`}
        </text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10" fill="#646B70">RING SEATING (#1 → #${n})</text>
      </svg>

      ${view.players.map((p, i) => {
        const angle = (2 * Math.PI * i) / n - Math.PI / 2;
        const leftPct = ((cx + rx * Math.cos(angle)) / 420) * 100;
        const topPct = ((cy + ry * Math.sin(angle)) / 350) * 100;
        const dead = view.alive && !view.alive[p.id];
        const inf = view.infected?.[p.id];
        const roleKnown = view.knownRoles?.[p.id] && view.knownRoles[p.id] !== '?' ? view.knownRoles[p.id] : null;
        const inDraft = gid === 'jury_game' && view.subPhase === 'nominate' && draftJury.includes(p.id);
        const onJury = view.nominatedJury?.includes(p.id);

        return `
          <button
            data-ring-pid="${p.id}"
            style="position:absolute;left:${leftPct.toFixed(1)}%;top:${topPct.toFixed(1)}%;transform:translate(-50%,-50%);min-width:86px;padding:5px 7px;border-radius:8px;background:${inDraft || onJury ? '#E1F5FE' : '#FFFFFF'};border:2px solid ${inDraft || onJury ? '#0088CC' : inf ? '#E53935' : pColor(p)};opacity:${dead ? 0.4 : 1};cursor:${myTurn && !dead ? 'pointer' : 'default'};text-align:center;"
          >
            <div style="font-size:11px;font-weight:700;white-space:nowrap;">#${i + 1} ${p.displayName.slice(0, 9)}</div>
            <div style="font-size:9.5px;color:${inf ? '#C62828' : '#646B70'};">
              ${dead ? 'DEAD' : inf ? 'INFECTED' : roleKnown ? roleKnown.toUpperCase() : 'Seat ' + (i + 1)}
            </div>
          </button>
        `;
      }).join('')}
    </div>

    ${myTurn && gid === 'jury_game' && view.subPhase === 'nominate' ? `
      <div style="text-align:center;">
        <button id="btn-jury-nom" class="btn btn-primary" ${draftJury.length === jSize ? '' : 'disabled'}>
          Confirm Jury Slate (${draftJury.length}/${jSize})
        </button>
      </div>
    ` : ''}

    ${myTurn && gid === 'jury_game' && view.subPhase === 'vote_verdict' ? `
      <div style="display:flex;gap:12px;justify-content:center;">
        <button id="btn-v-guilty" class="btn btn-success">Vote GUILTY</button>
        <button id="btn-v-notguilty" class="btn btn-danger">Vote NOT GUILTY</button>
      </div>
    ` : ''}

    ${myTurn && gid === 'virus_game' ? `
      <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;">
        ${legalActions.map((a, idx) => `
          <button class="btn ${a.type === 'PASS' ? '' : 'btn-accent'} btn-sm" data-vir-idx="${idx}">
            ${a.type === 'PASS' ? 'Pass Action' : `${a.type} ${view.players.find((p)=>p.id===a.targetId)?.displayName}`}
          </button>
        `).join('')}
      </div>
    ` : ''}

    ${view.history?.length ? renderLogBox('Ring History', view.history.map((h) => typeof h === 'string' ? h : `Trial ${h.round}: [${h.jury.map((id)=>view.players.find((p)=>p.id===id)?.displayName).join(', ')}] → ${h.verdict}`)) : ''}
  `;

  if (myTurn) {
    if (gid === 'jury_game' && view.subPhase === 'nominate') {
      container.querySelectorAll('button[data-ring-pid]').forEach((b) => {
        b.addEventListener('click', () => {
          const pid = b.dataset.ringPid;
          if (draftJury.includes(pid)) draftJury = draftJury.filter((x) => x !== pid);
          else if (draftJury.length < jSize) draftJury = [...draftJury, pid];
          renderMultiplayerArenaBoard(container, view, legalActions, onAction, ctx);
        });
      });
      container.querySelector('#btn-jury-nom')?.addEventListener('click', () => {
        const slate = draftJury.slice();
        draftJury = [];
        onAction({ type: 'NOMINATE_JURY', jury: slate });
      });
    }
    container.querySelector('#btn-v-guilty')?.addEventListener('click', () => onAction({ type: 'VOTE_VERDICT', vote: 'guilty' }));
    container.querySelector('#btn-v-notguilty')?.addEventListener('click', () => onAction({ type: 'VOTE_VERDICT', vote: 'not_guilty' }));

    if (gid === 'virus_game') {
      container.querySelectorAll('button[data-ring-pid]').forEach((b) => {
        b.addEventListener('click', () => {
          const pid = b.dataset.ringPid;
          const match = legalActions.find((a) => a.targetId === pid);
          if (match) onAction(match);
        });
      });
      container.querySelectorAll('button[data-vir-idx]').forEach((b) => {
        b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.virIdx)]));
      });
    }
  }
}
