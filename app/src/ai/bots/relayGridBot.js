import { pickRandom } from '../../core/rng.js';
import { ROUTES } from '../../games/relayGrid.js';
import { chooseEasyRandom, makeDecision } from '../framework.js';

function forecast(view, playerId, readHistory) {
  if (view.plans[playerId]) return [{ ...view.plans[playerId], probability: 1 }];
  const budgets = view.budgets[playerId];
  const options = ROUTES.flatMap((route, index) => {
    const past = readHistory ? view.history.filter(({ plans }) => plans[playerId].route === route).length : 0;
    return budgets.map((power) => ({ route, power, weight: 1 + view.values[index] + past }));
  });
  const total = options.reduce((sum, { weight }) => sum + weight, 0);
  return options.map(({ route, power, weight }) => ({ route, power, probability: weight / total }));
}

export function chooseRelayGridAction(view, legal, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legal, rng, 'Relay Grid');
  const { viewerId, teams, values } = view;
  const teammate = view.players.find(({ id }) => id !== viewerId && teams[id] === teams[viewerId]).id;
  const opponents = view.players.filter(({ id }) => teams[id] !== teams[viewerId]);
  const forecasts = [teammate, ...opponents.map(({ id }) => id)].map((id) =>
    forecast(view, id, difficulty === 'impossible'));
  const highest = Math.max(...view.budgets[viewerId]);
  const scored = legal.map((action) => {
    const routeIndex = ROUTES.indexOf(action.route);
    const cost = (action.power - 1) * (view.totalRounds - view.round) * 0.08;
    if (difficulty === 'medium') {
      const stacking = view.plans[teammate]?.route === action.route ? 1.2 : 0;
      const strength = action.power / highest;
      return values[routeIndex] * strength - cost - stacking;
    }

    // Only this route's strength changes between taking this action and playing elsewhere.
    const [partner, first, second] = forecasts.map((options) => {
      const counts = [0, 0, 0, 0];
      for (const option of options) counts[option.route === action.route ? option.power : 0] += option.probability;
      return counts;
    });
    let swing = 0;
    for (let mine = 0; mine < partner.length; mine++) {
      for (let left = 0; left < first.length; left++) {
        for (let right = 0; right < second.length; right++) {
          const margin = mine - left - right;
          swing += (Math.sign(margin + action.power) - Math.sign(margin)) * partner[mine] * first[left] * second[right];
        }
      }
    }
    return values[routeIndex] * swing - cost;
  });
  const best = Math.max(...scored);
  const action = pickRandom(legal.filter((_, index) => Math.abs(scored[index] - best) < 1e-9), rng);
  return makeDecision(action, {
    tier: difficulty,
    strategy: difficulty === 'medium' ? 'route_value' : 'route_strength_forecast',
    reasoning: `Send ${action.power} power to ${action.route} given the route values and remaining supply.`,
  });
}
