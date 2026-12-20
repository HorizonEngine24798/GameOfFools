import { loadPlatformData, localizeGameName } from './data/catalog.js';
import { getRulesDoc } from './data/rulesDocs.js';
import { PLAYABLE_GAMES } from './core/registry.js';
import { MatchRunner } from './core/runner.js';
import { makePlayerMeta, soundFx } from './core/types.js';
import { renderLobby } from './ui/lobby.js';
import { renderPlayerStrip, renderBroadcastOutcomeCard } from './ui/components.js';
import { captureFlipSnapshot, playFlipTransition } from './ui/animator.js';
import { runAllTests, runDifficultyBenchmark, runPairBenchmark } from './tests/suite.js';

import { renderBlackAndWhiteBoard } from './ui/boards/blackAndWhiteBoard.js';
import { renderTwelveChessBoard } from './ui/boards/twelveChessBoard.js';
import { renderMonorailBoard } from './ui/boards/monorailBoard.js';
import { renderMemoryMazeBoard } from './ui/boards/memoryMazeBoard.js';
import { renderBettingRpsBoard } from './ui/boards/bettingRpsBoard.js';
import { renderGyulHapBoard } from './ui/boards/gyulHapBoard.js';
import { renderLaserChessBoard } from './ui/boards/laserChessBoard.js';
import { renderNumberChessBoard } from './ui/boards/numberChessBoard.js';
import { renderNineMensMorrisBoard } from './ui/boards/nineMensMorrisBoard.js';
import { renderYutnoriBoard } from './ui/boards/yutnoriBoard.js';
import { renderPokerTableBoard } from './ui/boards/pokerTableBoard.js';
import { renderAuctionAndTileBoard } from './ui/boards/auctionAndTileBoard.js';
import { renderMemoryAndLogicBoard } from './ui/boards/memoryAndLogicBoard.js';
import { renderMultiplayerArenaBoard } from './ui/boards/multiplayerArenaBoard.js';

// Explicit visual board mapping for ALL 45 games (zero plaintext fallback!)
const BOARD_RENDERERS = {
  // Spatial / Grid / Graph Boards
  black_and_white: renderBlackAndWhiteBoard,
  twelve_chess: renderTwelveChessBoard,
  monorail: renderMonorailBoard,
  memory_maze: renderMemoryMazeBoard,
  betting_rps: renderBettingRpsBoard,
  gyul_hap: renderGyulHapBoard,
  laser_chess: renderLaserChessBoard,
  number_chess: renderNumberChessBoard,
  nine_mens_morris: renderNineMensMorrisBoard,
  strategy_yutnori: renderYutnoriBoard,
  doubt_yutnori: renderYutnoriBoard,

  // 2D Stadium Poker & Wagering Table (All Seats Visible)
  indian_poker: renderPokerTableBoard,
  indian_holdem: renderPokerTableBoard,
  double_sided_poker: renderPokerTableBoard,
  seed_poker: renderPokerTableBoard,
  coop_holdem: renderPokerTableBoard,
  equation_hi_lo: renderPokerTableBoard,
  sun_moon_star: renderPokerTableBoard,

  // Auctions, Schedules & Tile Combinatorics
  black_and_white_2: renderAuctionAndTileBoard,
  betting_black_and_white: renderAuctionAndTileBoard,
  quattro: renderAuctionAndTileBoard,
  minus_auction: renderAuctionAndTileBoard,
  chain_auction: renderAuctionAndTileBoard,
  expression_auction: renderAuctionAndTileBoard,
  how_much: renderAuctionAndTileBoard,
  formula_game: renderAuctionAndTileBoard,

  // Memory & Deduction Machines
  hexagon: renderMemoryAndLogicBoard,
  same_picture_number_hunt: renderMemoryAndLogicBoard,
  mystery_sign: renderMemoryAndLogicBoard,
  five_five_game: renderMemoryAndLogicBoard,

  // 7–16 Player Visual Maps, Markets, Tracks & Social Rings
  food_chain_game: renderMultiplayerArenaBoard,
  zombie_game: renderMultiplayerArenaBoard,
  '1_2_3_game': renderMultiplayerArenaBoard,
  abundance_and_famine: renderMultiplayerArenaBoard,
  scamming_horse_race: renderMultiplayerArenaBoard,
  open_pass: renderMultiplayerArenaBoard,
  fruit_store: renderMultiplayerArenaBoard,
  jury_game: renderMultiplayerArenaBoard,
  middle_race: renderMultiplayerArenaBoard,
  swords_and_shields: renderMultiplayerArenaBoard,
  miner_game: renderMultiplayerArenaBoard,
  stormy_stock_market: renderMultiplayerArenaBoard,
  virus_game: renderMultiplayerArenaBoard,
  rules_race: renderMultiplayerArenaBoard,
  distribution_game: renderMultiplayerArenaBoard,
};

