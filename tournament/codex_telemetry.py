"""Record available Codex request and compaction metadata for a trial."""

import json
import os
from pathlib import Path
import re
import sys
import time

from .codex_trial import Relay


def main():
    run_dir = os.environ.get("GAMEOFFOOLS_RUN_DIR")
    if not run_dir:
        return
    payload = json.load(sys.stdin)
    event = payload.get("hook_event_name")
    if event not in {"PostModelRequest", "PostCompact"}:
        return
    relay = Relay(Path(run_dir))
    # Never persist prompts, responses, headers, or raw error messages.
    record = {"event": event, "ts": time.time()}
    for key in ("turn_id", "agent_id", "agent_type", "model", "trigger", "status"):
        if isinstance(payload.get(key), str):
            record[key] = payload[key]
    if event == "PostModelRequest":
        error = json.dumps(payload.get("error"))
        record["context_overflow"] = bool(re.search(
            r"context_length_exceeded|context window exceeded|maximum context length",
            error, re.IGNORECASE,
        ))
        usage = payload.get("token_usage")
        if isinstance(usage, dict):
            record["token_usage"] = {key: value for key, value in usage.items() if type(value) is int}
    with relay.locked():
        with (relay.directory / "codex-telemetry.jsonl").open("a", encoding="utf-8") as stream:
            stream.write(json.dumps(record) + "\n")


if __name__ == "__main__":
    main()
