import { TRANSIT_PALETTE } from '../../core/types.js';
import { renderSituationBanner, renderActionButtons, renderLogBox } from '../boardHelpers.js';

/**
 * Shared Visual 20-Node Yutnori Track SVG for Strategy Yutnori & Doubt Yutnori
 */
function nodeCoord(step) {
  const s = Math.min(20, Math.max(0, step));
  if (s === 20) return [240, 240];
  if (s <= 5) return [240 - s * 40, 240];
  if (s <= 10) return [40, 240 - (s - 5) * 40];
  if (s <= 15) return [40 + (s - 10) * 40, 40];
  return [240, 40 + (s - 15) * 40];
}

export function renderYutnoriBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const isFinished = view.phase === 'finished';
  const myTurn = view.turnPlayerId === humanId && !isFinished;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);
  const isStrategy = Boolean(view.pieces);
  const colorOf = (pid) => TRANSIT_PALETTE[view.players.find((p) => p.id === pid).colorIndex % 16];

  // Collect piece positions for both Strategy Yutnori (array of 2) and Doubt Yutnori (single pos)
  const tokens = [];
  for (const p of view.players) {
    if (view.pieces) {
      view.pieces[p.id].forEach((pos, idx) => tokens.push({
        uid: `yut-${p.id}-${idx}`,
        pid: p.id,
        pos,
        label: idx + 1,
        finished: pos >= view.trackLen,
      }));
    } else if (view.pos) {
      tokens.push({
        uid: `yut-${p.id}-0`,
        pid: p.id,
        pos: view.pos[p.id],
        label: p.monogram,
        finished: view.pos[p.id] >= view.trackLen,
      });
    }
  }

  const actUI = myTurn ? renderActionButtons(legalActions, (a) => {
    if (a.type === 'THROW_YUT') return 'Throw Yut Sticks';
    if (a.type === 'MOVE_PIECE') {
      const curPos = view.pieces[humanId][a.pieceIdx];
      return `Advance Piece #${a.pieceIdx + 1} (from Node ${curPos})`;
    }
    if (a.type === 'ROLL_DIE') return 'Roll Secret 10-Sided Die';
    if (a.type === 'DECLARE') return `Declare ${a.val} Step${a.val > 1 ? 's' : ''}`;
    if (a.type === 'CALL_DOUBT') return 'CALL DOUBT!';
    if (a.type === 'PASS_DOUBT') return 'Accept Declaration';
    return a.type;
  }, onAction, container, 'data-yut-act', (a) => a.type === 'CALL_DOUBT' ? 'btn btn-danger' : a.type === 'PASS_DOUBT' ? 'btn btn-success' : 'btn btn-accent') : { html: '', bind: () => {} };

  const runnerName = view.runnerId ? view.players.find((p) => p.id === view.runnerId)?.displayName : '';
  let promptText = '';
  if (isFinished) {
    promptText = view.winnerId
      ? `Winner: ${view.players.find((p) => p.id === view.winnerId)?.displayName}`
      : 'Race Complete';
  } else if (myTurn) {
    if (isStrategy) {
      promptText = view.pendingRoll
        ? `Rolled ${view.pendingRoll.name} (${view.pendingRoll.steps > 0 ? '+' : ''}${view.pendingRoll.steps} steps${view.pendingRoll.extra ? ', EXTRA TURN' : ''}) — Choose which piece to move.`
        : 'Click "Throw Yut Sticks" to roll.';
    } else {
      if (view.subPhase === 'roll') promptText = 'Roll the secret 10-sided Yut die.';
      else if (view.subPhase === 'declare') promptText = `You secretly rolled [${String(view.secretRoll).toUpperCase()}]. Declare a step count (1–5) — bluffing is legal!`;
      else promptText = `${runnerName} declared ${view.declaredVal} step(s). Accept or Call Doubt!`;
    }
  } else {
    promptText = `${activePlayer?.displayName || 'Opponent'} is acting...`;
  }

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: isStrategy ? `Turn ${view.turnCount || 1} · Strategy Yutnori` : `Doubt Yutnori · ${String(view.subPhase || '').replace('_', ' ').toUpperCase()}`,
      promptText,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: view.pendingRoll ? 'Yut Roll' : view.pot !== undefined ? 'Center Pot' : 'Goal',
      rightMetricValue: view.pendingRoll ? `${view.pendingRoll.name} (${view.pendingRoll.steps})` : view.pot !== undefined ? `${view.pot} chips` : '20 steps',
    })}

    <!-- Player Progress & Chips Strip -->
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
      ${view.players.map((p) => {
        const col = colorOf(p.id);
        const detail = isStrategy
          ? `Pieces: [${view.pieces[p.id].map((x) => x >= view.trackLen ? 'HOME' : x).join(', ')}]`
          : `Step ${view.pos[p.id]}/20 · ${view.chips[p.id]} chips`;
        return `
          <div style="flex:1;min-width:145px;padding:7px 10px;border-radius:8px;border:2px solid ${view.turnPlayerId === p.id ? col : 'var(--color-grid-line)'};background:var(--color-bg-surface);display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <span style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;">
              <span style="width:12px;height:12px;border-radius:50%;background:${col};border:1.5px solid #26292B;"></span>
              ${p.displayName}
            </span>
            <span class="tabular-nums" style="font-size:11px;color:var(--color-text-secondary);">${detail}</span>
          </div>
        `;
      }).join('')}
    </div>

    ${(view.secretRoll !== undefined && view.secretRoll !== null) || view.declaredVal ? `
      <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:12px;">
        ${view.secretRoll !== undefined && view.secretRoll !== null ? `
          <div style="padding:8px 14px;border-radius:8px;border:2px solid #26292B;background:var(--color-panel-gold);font-size:13px;">
            Secret Die Face: <strong class="tabular-nums" style="color:${view.secretRoll === 'bust' ? 'var(--color-error)' : 'var(--color-valid-move)'};">${String(view.secretRoll).toUpperCase()}</strong>
          </div>
        ` : ''}
        ${view.declaredVal ? `
          <div style="padding:8px 14px;border-radius:8px;border:2px solid var(--color-line-1);background:var(--color-panel-blue);font-size:13px;">
            ${runnerName} Declared: <strong class="tabular-nums">${view.declaredVal} STEP(S)</strong>
          </div>
        ` : ''}
      </div>
    ` : ''}

    <div style="max-width:340px;margin:0 auto 12px auto;">
      <svg viewBox="0 0 280 280" style="width:100%;height:auto;background:var(--color-panel-soft);border:2px solid var(--color-border-crisp);border-radius:8px;">
        <rect x="40" y="40" width="200" height="200" fill="none" stroke="#26292B" stroke-width="2.5" />
        ${isStrategy ? `
          <!-- Corner boost indicators at Node 5 (+2 -> 7) and Node 10 (+2 -> 12) -->
          <path d="M 40 240 Q 15 200 40 160" fill="none" stroke="#008D4C" stroke-width="2" stroke-dasharray="4 2" />
          <path d="M 40 40 Q 80 15 120 40" fill="none" stroke="#008D4C" stroke-width="2" stroke-dasharray="4 2" />
        ` : ''}
        ${Array.from({ length: 20 }, (_, i) => {
          const [x, y] = nodeCoord(i);
          const isCorner = i % 5 === 0;
          const isBoost = isStrategy && (i === 5 || i === 10);
          return `
            <g>
              <circle cx="${x}" cy="${y}" r="${isCorner ? 11 : 6.5}" fill="${i === 0 ? '#FFF8E1' : isBoost ? '#E8F5E9' : '#FFFFFF'}" stroke="${isBoost ? '#008D4C' : '#26292B'}" stroke-width="2" />
              <text x="${x}" y="${y + 3}" text-anchor="middle" font-size="${isCorner ? '7.5' : '6.5'}" font-weight="700" fill="#26292B">${i === 0 ? 'S/20' : i}</text>
            </g>
          `;
        }).join('')}
        ${tokens.map((t, idx) => {
          const [x, y] = nodeCoord(t.pos);
          const sameSpot = tokens.filter((o) => (o.pos % 20) === (t.pos % 20));
          const slotIdx = sameSpot.indexOf(t);
          const angle = (slotIdx / Math.max(1, sameSpot.length)) * Math.PI * 2;
          const rad = sameSpot.length > 1 ? 8 : 0;
          const cx = x + Math.cos(angle) * rad;
          const cy = y + Math.sin(angle) * rad;
          return `
            <g data-flip-id="${t.uid}">
              <circle cx="${cx}" cy="${cy}" r="9.5" fill="${colorOf(t.pid)}" stroke="${t.finished ? '#F9A825' : '#26292B'}" stroke-width="${t.finished ? '3' : '2'}" />
              <text x="${cx}" y="${cy + 3.2}" text-anchor="middle" font-size="8" font-weight="800" fill="#FFF">${t.finished ? '✓' : t.label}</text>
            </g>
          `;
        }).join('')}
      </svg>
      ${isStrategy ? '<div style="text-align:center;font-size:11px;color:var(--color-text-secondary);margin-top:4px;">Green corner stations <strong>5</strong> and <strong>10</strong> boost +2 steps forward!</div>' : ''}
    </div>

    ${actUI.html}

    ${view.history?.length > 0 ? renderLogBox('Recent Turns', view.history.map((h) => {
      if (isStrategy) {
        const nm = view.players.find((p) => p.id === h.playerId)?.displayName;
        return `<strong>${nm}</strong> threw <strong>${h.roll}</strong> (${h.from} → ${h.to})${h.captured ? ' · <strong style="color:var(--color-error);">CAPTURED!</strong>' : ''}`;
      }
      const rNm = view.players.find((p) => p.id === h.runnerId)?.displayName;
      const dNm = h.doubtedBy ? view.players.find((p) => p.id === h.doubtedBy)?.displayName : null;
      return `<strong>${rNm}</strong> declared <strong>${h.declared}</strong>${dNm ? ` · Doubted by <strong>${dNm}</strong> (${h.busted ? 'CAUGHT LYING → Reset to 0!' : 'TRUTHFUL → Doubter paid 1 chip'})` : ' · Accepted'}`;
    })) : ''}
  `;
  actUI.bind();
}
