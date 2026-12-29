"""Create a fresh-player comparison branch at the recorded Death Match."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import secrets

from .codex_trial import read_json, write_json


def prepare_branch(source: Path, destination: Path) -> dict:
    if not (source / 'summary.json').exists():
        raise ValueError('The baseline episode must be complete before creating a comparison.')
    if (read_json(source / 'trial-protocol.json') or {}).get('version', 0) < 3:
        raise ValueError('This baseline uses an older ruleset; create the comparison with the original code.')
    events = [json.loads(line) for line in (source / 'events.jsonl').read_text(encoding='utf-8').splitlines()]
    matches = [(i, e) for i, e in enumerate(events)
               if e.get('event_type') == 'DUEL_START' and 'Death Match' in e.get('label', '')]
    if len(matches) != 1:
        raise ValueError('Expected exactly one recorded Death Match.')
    index, duel = matches[0]
    decisions = [json.loads(line) for line in (source / 'decisions.jsonl').read_text(encoding='utf-8').splitlines()]
    requests = [x for x in decisions if x.get('status') == 'requested'
                and x.get('kind') in ('table_banter', 'table_turn')
                and x.get('ts', 0) >= duel['ts'] - 0.001]
    if not requests:
        raise ValueError('Could not locate the first Death Match decision.')
    start_turn = int(requests[0]['turn_id'])
    preceding = [x for x in decisions if x.get('turn_id') and int(x['turn_id']) < start_turn]
    applied = {int(x['turn_id']) for x in preceding if x.get('status') == 'applied_to_referee'}
    if applied != set(range(1, start_turn)):
        raise ValueError('The baseline decision journal is incomplete before the duel.')

    destination.mkdir(mode=0o700, parents=True)
    protocol = read_json(source / 'trial-protocol.json')
    if protocol:
        write_json(destination / 'trial-protocol.json', protocol)
    write_json(destination / 'config.json', read_json(source / 'config.json'))
    keys = read_json(source / 'seat-access.local.json')
    write_json(destination / 'seat-access.local.json', {seat: secrets.token_urlsafe(24) for seat in keys})
    write_json(destination / 'relay.json', {'phase': 'recovering', 'joined': [], 'eliminated': [],
        'recovery_cursors': {seat: -1 for seat in keys}})
    comparison = {'start_turn': start_turn, 'duelists': duel['players'],
                  'baseline_run': source.name, 'briefing_version': 2, 'mode': 'fresh_players_compact_private_memory'}
    write_json(destination / 'duel-comparison.json', comparison)
    correction = read_json(source / 'result-correction.json')
    if correction:
        write_json(destination / 'result-correction.json', correction)
    for filename, records in [('events.jsonl', events[:index + 1]), ('decisions.jsonl', preceding)]:
        path = destination / filename
        with path.open('w', encoding='utf-8') as stream:
            for record in records:
                stream.write(json.dumps(record, ensure_ascii=False) + '\n')
        path.chmod(0o600)
    return comparison


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path)
    parser.add_argument('--run-dir', required=True, type=Path)
    args = parser.parse_args()
    print(json.dumps(prepare_branch(args.source.resolve(), args.run_dir.resolve())))


if __name__ == '__main__':
    main()
