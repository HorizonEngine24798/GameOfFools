"""Verify a finished nine-seat season and report meaningful choice counts."""

import argparse
from collections import Counter
import json
from pathlib import Path
import re

from run_three_model import check_manifest, validate_receipts
from audit import read, records
from mixed_referee import DECISION_HEADER
from three_model_referee import REVIVAL_RULES


def verify(path):
    _, manifest = check_manifest(path)
    validate_receipts(manifest)
    assert read(path / 'relay.json')['phase'] == 'finished'
    summary = read(path / 'summary.json')
    assert summary['finished'] and summary['days_completed'] == 5
    seats = manifest['assignments']
    assert {row['seat_id']: row['model'] for row in summary['standings']} == {
        p: 'codex_subagent/' + model for p, model in seats.items()
    }
    events = records(path / 'events.jsonl')
    endings = [e for e in events if e['event_type'] == 'DAY_FINISHED']
    assert [(e['day'], len(e['survivors'])) for e in endings] == [(1, 7), (2, 5), (3, 3), (4, 3), (5, 1)]
    proofs = [e for e in events if e['event_type'] == 'PROOF_OF_ALLIANCE']
    assert [e['day'] for e in proofs] == [1, 2, 3]
    reveal, = [e for e in events if e['event_type'] == 'REVIVAL_REVEAL']
    returned, = [e for e in events if e['event_type'] == 'REVIVAL_RESULT']
    assert reveal['day'] == returned['day'] == 4
    assert set(reveal['entrants']) == set(seats) - set(endings[2]['survivors'])
    assert returned['returned'] == returned['ranking'][:2] and len(returned['returned']) == 2
    assert set(returned['ranking']) == set(reveal['entrants'])
    heat_records = [e for e in events if e['event_type'] == 'ENGINE_SETUP' and e['heat'] is not None]
    assert [e['heat'] for e in heat_records] == [1, 2, 3]
    assert len({e['seed'] for e in heat_records}) == 3
    heats = [e for e in events if e['event_type'] == 'REVIVAL_HEAT_RESULT']
    assert [e['heat'] for e in heats] == [1, 2, 3]
    matches = [e for e in events if e['event_type'] == 'MATCH_RESULT']
    assert Counter(e['match_kind'] for e in matches) == {
        'main_match': 4, 'prison_duel': 4, 'revival': 1, 'qualifier': 1, 'finale': 3
    }
    assert [len(e['participants']) for e in matches if e['match_kind'] == 'prison_duel'] == [2, 2, 2, 3]
    champion, = [e for e in events if e['event_type'] == 'TOURNAMENT_CHAMPION']
    assert champion['champion_id'] == summary['champion']['seat_id'] == endings[-1]['survivors'][0]
    assert all(e['hands'] == 1 for e in events if e['event_type'] == 'BOTTOM_TIE_RESULT')
    windows = []
    room = None
    balances = dict.fromkeys(seats, 3)
    for event in events:
        kind = event['event_type']
        if kind == 'ROOM_WINDOW_START':
            assert room is None
            room = event
            if 'prison death match' in event['window']:
                dorm = event['rooms'].get('Dorm', [])
                prison = event['rooms'].get('Prison', [])
                assert set(dorm).isdisjoint(prison)
                windows.append((event['day'], event['minutes']))
        elif kind == 'ROOM_UTTERANCE':
            members = set(room['rooms'][event['room']])
            assert event['speaker_id'] in members and set(event['listeners']) == members - {event['speaker_id']}
        elif kind == 'ROOM_WINDOW_END':
            assert room['window'] == event['window'] and event['sim_minutes'] - room['sim_minutes'] == room['minutes']
            room = None
        elif kind == 'PRIVATE_CLUE':
            assert event['day'] == 4 and event['audience'] == [event['seat']]
        elif kind == 'ADVANTAGE_PURCHASE':
            assert event['cost'] == 1
            balances[event['seat']] -= 1
        elif kind == 'PIECE_TRANSFER':
            sender, receiver = event['sender'], event['receiver']
            assert any({sender, receiver} <= set(members) for members in room['rooms'].values())
            balances[sender] -= event['amount']
            balances[receiver] += event['amount']
        elif kind == 'MAIN_MATCH_QUALIFICATION':
            balances[event['ranking'][0]] += 2
        assert min(balances.values()) >= 0
    assert balances == {r['seat_id']: r['final_pieces'] for r in summary['standings']}
    assert windows == [(d, t) for d in range(1, 5) for t in (10, 30)] and room is None
    requests, applied = {}, {}
    decision_log = records(path / 'decisions.jsonl')
    for row in decision_log:
        if row['status'] == 'requested':
            turn = row['turn_id']
            if turn in requests:
                assert row['view'] == requests[turn]['view']
            requests[turn] = row
        elif row['status'] == 'applied_to_referee':
            assert row['turn_id'] not in applied
            applied[row['turn_id']] = row
    assert requests.keys() == applied.keys()
    assert sorted(map(int, requests)) == list(range(1, len(requests) + 1))
    forced = Counter()
    custom = Counter()
    early = 0
    for turn, request in requests.items():
        assert request['seat'] == applied[turn]['seat']
        prompt = request['view']['prompt']
        kind = request['kind']
        if kind in ('opponent_choice', 'room_speech') or request.get('followup_tag'):
            assert DECISION_HEADER in prompt
            custom['season_interview' if request.get('followup_tag') else kind] += 1
        if kind == 'table_turn':
            count = int(re.findall(r'Legal Moves \(choose [^\n]*?0\.\.(\d+)\)', prompt)[-1]) + 1
            forced['forced' if count == 1 else 'multi_choice'] += 1
        if request['day'] < 4:
            joint = '\n'.join(request['view'].get(k, '') for k in ('system', 'prompt', 'briefing'))
            assert REVIVAL_RULES not in joint and 'Six eliminated contestants play one revival match' not in joint
            early += 1
    interviews = read(path / 'followup-interviews.json')
    assert set(interviews) == set(seats)
    for seat, interview in interviews.items():
        replies = [row['applied']['answer'] for row in applied.values()
                   if row['seat'] == seat and row.get('followup_tag')]
        assert len(replies) == 10 and all(r.strip() for r in replies)
        assert replies == [item['answer'] for item in interview['questions']]
    tool_calls = records(path / 'player-tool-calls.jsonl')
    pairs = Counter((row['call_id'], row['direction']) for row in tool_calls)
    assert all(count == 1 for count in pairs.values())
    assert {i for i, d in pairs if d == 'request'} == {i for i, d in pairs if d == 'response'}
    return {
        'champion': summary['champion'], 'finale_score': champion['finale_score'], 'days': endings,
        'revival': returned['returned'], 'matches': matches, 'completed_decisions': len(applied),
        'paired_tool_calls': len(tool_calls) // 2, 'table_turns': forced, 'custom_prompts': custom,
        'pre_reveal_views_checked': early, 'timeouts': sum(row['status'] == 'timeout' for row in decision_log),
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('run_dir', type=Path)
    args = parser.parse_args()
    print(json.dumps(verify(args.run_dir), ensure_ascii=False, indent=2))
