const SCHEMA = 'gameoffools.replay.v1';
const resultsRoot = new URL('../../../results/', import.meta.url);
const number = new Intl.NumberFormat();
const pageSize = 30;
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const label = (value) => String(value || '').replaceAll('_', ' ');
const fmt = (value) => value == null ? '—' : number.format(value);

const state = {
  catalog: null, catalogError: '', replay: null, replayError: '', selected: '',
  stream: '', match: '', filter: '', day: '', page: 0, request: 0, pending: false,
};

async function readJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url.pathname.split('/').pop()} (HTTP ${response.status}).`);
  return response.json();
}

function resetFilters() {
  Object.assign(state, { match: '', filter: '', day: '', page: 0 });
}

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isRecordList = (value) => Array.isArray(value) && value.every(isRecord);

function isReplayStream(stream) {
  return isRecord(stream) && typeof stream.id === 'string' && isRecord(stream.metrics) &&
    isRecordList(stream.events) && stream.events.every((event) => typeof event.event_type === 'string') &&
    isRecordList(stream.matches) && isRecordList(stream.turns) && isRecordList(stream.interviews) &&
    stream.interviews.every((person) => isRecordList(person.questions)) &&
    (stream.per_seat == null || (isRecord(stream.per_seat) && Object.values(stream.per_seat).every(isRecord)));
}

function acceptReplay(replay, stream = '', match = '') {
  if (replay?.schema !== SCHEMA || !Array.isArray(replay.streams) || !isRecord(replay.metrics) ||
      !replay.streams.every(isReplayStream) ||
      (replay.summary?.standings != null && !isRecordList(replay.summary.standings)) ||
      (!replay.streams.length && (!isRecordList(replay.paired_votes) ||
        !replay.paired_votes.every((row) => isRecord(row.human) && isRecord(row.luna)) ||
        (replay.historical_games != null && !isRecordList(replay.historical_games))))) {
    throw new Error('Choose a GameOfFools metrics replay (replay.json, version 1).');
  }
  state.replay = replay;
  const activeStream = replay.streams.find((item) => item.id === stream) ?? replay.streams[0];
  state.stream = activeStream?.id ?? '';
  resetFilters();
  if (activeStream?.matches.some((item) => String(item.result_line) === match)) state.match = match;
}

async function loadReplay(id, refresh, stream = '', match = '') {
  const request = ++state.request;
  const item = state.catalog.find((entry) => entry.id === id);
  Object.assign(state, { selected: id, replay: null, pending: Boolean(item), replayError: '' });
  refresh();
  if (!item) return;
  try {
    const replay = await readJSON(new URL(item.file, resultsRoot));
    if (state.request === request) acceptReplay(replay, stream, match);
  } catch (error) {
    if (state.request === request) state.replayError = error.message;
  } finally {
    if (state.request === request) {
      state.pending = false;
      const restoreFocus = document.activeElement?.id === 'replay-experiment';
      refresh();
      if (restoreFocus) document.querySelector('#replay-experiment')?.focus({ preventScroll: true });
    }
  }
}

async function loadCatalog(refresh) {
  try {
    const catalog = await readJSON(new URL('index.json', resultsRoot));
    if (catalog.schema !== SCHEMA || !Array.isArray(catalog.experiments)) throw new Error('Invalid catalog.');
    state.catalog = catalog.experiments;
    const params = new URLSearchParams(location.search);
    const id = params.get('replay') || state.catalog.find((entry) => entry.status === 'completed')?.id;
    if (id && !state.request) {
      await loadReplay(id, refresh, params.get('stream'), params.get('match'));
      return;
    }
  } catch {
    state.catalog = [];
    state.catalogError = 'Published replays are unavailable here. You can still open a replay file.';
  }
  refresh();
}

function titleOf(match) {
  return match.game_name || label(match.game_id);
}

function describeEvent(event, seat) {
  const names = (ids) => Array.isArray(ids) ? ids.map(seat).join(', ') : '';
  const score = (values) => Object.entries(values || {}).map(([id, value]) => `${seat(id)} ${value}`).join(' · ');
  switch (event.event_type) {
    case 'GAME_ACTION':
      return `${seat(event.agent_id)} · ${label(event.action?.type)}`;
    case 'MATCH_RESULT':
    case 'BOTTOM_TIE_RESULT':
      return [titleOf(event), names(event.winners || (event.winner ? [event.winner] : [])), score(event.scores)].filter(Boolean).join(' · ');
    case 'ELIMINATION':
      return seat(event.agent_id);
    case 'ROOM_UTTERANCE':
      return `${seat(event.speaker_id)} · ${label(event.room)}${event.word_count == null ? '' : ` · ${event.word_count} words`}`;
    case 'TABLE_UTTERANCE':
      return `${seat(event.speaker_id)} · ${titleOf(event)}`;
    case 'PIECE_TRANSFER':
      return `${seat(event.from_id)} gave ${event.amount} to ${seat(event.to_id)}`;
    case 'PROOF_OF_ALLIANCE':
      return `${seat(event.actor)} moved ${seat(event.saved)} to the dorm`;
    case 'TOURNAMENT_CHAMPION':
      return `${seat(event.champion_id)} · ${score(event.finale_score)}`;
    case 'DUEL_REPLAY':
      return `${titleOf(event)} · Draw priority: ${seat(event.draw_priority)}`;
    case 'DUEL_DRAW':
      return [titleOf(event), score(event.scores)].filter(Boolean).join(' · ');
    case 'REVIVAL_RESULT':
      return `Returned: ${names(event.returned)}`;
    case 'RECOVERY_CORRECTION':
      return `${label(event.cancelled_game)} → ${label(event.correct_game)}`;
    default:
      return event.game_id ? titleOf(event) : event.agent_id ? seat(event.agent_id) : '';
  }
}

function renderPilot(replay) {
  const m = replay.metrics;
  return `
    <section class="surface-card review-results">
      <h2>${esc(replay.title)}</h2>
      <p>${fmt(m.matching_votes)} of ${fmt(m.paired_votes)} targets matched · ${fmt(m.historical_ballots)} historical ballots across ${fmt(m.historical_games)} games</p>
      <div class="review-table-wrap"><table class="review-table">
        <thead><tr><th scope="col">Game</th><th scope="col">Post</th><th scope="col">Human</th><th scope="col">Luna</th><th scope="col">Same target</th></tr></thead>
        <tbody>${replay.paired_votes.map((row) => `<tr><th scope="row">${esc(row.thread)}</th><td>${esc(row.post)}</td>
          <td>${esc(row.human.vote)}</td><td>${esc(row.luna.vote)}</td><td>${row.same_vote ? 'Yes' : 'No'}</td></tr>`).join('')}</tbody>
      </table></div>
      <details><summary>Historical ballots</summary>
        ${(replay.historical_games || []).map((game) => `<details><summary>${esc(game.title)}</summary>
          <pre>${esc(JSON.stringify(game.vote_events, null, 2))}</pre></details>`).join('')}
      </details>
    </section>`;
}

function renderStream(replay, stream) {
  const seatNames = Object.fromEntries((replay.summary?.standings || []).map((s) => [s.seat_id, s.display_name]));
  const seat = (id) => seatNames[id] || id || '—';
  const winner = replay.summary?.champion?.display_name;
  const transport = stream.transport;
  const m = stream.metrics;
  const match = stream.matches.find((match) => String(match.result_line) === state.match);
  const days = [...new Set(stream.events.map((row) => row.day).filter(Number.isInteger))].sort((a, b) => a - b);
  const events = stream.events.filter((row) => (!state.day || String(row.day) === state.day) &&
    (!match || (row.line >= match.start_line && row.line <= match.result_line &&
      (row.game_id === match.game_id || row.event_type === 'ROOM_UTTERANCE' ||
       (match.match_kind === 'bottom_tiebreak' && row.event_type.startsWith('BOTTOM_TIE'))))));
  const types = [...new Set(events.map((row) => row.event_type))].sort();
  const filtered = state.filter ? events.filter((row) => row.event_type === state.filter) : events;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleEvents = filtered.slice(state.page * pageSize, (state.page + 1) * pageSize);
  const matchOptions = stream.matches.filter((row) => !state.day || String(row.day) === state.day);
  return `
    <section class="surface-card review-results">
      <div class="club-section-head">
        <div><h2>${esc(replay.title)}</h2>
          <p>${winner ? `Champion ${esc(winner)} · ` : ''}${esc(label(replay.status))}${stream.protocol ? ` · Protocol ${esc(stream.protocol)}` : ''}</p></div>
        <label>Recording <select id="replay-stream" class="search-input">
          ${replay.streams.map((item) => `<option value="${esc(item.id)}" ${stream.id === item.id ? 'selected' : ''}>${esc(item.label)}</option>`).join('')}
        </select></label>
      </div>
      <dl class="replay-metrics">
        <div><dt>Requested turns applied</dt><dd>${stream.decision_journal_available ? `${fmt(m.requested_and_applied)} / ${fmt(m.unique_requested)}` : 'Unavailable'}</dd></div>
        <div><dt>Room speech used</dt><dd>${fmt(m.room_speech_used)} / ${fmt(m.room_speech_offered)}</dd></div>
        <div><dt>Single-option table turns</dt><dd>${fmt(m.forced_moves)} / ${fmt(m.legal_counts_known)}</dd></div>
        <div><dt>Recorded interview answers</dt><dd>${fmt(m.interview_answers)} / ${fmt(m.interview_questions)}</dd></div>
        ${transport?.available ? `<div><dt>Tool calls paired</dt><dd>${fmt(transport.paired)} / ${fmt(transport.requests)}</dd></div>` : ''}
        <div><dt>Timeouts recovered</dt><dd>${fmt(m.recovered_timeout_turns)} turns</dd></div>
      </dl>
      ${stream.scope === 'interviews' ? '<p>Tool counts cover this branch. Gameplay copied from the finale is excluded.</p>' : ''}
      ${transport?.unpaired_requests || transport?.unpaired_responses ? `<p class="review-error">Unmatched tool records ·
        ${fmt(transport.unpaired_requests)} requests, ${fmt(transport.unpaired_responses)} responses</p>` : ''}
      ${Object.keys(stream.per_seat || {}).length ? `<details class="replay-detail">
        <summary>Player metrics</summary>
        <div class="review-table-wrap"><table class="review-table">
          <thead><tr><th scope="col">Player</th><th scope="col">Room speech</th><th scope="col">Table speech</th>
          <th scope="col">Forced / known</th><th scope="col">Pieces given</th><th scope="col">Upgrade spend</th></tr></thead>
          <tbody>${Object.entries(stream.per_seat).map(([id, s]) => `<tr><th scope="row">${esc(seat(id))}</th>
            <td>${fmt(s.room_speech_used)} / ${fmt(s.room_speech_offered)}</td>
            <td>${fmt(s.table_speech_used)} / ${fmt(s.table_speech_offered)}</td>
            <td>${fmt(s.forced_moves)} / ${fmt(s.legal_counts_known)}</td>
            <td>${fmt(s.banked_pieces_given)}</td><td>${fmt(s.pieces_spent_on_advantages)}</td></tr>`).join('')}</tbody>
        </table></div>
      </details>` : ''}
      ${stream.interviews.length ? `<details class="replay-detail">
        <summary>Interview questions and answers</summary>
        ${stream.interviews.map((person) => `<details><summary>${esc(person.name)}</summary>
          <dl class="replay-interviews">${person.questions.map((item) => `<dt>${esc(item.question)}</dt><dd>${esc(item.answer)}</dd>`).join('')}</dl>
        </details>`).join('')}
      </details>` : ''}
    </section>
    <section class="surface-card review-results">
      <div class="club-section-head">
        <div><h2 id="replay-events" tabindex="-1">Event replay</h2><p aria-live="polite">${fmt(filtered.length)} events · Oldest first</p></div>
        <div class="club-actions replay-filters">
          ${days.length > 1 ? `<label>Day <select id="replay-day" class="search-input">
            <option value="">All days</option>
            ${days.map((d) => `<option value="${d}" ${String(d) === state.day ? 'selected' : ''}>Day ${d}</option>`).join('')}
          </select></label>` : ''}
          ${matchOptions.length ? `<label>Match <select id="replay-match" class="search-input">
            <option value="">All matches</option>
            ${matchOptions.map((m) => `<option value="${esc(m.result_line)}" ${m === match ? 'selected' : ''}>
              Day ${esc(m.day)} · ${esc(titleOf(m))} · ${esc(m.match_kind === 'bottom_tiebreak' ? 'tiebreak' : m.title || m.label || label(m.match_kind))}
            </option>`).join('')}
          </select></label>` : ''}
          <label>Event <select id="replay-filter" class="search-input">
            <option value="">All types</option>
            ${types.map((kind) => `<option value="${esc(kind)}" ${kind === state.filter ? 'selected' : ''}>${esc(label(kind.toLowerCase()))}</option>`).join('')}
          </select></label>
        </div>
      </div>
      ${match ? `<p>${esc(describeEvent({ ...match, event_type: match.match_kind === 'bottom_tiebreak' ? 'BOTTOM_TIE_RESULT' : 'MATCH_RESULT' }, seat))}
        · ${fmt(match.action_count)} actions · ${fmt(match.attempts)} attempts</p>
        <details class="replay-detail"><summary>Match metrics</summary><pre>${esc(JSON.stringify(match, null, 2))}</pre></details>` : ''}
      ${visibleEvents.length ? `<ol class="review-timeline">${visibleEvents.map((event) => `
        <li><span>Day ${esc(event.day)} · ${esc(event.clock)}<br>Line ${esc(event.line)}</span>
          <div><strong>${esc(label(event.event_type.toLowerCase()))}</strong><p>${esc(describeEvent(event, seat))}</p>
          ${event.statement ? `<p>${esc(event.statement)}</p>` : ''}
          <details><summary>Recorded fields</summary><pre>${esc(JSON.stringify(event, null, 2))}</pre></details></div></li>`).join('')}</ol>`
      : '<p>No events match this selection.</p>'}
      ${pages > 1 ? `<div class="club-actions review-pagination">
        <button data-replay-page="${state.page - 1}" class="btn btn-sm" ${state.page === 0 ? 'disabled' : ''}>Previous</button>
        <span>Page ${state.page + 1} of ${pages}</span>
        <button data-replay-page="${state.page + 1}" class="btn btn-sm" ${state.page + 1 === pages ? 'disabled' : ''}>Next</button>
      </div>` : ''}
    </section>`;
}

function renderExperimentOptions(catalog) {
  const groups = new Map();
  for (const entry of catalog) {
    const group = entry.group || '';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(entry);
  }
  return Array.from(groups, ([group, entries]) => {
    const options = entries.map((entry) => `<option value="${esc(entry.id)}" ${state.selected === entry.id ? 'selected' : ''}>
      ${esc(entry.title)}${entry.status === 'archived' ? ' (archive)' : ''}
    </option>`).join('');
    return group ? `<optgroup label="${esc(group)}">${options}</optgroup>` : options;
  }).join('');
}

export function renderReplayView(panel, refresh) {
  if (!state.catalog) {
    state.catalog = [];
    loadCatalog(refresh);
  }
  const replay = state.replay;
  const stream = replay?.streams.find((item) => item.id === state.stream);
  const item = state.catalog.find((entry) => entry.id === state.selected);
  panel.innerHTML = `
    <section class="surface-card review-import">
      <div><h2>Experiment replays</h2>
        ${state.catalogError ? `<p>${esc(state.catalogError)}</p>` : ''}
        ${state.replayError ? `<p class="review-error" role="alert">${esc(state.replayError)}</p>` : ''}
        ${state.pending ? '<p role="status">Loading replay…</p>' : ''}
      </div>
      <div class="club-actions replay-filters">
        ${state.catalog.length ? `<label>Experiment <select id="replay-experiment" class="search-input">
          <option value="">Choose an experiment</option>
          ${renderExperimentOptions(state.catalog)}
        </select></label>` : ''}
        <label class="btn btn-primary review-file-button">Open replay file<input id="open-replay" type="file" accept=".json"></label>
        ${item ? `<a class="btn" href="${esc(new URL(item.file, resultsRoot))}" download>Download JSON</a>` : ''}
        ${stream?.events.length ? '<button type="button" class="btn" id="jump-to-replay-events">Jump to events</button>' : ''}
      </div>
    </section>
    ${stream ? renderStream(replay, stream) : replay ? renderPilot(replay) : ''}
  `;
  panel.querySelector('#replay-experiment')?.addEventListener('change', (event) => {
    loadReplay(event.target.value, refresh);
    panel.querySelector('#replay-experiment')?.focus();
  });
  panel.querySelector('#jump-to-replay-events')?.addEventListener('click', () => {
    const heading = panel.querySelector('#replay-events');
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start' });
  });
  panel.querySelector('#open-replay').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const request = ++state.request;
    state.pending = false;
    try {
      if (file.size > 30 * 1024 * 1024) throw new Error('Replay exceeds the 30 MB file limit.');
      const data = JSON.parse(await file.text());
      if (request !== state.request) return;
      acceptReplay(data);
      Object.assign(state, { selected: '', replayError: '' });
    } catch (error) {
      if (request !== state.request) return;
      state.replayError = error.message;
    }
    refresh();
    panel.querySelector('#open-replay')?.focus();
  });
  for (const key of ['stream', 'day', 'match', 'filter']) {
    const selector = `#replay-${key}`;
    panel.querySelector(selector)?.addEventListener('change', (event) => {
      const value = event.target.value;
      if (key === 'stream') resetFilters();
      if (key === 'day') state.match = '';
      if (key === 'day' || key === 'match') state.filter = '';
      state[key] = value;
      state.page = 0;
      refresh();
      panel.querySelector(selector)?.focus();
    });
  }
  panel.querySelectorAll('[data-replay-page]').forEach((button) => button.addEventListener('click', () => {
    state.page = Number(button.dataset.replayPage);
    refresh();
    const timeline = panel.querySelector('.review-timeline');
    if (timeline) {
      timeline.tabIndex = -1;
      timeline.focus();
    }
  }));
}
