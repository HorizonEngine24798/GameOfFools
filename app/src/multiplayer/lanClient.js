import { PLAYABLE_GAMES } from '../core/registry.js';

const STORAGE_KEY = 'gof_lan_session_v1';

/**
 * Adapter that presents a remote player's strictly redacted PlayerView
 * using the same interface expected by renderGameView().
 * Remote clients NEVER possess raw game state or other seats' private views.
 */
export class RemoteSeatRunner {
  constructor(gameId, seatId, initialPayload, sendActionFn) {
    this.entry = PLAYABLE_GAMES[gameId];
    this.module = this.entry?.module;
    this.seatId = seatId;
    this.payload = initialPayload;
    this._sendAction = sendActionFn;
  }

  updatePayload(gameId, payload) {
    if (gameId && PLAYABLE_GAMES[gameId]) {
      this.entry = PLAYABLE_GAMES[gameId];
      this.module = this.entry.module;
    }
    this.payload = payload;
  }

  getViewFor() {
    return this.payload?.view || null;
  }

  getLegalActionsFor(pid) {
    if (pid !== this.seatId) return [];
    return this.payload?.legal || [];
  }

  getResults() {
    return this.payload?.results || null;
  }

  isTerminal() {
    return Boolean(this.payload?.results) || this.payload?.view?.phase === 'finished';
  }

  submitHumanAction(playerId, action) {
    if (playerId !== this.seatId) return;
    this._sendAction(action);
  }
}