const appState = {
  allGames: [],
  themeModes: null,
  broadcastMatches: [],
  themeMode: 'faithful',
  filter: 'playable',
  selectedDifficulty: 'medium',
  screen: 'lobby', // 'lobby' | 'game' | 'ailab'
  runner: null,
  humanId: 'p1',
  showSpoiler: false,
  botTimer: null,
  testResults: null,
  benchmarkResults: null,
  benchmarkGameId: 'black_and_white',
};

const rootEl = document.getElementById('app-root');
const btnThemeFaithful = document.getElementById('btn-theme-faithful');
const btnThemeImaginative = document.getElementById('btn-theme-imaginative');
const btnSound = document.getElementById('btn-sound');
const btnBackLobby = document.getElementById('btn-back-lobby');

function updateTopbar() {
  btnThemeFaithful.classList.toggle('active', appState.themeMode === 'faithful');
  btnThemeImaginative.classList.toggle('active', appState.themeMode === 'imaginative');
  btnSound.textContent = soundFx.enabled ? 'Sound: ON' : 'Sound: OFF';
  btnBackLobby.style.display = appState.screen === 'lobby' ? 'none' : 'inline-flex';
}

function clearTimers() {
  if (appState.botTimer) { clearTimeout(appState.botTimer); appState.botTimer = null; }
}

function scheduleBotIfNeeded() {
  clearTimers();
  const runner = appState.runner;
  if (!runner || runner.isTerminal()) return;
  const turnPid = runner.state.turnPlayerId;
  const turnPlayer = runner.state.players.find((p) => p.id === turnPid);
  if (turnPlayer && turnPlayer.isBot) {
    appState.botTimer = setTimeout(() => { runner.stepBotTurn(); }, 280);
  }
}

function startGame(gameId, broadcastPreset = null, fixedSeed = null) {
  clearTimers();
  const entry = PLAYABLE_GAMES[gameId];
  const mod = entry.module;
  const count = broadcastPreset?.playerCount
    ? Math.min(mod.maxPlayers, Math.max(mod.minPlayers, broadcastPreset.playerCount))
    : mod.minPlayers;

  const castNames = broadcastPreset?.players || broadcastPreset?.winners || [];
  const players = Array.from({ length: count }, (_, i) => {
    const isHuman = i === 0;
    const defaultName = isHuman ? 'You' : `AI Bot ${i}`;
    const name = castNames[i] ? (isHuman ? `${castNames[i]} (You)` : castNames[i]) : defaultName;
    return makePlayerMeta(i, name, !isHuman, appState.selectedDifficulty);
  });

  const seed = fixedSeed ?? Math.floor(Date.now() % 1000000);
  const config = broadcastPreset?.configOverrides || {};
  const runner = new MatchRunner({ gameId, players, seed, config, broadcastPreset });

  runner.subscribe((_, events) => {
    for (const ev of events) {
      if (ev.type === 'GAME_OVER') soundFx.play('win');
      else soundFx.play('confirm');
    }
    render();
    scheduleBotIfNeeded();
  });

  appState.runner = runner;
  appState.showSpoiler = false;
  appState.screen = 'game';
  render();
  scheduleBotIfNeeded();
}

function renderAlwaysVisibleHowToPlay(doc) {
  return `
    <aside class="rules-dock" aria-label="How to Play">
      <div>
        <span class="hud-label" style="color:var(--color-line-1);">How to Play · Always Visible</span>
        <div style="font-size:13.5px;font-weight:700;margin-top:2px;">${doc.objective}</div>
      </div>

      <div style="border-top:1px solid var(--color-grid-line);padding-top:8px;">
        <div class="hud-label">Setup</div>
        <div style="font-size:12.5px;color:var(--color-text-secondary);">${doc.setup}</div>
      </div>

      <div style="border-top:1px solid var(--color-grid-line);padding-top:8px;">
        <div class="hud-label">Turn Flow & Legal Actions</div>
        <ul class="rules-dock-list">
          ${doc.turnFlow.map((step) => `<li>${step}</li>`).join('')}
        </ul>
      </div>

      ${doc.special ? `
        <div class="rules-special-callout">
          <strong>Key Rule / Strategy Tip:</strong> ${doc.special}
        </div>
      ` : ''}

      <div style="border-top:1px solid var(--color-grid-line);padding-top:8px;font-size:12.5px;">
        <strong>Winning:</strong> ${doc.winCondition}
      </div>
    </aside>
  `;
}

