"""Prepare, launch, or deterministically recover the mixed-model season."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import random
import secrets
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from tournament.codex_trial import Relay, SeatClient, read_json, read_replay, write_json
from tournament.config_schema import TournamentConfig

from mixed_referee import MixedPresentation, MixedReferee
from prison_format import FINALE_GAMES, MAIN_GAMES, PRISON_GAMES


MODELS = ('gpt-6.2-sol', 'gpt-6.1-terra')
RULE_FILES = (
    Path(__file__), Path(__file__).with_name('mixed_referee.py'), Path(__file__).with_name('prison_format.py'),
    *(ROOT / 'tournament' / p for p in ('codex_trial.py', 'orchestrator.py', 'engine_adapter.py', 'js_bridge.mjs',
                                        'config_schema.py', 'player_presentation.py', 'interviewer.py', 'memory.py', 'world.py')),
    *(ROOT / 'app/src/games' / p for p in ('stormyStockMarket.js', 'coopHoldem.js', 'doubtYutnori.js',
                                         'seedPoker.js', 'scammingHorseRace.js', 'bettingRps.js',
                                         'bettingBlackAndWhite.js', 'indianHoldem.js', 'doubleSidedPoker.js')),
    ROOT / 'app/src/data/rulesDocs.js',
)


def prepare(path, seed):
    config = read_json(ROOT / 'tournament/configs/devils_plan_s1_mixed.json')
    config.update(run_name='mixed_prison_season', ruleset='guaranteed_kill', total_days=5, seed=seed,
                  starting_pieces=3, randomize_names=False,
                  fixed_main_matches={}, fixed_duel_matches=[], summarizer_endpoint=None,
                  interviewer_endpoint={'provider': 'dry_run', 'model': 'scripted-confessional'})
    names = ('Amara', 'Linh', 'Layla', 'Lukas', 'Youssef', 'Minjun', 'Chiara', 'Zuri')
    assignments = [*([MODELS[0]] * 4), *([MODELS[1]] * 4)]
    random.Random(seed + 3029).shuffle(assignments)
    for i, row in enumerate(config['seats']):
        row['display_name'] = names[i]
        row['endpoint'] = {'provider': 'codex_subagent', 'model': assignments[i], 'api_key_env': ''}
    cfg = TournamentConfig.from_dict(config)
    if len(cfg.seats) != 8:
        raise ValueError('Expected eight configured seats.')
    path.mkdir(mode=0o700)
    write_json(path / 'config.json', cfg.to_dict())
    write_json(path / 'trial-protocol.json', {'version': 4, 'context_tokens': 1_050_000})
    keys = {seat.seat_id: secrets.token_urlsafe(24) for seat in cfg.seats}
    write_json(path / 'seat-access.local.json', keys)
    handles = path / 'seat-tools'
    handles.mkdir(mode=0o700)
    for seat, access in keys.items():
        write_json(handles / f'{seat}.local.json', {'run_dir': str(path), 'access': access})
    write_json(path / 'run-manifest.json', {
        'seed': seed, 'reasoning_effort': 'low',
        'assignments': {seat.seat_id: seat.endpoint.model for seat in cfg.seats},
        'sources': {str(file.relative_to(ROOT)): hashlib.sha256(file.read_bytes()).hexdigest() for file in RULE_FILES},
    })
    write_json(path / 'relay.json', {'phase': 'prepared', 'joined': [], 'eliminated': []})
    print(json.dumps([{'seat': seat.seat_id, 'name': seat.display_name, 'model': seat.endpoint.model}
                      for seat in cfg.seats]))


def verify_schedule(referee):
    if not referee.adapter.using_node:
        raise RuntimeError('The selected schedule requires the Node game engines.')
    required = [(game, count) for game, count in zip(MAIN_GAMES.values(), (8, 6, 4, 4))]
    required += [(game, 2) for game in (*PRISON_GAMES.values(), *FINALE_GAMES)]
    required += [('scamming_horse_race', 6)]
    for game, count in required:
        meta = referee.adapter.catalog.get(game)
        if not meta or meta['backend'] != 'node_js' or not meta['min_players'] <= count <= meta['max_players']:
            raise RuntimeError(f'{game} is unavailable for {count} players.')


def load_events(path):
    if not path.exists():
        return []
    rows = [json.loads(line) for line in path.read_text().splitlines()]
    return [{k: v for k, v in row.items() if k != 'ts'} for row in rows]


def start(path, timeout, resume):
    manifest = read_json(path / 'run-manifest.json')
    for name, digest in manifest['sources'].items():
        if hashlib.sha256((ROOT / name).read_bytes()).hexdigest() != digest:
            raise RuntimeError(f'Pinned source changed: {name}.')
    config = TournamentConfig.load(path / 'config.json')
    assignments = {p.seat_id: p.endpoint.model for p in config.seats}
    if assignments != manifest['assignments'] or any(list(assignments.values()).count(model) != 4 for model in MODELS):
        raise RuntimeError('Run roster differs from the prepared four-Sol and four-Terra assignment.')
    relay = Relay(path)
    if set(relay.keys) != set(assignments):
        raise RuntimeError('The seat handles do not match the mixed roster.')
    with relay.locked():
        state = relay.read('relay')
        expected = 'halted' if resume else 'prepared'
        if state['phase'] != expected or set(state['joined']) != set(relay.keys):
            raise ValueError('The referee must be in the requested phase and all eight seats must have joined.')
        relay.write('relay', {**state, 'phase': 'replaying' if resume else 'running', 'referee_pid': os.getpid()})
    outcome = 'halted'
    referee = None
    try:
        referee = MixedReferee(config, path)
        verify_schedule(referee)
        original, checkpoint = referee.events_path, referee.checkpoint_path
        replay = read_replay(path) if resume else []

        def finish_replay():
            original_rows = load_events(original)
            replayed = load_events(referee.events_path)
            if replayed[:len(original_rows)] != original_rows:
                raise RuntimeError('Replay disagrees with the previously recorded events.')
            if len(replayed) > len(original_rows):
                raw = referee.events_path.read_text().splitlines()[len(original_rows):]
                with original.open('a') as stream:
                    stream.write(''.join(row + '\n' for row in raw))
            referee.events_path = original
            referee.checkpoint_path = checkpoint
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


def progress(path):
    state = read_json(path / 'relay.json')
    pending = read_json(path / 'pending.json')
    events = load_events(path / 'events.jsonl')
    import time
    requested_at = None
    applied = 0
    log = path / 'decisions.jsonl'
    if log.exists():
        for line in log.read_bytes().splitlines(keepends=True):
            if not line.endswith(b'\n'):
                continue
            row = json.loads(line)
            if row['status'] == 'requested':
                requested_at = row['ts']
            applied += row['status'] == 'applied_to_referee'
    return {'phase': state['phase'], 'joined': len(state['joined']),
            'current_day': events[-1]['day'] if events else 1,
            'finished_days': [e['day'] for e in events if e['event_type'] == 'DAY_FINISHED'],
            'pending_seat': pending['seat'] if pending else None,
            'turn': pending['view']['turn_id'] if pending else None,
            'needs_attention': state.get('needs_attention'),
            'applied': applied, 'pending_seconds': round(time.time()-requested_at) if pending and requested_at else None}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=('prepare', 'start', 'resume', 'status'))
    parser.add_argument('--run-dir', type=Path, required=True)
    parser.add_argument('--seed', type=int, default=20261229)
    parser.add_argument('--turn-timeout', type=float, default=180)
    args = parser.parse_args()
    path = args.run_dir.resolve()
    if args.command == 'prepare':
        prepare(path, args.seed)
    elif args.command == 'status':
        print(json.dumps(progress(path)))
    else:
        start(path, args.turn_timeout, resume=args.command == 'resume')


if __name__ == '__main__':
    main()