export class LanMultiplayerClient {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.ws = null;
    this.connected = false;
    this.serverInfo = null;
    this.openRooms = [];
    this.room = null;
    this.seatId = null;
    this.isHost = false;
    this.reconnectToken = null;
    this.lastError = null;
    this._reconnectTimer = null;
    this._loadSession();
  }

  _loadSession() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.reconnectToken = parsed.reconnectToken || null;
        this.savedCode = parsed.code || null;
        this.savedName = parsed.playerName || '';
      }
    } catch (_) {}
  }

  _saveSession(code, token, playerName) {
    this.savedCode = code;
    this.reconnectToken = token;
    if (playerName) this.savedName = playerName;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
        code,
        reconnectToken: token,
        playerName: this.savedName || 'Player',
      }));
    } catch (_) {}
  }

  clearSession() {
    this.reconnectToken = null;
    this.savedCode = null;
    try { sessionStorage.removeItem(STORAGE_KEY); } catch (_) {}
  }

  async fetchServerInfo() {
    try {
      const res = await fetch('/api/server-info', { cache: 'no-store' });
      if (res.ok) {
        this.serverInfo = await res.json();
        this.onEvent({ type: 'SERVER_INFO', info: this.serverInfo });
        return this.serverInfo;
      }
    } catch (_) {
      this.serverInfo = { ok: false, offlineStatic: true };
    }
    return this.serverInfo;
  }

  connect(autoRejoinCode = null) {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      if (autoRejoinCode === this.savedCode && this.reconnectToken && this.ws.readyState === WebSocket.OPEN && !this.room) {
        this.joinRoom(autoRejoinCode, this.savedName || 'Player');
      }
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    let sock;
    try {
      sock = new WebSocket(url);
    } catch (err) {
      this.lastError = 'Could not open WebSocket connection. Launch with start.bat / python server.py.';
      this.onEvent({ type: 'WS_STATUS', connected: false, error: this.lastError });
      return;
    }

    this.ws = sock;
    sock.addEventListener('open', () => {
      this.connected = true;
      this.lastError = null;
      this.onEvent({ type: 'WS_STATUS', connected: true });
      this.send({ type: 'LIST_ROOMS' });

      const targetCode = this.savedCode && this.reconnectToken && (!autoRejoinCode || autoRejoinCode === this.savedCode)
        ? this.savedCode : null;
      if (targetCode && !this.room) {
        this.send({
          type: 'JOIN_ROOM',
          code: targetCode,
          playerName: this.savedName || 'Player',
          reconnectToken: this.savedCode === targetCode ? this.reconnectToken : null,
        });
      }
    });

    sock.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      this._handleServerMessage(msg);
    });

    sock.addEventListener('close', () => {
      this.connected = false;
      this.ws = null;
      this.onEvent({ type: 'WS_STATUS', connected: false });
      if (this.room && !this._reconnectTimer) {
        this._reconnectTimer = setTimeout(() => {
          this._reconnectTimer = null;
          if (this.savedCode) this.connect(this.savedCode);
        }, 1800);
      }
    });

    sock.addEventListener('error', () => {
      this.lastError = 'LAN server unreachable — make sure you started via start.bat or `python server.py`.';
    });
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  createRoom({ hostName, gameId, seatCount, botDifficulty, themeMode, variant }) {
    this.savedName = hostName || 'Host';
    this.connect();
    const attempt = () => {
      if (this.connected) {
        this.send({ type: 'CREATE_ROOM', hostName: this.savedName, gameId, seatCount, botDifficulty, themeMode, variant });
      } else {
        setTimeout(attempt, 120);
      }
    };
    attempt();
  }

  joinRoom(code, playerName) {
    const cleanCode = String(code || '').trim().toUpperCase();
    if (!cleanCode) return;
    this.savedName = playerName || this.savedName || 'Player';
    this.connect();
    const attempt = () => {
      if (this.connected) {
        this.send({
          type: 'JOIN_ROOM',
          code: cleanCode,
          playerName: this.savedName,
          reconnectToken: this.savedCode === cleanCode ? this.reconnectToken : null,
        });
      } else {
        setTimeout(attempt, 120);
      }
    };
    attempt();
  }

  configureRoom(patch) {
    this.send({ type: 'CONFIGURE_ROOM', ...patch });
  }

  renameSelf(name) {
    const clean = String(name || '').trim().slice(0, 24);
    if (!clean) return;
    this.savedName = clean;
    if (this.savedCode && this.reconnectToken) {
      this._saveSession(this.savedCode, this.reconnectToken, clean);
    }
    this.send({ type: 'PLAYER_LOBBY_ACTION', action: 'rename', name: clean });
  }

  toggleReady(explicitReady = undefined) {
    const payload = { type: 'PLAYER_LOBBY_ACTION', action: 'toggle_ready' };
    if (typeof explicitReady === 'boolean') payload.ready = explicitReady;
    this.send(payload);
  }

  switchSeat(targetSeatId) {
    this.send({ type: 'PLAYER_LOBBY_ACTION', action: 'switch_seat', targetSeatId });
  }

  suggestGame(gameId, gameTitle) {
    this.send({ type: 'PLAYER_LOBBY_ACTION', action: 'suggest_game', gameId, gameTitle });
  }

  sendChat(text) {
    this.send({ type: 'CHAT_MESSAGE', text });
  }

  dispatchViews(gameId, viewsBySeat, status = 'playing') {
    this.send({ type: 'DISPATCH_VIEWS', gameId, viewsBySeat, status });
  }

  submitRemoteAction(action) {
    this.send({ type: 'SUBMIT_ACTION', action });
  }

  leaveRoom() {
    this.send({ type: 'LEAVE_ROOM' });
    this.room = null;
    this.seatId = null;
    this.isHost = false;
    this.clearSession();
    this.onEvent({ type: 'LEFT_ROOM' });
  }

  listRooms() {
    this.send({ type: 'LIST_ROOMS' });
  }

  _handleServerMessage(msg) {
    if (msg.type === 'ROOMS_LIST') {
      this.openRooms = msg.rooms || [];
      this.onEvent(msg);
      return;
    }
    if (msg.type === 'ROOM_JOINED') {
      this.room = msg.room;
      this.seatId = msg.seatId;
      this.isHost = Boolean(msg.isHost);
      this._saveSession(msg.code, msg.reconnectToken, this.savedName);
      this.onEvent(msg);
      return;
    }
    if (msg.type === 'SEAT_SWITCHED') {
      this.seatId = msg.seatId;
      this.onEvent(msg);
      return;
    }
    if (msg.type === 'ROOM_STATE') {
      this.room = msg.room;
      this.onEvent(msg);
      return;
    }
    if (msg.type === 'CHAT_EVENT') {
      if (this.room) {
        this.room.chat = [...(this.room.chat || []), msg.entry].slice(-50);
      }
      this.onEvent(msg);
      return;
    }
    if (msg.type === 'KICKED' || msg.type === 'LEFT_ROOM') {
      this.room = null;
      this.seatId = null;
      this.isHost = false;
      this.clearSession();
      if (msg.message) this.lastError = msg.message;
      this.onEvent(msg);
      return;
    }
    if (msg.type === 'ERROR') {
      this.lastError = msg.message;
      this.onEvent(msg);
      return;
    }
    if (msg.type === 'GAME_VIEW' || msg.type === 'REMOTE_ACTION') {
      if (msg.room) this.room = msg.room;
      this.onEvent(msg);
    }
  }
}
