"""Run an isolated Fruit Store or Abundance and Famine table with Codex players."""

import argparse
from collections import Counter
from datetime import datetime, timedelta
from hashlib import sha256
from itertools import islice
import json
import os
from pathlib import Path
import secrets
import time

from run import ROOT, load_events, progress
from mixed_referee import MixedPresentation
from run_three_model import EFFORT, NAMES, PERSONALITY_SETS, PROFILE_FILE, SEED, TERRA
from run_three_model import personality_briefs, source_hashes
from three_model_referee import PERSONALITY_HEADER, ThreeModelReferee
from tournament.codex_trial import Relay, SeatClient, read_json, read_replay, write_json
from tournament.config_schema import TournamentConfig


GAMES = {'fruit_store': 9, 'abundance_and_famine': 7}
CONDITIONS = ('none', *PERSONALITY_SETS)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def table_config(game):
    return TournamentConfig.from_dict({
        'run_name': 'personality_table', 'seed': SEED, 'ruleset': 'guaranteed_kill',
        'total_days': 1, 'starting_pieces': 3, 'randomize_names': False,
        'seats': [{'seat_id': f'p{i}', 'display_name': name,
                   'endpoint': {'provider': 'codex_subagent', 'model': TERRA, 'api_key_env': ''}}
                  for i, name in enumerate(NAMES[:GAMES[game]], 1)],
        'interviewer_endpoint': {'provider': 'dry_run', 'model': 'scripted-confessional'},
    })


def table_sources(condition):
    return {**source_hashes(condition), str(Path(__file__).resolve().relative_to(ROOT)): digest(Path(__file__))}


def table_briefs(config, condition):
    if condition == 'none':
        return {}
    profiles = personality_briefs(condition)
    return {seat.seat_id: profiles[seat.seat_id] for seat in config.seats}


def prepare(path, game, condition):
    config = table_config(game)
    briefs = table_briefs(config, condition)
    path.mkdir(mode=0o700)
    write_json(path / 'config.json', config.to_dict())
    write_json(path / 'trial-protocol.json', {'version': 4, 'context_tokens': 1_050_000})
    keys = {seat.seat_id: secrets.token_urlsafe(24) for seat in config.seats}
    write_json(path / 'seat-access.local.json', keys)
    handles = path / 'seat-tools'
    handles.mkdir(mode=0o700)
    for seat, access in keys.items():
        write_json(handles / f'{seat}.local.json', {'run_dir': str(path), 'access': access})
    manifest = {'game': game, 'personality_set': condition, 'seed': SEED,
                'reasoning_effort': EFFORT, 'prepared_at': time.time(),
                'assignments': dict.fromkeys(keys, TERRA), 'sources': table_sources(condition),
                'config_sha256': digest(path / 'config.json')}
    if briefs:
        write_json(path / PROFILE_FILE, briefs)
        manifest['personality_sha256'] = digest(path / PROFILE_FILE)
    write_json(path / 'run-manifest.json', manifest)
    write_json(path / 'relay.json', {'phase': 'prepared', 'joined': [], 'eliminated': []})


def check(path):
    manifest = read_json(path / 'run-manifest.json')
    condition = manifest['personality_set']
    config = table_config(manifest['game'])
    if (condition not in CONDITIONS or manifest['seed'] != SEED or manifest['reasoning_effort'] != EFFORT
            or manifest['sources'] != table_sources(condition)
            or manifest['config_sha256'] != digest(path / 'config.json')
            or read_json(path / 'config.json') != config.to_dict()
            or manifest['assignments'] != {seat.seat_id: TERRA for seat in config.seats}):
        raise RuntimeError('Table manifest differs from the pinned condition, source, or configuration.')
    profiles = path / PROFILE_FILE
    briefs = table_briefs(config, condition)
    if briefs:
        if read_json(profiles) != briefs or digest(profiles) != manifest.get('personality_sha256'):
            raise RuntimeError('Prepared profiles differ from the pinned briefs.')
    elif os.path.lexists(profiles) or 'personality_sha256' in manifest:
        raise RuntimeError('Default requires the profile file and hash to be absent.')
    return config, manifest, briefs


def validate_receipts(manifest):
    receipts = manifest.get('verified_player_contexts', {})
    if (receipts.keys() != manifest['assignments'].keys()
            or len({r['session_id'] for r in receipts.values()}) != len(receipts)
            or len({r['parent_thread_id'] for r in receipts.values()}) != 1
            or any(not r['parent_thread_id'] or (r['model'], r['effort']) != (TERRA, EFFORT)
                   for r in receipts.values())):
        raise RuntimeError('Expected distinct Terra Low player receipts under one supervisor.')


