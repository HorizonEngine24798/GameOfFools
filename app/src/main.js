import { loadPlatformData } from './data/catalog.js';
import { PLAYABLE_GAMES } from './core/registry.js';
import { MatchRunner } from './core/runner.js';
import { makePlayerMeta } from './core/types.js';
import { getMatchVariant } from './core/gameVariants.js';
import { playMatchSound, soundFx } from './ui/sound.js';
import { installPreferences } from './ui/preferences.js';
import { openSoloSetup } from './ui/matchSetup.js';
import { renderLobby } from './ui/lobby.js';
import { renderGameView } from './ui/gameView.js';
import { buildTutorial, renderTutorial } from './ui/tutorial.js';
import { renderAiLabView, runQueryHooksIfPresent } from './ui/aiLabView.js';
import { renderMultiplayerView } from './ui/multiplayerView.js';
import { renderSurvivalLabView } from './ui/survivalLabView.js';
import { LanMultiplayerClient, RemoteSeatRunner } from './multiplayer/lanClient.js';

const appState = {
  allGames: [],
  themeModes: null,
  themeMode: 'faithful',
  filter: 'all',
  selectedDifficulty: 'medium',
  screen: 'lobby', // 'lobby' | 'tutorial' | 'game' | 'multiplayer' | 'survival' | 'ailab'
  playMode: 'solo', // 'solo' | 'lan' | 'hotseat'
  runner: null,
  practice: null,
  variant: '',
  tutorial: null,
  humanId: 'p1',
  hotseatUnlockedFor: null,
  lastHotseatHumanId: 'p1',
  lanClient: null,
  lanRunner: null,
  botTimer: null,
  testResults: null,
  benchmarkResults: null,
  benchmarkGameId: 'black_and_white',
};

const rootEl = document.getElementById('app-root');
const btnBackLobby = document.getElementById('btn-back-lobby');
const navLobby = document.getElementById('nav-lobby');
const navMultiplayer = document.getElementById('nav-multiplayer');
const brandHome = document.getElementById('brand-home');
const preferences = installPreferences(document.getElementById('app-preferences'), {
  onNames: (mode) => { appState.themeMode = mode; render(); },
});

function updateTopbar() {
  preferences.setNames(appState.themeMode);
  preferences.updateSound();
  btnBackLobby.hidden = appState.screen !== 'game';
  btnBackLobby.textContent = appState.playMode === 'lan' ? 'Room lobby' : 'Leave table';

  const playing = appState.screen === 'game';
  const solo = ['lobby', 'tutorial'].includes(appState.screen) || (playing && appState.playMode === 'solo');
  const multi = appState.screen === 'multiplayer' || (playing && appState.playMode !== 'solo');
  navLobby.classList.toggle('active', solo);
  navMultiplayer.classList.toggle('active', multi);
  navLobby.setAttribute('aria-pressed', String(solo));
  navMultiplayer.setAttribute('aria-pressed', String(multi));
}

