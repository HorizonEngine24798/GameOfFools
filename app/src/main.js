import { loadPlatformData } from './data/catalog.js';
import { PLAYABLE_GAMES } from './core/registry.js';
import { MatchRunner } from './core/runner.js';
import { makePlayerMeta, soundFx } from './core/types.js';
import { renderLobby } from './ui/lobby.js';
import { renderGameView } from './ui/gameView.js';
import { renderAiLabView, runQueryHooksIfPresent } from './ui/aiLabView.js';
import { renderMultiplayerView } from './ui/multiplayerView.js';
import { renderSurvivalLabView } from './ui/survivalLabView.js';
import { LanMultiplayerClient, RemoteSeatRunner } from './multiplayer/lanClient.js';

const appState = {
  allGames: [],
  themeModes: null,
  broadcastMatches: [],
  themeMode: 'faithful',
  filter: 'all',
  selectedDifficulty: 'medium',
  screen: 'lobby', // 'lobby' | 'game' | 'multiplayer' | 'survival' | 'ailab'
  playMode: 'solo', // 'solo' | 'lan' | 'hotseat'
  runner: null,
  humanId: 'p1',
  hotseatUnlockedFor: null,
  lastHotseatHumanId: 'p1',
  lanClient: null,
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
const navLobby = document.getElementById('nav-lobby');
const navMultiplayer = document.getElementById('nav-multiplayer');
const navSurvival = document.getElementById('nav-survival');
const navAilab = document.getElementById('nav-ailab');
const brandHome = document.getElementById('brand-home');

function updateTopbar() {
  btnThemeFaithful.classList.toggle('active', appState.themeMode === 'faithful');
  btnThemeImaginative.classList.toggle('active', appState.themeMode === 'imaginative');
  btnSound.textContent = soundFx.enabled ? 'Sound: ON' : 'Sound: OFF';
  btnBackLobby.style.display = appState.screen === 'game' ? 'inline-flex' : 'none';

  navLobby?.classList.toggle('active', appState.screen === 'lobby' || (appState.screen === 'game' && appState.playMode === 'solo'));
  navMultiplayer?.classList.toggle('active', appState.screen === 'multiplayer' || (appState.screen === 'game' && appState.playMode !== 'solo'));
  navSurvival?.classList.toggle('active', appState.screen === 'survival');
  navAilab?.classList.toggle('active', appState.screen === 'ailab');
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
  if (!runner || !runner.state || runner.isTerminal()) return;
  const turnPid = runner.state.turnPlayerId;
  const turnPlayer = runner.state.players.find((p) => p.id === turnPid);
  if (turnPlayer && turnPlayer.isBot) {
    appState.botTimer = setTimeout(() => {
      runner.stepBotTurn();
    }, 280);
  }
}

function dispatchLanViewsFromHost() {
  const lan = appState.lanClient;
  const runner = appState.runner;
  if (!lan || !lan.isHost || !lan.room || !runner || !runner.state) return;

  const viewsBySeat = {};
  const results = runner.getResults();
  const gid = runner.entry.module.id;
  for (const p of runner.state.players) {
    viewsBySeat[p.id] = {
      gameId: gid,
      view: runner.getViewFor(p.id),
      legal: runner.getLegalActionsFor(p.id),
      results,
    };
  }
  lan.dispatchViews(gid, viewsBySeat, 'playing');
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

  appState.playMode = 'solo';
  appState.humanId = 'p1';
  appState.runner = runner;
  appState.showSpoiler = false;
  appState.screen = 'game';
  render();
  scheduleBotIfNeeded();
}

function startHotseatMatch({ gameId, humanNames, extraBots, botDifficulty }) {
  clearTimers();
  const players = [];
  humanNames.forEach((nm, idx) => {
    players.push(makePlayerMeta(idx, nm, false, botDifficulty));
  });
  for (let b = 0; b < extraBots; b++) {
    const seatIdx = humanNames.length + b;
    players.push(makePlayerMeta(seatIdx, `AI Bot ${b + 1}`, true, botDifficulty));
  }

  const seed = Math.floor(Date.now() % 1000000);
  const runner = new MatchRunner({ gameId, players, seed });
  const firstTurn = runner.state.turnPlayerId;
  const firstHuman = players.find((p) => p.id === firstTurn && !p.isBot) || players[0];

  appState.playMode = 'hotseat';
  appState.humanId = firstHuman.id;
  appState.lastHotseatHumanId = firstHuman.id;
  appState.hotseatUnlockedFor = firstHuman.id; // First player already holds device at start
  appState.runner = runner;
  appState.showSpoiler = false;
  appState.screen = 'game';

  runner.subscribe((_, events) => {
    for (const ev of events) {
      if (ev.type === 'GAME_OVER') soundFx.play('win');
      else soundFx.play('confirm');
    }
    render();
    scheduleBotIfNeeded();
  });

  render();
  scheduleBotIfNeeded();
}

function startLanMatchAsHost() {
  const lan = appState.lanClient;
  if (!lan || !lan.isHost || !lan.room) return;
  clearTimers();

  const room = lan.room;
  const gameId = room.gameId;
  const players = room.seats.map((s, idx) =>
    makePlayerMeta(idx, s.name, Boolean(s.isBot), s.difficulty || room.botDifficulty || 'medium')
  );
  const seed = Math.floor(Date.now() % 1000000);
  const runner = new MatchRunner({ gameId, players, seed });

  appState.playMode = 'lan';
  appState.humanId = lan.seatId || 'p1';
  appState.runner = runner;
  appState.showSpoiler = false;
  appState.screen = 'game';

  runner.subscribe((_, events) => {
    for (const ev of events) {
      if (ev.type === 'GAME_OVER') soundFx.play('win');
      else soundFx.play('confirm');
    }
    dispatchLanViewsFromHost();
    render();
    scheduleBotIfNeeded();
  });

  dispatchLanViewsFromHost();
  render();
  scheduleBotIfNeeded();
}

function handleLanEvent(ev) {
  const lan = appState.lanClient;
  if (!lan) return;

  if (ev.type === 'REMOTE_ACTION' && lan.isHost && appState.playMode === 'lan' && appState.runner?.state) {
    try {
      appState.runner.submitHumanAction(ev.seatId, ev.action);
    } catch (_) {}
    return;
  }

  if (ev.type === 'GAME_VIEW' && !lan.isHost) {
    const payload = ev.payload;
    if (!payload) return;
    appState.playMode = 'lan';
    appState.humanId = ev.seatId;
    if (appState.runner instanceof RemoteSeatRunner) {
      appState.runner.updatePayload(payload.gameId, payload);
    } else {
      appState.runner = new RemoteSeatRunner(
        payload.gameId,
        ev.seatId,
        payload,
        (act) => lan.submitRemoteAction(act)
      );
    }
    appState.screen = 'game';
    soundFx.play('confirm');
    render();
    return;
  }

  if (ev.type === 'SEAT_SWITCHED') {
    appState.humanId = ev.seatId;
    render();
    return;
  }

  if (ev.type === 'ROOM_STATE' && ev.room?.status === 'waiting' && appState.playMode === 'lan' && appState.screen === 'game') {
    appState.screen = 'multiplayer';
    render();
    return;
  }

  if (appState.screen === 'multiplayer' || (appState.screen === 'game' && appState.playMode === 'lan' && ev.type === 'CHAT_EVENT')) {
    render();
  }
}

function render() {
  updateTopbar();
  if (appState.screen === 'game' && appState.runner) {
    renderGameView(rootEl, appState, {
      onRematch: () => {
        if (appState.playMode === 'lan' && appState.lanClient?.isHost) {
          startLanMatchAsHost();
        } else if (appState.playMode === 'hotseat') {
          const humans = appState.runner.state.players.filter((p) => !p.isBot).map((p) => p.displayName);
          const bots = appState.runner.state.players.filter((p) => p.isBot);
          startHotseatMatch({
            gameId: appState.runner.entry.module.id,
            humanNames: humans,
            extraBots: bots.length,
            botDifficulty: bots[0]?.difficulty || appState.selectedDifficulty,
          });
        } else {
          startGame(appState.runner.entry.module.id, appState.runner.broadcastPreset);
        }
      },
      onToggleSpoiler: () => {
        appState.showSpoiler = !appState.showSpoiler;
        render();
      },
      onUnlockHotseat: (pid) => {
        appState.hotseatUnlockedFor = pid;
        render();
      },
      onOpenLanLobby: () => {
        appState.screen = 'multiplayer';
        render();
      },
    });
    return;
  }
  if (appState.screen === 'multiplayer') {
    renderMultiplayerView(rootEl, appState, {
      onStartLanMatch: () => startLanMatchAsHost(),
      onResumeLanMatch: () => {
        if (appState.runner) {
          appState.playMode = 'lan';
          appState.screen = 'game';
          render();
        }
      },
      onStartHotseat: (cfg) => startHotseatMatch(cfg),
      onToggleSound: () => {
        soundFx.enabled = !soundFx.enabled;
        render();
      },
      onSelectTheme: (mode) => {
        appState.themeMode = mode;
        render();
      },
    });
    return;
  }
  if (appState.screen === 'survival') {
    renderSurvivalLabView(rootEl, appState, render);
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

function openMultiplayerScreen(roomCodeFromUrl = null) {
  clearTimers();
  if (!appState.lanClient) {
    appState.lanClient = new LanMultiplayerClient(handleLanEvent);
  }
  appState.lanClient.fetchServerInfo();
  appState.lanClient.connect(roomCodeFromUrl);
  appState.screen = 'multiplayer';
  render();
}

navLobby?.addEventListener('click', () => {
  clearTimers();
  appState.screen = 'lobby';
  render();
});
brandHome?.addEventListener('click', () => {
  clearTimers();
  appState.screen = 'lobby';
  render();
});
navMultiplayer?.addEventListener('click', () => openMultiplayerScreen());
navSurvival?.addEventListener('click', () => {
  clearTimers();
  appState.screen = 'survival';
  render();
});
navAilab?.addEventListener('click', () => {
  clearTimers();
  appState.screen = 'ailab';
  render();
});

btnThemeFaithful.addEventListener('click', () => { appState.themeMode = 'faithful'; render(); });
btnThemeImaginative.addEventListener('click', () => { appState.themeMode = 'imaginative'; render(); });
btnSound.addEventListener('click', () => { soundFx.enabled = !soundFx.enabled; updateTopbar(); });
btnBackLobby.addEventListener('click', () => {
  clearTimers();
  if (appState.playMode === 'lan' && appState.lanClient?.room) {
    appState.screen = 'multiplayer';
  } else {
    appState.runner = null;
    appState.screen = 'lobby';
  }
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
  if (params.get('room')) {
    openMultiplayerScreen(params.get('room'));
    return;
  }
  if (params.get('survival') === '1') {
    appState.screen = 'survival';
    render();
    return;
  }
  if (params.get('game') && PLAYABLE_GAMES[params.get('game')]) {
    startGame(params.get('game'), null, 4242);
    return;
  }
  render();
}

init();
