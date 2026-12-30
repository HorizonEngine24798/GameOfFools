import { AI_DIFFICULTIES } from '../core/types.js';
import { renderPrimitiveSvg } from './icons.js';
import { playerColor } from './boardHelpers.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function renderPlayerStrip(players, activePlayerId, scoreMap = {}, extraLabelFn = null) {
  return `
    <div class="player-strip" role="region" aria-label="Players">
      ${players.map((p) => {
        const color = playerColor(p);
        const isActive = p.id === activePlayerId;
        const tierInfo = p.isBot ? AI_DIFFICULTIES.find((d) => d.id === p.difficulty) : null;
        const scoreVal = scoreMap[p.id];
        const extra = extraLabelFn ? extraLabelFn(p) : '';
        return `
          <div class="player-hud-item ${isActive ? 'active-turn' : ''}" style="--player-color: ${color};">
            <div class="player-avatar" style="background: ${color};" title="${escapeHtml(p.displayName)}">
              ${p.isBot ? renderPrimitiveSvg(p.primitiveIndex, '#FFFFFF', 14) : escapeHtml(p.monogram)}
            </div>
            <div>
              <div style="display:flex;align-items:center;gap:6px;">
                <strong style="font-size:13px;">${escapeHtml(p.displayName)}</strong>
                ${p.isBot && tierInfo ? `<span class="badge ${tierInfo.badgeClass}">${tierInfo.label}</span>` : '<span class="badge">Human</span>'}
              </div>
              <div class="tabular-nums" style="font-size:12px;color:var(--color-text-secondary);">
                ${scoreVal !== undefined ? `Score: <strong>${scoreVal}</strong>` : ''} ${extra}
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}
