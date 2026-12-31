"""Rehearse the nine-seat schedule and check custom prompts through the real relay."""

from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import sys
import tempfile

from run_three_model import PERSONALITY_SETS, ROOT, SEED, TERRA, check_manifest, prepare, prepared_referee, verify_schedule
from mixed_referee import MixedPresentation
from preflight import Scripted
from prison_format import one_hand_indian_poker, prison_duelists
from three_model_referee import PERSONALITY_HEADER, qualification
from tournament.codex_trial import Relay, SeatClient


class Rehearsal(Scripted):
    def call_json(self, endpoint, system, prompt, schema_hint=None, dry_run_context=None):
        result = super().call_json(endpoint, system, prompt, schema_hint, dry_run_context)
        if 'This is the only purchase for this match' in prompt:
            result['action_index'] = 1
        return result


def check_brackets(referee):
    ranking = list(referee.agents)
    for day, n in ((1, 9), (2, 7), (3, 5), (4, 5)):
        active = ranking[:n]
        immune, prison = qualification(active, day)
        if day == 4:
            assert immune == active[:1] and prison == active[1:-1]
            continue
        assert len(immune) == n // 2 - 1 and len(prison) == n // 2 - 1
        saved = prison.pop(0)
        duel = prison_duelists(active, immune, prison, saved)
        assert len(duel) == 2 and set(duel).isdisjoint([*immune, active[-1], saved])


def rehearsal_referee(path, seed, personality_set=None):
    prepare(path, seed, personality_set)
    config, manifest = check_manifest(path)
    if personality_set:
        assert set(manifest['assignments'].values()) == {TERRA}
        assert manifest['reasoning_effort'] == 'low'
    return prepared_referee(config, path, manifest)


def offline_season(path, seed, personality_set=None):
    referee = rehearsal_referee(path, seed, personality_set)
    try:
        verify_schedule(referee)
        check_brackets(referee)
        referee.llm = Rehearsal(referee)
        answers = referee.play()
        events = [json.loads(line) for line in referee.events_path.read_text().splitlines()]
        assert [len(e['survivors']) for e in events if e['event_type'] == 'DAY_FINISHED'] == [7, 5, 3, 3, 1]
        assert [e['day'] for e in events if e['event_type'] == 'PROOF_OF_ALLIANCE'] == [1, 2, 3]
        reveal, = [e for e in events if e['event_type'] == 'REVIVAL_REVEAL']
        revival, = [e for e in events if e['event_type'] == 'REVIVAL_RESULT']
        assert reveal['day'] == 4 and len(reveal['entrants']) == 6 and len(revival['returned']) == 2
        heats = [e for e in events if e['event_type'] == 'ENGINE_SETUP' and e['heat'] is not None]
        assert [e['heat'] for e in heats] == [1, 2, 3] and len({e['seed'] for e in heats}) == 3
        assert all(e['audience'] == [e['seat']] for e in events if e['event_type'] == 'PRIVATE_CLUE')
        matches = [e for e in events if e['event_type'] == 'MATCH_RESULT']
        assert len(matches) == 13 and len([e for e in matches if e['match_kind'] == 'finale']) == 3
        assert [len(e['participants']) for e in matches if e['match_kind'] == 'prison_duel'] == [2, 2, 2, 3]
        assert len(answers) == 9 and all(len(row['questions']) == 10 for row in answers.values())
        assert all(ag['pieces'] >= 0 for ag in referee.agents.values())
        assert any(ag['pieces'] == 0 for ag in referee.agents.values())
        assert referee.llm.visible_season_questions == 90
        windows, rooms = [], {}
        for e in events:
            if e['event_type'] == 'ROOM_WINDOW_START':
                rooms = e['rooms']
                if 'prison death match' in e['window']:
                    windows.append((e['day'], e['minutes']))
            elif e['event_type'] == 'ROOM_UTTERANCE':
                assert set(e['listeners']) == set(rooms[e['room']]) - {e['speaker_id']}
        assert windows == [(d, t) for d in range(1, 5) for t in (10, 30)]
        print(json.dumps({'seed': seed, 'personalities': personality_set, 'matches': len(matches),
                          'decisions': referee.llm.usage_totals['calls'],
                          'choice_prompts': referee.llm.visible_choices, 'room_prompts': referee.llm.visible_rooms,
                          'interviews': referee.llm.visible_season_questions}))
    finally:
        referee.adapter.close()


