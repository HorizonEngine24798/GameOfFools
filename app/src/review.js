import { installPreferences } from './ui/preferences.js';
import { soundFx } from './ui/sound.js';
import { renderAiLabView } from './ui/aiLabView.js';
import { renderSurvivalLabView } from './ui/survivalLabView.js';
import { renderReplayView } from './ui/replayView.js';

installPreferences(document.getElementById('app-preferences'));

const panel = document.querySelector('#review-panel');
const state = { benchmarkGameId: 'black_and_white' };
let files = { summary: null, events: [], decisions: [], names: [] };
let importError = '';
let importId = 0;
let typeFilter = '';
let sources = 'events';
const PAGE_SIZE = 30;
let page = 0;
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const label = (value) => String(value || '').toLowerCase().replaceAll('_', ' ');
const selectTab = () => {
  const tab = location.hash.slice(1);
  return ['review', 'tournaments', 'benchmarks'].includes(tab) ? tab : 'replays';
};

async function readFiles(event) {
  const selection = [...event.target.files];
  if (!selection.length) return;
  const id = ++importId;
  const next = { summary: null, events: [], decisions: [], names: [] };
  try {
    for (const file of selection) {
      if (file.size > 30 * 1024 * 1024) throw new Error(`${file.name} exceeds the 30 MB file limit.`);
      const text = await file.text();
      if (file.name.endsWith('.jsonl')) {
        const rows = text.split(/\r?\n/).flatMap((line, index) => {
          if (!line.trim()) return [];
          try { return [JSON.parse(line)]; }
          catch { throw new Error(`${file.name}, line ${index + 1}, contains invalid JSON.`); }
        });
        if (rows.length && rows.every((row) => typeof row?.event_type === 'string')) {
          next.events.push(...rows);
        } else if (rows.length && rows.every((row) => typeof row?.turn_id === 'string' && typeof row?.status === 'string')) {
          next.decisions.push(...rows);
        } else if (rows.length) {
          throw new Error(`${file.name} needs event_type or turn_id and status on every record.`);
        }
      } else {
        let summary;
        try { summary = JSON.parse(text); }
        catch { throw new Error(`${file.name} contains invalid JSON.`); }
        if (!Array.isArray(summary?.standings) || summary.standings.some((entry) => !entry || typeof entry !== 'object')) {
          throw new Error(`${file.name} needs a standings array from summary.json.`);
        }
        if (next.summary) throw new Error('Choose one summary file per review.');
        next.summary = summary;
      }
      next.names.push(file.name);
    }
    if (id !== importId) return;
    files = next;
    soundFx.play('reveal');
    sources = next.events.length || !next.decisions.length ? 'events' : 'decisions';
    typeFilter = '';
    page = 0;
    importError = '';
  } catch (error) {
    if (id !== importId) return;
    importError = error.message;
    soundFx.play('error');
  }
  if (selectTab() === 'review') render();
}

