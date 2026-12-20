import { TRANSIT_PALETTE } from '../core/types.js';

export function renderSituationBanner({ phaseLabel, promptText, isMyTurn, isFinished, activePlayer, rightMetricLabel = '', rightMetricValue = '' }) {
  const stateCls = isFinished ? 'finished-turn' : isMyTurn ? 'my-turn' : 'waiting-turn';
  const color = activePlayer ? TRANSIT_PALETTE[activePlayer.colorIndex % 16] : '#26292B';
  const turnBadge = isFinished
    ? '<span class="badge" style="background:#F3E5F5;color:#4A148C;border-color:#7B3F9E;">MATCH COMPLETE</span>'
    : isMyTurn
      ? '<span class="badge badge-playable">YOUR TURN</span>'
      : `<span class="badge" style="border-color:${color};color:${color};">${activePlayer?.displayName || 'AI'}'s Turn</span>`;

  return `
    <div class="situation-banner ${stateCls}">
      <div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="hud-label" style="margin:0;">${phaseLabel}</span>
          ${turnBadge}
        </div>
        <div class="situation-prompt">${promptText}</div>
      </div>
      ${rightMetricLabel ? `
        <div style="text-align:right;">
          <div class="hud-label" style="margin:0;">${rightMetricLabel}</div>
          <div class="tabular-nums" style="font-size:20px;font-weight:800;color:var(--color-line-1);">${rightMetricValue}</div>
        </div>
      ` : ''}
    </div>
  `;
}

export function renderTurnHeader(titleLeft, statusText, rightLabel, rightValue) {
  return renderSituationBanner({
    phaseLabel: titleLeft,
    promptText: statusText,
    isMyTurn: statusText.toLowerCase().includes('your turn') || statusText.toLowerCase().includes('select') || statusText.toLowerCase().includes('click'),
    isFinished: statusText.toLowerCase().includes('complete') || statusText.toLowerCase().includes('winner'),
    activePlayer: null,
    rightMetricLabel: rightLabel,
    rightMetricValue: rightValue,
  });
}

export function renderActionButtons(actions, labelFn, onAction, container, attr = 'data-act-idx', classFn = null) {
  const html = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:14px 0;">
      ${actions.map((a, idx) => {
        const cls = classFn ? classFn(a) : 'btn btn-accent';
        return `<button class="${cls}" ${attr}="${idx}">${labelFn(a)}</button>`;
      }).join('')}
    </div>
  `;
  return {
    html,
    bind() {
      container.querySelectorAll(`button[${attr}]`).forEach((btn) => {
        btn.addEventListener('click', () => {
          onAction(actions[Number(btn.getAttribute(attr))]);
        });
      });
    },
  };
}

export function renderLogBox(title, items) {
  if (!items || items.length === 0) return '';
  return `
    <div style="margin-top:14px;">
      <div class="hud-label">${title}</div>
      <div class="event-log" style="max-height:150px;">
        ${items.slice().reverse().map((txt) => `<div class="event-log-item">${txt}</div>`).join('')}
      </div>
    </div>
  `;
}