function focusScreen() {
  window.scrollTo(0, 0);
  rootEl.focus({ preventScroll: true });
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

function dispatchLanViewsFromHost(runner) {
  const lan = appState.lanClient;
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

function watchMatch(runner, { hotseat = false, lan = false } = {}) {
  runner.subscribe((_, events, action, actor) => {
    if (lan && appState.lanRunner === runner) dispatchLanViewsFromHost(runner);
    if (appState.runner !== runner) return;
    if (lan && appState.screen !== 'game') return;
    if (hotseat && runner.state.turnPlayerId !== appState.hotseatUnlockedFor) appState.hotseatUnlockedFor = null;
    const viewerId = hotseat ? null : appState.humanId;
    playMatchSound({
      results: runner.getResults(), viewerId, action, events,
      isYourTurn: actor !== viewerId && runner.state.turnPlayerId === viewerId,
    });
    render();
    scheduleBotIfNeeded();
  });
}

function startGame(gameId, options = {}) {
  clearTimers();
  const { minPlayers } = PLAYABLE_GAMES[gameId].module;
  const {
    seed = Math.floor(Date.now() % 1000000), practice = false, variant = '', count = minPlayers,
    config = getMatchVariant(gameId, variant)?.config || {},
  } = options;
  const difficulty = practice ? 'easy' : options.difficulty || appState.selectedDifficulty;
  const players = Array.from({ length: count }, (_, i) =>
    makePlayerMeta(i, i === 0 ? 'You' : `AI ${i}`, i !== 0, difficulty)
  );
  const runner = new MatchRunner({ gameId, players, seed, config,
    soloAdvantageBuyer: !practice && minPlayers >= 3 ? 'p1' : null });

  watchMatch(runner);
  appState.playMode = 'solo';
  appState.practice = practice ? { seed, config } : null;
  appState.variant = variant;
  appState.tutorial = null;
  appState.humanId = 'p1';
  appState.runner = runner;
  appState.screen = 'game';
  soundFx.play('deal');
  render();
  focusScreen();
  scheduleBotIfNeeded();
}

function startHotseatMatch({ gameId, humanNames, extraBots, botDifficulty, variant = '' }) {
  clearTimers();
  const players = [];
  humanNames.forEach((nm, idx) => {
    const name = nm.replace(/[<>&"]/g, '').trim() || `Player ${idx + 1}`;
    players.push(makePlayerMeta(idx, name, false, botDifficulty));
  });
  for (let b = 0; b < extraBots; b++) {
    const seatIdx = humanNames.length + b;
    players.push(makePlayerMeta(seatIdx, `AI Bot ${b + 1}`, true, botDifficulty));
  }

  const seed = Math.floor(Date.now() % 1000000);
  const runner = new MatchRunner({ gameId, players, seed, config: getMatchVariant(gameId, variant)?.config });
  const firstTurn = runner.state.turnPlayerId;
  const firstHuman = players.find((p) => p.id === firstTurn && !p.isBot) || players[0];

  appState.playMode = 'hotseat';
  appState.practice = null;
  appState.variant = variant;
  appState.humanId = firstHuman.id;
  appState.lastHotseatHumanId = firstHuman.id;
  appState.hotseatUnlockedFor = firstTurn === firstHuman.id ? firstHuman.id : null;
  appState.runner = runner;
  appState.screen = 'game';

  watchMatch(runner, { hotseat: true });

  soundFx.play('deal');
  render();
  focusScreen();
  scheduleBotIfNeeded();
}

function showLanTable() {
  const lan = appState.lanClient;
  if (!lan?.room || !appState.lanRunner) return;
  clearTimers();
  appState.playMode = 'lan';
  appState.practice = null;
  appState.variant = lan.room.variant;
  appState.humanId = lan.seatId || 'p1';
  appState.runner = appState.lanRunner;
  appState.screen = 'game';
  render();
  focusScreen();
  if (lan.isHost) scheduleBotIfNeeded();
}

function startLanMatchAsHost() {
  const lan = appState.lanClient;
  if (!lan?.isHost || !lan.room) return;

  const room = lan.room;
  const gameId = room.gameId;
  const players = room.seats.map((s, idx) =>
    makePlayerMeta(idx, s.name, Boolean(s.isBot), s.difficulty || room.botDifficulty || 'medium')
  );
  const seed = Math.floor(Date.now() % 1000000);
  const runner = new MatchRunner({ gameId, players, seed, config: getMatchVariant(gameId, room.variant)?.config });

  appState.lanRunner = runner;
  watchMatch(runner, { lan: true });
  soundFx.play('deal');
  dispatchLanViewsFromHost(runner);
  showLanTable();
}

function handleLanEvent(ev) {
  const lan = appState.lanClient;
  if (!lan) return;

  if (ev.type === 'REMOTE_ACTION' && lan.isHost && appState.lanRunner?.state) {
    try {
      appState.lanRunner.submitHumanAction(ev.seatId, ev.action);
    } catch (_) {}
    return;
  }

  if (ev.type === 'GAME_VIEW' && !lan.isHost) {
    const payload = ev.payload;
    if (!payload) return;
    const previous = appState.lanRunner;
    const atLanTable = appState.screen === 'game' && appState.playMode === 'lan';
    if (previous instanceof RemoteSeatRunner && previous.seatId === ev.seatId) {
      previous.updatePayload(payload.gameId, payload);
    } else {
      appState.lanRunner = new RemoteSeatRunner(
        payload.gameId,
        ev.seatId,
        payload,
        (act) => lan.submitRemoteAction(act)
      );
    }
    if (atLanTable && previous === appState.lanRunner) {
      playMatchSound({ results: payload.results, viewerId: ev.seatId, isYourTurn: payload.view.turnPlayerId === ev.seatId });
      render();
    } else if (atLanTable || (!previous && appState.screen === 'multiplayer')) {
      soundFx.play('deal');
      showLanTable();
    } else if (appState.screen === 'multiplayer') {
      render();
    }
    return;
  }

  if (ev.type === 'SEAT_SWITCHED' && appState.playMode === 'lan') {
    appState.humanId = ev.seatId;
    render();
    return;
  }

  if (['LEFT_ROOM', 'KICKED'].includes(ev.type) || (ev.type === 'ROOM_STATE' && ev.room?.status === 'waiting')) {
    appState.lanRunner = null;
    if (appState.playMode === 'lan' && appState.screen === 'game') {
      clearTimers();
      appState.runner = null;
      appState.screen = 'multiplayer';
      render();
      focusScreen();
      return;
    }
  }

  if (appState.screen === 'multiplayer' || (appState.screen === 'game' && appState.playMode === 'lan' && ev.type === 'CHAT_EVENT')) {
    if (ev.type === 'CHAT_EVENT') soundFx.play('chat');
    render();
  }
}

function openTutorial(gameId, sourceButton = null) {
  clearTimers();
  const fromMatch = appState.screen === 'game' && appState.playMode === 'solo';
  const returnTo = sourceButton ? { scroll: window.scrollY, featured: Boolean(sourceButton.closest('.club-hero')) } : null;
  appState.tutorial = { ...buildTutorial(gameId), fromMatch, returnTo };
  appState.screen = 'tutorial';
  soundFx.play('select');
  render();
  focusScreen();
}

function chooseSoloSetup(gameId, trigger) {
  openSoloSetup(trigger, gameId, appState, appState.selectedDifficulty, (options) => startGame(gameId, options));
}

function render() {
  updateTopbar();
  if (appState.screen === 'tutorial') {
    const { gameId, seed, config, fromMatch, returnTo } = appState.tutorial;
    renderTutorial(rootEl, appState, {
      onPlay: (event) => {
        if (fromMatch) {
          appState.tutorial = null;
          appState.screen = 'game';
          render();
          focusScreen();
          rootEl.querySelector('#btn-how-to-play')?.focus({ preventScroll: true });
          soundFx.play('select');
          scheduleBotIfNeeded();
        } else {
          chooseSoloSetup(gameId, event.currentTarget);
        }
      },
      onPractice: fromMatch ? null : () => startGame(gameId, { seed, practice: true, config }),
      onBack: () => {
        appState.tutorial = null;
        appState.screen = 'lobby';
        render();
        if (returnTo) {
          window.scrollTo(0, returnTo.scroll);
          const section = returnTo.featured ? '.club-hero' : '.catalog-grid';
          rootEl.querySelector(`${section} [data-practice="${gameId}"]`)?.focus({ preventScroll: true });
        } else {
          focusScreen();
        }
      },
    });
    return;
  }
  if (appState.screen === 'game' && appState.runner) {
    renderGameView(rootEl, appState, {
      onHowToPlay: appState.playMode === 'solo' ? () => openTutorial(appState.runner.entry.module.id) : null,
      onPlayFull: (event) => chooseSoloSetup(appState.runner.entry.module.id, event.currentTarget),
      onRematch: () => {
        if (appState.practice) {
          startGame(appState.runner.entry.module.id, { ...appState.practice, practice: true });
        } else if (appState.playMode === 'lan' && appState.lanClient?.isHost) {
          startLanMatchAsHost();
        } else if (appState.playMode === 'lan') {
          return;
        } else if (appState.playMode === 'hotseat') {
          const humans = appState.runner.state.players.filter((p) => !p.isBot).map((p) => p.displayName);
          const bots = appState.runner.state.players.filter((p) => p.isBot);
          startHotseatMatch({
            gameId: appState.runner.entry.module.id,
            humanNames: humans,
            extraBots: bots.length,
            botDifficulty: bots[0]?.difficulty || appState.selectedDifficulty,
            variant: appState.variant,
          });
        } else {
          const { module, state } = appState.runner;
          startGame(module.id, { count: state.players.length, difficulty: state.players[0].difficulty, variant: appState.variant });
        }
      },
      onUnlockHotseat: (pid) => {
        appState.hotseatUnlockedFor = pid;
        render();
      },
      onOpenLanLobby: () => {
        clearTimers();
        appState.screen = 'multiplayer';
        render();
        focusScreen();
      },
    });
    return;
  }
  if (appState.screen === 'multiplayer') {
    renderMultiplayerView(rootEl, appState, {
      onStartLanMatch: () => startLanMatchAsHost(),
      onResumeLanMatch: showLanTable,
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
    onPractice: openTutorial,
    onStartGame: chooseSoloSetup,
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
  focusScreen();
}

function openLobby() {
  clearTimers();
  appState.screen = 'lobby';
  soundFx.play('select');
  render();
  focusScreen();
}

navLobby?.addEventListener('click', openLobby);
brandHome?.addEventListener('click', openLobby);
navMultiplayer?.addEventListener('click', () => {
  soundFx.play('select');
  openMultiplayerScreen();
});
document.addEventListener('keydown', (event) => {
  if (appState.screen !== 'tutorial' || event.defaultPrevented || event.isComposing
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  if (document.querySelector('dialog[open]')) return;
  const target = event.target;
  if (target !== document.body && !rootEl.contains(target)) return;
  if (target.closest('input, select, textarea, [contenteditable]')) return;

  const direction = event.key === 'ArrowRight' ? 'next' : 'back';
  const button = rootEl.querySelector(`[data-tutorial-nav="${direction}"]`);
  if (button && !button.disabled) {
    event.preventDefault();
    button.click();
  }
});
btnBackLobby.addEventListener('click', () => {
  clearTimers();
  soundFx.play('select');
  if (appState.playMode === 'lan' && appState.lanClient?.room) {
    appState.screen = 'multiplayer';
  } else {
    appState.runner = null;
    appState.screen = appState.playMode === 'hotseat' ? 'multiplayer' : 'lobby';
  }
  render();
  focusScreen();
});

async function init() {
  const data = await loadPlatformData();
  appState.allGames = data.allGames;
  appState.themeModes = data.themeModes;

  const params = new URLSearchParams(window.location.search);
  if (params.get('theme') === 'imaginative') appState.themeMode = 'imaginative';
  const difficulty = params.get('diff');
  if (['easy', 'medium', 'hard', 'impossible'].includes(difficulty)) appState.selectedDifficulty = difficulty;
  if (runQueryHooksIfPresent(params, appState, { startGame, render, clearTimers, rootEl })) {
    return;
  }
  if (params.get('room') || params.get('mode') === 'multiplayer') {
    openMultiplayerScreen(params.get('room'));
    return;
  }
  if (params.get('survival') === '1') {
    appState.screen = 'survival';
    render();
    return;
  }
  if (Object.hasOwn(PLAYABLE_GAMES, params.get('tutorial'))) {
    openTutorial(params.get('tutorial'));
    return;
  }
  if (Object.hasOwn(PLAYABLE_GAMES, params.get('game'))) {
    startGame(params.get('game'), { seed: 4242 });
    return;
  }
  render();
}

init().catch(() => {
  rootEl.innerHTML = '<p class="surface-card" role="alert">Games could not load. Reload this page to try again.</p>';
});
