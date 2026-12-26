import { PLAYABLE_GAMES } from '../core/registry.js';
import { AI_DIFFICULTIES, TRANSIT_PALETTE, soundFx } from '../core/types.js';
import { localizeGameName } from '../data/catalog.js';
import { getRulesDoc } from '../data/rulesDocs.js';

let draftHostName = 'Host Player';
let draftJoinName = 'Guest Player';
let draftJoinCode = '';
let draftGameId = 'indian_poker';
let draftSeatCount = 2;
let draftBotDiff = 'medium';
let draftModeTab = 'lan'; // 'lan' | 'hotseat'
let lobbySideTab = 'chat'; // 'chat' | 'rules' | 'browse' | 'prefs'
let browseFilter = 'all';  // 'all' | '1v1' | 'small' | 'large'
let browseSearch = '';
let hotseatCount = 2;
let hotseatBotFill = 0;
let hotseatNames = ['Player 1', 'Player 2', 'Player 3', 'Player 4', 'Player 5', 'Player 6'];

function filterGameModules(gameEntries, filterKey, searchText, themeModes, themeMode) {
  const q = searchText.trim().toLowerCase();
  return gameEntries.filter((e) => {
    const gm = e.module;
    if (filterKey === '1v1' && gm.maxPlayers !== 2) return false;
    if (filterKey === 'small' && !(gm.minPlayers >= 3 && gm.maxPlayers <= 6)) return false;
    if (filterKey === 'large' && gm.maxPlayers < 7) return false;
    if (!q) return true;
    const loc = localizeGameName(gm.id, gm.name, themeModes, themeMode).toLowerCase();
    return loc.includes(q) || gm.name.toLowerCase().includes(q) || gm.id.includes(q);
  });
}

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

  // =========================================================================
  // Active LAN Room Waiting Lobby (with Full Guest & Host Interactive Menu!)
  // =========================================================================
  if (lanClient?.room) {
    const room = lanClient.room;
    const rEntry = PLAYABLE_GAMES[room.gameId] || PLAYABLE_GAMES.indian_poker;
    const rMod = rEntry.module;
    const rDoc = getRulesDoc(rMod.id);
    const joinLink = `${primaryLanUrl}/?room=${room.code}`;
    const isHost = lanClient.isHost;
    const mySeat = room.seats.find((s) => s.seatId === lanClient.seatId);
    const myReady = Boolean(mySeat?.ready);
    const humanSeats = room.seats.filter((s) => !s.isBot);
    const readyHumans = humanSeats.filter((s) => s.ready).length;

    // Aggregate guest game suggestions by gameId
    const suggestionGroups = new Map();
    for (const sug of room.suggestions || []) {
      if (!sug?.gameId || !PLAYABLE_GAMES[sug.gameId]) continue;
      const cur = suggestionGroups.get(sug.gameId) || { gameId: sug.gameId, voters: [] };
      cur.voters.push(sug.by || sug.seatId);
      suggestionGroups.set(sug.gameId, cur);
    }
    const groupedSuggestions = Array.from(suggestionGroups.values());
    const filteredCatalog = filterGameModules(gameEntries, browseFilter, browseSearch, themeModes, themeMode);

    container.innerHTML = `
      <div class="mp-shell">
        <!-- Room Header & Personal Player Command Bar -->
        <div class="surface-card mp-room-banner" style="margin-bottom:14px;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:16px;">
            <div>
              <div class="hud-label" style="color:var(--color-line-1);">
                LAN Multiplayer Lobby · Your Seat: ${(lanClient.seatId || '').toUpperCase()} (${isHost ? 'Host' : 'Player'})
              </div>
              <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:4px;">
                <span class="mp-room-code tabular-nums">${room.code}</span>
                <div>
                  <div style="font-size:17px;font-weight:750;">
                    ${localizeGameName(rMod.id, rMod.name, themeModes, themeMode)}
                    <span class="badge" style="margin-left:6px;font-size:11px;">
                      ${rMod.minPlayers === rMod.maxPlayers ? `${rMod.minPlayers}P` : `${rMod.minPlayers}–${rMod.maxPlayers}P`}
                    </span>
                  </div>
                  <div style="font-size:12.5px;color:var(--color-text-secondary);margin-top:2px;">
                    Invite on Wi-Fi: <code class="mp-url-pill">${joinLink}</code>
                    <button id="btn-copy-lan-url" class="btn btn-sm" style="min-height:26px;padding:2px 8px;margin-left:6px;">Copy Link</button>
                  </div>
                </div>
              </div>
            </div>

            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              ${room.status === 'playing' ? `
                <button id="btn-resume-lan-match" class="btn btn-success btn-sm">Return to Active Table</button>
                ${isHost ? `<button id="btn-return-room-lobby" class="btn btn-sm">Bring Everyone to Lobby</button>` : ''}
              ` : ''}
              <button id="btn-leave-room" class="btn btn-danger btn-sm">Leave Room</button>
            </div>
          </div>

          <!-- Personal Player Bar: Rename, Ready Toggle & Guest Status (Available to ALL Joined Players!) -->
          <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--color-grid-line);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
            <form id="form-rename-self" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <label for="inp-my-room-name" style="font-size:12px;font-weight:700;color:var(--color-text-secondary);">Your Name:</label>
              <input id="inp-my-room-name" type="text" class="search-input" style="width:170px;min-height:32px;padding:4px 9px;font-size:13px;" value="${escapeAttr(mySeat?.name || lanClient.savedName || 'Player')}" maxlength="24" />
              <button type="submit" class="btn btn-sm" style="min-height:32px;">Update Name</button>
            </form>

            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span class="badge tabular-nums" style="font-size:12px;">
                Ready Check: ${readyHumans}/${humanSeats.length} Human${humanSeats.length !== 1 ? 's' : ''}
              </span>
              ${!isHost ? `
                <button id="btn-toggle-ready" class="btn btn-sm ${myReady ? 'btn-success' : 'btn-primary'}" style="min-width:136px;">
                  ${myReady ? '✓ You Are Ready' : 'Mark Ready'}
                </button>
              ` : `
                <button id="btn-open-browse-tab" class="btn btn-sm">Browse All 45 Games</button>
              `}
            </div>
          </div>

          ${groupedSuggestions.length > 0 && room.status === 'waiting' ? `
            <div class="info-callout" style="margin-top:12px;display:flex;flex-direction:column;gap:6px;background:#FFFDF5;border-color:#F2B705;">
              <div style="font-size:11.5px;font-weight:800;text-transform:uppercase;letter-spacing:0.05em;color:#8D6E00;">
                Player Game Suggestions
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                ${groupedSuggestions.map((sg) => {
                  const sMod = PLAYABLE_GAMES[sg.gameId].module;
                  const sTitle = localizeGameName(sMod.id, sMod.name, themeModes, themeMode);
                  return `
                    <div style="display:inline-flex;align-items:center;gap:8px;background:#FFFFFF;border:1.5px solid var(--color-border-crisp);border-radius:8px;padding:4px 10px;font-size:12.5px;">
                      <span><strong>${escapeHtml(sTitle)}</strong> <span style="color:var(--color-text-secondary);">(${escapeHtml(sg.voters.join(', '))})</span></span>
                      ${isHost
                        ? `<button class="btn btn-accent btn-sm" style="min-height:24px;padding:2px 8px;font-size:11.5px;" data-accept-suggestion="${sg.gameId}">Select Game</button>`
                        : `<button class="btn btn-sm" style="min-height:24px;padding:2px 8px;font-size:11.5px;" data-suggest-game="${sg.gameId}" data-suggest-title="${escapeAttr(sTitle)}">+1 Vote</button>`}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <div class="mp-room-grid">
          <!-- Left: Table Seats, Seat Switching & Host Match Controls -->
          <div class="surface-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
              <div>
                <h3 style="margin:0;font-size:16px;">Table Seats (${humanSeats.length} Human · ${room.seats.length - humanSeats.length} AI Bot)</h3>
                <div style="font-size:11.5px;color:var(--color-text-secondary);margin-top:2px;">
                  ${room.status === 'waiting' ? 'Click "Move Here" on any open bot slot to pick your seat or team position.' : 'Match currently active.'}
                </div>
              </div>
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
              ` : `
                <span class="badge">AI Fill Tier: ${room.botDifficulty.toUpperCase()}</span>
              `}
            </div>

            ${isHost && room.status === 'waiting' ? `
              <div style="margin-bottom:14px;">
                <label class="hud-label" style="display:block;">Selected Game (45 Playable)</label>
                <select id="sel-room-game" class="btn" style="width:100%;justify-content:flex-start;">
                  ${gameEntries.map((e) => {
                    const gm = e.module;
                    const pLbl = gm.minPlayers === gm.maxPlayers ? `${gm.minPlayers}P` : `${gm.minPlayers}–${gm.maxPlayers}P`;
                    return `<option value="${gm.id}" ${gm.id === room.gameId ? 'selected' : ''}>${localizeGameName(gm.id, gm.name, themeModes, themeMode)} (${pLbl})</option>`;
                  }).join('')}
                </select>
              </div>
            ` : ''}

            <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(215px, 1fr));gap:10px;margin-bottom:16px;">
              ${room.seats.map((s, idx) => {
                const col = TRANSIT_PALETTE[idx % 16];
                const isMe = s.seatId === lanClient.seatId;
                return `
                  <div class="mp-seat-tile ${isMe ? 'mp-seat-me' : ''}">
                    <div style="display:flex;align-items:center;gap:9px;min-width:0;">
                      <span class="player-avatar" style="width:30px;height:30px;background:${col};font-size:12px;">${idx + 1}</span>
                      <div style="min-width:0;">
                        <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                          ${escapeHtml(s.name)}${isMe ? ' (You)' : ''}
                        </div>
                        <div style="font-size:11px;color:var(--color-text-secondary);display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                          ${s.isBot
                            ? `<span>Open / ${s.difficulty.toUpperCase()} Bot</span>`
                            : `
                              <span>${s.connected ? (s.isHost ? 'Host' : 'Human') : 'Offline'}</span>
                              <span>·</span>
                              <strong style="color:${s.ready ? 'var(--color-valid-move)' : 'var(--color-warning-timer)'};">
                                ${s.ready ? '✓ Ready' : 'Not Ready'}
                              </strong>
                            `}
                        </div>
                      </div>
                    </div>

                    <div style="display:flex;gap:4px;align-items:center;flex-shrink:0;">
                      ${s.isBot && room.status === 'waiting'
                        ? `<button class="btn btn-sm" style="padding:2px 8px;min-height:26px;font-size:11px;" data-switch-seat="${s.seatId}">Move Here</button>`
                        : ''}
                      ${isHost && !s.isHost && !s.isBot && room.status === 'waiting'
                        ? `<button class="btn btn-sm" style="padding:2px 7px;min-height:26px;" data-kick-seat="${s.seatId}" title="Revert to Bot">×</button>`
                        : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding-top:12px;border-top:1px solid var(--color-grid-line);">
              <span style="font-size:12px;color:var(--color-text-secondary);">
                Unclaimed seats are played by honest <strong>${room.botDifficulty.toUpperCase()}</strong> solver bots (${rEntry.aiFamily}).
              </span>
              ${isHost
                ? `<button id="btn-start-lan-match" class="btn btn-primary">${room.status === 'playing' ? 'Restart New Match' : `Start LAN Match (${readyHumans}/${humanSeats.length} Ready) →`}</button>`
                : `<div style="display:flex;gap:8px;align-items:center;">
                    <button id="btn-guest-suggest-shortcut" class="btn btn-sm">Suggest Different Game</button>
                    <span class="badge badge-playable">${myReady ? 'Ready · Waiting for Host' : 'Review rules or mark Ready!'}</span>
                  </div>`}
            </div>
          </div>

          <!-- Right: 4-Tab Interactive Player Lobby Menu (Chat · Rules · Browse 45 Games · Preferences) -->
          <div class="surface-card" style="display:flex;flex-direction:column;min-height:390px;">
            <div class="pill-toggle" role="tablist" style="margin-bottom:12px;width:100%;justify-content:space-between;">
              <button data-lobbytab="chat" class="${lobbySideTab === 'chat' ? 'active' : ''}" style="flex:1;text-align:center;">Chat</button>
              <button data-lobbytab="rules" class="${lobbySideTab === 'rules' ? 'active' : ''}" style="flex:1;text-align:center;">How to Play</button>
              <button data-lobbytab="browse" class="${lobbySideTab === 'browse' ? 'active' : ''}" style="flex:1;text-align:center;">Games (45)</button>
              <button data-lobbytab="prefs" class="${lobbySideTab === 'prefs' ? 'active' : ''}" style="flex:1;text-align:center;">My Menu</button>
            </div>

            ${lobbySideTab === 'chat' ? `
              <div style="display:flex;flex-direction:column;justify-content:space-between;flex:1;">
                <div>
                  <div class="hud-label">Room Table Chat &amp; Quick Signals</div>
                  <div id="mp-chat-feed" class="event-log" style="max-height:240px;margin-bottom:10px;">
                    ${(room.chat || []).map((c) => `
                      <div class="event-log-item" style="border-left-color:${c.sender === 'System' ? 'var(--color-line-1)' : 'var(--color-valid-move)'};">
                        <strong>${escapeHtml(c.sender)}:</strong> ${escapeHtml(c.text)}
                      </div>
                    `).join('')}
                  </div>
                </div>

                <div>
                  <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
                    <button type="button" class="btn btn-sm" style="min-height:25px;padding:2px 8px;font-size:11px;" data-quick-chat="Ready when you are!">👍 Ready!</button>
                    <button type="button" class="btn btn-sm" style="min-height:25px;padding:2px 8px;font-size:11px;" data-quick-chat="Reading the rules — give me 30 seconds.">📖 Reading rules</button>
                    <button type="button" class="btn btn-sm" style="min-height:25px;padding:2px 8px;font-size:11px;" data-quick-chat="Want to try a different game?">🎲 Switch game?</button>
                    <button type="button" class="btn btn-sm" style="min-height:25px;padding:2px 8px;font-size:11px;" data-quick-chat="Good game — run it back!">🔁 Rematch!</button>
                  </div>
                  <form id="form-mp-chat" style="display:flex;gap:6px;">
                    <input id="inp-mp-chat" type="text" class="search-input" style="flex:1;min-width:0;" placeholder="Message room..." maxlength="240" />
                    <button type="submit" class="btn btn-accent btn-sm">Send</button>
                  </form>
                </div>
              </div>
            ` : ''}

            ${lobbySideTab === 'rules' ? `
              <div style="display:flex;flex-direction:column;gap:10px;max-height:360px;overflow-y:auto;padding-right:4px;">
                <div>
                  <div class="hud-label" style="color:var(--color-line-1);">Selected Game Briefing</div>
                  <div style="font-size:15px;font-weight:750;">${localizeGameName(rMod.id, rMod.name, themeModes, themeMode)}</div>
                  <div style="font-size:12.5px;margin-top:3px;">${escapeHtml(rDoc.objective)}</div>
                </div>
                <div style="border-top:1px solid var(--color-grid-line);padding-top:8px;">
                  <div class="hud-label">Setup</div>
                  <div style="font-size:12px;color:var(--color-text-secondary);">${escapeHtml(rDoc.setup)}</div>
                </div>
                <div style="border-top:1px solid var(--color-grid-line);padding-top:8px;">
                  <div class="hud-label">Turn Flow</div>
                  <ul class="rules-dock-list">
                    ${(rDoc.turnFlow || []).map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
                  </ul>
                </div>
                ${rDoc.special ? `
                  <div class="rules-special-callout">
                    <strong>Key Rule / Tip:</strong> ${escapeHtml(rDoc.special)}
                  </div>
                ` : ''}
                <div style="border-top:1px solid var(--color-grid-line);padding-top:8px;font-size:12px;">
                  <strong>Winning:</strong> ${escapeHtml(rDoc.winCondition)}
                </div>
                <div class="info-callout" style="font-size:11.5px;">
                  <strong>AI Solver Fill (${room.botDifficulty.toUpperCase()}):</strong> ${escapeHtml(rEntry.impossibleSummary)}
                </div>
              </div>
            ` : ''}

            ${lobbySideTab === 'browse' ? `
              <div style="display:flex;flex-direction:column;gap:8px;flex:1;">
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                  <input id="inp-lobby-game-search" type="text" class="search-input" style="flex:1;min-width:130px;min-height:30px;padding:4px 9px;font-size:12.5px;" placeholder="Search 45 games..." value="${escapeAttr(browseSearch)}" />
                  <div class="pill-toggle">
                    <button type="button" data-bfilter="all" class="${browseFilter === 'all' ? 'active' : ''}" style="font-size:11px;padding:3px 8px;">All</button>
                    <button type="button" data-bfilter="1v1" class="${browseFilter === '1v1' ? 'active' : ''}" style="font-size:11px;padding:3px 8px;">1v1</button>
                    <button type="button" data-bfilter="small" class="${browseFilter === 'small' ? 'active' : ''}" style="font-size:11px;padding:3px 8px;">3–6P</button>
                    <button type="button" data-bfilter="large" class="${browseFilter === 'large' ? 'active' : ''}" style="font-size:11px;padding:3px 8px;">7–16P</button>
                  </div>
                </div>
                <div style="font-size:11.5px;color:var(--color-text-secondary);">
                  ${isHost ? 'Click Select to switch the room to any game.' : 'Click Suggest to propose a game to the Host!'}
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;max-height:280px;overflow-y:auto;padding-right:3px;">
                  ${filteredCatalog.map((e) => {
                    const gm = e.module;
                    const gTitle = localizeGameName(gm.id, gm.name, themeModes, themeMode);
                    const pLbl = gm.minPlayers === gm.maxPlayers ? `${gm.minPlayers}P` : `${gm.minPlayers}–${gm.maxPlayers}P`;
                    const isCurrent = gm.id === room.gameId;
                    const gDoc = getRulesDoc(gm.id);
                    return `
                      <div class="mp-seat-tile" style="padding:8px 10px;${isCurrent ? 'border-color:var(--color-valid-move);background:#F0FDF4;' : ''}">
                        <div style="min-width:0;">
                          <div style="font-size:12.8px;font-weight:700;">
                            ${escapeHtml(gTitle)} <span style="font-weight:500;color:var(--color-text-secondary);">(${pLbl})</span>
                          </div>
                          <div style="font-size:11px;color:var(--color-text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px;">
                            ${escapeHtml(gDoc.objective)}
                          </div>
                        </div>
                        ${isCurrent
                          ? `<span class="badge badge-playable" style="font-size:10.5px;">Selected</span>`
                          : isHost && room.status === 'waiting'
                            ? `<button type="button" class="btn btn-accent btn-sm" style="min-height:26px;padding:2px 9px;font-size:11.5px;" data-host-pick-game="${gm.id}">Select</button>`
                            : `<button type="button" class="btn btn-sm" style="min-height:26px;padding:2px 9px;font-size:11.5px;" data-suggest-game="${gm.id}" data-suggest-title="${escapeAttr(gTitle)}">Suggest</button>`}
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            ` : ''}

            ${lobbySideTab === 'prefs' ? `
              <div style="display:flex;flex-direction:column;gap:12px;">
                <div>
                  <div class="hud-label">Personal Device &amp; Display Menu</div>
                  <div style="font-size:12px;color:var(--color-text-secondary);">
                    Customize audio and terminology on your own screen without affecting other players.
                  </div>
                </div>

                <div class="mp-seat-tile">
                  <div>
                    <div style="font-size:13px;font-weight:700;">Sound Effects</div>
                    <div style="font-size:11.5px;color:var(--color-text-secondary);">Turn &amp; card confirmation cues on this device</div>
                  </div>
                  <button id="btn-lobby-toggle-sound" type="button" class="btn btn-sm">
                    ${soundFx.enabled ? '🔊 Sound: ON' : '🔇 Sound: OFF'}
                  </button>
                </div>

                <div class="mp-seat-tile">
                  <div>
                    <div style="font-size:13px;font-weight:700;">Terminology Mode</div>
                    <div style="font-size:11.5px;color:var(--color-text-secondary);">Broadcast Faithful vs. Transit Imaginative titles</div>
                  </div>
                  <div class="pill-toggle">
                    <button type="button" data-lobbytheme="faithful" class="${themeMode === 'faithful' ? 'active' : ''}" style="font-size:11.5px;">Faithful</button>
                    <button type="button" data-lobbytheme="imaginative" class="${themeMode === 'imaginative' ? 'active' : ''}" style="font-size:11.5px;">Imaginative</button>
                  </div>
                </div>

                <div class="mp-seat-tile">
                  <div style="min-width:0;">
                    <div style="font-size:13px;font-weight:700;">Invite Another Device</div>
                    <div style="font-size:11.5px;color:var(--color-text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                      Code <strong>${room.code}</strong> · ${joinLink}
                    </div>
                  </div>
                  <button id="btn-prefs-copy-link" type="button" class="btn btn-sm">Copy URL</button>
                </div>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    // Event bindings for Active Room Lobby
    const copyFn = (e) => {
      navigator.clipboard?.writeText(joinLink);
      e.currentTarget.textContent = 'Copied!';
    };
    container.querySelector('#btn-copy-lan-url')?.addEventListener('click', copyFn);
    container.querySelector('#btn-prefs-copy-link')?.addEventListener('click', copyFn);
    container.querySelector('#btn-leave-room')?.addEventListener('click', () => lanClient.leaveRoom());
    container.querySelector('#btn-resume-lan-match')?.addEventListener('click', () => callbacks.onResumeLanMatch());
    container.querySelector('#btn-return-room-lobby')?.addEventListener('click', () => {
      lanClient.configureRoom({ returnToLobby: true });
    });

    container.querySelector('#form-rename-self')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = container.querySelector('#inp-my-room-name');
      if (inp && inp.value.trim()) {
        lanClient.renameSelf(inp.value.trim());
      }
    });

    container.querySelector('#btn-toggle-ready')?.addEventListener('click', () => {
      lanClient.toggleReady(!myReady);
    });

    const openBrowse = () => {
      lobbySideTab = 'browse';
      renderMultiplayerView(container, appState, callbacks);
    };
    container.querySelector('#btn-open-browse-tab')?.addEventListener('click', openBrowse);
    container.querySelector('#btn-guest-suggest-shortcut')?.addEventListener('click', openBrowse);

    container.querySelectorAll('button[data-lobbytab]').forEach((b) => {
      b.addEventListener('click', () => {
        lobbySideTab = b.dataset.lobbytab;
        renderMultiplayerView(container, appState, callbacks);
      });
    });

    container.querySelectorAll('button[data-bfilter]').forEach((b) => {
      b.addEventListener('click', () => {
        browseFilter = b.dataset.bfilter;
        renderMultiplayerView(container, appState, callbacks);
      });
    });

    container.querySelector('#inp-lobby-game-search')?.addEventListener('input', (e) => {
      browseSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderMultiplayerView(container, appState, callbacks);
      const restored = container.querySelector('#inp-lobby-game-search');
      if (restored) {
        restored.focus();
        try { restored.setSelectionRange(pos, pos); } catch (_) {}
      }
    });

    const applyHostGameChoice = (nextGid) => {
      const nextMod = PLAYABLE_GAMES[nextGid]?.module;
      if (!nextMod) return;
      const clampedSeats = Math.max(nextMod.minPlayers, Math.min(nextMod.maxPlayers, room.seatCount));
      lanClient.configureRoom({ gameId: nextGid, seatCount: clampedSeats });
    };

    container.querySelector('#sel-room-game')?.addEventListener('change', (e) => applyHostGameChoice(e.target.value));
    container.querySelectorAll('button[data-host-pick-game]').forEach((b) => {
      b.addEventListener('click', () => applyHostGameChoice(b.dataset.hostPickGame));
    });
    container.querySelectorAll('button[data-accept-suggestion]').forEach((b) => {
      b.addEventListener('click', () => applyHostGameChoice(b.dataset.acceptSuggestion));
    });

    container.querySelectorAll('button[data-suggest-game]').forEach((b) => {
      b.addEventListener('click', (ev) => {
        lanClient.suggestGame(b.dataset.suggestGame, b.dataset.suggestTitle);
        ev.currentTarget.textContent = 'Suggested!';
      });
    });

    container.querySelectorAll('button[data-switch-seat]').forEach((b) => {
      b.addEventListener('click', () => lanClient.switchSeat(b.dataset.switchSeat));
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

    container.querySelectorAll('button[data-quick-chat]').forEach((b) => {
      b.addEventListener('click', () => lanClient.sendChat(b.dataset.quickChat));
    });
    container.querySelector('#form-mp-chat')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = container.querySelector('#inp-mp-chat');
      if (inp && inp.value.trim()) {
        lanClient.sendChat(inp.value.trim());
        inp.value = '';
      }
    });

    container.querySelector('#btn-lobby-toggle-sound')?.addEventListener('click', () => {
      if (callbacks.onToggleSound) callbacks.onToggleSound();
      else {
        soundFx.enabled = !soundFx.enabled;
        renderMultiplayerView(container, appState, callbacks);
      }
    });
    container.querySelectorAll('button[data-lobbytheme]').forEach((b) => {
      b.addEventListener('click', () => {
        if (callbacks.onSelectTheme) callbacks.onSelectTheme(b.dataset.lobbytheme);
      });
    });
    return;
  }

  // =========================================================================
  // Create / Join LAN Room OR Pass-and-Play Hotseat Setup
  // =========================================================================
  container.innerHTML = `
    <div class="mp-shell">
      <div class="surface-card" style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <h2 style="margin:0;font-size:20px;">Local &amp; LAN Multiplayer</h2>
            <p style="margin:3px 0 0 0;font-size:13px;color:var(--color-text-secondary);">
              Host a live room across phones &amp; laptops on your Wi-Fi (strict per-device hidden cards + interactive player lobby!), or play Pass-and-Play on one screen.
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
                          <strong class="tabular-nums" style="color:var(--color-line-1);">${r.code}</strong> · <strong>${escapeHtml(gTitle)}</strong>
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
