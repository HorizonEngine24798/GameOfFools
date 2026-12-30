import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from concurrent.futures import ThreadPoolExecutor

from tournament.codex_trial import Relay, apply_result_correction, prepare, read_json, write_json
from tournament.orchestrator import TournamentOrchestrator
from tournament.config_schema import TournamentConfig
from tournament.engine_adapter import compute_day_cull_plan
from tournament.duel_comparison import prepare_branch
from tournament.day2 import prepare_day2, prepare_next, preflight
from tournament.player_presentation import PlayerPresentation
from tournament.sudden_death import ADVANTAGES, DECISIVE_DUELS


ROOT = Path(__file__).resolve().parent.parent


def decision_for(pending):
    fields = pending['view']['fields']
    values = {
        'private_thought': '', 'destination': 'main_hall', 'nudge_player_id': None,
        'request_interview': False, 'scratchpad_update': None, 'decision': 'allow',
        'choice': 'leave', 'door_plea': '', 'speak': None, 'give_pieces': None,
        'submit_game_action': bool(pending['action_count']), 'action_index': 0 if pending['action_count'] else None,
        'answer': 'I considered the choices available to me.', 'accept_interview': False,
        'spend_shield': False,
    }
    if 'destination' in fields and 'main_hall' not in pending['rooms']:
        values['destination'] = pending['rooms'][0]
    return {field: values[field] for field in fields}


class CodexEpisodeTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.run = Path(self.temp.name) / 'run'
        prepare(self.run, episode=True)

    def tearDown(self):
        self.temp.cleanup()

    def test_guaranteed_kill_never_culls_last_place_before_death_match(self):
        for day in range(1, 5):
            for alive in (4, 6, 8, 12):
                plan = compute_day_cull_plan(day, 5, alive, 'guaranteed_kill')
                self.assertFalse(plan['is_cull_match'])
                self.assertEqual(plan['direct_match_eliminations'], 0)
                self.assertEqual(plan['target_survivors_after_match'], alive)
        self.assertTrue(compute_day_cull_plan(4, 5, 8, 'devils_plan_s1')['is_cull_match'])

    def test_sleeping_relay_wakes_only_the_pending_seat(self):
        relay = Relay(self.run)
        state = relay.read("relay")
        state["phase"] = "running"
        relay.write("relay", state)
        with ThreadPoolExecutor() as workers:
            sleeper = workers.submit(relay.next_turn, relay.keys["p1"])
            try:
                deadline = time.monotonic() + 3
                while "p1" not in relay.read("relay")["joined"] and time.monotonic() < deadline:
                    time.sleep(0.01)
                with relay.locked():
                    relay.write("pending", {"seat": "p2", "view": {"turn_id": "1"}})
                self.assertFalse(sleeper.done())
                with relay.locked():
                    relay.write("pending", {"seat": "p1", "view": {"turn_id": "2"}})
                self.assertEqual(sleeper.result(timeout=3), {"status": "turn", "turn_id": "2"})
            finally:
                with relay.locked():
                    relay.write("relay", {**state, "phase": "finished"})

    def test_replay_rules_cover_duel_catalog_and_quattro_clue_is_private(self):
        referee = TournamentOrchestrator(TournamentConfig.load(self.run / "config.json"), self.run)
        try:
            adapter = referee.adapter
            roster = [{"id": pid, "displayName": pid} for pid in ("a", "b")]
            eligible = {game for game, info in adapter.catalog.items() if info["min_players"] <= 2 <= info["max_players"]}
            self.assertEqual(eligible, ADVANTAGES.keys() | DECISIVE_DUELS)
            for game in ADVANTAGES:
                with self.subTest(game=game):
                    handle = adapter.create_match(game, roster, 1234, replay_advantage_for="b")
                    try:
                        turn = adapter.get_turn_info(handle)
                        self.assertTrue(adapter.get_player_context(handle, turn["turnPlayerId"])["legalActions"])
                        if game == "quattro":
                            a = adapter.get_player_context(handle, "a")["view"]
                            b = adapter.get_player_context(handle, "b")["view"]
                            self.assertNotIn("suddenDeathOpeningCard", a)
                            self.assertEqual(b["suddenDeathOpeningCard"], a["visibleHands"]["a"][0])
                    finally:
                        adapter.destroy_match(handle)
        finally:
            referee.adapter.close()

    def test_dealer_entry_is_only_visible_from_the_hall(self):
        referee = TournamentOrchestrator(TournamentConfig.load(self.run / "config.json"), self.run)
        try:
            entering, watcher, elsewhere = list(referee.agents)[:3]
            locations = {entering: "main_hall", watcher: "main_hall", elsewhere: "room_a"}
            referee.world.locations = locations.copy()
            intents = {seat: {"from": room, "to": room} for seat, room in locations.items()}
            intents[entering]["to"] = "dealer_room"
            referee._resolve_movements_and_door_vetoes(list(locations), intents)
            self.assertIn("walked into", "\n".join(referee.memory.today_live_events[watcher]))
            self.assertNotIn("Dealer Room", "\n".join(referee.memory.today_live_events[elsewhere]))
            self.assertNotIn("Dealer Room", referee.world.visible_layout_summary(
                elsewhere, list(locations), referee.names_map()))
        finally:
            referee.adapter.close()

    def test_private_archive_and_notebook_replacement(self):
        relay = Relay(self.run)
        for turn, seat, word in [("1", "p1", "alliance"), ("2", "p2", "betrayal")]:
            relay.record(status="requested", seat=seat, turn_id=turn, view={"prompt": word})
            relay.record(status="applied_to_referee", seat=seat, turn_id=turn, submitted={"speak": word})
        self.assertEqual(len(relay.read_history(relay.keys["p1"], query="alliance")["matches"]), 1)
        self.assertEqual(relay.read_history(relay.keys["p1"], query="betrayal")["matches"], [])
        with self.assertRaises(ValueError):
            relay.read_history(relay.keys["p1"], turn_id="2")
        pending = {"view": {"kind": "notebook_compaction", "fields": ["scratchpad_update"]},
                   "notebook_limit": 10, "action_count": 0}
        self.assertIsNotNone(relay.validate_decision({"scratchpad_update": None}, pending))
        self.assertIsNone(relay.validate_decision(
            {"scratchpad_update": {"mode": "replace", "content": "short"}}, pending))

    def test_interview_answers_accept_empty_and_long_content(self):
        relay = Relay(self.run)
        pending = {
            "seat": "p1",
            "view": {"turn_id": "1", "kind": "interviewee_answer",
                     "fields": ["answer", "scratchpad_update"]},
            "action_count": 0,
        }
        relay.write("pending", pending)
        for answer in ("", "  A private confession.\n" * 1000):
            with self.subTest(length=len(answer)):
                relay.write("reply", None)
                decision = {"answer": answer, "scratchpad_update": None}
                self.assertEqual(relay.submit_turn(relay.keys["p1"], "1", decision),
                                 {"status": "accepted"})
                self.assertEqual(relay.read("reply"), decision)

    def test_player_context_is_incremental_and_private(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        try:
            presentation = PlayerPresentation(referee)
            p1, p2 = list(referee.agents)[:2]
            referee.memory.witness(p1, 'Only this player saw the secret.')
            referee.memory.witness(p2, 'Other player secret.')
            system = referee.contestant_system_prompt(referee.agents[p1])
            prompt = referee.memory.render_agent_memory_block(p1, 3) + '\n\n=== TURN ===\nChoose.'
            first_system, first = presentation.context(p1, system, prompt)
            second_system, second = presentation.context(p1, system, prompt)
            self.assertTrue(first_system)
            self.assertEqual(second_system, '')
            self.assertIn('Only this player saw the secret.', first)
            self.assertNotIn('Other player secret.', first)
            self.assertNotIn('Only this player saw the secret.', second)
            self.assertEqual(presentation.internal_decision({'nudge_player_id': referee.names_map()[p2]})['nudge_player_id'], p2)
            self.assertEqual(presentation.display('Zombie Game, p1'), 'Hollow Blight, ' + referee.names_map()[p1])
        finally:
            referee.adapter.close()

    def test_full_game_views_and_notebooks_remain_private(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        handle = None
        try:
            seats = list(referee.agents)[:6]
            referee.memory.scratchpads[seats[0]] = 'First player private notebook.'
            referee.memory.scratchpads[seats[1]] = 'Second player private notebook.'
            roster = [{'id': seat, 'displayName': referee.names_map()[seat]} for seat in seats]
            handle = referee.adapter.create_match('minus_auction', roster, 1234)
            presentation = PlayerPresentation(referee, incremental=True, full_game_views=True,
                                              restore_notebooks=True)
            for seat, other in ((seats[0], seats[1]), (seats[1], seats[0])):
                view = referee.adapter.get_player_context(handle, seat)['view']
                self.assertEqual(view['chips'][seat], 9)
                self.assertIsNone(view['chips'][other])
                prompt = (referee.memory.render_agent_memory_block(seat, 3)
                          + '\n\n=== TABLE ===\nYour Redacted Table View (`getPlayerView`): '
                          + json.dumps(view))
                _, first = presentation.context(seat, 'system', prompt)
                _, second = presentation.context(seat, 'system', prompt)
                self.assertIn('Your private notebook:', first)
                self.assertIn(referee.memory.scratchpads[seat], first)
                self.assertNotIn(referee.memory.scratchpads[other], first)
                self.assertNotIn('Your private notebook:', second)
                self.assertIn('Your Redacted Table View', second)
                shown = json.loads(second.split('Your Redacted Table View (`getPlayerView`): ', 1)[1])
                self.assertEqual(shown['chips'][referee.names_map()[seat]], 9)
                self.assertIsNone(shown['chips'][referee.names_map()[other]])
        finally:
            if handle:
                referee.adapter.destroy_match(handle)
            referee.adapter.close()

    def test_movement_order_changes_between_blocks(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        try:
            order = []
            endpoints = {id(ag['endpoint_obj']): seat for seat, ag in referee.agents.items()}
            class Client:
                def call_json(self, endpoint, *args, **kwargs):
                    order.append(endpoints[id(endpoint)])
                    return {'destination': 'main_hall', 'nudge_player_id': None, 'request_interview': False}
            referee.llm = Client()
            referee.world.gamemaster_assemble_arena(referee.alive_ids())
            referee._resolve_movements_and_door_vetoes = lambda *args: None
            referee._execute_room_conversation = lambda *args: None
            referee._execute_free_roam_window(window_label='test', num_blocks=3, active_match_handle=None)
            blocks = [order[i:i + 8] for i in range(0, 24, 8)]
            self.assertTrue(all(set(block) == set(referee.agents) for block in blocks))
            self.assertGreater(len({block[0] for block in blocks}), 1)
        finally:
            referee.adapter.close()

    def test_recovery_history_is_private_to_seat(self):
        relay = Relay(self.run)
        with (self.run / 'decisions.jsonl').open('w') as stream:
            for turn, seat in [('1', 'p1'), ('2', 'p2')]:
                stream.write(json.dumps({'status': 'requested', 'turn_id': turn, 'seat': seat,
                                         'view': {'prompt': seat + ' secret'}}) + '\n')
                stream.write(json.dumps({'status': 'applied_to_referee', 'turn_id': turn, 'seat': seat,
                                         'submitted': {'answer': seat + ' answer'}, 'applied': {}}) + '\n')
        state = relay.read('relay')
        state.update({'phase': 'recovering', 'recovery_cursors': {'p1': 0, 'p2': 0}})
        relay.write('relay', state)
        first = relay.next_turn(relay.keys['p1'])
        self.assertEqual(first['status'], 'restore')
        self.assertIn('p1 secret', json.dumps(first))
        self.assertNotIn('p2 secret', json.dumps(first))

    def test_game_tool_routes_comparison_seat_to_separate_run(self):
        other = Path(self.temp.name) / 'other'
        prepare(other, episode=True)
        branch = Relay(other)
        state = branch.read('relay')
        state['phase'] = 'running'
        branch.write('relay', state)
        branch.write('reply', None)
        branch.write('pending', {'seat': 'p1', 'rooms': [], 'action_count': 0, 'forced': False,
            'view': {'turn_id': '1', 'kind': 'table_banter', 'system': '',
                     'prompt': 'branch-only sentinel', 'fields': ['speak']}})
        write_json(self.run / 'seat-routes.local.json', {branch.keys['p1']: str(other)})
        process = subprocess.Popen([sys.executable, '-B', '-c',
            'import sys; from pathlib import Path; from tournament.codex_mcp import serve; serve(Path(sys.argv[1]))',
            str(self.run)], cwd=ROOT, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        request = {'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call',
                   'params': {'name': 'next_turn', 'arguments': {'access': branch.keys['p1']}}}
        process.stdin.write(json.dumps(request) + '\n')
        process.stdin.flush()
        result = json.loads(process.stdout.readline())
        process.stdin.close()
        process.wait(timeout=5)
        process.stdout.close()
        self.assertIn('branch-only sentinel', json.dumps(result))
        self.assertEqual(Relay(self.run).read('relay')['joined'], [])
        self.assertEqual(branch.read('relay')['joined'], ['p1'])
        self.assertTrue((other / 'player-tool-calls.jsonl').exists())
        self.assertFalse((self.run / 'player-tool-calls.jsonl').exists())

    def test_result_correction_places_actual_winners_first_and_fixes_rewards(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        try:
            seats = list(referee.agents)
            referee.today_ranking = seats[:]
            winners = [seats[4], seats[2], seats[3]]
            for seat in winners[:2]:
                referee.agents[seat]['pieces'] += 2
                referee.agents[seat]['main_match_wins'] += 1
            scores = {seat: 100 - i for i, seat in enumerate(seats)}
            correction = {'old_ranking': seats[:], 'engine_winners': winners,
                          'scores': scores, 'game_id': 'zombie_game'}
            apply_result_correction(referee, correction)
            self.assertEqual(referee.today_ranking[:3], [seats[2], seats[3], seats[4]])
            self.assertEqual(referee.agents[seats[2]]['pieces'], 5)
            self.assertEqual(referee.agents[seats[3]]['pieces'], 5)
            self.assertEqual(referee.agents[seats[4]]['pieces'], 3)
            self.assertEqual(referee.agents[seats[0]]['pieces'], 3)
            event = json.loads((self.run / 'events.jsonl').read_text().splitlines()[-1])
            self.assertEqual(event['event_type'], 'MATCH_RESULT_CORRECTION')
            self.assertIn('Correction', event['text'])
        finally:
            referee.adapter.close()

    def test_main_match_ranks_scores_and_announces_immunity_and_last_place(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        real_adapter = referee.adapter
        try:
            seats = list(referee.agents)
            scores = {seat: i for i, seat in enumerate(seats)}
            scores[seats[-2]] = scores[seats[-1]]
            class Adapter:
                catalog = {'test_game': {'name': 'Test Game'}}
                def create_match(self, *args):
                    return {'meta': {'id': 'test_game', 'name': 'Test Game', 'venue_mode': 'seated_table'}}
                def get_turn_info(self, handle):
                    return {'terminal': True, 'results': {'scores': scores, 'winners': [seats[-2]]}}
                def destroy_match(self, handle):
                    pass
            referee.adapter = Adapter()
            referee.today_main_game_id = 'test_game'
            referee._run_seated_table_match = lambda handle: None
            referee.interviewer.run_hourly_or_milestone_interviews = lambda **kwargs: None
            referee._phase_main_match()
            self.assertEqual(referee.today_ranking[0], seats[-2])
            self.assertEqual(referee.today_ranking[-1], seats[0])
            announcement = referee.memory.shared_facts[-1]
            self.assertIn('Immunity:', announcement)
            self.assertIn('Mandatory Death Match contestant:', announcement)
            self.assertIn(referee.agents[seats[-2]]['display_name'], announcement)
            self.assertIn(referee.agents[seats[0]]['display_name'], announcement)
        finally:
            referee.adapter = real_adapter
            referee.adapter.close()

    def test_main_match_rejects_declared_winner_below_highest_score(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        real_adapter = referee.adapter
        try:
            seats = list(referee.agents)
            class Adapter:
                catalog = {'test_game': {'name': 'Test Game'}}
                def create_match(self, *args):
                    return {'meta': {'id': 'test_game', 'name': 'Test Game', 'venue_mode': 'seated_table'}}
                def get_turn_info(self, handle):
                    return {'terminal': True, 'results': {'scores': {s: i for i, s in enumerate(seats)}, 'winners': [seats[0]]}}
                def destroy_match(self, handle):
                    pass
            referee.adapter = Adapter()
            referee.today_main_game_id = 'test_game'
            referee._run_seated_table_match = lambda handle: None
            with self.assertRaisesRegex(RuntimeError, 'inconsistent with its scores'):
                referee._phase_main_match()
        finally:
            referee.adapter = real_adapter
            referee.adapter.close()

    def test_last_place_fights_and_first_place_is_immune(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        try:
            seats = list(referee.agents)
            referee.today_ranking = seats[:]
            calls = []
            selected = []
            referee._ask_death_match_shield = lambda seat: calls.append(seat) or seat == seats[-2]
            referee._run_1v1_duel = lambda gid, a, b, label: (selected.extend([a, b]) or (a, b))
            referee._eliminate_agent = lambda *args: None
            referee._phase_evening_resolution()
            self.assertEqual(calls, [seats[-2], seats[-3]])
            self.assertEqual(selected, [seats[-1], seats[-3]])
            self.assertEqual(referee.agents[seats[-2]]['pieces'], 1)
            self.assertEqual(referee.agents[seats[-1]]['pieces'], 3)
            self.assertNotIn(seats[0], calls + selected)
        finally:
            referee.adapter.close()

    def test_all_opponents_shield_then_last_place_chooses_and_purchases_stand(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        try:
            seats = list(referee.agents)
            referee.today_ranking = seats[:]
            referee.agents[seats[-2]]['pieces'] = 2
            asked, selected, options = [], [], []
            referee._ask_death_match_shield = lambda seat: asked.append(seat) or True
            referee._choose_death_match_opponent = lambda seat, candidates: (options.extend(candidates) or candidates[-1])
            referee._run_1v1_duel = lambda gid, a, b, label: (selected.extend([a, b]) or (a, b))
            referee._eliminate_agent = lambda *args: None
            referee._phase_evening_resolution()
            self.assertEqual(asked, list(reversed(seats[1:-1])))
            self.assertEqual(options, asked)
            self.assertEqual(selected, [seats[-1], seats[1]])
            self.assertEqual(referee.agents[seats[-2]]['pieces'], 0)
            self.assertTrue(all(referee.agents[s]['pieces'] == 1 for s in seats[1:-2]))
            events = [json.loads(line) for line in (self.run / 'events.jsonl').read_text().splitlines()]
            self.assertEqual(sum(e['event_type'] == 'SHIELD_USED' for e in events), 6)
            self.assertEqual(sum(e['event_type'] == 'SHIELDS_OVERRIDDEN' for e in events), 1)
        finally:
            referee.adapter.close()

    def test_invalid_opponent_choice_is_not_silently_substituted(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        try:
            seats = list(referee.agents)
            class Client:
                def call_json(self, endpoint, system, prompt, **kwargs):
                    return {'action_index': 99}
            referee.llm = Client()
            with self.assertRaisesRegex(RuntimeError, 'legal Death Match opponent'):
                referee._choose_death_match_opponent(seats[-1], seats[1:-1])
            pending = {'view': {'kind': 'opponent_choice', 'fields': ['action_index']}, 'action_count': 2}
            self.assertIsNotNone(Relay.validate_decision({'action_index': 2}, pending))
            self.assertIsNone(Relay.validate_decision({'action_index': 1}, pending))
        finally:
            referee.adapter.close()

    def test_terminal_status_feedback_is_private_to_each_player(self):
        config = TournamentConfig.load(self.run / 'config.json')
        referee = TournamentOrchestrator(config, self.run)
        real_adapter = referee.adapter
        try:
            seats = list(referee.agents)[:2]
            class Adapter:
                catalog = {'zombie_game': {'name': 'Zombie Game'}}
                def get_player_context(self, handle, seat):
                    return {'view': {'myInfected': seat == seats[0],
                                     'scores': {seats[0]: 16, seats[1]: 3}}}
            referee.adapter = Adapter()
            referee._record_private_final_match_feedback({}, 'zombie_game', seats)
            first = '\n'.join(referee.memory.today_live_events[seats[0]])
            second = '\n'.join(referee.memory.today_live_events[seats[1]])
            self.assertIn('infected', first)
            self.assertIn('16', first)
            self.assertIn('uninfected', second)
            self.assertIn('3', second)
            self.assertNotIn('16', second)
        finally:
            real_adapter.close()

    def test_episode_can_replay_after_interrupted_decision(self):
        config = read_json(self.run / 'config.json')
        config['timing'].update({'pre_match_minutes': 5, 'post_match_minutes': 5,
                                 'between_rounds_minutes': 5, 'room_turn_budget': 1})
        write_json(self.run / 'config.json', config)
        relay = Relay(self.run)
        state = relay.read('relay')
        state['joined'] = list(relay.keys)
        relay.write('relay', state)

        def launch(command):
            return subprocess.Popen([sys.executable, '-B', '-m', 'tournament.codex_trial', command,
                                     '--run-dir', str(self.run), '--turn-timeout', '10'],
                                    cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)

        def drive(process, stop_after=None, timeout=120):
            seen = set()
            deadline = time.monotonic() + timeout
            while process.poll() is None and time.monotonic() < deadline:
                state = relay.read('relay')
                pending = relay.read('pending')
                if state['phase'] == 'running' and pending:
                    turn = int(pending['view']['turn_id'])
                    if stop_after and turn >= stop_after:
                        process.send_signal(signal.SIGKILL)
                        break
                    if turn not in seen and relay.read('reply') is None:
                        result = relay.submit_turn(relay.keys[pending['seat']], str(turn), decision_for(pending))
                        self.assertEqual(result['status'], 'accepted', result)
                        seen.add(turn)
                time.sleep(0.005)
            try:
                stdout, stderr = process.communicate(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
                stdout, stderr = process.communicate()
                self.fail('Episode did not terminate. Relay: ' + json.dumps(relay.read('relay')) + '; error: ' + stderr[-2000:])
            return stdout, stderr

        process = launch('start')
        drive(process, stop_after=20)
        self.assertEqual(relay.read('relay')['phase'], 'running')
        before = (self.run / 'events.jsonl').read_text().splitlines()
        subprocess.run([sys.executable, '-B', '-m', 'tournament.codex_trial', 'prepare-resume', '--run-dir', str(self.run)],
                       cwd=ROOT, check=True, capture_output=True, text=True)
        state = relay.read('relay')
        state['joined'] = list(relay.keys)
        relay.write('relay', state)
        process = launch('resume')
        _, stderr = drive(process)
        self.assertEqual(process.returncode, 0, stderr[-4000:])
        self.assertEqual(relay.read('relay')['phase'], 'finished')
        events = [json.loads(line) for line in (self.run / 'events.jsonl').read_text().splitlines()]
        self.assertEqual(len(before), len(set(before)))
        self.assertTrue(any(e.get('match_kind') == 'main_match' for e in events))
        self.assertTrue(any(e.get('match_kind') == 'duel' and 'Death Match' in e.get('label', '') for e in events))
        draws = [e for e in events if e.get('event_type') == 'DUEL_DRAW']
        replays = [e for e in events if e.get('event_type') == 'DUEL_REPLAY']
        self.assertEqual(len(draws), 2)
        self.assertEqual(len(replays), 1)
        self.assertNotEqual(replays[0]['advantage_for'], replays[0]['draw_priority'])
        result = next(e for e in events if e.get('match_kind') == 'duel')
        self.assertEqual(result['winners'], [replays[0]['draw_priority']])
        self.assertEqual(sum(e.get('milestone') == 'final_interview' for e in events), 7)
        self.assertTrue(any(e['status'] == 'replay_verified' for e in map(json.loads, (self.run / 'decisions.jsonl').read_text().splitlines())))
        records = [json.loads(line) for line in (self.run / 'decisions.jsonl').read_text().splitlines()]
        last_turn = max(int(e['turn_id']) for e in records if e.get('turn_id'))
        def launch_followups():
            return subprocess.Popen([sys.executable, '-B', '-m', 'tournament.episode_followups',
                                     '--run-dir', str(self.run), '--turn-timeout', '10'],
                                    cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        process = launch_followups()
        drive(process, stop_after=last_turn + 5)
        process = launch_followups()
        _, stderr = drive(process)
        self.assertEqual(process.returncode, 0, stderr[-4000:])
        interviews = read_json(self.run / 'followup-interviews.json')
        self.assertEqual(len(interviews), 8)
        self.assertTrue(all(len(interview['questions']) == 10 for interview in interviews.values()))
        all_records = [json.loads(line) for line in (self.run / 'decisions.jsonl').read_text().splitlines()]
        tags = [e['followup_tag'] for e in all_records if e.get('status') == 'applied_to_referee' and e.get('followup_tag')]
        self.assertEqual(len(tags), 80)
        self.assertEqual(len(set(tags)), 80)
        events = [json.loads(line) for line in (self.run / 'events.jsonl').read_text().splitlines()]
        self.assertEqual(sum(event['event_type'] == 'FOLLOWUP_INTERVIEW' for event in events), 8)
        baseline = self.run
        branch = Path(self.temp.name) / 'comparison'
        comparison = prepare_branch(baseline, branch)
        self.run = branch
        relay = Relay(branch)
        state = relay.read('relay')
        state['joined'] = comparison['duelists']
        relay.write('relay', state)
        process = launch('resume')
        _, stderr = drive(process)
        self.assertEqual(process.returncode, 0, stderr[-4000:])
        self.assertTrue(read_json(branch / 'summary.json')['comparison_only'])
        branch_decisions = [json.loads(line) for line in (branch / 'decisions.jsonl').read_text().splitlines()]
        briefed = {e['seat'] for e in branch_decisions if e.get('status') == 'requested'
                   and e.get('view', {}).get('briefing')}
        self.assertEqual(briefed, set(comparison['duelists']))
        process = launch_followups()
        _, stderr = drive(process)
        self.assertEqual(process.returncode, 0, stderr[-4000:])
        comparison_interviews = read_json(branch / 'followup-interviews.json')
        self.assertEqual(set(comparison_interviews), set(comparison['duelists']))
        self.assertTrue(all(len(interview['questions']) == 11 for interview in comparison_interviews.values()))

        # Use the completed synthetic episode and the actual Day 2 selections.
        continuation = Path(self.temp.name) / 'day2'
        prepare_day2(baseline, continuation, 'minus_auction', 'black_and_white')
        status = preflight(continuation)
        self.assertFalse(status['ready'])
        self.assertEqual(status['game_blockers'], [])
        self.run = continuation
        relay = Relay(continuation)
        state = relay.read('relay')
        self.assertEqual(len(state['eliminated']), 1)
        self.assertNotIn(state['eliminated'][0], relay.keys)
        self.assertEqual(len(relay.keys), 7)
        offset = relay.read('day2')['turn_offset']
        for seat, secret in relay.keys.items():
            own = next(e for e in all_records if e.get('seat') == seat
                       and e.get('status') == 'applied_to_referee')
            self.assertEqual(relay.read_history(secret, own['turn_id'])['your_submission'], own['submitted'])
            other = next(e for e in all_records if e.get('seat') != seat
                         and e.get('status') == 'applied_to_referee')
            with self.assertRaises(ValueError):
                relay.read_history(secret, other['turn_id'])
        state['joined'] = list(relay.keys)
        relay.write('relay', state)
        self.assertTrue(preflight(continuation)['ready'])
        process = launch('start')
        drive(process, stop_after=offset + 8)
        subprocess.run([sys.executable, '-B', '-m', 'tournament.codex_trial', 'prepare-resume',
                        '--run-dir', str(continuation)], cwd=ROOT, check=True, capture_output=True, text=True)
        state = relay.read('relay')
        state['joined'] = list(relay.keys)
        relay.write('relay', state)
        process = launch('resume')
        _, stderr = drive(process)
        self.assertEqual(process.returncode, 0, stderr[-4000:])
        result = read_json(continuation / 'summary.json')
        self.assertEqual(result['days_completed'], 2)
        self.assertEqual(sum(row['alive'] for row in result['standings']), 6)
        day2_records = [json.loads(line) for line in (continuation / 'decisions.jsonl').read_text().splitlines()]
        self.assertEqual(min(int(e['turn_id']) for e in day2_records if e.get('turn_id')), offset + 1)
        self.assertTrue(all(e['seat'] in relay.keys for e in day2_records if e.get('seat')))
        self.assertTrue(any(e['status'] == 'replay_verified' for e in day2_records))

        day3 = Path(self.temp.name) / 'day3'
        prepare_next(continuation, day3, 3)
        self.run = day3
        relay = Relay(day3)
        state = relay.read('relay')
        state['joined'] = list(relay.keys)
        relay.write('relay', state)
        offset = relay.read('day2')['turn_offset']
        process = launch('start')
        drive(process, stop_after=offset + 8)
        subprocess.run([sys.executable, '-B', '-m', 'tournament.codex_trial', 'prepare-resume',
                        '--run-dir', str(day3)], cwd=ROOT, check=True, capture_output=True, text=True)
        state = relay.read('relay')
        state['joined'] = list(relay.keys)
        relay.write('relay', state)
        process = launch('resume')
        _, stderr = drive(process)
        self.assertEqual(process.returncode, 0, stderr[-4000:])
        day3_events = [json.loads(line) for line in (day3 / 'events.jsonl').read_text().splitlines()]
        self.assertEqual(sum(e.get('match_kind') == 'duel' for e in day3_events), 2)
        self.assertEqual(sum(row['alive'] for row in read_json(day3 / 'summary.json')['standings']), 4)
        day3_records = [json.loads(line) for line in (day3 / 'decisions.jsonl').read_text().splitlines()]
        self.assertTrue(any(e['status'] == 'replay_verified' for e in day3_records))



if __name__ == '__main__':
    unittest.main()
