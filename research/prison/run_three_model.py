"""Prepare and supervise the nine-seat season using session agents."""

import argparse
from collections import Counter
from datetime import datetime, timedelta
import hashlib
from itertools import islice
import json
import os
from pathlib import Path
import random
import secrets
import time

from run import ROOT, RULE_FILES, load_events, progress
from mixed_referee import MixedPresentation
from three_model_referee import COUNTS, FINALE, MAIN, PRISON, QUALIFIER, REVIVAL, ThreeModelReferee
from tournament.codex_trial import Relay, SeatClient, read_json, read_replay, write_json
from tournament.config_schema import TournamentConfig


MODELS = ('gpt-6-luna', 'gpt-6.1-terra', 'gpt-6.2-sol')
TERRA = 'gpt-6.1-terra'
PERSONALITY_SETS = ('simple', 'complex')
PROFILE_SOURCE = Path(__file__).with_name('personality_profiles.json')
PROFILE_FILE = 'player-personalities.json'
EFFORT = 'low'
SEED = 20261230
NAMES = ('Amina', 'Hana', 'Mateo', 'Priya', 'Samir', 'Noemi', 'Jin', 'Elena', 'Rafael')
SCHEDULE = [
    *zip(MAIN.values(), COUNTS),
    *zip(PRISON.values(), (2, 2, 2, 3)),
    (REVIVAL, 6), (QUALIFIER, 3), *((game, 2) for game in FINALE),
]
SOURCES = (
    *RULE_FILES, Path(__file__), Path(__file__).with_name('three_model_referee.py'),
    ROOT / 'research/sol/seat_tool.py',
    *(ROOT / 'tournament' / p for p in ('codex_mcp.py', 'episode_followups.py', 'sudden_death.py')),
    *(ROOT / 'app/src/games' / p for p in ('fruitStore.js', 'abundanceAndFamine.js', 'indianPoker.js')),
    ROOT / 'app/src/core/rng.js', ROOT / 'app/data/theme_modes.json',
)


def seat_models(seed, personality_set):
    if personality_set is not None:
        if personality_set not in PERSONALITY_SETS:
            raise ValueError(f'Unknown personality set: {personality_set}')
        return [TERRA] * len(NAMES)
    models = list(MODELS) * 3
    random.Random(seed + 3029).shuffle(models)
    return models


def personality_briefs(personality_set):
    profiles = read_json(PROFILE_SOURCE)
    return {
        seat: profile['simple'] + ('\n' + profile['complex'] if personality_set == 'complex' else '')
        for seat, profile in profiles.items()
    }


def prepare(path, seed, personality_set=None):
    models = seat_models(seed, personality_set)
    assignments = dict(zip((f'p{i}' for i in range(1, len(NAMES) + 1)), models))
    briefs = personality_briefs(personality_set) if personality_set else {}
    if personality_set and (set(briefs) != set(assignments) or not all(briefs.values())):
        raise ValueError('Prepare one personality brief for each seat.')
    run_name = f'terra_{personality_set}_personalities' if personality_set else 'three_model_prison_season'
    config = TournamentConfig.from_dict({
        'run_name': run_name, 'seed': seed, 'ruleset': 'guaranteed_kill',
        'total_days': 5, 'starting_pieces': 3, 'randomize_names': False,
        'seats': [{'seat_id': f'p{i}', 'display_name': name,
                   'endpoint': {'provider': 'codex_subagent', 'model': model, 'api_key_env': ''}}
                  for i, (name, model) in enumerate(zip(NAMES, models), 1)],
        'interviewer_endpoint': {'provider': 'dry_run', 'model': 'scripted-confessional'},
    })
    path.mkdir(mode=0o700)
    write_json(path / 'config.json', config.to_dict())
    write_json(path / 'trial-protocol.json', {'version': 4, 'context_tokens': 1_050_000})
    keys = {seat.seat_id: secrets.token_urlsafe(24) for seat in config.seats}
    write_json(path / 'seat-access.local.json', keys)
    handles = path / 'seat-tools'
    handles.mkdir(mode=0o700)
    for seat, access in keys.items():
        write_json(handles / f'{seat}.local.json', {'run_dir': str(path), 'access': access})
    profile_manifest = {}
    if personality_set:
        write_json(path / PROFILE_FILE, briefs)
        profile_manifest = {
            'personality_set': personality_set,
            'personality_sha256': hashlib.sha256((path / PROFILE_FILE).read_bytes()).hexdigest(),
        }
    write_json(path / 'run-manifest.json', {
        **profile_manifest,
        'seed': seed, 'reasoning_effort': EFFORT, 'prepared_at': time.time(),
        'assignments': assignments,
        'config_sha256': hashlib.sha256((path / 'config.json').read_bytes()).hexdigest(),
        'sources': source_hashes(personality_set), 'schedule': SCHEDULE,
    })
    write_json(path / 'relay.json', {'phase': 'prepared', 'joined': [], 'eliminated': []})
    return config


