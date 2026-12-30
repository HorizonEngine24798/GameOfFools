import { renderSituationBanner, renderLegendBar, renderLogBox, playerColor } from '../boardHelpers.js';
import { renderMineralSvg } from '../icons.js';

const PREDATION_MAP = {
  Lion: { eats: ['Deer', 'Rabbit', 'Hyena'], eatenBy: [] },
  Crocodile: { eats: ['Deer', 'Snake', 'Rabbit'], eatenBy: [] },
  Eagle: { eats: ['Rabbit', 'Mouse', 'Snake'], eatenBy: [] },
  Hyena: { eats: ['Deer', 'Rabbit'], eatenBy: ['Lion'] },
  Snake: { eats: ['Mouse', 'Rabbit'], eatenBy: ['Crocodile', 'Eagle'] },
  Deer: { eats: [], eatenBy: ['Lion', 'Crocodile', 'Hyena'] },
  Rabbit: { eats: [], eatenBy: ['Lion', 'Crocodile', 'Eagle', 'Hyena', 'Snake'] },
  Mouse: { eats: [], eatenBy: ['Eagle', 'Snake'] },
};

export function renderEcosystemAndFieldBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. FOOD CHAIN GAME
  if (gid === 'food_chain_game') {
    const myRole = view.visibleRoles[humanId];
    const rel = PREDATION_MAP[myRole] || { eats: [], eatenBy: [] };
    const killLogs = (view.history || []).flatMap((h) => (h.kills || []).map((k) => `R${h.round}: ${k}`));

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds} · Your Animal: ${myRole.toUpperCase()}`,
        promptText: isFinished
          ? 'Ecosystem Survival Complete!'
          : myTurn
            ? `You are a ${myRole}. Click one of the 4 Habitats to migrate!`
            : `${activePlayer?.displayName} is choosing a habitat...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Status',
        rightMetricValue: view.alive[humanId] ? 'ALIVE' : 'EATEN',
      })}

      ${renderLegendBar([
        { label: `<strong>Your Prey (Eats):</strong> ${rel.eats.length ? rel.eats.join(', ') : 'None (Herbivore — Survive!)'}` },
        { label: `<strong>Your Predators (Avoid):</strong> ${rel.eatenBy.length ? rel.eatenBy.join(', ') : 'None (Apex Predator!)'}` },
      ])}

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:12px;margin-bottom:14px;">
        ${['River', 'Sky', 'Forest', 'Field'].map((hab) => {
          const bgMap = { River: '#E1F5FE', Sky: '#F3E5F5', Forest: '#E8F5E9', Field: '#FFFDE7' };
          const occ = view.players.filter((p) => view.alive[p.id] && view.habitats[p.id] === hab);
          return `
            <div class="surface-card" style="background:${bgMap[hab]};display:flex;flex-direction:column;justify-content:space-between;min-height:132px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:15px;">${hab}</strong>
                ${myTurn ? `<button class="btn btn-sm btn-primary" data-hab="${hab}">Migrate Here →</button>` : `<span class="badge">${occ.length} present</span>`}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">
                ${occ.map((p) => `
                  <span class="badge" style="background:var(--color-bg-surface);border-color:${playerColor(p)};padding:4px 8px;" data-flip-id="fc-${p.id}">
                    <span style="width:10px;height:10px;border-radius:50%;background:${playerColor(p)};display:inline-block;"></span>
                    ${p.displayName}${view.visibleRoles[p.id] !== '?' ? ` (${view.visibleRoles[p.id]})` : ''}
                  </span>
                `).join('') || '<span style="font-size:12px;color:var(--color-text-secondary);">Empty habitat</span>'}
              </div>
            </div>
          `;
        }).join('')}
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
        promptText: isFinished
          ? 'Quarantine Lifted!'
          : myTurn
            ? 'Click a player card below to TOUCH them, or inject your Cure syringe if infected!'
            : `${activePlayer?.displayName} is making contact...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your State',
        rightMetricValue: view.myInfected ? 'ZOMBIE' : `HUMAN (${view.myCures} Cure)`,
      })}

      ${renderLegendBar([
        { label: '<strong>Human Goal:</strong> Gain points via Human–Human touches &amp; finish uninfected' },
        { label: '<strong>Zombie Goal:</strong> Convert all Humans (Cure resets infection once)' },
      ])}

      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(min(100%, 168px), 1fr));gap:10px;margin-bottom:14px;">
        ${view.players.map((p) => {
          const isMe = p.id === humanId;
          return `
            <div class="surface-card" style="padding:12px;border-color:${isMe ? (view.myInfected ? 'var(--color-error)' : 'var(--color-valid-move)') : 'var(--color-border-crisp)'};">
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                <span class="player-avatar" style="width:28px;height:28px;background:${playerColor(p)};">${p.monogram}</span>
                <div>
                  <strong style="font-size:13px;">${p.displayName}</strong>
                  <div class="tabular-nums" style="font-size:11px;color:var(--color-text-secondary);">Points: <strong>${view.scores[p.id]}</strong></div>
                </div>
              </div>
              ${myTurn && !isMe ? `<button class="btn btn-sm btn-accent" style="width:100%;" data-touch="${p.id}">Touch ${p.displayName}</button>` : ''}
              ${myTurn && isMe && view.myInfected && view.myCures > 0 ? `<button id="btn-z-cure" class="btn btn-sm btn-success" style="width:100%;">Inject Cure Syringe</button>` : ''}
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

  // 3. ABUNDANCE AND FAMINE
  if (gid === 'abundance_and_famine') {
    const last = view.history?.[view.history.length - 1];
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Harvest Round ${view.round} / ${view.totalRounds}`,
        promptText: isFinished
          ? 'All 5 Harvests Complete!'
          : myTurn
            ? `Choose BREAD (15 grain split ONLY if ≤ ${view.breadCap} players visit, else 0!) or RICE (10 grain always split safely).`
            : `${activePlayer?.displayName} is choosing a field...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Grain',
        rightMetricValue: `${view.scores[humanId]}`,
      })}

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,145px),1fr));gap:16px;margin-bottom:16px;">
        <div class="surface-card" style="background:var(--color-panel-gold);border-color:#F2B705;text-align:center;">
          <div class="hud-label">High-Risk / Cap-Limited</div>
          <h3 style="margin:4px 0;">BREAD FIELD</h3>
          <div class="tabular-nums" style="font-size:22px;font-weight:800;">15 Grain Pool</div>
          <div style="display:flex;justify-content:center;gap:5px;margin:8px 0;" title="Capacity Slots">
            ${Array.from({ length: view.breadCap }, (_, i) => `
              <span style="width:18px;height:18px;border-radius:4px;border:2px solid #26292B;background:${last && i < last.breadCount ? (last.breadCount > view.breadCap ? '#E53935' : '#008D4C') : '#FFFFFF'};display:inline-block;"></span>
            `).join('')}
          </div>
          <p style="font-size:12px;color:#BF360C;margin:4px 0 12px 0;">STRICT CAP: Max <strong>${view.breadCap}</strong> visitors! Overcrowding = <strong>0 Grain</strong>!</p>
          ${last ? `<div class="badge" style="margin-bottom:10px;">Last Round: ${last.breadCount}/${view.breadCap} visitors ${last.breadCount > view.breadCap ? '(FAMINE!)' : '(HARVESTED)'}</div>` : ''}
          ${myTurn ? `<div><button class="btn btn-primary" data-field="bread">Enter Bread Field</button></div>` : ''}
        </div>

        <div class="surface-card" style="background:var(--color-panel-green);border-color:#008D4C;text-align:center;">
          <div class="hud-label">Guaranteed Safe Yield</div>
          <h3 style="margin:4px 0;">RICE FIELD</h3>
          <div class="tabular-nums" style="font-size:22px;font-weight:800;">10 Grain Pool</div>
          <p style="font-size:12px;color:#1B5E20;margin:12px 0;">NO CAPACITY LIMIT: Always divides safely (minimum 1 grain per visitor).</p>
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

  // 4. MINER GAME
  const canDraw = legalActions.some((a) => a.type === 'DRAW');
  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Shift ${view.round} / ${view.totalRounds} · Bag Remaining: ${view.bagRemaining} Stones`,
      promptText: isFinished
        ? 'All 4 Shifts Complete!'
        : myTurn
          ? 'Draw another mineral stone from the bag, or Bank your cart before hitting a 3rd Bomb!'
          : `${activePlayer?.displayName} is mining...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Banked Vault',
      rightMetricValue: `${view.scores[humanId]} pts`,
    })}

    ${renderLegendBar([
      { icon: renderMineralSvg('gold', 18), label: 'Gold = +3 pts' },
      { icon: renderMineralSvg('silver', 18), label: 'Silver = +2 pts' },
      { icon: renderMineralSvg('bronze', 18), label: 'Bronze = +1 pt' },
      { icon: renderMineralSvg('bomb', 18), label: '3rd Bomb = Cart Busts (0 pts)' },
    ])}

    <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);margin-bottom:16px;">
      <div class="hud-label">Your Current Unbanked Mine Cart</div>
      <div style="display:flex;justify-content:center;align-items:center;gap:28px;margin:10px 0;flex-wrap:wrap;">
        <div>
          <div class="tabular-nums" style="font-size:30px;font-weight:800;color:var(--color-valid-move);">+${view.roundHaul[humanId]} pts</div>
          <div style="font-size:11px;color:var(--color-text-secondary);">Unbanked Ore</div>
        </div>
        <div>
          <div class="hud-label">Bomb Strikes (${view.bombs[humanId]} / 3)</div>
          <div style="display:flex;gap:8px;justify-content:center;align-items:center;">
            ${[1, 2, 3].map((i) => i <= view.bombs[humanId]
              ? renderMineralSvg('bomb', 26)
              : `<span style="width:24px;height:24px;border-radius:50%;border:2px dashed #90A4AE;background:var(--color-bg-surface);display:inline-block;"></span>`
            ).join('')}
          </div>
        </div>
      </div>
      ${myTurn ? `
        <div class="action-bar">
          <button id="btn-mine-draw" class="btn btn-accent" ${canDraw ? '' : 'disabled'}>Draw Mineral from Bag</button>
          <button id="btn-mine-bank" class="btn btn-success">Bank +${view.roundHaul[humanId]} Points Safely</button>
        </div>
      ` : ''}
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(min(100%, 165px), 1fr));gap:8px;">
      ${view.players.map((p) => `
        <div class="surface-card" style="padding:10px;font-size:12px;">
          <strong>${p.displayName}</strong>
          <div class="tabular-nums">Vault: <strong>${view.scores[p.id]}</strong> · Cart: +${view.roundHaul[p.id]} (${view.bombs[p.id]}/3 bombs)</div>
        </div>
      `).join('')}
    </div>
  `;
  if (myTurn) {
    container.querySelector('#btn-mine-draw')?.addEventListener('click', () => onAction({ type: 'DRAW' }));
    container.querySelector('#btn-mine-bank')?.addEventListener('click', () => onAction({ type: 'BANK' }));
  }
}
