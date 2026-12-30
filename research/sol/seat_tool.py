"""Call one seat's normal GameOfFools MCP methods without exposing its access value."""

import argparse
import json
import os
from pathlib import Path
import subprocess
import sys


def call(worker, operation, arguments):
    message = {
        'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call',
        'params': {'name': operation, 'arguments': arguments},
    }
    worker.stdin.write(json.dumps(message) + '\n')
    worker.stdin.flush()
    line = worker.stdout.readline()
    if not line:
        raise SystemExit('GameOfFools MCP closed without a response.')
    response = json.loads(line)
    if 'error' in response:
        raise SystemExit('GameOfFools MCP could not deliver the response.')
    return json.loads(response['result']['content'][0]['text'])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('seat_file', type=Path)
    parser.add_argument('command', choices=('next', 'submit', 'history', 'play'))
    parser.add_argument('turn_id', nargs='?')
    parser.add_argument('decision', nargs='?')
    args = parser.parse_args()
    if args.command in ('submit', 'play') and (args.turn_id is None or args.decision is None):
        parser.error('submit and play require the turn ID and a JSON decision')
    if args.command == 'history' and args.turn_id is None:
        parser.error('history requires the turn ID')

    seat = json.loads(args.seat_file.read_text())
    env = {**os.environ, 'GAMEOFFOOLS_RUN_DIR': seat['run_dir']}
    repo = Path(__file__).resolve().parents[2]
    access = {'access': seat['access']}
    with subprocess.Popen([sys.executable, '-B', '-m', 'tournament.codex_mcp'],
                          cwd=repo, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          text=True) as worker:
        if args.command in ('submit', 'play'):
            decision = json.loads(args.decision)
            result = call(worker, 'submit_turn', {**access, 'turn_id': args.turn_id, 'decision': decision})
            if args.command == 'play' and result.get('status') == 'accepted':
                result = call(worker, 'next_turn', access)
        elif args.command == 'history':
            result = call(worker, 'read_history', {**access, 'turn_id': args.turn_id})
        else:
            result = call(worker, 'next_turn', access)
        worker.stdin.close()
    print(json.dumps(result, ensure_ascii=False))


if __name__ == '__main__':
    main()