def relay_smoke(path, personality_set=None):
    referee = rehearsal_referee(path, SEED, personality_set)
    relay = Relay(path)
    relay.write('relay', {'phase': 'running', 'joined': [], 'eliminated': []})
    referee.llm = SeatClient(referee, relay, 4, 12_000)
    referee.llm.presentation = MixedPresentation(referee, incremental=True, full_game_views=True,
                                                 restore_notebooks=True)
    referee.memory.witness('p1', '[Dorm] DORM-PRIVATE-CANARY')
    referee.memory.witness('p2', '[Prison] PRISON-PRIVATE-CANARY')
    tool = ROOT / 'research/sol/seat_tool.py'

    def client(seat, *args):
        return json.loads(subprocess.check_output(
            [sys.executable, '-B', str(tool), str(path / 'seat-tools' / f'{seat}.local.json'), *args],
            timeout=8, encoding='utf-8',
        ))

    try:
        with ThreadPoolExecutor(max_workers=1) as threads:
            task = threads.submit(referee.choose, 'p1', 'Private purchase test.', ['Keep the Piece', 'Buy'])
            view = client('p1', 'next')
            assert view['status'] == 'turn' and view['turn_id'] == '1'
            assert all(s in view['prompt'] for s in ('DORM-PRIVATE-CANARY', '=== CURRENT DECISION ===', '[1] Buy'))
            assert 'PRISON-PRIVATE-CANARY' not in view['prompt']
            if personality_set:
                brief = referee.personality_briefs['p1']
                assert f'{PERSONALITY_HEADER}\n{brief}' in view['system']
                assert referee.personality_briefs['p2'] not in view['system']
                assert ('\n' in brief) == (personality_set == 'complex')
            else:
                assert PERSONALITY_HEADER not in view['system']
            assert client('p1', 'submit', '1', '{"action_index":1}')['status'] == 'accepted'
            assert task.result(timeout=8) == 1
            other = client('p2', 'history', '1')
            assert 'DORM-PRIVATE-CANARY' not in json.dumps(other)
            assert PERSONALITY_HEADER not in json.dumps(other)
            own = client('p1', 'history', '1')
            assert '[1] Buy' in json.dumps(own)
        calls = [json.loads(line) for line in (path / 'player-tool-calls.jsonl').open()]
        assert {r['call_id'] for r in calls if r['direction'] == 'request'} == {
            r['call_id'] for r in calls if r['direction'] == 'response'
        }
        assert any(r['status'] == 'applied_to_referee' for r in (
            json.loads(line) for line in (path / 'decisions.jsonl').open()
        ))
        referee.llm = Rehearsal(referee)
        loser = one_hand_indian_poker(referee, list(referee.agents))
        result = json.loads(referee.events_path.read_text().splitlines()[-1])
        assert result['event_type'] == 'BOTTOM_TIE_RESULT' and result['hands'] == 1
        assert result['loser'] == loser and len(set(result['cards'].values())) == 9
        print('Real MCP turn, applied submission, own-history lookup, cross-seat denial, paired calls and nine-way tiebreak verified.')
    finally:
        referee.adapter.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='three-model-rehearsal-') as tmp:
        base = Path(tmp)
        relay_smoke(base / 'relay')
        for personality_set in PERSONALITY_SETS:
            relay_smoke(base / f'{personality_set}-relay', personality_set)
            offline_season(base / personality_set, SEED, personality_set)
        for seed in (SEED, SEED + 1, SEED + 2):
            offline_season(base / str(seed), seed)
