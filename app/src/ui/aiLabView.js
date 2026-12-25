import { PLAYABLE_GAMES } from '../core/registry.js';
import { runAllTests, runDifficultyBenchmark, runPairBenchmark } from '../tests/suite.js';

export function renderAiLabView(rootEl, appState, onReRender) {
  const gameOptions = Object.values(PLAYABLE_GAMES).map((e) =>
    `<option value="${e.module.id}" ${appState.benchmarkGameId === e.module.id ? 'selected' : ''}>${e.module.name}</option>`
  ).join('');

  rootEl.innerHTML = `
    <div class="surface-card" style="margin-bottom:18px;">
      <h2 style="margin:0 0 6px 0;font-size:20px;">AI Lab, Leak Tests &amp; Difficulty Benchmarks</h2>
      <p style="margin:0 0 14px 0;font-size:13px;color:var(--color-text-secondary);">
        Verify engine determinism across all 45 games, hidden-information redaction (<code>getPlayerView</code>), and mirror-seeded head-to-head AI tier strength.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
        <button id="btn-run-tests" class="btn btn-primary">Run 45-Game Engine &amp; Leak Suite</button>
        <select id="sel-bench-game" class="btn" aria-label="Select game for benchmark">${gameOptions}</select>
        <button id="btn-run-bench" class="btn btn-accent">Run Difficulty Ladder (16 matches/pair)</button>
      </div>
    </div>

    ${appState.testResults ? `
      <div class="surface-card" style="margin-bottom:18px;" id="autotest-results">
        <h3 class="hud-label">Automated Test Results (${appState.testResults.filter((r) => r.passed).length}/${appState.testResults.length} Passed)</h3>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${appState.testResults.map((r) => `
            <div class="event-log-item" style="border-left-color:${r.passed ? 'var(--color-valid-move)' : 'var(--color-error)'};display:flex;justify-content:space-between;gap:10px;">
              <span><strong>${r.name}</strong> — ${r.detail}</span>
              <strong style="color:${r.passed ? 'var(--color-valid-move)' : 'var(--color-error)'};">${r.passed ? 'PASS' : 'FAIL'}</strong>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    ${appState.benchmarkResults ? `
      <div class="surface-card" id="autobench-results">
        <h3 class="hud-label">Difficulty Ladder Results — ${PLAYABLE_GAMES[appState.benchmarkGameId].module.name}</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="text-align:left;border-bottom:2px solid var(--color-border-crisp);">
              <th style="padding:8px;">Matchup</th>
              <th style="padding:8px;">Wins (A)</th>
              <th style="padding:8px;">Wins (B)</th>
              <th style="padding:8px;">Draws</th>
              <th style="padding:8px;">Win Rate (A)</th>
            </tr>
          </thead>
          <tbody>
            ${appState.benchmarkResults.map((row) => `
              <tr style="border-bottom:1px solid var(--color-grid-line);">
                <td style="padding:8px;"><strong>${row.matchup}</strong></td>
                <td class="tabular-nums" style="padding:8px;">${row.winsA}</td>
                <td class="tabular-nums" style="padding:8px;">${row.winsB}</td>
                <td class="tabular-nums" style="padding:8px;">${row.draws}</td>
                <td class="tabular-nums" style="padding:8px;"><strong>${row.winRateA}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : ''}
  `;

  document.getElementById('btn-run-tests')?.addEventListener('click', () => {
    appState.testResults = runAllTests();
    onReRender();
  });
  document.getElementById('sel-bench-game')?.addEventListener('change', (e) => {
    appState.benchmarkGameId = e.target.value;
  });
  document.getElementById('btn-run-bench')?.addEventListener('click', () => {
    appState.benchmarkResults = runDifficultyBenchmark(appState.benchmarkGameId, 16);
    onReRender();
  });
}

function writeJsonPre(id, payload) {
  const out = document.createElement('pre');
  out.id = id;
  out.textContent = JSON.stringify(payload, null, 2);
  document.body.innerHTML = '';
  document.body.appendChild(out);
}

/**
 * Handles URL query test/audit hooks (?autotest=1, ?domaudit=1, ?multibench=, ?pairbench=, ?autobench=).
 * Returns true if a query hook handled the page render.
 */
export function runQueryHooksIfPresent(params, appState, { startGame, render, clearTimers, rootEl }) {
  if (params.get('autotest') === '1') {
    appState.screen = 'ailab';
    appState.testResults = runAllTests();
    render();
    return true;
  }

  if (params.get('multibench')) {
    const gids = params.get('multibench').split(',').map((s) => s.trim()).filter((g) => PLAYABLE_GAMES[g]);
    const n = Number(params.get('n') || 16);
    const report = {};
    for (const g of gids) {
      try {
        report[g] = runDifficultyBenchmark(g, n);
      } catch (e) {
        report[g] = { error: String((e && e.stack) || e) };
      }
    }
    writeJsonPre('multibench-json', report);
    return true;
  }

  if (params.get('domaudit') === '1') {
    const audit = { total: 0, clean: 0, defects: {} };
    for (const gid of Object.keys(PLAYABLE_GAMES)) {
      audit.total++;
      const issues = [];
      try {
        startGame(gid, null, 4242);
        clearTimers();
        const html = rootEl.innerHTML;
        const boardEl = document.getElementById('board-mount');
        if (!boardEl || boardEl.innerHTML.trim().length < 40) issues.push('EMPTY_BOARD_MOUNT');
        if (!rootEl.querySelector('.situation-banner')) issues.push('MISSING_SITUATION_BANNER');
        if (!html.includes('How to Play') || (!html.includes('Turn Flow &amp; Legal Actions') && !html.includes('Turn Flow & Legal Actions')) || !html.includes('Winning:')) {
          issues.push('MISSING_ALWAYS_VISIBLE_RULES_DOCK');
        }
        if (html.includes('AI Strategy Inspector')) issues.push('AI_INSPECTOR_BLOAT');
        if (html.includes('setup-overlay')) issues.push('SETUP_OVERLAY_PRESENT');
        if (!document.querySelector('.app-footer')?.textContent.toLowerCase().includes('fan-made')) {
          issues.push('MISSING_FAN_MADE_DISCLAIMER');
        }
        if (['indian_poker', 'indian_holdem', 'double_sided_poker', 'seed_poker', 'coop_holdem', 'equation_hi_lo', 'sun_moon_star'].includes(gid)) {
          if (!rootEl.querySelector('.poker-table-felt')) issues.push('MISSING_POKER_TABLE');
          const seats = rootEl.querySelectorAll('.poker-seat-card').length;
          if (seats < PLAYABLE_GAMES[gid].module.minPlayers) issues.push(`POKER_SEATS_${seats}_LT_MIN`);
        }
        if (gid === 'indian_poker') {
          const iv = appState.runner.getViewFor(appState.humanId);
          if (iv.visibleCards[appState.humanId] !== null) issues.push('INDIAN_POKER_SELF_CARD_LEAK');
        }
        if (gid === 'same_picture_number_hunt') {
          const sv = appState.runner.getViewFor(appState.humanId);
          if (sv.visibleTiles.some((t) => t !== null)) issues.push('SAME_PICTURE_INITIAL_TILE_LEAK');
        }
        if (gid === 'number_chess' && boardEl.innerHTML.includes('-king')) issues.push('LEAKED_KING_UID');
        if (gid === 'nine_mens_morris' && boardEl.querySelectorAll('line').length < 20) issues.push('MISSING_NMM_SVG_LINES');
        if (gid === 'hexagon') {
          let st = appState.runner.state;
          const mod = PLAYABLE_GAMES.hexagon.module;
          for (const pl of st.players) st = mod.applyAction(st, pl.id, { type: 'FINISH_MEMORIZE' }).nextState;
          appState.runner.state = st;
          render();
          clearTimers();
          const ansView = appState.runner.getViewFor(appState.humanId);
          if (ansView.digits !== null) issues.push('HEXAGON_VIEW_DIGITS_NOT_NULL');
          const hexTexts = Array.from(document.getElementById('board-mount').querySelectorAll('svg text')).map((t) => t.textContent.trim());
          if (hexTexts.some((t) => /^\(\d\)$/.test(t))) issues.push('HEXAGON_ANSWERING_DOM_LEAKED_DIGIT');
        }
      } catch (e) {
        issues.push('RENDER_THROW: ' + String((e && e.message) || e));
      }
      if (issues.length === 0) audit.clean++;
      else audit.defects[gid] = issues;
    }
    clearTimers();
    writeJsonPre('domaudit-json', audit);
    return true;
  }

  if (params.get('pairbench')) {
    const gid = params.get('pairbench');
    try {
      const res = runPairBenchmark(
        gid,
        params.get('a') || 'impossible',
        params.get('b') || 'hard',
        Number(params.get('n') || 8),
        Number(params.get('seed') || 0)
      );
      writeJsonPre('pairbench-json', res);
    } catch (e) {
      writeJsonPre('pairbench-json', { error: String((e && e.stack) || e) });
    }
    return true;
  }

  if (params.get('autobench')) {
    const gid = params.get('autobench');
    if (PLAYABLE_GAMES[gid]) {
      appState.screen = 'ailab';
      appState.benchmarkGameId = gid;
      appState.benchmarkResults = runDifficultyBenchmark(gid, Number(params.get('n') || 16));
      render();
      return true;
    }
  }

  return false;
}
