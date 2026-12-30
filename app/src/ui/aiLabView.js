import { PLAYABLE_GAMES } from '../core/registry.js';
import { bindGamePicker, renderGameChoice } from './gamePicker.js';
import { soundFx } from './sound.js';
import { runAllTests, runDifficultyBenchmark, runPairBenchmark } from '../tests/suite.js';

export function renderAiLabView(rootEl, appState, onReRender) {
  rootEl.innerHTML = `
    <section class="surface-card review-import">
      <div><h2>Opponent benchmarks</h2><p>Compare difficulty tiers with mirrored seeds, or check all game engines and hidden views.</p></div>
      <div class="club-actions">
        ${renderGameChoice('pick-bench-game', appState.benchmarkGameId, appState, { disabled: Boolean(appState.benchmarkJob) })}
        <button id="btn-run-bench" class="btn btn-primary" ${appState.benchmarkJob ? 'disabled' : ''}>Run difficulty ladder</button>
        <button id="btn-run-tests" class="btn" ${appState.benchmarkJob ? 'disabled' : ''}>Run engine checks</button>
        ${appState.benchmarkJob ? '<button id="btn-cancel-bench" class="btn">Cancel</button>' : ''}
      </div>
      <p id="bench-status" role="status">${appState.benchmarkJob ? 'Running…' : appState.benchmarkError || ''}</p>
    </section>

    ${appState.testResults ? `
      <div class="surface-card review-results" id="autotest-results">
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
      <div class="surface-card review-results" id="autobench-results">
        <h3 class="hud-label">Difficulty Ladder Results — ${PLAYABLE_GAMES[appState.benchmarkResultGame || appState.benchmarkGameId].module.name}</h3>
        <p>Tier A’s score counts a draw as half a win and excludes unfinished matches.</p>
        <div class="review-table-wrap">
        <table class="review-table">
          <thead>
            <tr style="text-align:left;border-bottom:2px solid var(--color-border-crisp);">
              <th style="padding:8px;">Matchup</th>
              <th style="padding:8px;">Wins (A)</th>
              <th style="padding:8px;">Wins (B)</th>
              <th style="padding:8px;">Draws</th>
              <th style="padding:8px;">Unfinished</th>
              <th style="padding:8px;">Score (A)</th>
            </tr>
          </thead>
          <tbody>
            ${appState.benchmarkResults.map((row) => `
              <tr style="border-bottom:1px solid var(--color-grid-line);">
                <td style="padding:8px;"><strong>${row.matchup}</strong></td>
                <td class="tabular-nums" style="padding:8px;">${row.winsA}</td>
                <td class="tabular-nums" style="padding:8px;">${row.winsB}</td>
                <td class="tabular-nums" style="padding:8px;">${row.draws}</td>
                <td class="tabular-nums" style="padding:8px;">${row.unfinished ?? 0}</td>
                <td class="tabular-nums" style="padding:8px;"><strong>${row.winRateA}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        </div>
      </div>
    ` : ''}
  `;

  function start(kind) {
    if (appState.benchmarkJob) return;
    const gameId = appState.benchmarkGameId;
    const job = new Worker(new URL('./benchmarkWorker.js', import.meta.url), { type: 'module' });
    appState.benchmarkJob = job;
    appState.benchmarkError = '';
    const finish = () => {
      job.terminate();
      appState.benchmarkJob = null;
      onReRender();
    };
    job.onmessage = ({ data }) => {
      const status = rootEl.querySelector('#bench-status');
      if (data.checks) {
        if (status) status.textContent = `Running engine checks… ${data.checks} complete`;
        return;
      }
      if (data.error) appState.benchmarkError = 'The run could not finish.';
      else if (kind === 'tests') appState.testResults = data.results;
      else {
        appState.benchmarkResults = data.results;
        appState.benchmarkResultGame = gameId;
      }
      soundFx.play(data.error ? 'error' : 'reveal');
      finish();
    };
    job.onerror = () => {
      appState.benchmarkError = 'The benchmark worker could not start.';
      finish();
    };
    soundFx.play('deal');
    job.postMessage({ kind, gameId });
    onReRender();
  }

  rootEl.querySelector('#btn-run-tests').addEventListener('click', () => start('tests'));
  bindGamePicker(rootEl, 'pick-bench-game', appState.benchmarkGameId, { theme: appState, onSelect: (gameId) => {
    appState.benchmarkGameId = gameId;
    onReRender();
  } });
  rootEl.querySelector('#btn-run-bench').addEventListener('click', () => start('ladder'));
  rootEl.querySelector('#btn-cancel-bench')?.addEventListener('click', () => {
    appState.benchmarkJob.terminate();
    appState.benchmarkJob = null;
    appState.benchmarkError = 'Run canceled.';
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
        startGame(gid, { seed: 4242 });
        clearTimers();
        const html = rootEl.innerHTML;
        const boardEl = document.getElementById('board-mount');
        if (!boardEl || boardEl.innerHTML.trim().length < 40) issues.push('EMPTY_BOARD_MOUNT');
        if (!rootEl.querySelector('.situation-banner')) issues.push('MISSING_SITUATION_BANNER');
        if (!rootEl.querySelector('.rules-guide details[data-guide="rules"]')
          || rootEl.querySelector('#win-condition')?.textContent !== 'Win Condition') {
          issues.push('MISSING_RULES_GUIDE');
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