function renderGameScreen() {
  const runner = appState.runner;
  const view = runner.getViewFor(appState.humanId);
  const legal = runner.getLegalActionsFor(appState.humanId);
  const results = runner.getResults();
  const entry = runner.entry;
  const title = localizeGameName(entry.module.id, entry.module.name, appState.themeModes, appState.themeMode);
  const doc = getRulesDoc(entry.module.id);
  const scoreMap = view.scores || view.chips || {};

  // Capture 2D FLIP bounding rects BEFORE DOM update for smooth piece/card sliding
  const flipSnapshot = captureFlipSnapshot(rootEl);

  rootEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:10px;">
      <div>
        <h2 style="margin:0;font-size:22px;font-weight:700;">${title}</h2>
        ${runner.broadcastPreset ? `<span class="badge" style="margin-top:4px;">Broadcast Setup: ${runner.broadcastPreset.show} Ep ${runner.broadcastPreset.episode}</span>` : ''}
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <span class="badge">AI Tier: ${appState.selectedDifficulty.toUpperCase()}</span>
        <button id="btn-rematch" class="btn btn-sm">Restart Match</button>
      </div>
    </div>

    ${renderPlayerStrip(view.players, view.turnPlayerId, scoreMap)}

    <div class="game-workspace">
      <div>
        <div id="board-mount" class="board-canvas"></div>
        ${results ? `
          <div class="surface-card" style="border-color:var(--color-valid-move);margin-top:14px;">
            <h3 class="hud-label" style="margin:0 0 6px 0;color:var(--color-valid-move);">Final Result</h3>
            <div style="font-size:16px;font-weight:700;">
              ${results.isDraw
                ? 'Match Tied!'
                : `Winner: ${results.winners.map((id) => view.players.find((p) => p.id === id)?.displayName).join(', ')}`}
            </div>
            ${results.reason ? `<div style="font-size:12.5px;color:var(--color-text-secondary);margin-top:4px;">${results.reason}</div>` : ''}
          </div>
          ${renderBroadcastOutcomeCard(runner.broadcastPreset, results, view.players, appState.showSpoiler)}
        ` : ''}
      </div>

      <div class="side-panel">
        ${renderAlwaysVisibleHowToPlay(doc)}
      </div>
    </div>
  `;

  const boardMount = document.getElementById('board-mount');
  const renderer = BOARD_RENDERERS[entry.module.id];
  renderer(
    boardMount,
    view,
    legal,
    (action) => runner.submitHumanAction(appState.humanId, action),
    { themeModes: appState.themeModes, themeMode: appState.themeMode, humanId: appState.humanId }
  );

  // Execute flat 2D FLIP sliding transitions
  playFlipTransition(rootEl, flipSnapshot);

  document.getElementById('btn-rematch')?.addEventListener('click', () => {
    startGame(entry.module.id, runner.broadcastPreset);
  });
  document.getElementById('btn-toggle-spoiler')?.addEventListener('click', () => {
    appState.showSpoiler = !appState.showSpoiler;
    render();
  });
}

function renderAiLabScreen() {
  const gameOptions = Object.values(PLAYABLE_GAMES).map((e) =>
    `<option value="${e.module.id}" ${appState.benchmarkGameId === e.module.id ? 'selected' : ''}>${e.module.name}</option>`
  ).join('');

  rootEl.innerHTML = `
    <div class="surface-card" style="margin-bottom:18px;">
      <h2 style="margin:0 0 6px 0;font-size:20px;">AI Lab, Leak Tests & Difficulty Benchmarks</h2>
      <p style="margin:0 0 14px 0;font-size:13px;color:var(--color-text-secondary);">
        Verify engine determinism across all 45 games, hidden-information redaction (<code>getPlayerView</code>), and head-to-head AI tier strength.
      </p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;">
        <button id="btn-run-tests" class="btn btn-primary">Run 45-Game Engine & Leak Suite</button>
        <select id="sel-bench-game" class="btn">${gameOptions}</select>
        <button id="btn-run-bench" class="btn btn-accent">Run Difficulty Ladder (16 matches/pair)</button>
      </div>
    </div>

    ${appState.testResults ? `
      <div class="surface-card" style="margin-bottom:18px;" id="autotest-results">
        <h3 class="hud-label">Automated Test Results (${appState.testResults.filter((r)=>r.passed).length}/${appState.testResults.length} Passed)</h3>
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
    render();
  });
  document.getElementById('sel-bench-game')?.addEventListener('change', (e) => { appState.benchmarkGameId = e.target.value; });
  document.getElementById('btn-run-bench')?.addEventListener('click', () => {
    appState.benchmarkResults = runDifficultyBenchmark(appState.benchmarkGameId, 16);
    render();
  });
}

function render() {
  updateTopbar();
  if (appState.screen === 'game' && appState.runner) renderGameScreen();
  else if (appState.screen === 'ailab') renderAiLabScreen();
  else {
    renderLobby(rootEl, appState, {
      onSelectDifficulty: (diff) => { appState.selectedDifficulty = diff; render(); },
      onSelectFilter: (f) => { appState.filter = f; render(); },
      onOpenAiLab: () => { appState.screen = 'ailab'; render(); },
      onStartGame: startGame,
    });
  }
}

btnThemeFaithful.addEventListener('click', () => { appState.themeMode = 'faithful'; render(); });
btnThemeImaginative.addEventListener('click', () => { appState.themeMode = 'imaginative'; render(); });
btnSound.addEventListener('click', () => { soundFx.enabled = !soundFx.enabled; updateTopbar(); });
btnBackLobby.addEventListener('click', () => {
  clearTimers();
  appState.runner = null;
  appState.screen = 'lobby';
  render();
});

async function init() {
  const data = await loadPlatformData();
  appState.allGames = data.allGames;
  appState.themeModes = data.themeModes;
  appState.broadcastMatches = data.broadcastMatches;

  const params = new URLSearchParams(window.location.search);
  if (params.get('diff')) appState.selectedDifficulty = params.get('diff');
  if (params.get('autotest') === '1') {
    appState.screen = 'ailab';
    appState.testResults = runAllTests();
    render();
    return;
  }
  if (params.get('multibench')) {
    const gids = params.get('multibench').split(',').map((s) => s.trim()).filter((g) => PLAYABLE_GAMES[g]);
    const n = Number(params.get('n') || 16);
    const out = document.createElement('pre');
    out.id = 'multibench-json';
    const report = {};
    for (const g of gids) {
      try {
        report[g] = runDifficultyBenchmark(g, n);
      } catch (e) {
        report[g] = { error: String(e && e.stack || e) };
      }
    }
    out.textContent = JSON.stringify(report, null, 2);
    document.body.innerHTML = '';
    document.body.appendChild(out);
    return;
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
        if (!html.includes('How to Play') || !html.includes('Turn Flow &amp; Legal Actions') && !html.includes('Turn Flow & Legal Actions') || !html.includes('Winning:')) {
          issues.push('MISSING_ALWAYS_VISIBLE_RULES_DOCK');
        }
        if (html.includes('AI Strategy Inspector')) issues.push('AI_INSPECTOR_BLOAT');
        if (html.includes('setup-overlay')) issues.push('SETUP_OVERLAY_PRESENT');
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
          // Advance both players past memorize to verify answering phase strictly masks digits in DOM!
          let st = appState.runner.state;
          const mod = PLAYABLE_GAMES.hexagon.module;
          for (const pl of st.players) st = mod.applyAction(st, pl.id, { type: 'FINISH_MEMORIZE' }).nextState;
          appState.runner.state = st;
          renderGameScreen();
          clearTimers();
          const ansView = appState.runner.getViewFor(appState.humanId);
          if (ansView.digits !== null) issues.push('HEXAGON_VIEW_DIGITS_NOT_NULL');
          const hexTexts = Array.from(document.getElementById('board-mount').querySelectorAll('svg text')).map((t) => t.textContent.trim());
          if (hexTexts.some((t) => /^\(\d\)$/.test(t))) issues.push('HEXAGON_ANSWERING_DOM_LEAKED_DIGIT');
        }
      } catch (e) {
        issues.push('RENDER_THROW: ' + String(e && e.message || e));
      }
      if (issues.length === 0) audit.clean++;
      else audit.defects[gid] = issues;
    }
    clearTimers();
    const out = document.createElement('pre');
    out.id = 'domaudit-json';
    out.textContent = JSON.stringify(audit, null, 2);
    document.body.innerHTML = '';
    document.body.appendChild(out);
    return;
  }
  if (params.get('pairbench')) {
    // Headless JSON hook: ?pairbench=<gameId>&a=<tier>&b=<tier>&n=<matches>&seed=<offset>
    const gid = params.get('pairbench');
    const out = document.createElement('pre');
    out.id = 'pairbench-json';
    try {
      const res = runPairBenchmark(gid, params.get('a') || 'impossible', params.get('b') || 'hard',
        Number(params.get('n') || 8), Number(params.get('seed') || 0));
      out.textContent = JSON.stringify(res);
    } catch (e) {
      out.textContent = JSON.stringify({ error: String(e && e.stack || e) });
    }
    document.body.innerHTML = '';
    document.body.appendChild(out);
    return;
  }
  if (params.get('autobench')) {
    const gid = params.get('autobench');
    if (PLAYABLE_GAMES[gid]) {
      appState.screen = 'ailab';
      appState.benchmarkGameId = gid;
      appState.benchmarkResults = runDifficultyBenchmark(gid, Number(params.get('n') || 16));
      render();
      return;
    }
  }
  if (params.get('game') && PLAYABLE_GAMES[params.get('game')]) {
    startGame(params.get('game'), null, 4242);
    return;
  }
  render();
}

init();
