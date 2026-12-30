"""Verify mixed season results, seat journals, and the split-room schedule."""

import argparse
from collections import Counter
import hashlib
import json
import re
from pathlib import Path


EARLY_REVIVAL_TERMS = re.compile(
    r'\b(?:revival|revive\w*|scamming[ _]horse[ _]race|six eliminated|'
    r'return to the competition|return from the dead)\b', re.IGNORECASE,
)


def records(path):
    return [json.loads(line) for line in path.read_bytes().splitlines()]


def read(path):
    return json.loads(path.read_text())


def verify(room):
    summary = read(room / 'summary.json')
    assert summary['finished'] and summary['days_completed'] == 5
    assert read(room / 'relay.json')['phase'] == 'finished'
    standings = {row['seat_id']: row for row in summary['standings']}
    events = records(room / 'events.jsonl')
    decisions = records(room / 'decisions.jsonl')
    manifest = read(room / 'run-manifest.json')
    model_receipts = manifest['verified_player_contexts']
    root = Path(__file__).resolve().parents[2]
    for path, expected in manifest['sources'].items():
        assert hashlib.sha256((root / path).read_bytes()).hexdigest() == expected, path
    assert set(model_receipts) == set(standings) and len(standings) == 8
    assert Counter(r['model'] for r in model_receipts.values()) == {'gpt-6.2-sol': 4, 'gpt-6.1-terra': 4}
    assert len({r['session_id'] for r in model_receipts.values()}) == 8
    for seat, receipt in model_receipts.items():
        assert receipt['effort'] == 'low' and standings[seat]['model'] == 'codex_subagent/' + receipt['model']
    endings = [r for r in events if r['event_type'] == 'DAY_FINISHED']
    assert [(r['day'], len(r['survivors'])) for r in endings] == [(1, 6), (2, 4), (3, 2), (4, 2), (5, 1)]
    reveal, = [r for r in events if r['event_type'] == 'REVIVAL_REVEAL']
    assert reveal['day'] == 4 and len(reveal['entrants']) == 6
    assert set(reveal['entrants']) == set(standings) - set(endings[2]['survivors'])
    returns, = [r for r in events if r['event_type'] == 'REVIVAL_RESULT']
    assert returns['day'] == 4 and len(returns['returned']) == 2
    assert set(returns['returned']) <= set(reveal['entrants'])
    assert [r['day'] for r in events if r['event_type'] == 'PROOF_OF_ALLIANCE'] == [1, 2, 3]
    fourth, = [r for r in events if r['event_type'] == 'MAIN_MATCH_QUALIFICATION' and r['day'] == 4]
    assert len(fourth['immune']) == 1 and len(fourth['prisoners']) == 2
    assert all(r['hands'] == 1 for r in events if r['event_type'] == 'BOTTOM_TIE_RESULT')
    matches = [r for r in events if r['event_type'] == 'MATCH_RESULT']
    assert Counter(e['match_kind'] for e in matches) == {'main_match': 4, 'prison_duel': 4, 'revival': 1, 'finale': 3}
    revival_match, = [r for r in matches if r['match_kind'] == 'revival']
    assert revival_match['returned'] == revival_match['ranking'][:2] == returns['returned']
    assert set(revival_match['participants']) == set(reveal['entrants'])
    assert events.index(endings[2]) < events.index(reveal) < events.index(revival_match) < events.index(returns)
    champion, = [r for r in events if r['event_type'] == 'TOURNAMENT_CHAMPION']
    assert champion['champion_id'] == summary['champion']['seat_id'] == endings[-1]['survivors'][0]
    windows = []
    active = None
    for e in events:
        if e['event_type'] == 'ROOM_WINDOW_START':
            assert active is None
            if e['window'] in ('Before the prison death match', 'After the prison death match'):
                duel, = [m for m in matches if m['day'] == e['day'] and m['match_kind'] == 'prison_duel']
                assert (events.index(e) < events.index(duel)) == (e['minutes'] == 10)
                assert set(e['rooms'].get('Dorm', [])).isdisjoint(e['rooms'].get('Prison', []))
            active = e
        elif e['event_type'] == 'ROOM_UTTERANCE':
            assert active and e['day'] == active['day'] and e['window'] == active['window']
            room_seats = set(active['rooms'][e['room']])
            assert e['speaker_id'] in room_seats and set(e['listeners']) == room_seats - {e['speaker_id']}
        elif e['event_type'] == 'ROOM_WINDOW_END':
            assert (e['day'], e['window']) == (active['day'], active['window'])
            assert e['sim_minutes'] - active['sim_minutes'] == active['minutes'] == e['minutes']
            if e['window'] in ('Before the prison death match', 'After the prison death match'):
                windows.append((e['day'], e['minutes']))
            active = None
    assert windows == [(day, minutes) for day in range(1, 5) for minutes in (10, 30)] and active is None
    requests = {record['turn_id']: record for record in decisions if record['status'] == 'requested'}
    applied = {record['turn_id']: record for record in decisions if record['status'] == 'applied_to_referee'}
    assert len(requests) == sum(r['status'] == 'requested' for r in decisions)
    assert len(applied) == sum(r['status'] == 'applied_to_referee' for r in decisions)
    assert requests.keys() == applied.keys()
    assert sorted(map(int, requests)) == list(range(1, len(requests) + 1))
    assert all(request['seat'] == applied[turn]['seat'] for turn, request in requests.items())
    delivered = Counter()
    before_reveal = 0
    for request in requests.values():
        prompt = request['view']['prompt']
        kind = request['kind']
        if kind == 'opponent_choice':
            assert '=== CURRENT DECISION ===' in prompt and '[0]' in prompt and 'action_index' in prompt
            delivered['choice'] += 1
        if kind == 'room_speech':
            assert '=== CURRENT DECISION ===' in prompt and 'People here:' in prompt
            delivered['room'] += 1
        if request.get('followup_tag'):
            assert '=== CURRENT DECISION ===' in prompt and 'Private season-end interview.' in prompt
            delivered['season_question'] += 1
        if request['day'] < 4:
            view = request['view']
            joint = '\n'.join(view.get(key, '') for key in ('system', 'prompt', 'briefing'))
            assert not EARLY_REVIVAL_TERMS.search(joint), request['turn_id']
            before_reveal += 1
    interviews = read(room / 'followup-interviews.json')
    assert set(interviews) == set(standings)
    final = [row for row in applied.values() if row.get('followup_tag')]
    assert Counter(r['seat'] for r in final) == {seat: 10 for seat in standings}
    assert all(len(v['questions']) == 10 for v in interviews.values())
    for seat, interview in interviews.items():
        journaled = [e['applied']['answer'] for e in final if e['seat'] == seat]
        assert [answer['answer'] for answer in interview['questions']] == journaled
    calls = records(room / 'player-tool-calls.jsonl')
    audit_ids = Counter((r['call_id'], r['direction']) for r in calls)
    assert all(c == 1 for c in audit_ids.values())
    assert {cid for cid, k in audit_ids if k == 'request'} == {cid for cid, k in audit_ids if k == 'response'}
    counts = Counter(e['event_type'] for e in events)
    return {
        'champion': summary['champion'], 'finale_score': champion['finale_score'],
        'standings': list(standings.values()), 'matches': matches,
        'survivors_by_day': [e['survivors'] for e in endings], 'revival': returns,
        'eliminations': [r for r in events if r['event_type'] == 'ELIMINATION'],
        'decisions': len(applied), 'tool_call_pairs': len(calls) // 2,
        'timeouts': sum(r['status'] == 'timeout' for r in decisions),
        'rejected_actions': sum(r['status'] == 'rejected' for r in decisions),
        'interview_turns': len(final), 'nonempty_interview_answers': sum(bool(row['applied']['answer'].strip()) for row in final),
        'verified_custom_prompts': delivered,
        'pre_revival_views_checked': before_reveal,
        'purchases': counts['ADVANTAGE_PURCHASE'], 'transfers': counts['PIECE_TRANSFER'],
        'malformed_transfer_fields': counts['PIECE_TRANSFER_REJECTED'],
        'one_hand_tiebreaks': counts['BOTTOM_TIE_RESULT'],
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('run_dir', type=Path)
    args = parser.parse_args()
    print(json.dumps(verify(args.run_dir), ensure_ascii=False, indent=2))
