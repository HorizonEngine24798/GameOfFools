import { ROUTES } from '../../games/relayGrid.js';
import { renderActionButtons, renderLogBox, renderSituationBanner } from '../boardHelpers.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const TEAM = ['Blue', 'Orange'];

function banner(view, legal, promptText, rightMetricLabel, rightMetricValue) {
  const player = view.players.find(({ id }) => id === view.turnPlayerId);
  return renderSituationBanner({
    phaseLabel: `Round ${view.round} of ${view.totalRounds}`, promptText,
    isMyTurn: legal.length > 0, isFinished: view.phase === 'finished',
    activePlayer: player && { ...player, displayName: escapeHtml(player.displayName) },
    rightMetricLabel, rightMetricValue,
  });
}

export function renderSignalLedgerBoard(container, view, legal, onAction) {
  const name = (id) => escapeHtml(view.players.find((player) => player.id === id)?.displayName);
  const finished = view.phase === 'finished';
  const prompt = finished ? 'All signals resolved.' : view.phase === 'signal'
    ? (legal.length ? 'Announce a number. You may tell the truth or bluff.' : 'Waiting for a signal.')
    : (legal.length ? 'Accept this signal or challenge it. You may buy one parity clue.' : 'Waiting for a response.');
  const actions = renderActionButtons(legal, ({ type, claim }) => ({
    SIGNAL: `Announce ${claim}`, ACCEPT: 'Accept', CHALLENGE: 'Challenge', SCAN: `Scan · ${view.scanCost} credits`,
  })[type], onAction, container);

  container.innerHTML = `
    ${banner(view, legal, prompt, 'Your credits', view.credits[view.viewerId] ?? '—')}
    ${!finished ? `<section class="surface-card">
      <h3>Current signal</h3>
      <p>Sender <strong>${name(view.senderId)}</strong></p>
      <p>Your number <strong>${view.myValue ?? 'Hidden'}</strong> · Announcement <strong>${view.claim ?? 'Pending'}</strong></p>
      ${view.myClue ? `<p>Your private clue <strong>${view.myClue}</strong></p>` : ''}
      ${legal.length ? actions.html : ''}
    </section>` : ''}
    ${renderLogBox('Round ledger', view.history.map(({ round, sender, reader, value, claim, challenged, scanned, points, earned }) =>
      `Round ${round} · ${name(sender)} announced <strong>${claim}</strong>, revealed <strong>${value}</strong>. ` +
      `${name(reader)} ${challenged ? 'challenged' : 'accepted'}${scanned ? ` after a ${view.scanCost}-credit scan` : ''}. ` +
      `Points +${points[sender]} / +${points[reader]} · Credits earned +${earned[sender]} / +${earned[reader]} (sender / reader).`))}`;
  actions.bind();
}

export function renderRelayGridBoard(container, view, legal, onAction) {
  const team = view.teams[view.viewerId];
  const finished = view.phase === 'finished';
  const latest = view.history.at(-1);
  const promptText = finished ? 'All routes resolved.' : legal.length
    ? 'Dispatch one tile. Play different routes or combine strength with your teammate.' : 'Waiting for the next dispatch.';
  const roster = TEAM.map((label, index) => `<div>
    <h3>${label}${index === team ? ' · Your team' : ''} · ${view.teamScores[index]} points</h3>
    ${view.players.filter(({ id }) => view.teams[id] === index).map(({ id, displayName }) => {
      const plan = view.plans[id];
      const remaining = view.budgets[id].slice();
      if (plan) remaining.splice(remaining.indexOf(plan.power), 1);
      return `<p>${escapeHtml(displayName)} · ${remaining.join(', ') || 'No tiles left'}${plan ?
        ` · Sent ${plan.power} to ${plan.route}` : ''}</p>`;
    }).join('')}
  </div>`).join('');
  const buttons = ROUTES.map((route) => renderActionButtons(
    legal.filter((action) => action.route === route), ({ power }) => `Send ${power}`, onAction, container,
    `data-dispatch-${route.toLowerCase()}`,
  ));

  container.innerHTML = `
    ${banner(view, legal, promptText, 'Your team', TEAM[team] ?? '—')}
    <section class="surface-card"><h3>Team supplies</h3>${roster}</section>
    ${!finished ? `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%, 180px),1fr));gap:10px;margin-top:10px;">
      ${ROUTES.map((route, index) => `<section class="surface-card">
        <h3>${route} · ${view.values[index]} ${view.values[index] === 1 ? 'point' : 'points'}</h3>
        ${legal.length ? buttons[index].html : ''}
      </section>`).join('')}
    </div>` : ''}
    ${latest ? renderLogBox('Round results', view.history.map(({ round, routes }) => `Round ${round} · ` + routes.map(
      ({ route, value, winner, strength }) => `${route} ${strength.join('–')} (${winner === null ? 'tie' : `${TEAM[winner]} +${value}`})`,
    ).join(' · '))) : ''}`;
  buttons.forEach(({ bind }) => bind());
}
