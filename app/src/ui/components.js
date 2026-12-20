import { TRANSIT_PALETTE, AI_DIFFICULTIES } from '../core/types.js';
import { renderPrimitiveSvg } from './icons.js';

export function renderPlayerStrip(players, activePlayerId, scoreMap = {}, extraLabelFn = null) {
  return `
    <div class="player-strip" role="region" aria-label="Players">
      ${players.map((p) => {
        const color = TRANSIT_PALETTE[p.colorIndex % TRANSIT_PALETTE.length];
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

export function renderAIInspector(aiTraces, gameEntry) {
  const latest = aiTraces[aiTraces.length - 1];
  const tierColors = {
    easy: 'badge-tier-easy',
    medium: 'badge-tier-medium',
    hard: 'badge-tier-hard',
    impossible: 'badge-tier-impossible',
  };

  return `
    <div class="surface-card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <h3 class="hud-label" style="margin:0;">AI Strategy Inspector</h3>
        <span class="badge">${gameEntry.aiFamily}</span>
      </div>
      <p style="font-size:12px;color:var(--color-text-secondary);margin:0 0 10px 0;">
        <strong>Impossible Mode:</strong> ${gameEntry.impossibleSummary}
      </p>
      ${latest ? `
        <div class="ai-trace-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <strong>${latest.playerName}</strong>
            <span class="badge ${tierColors[latest.difficulty] || ''}">${latest.difficulty.toUpperCase()}</span>
          </div>
          <div style="font-size:11px;color:var(--color-text-secondary);margin-bottom:4px;">
            Strategy: <code>${latest.strategy}</code>
            ${latest.depthOrRollouts ? ` · Search: <code>${latest.depthOrRollouts}</code>` : ''}
            ${latest.evalScore !== null && latest.evalScore !== undefined ? ` · EV: <strong class="tabular-nums">${latest.evalScore}</strong>` : ''}
          </div>
          <div style="font-size:12px;">${latest.reasoning}</div>
          ${latest.perfectionNote ? `
            <div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--color-border-crisp);font-size:11px;color:#4A148C;">
              <strong>Theoretical Mode (${latest.perfectionMode}):</strong> ${latest.perfectionNote}
            </div>
          ` : ''}
        </div>
      ` : `<div class="ai-trace-box" style="color:var(--color-text-secondary);">Waiting for AI turn...</div>`}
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
        <div class="ai-trace-box" style="margin-top:8px;">
          <div><strong>Aired Winners:</strong> ${(preset.winners || []).join(', ') || 'N/A'}</div>
          ${preset.eliminated ? `<div><strong>Eliminated:</strong> ${preset.eliminated}</div>` : ''}
          ${preset.finalScore ? `<div><strong>Series Score:</strong> ${preset.finalScore}</div>` : ''}
          <div style="font-size:11px;color:var(--color-text-secondary);margin-top:4px;">
            Fidelity: <code>${preset.fidelity}</code> (exact cast count & episode rules; cards/moves simulated fresh).
          </div>
        </div>
      ` : ''}
    </div>
  `;
}
