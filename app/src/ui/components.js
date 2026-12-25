import { AI_DIFFICULTIES } from '../core/types.js';
import { renderPrimitiveSvg } from './icons.js';
import { playerColor } from './boardHelpers.js';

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
            <div class="player-avatar" style="background: ${color};" title="${p.displayName}">
              ${p.isBot ? renderPrimitiveSvg(p.primitiveIndex, '#FFFFFF', 14) : p.monogram}
            </div>
            <div>
              <div style="display:flex;align-items:center;gap:6px;">
                <strong style="font-size:13px;">${p.displayName}</strong>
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

export function renderBroadcastOutcomeCard(preset, results, players, showSpoiler, onToggleSpoilerId = 'btn-toggle-spoiler') {
  if (!preset) return '';
  const winnerNames = (results?.winners || [])
    .map((id) => players.find((p) => p.id === id)?.displayName || id)
    .join(', ');

  return `
    <div class="surface-card" style="border-color: var(--color-line-4); margin-top: 14px;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h3 class="hud-label" style="margin:0;">Broadcast Setup: ${preset.show} Ep ${preset.episode}</h3>
        <button id="${onToggleSpoilerId}" class="btn btn-sm">${showSpoiler ? 'Hide' : 'Reveal'} Broadcast Outcome</button>
      </div>
      <p style="font-size:12px;margin:8px 0 0 0;color:var(--color-text-secondary);">
        Your Match Winner: <strong>${winnerNames || 'Draw'}</strong>
      </p>
      ${showSpoiler ? `
        <div class="info-callout" style="margin-top:8px;">
          <div><strong>Aired Winners:</strong> ${(preset.winners || []).join(', ') || 'N/A'}</div>
          ${preset.eliminated ? `<div><strong>Eliminated:</strong> ${preset.eliminated}</div>` : ''}
          ${preset.finalScore ? `<div><strong>Series Score:</strong> ${preset.finalScore}</div>` : ''}
          <div style="font-size:11px;color:var(--color-text-secondary);margin-top:4px;">
            Fidelity: <code>${preset.fidelity}</code> (exact cast count &amp; episode rules; cards/moves simulated fresh).
          </div>
        </div>
      ` : ''}
    </div>
  `;
}
