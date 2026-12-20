/**
 * Social-Deduction & Coalition AI Helpers (ARCHITECTURE_AND_AI_SPEC.md)
 * Maintains a per-bot trustMatrix[playerId] in [-1, +1] from public votes,
 * claims, infections, challenges, and round outcomes.
 */
export function buildTrustMatrix(players, myId, events = [], baseTrust = 0) {
  const trust = {};
  for (const p of players) {
    if (p.id !== myId) trust[p.id] = baseTrust;
  }
  for (const ev of events) {
    if (!ev || !ev.actorId || ev.actorId === myId) continue;
    if (!(ev.actorId in trust)) continue;
    if (ev.type === 'SUPPORT' || ev.type === 'TRUTH' || ev.type === 'CURE_HELP') {
      trust[ev.actorId] = Math.min(1, trust[ev.actorId] + (ev.weight ?? 0.25));
    } else if (ev.type === 'ACCUSE' || ev.type === 'LIE_CAUGHT' || ev.type === 'ATTACK' || ev.type === 'SUSPICIOUS_VOTE') {
      trust[ev.actorId] = Math.max(-1, trust[ev.actorId] - (ev.weight ?? 0.35));
    }
  }
  return trust;
}

export function pickMostSuspicious(trustMatrix, candidates) {
  let worstId = candidates[0];
  let worstScore = Infinity;
  for (const id of candidates) {
    const t = trustMatrix[id] ?? 0;
    if (t < worstScore) {
      worstScore = t;
      worstId = id;
    }
  }
  return { id: worstId, trust: worstScore };
}

export function pickMostTrusted(trustMatrix, candidates) {
  let bestId = candidates[0];
  let bestScore = -Infinity;
  for (const id of candidates) {
    const t = trustMatrix[id] ?? 0;
    if (t > bestScore) {
      bestScore = t;
      bestId = id;
    }
  }
  return { id: bestId, trust: bestScore };
}
