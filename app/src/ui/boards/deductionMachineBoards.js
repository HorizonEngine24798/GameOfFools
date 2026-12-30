import { createBoardState } from './boardState.js';
import { renderSituationBanner, renderLogBox } from '../boardHelpers.js';

const getState = createBoardState(() => ({
  msInputA: 2,
  msInputB: 5,
}));

export function renderDeductionMachineBoard(container, view, legalActions, onAction, ctx) {
  const ui = getState(container, ctx);
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. MYSTERY SIGN (Interactive Formula Machine + Candidate Formula Cards)
  if (gid === 'mystery_sign') {
    const query = ctx.exampleAction?.type === 'QUERY' ? ctx.exampleAction : null;
    const opp = view.players.find((p) => p.id !== humanId);
    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Round ${view.round} / ${view.totalRounds} · Hints Revealed: ${view.hints.length}`,
        promptText: isFinished
          ? 'Match Complete!'
          : myTurn
            ? 'Test any two integers (a, b) in the Mystery Machine, OR click a Formula Card below to solve (+1 right / −1 wrong).'
            : `${opp.displayName} is analyzing the hints...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Score',
        rightMetricValue: `${view.scores[humanId]} : ${view.scores[opp.id]}`,
      })}

      <div class="surface-card" style="background:var(--color-bg-primary);margin-bottom:16px;text-align:center;">
        <div class="hud-label">Mystery Sign Test Machine</div>
        <div style="display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;margin-top:8px;">
          <input id="ms-a" type="number" min="-20" max="50" value="${query?.a ?? ui.msInputA}" class="btn tabular-nums" style="width:74px;text-align:center;" ${myTurn ? '' : 'disabled'} aria-label="Input a" />
          <span style="width:36px;height:36px;border-radius:50%;background:#26292B;color:#FFF;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;">?</span>
          <input id="ms-b" type="number" min="-20" max="50" value="${query?.b ?? ui.msInputB}" class="btn tabular-nums" style="width:74px;text-align:center;" ${myTurn ? '' : 'disabled'} aria-label="Input b" />
          <button id="btn-ms-query" class="btn btn-accent" ${myTurn ? '' : 'disabled'}>Test Inputs →</button>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin-top:12px;">
          ${view.hints.length === 0
            ? '<span style="font-size:12px;color:var(--color-text-secondary);">No hints queried yet this round.</span>'
            : view.hints.map((h) => `<span class="badge tabular-nums" style="font-size:13px;padding:5px 10px;background:var(--color-bg-surface);"><strong>${h.a}</strong> ? <strong>${h.b}</strong> = <strong style="color:var(--color-line-1);">${h.out}</strong></span>`).join('')}
        </div>
      </div>

      <div>
        <div class="hud-label">Candidate Formula Bank (Click to Guess — Ruled-Out Formulas Dimmed)</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(min(100%, 175px), 1fr));gap:8px;margin-top:8px;">
          ${view.formulas.map((f) => {
            const isWrong = (view.wrongGuesses || []).includes(f.id);
            return `
              <button class="btn btn-sm" style="justify-content:center;font-family:var(--font-mono);${isWrong ? 'text-decoration:line-through;opacity:0.42;border-color:var(--color-error);' : ''}" data-ms-guess="${f.id}" ${myTurn && !isWrong ? '' : 'disabled'}>
                ${f.label}
              </button>
            `;
          }).join('')}
        </div>
      </div>

      ${view.history?.length ? renderLogBox('Deduction Log', view.history) : ''}
    `;

    if (myTurn) {
      container.querySelector('#btn-ms-query')?.addEventListener('click', () => {
        ui.msInputA = Number(container.querySelector('#ms-a')?.value || 0);
        ui.msInputB = Number(container.querySelector('#ms-b')?.value || 0);
        onAction({ type: 'QUERY', a: ui.msInputA, b: ui.msInputB });
      });
      container.querySelectorAll('button[data-ms-guess]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'GUESS', formulaId: b.dataset.msGuess }));
      });
    }
    return;
  }

  // 2. 5:5 GAME (Visual 10-Guest Split Chamber)
  const lastEntry = view.history?.[view.history.length - 1];
  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: `Round ${view.round} / ${view.totalRounds} · 10 Secret Guests`,
      promptText: isFinished
        ? 'Match Complete!'
        : myTurn
          ? 'Select a Yes/No trait question aiming to divide the 10 guests into an exact 5 YES : 5 NO split (+1 pt)!'
          : `${activePlayer?.displayName} is querying the 10 guests...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Your 5:5 Hits',
      rightMetricValue: `${view.scores[humanId]} pts`,
    })}

    <div class="surface-card" style="background:var(--color-bg-primary);text-align:center;margin-bottom:16px;">
      <div class="hud-label">10-Guest Response Chamber</div>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0;">
        ${Array.from({ length: 10 }, (_, i) => {
          const lit = lastEntry?.isExact55 && i < 5;
          return `<div style="width:40px;height:48px;border-radius:8px;border:2px solid var(--color-stroke-default);background:${lit ? '#008D4C' : '#FFFFFF'};color:${lit ? '#FFF' : '#26292B'};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;">G${i + 1}</div>`;
        }).join('')}
      </div>
      ${lastEntry ? `<div style="font-size:12.5px;font-weight:600;color:${lastEntry.isExact55 ? 'var(--color-valid-move)' : 'var(--color-text-secondary)'};">
        Last Query ("HAS ${lastEntry.trait}") → ${lastEntry.isExact55 ? 'EXACT 5:5 SPLIT! (+1 pt)' : 'Imbalanced Split (0 pts)'}
      </div>` : ''}
    </div>

    ${myTurn ? `
      <div class="hud-label">Select Trait Question</div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
        ${legalActions.map((a, idx) => `
          <button class="btn btn-accent" data-ff-idx="${idx}">Do 5 guests have: ${a.trait.replace('_', ' ').toUpperCase()}?</button>
        `).join('')}
      </div>
    ` : ''}
  `;

  if (myTurn) {
    container.querySelectorAll('button[data-ff-idx]').forEach((b) => {
      b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.ffIdx)]));
    });
  }
}
