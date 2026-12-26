import { PLAYABLE_GAMES } from '../core/registry.js';
import { AI_DIFFICULTIES, TRANSIT_PALETTE } from '../core/types.js';
import { localizeGameName } from '../data/catalog.js';

let draftHostName = 'Host Player';
let draftJoinName = 'Guest Player';
let draftJoinCode = '';
let draftGameId = 'indian_poker';
let draftSeatCount = 2;
let draftBotDiff = 'medium';
let draftModeTab = 'lan'; // 'lan' | 'hotseat'
let hotseatCount = 2;
let hotseatBotFill = 0;
let hotseatNames = ['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6'];

export function renderMultiplayerView(container, appState, callbacks) {
  const { lanClient, themeModes, themeMode } = appState;
  const gameEntries = Object.values(PLAYABLE_GAMES);
  const selectedEntry = PLAYABLE_GAMES[draftGameId] || PLAYABLE_GAMES.indian_poker;
  const mod = selectedEntry.module;
  draftSeatCount = Math.max(mod.minPlayers, Math.min(mod.maxPlayers, draftSeatCount));
  hotseatCount = Math.max(1, Math.min(mod.maxPlayers, hotseatCount));
  const minExtraBots = Math.max(0, mod.minPlayers - hotseatCount);
  const maxExtraBots = Math.max(0, mod.maxPlayers - hotseatCount);
  hotseatBotFill = Math.max(minExtraBots, Math.min(maxExtraBots, hotseatBotFill));

  const info = lanClient?.serverInfo;
  const lanUrls = info?.lanUrls || [];
  const primaryLanUrl = lanUrls[0] || window.location.origin;

  // Active LAN Room Waiting Lobby
  if (lanClient?.room) {
    const room = lanClient.room;
    const rEntry = PLAYABLE_GAMES[room.gameId] || PLAYABLE_GAMES.indian_poker;
    const rMod = rEntry.module;
    const joinLink = `${primaryLanUrl}/?room=${room.code}`;
    const isHost = lanClient.isHost;

    container.innerHTML = `
      <div class="mp-shell">
        <div class="surface-card mp-room-banner">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:16px;">
            <div>
              <div class="hud-label" style="color:var(--color-line-1);">LAN Multiplayer Room · Your Seat: ${(lanClient.seatId || '').toUpperCase()}</div>
              <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:4px;">
                <span class="mp-room-code tabular-nums">${room.code}</span>
                <div>
                  <div style="font-size:16px;font-weight:700;">${localizeGameName(rMod.id, rMod.name, themeModes, themeMode)}</div>
                  <div style="font-size:12.5px;color:var(--color-text-secondary);">
                    Share on same Wi-Fi: <code class="mp-url-pill">${joinLink}</code>
                    <button id="btn-copy-lan-url" class="btn btn-sm" style="min-height:26px;padding:2px 8px;margin-left:6px;">Copy Link</button>
                  </div>
                </div>
              </div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              ${room.status === 'playing' ? `<button id="btn-resume-lan-match" class="btn btn-success btn-sm">Return to Active Table</button>` : ''}
              <button id="btn-leave-room" class="btn btn-danger btn-sm">Leave Room</button>
            </div>
          </div>
        </div>

        <div class="mp-room-grid">
          <!-- Left: Seats & Host Configuration -->
          <div class="surface-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
              <h3 style="margin:0;font-size:16px;">Table Seats (${room.seats.filter((s) => !s.isBot).length} Human · ${room.seats.filter((s) => s.isBot).length} AI Bot)</h3>
              ${isHost && room.status === 'waiting' ? `
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                  <label style="font-size:12px;font-weight:600;">Seats:
                    <select id="sel-room-seats" class="btn btn-sm">
                      ${Array.from({ length: rMod.maxPlayers - rMod.minPlayers + 1 }, (_, i) => rMod.minPlayers + i).map((n) =>
                        `<option value="${n}" ${room.seatCount === n ? 'selected' : ''}>${n} Seats</option>`
                      ).join('')}
                    </select>
                  </label>
                  <label style="font-size:12px;font-weight:600;">Bot Tier:
                    <select id="sel-room-botdiff" class="btn btn-sm">
                      ${AI_DIFFICULTIES.map((d) => `<option value="${d.id}" ${room.botDifficulty === d.id ? 'selected' : ''}>${d.label}</option>`).join('')}
                    </select>
                  </label>
                </div>
              ` : ''}
            </div>

            ${isHost && room.status === 'waiting' ? `
              <div style="margin-bottom:14px;">
                <label class="hud-label" style="display:block;">Selected Game</label>
                <select id="sel-room-game" class="btn" style="width:100%;justify-content:flex-start;">
                  ${gameEntries.map((e) => {
                    const gm = e.module;
                    const pLbl = gm.minPlayers === gm.maxPlayers ? `${gm.minPlayers}P` : `${gm.minPlayers}–${gm.maxPlayers}P`;
                    return `<option value="${gm.id}" ${gm.id === room.gameId ? 'selected' : ''}>${localizeGameName(gm.id, gm.name, themeModes, themeMode)} (${pLbl})</option>`;
                  }).join('')}
                </select>
              </div>
            ` : ''}

            <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(210px, 1fr));gap:10px;margin-bottom:16px;">
              ${room.seats.map((s, idx) => {
                const col = TRANSIT_PALETTE[idx % 16];
                const isMe = s.seatId === lanClient.seatId;
                return `
                  <div class="mp-seat-tile ${isMe ? 'mp-seat-me' : ''}">
                    <div style="display:flex;align-items:center;gap:9px;min-width:0;">
                      <span class="player-avatar" style="width:30px;height:30px;background:${col};font-size:12px;">${idx + 1}</span>
                      <div style="min-width:0;">
                        <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                          ${s.name}${isMe ? ' (You)' : ''}
                        </div>
                        <div style="font-size:11px;color:var(--color-text-secondary);">
                          ${s.isBot
                            ? `Open Slot / ${s.difficulty.toUpperCase()} Bot`
                            : s.connected ? (s.isHost ? 'Host · Connected' : 'Human · Connected') : 'Disconnected (Reserved)'}
                        </div>
                      </div>
                    </div>
                    ${isHost && !s.isHost && !s.isBot && room.status === 'waiting'
                      ? `<button class="btn btn-sm" style="padding:2px 7px;min-height:26px;" data-kick-seat="${s.seatId}" title="Revert to Bot">×</button>`
                      : ''}
                  </div>
                `;
              }).join('')}
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding-top:12px;border-top:1px solid var(--color-grid-line);">
              <span style="font-size:12px;color:var(--color-text-secondary);">
                Any unclaimed seats are automatically played by honest <strong>${room.botDifficulty.toUpperCase()}</strong> AI bots.
              </span>
              ${isHost
                ? `<button id="btn-start-lan-match" class="btn btn-primary">${room.status === 'playing' ? 'Restart New Match' : 'Start LAN Match →'}</button>`
                : `<span class="badge badge-playable">Waiting for Host to launch match...</span>`}
            </div>
          </div>

          <!-- Right: Room Chat -->
          <div class="surface-card" style="display:flex;flex-direction:column;justify-content:space-between;min-height:320px;">
            <div>
              <div class="hud-label">Room Table Chat</div>
              <div id="mp-chat-feed" class="event-log" style="max-height:240px;margin-bottom:10px;">
                ${(room.chat || []).map((c) => `
                  <div class="event-log-item" style="border-left-color:${c.sender === 'System' ? 'var(--color-line-1)' : 'var(--color-valid-move)'};">
                    <strong>${c.sender}:</strong> ${escapeHtml(c.text)}
                  </div>
                `).join('')}
              </div>
            </div>
            <form id="form-mp-chat" style="display:flex;gap:6px;">
              <input id="inp-mp-chat" type="text" class="search-input" style="flex:1;min-width:0;" placeholder="Message room..." maxlength="240" />
              <button type="submit" class="btn btn-accent btn-sm">Send</button>
            </form>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#btn-copy-lan-url')?.addEventListener('click', (e) => {
      navigator.clipboard?.writeText(joinLink);
      e.currentTarget.textContent = 'Copied!';
    });
    container.querySelector('#btn-leave-room')?.addEventListener('click', () => lanClient.leaveRoom());
    container.querySelector('#btn-resume-lan-match')?.addEventListener('click', () => callbacks.onResumeLanMatch());
    container.querySelector('#sel-room-game')?.addEventListener('change', (e) => {
      const nextGid = e.target.value;
      const nextMod = PLAYABLE_GAMES[nextGid].module;
      const clampedSeats = Math.max(nextMod.minPlayers, Math.min(nextMod.maxPlayers, room.seatCount));
      lanClient.configureRoom({ gameId: nextGid, seatCount: clampedSeats });
    });
    container.querySelector('#sel-room-seats')?.addEventListener('change', (e) => {
      lanClient.configureRoom({ seatCount: Number(e.target.value) });
    });
    container.querySelector('#sel-room-botdiff')?.addEventListener('change', (e) => {
      lanClient.configureRoom({ botDifficulty: e.target.value });
    });
    container.querySelectorAll('button[data-kick-seat]').forEach((b) => {
      b.addEventListener('click', () => lanClient.configureRoom({ kickSeatId: b.dataset.kickSeat }));
    });
    container.querySelector('#btn-start-lan-match')?.addEventListener('click', () => callbacks.onStartLanMatch());
    container.querySelector('#form-mp-chat')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = container.querySelector('#inp-mp-chat');
      if (inp && inp.value.trim()) {
        lanClient.sendChat(inp.value.trim());
        inp.value = '';
      }
    });
    return;
  }

  // Create / Join LAN Room OR Pass-and-Play Hotseat Setup
  container.innerHTML = `
    <div class="mp-shell">
      <div class="surface-card" style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <h2 style="margin:0;font-size:20px;">Local &amp; LAN Multiplayer</h2>
            <p style="margin:3px 0 0 0;font-size:13px;color:var(--color-text-secondary);">
              Host a live room across phones &amp; laptops on your Wi-Fi (strict per-device hidden cards!), or play Pass-and-Play on one screen.
            </p>
          </div>
          <div class="pill-toggle" role="tablist">
            <button data-mptab="lan" class="${draftModeTab === 'lan' ? 'active' : ''}">Wi-Fi / LAN Rooms</button>
            <button data-mptab="hotseat" class="${draftModeTab === 'hotseat' ? 'active' : ''}">Pass &amp; Play (1 Device)</button>
          </div>
        </div>

        ${draftModeTab === 'lan' ? `
          <div class="info-callout" style="margin-top:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <strong>LAN Server Status:</strong>
              ${lanClient?.connected
                ? `<span style="color:var(--color-valid-move);font-weight:700;">● Connected</span>`
                : `<span style="color:var(--color-error);font-weight:700;">○ Offline</span> (run <code>start.bat</code> or <code>python server.py</code>)`}
              ${lanUrls.length > 0 ? ` · Share Wi-Fi Address: <code>${lanUrls.join('  or  ')}</code>` : ''}
            </div>
            <button id="btn-refresh-rooms" class="btn btn-sm" style="min-height:28px;">Refresh Rooms</button>
          </div>
        ` : ''}

        ${lanClient?.lastError ? `
          <div class="info-callout" style="margin-top:10px;border-color:var(--color-error);color:var(--color-error);font-weight:600;">
            ${escapeHtml(lanClient.lastError)}
          </div>
        ` : ''}
      </div>

      ${draftModeTab === 'lan' ? `
        <div class="mp-room-grid">
          <!-- Host a New LAN Room -->
          <div class="surface-card">
            <div class="hud-label" style="color:var(--color-line-1);">Host on Local Network</div>
            <h3 style="margin:0 0 12px 0;font-size:17px;">Create a LAN Room</h3>

            <div style="display:flex;flex-direction:column;gap:10px;">
              <label style="font-size:12.5px;font-weight:600;">Your Display Name
                <input id="inp-host-name" type="text" class="search-input" style="width:100%;margin-top:4px;" value="${escapeAttr(draftHostName)}" maxlength="24" />
              </label>

              <label style="font-size:12.5px;font-weight:600;">Game (All 45 Playable)
                <select id="sel-host-game" class="btn" style="width:100%;justify-content:flex-start;margin-top:4px;">
                  ${gameEntries.map((e) => {
                    const gm = e.module;
                    const pLbl = gm.minPlayers === gm.maxPlayers ? `${gm.minPlayers}P` : `${gm.minPlayers}–${gm.maxPlayers}P`;
                    return `<option value="${gm.id}" ${gm.id === draftGameId ? 'selected' : ''}>${localizeGameName(gm.id, gm.name, themeModes, themeMode)} (${pLbl})</option>`;
                  }).join('')}
                </select>
              </label>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <label style="font-size:12.5px;font-weight:600;">Table Seats
                  <select id="sel-host-seats" class="btn" style="width:100%;margin-top:4px;">
                    ${Array.from({ length: mod.maxPlayers - mod.minPlayers + 1 }, (_, i) => mod.minPlayers + i).map((n) =>
                      `<option value="${n}" ${draftSeatCount === n ? 'selected' : ''}>${n} Players</option>`
                    ).join('')}
                  </select>
                </label>

                <label style="font-size:12.5px;font-weight:600;">AI Fill Tier
                  <select id="sel-host-diff" class="btn" style="width:100%;margin-top:4px;">
                    ${AI_DIFFICULTIES.map((d) => `<option value="${d.id}" ${draftBotDiff === d.id ? 'selected' : ''}>${d.label}</option>`).join('')}
                  </select>
                </label>
              </div>

              <button id="btn-create-room" class="btn btn-primary" style="margin-top:6px;">Host LAN Room →</button>
            </div>
          </div>

          <!-- Join Existing LAN Room -->
          <div class="surface-card">
            <div class="hud-label" style="color:var(--color-valid-move);">Join From Any Device on Wi-Fi</div>
            <h3 style="margin:0 0 12px 0;font-size:17px;">Join by 4-Letter Room Code</h3>

            <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;">
              <label style="font-size:12.5px;font-weight:600;">Your Display Name
                <input id="inp-join-name" type="text" class="search-input" style="width:100%;margin-top:4px;" value="${escapeAttr(draftJoinName)}" maxlength="24" />
              </label>

              <div style="display:flex;gap:8px;">
                <input id="inp-join-code" type="text" class="search-input tabular-nums" style="flex:1;text-transform:uppercase;font-size:16px;font-weight:700;letter-spacing:0.14em;" placeholder="CODE (e.g. K7P4)" value="${escapeAttr(draftJoinCode)}" maxlength="6" />
                <button id="btn-join-code" class="btn btn-success">Join Room</button>
              </div>
            </div>

            <div class="hud-label">Active Rooms Discovered on LAN (${(lanClient?.openRooms || []).length})</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${(lanClient?.openRooms || []).length === 0
                ? `<div class="info-callout" style="color:var(--color-text-secondary);">No open rooms yet. Create one on the left!</div>`
                : lanClient.openRooms.map((r) => {
                    const gm = PLAYABLE_GAMES[r.gameId]?.module;
                    const gTitle = gm ? localizeGameName(gm.id, gm.name, themeModes, themeMode) : r.gameId;
                    return `
                      <div class="mp-seat-tile">
                        <div>
                          <strong class="tabular-nums" style="color:var(--color-line-1);">${r.code}</strong> · <strong>${gTitle}</strong>
                          <div style="font-size:11px;color:var(--color-text-secondary);">Host: ${escapeHtml(r.hostName)} · ${r.humans}/${r.seatCount} Humans (${r.status})</div>
                        </div>
                        <button class="btn btn-sm btn-accent" data-quick-join="${r.code}" ${r.status !== 'waiting' ? 'disabled' : ''}>Join</button>
                      </div>
                    `;
                  }).join('')}
            </div>
          </div>
        </div>
      ` : `
        <!-- Pass & Play (Hotseat) Setup -->
        <div class="surface-card" style="max-width:680px;margin:0 auto;">
          <div class="hud-label" style="color:var(--color-line-6);">Single-Screen Local Multiplayer</div>
          <h3 style="margin:0 0 12px 0;font-size:17px;">Pass &amp; Play Table Setup (with Privacy Curtain)</h3>

          <div style="display:flex;flex-direction:column;gap:12px;">
            <label style="font-size:12.5px;font-weight:600;">Select Game
              <select id="sel-hs-game" class="btn" style="width:100%;justify-content:flex-start;margin-top:4px;">
                ${gameEntries.map((e) => {
                  const gm = e.module;
                  const pLbl = gm.minPlayers === gm.maxPlayers ? `${gm.minPlayers}P` : `${gm.minPlayers}–${gm.maxPlayers}P`;
                  return `<option value="${gm.id}" ${gm.id === draftGameId ? 'selected' : ''}>${localizeGameName(gm.id, gm.name, themeModes, themeMode)} (${pLbl})</option>`;
                }).join('')}
              </select>
            </label>

            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;">
              <label style="font-size:12.5px;font-weight:600;">Human Players
                <select id="sel-hs-humans" class="btn" style="width:100%;margin-top:4px;">
                  ${Array.from({ length: Math.min(8, mod.maxPlayers) }, (_, i) => i + 1).map((n) =>
                    `<option value="${n}" ${hotseatCount === n ? 'selected' : ''}>${n} Human${n > 1 ? 's' : ''}</option>`
                  ).join('')}
                </select>
              </label>

              <label style="font-size:12.5px;font-weight:600;">Extra AI Bots
                <select id="sel-hs-bots" class="btn" style="width:100%;margin-top:4px;">
                  ${Array.from({ length: maxExtraBots - minExtraBots + 1 }, (_, i) => minExtraBots + i).map((n) =>
                    `<option value="${n}" ${hotseatBotFill === n ? 'selected' : ''}>+${n} Bot${n !== 1 ? 's' : ''}</option>`
                  ).join('')}
                </select>
              </label>

              <label style="font-size:12.5px;font-weight:600;">Bot Difficulty
                <select id="sel-hs-diff" class="btn" style="width:100%;margin-top:4px;">
                  ${AI_DIFFICULTIES.map((d) => `<option value="${d.id}" ${draftBotDiff === d.id ? 'selected' : ''}>${d.label}</option>`).join('')}
                </select>
              </label>
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(180px, 1fr));gap:8px;">
              ${Array.from({ length: hotseatCount }, (_, idx) => `
                <label style="font-size:11.5px;font-weight:600;">Seat ${idx + 1} Name
                  <input type="text" class="search-input" data-hs-name="${idx}" style="width:100%;min-width:0;margin-top:3px;" value="${escapeAttr(hotseatNames[idx] || `Player ${idx + 1}`)}" maxlength="20" />
                </label>
              `).join('')}
            </div>

            <button id="btn-start-hotseat" class="btn btn-primary">Start Pass &amp; Play Match →</button>
          </div>
        </div>
      `}
    </div>
  `;

  container.querySelectorAll('button[data-mptab]').forEach((b) => {
    b.addEventListener('click', () => {
      draftModeTab = b.dataset.mptab;
      renderMultiplayerView(container, appState, callbacks);
    });
  });

  container.querySelector('#btn-refresh-rooms')?.addEventListener('click', () => {
    lanClient.connect();
    lanClient.listRooms();
    lanClient.fetchServerInfo();
  });

  container.querySelector('#inp-host-name')?.addEventListener('input', (e) => { draftHostName = e.target.value; });
  container.querySelector('#sel-host-game')?.addEventListener('change', (e) => {
    draftGameId = e.target.value;
    const gm = PLAYABLE_GAMES[draftGameId].module;
    draftSeatCount = gm.minPlayers;
    renderMultiplayerView(container, appState, callbacks);
  });
  container.querySelector('#sel-host-seats')?.addEventListener('change', (e) => { draftSeatCount = Number(e.target.value); });
  container.querySelector('#sel-host-diff')?.addEventListener('change', (e) => { draftBotDiff = e.target.value; });

  container.querySelector('#btn-create-room')?.addEventListener('click', () => {
    lanClient.createRoom({
      hostName: draftHostName,
      gameId: draftGameId,
      seatCount: draftSeatCount,
      botDifficulty: draftBotDiff,
      themeMode: appState.themeMode,
    });
  });

  container.querySelector('#inp-join-name')?.addEventListener('input', (e) => { draftJoinName = e.target.value; });
  container.querySelector('#inp-join-code')?.addEventListener('input', (e) => { draftJoinCode = e.target.value.toUpperCase(); });
  container.querySelector('#btn-join-code')?.addEventListener('click', () => {
    lanClient.joinRoom(draftJoinCode, draftJoinName);
  });
  container.querySelectorAll('button[data-quick-join]').forEach((b) => {
    b.addEventListener('click', () => {
      lanClient.joinRoom(b.dataset.quickJoin, draftJoinName);
    });
  });

  // Hotseat bindings
  container.querySelector('#sel-hs-game')?.addEventListener('change', (e) => {
    draftGameId = e.target.value;
    const gm = PLAYABLE_GAMES[draftGameId].module;
    hotseatCount = Math.min(gm.maxPlayers, Math.max(2, gm.minPlayers <= 2 ? 2 : 2));
    renderMultiplayerView(container, appState, callbacks);
  });
  container.querySelector('#sel-hs-humans')?.addEventListener('change', (e) => {
    hotseatCount = Number(e.target.value);
    renderMultiplayerView(container, appState, callbacks);
  });
  container.querySelector('#sel-hs-bots')?.addEventListener('change', (e) => {
    hotseatBotFill = Number(e.target.value);
    renderMultiplayerView(container, appState, callbacks);
  });
  container.querySelector('#sel-hs-diff')?.addEventListener('change', (e) => {
    draftBotDiff = e.target.value;
  });
  container.querySelectorAll('input[data-hs-name]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      hotseatNames[Number(inp.dataset.hsName)] = e.target.value;
    });
  });
  container.querySelector('#btn-start-hotseat')?.addEventListener('click', () => {
    callbacks.onStartHotseat({
      gameId: draftGameId,
      humanNames: Array.from({ length: hotseatCount }, (_, i) => (hotseatNames[i] || `Player ${i + 1}`).trim() || `Player ${i + 1}`),
      extraBots: hotseatBotFill,
      botDifficulty: draftBotDiff,
    });
  });
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, '&quot;');
}
