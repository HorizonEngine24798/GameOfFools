import { loadPlatformData } from './data/catalog.js';
import { PLAYABLE_GAMES } from './core/registry.js';
import { MatchRunner } from './core/runner.js';
import { makePlayerMeta, soundFx } from './core/types.js';
import { renderLobby } from './ui/lobby.js';
import { renderGameView } from './ui/gameView.js';
import { renderAiLabView, runQueryHooksIfPresent } from './ui/aiLabView.js';

const appState = {
  allGames: [],
  themeModes: null,
  broadcastMatches: [],
  themeMode: 'faithful',
  filter: 'all',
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
  if (appState.botTimer) {
    clearTimeout(appState.botTimer);
    appState.botTimer = null;
  }
}

function scheduleBotIfNeeded() {
  clearTimers();
  const runner = appState.runner;
  if (!runner || runner.isTerminal()) return;
  const turnPid = runner.state.turnPlayerId;
  const turnPlayer = runner.state.players.find((p) => p.id === turnPid);
  if (turnPlayer && turnPlayer.isBot) {
    appState.botTimer = setTimeout(() => {
      runner.stepBotTurn();
    }, 280);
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

function render() {
  updateTopbar();
  if (appState.screen === 'game' && appState.runner) {
    renderGameView(rootEl, appState, {
      onRematch: () => startGame(appState.runner.entry.module.id, appState.runner.broadcastPreset),
      onToggleSpoiler: () => {
        appState.showSpoiler = !appState.showSpoiler;
        render();
      },
    });
    return;
  }
  if (appState.screen === 'ailab') {
    renderAiLabView(rootEl, appState, render);
    return;
  }
  renderLobby(rootEl, appState, {
    onSelectDifficulty: (d) => { appState.selectedDifficulty = d; render(); },
    onSelectFilter: (f) => { appState.filter = f; render(); },
    onOpenAiLab: () => { appState.screen = 'ailab'; render(); },
    onStartGame: (gid, preset) => startGame(gid, preset),
  });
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
  if (runQueryHooksIfPresent(params, appState, { startGame, render, clearTimers, rootEl })) {
    return;
  }
  if (params.get('game') && PLAYABLE_GAMES[params.get('game')]) {
    startGame(params.get('game'), null, 4242);
    return;
  }
  render();
}

init();