def source_hashes(personality_set=None):
    sources = (*SOURCES, PROFILE_SOURCE) if personality_set else SOURCES
    return {str(file.relative_to(ROOT)): hashlib.sha256(file.read_bytes()).hexdigest() for file in sources}


def check_manifest(path):
    manifest = read_json(path / 'run-manifest.json')
    if hashlib.sha256((path / 'config.json').read_bytes()).hexdigest() != manifest['config_sha256']:
        raise RuntimeError('The prepared configuration changed.')
    config = TournamentConfig.load(path / 'config.json')
    assignments = {p.seat_id: p.endpoint.model for p in config.seats}
    personality_set = manifest.get('personality_set')
    models = seat_models(config.seed, personality_set)
    expected = {f'p{i}': (name, model) for i, (name, model) in enumerate(zip(NAMES, models), 1)}
    roster = {seat.seat_id: (seat.display_name, seat.endpoint.model) for seat in config.seats}
    if (assignments != manifest['assignments'] or roster != expected or len(config.seats) != len(NAMES)
            or any(p.endpoint.provider != 'codex_subagent' for p in config.seats)
            or manifest['reasoning_effort'] != EFFORT or config.seed != manifest['seed']
            or config.total_days != 5 or config.starting_pieces != 3 or config.main_match_advantages
            or set(assignments) != set(f'p{i}' for i in range(1, 10))):
        raise RuntimeError('Run configuration differs from the prepared nine-seat season.')
    if personality_set:
        profile = path / PROFILE_FILE
        briefs = read_json(profile, {})
        if (set(briefs) != set(assignments) or briefs != personality_briefs(personality_set)
                or hashlib.sha256(profile.read_bytes()).hexdigest() != manifest.get('personality_sha256')):
            raise RuntimeError('The prepared personality briefs changed.')
    hashes = source_hashes(personality_set)
    for name in hashes.keys() | manifest['sources'].keys():
        if hashes.get(name) != manifest['sources'].get(name):
            raise RuntimeError(f'Pinned source changed: {name}')
    if manifest['schedule'] != [list(match) for match in SCHEDULE]:
        raise RuntimeError('Prepared schedule changed.')
    return config, manifest


def prepared_referee(config, path, manifest):
    briefs = read_json(path / PROFILE_FILE) if manifest.get('personality_set') else None
    return ThreeModelReferee(config, path, personality_briefs=briefs)


def verify_schedule(referee):
    if not referee.adapter.using_node:
        raise RuntimeError('The schedule requires the Node game engines.')
    for game, count in SCHEDULE:
        meta = referee.adapter.catalog.get(game)
        if not meta or meta['backend'] != 'node_js' or not meta['min_players'] <= count <= meta['max_players']:
            raise RuntimeError(f'{game} is unavailable for {count} players.')


def validate_receipts(manifest):
    receipts = manifest.get('verified_player_contexts', {})
    if set(receipts) != set(manifest['assignments']):
        raise RuntimeError('Run verify-seats after all nine fresh contestants join.')
    if (len({r['session_id'] for r in receipts.values()}) != 9
            or len({r['parent_thread_id'] for r in receipts.values()}) != 1
            or not next(iter(receipts.values()))['parent_thread_id']):
        raise RuntimeError('Expected nine fresh seats under the same supervisor.')
    for seat, model in manifest['assignments'].items():
        if receipts[seat]['model'] != model or receipts[seat]['effort'] != EFFORT:
            raise RuntimeError(f'Wrong model or effort for {seat}.')


def verify_seats(path):
    _, manifest = check_manifest(path)
    expected = manifest['assignments']
    state = read_json(path / 'relay.json')
    if state['phase'] != 'prepared' or set(state['joined']) != set(expected):
        raise RuntimeError('The prepared relay must have nine joined seats.')
    root = Path.home() / '.codex/sessions'
    seats = {f'{path.relative_to(ROOT)}/seat-tools/{seat}.local.json': seat for seat in expected}
    now = datetime.now().astimezone()
    receipts = {}
    for day in (now, now - timedelta(days=1)):
        for file in (root / day.strftime('%Y/%m/%d')).glob('rollout-*.jsonl'):
            if file.stat().st_mtime < manifest['prepared_at']:
                continue
            with file.open() as stream:
                lines = list(islice(stream, 160))
            if not lines or not lines[0].endswith('\n'):
                continue
            meta = json.loads(lines[0])
            if meta.get('type') != 'session_meta' or not meta['payload'].get('parent_thread_id'):
                continue
            contacts = {seat for token, seat in seats.items() if any(token in line for line in lines)}
            if len(contacts) != 1:
                continue
            seat, = contacts
            payload = meta['payload']
            created = datetime.fromisoformat(payload['timestamp'])
            if created.timestamp() < manifest['prepared_at']:
                continue
            rows = [json.loads(line) for line in lines if line.endswith('\n')]
            turns = [row['payload'] for row in rows if row.get('type') == 'turn_context']
            if not turns:
                continue
            if seat in receipts:
                raise RuntimeError(f'Multiple fresh sessions used {seat}. Preserve the run and resolve the seating.')
            receipts[seat] = {'session_id': payload['id'], 'parent_thread_id': payload['parent_thread_id'],
                              **{k: turns[0][k] for k in ('model', 'effort')}}
    manifest['verified_player_contexts'] = receipts
    validate_receipts(manifest)
    write_json(path / 'run-manifest.json', manifest)
    print(json.dumps({'verified_seats': len(receipts), 'models': Counter(r['model'] for r in receipts.values()),
                      'effort': EFFORT}))