def verify_seats(path):
    _, manifest, _ = check(path)
    state = read_json(path / 'relay.json')
    expected = manifest['assignments']
    if state['phase'] != 'prepared' or set(state['joined']) != set(expected):
        raise RuntimeError('All seats must join the prepared table before identity verification.')
    directory = Path.home() / '.codex/sessions'
    seat_files = {f'{path.relative_to(ROOT)}/seat-tools/{seat}.local.json': seat for seat in expected}
    now = datetime.now().astimezone()
    receipts = {}
    for day in (now, now - timedelta(days=1)):
        for file in (directory / day.strftime('%Y/%m/%d')).glob('rollout-*.jsonl'):
            if file.stat().st_mtime < manifest['prepared_at']:
                continue
            with file.open() as stream:
                lines = [line for line in islice(stream, 160) if line.endswith('\n')]
            if not lines:
                continue
            meta = json.loads(lines[0])
            if meta['type'] != 'session_meta' or not meta['payload'].get('parent_thread_id'):
                continue
            payload = meta['payload']
            if datetime.fromisoformat(payload['timestamp']).timestamp() < manifest['prepared_at']:
                continue
            contacts = [seat for token, seat in seat_files.items() if any(token in line for line in lines)]
            turns = [row['payload'] for row in map(json.loads, lines) if row['type'] == 'turn_context']
            if len(contacts) != 1 or not turns:
                continue
            seat, = contacts
            if seat in receipts:
                raise RuntimeError(f'Multiple sessions used {seat}.')
            receipts[seat] = {'session_id': payload['id'], 'parent_thread_id': payload['parent_thread_id'],
                              'model': turns[0]['model'], 'effort': turns[0]['effort']}
    manifest['verified_player_contexts'] = receipts
    validate_receipts(manifest)
    write_json(path / 'run-manifest.json', manifest)
    return {'verified_seats': len(receipts), 'model': TERRA, 'effort': EFFORT}


def play_table(referee, game):
    meta = referee.adapter.catalog[game]
    players = referee.alive_ids()
    if meta['backend'] != 'node_js' or not meta['min_players'] <= len(players) <= meta['max_players']:
        raise RuntimeError('The table requires the original Node game at the pinned seat count.')
    referee.day = 1
    referee.announce(f'Today you play one standalone match of {meta["name"]}. '
                     'Highest final score wins. Players tied for first share the win. '
                     'There is no later match. Everyone starts with three Pieces.\n' + referee.rules(meta),
                     players, 'MAIN_MATCH_ANNOUNCED', game_id=game)
    referee.talk({'Main Hall': players}, 15, 'Pre-Main Match discussion')
    result = referee.match(game, players, 'Main Match', 'main_match')
    referee.result_notice(result, players)
    referee.finished = True
    if len(result['winners']) == 1:
        referee.champion_id = result['winners'][0]
    return result


def start(path, resume):
    config, manifest, briefs = check(path)
    validate_receipts(manifest)
    relay = Relay(path)
    with relay.locked():
        state = relay.read('relay')
        if state['phase'] != ('halted' if resume else 'prepared') or set(state['joined']) != set(relay.keys):
            raise RuntimeError('Wrong relay phase or missing seats.')
        relay.write('relay', {**state, 'phase': 'replaying' if resume else 'running', 'referee_pid': os.getpid()})
    outcome = 'halted'
    referee = None
    try:
        referee = ThreeModelReferee(config, path, personality_briefs=briefs)
        original = referee.events_path
        replay = read_replay(path) if resume else []

        def finish_replay():
            published = load_events(original)
            regenerated = load_events(referee.events_path)
            if regenerated[:len(published)] != published:
                raise RuntimeError('Replay differs from the recorded event prefix.')
            tail = referee.events_path.read_text().splitlines()[len(published):]
            if tail:
                with original.open('a') as stream:
                    stream.write('\n'.join(tail) + '\n')
            referee.events_path = original
            with relay.locked():
                relay.write('relay', {**relay.read('relay'), 'phase': 'running'})
            relay.record(status='replay_verified', completed_turns=len(replay))

        if resume:
            referee.events_path = path / '.replay-events.jsonl'
            referee.events_path.write_text('')
        referee.llm = SeatClient(referee, relay, 180, 1_000, replay=replay,
                                 on_replay_done=finish_replay if resume else None)
        referee.llm.presentation = MixedPresentation(referee, incremental=True, full_game_views=True,
                                                     restore_notebooks=True)
        result = play_table(referee, manifest['game'])
        if referee.llm.on_replay_done:
            referee.llm.on_replay_done()
        referee.save_checkpoint()
        write_json(path / 'summary.json', {**referee.build_final_summary(), 'table_result': result})
        outcome = 'finished'
    finally:
        if referee:
            referee.adapter.close()
        with relay.locked():
            state = relay.read('relay')
            state.pop('referee_pid', None)
            state.pop('needs_attention', None)
            relay.write('relay', {**state, 'phase': outcome})


