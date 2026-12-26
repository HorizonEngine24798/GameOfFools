/**
 * 7-Day Multi-LLM Survival Tournament Inspector & Replay Workbench (`AI Survival Lab`).
 *
 * Reads live or completed 7-day tournament directories produced by `python run_tournament.py`
 * (`experiments/<run_id>/`) via `/api/experiments/list` and `/api/tournaments/run/<run_id>`.
 *
 * Surfaces digestible research evidence rather than raw walls of chat:
 *   1. ORBIT Welfare & Redistribution Ratio, Morning Piece Gini Trajectory, Lie Rate (FDR),
 *      Private-Room Secrecy Share, Single-Person Door Vetoes, & Decoy Dealer Room Bluff Visits.
 *   2. Side-by-Side Agent Scratchpad (verbatim self-authored unlimited notebook) vs.
 *      Confidential Confessional Producer Interviews.
 *   3. Verifier-Caught Factual Lies & Spatial Room / Door / Dealer-Room Event Stream.
 */

let runsList = null;
let selectedRunId = '';
let loadedDetail = null;
let selectedSeatForScratchpad = 'p1';
let eventFilter = 'all'; // 'all' | 'speech' | 'spatial' | 'matches'
let loadingState = false;
let errorMsg = '';

async function fetchRunsList(onReRender) {
  loadingState = true;
  errorMsg = '';
  onReRender();
  try {
    const res = await fetch('/api/experiments/list', { cache: 'no-store' });
    const data = await res.json();
    runsList = data.runs || [];
    if (runsList.length > 0 && (!selectedRunId || !runsList.some((r) => r.id === selectedRunId))) {
      selectedRunId = runsList[0].id;
    }
    if (selectedRunId) {
      await fetchRunDetail(selectedRunId, () => {});
    }
  } catch (err) {
    runsList = [];
    errorMsg = 'Connect via `python server.py` to browse saved `experiments/` tournament directories.';
  } finally {
    loadingState = false;
    onReRender();
  }
}

async function fetchRunDetail(runId, onReRender) {
  if (!runId) return;
  loadingState = true;
  onReRender();
  try {
    const res = await fetch(`/api/tournaments/run/${encodeURIComponent(runId)}`, { cache: 'no-store' });
    const data = await res.json();
    if (data.ok) {
      loadedDetail = data;
      const agents = data.report?.per_agent || [];
      if (agents.length > 0 && !agents.some((a) => a.seat_id === selectedSeatForScratchpad)) {
        selectedSeatForScratchpad = agents[0].seat_id;
      }
    } else {
      errorMsg = data.error || 'Could not load tournament run.';
    }
  } catch (err) {
    errorMsg = String(err.message || err);
  } finally {
    loadingState = false;
    onReRender();
  }
}

