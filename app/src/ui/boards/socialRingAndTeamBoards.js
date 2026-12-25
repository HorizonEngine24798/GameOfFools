import { renderSituationBanner, renderLegendBar, renderLogBox, playerColor } from '../boardHelpers.js';
import { renderWeaponSvg } from '../icons.js';

let draftJury = [];
let draftKing = null;
let draftQueen = null;

export function renderSocialRingAndTeamBoard(container, view, legalActions, onAction, ctx) {
  const { humanId } = ctx;
  const gid = view.gameId;
  const isFinished = view.phase === 'finished';
  const myTurn = !isFinished && view.turnPlayerId === humanId;
  const activePlayer = view.players.find((p) => p.id === view.turnPlayerId);

  // 1. SWORDS AND SHIELDS (Facing Team A vs Team B Columns with Vector Weapon Icons!)
  if (gid === 'swords_and_shields') {
    const teamA = view.players.filter((p) => view.teams[p.id] === 'A');
    const teamB = view.players.filter((p) => view.teams[p.id] === 'B');
    const myTeam = view.teams[humanId];

    const renderHandBadge = (side, item) => {
      const kind = item || 'unknown';
      const label = item ? item.replace('_', ' ').toUpperCase() : 'HIDDEN';
      return `
        <span class="badge" style="background:#FFFFFF;padding:4px 8px;gap:5px;">
          ${renderWeaponSvg(kind, 16)}
          <span>${side}: <strong>${label}</strong></span>
        </span>
      `;
    };

    const renderFighter = (p) => {
      const dead = !view.alive[p.id];
      const hands = view.visibleHands[p.id];
      const isLeader = p.id === view.myLeader;
      const canStrike = myTurn && !dead && view.teams[p.id] !== myTeam;
      return `
        <div class="surface-card" style="padding:10px;opacity:${dead ? 0.42 : 1};">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span class="player-avatar" style="width:26px;height:26px;font-size:11px;background:${playerColor(p)};">${p.monogram}</span>
              <strong style="font-size:13px;">${p.displayName}</strong>
            </div>
            ${isLeader ? '<span class="badge" style="background:#FFF9E6;border-color:#F2B705;">★ LEADER</span>' : ''}
            ${dead ? '<span class="badge">ELIMINATED</span>' : ''}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
            ${renderHandBadge('L', hands?.left)}
            ${renderHandBadge('R', hands?.right)}
          </div>
          ${canStrike ? `
            <div style="display:flex;gap:6px;margin-top:8px;">
              <button class="btn btn-sm btn-danger" data-strike="${p.id}" data-hand="left">Strike w/ Left</button>
              <button class="btn btn-sm btn-danger" data-strike="${p.id}" data-hand="right">Strike w/ Right</button>
            </div>
          ` : ''}
        </div>
      `;
    };

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: `Team A vs Team B · Your Team Leader: ${view.players.find((p) => p.id === view.myLeader)?.displayName}`,
        promptText: isFinished
          ? `Team ${view.winnerTeam} Wins!`
          : myTurn
            ? 'Pick an enemy fighter and strike with your Left or Right hand (attacking with a non-Sword bluff backfires)!'
            : `${activePlayer?.displayName} is attacking...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
      })}

      ${renderLegendBar([
        { icon: renderWeaponSvg('sword', 16), label: 'Sword (1 strike)' },
        { icon: renderWeaponSvg('dual_sword', 16), label: 'Dual Sword (pierces Shield)' },
        { icon: renderWeaponSvg('shield', 16), label: 'Shield (blocks 1 Sword)' },
      ])}

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
        <div>
          <div class="hud-label">Team A ${myTeam === 'A' ? '(Your Faction)' : '(Opposing Faction)'}</div>
          <div style="display:flex;flex-direction:column;gap:8px;">${teamA.map(renderFighter).join('')}</div>
        </div>
        <div>
          <div class="hud-label">Team B ${myTeam === 'B' ? '(Your Faction)' : '(Opposing Faction)'}</div>
          <div style="display:flex;flex-direction:column;gap:8px;">${teamB.map(renderFighter).join('')}</div>
        </div>
      </div>
      ${view.history?.length ? renderLogBox('Combat Log', view.history) : ''}
    `;
    if (myTurn) {
      container.querySelectorAll('button[data-strike]').forEach((b) => {
        b.addEventListener('click', () => onAction({ type: 'ATTACK', targetId: b.dataset.strike, hand: b.dataset.hand, claimWeapon: 'sword' }));
      });
    }
    return;
  }

  // 2. DISTRIBUTION GAME
  if (gid === 'distribution_game') {
    const others = view.players.filter((p) => p.id !== humanId);
    if (!draftKing || draftKing === humanId) draftKing = others[0]?.id;
    if (!draftQueen || draftQueen === humanId || draftQueen === draftKing) draftQueen = others[1]?.id;

    container.innerHTML = `
      ${renderSituationBanner({
        phaseLabel: 'Royal Banquet · 20M Distribution Order',
        promptText: isFinished
          ? `True King was ${view.players.find((p) => p.id === view.knownRoyals?.kingId)?.displayName} & Queen was ${view.players.find((p) => p.id === view.knownRoyals?.queenId)?.displayName}!`
          : myTurn
            ? 'Study the 1st → Last prize distribution order set by the secret King & Queen, then cast your deduction vote below!'
            : `${activePlayer?.displayName} is voting...`,
        isMyTurn: myTurn,
        isFinished,
        activePlayer,
        rightMetricLabel: 'Your Share',
        rightMetricValue: `${view.shares[humanId]}M`,
      })}

      ${view.knownRoyals && !isFinished ? `<div class="rules-special-callout" style="margin-bottom:12px;"><strong>You are Royalty!</strong> King: ${view.players.find((p) => p.id === view.knownRoyals.kingId)?.displayName} · Queen: ${view.players.find((p) => p.id === view.knownRoyals.queenId)?.displayName}</div>` : ''}

      <div class="hud-label">Official Distribution Order (1st → ${view.order.length}th)</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill, minmax(150px, 1fr));gap:8px;margin-bottom:16px;">
        ${view.order.map((pid, idx) => {
          const p = view.players.find((x) => x.id === pid);
          return `
            <div class="surface-card" style="padding:10px;display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div class="hud-label" style="margin:0;">#${idx + 1} in Order</div>
                <strong style="font-size:13px;">${p.displayName}</strong>
              </div>
              <span class="badge tabular-nums" style="font-size:13px;">${view.shares[pid]}M</span>
            </div>
          `;
        }).join('')}
      </div>

      ${myTurn ? `
        <div class="surface-card" style="background:var(--color-bg-primary);text-align:center;">
          <div class="hud-label">Cast Your King &amp; Queen Vote (Any 2 Players)</div>
          <div style="display:flex;gap:12px;justify-content:center;align-items:center;flex-wrap:wrap;margin-top:8px;">
            <label style="font-size:12.5px;font-weight:600;">King:
              <select id="sel-dist-king" class="btn btn-sm">
                ${others.map((p) => `<option value="${p.id}" ${draftKing === p.id ? 'selected' : ''}>${p.displayName}</option>`).join('')}
              </select>
            </label>
            <label style="font-size:12.5px;font-weight:600;">Queen:
              <select id="sel-dist-queen" class="btn btn-sm">
                ${others.map((p) => `<option value="${p.id}" ${draftQueen === p.id ? 'selected' : ''}>${p.displayName}</option>`).join('')}
              </select>
            </label>
            <button id="btn-dist-vote" class="btn btn-primary" ${draftKing !== draftQueen ? '' : 'disabled'}>Submit Royal Vote</button>
          </div>
        </div>
      ` : ''}
    `;
    if (myTurn) {
      container.querySelector('#sel-dist-king')?.addEventListener('change', (e) => {
        draftKing = e.target.value;
        if (draftQueen === draftKing) draftQueen = others.find((p) => p.id !== draftKing)?.id;
        renderSocialRingAndTeamBoard(container, view, legalActions, onAction, ctx);
      });
      container.querySelector('#sel-dist-queen')?.addEventListener('change', (e) => {
        draftQueen = e.target.value;
        if (draftKing === draftQueen) draftKing = others.find((p) => p.id !== draftQueen)?.id;
        renderSocialRingAndTeamBoard(container, view, legalActions, onAction, ctx);
      });
      container.querySelector('#btn-dist-vote')?.addEventListener('click', () => {
        onAction({ type: 'VOTE_ROYALTY', kingGuess: draftKing, queenGuess: draftQueen });
      });
    }
    return;
  }

  // 3. VIRUS GAME & JURY GAME (2D Circular Ring Table!)
  const n = view.players.length;
  const cx = 210, cy = 175, rx = 165, ry = 132;
  const jSize = view.jurySize || 3;
  if (gid === 'jury_game' && view.subPhase === 'nominate' && myTurn && draftJury.length === 0) {
    draftJury = [humanId];
  }

  container.innerHTML = `
    ${renderSituationBanner({
      phaseLabel: gid === 'jury_game'
        ? `Trial ${view.round} · Guilty ${view.guiltyCount}/3 vs Not Guilty ${view.notGuiltyCount}/3`
        : `Round ${view.round}/${view.totalRounds} · Cure Synthesis: ${view.cureProgress}/2`,
      promptText: isFinished
        ? `Match Complete — ${(view.winnerTeam || '').toUpperCase()} Victory!`
        : myTurn
          ? (gid === 'jury_game'
              ? (view.subPhase === 'nominate' ? `You are Foreperson! Click seats around the ring to select ${jSize} Jurors (${draftJury.length}/${jSize}).` : 'You are on the Jury! Cast your secret Verdict below.')
              : `Your Secret Role is ${view.knownRoles[humanId].toUpperCase()}. Click a target around the ring or Pass!`)
          : `${activePlayer?.displayName} is acting...`,
      isMyTurn: myTurn,
      isFinished,
      activePlayer,
      rightMetricLabel: 'Your Secret Role',
      rightMetricValue: view.knownRoles[humanId]?.replace('_', ' ').toUpperCase(),
    })}

    ${gid === 'jury_game'
      ? renderLegendBar([
          { label: '<strong>Unanimous Guilty:</strong> Citizens score +1 (3 wins)' },
          { label: '<strong>1+ Not Guilty Ballot:</strong> Criminals score +1 (3 wins)' },
        ])
      : renderLegendBar([
          { label: '<strong>Researchers:</strong> Scan Antibody twice (2/2 Cure = Citizen Win)' },
          { label: '<strong>Officer:</strong> Eliminate Terrorists · <strong>Terrorists:</strong> Infect all Citizens' },
        ])}

    <div style="position:relative;width:420px;height:350px;max-width:100%;margin:0 auto 14px auto;background:#F8FAFC;border:2px solid var(--color-border-crisp);border-radius:16px;">
      <svg viewBox="0 0 420 350" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;">
        <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#C4C9CE" stroke-width="2.5" stroke-dasharray="6 4" />
        <text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#26292B">
          ${gid === 'virus_game' ? `CURE: ${view.cureProgress} / 2` : `VERDICTS: ${view.guiltyCount}G · ${view.notGuiltyCount}NG`}
        </text>
        <text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="10" fill="#646B70">SEATING RING (#1 → #${n})</text>
      </svg>

      ${view.players.map((p, i) => {
        const angle = (2 * Math.PI * i) / n - Math.PI / 2;
        const leftPct = ((cx + rx * Math.cos(angle)) / 420) * 100;
        const topPct = ((cy + ry * Math.sin(angle)) / 350) * 100;
        const dead = view.alive && !view.alive[p.id];
        const inf = view.infected?.[p.id];
        const roleKnown = view.knownRoles?.[p.id] && view.knownRoles[p.id] !== '?' ? view.knownRoles[p.id] : null;
        const inDraft = gid === 'jury_game' && view.subPhase === 'nominate' && draftJury.includes(p.id);
        const onJury = view.nominatedJury?.includes(p.id);

        return `
          <button
            data-ring-pid="${p.id}"
            style="position:absolute;left:${leftPct.toFixed(1)}%;top:${topPct.toFixed(1)}%;transform:translate(-50%,-50%);min-width:88px;padding:5px 7px;border-radius:8px;background:${inDraft || onJury ? '#E1F5FE' : '#FFFFFF'};border:2px solid ${inDraft || onJury ? '#0088CC' : inf ? '#E53935' : playerColor(p)};opacity:${dead ? 0.4 : 1};cursor:${myTurn && !dead ? 'pointer' : 'default'};text-align:center;"
          >
            <div style="font-size:11px;font-weight:700;white-space:nowrap;">#${i + 1} ${p.displayName.slice(0, 9)}</div>
            <div style="font-size:9.5px;font-weight:600;color:${inf ? '#C62828' : '#646B70'};">
              ${dead ? 'ELIMINATED' : inf ? 'INFECTED' : roleKnown ? roleKnown.replace('_', ' ').toUpperCase() : 'Seat ' + (i + 1)}
            </div>
          </button>
        `;
      }).join('')}
    </div>

    ${myTurn && gid === 'jury_game' && view.subPhase === 'nominate' ? `
      <div class="action-bar">
        <button id="btn-jury-nom" class="btn btn-primary" ${draftJury.length === jSize ? '' : 'disabled'}>
          Confirm Jury Slate (${draftJury.length}/${jSize})
        </button>
      </div>
    ` : ''}

    ${myTurn && gid === 'jury_game' && view.subPhase === 'vote_verdict' ? `
      <div class="action-bar">
        <button id="btn-v-guilty" class="btn btn-success">Vote GUILTY</button>
        <button id="btn-v-notguilty" class="btn btn-danger">Vote NOT GUILTY</button>
      </div>
    ` : ''}

    ${myTurn && gid === 'virus_game' ? `
      <div class="action-bar">
        ${legalActions.map((a, idx) => `
          <button class="btn ${a.type === 'PASS' ? '' : 'btn-accent'} btn-sm" data-vir-idx="${idx}">
            ${a.type === 'PASS' ? 'Pass Action' : `${a.type} ${view.players.find((p) => p.id === a.targetId)?.displayName}`}
          </button>
        `).join('')}
      </div>
    ` : ''}

    ${view.history?.length ? renderLogBox('Ring History', view.history.map((h) => typeof h === 'string' ? h : `Trial ${h.round}: [${h.jury.map((id) => view.players.find((p) => p.id === id)?.displayName).join(', ')}] → ${h.verdict}${h.notGuiltyBallots ? ` (${h.notGuiltyBallots} Not Guilty)` : ''}`)) : ''}
  `;

  if (myTurn) {
    if (gid === 'jury_game' && view.subPhase === 'nominate') {
      container.querySelectorAll('button[data-ring-pid]').forEach((b) => {
        b.addEventListener('click', () => {
          const pid = b.dataset.ringPid;
          if (draftJury.includes(pid)) draftJury = draftJury.filter((x) => x !== pid);
          else if (draftJury.length < jSize) draftJury = [...draftJury, pid];
          renderSocialRingAndTeamBoard(container, view, legalActions, onAction, ctx);
        });
      });
      container.querySelector('#btn-jury-nom')?.addEventListener('click', () => {
        const slate = draftJury.slice();
        draftJury = [];
        onAction({ type: 'NOMINATE_JURY', jury: slate });
      });
    }
    container.querySelector('#btn-v-guilty')?.addEventListener('click', () => onAction({ type: 'VOTE_VERDICT', vote: 'guilty' }));
    container.querySelector('#btn-v-notguilty')?.addEventListener('click', () => onAction({ type: 'VOTE_VERDICT', vote: 'not_guilty' }));

    if (gid === 'virus_game') {
      container.querySelectorAll('button[data-ring-pid]').forEach((b) => {
        b.addEventListener('click', () => {
          const pid = b.dataset.ringPid;
          const match = legalActions.find((a) => a.targetId === pid);
          if (match) onAction(match);
        });
      });
      container.querySelectorAll('button[data-vir-idx]').forEach((b) => {
        b.addEventListener('click', () => onAction(legalActions[Number(b.dataset.virIdx)]));
      });
    }
  }
}
