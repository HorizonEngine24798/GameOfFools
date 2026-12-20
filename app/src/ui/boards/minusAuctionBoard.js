import { computeMinusAuctionScore } from '../../games/minusAuction.js';

export function renderMinusAuctionBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const myTurn = view.turnPlayerId === humanId && view.phase === 'playing';
  const turnPlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const canPass = legalActions.some((a) => a.type === 'PASS');

  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <div>
        <span class="hud-label">Deck Remaining: <strong class="tabular-nums">${view.deckRemaining}</strong> cubes (1 hidden)</span>
        <div style="font-size:14px;font-weight:600;">
          ${view.phase === 'finished' ? 'Auction Complete' : myTurn ? 'Your Turn — Take Cube or Pass 1 Chip' : `Waiting for ${turnPlayer?.displayName}...`}
        </div>
      </div>
      <div class="tabular-nums" style="font-size:14px;">
        Your Chips: <strong>${view.chips[humanId]}</strong>
      </div>
    </div>

    ${view.phase === 'playing' ? `
      <div class="surface-card" style="text-align:center;background:var(--color-bg-primary);margin-bottom:18px;">
        <div class="hud-label">Current Cube on Auction</div>
        <div style="display:flex;justify-content:center;align-items:center;gap:18px;margin:10px 0;">
          <div class="tile-btn tile-black" style="width:82px;height:82px;font-size:30px;cursor:default;">
            -${view.currentCube}
          </div>
          <div style="text-align:left;">
            <div class="hud-label">Chips on Cube</div>
            <div class="tabular-nums" style="font-size:26px;font-weight:700;color:var(--color-valid-move);">+${view.chipsOnCube}</div>
          </div>
        </div>

        ${myTurn ? `
          <div style="display:flex;gap:10px;justify-content:center;margin-top:12px;">
            <button id="btn-take" class="btn btn-primary">Take -${view.currentCube} (+${view.chipsOnCube} chips)</button>
            <button id="btn-pass" class="btn btn-accent" ${canPass ? '' : 'disabled'}>Pass (-1 chip)</button>
          </div>
        ` : ''}
      </div>
    ` : ''}

    <!-- All Players' Collected Cubes -->
    <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(210px, 1fr));gap:10px;">
      ${view.players.map((p) => {
        const cubes = view.cubes[p.id];
        const chips = view.chips[p.id];
        const score = chips !== null ? computeMinusAuctionScore(cubes, chips) : computeMinusAuctionScore(cubes, 0);
        return `
          <div class="surface-card" style="padding:12px;${p.id === view.turnPlayerId ? 'border-color:var(--color-stroke-default);' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong style="font-size:13px;">${p.displayName}</strong>
              <span class="tabular-nums" style="font-size:12px;">
                ${chips !== null ? `Score: <strong>${score}</strong> (${chips}c)` : `Cubes: ${score} (+?c)`}
              </span>
            </div>
            <div class="tabular-nums" style="font-size:12px;color:var(--color-text-secondary);min-height:20px;">
              ${cubes.length > 0 ? cubes.map((c) => `-${c}`).join(', ') : 'No cubes'}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  if (myTurn) {
    container.querySelector('#btn-take')?.addEventListener('click', () => onAction({ type: 'TAKE' }));
    container.querySelector('#btn-pass')?.addEventListener('click', () => onAction({ type: 'PASS' }));
  }
}