def audit(path):
    _, manifest, briefs = check(path)
    validate_receipts(manifest)
    if read_json(path / 'relay.json')['phase'] != 'finished':
        raise RuntimeError('The table is still incomplete.')
    decisions = [json.loads(line) for line in (path / 'decisions.jsonl').read_text().splitlines()]
    events = load_events(path / 'events.jsonl')
    result, = [event for event in events if event['event_type'] == 'MATCH_RESULT']
    setup, = [event for event in events if event['event_type'] == 'ENGINE_SETUP']
    if result['game_id'] != manifest['game'] or set(result['scores']) != manifest['assignments'].keys():
        raise RuntimeError('Terminal game or roster differs from the manifest.')
    requests = {row['turn_id']: row for row in decisions if row['status'] == 'requested'}
    applied = [row for row in decisions if row['status'] == 'applied_to_referee']
    if Counter(row['turn_id'] for row in applied) != Counter({turn: 1 for turn in requests}):
        raise RuntimeError('Each requested decision must be applied once.')
    first = {}
    for turn, row in requests.items():
        first.setdefault(row['seat'], turn)
        style = row['view'].get('system', '').partition(PERSONALITY_HEADER)[2].strip()
        brief = briefs.get(row['seat'])
        if (brief and style and not style.startswith(brief)) or (not brief and style):
            raise RuntimeError('A delivered prompt contains the wrong style brief.')
    if first.keys() != manifest['assignments'].keys():
        raise RuntimeError('Missing initial prompt for a seat.')
    for seat, turn in first.items():
        system = requests[turn]['view']['system']
        if seat in briefs and f'{PERSONALITY_HEADER}\n{briefs[seat]}\n' not in system:
            raise RuntimeError('Missing assigned style in an initial prompt.')
    calls = [json.loads(line) for line in (path / 'player-tool-calls.jsonl').read_text().splitlines()]
    groups = {}
    for call in calls:
        group = groups.setdefault(call['call_id'], {})
        if call['direction'] in group:
            raise RuntimeError('Repeated tool journal entry.')
        group[call['direction']] = call
    delivered = {}
    accepted = {}
    for group in groups.values():
        if group.keys() != {'request', 'response'}:
            raise RuntimeError('There is an unmatched tool request or response.')
        request = group['request']['params']
        reply = json.loads(group['response']['result']['content'][0]['text'])
        if request['name'] == 'next_turn' and reply.get('status') == 'turn':
            delivered[reply['turn_id']] = {key: value for key, value in reply.items() if key != 'status'}
        if request['name'] == 'submit_turn' and reply.get('status') == 'accepted':
            args = request['arguments']
            accepted[args['turn_id']] = args['decision']
    for row in applied:
        turn = row['turn_id']
        if delivered.get(turn) != requests[turn]['view'] or accepted.get(turn) != row['submitted']:
            raise RuntimeError(f'Delivery or submission mismatch on turn {turn}.')
    return {'game': manifest['game'], 'condition': manifest['personality_set'], 'seed': manifest['seed'],
            'game_seed': setup['seed'], 'seat_order': setup['seat_order'],
            'winners': result['winners'], 'scores': result['scores'], 'raw_scores': result['raw_scores'],
            'applied': len(applied), 'matched_tool_calls': len(groups),
            'timeouts': sum(row['status'] == 'timeout' for row in decisions)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=('prepare', 'check', 'status', 'verify-seats', 'start', 'resume', 'audit'))
    parser.add_argument('--run-dir', required=True, type=Path)
    parser.add_argument('--game', choices=GAMES)
    parser.add_argument('--personalities', choices=CONDITIONS)
    args = parser.parse_args()
    path = args.run_dir.resolve()
    os.umask(0o077)
    if args.command == 'prepare':
        if args.game is None or args.personalities is None:
            parser.error('prepare requires --game and --personalities')
        prepare(path, args.game, args.personalities)
    elif args.command == 'check':
        _, manifest, _ = check(path)
        print(json.dumps({key: manifest[key] for key in ('game', 'personality_set', 'assignments')}))
    elif args.command == 'status':
        print(json.dumps(progress(path)))
    elif args.command == 'verify-seats':
        print(json.dumps(verify_seats(path)))
    elif args.command == 'audit':
        report = audit(path)
        write_json(path / 'audit.json', report)
        print(json.dumps(report))
    else:
        start(path, args.command == 'resume')


if __name__ == '__main__':
    main()