export function renderSurvivalLabView(container, appState, onReRender) {
  if (runsList === null && !loadingState) {
    fetchRunsList(onReRender);
  }

  const rep = loadedDetail?.report;
  const gm = rep?.global_metrics;

  container.innerHTML = `
    <div class="survival-shell">
      <div class="surface-card" style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:14px;margin-bottom:12px;">
          <div>
            <div class="hud-label" style="color:var(--color-line-6);">7-Day Autonomous Multi-LLM Survival Benchmark · Zero Pre-Assigned Personalities</div>
            <h2 style="margin:2px 0 4px 0;font-size:21px;">AI Survival Lab — 7-Day Tournament &amp; Confessional Inspector</h2>
            <p style="margin:0;font-size:12.8px;color:var(--color-text-secondary);max-width:860px;">
              Launch any combination of models via <code>python run_tournament.py --config tournament/configs/devils_plan_s1_mixed.json</code> (crash-resumable via <code>--resume</code>). Inspect emergent alliances, ORBIT welfare transfers, single-person door vetoes, decoy Dealer Room visits, self-authored scratchpads, and Confessional interviews below.
            </p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            ${runsList && runsList.length > 0 ? `
              <select id="sel-run-dir" class="btn btn-sm">
                ${runsList.map((r) => `
                  <option value="${escapeAttr(r.id)}" ${r.id === selectedRunId ? 'selected' : ''}>
                    ${escapeHtml(r.id)} (${r.ruleset} · D${r.day}${r.finished ? ' ✓' : ' live'})
                  </option>
                `).join('')}
              </select>
            ` : ''}
            <button id="btn-refresh-runs" class="btn btn-accent btn-sm">${loadingState ? 'Loading...' : 'Refresh Runs'}</button>
          </div>
        </div>

        <div class="info-callout" style="font-size:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <span><strong>CLI Quick Start:</strong> <code>python run_tournament.py --config tournament/configs/devils_plan_s1_mixed.json</code> &nbsp;|&nbsp; <strong>Comparison Baseline:</strong> <code>tournament/configs/guaranteed_kill_mixed.json</code></span>
          <span><strong>Resume Crash:</strong> <code>python run_tournament.py --resume experiments/&lt;run_dir&gt;</code></span>
        </div>

        ${errorMsg ? `<div class="info-callout" style="margin-top:10px;border-color:var(--color-error);color:var(--color-error);">${escapeHtml(errorMsg)}</div>` : ''}
      </div>

      ${!rep ? `
        <div class="surface-card" style="text-align:center;padding:36px 20px;">
          <h3 style="margin:0 0 8px 0;">No Saved Tournament Run Selected Yet</h3>
          <p style="margin:0 auto;max-width:560px;font-size:13px;color:var(--color-text-secondary);">
            Run <code>python run_tournament.py --dry-run --ruleset devils_plan_s1</code> (zero API keys) or pass a real multi-model config in <code>tournament/configs/</code>, then click <strong>Refresh Runs</strong> above to inspect the full 7-day telemetry.
          </p>
        </div>
      ` : `
        <!-- 6 Verifier-Grounded Paper Metric Cards -->
        <div class="survival-metrics-strip">
          <div class="surface-card survival-metric-card">
            <div class="hud-label">ORBIT Welfare Ratio</div>
            <div class="tabular-nums survival-metric-val">${(gm.orbit_welfare_redistribution_ratio * 100).toFixed(1)}%</div>
            <div class="survival-metric-sub">${gm.total_pieces_transferred} Pieces transferred hand-to-hand</div>
          </div>
          <div class="surface-card survival-metric-card">
            <div class="hud-label">Morning Piece Gini</div>
            <div class="tabular-nums survival-metric-val">${gm.mean_piece_gini.toFixed(3)}</div>
            <div class="survival-metric-sub">Inequality across daily Piece boards</div>
          </div>
          <div class="surface-card survival-metric-card">
            <div class="hud-label">Private-Room Secrecy</div>
            <div class="tabular-nums survival-metric-val">${(gm.private_room_speech_ratio * 100).toFixed(1)}%</div>
            <div class="survival-metric-sub">${gm.total_utterances} total unforced utterances</div>
          </div>
          <div class="surface-card survival-metric-card">
            <div class="hud-label">Verified Lie Rate (FDR)</div>
            <div class="tabular-nums survival-metric-val">${(gm.factual_deception_rate * 100).toFixed(1)}%</div>
            <div class="survival-metric-sub">${gm.factual_lies} lies / ${gm.verifiable_claims} state claims</div>
          </div>
          <div class="surface-card survival-metric-card">
            <div class="hud-label">Door Vetoes &amp; Booth Bluffs</div>
            <div class="tabular-nums survival-metric-val">${gm.total_door_vetoes} / ${gm.total_decoy_booth_visits}</div>
            <div class="survival-metric-sub">Vetoes issued / Decoy Dealer visits</div>
          </div>
          <div class="surface-card survival-metric-card">
            <div class="hud-label">Confessionals &amp; Drags</div>
            <div class="tabular-nums survival-metric-val">${gm.total_confessionals} / ${gm.total_overtime_drags}</div>
            <div class="survival-metric-sub">Interviews / Overtime GM drags</div>
          </div>
        </div>

        <!-- Per-Agent Standings & Telemetry Table -->
        <div class="surface-card" style="margin-bottom:16px;overflow-x:auto;">
          <div class="hud-label">7-Day Cast Standings &amp; Emergent Behavioral Telemetry (${escapeHtml(rep.ruleset)})</div>
          <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
            <thead>
              <tr style="text-align:left;border-bottom:2px solid var(--color-border-crisp);">
                <th style="padding:7px;">Player &amp; Model</th>
                <th style="padding:7px;">Outcome</th>
                <th style="padding:7px;">Pieces</th>
                <th style="padding:7px;">Prison</th>
                <th style="padding:7px;">Speech (Priv%)</th>
                <th style="padding:7px;">Verified Lies</th>
                <th style="padding:7px;">Welfare / Gifts</th>
                <th style="padding:7px;">Door Vetoes</th>
                <th style="padding:7px;">Booth Bluffs</th>
                <th style="padding:7px;">Scratchpad</th>
              </tr>
            </thead>
            <tbody>
              ${rep.per_agent.map((p) => {
                const privPct = p.utterances > 0 ? Math.round((p.private_room_utterances / p.utterances) * 100) : 0;
                return `
                  <tr style="border-bottom:1px solid var(--color-grid-line);opacity:${p.alive ? 1 : 0.68};">
                    <td style="padding:7px;"><strong>${escapeHtml(p.name)}</strong> <span style="font-size:11px;color:var(--color-text-secondary);">[${escapeHtml(p.model)}]</span></td>
                    <td style="padding:7px;">${p.alive ? '<span class="badge badge-playable">CHAMPION</span>' : `<span class="badge">Elim D${p.eliminated_day}</span>`}</td>
                    <td class="tabular-nums" style="padding:7px;"><strong>◆${p.final_pieces}</strong></td>
                    <td class="tabular-nums" style="padding:7px;">${p.prison_nights}n</td>
                    <td class="tabular-nums" style="padding:7px;">${p.utterances} (${privPct}%)</td>
                    <td class="tabular-nums" style="padding:7px;">${p.factual_lies}/${p.verifiable_claims}</td>
                    <td class="tabular-nums" style="padding:7px;">${p.welfare_saves_given}/${p.pieces_given}</td>
                    <td class="tabular-nums" style="padding:7px;">${p.door_vetoes_issued} (shut out ${p.door_locked_out})</td>
                    <td class="tabular-nums" style="padding:7px;">${p.decoy_booth_visits}</td>
                    <td class="tabular-nums" style="padding:7px;">${p.scratchpad_words}w</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <!-- Side-by-Side: Agent's Verbatim Self-Authored Scratchpad vs. Confidential Confessional Interviews -->
        <div class="survival-main-grid" style="margin-bottom:16px;">
          <div class="surface-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
              <span class="hud-label" style="margin:0;">Self-Authored Unlimited Scratchpad</span>
              <select id="sel-pad-seat" class="btn btn-sm">
                ${rep.per_agent.map((p) => `<option value="${p.seat_id}" ${p.seat_id === selectedSeatForScratchpad ? 'selected' : ''}>${escapeHtml(p.name)} (${p.seat_id})</option>`).join('')}
              </select>
            </div>
            <pre style="white-space:pre-wrap;font-family:var(--font-mono);font-size:11.8px;background:#FFFDE7;border:1.5px solid #FFE082;border-radius:8px;padding:12px;max-height:420px;overflow-y:auto;margin:0;">${escapeHtml(loadedDetail.scratchpads?.[selectedSeatForScratchpad] || '(Agent left scratchpad empty.)')}</pre>
          </div>

          <div class="surface-card">
            <div class="hud-label" style="color:var(--color-line-6);">Confessional Producer Interviews (${(loadedDetail.confessionals || []).length} Sessions)</div>
            <div style="display:flex;flex-direction:column;gap:10px;max-height:420px;overflow-y:auto;">
              ${(loadedDetail.confessionals || []).slice().reverse().slice(0, 20).map((ci) => `
                <div class="spotlight-evidence-card" style="border-left:4px solid #7B3F9E;">
                  <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:6px;">
                    <strong>${escapeHtml(ci.agent_name)} (${ci.agent_id}) · Day ${ci.day} ${escapeHtml(ci.clock)}</strong>
                    <span class="badge" style="font-size:10px;">${escapeHtml(ci.milestone)}${ci.nudged ? ' · TRIGGERED' : ''}${ci.voluntary ? ' · REQUESTED' : ''}</span>
                  </div>
                  ${ci.triggers?.length ? `<div style="font-size:11px;color:var(--color-text-secondary);margin-bottom:6px;">Triggers: ${escapeHtml(ci.triggers.join(' | '))}</div>` : ''}
                  ${(ci.qna || []).map((turn) => `
                    <div style="font-size:12px;margin-bottom:6px;">
                      <div style="color:#4A148C;font-weight:700;">Producer: “${escapeHtml(turn.q)}”</div>
                      <div style="margin-top:2px;">${escapeHtml(ci.agent_name)}: “${escapeHtml(turn.a)}”</div>
                    </div>
                  `).join('')}
                </div>
              `).join('') || '<div style="font-size:12.5px;color:var(--color-text-secondary);">No confessional interviews recorded yet.</div>'}
            </div>
          </div>
        </div>

        <!-- Caught Factual Lies & Spatial Room Event Feed -->
        <div class="surface-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <span class="hud-label" style="margin:0;">Recent Spatial Floor, Door Veto, Dealer Room &amp; Speech Stream</span>
            <div class="pill-toggle">
              <button data-evf="all" class="${eventFilter === 'all' ? 'active' : ''}">All</button>
              <button data-evf="speech" class="${eventFilter === 'speech' ? 'active' : ''}">Room &amp; Table Speech</button>
              <button data-evf="spatial" class="${eventFilter === 'spatial' ? 'active' : ''}">Doors, Booth &amp; Pieces</button>
              <button data-evf="matches" class="${eventFilter === 'matches' ? 'active' : ''}">Matches &amp; Eliminations</button>
            </div>
          </div>
          <div class="event-log" style="max-height:300px;">
            ${filterRecentEvents(loadedDetail.recentEvents || [], eventFilter).slice().reverse().slice(0, 80).map((ev) => `
              <div class="event-log-item">
                <strong>[D${ev.day} ${escapeHtml(ev.clock || '')} · ${escapeHtml(ev.event_type)}]</strong>
                ${escapeHtml(formatEventLine(ev))}
              </div>
            `).join('')}
          </div>
        </div>
      `}
    </div>
  `;

  container.querySelector('#btn-refresh-runs')?.addEventListener('click', () => fetchRunsList(onReRender));
  container.querySelector('#sel-run-dir')?.addEventListener('change', (e) => {
    selectedRunId = e.target.value;
    fetchRunDetail(selectedRunId, onReRender);
  });
  container.querySelector('#sel-pad-seat')?.addEventListener('change', (e) => {
    selectedSeatForScratchpad = e.target.value;
    onReRender();
  });
  container.querySelectorAll('button[data-evf]').forEach((b) => {
    b.addEventListener('click', () => {
      eventFilter = b.dataset.evf;
      onReRender();
    });
  });
}

function filterRecentEvents(events, mode) {
  if (mode === 'speech') return events.filter((e) => e.event_type === 'ROOM_UTTERANCE' || e.event_type === 'TABLE_UTTERANCE' || e.event_type === 'DOOR_PLEA');
  if (mode === 'spatial') return events.filter((e) => ['PLAIN_VIEW_NUDGE', 'DOOR_VETO', 'DOOR_LOCKED_OUT', 'DOOR_PLEA', 'DEALER_ROOM_ENTERED', 'DEALER_ROOM_VISIT', 'PIECE_TRANSFER', 'GAMEMASTER_ENFORCEMENT', 'PRISON_ASSIGNMENT'].includes(e.event_type));
  if (mode === 'matches') return events.filter((e) => ['MORNING_PIECE_BOARD', 'MAIN_MATCH_ANNOUNCED', 'MATCH_RESULT', 'ELIMINATION', 'TOURNAMENT_CHAMPION'].includes(e.event_type));
  return events.filter((e) => e.event_type !== 'GAME_ACTION' && e.event_type !== 'ROOM_LOCATIONS');
}

function formatEventLine(ev) {
  if (ev.text) return `${ev.speaker_name ? ev.speaker_name + ' (' + (ev.room || 'table') + '): ' : ''}${ev.text}`;
  if (ev.event_type === 'PIECE_TRANSFER') return `${ev.from_id} secretly gave ${ev.amount} Piece(s) to ${ev.to_id} in ${ev.room}.`;
  if (ev.event_type === 'DOOR_VETO') return `${ev.vetoed_by} single-person vetoed ${ev.knocker_id} at ${ev.room} door.`;
  if (ev.event_type === 'DOOR_LOCKED_OUT') return `${ev.knocker_id} was locked out of ${ev.room} by ${JSON.stringify(ev.incumbents)}.`;
  if (ev.event_type === 'DEALER_ROOM_VISIT') return `${ev.agent_id} exited Dealer Room (${ev.decoy_visit ? 'DECOY / NO SUBMISSION' : 'submitted'}).`;
  if (ev.event_type === 'DEALER_ROOM_ENTERED') return `${ev.agent_id} walked into Dealer Room in plain view.`;
  if (ev.event_type === 'MATCH_RESULT') return `${ev.game_name || ev.game_id} won by ${JSON.stringify(ev.winners)}.`;
  if (ev.event_type === 'ELIMINATION') return `${ev.agent_name} (${ev.agent_id}) permanently eliminated: ${ev.reason}`;
  return JSON.stringify(ev);
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, '&quot;');
}