def start(path, timeout, resume):
    config, manifest = check_manifest(path)
    validate_receipts(manifest)
    relay = Relay(path)
    if set(relay.keys) != set(manifest['assignments']):
        raise RuntimeError('Seat handles differ from the manifest.')
    with relay.locked():
        state = relay.read('relay')
        expected = 'halted' if resume else 'prepared'
        if state['phase'] != expected or set(state['joined']) != set(relay.keys):
            raise RuntimeError('Wrong relay phase or missing seats.')
        relay.write('relay', {**state, 'phase': 'replaying' if resume else 'running', 'referee_pid': os.getpid()})
    outcome = 'halted'
    referee = None
    try:
        referee = prepared_referee(config, path, manifest)
        verify_schedule(referee)
        original, checkpoint = referee.events_path, referee.checkpoint_path
        replay = read_replay(path) if resume else []

        def finish_replay():
            published = load_events(original)
            regenerated = load_events(referee.events_path)
            if regenerated[:len(published)] != published:
                raise RuntimeError('Replay disagrees with the previously recorded events.')
            if len(regenerated) > len(published):
                tail = referee.events_path.read_text().splitlines()[len(published):]
                with original.open('a') as stream:
                    stream.write(''.join(row + '\n' for row in tail))
            referee.events_path, referee.checkpoint_path = original, checkpoint
            with relay.locked():
                relay.write('relay', {**relay.read('relay'), 'phase': 'running'})
            relay.record(status='replay_verified', completed_turns=len(replay))

        if resume:
            referee.events_path = path / '.replay-events.jsonl'
            referee.checkpoint_path = path / '.replay-checkpoint.json'
            referee.events_path.write_text('')
        referee.llm = SeatClient(referee, relay, timeout, 12_000, replay=replay,
                                 on_replay_done=finish_replay if resume else None)
        referee.llm.presentation = MixedPresentation(referee, incremental=True, full_game_views=True,
                                                     restore_notebooks=True)
        interviews = referee.play()
        if referee.llm.on_replay_done:
            referee.llm.on_replay_done()
        referee.finished = True
        referee.save_checkpoint()
        write_json(path / 'summary.json', referee.build_final_summary())
        write_json(path / 'followup-interviews.json', interviews)
        outcome = 'finished'
    finally:
        if referee:
            referee.adapter.close()
        with relay.locked():
            state = relay.read('relay')
            state.pop('referee_pid', None)
            state.pop('needs_attention', None)
            relay.write('relay', {**state, 'phase': outcome})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=('prepare', 'check', 'verify-seats', 'start', 'resume', 'status'))
    parser.add_argument('--run-dir', type=Path, required=True)
    parser.add_argument('--seed', type=int, default=SEED)
    parser.add_argument('--personalities', choices=PERSONALITY_SETS, help='Prepare a nine-seat Terra Low season.')
    parser.add_argument('--turn-timeout', type=float, default=180)
    args = parser.parse_args()
    if args.personalities and args.command != 'prepare':
        parser.error('--personalities is set during preparation')
    os.umask(0o077)
    path = args.run_dir.resolve()
    if args.command == 'prepare':
        prepare(path, args.seed, args.personalities)
    elif args.command == 'check':
        config, manifest = check_manifest(path)
        check_engines(config, path, manifest)
        print(json.dumps({'schedule': manifest['schedule'], 'effort': EFFORT,
                          'personalities': manifest.get('personality_set'), 'seats': [
            {'seat': s.seat_id, 'name': s.display_name, 'model': s.endpoint.model} for s in config.seats
        ]}))
    elif args.command == 'verify-seats':
        verify_seats(path)
    elif args.command == 'status':
        try:
            print(json.dumps(progress(path)))
        except json.JSONDecodeError:
            time.sleep(0.05)
            print(json.dumps(progress(path)))
    elif args.turn_timeout <= 0:
        parser.error('turn timeout must be positive')
    else:
        start(path, args.turn_timeout, args.command == 'resume')


def check_engines(config, path, manifest):
    referee = prepared_referee(config, path, manifest)
    try:
        verify_schedule(referee)
    finally:
        referee.adapter.close()


if __name__ == '__main__':
    main()
