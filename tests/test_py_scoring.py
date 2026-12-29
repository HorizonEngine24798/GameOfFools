import math
import unittest

from tournament.py_engines import PY_ENGINES


class PythonScoringTest(unittest.TestCase):
    def test_zombie_initial_infection_and_final_zero(self):
        game = PY_ENGINES['zombie_game']
        players = [{'id': f'p{i}', 'displayName': f'P{i}'} for i in range(8)]
        state = game.create_initial_state(players, 42)
        self.assertEqual(state['totalRounds'], 3)
        self.assertEqual(len(state['initialZombies']), 2)
        original = state['initialZombies'][0]
        state['phase'] = 'finished'
        state['points'][original] = 999
        human = next(p['id'] for p in players if not state['infected'][p['id']])
        state['points'][human] = 1
        result = game.get_results(state)
        self.assertEqual(result['scores'][original], 0)
        self.assertEqual(result['winners'], [human])
        state['infected'] = {p['id']: True for p in players}
        self.assertEqual(set(game.get_results(state)['winners']), set(state['initialZombies']))

    def test_python_engines_return_top_scoring_winners(self):
        for gid, game in PY_ENGINES.items():
            players = [{'id': f'p{i}', 'displayName': f'P{i}'} for i in range(game.min_players)]
            for seed in (101, 202, 303):
                with self.subTest(game=gid, seed=seed):
                    state = game.create_initial_state(players, seed)
                    for _ in range(1000):
                        if game.is_terminal(state):
                            break
                        actor = state['turnPlayerId']
                        actions = game.get_legal_actions(state, actor)
                        self.assertTrue(actions, f'{gid} has no legal action for {actor}')
                        state, _ = game.apply_action(state, actor, actions[0])
                    self.assertTrue(game.is_terminal(state), f'{gid} did not terminate')
                    result = game.get_results(state)
                    scores = result['scores']
                    self.assertTrue(all(type(scores[p['id']]) in (int, float) and math.isfinite(scores[p['id']]) for p in players))
                    self.assertTrue(result['winners'])
                    self.assertTrue(all(scores[w] == max(scores.values()) for w in result['winners']))


if __name__ == '__main__':
    unittest.main()