function renderFiles() {
  const rows = files[sources];
  const key = sources === 'events' ? 'event_type' : 'status';
  const types = [...new Set(rows.map((row) => row[key]))].sort();
  const filtered = typeFilter ? rows.filter((row) => row[key] === typeFilter) : rows;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const summary = files.summary;
  const showsAdvantageSpend = summary?.standings.some((seat) => seat.main_match_advantage_spend != null);
  const latest = filtered.slice().reverse().slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  panel.innerHTML = `
    <section class="surface-card review-import">
      <div>
        <h2>Open a run</h2>
        <p>Choose a tournament’s <code>summary.json</code>, <code>events.jsonl</code>, or <code>decisions.jsonl</code>. Files stay in your browser.</p>
        ${files.names.length ? `<p class="review-file-list">${files.names.map(esc).join(' · ')}</p>` : ''}
        ${importError ? `<p role="alert" class="review-error">${esc(importError)}</p>` : ''}
      </div>
      <div class="club-actions">
        <label class="btn btn-primary review-file-button">Choose files<input id="review-files" type="file" accept=".json,.jsonl" multiple></label>
        ${files.names.length ? '<button id="clear-review" class="btn">Clear</button>' : ''}
      </div>
    </section>
    ${summary ? `
      <section class="surface-card review-results">
        <h2>${esc(summary.run_name || 'Run standings')}</h2>
        <p>${esc(summary.days_completed ?? '—')} ${summary.days_completed === 1 ? 'day' : 'days'} completed · ${summary.finished ? 'Run finished' : 'Run in progress'}${summary.champion ? ` · Champion ${esc(summary.champion.display_name || summary.champion.seat_id || summary.champion)}` : ''}</p>
        <div class="review-table-wrap">
          <table class="review-table">
            <thead><tr><th scope="col">Player</th><th scope="col">Model</th><th scope="col">Outcome</th><th scope="col">Pieces</th>
            ${showsAdvantageSpend ? '<th scope="col">Pieces spent on advantages</th>' : ''}<th scope="col">Duel wins</th></tr></thead>
            <tbody>${summary.standings.map((seat) => `
              <tr><th scope="row">${esc(seat.display_name || seat.seat_id)}</th><td>${esc(seat.model || '—')}</td>
              <td>${seat.alive ? 'Survived' : seat.eliminated_day != null ? `Eliminated day ${esc(seat.eliminated_day)}` : '—'}</td>
              <td>${esc(seat.final_pieces ?? '—')}</td>${showsAdvantageSpend ? `<td>${esc(seat.main_match_advantage_spend ?? '—')}</td>` : ''}
              <td>${esc(seat.duel_wins ?? '—')}</td></tr>`).join('')}</tbody>
          </table>
        </div>
      </section>` : ''}
    ${files.events.length || files.decisions.length ? `
      <section class="surface-card review-results">
        <div class="club-section-head">
          <div><h2>Timeline</h2><p aria-live="polite">${filtered.length} of ${rows.length} records · Newest first</p></div>
          <div class="club-actions">
            <div class="club-segment" aria-label="Timeline source" role="group">
              ${['events', 'decisions'].map((source) => `
                <button data-source="${source}" aria-pressed="${sources === source}" ${files[source].length ? '' : 'disabled'}>${source === 'events' ? 'Events' : 'Decisions'}</button>`).join('')}
            </div>
            <select id="review-filter" class="search-input" aria-label="${sources === 'events' ? 'Event type' : 'Decision status'}">
              <option value="">All ${sources === 'events' ? 'event types' : 'statuses'}</option>
              ${types.map((type) => `<option value="${esc(type)}" ${type === typeFilter ? 'selected' : ''}>${esc(label(type))}</option>`).join('')}
            </select>
          </div>
        </div>
        <ol class="review-timeline">${latest.map((row) => `
          <li>
            <span>${row.day == null ? '—' : `Day ${esc(row.day)}`} ${esc(row.clock)}</span>
            <div><strong>${esc(label(row[key]))}</strong>
              <p>${esc(row.text || row.game_name || row.speaker_name || row.agent_name || [row.seat, row.kind, row.reason].filter(Boolean).join(' · ') || row.turn_id || row.game_id || '')}</p>
              ${row.applied !== undefined || row.submitted !== undefined ? `<details><summary>Decision details</summary><pre>${esc(JSON.stringify({ submitted: row.submitted, applied: row.applied }, null, 2))}</pre></details>` : ''}
            </div>
          </li>`).join('')}</ol>
        ${pages > 1 ? `<div class="club-actions review-pagination">
          <button data-page="${page - 1}" class="btn btn-sm" ${page === 0 ? 'disabled' : ''}>Previous</button>
          <span>Page ${page + 1} of ${pages}</span>
          <button data-page="${page + 1}" class="btn btn-sm" ${page === pages - 1 ? 'disabled' : ''}>Next</button>
        </div>` : ''}
      </section>` : ''}
  `;
  panel.querySelector('#review-files').addEventListener('change', readFiles);
  panel.querySelector('#clear-review')?.addEventListener('click', () => {
    importId++;
    files = { summary: null, events: [], decisions: [], names: [] };
    importError = '';
    renderFiles();
    panel.querySelector('#review-files').focus();
  });
  panel.querySelector('#review-filter')?.addEventListener('change', (event) => {
    typeFilter = event.target.value;
    page = 0;
    renderFiles();
    panel.querySelector('#review-filter').focus();
  });
  panel.querySelectorAll('[data-source]').forEach((button) => button.addEventListener('click', () => {
    sources = button.dataset.source;
    typeFilter = '';
    page = 0;
    renderFiles();
    panel.querySelector(`[data-source="${sources}"]`).focus();
  }));
  panel.querySelectorAll('[data-page]').forEach((button) => button.addEventListener('click', () => {
    page = Number(button.dataset.page);
    renderFiles();
    const list = panel.querySelector('.review-timeline');
    list.tabIndex = -1;
    list.focus();
  }));
}

function render() {
  const tab = selectTab();
  document.querySelectorAll('[data-tab]').forEach((link) => {
    if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (tab === 'benchmarks') renderAiLabView(panel, state, () => { if (selectTab() === tab) render(); });
  else if (tab === 'tournaments') renderSurvivalLabView(panel, state, () => { if (selectTab() === tab) render(); });
  else if (tab === 'review') renderFiles();
  else renderReplayView(panel, () => { if (selectTab() === tab) render(); });
}

window.addEventListener('hashchange', render);
document.querySelector('.review-nav').addEventListener('click', (event) => {
  if (event.target.closest('[data-tab]')) soundFx.play('select');
});
render();
