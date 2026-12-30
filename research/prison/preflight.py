"""Offline seeded rehearsal for format, visibility and game integration."""

from collections import Counter
import json
from pathlib import Path
import random
import tempfile

from run import MixedReferee, TournamentConfig, prepare, verify_schedule
from mixed_referee import DECISION_HEADER, MixedPresentation
from prison_format import one_hand_indian_poker, qualification, prison_duelists


class Scripted:
    last_native_reasoning = ''
    protocol = {'version': 4}

    def __init__(self, referee):
        self.referee = referee
        self.usage_totals = {'calls': 0, 'errors': 0}
        self.rng = random.Random(110)
        self.presentation = MixedPresentation(referee, incremental=True, full_game_views=True,
                                              restore_notebooks=True)
        self.visible_choices = 0
        self.visible_rooms = 0
        self.visible_season_questions = 0

    def reset_duel_views(self, players):
        for seat in players:
            self.presentation.reset_view(seat)

    def call_json(self, endpoint, system, prompt, schema_hint=None, dry_run_context=None):
        response = dict(schema_hint or {})
        context = dry_run_context or {}
        kind = context.get('prompt_kind')
        day = self.referee.day
        self.usage_totals['calls'] += 1
        if day < 4:
            assert 'revival' not in (system + ' ' + prompt).lower()
        if kind == 'interviewer_question':
            return {'question': 'What did you see at this stage?'}
        seat = next(seat for seat, ag in self.referee.agents.items() if ag['endpoint_obj'] is endpoint)
        _, prompt = self.presentation.context(seat, system, prompt)
        if kind == 'opponent_choice':
            assert DECISION_HEADER in prompt and '[0]' in prompt and 'Return {"action_index": integer}' in prompt
            self.visible_choices += 1
        if kind == 'room_speech':
            assert DECISION_HEADER in prompt and 'People here:' in prompt and 'minutes' in prompt
            self.visible_rooms += 1
        if context.get('followup_tag'):
            assert DECISION_HEADER in prompt and 'Private season-end interview.' in prompt
            self.visible_season_questions += 1
        if kind == 'interviewee_answer':
            return {'answer': 'Synthetic observation.', 'scratchpad_update': None}
        if kind == 'room_speech':
            if 'Dorm —' in prompt:
                assert f'PRISON-{day}-CANARY' not in prompt
                response['speak'] = f'DORM-{day}-CANARY'
            if 'Prison —' in prompt:
                if 'Before the prison death match' in prompt:
                    assert f'DORM-{day}-CANARY' not in prompt
                response['speak'] = f'PRISON-{day}-CANARY'
        if 'action_index' in response:
            options = context['legal_actions']
            response['action_index'] = 1 if 'Only one purchase' in prompt else self.rng.randrange(len(options))
        return response


def run():
    for n, day in ((8, 1), (6, 2), (4, 3), (4, 4)):
        ordered = list(range(n))
        immune, prisoners = qualification(ordered, day)
        saved = prisoners.pop(0) if day < 4 else None
        duel = prison_duelists(ordered, immune, prisoners, saved)
        assert len(set(duel)) == 2 and not set(duel) & set(immune) and n - 1 not in duel
        if day == 4:
            assert immune == [0] and duel == [2, 1]

    class TieTable:
        def __init__(self, players):
            self.players = players
            self.rng = random.Random(8)
            self.result = None
            self.memory = self

        def names_map(self):
            return {p: p for p in self.players}

        def alive_ids(self):
            return self.players

        def announce(self, text, audience, event_type, **fields):
            if event_type == 'BOTTOM_TIE_RESULT':
                self.result = fields

        def choose(self, seat, text, actions):
            return self.rng.randrange(len(actions))

        def witness(self, seat, text):
            pass

        def log_event(self, event):
            pass

    for n in range(2, 9):
        players = [f'p{i}' for i in range(n)]
        table = TieTable(players)
        loser = one_hand_indian_poker(table, players)
        assert table.result['hands'] == 1 and table.result['loser'] == loser
        assert len(set(table.result['cards'].values())) == n
        assert loser in players and loser != table.result['winner']
    with tempfile.TemporaryDirectory(prefix='mixed-rehearsal-') as tmp:
        path = Path(tmp) / 'rehearsal'
        prepare(path, 20261229)
        config = TournamentConfig.load(path / 'config.json')
        referee = MixedReferee(config, path)
        try:
            verify_schedule(referee)
            referee.llm = Scripted(referee)
            interviews = referee.play()
            events = [json.loads(line) for line in referee.events_path.read_text().splitlines()]
            assert [len(e['survivors']) for e in events if e['event_type'] == 'DAY_FINISHED'] == [6, 4, 2, 2, 1]
            assert sum(e['event_type'] == 'REVIVAL_REVEAL' and e['day'] == 4 and len(e['entrants']) == 6 for e in events) == 1
            assert sum(e['event_type'] == 'REVIVAL_RESULT' and len(e['returned']) == 2 for e in events) == 1
            assert sum(e['event_type'] == 'PROOF_OF_ALLIANCE' for e in events) == 3
            assert any(e['event_type'] == 'ADVANTAGE_PURCHASE' for e in events)
            assert any(agent['pieces'] == 0 for agent in referee.agents.values())
            assert all(agent['pieces'] >= 0 for agent in referee.agents.values())
            assert len(interviews) == 8 and all(len(row['questions']) == 10 for row in interviews.values())
            assert referee.llm.visible_choices and referee.llm.visible_rooms
            assert referee.llm.visible_season_questions == 80
            groups = {}
            for e in events:
                if e['event_type'] == 'ROOM_WINDOW_START':
                    groups = e['rooms']
                if e['event_type'] == 'ROOM_UTTERANCE':
                    assert set(e['listeners']) == set(groups[e['room']]) - {e['speaker_id']}
            print('Synthetic matches:', Counter(e['match_kind'] for e in events if e['event_type'] == 'MATCH_RESULT'))
            ties = [e for e in events if e['event_type'] == 'BOTTOM_TIE_RESULT']
            assert all(e['hands'] == 1 for e in ties)
            print('Single-hand Indian Poker tiebreaks:', len(ties))
            print('Synthetic decisions:', referee.llm.usage_totals['calls'])
            print('Delivery checked through the production presentation:', referee.llm.visible_choices,
                  'choices,', referee.llm.visible_rooms, 'room prompts, and 80 season questions')
        finally:
            referee.adapter.close()


if __name__ == '__main__':
    run()
