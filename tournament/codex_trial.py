"""Five-day trial driven by eight Codex subagent seats."""

from __future__ import annotations

import argparse
import fcntl
import json
import os
from pathlib import Path
import random
import secrets
import select
import time
from contextlib import closing, contextmanager

from .config_schema import TournamentConfig, MULTICULTURAL_GIVEN_NAMES
from .orchestrator import TournamentOrchestrator
from .player_presentation import PlayerPresentation


ROOT = Path(__file__).resolve().parent.parent
DEFAULT_RUN = ROOT / "experiments" / "luna-five-day"
MODEL = "gpt-6-luna"
DEFAULT_CONTEXT_TOKENS = 1_050_000


def _private_append(path, flags):
    return os.open(path, flags, 0o600)


def read_json(path: Path, default=None):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default


def write_json(path: Path, data) -> None:
    temporary = path.with_suffix(".tmp")
    with temporary.open("w", encoding="utf-8") as stream:
        os.chmod(temporary, 0o600)
        json.dump(data, stream, ensure_ascii=False)
    temporary.replace(path)


class Relay:
    def __init__(self, directory: Path):
        self.directory = directory
        self.keys = read_json(directory / "seat-access.local.json")
        if not self.keys:
            raise ValueError("No prepared run. Use the prepare command first.")

    @contextmanager
    def locked(self):
        with (self.directory / "relay.lock").open("a", encoding="utf-8") as stream:
            fcntl.flock(stream, fcntl.LOCK_EX)
            yield

    def read(self, name: str, default=None):
        return read_json(self.directory / f"{name}.json", default)

    def write(self, name: str, data) -> None:
        write_json(self.directory / f"{name}.json", data)

    def record(self, **event) -> None:
        with open(self.directory / "decisions.jsonl", "a", encoding="utf-8", opener=_private_append) as stream:
            fcntl.flock(stream, fcntl.LOCK_EX)
            stream.write(json.dumps({"ts": time.time(), **event}) + "\n")
            stream.flush()
            os.fsync(stream.fileno())

    def identify(self, access: str) -> str:
        if isinstance(access, str) and len(access) < 100:
            for seat, secret in self.keys.items():
                if secrets.compare_digest(secret.encode(), access.encode()):
                    return seat
        raise ValueError("Invalid seat access.")

    def next_turn(self, access: str, cancelled=None) -> dict:
        seat = self.identify(access)
        with self.locked():
            state = self.read("relay")
            if seat not in state["joined"]:
                state["joined"].append(seat)
                self.write("relay", state)
            cursors = state.get('recovery_cursors', {})
            if seat in cursors and cursors[seat] >= 0:
                requests, answers = {}, {}
                for journal in self.history_journals():
                    if not journal.exists():
                        continue
                    for line in journal.read_text(encoding='utf-8').splitlines():
                        event = json.loads(line)
                        if event.get('seat') != seat:
                            continue
                        turn = event.get('turn_id')
                        if event.get('status') == 'requested':
                            requests[turn] = event['view']
                        elif event.get('status') == 'applied_to_referee':
                            answers[turn] = event['submitted']
                turns = sorted(set(requests) & set(answers), key=int)
                index = cursors[seat]
                if index < len(turns):
                    turn = turns[index]
                    cursors[seat] = index + 1
                    state['recovery_cursors'] = cursors
                    self.write('relay', state)
                    return {'status': 'restore', 'turn_id': turn, 'view': requests[turn], 'your_submission': answers[turn]}
                cursors[seat] = -1
                state['recovery_cursors'] = cursors
                self.write('relay', state)
        # Register before checking the predicate, so a concurrent atomic
        # rename cannot be lost between inspection and sleep.
        if hasattr(select, "kqueue"):
            fd = os.open(self.directory, os.O_RDONLY)
            try:
                with closing(select.kqueue()) as queue:
                    event = select.kevent(fd, filter=select.KQ_FILTER_VNODE,
                                          flags=select.KQ_EV_ADD | select.KQ_EV_CLEAR,
                                          fflags=select.KQ_NOTE_WRITE)
                    queue.control([event], 0)
                    return self._await_turn(seat, lambda: queue.control(None, 1, 1), cancelled)
            finally:
                os.close(fd)
        return self._await_turn(seat, lambda: time.sleep(0.25), cancelled)

    def _await_turn(self, seat, wait, cancelled) -> dict:
        while not (cancelled and cancelled()):
            with self.locked():
                state = self.read("relay")
                if state["phase"] in {"finished", "halted"}:
                    return {"status": "end", "phase": state["phase"]}
                pending = self.read("pending")
                if state["phase"] == "running" and pending and pending["seat"] == seat and self.read("reply") is None:
                    return {"status": "turn", **pending["view"]}
            wait()
        return {"status": "end", "phase": "transport_closed"}

    def history_journals(self):
        return tuple(self.directory / name for name in (
            "day1-decisions.jsonl", "prior-decisions.jsonl", "decisions.jsonl"
        ))

    def read_history(self, access, turn_id=None, query="", before=None):
        seat = self.identify(access)
        if before is not None and (type(before) is not int or before < 1):
            raise ValueError("before must be a positive turn number.")
        if not isinstance(query, str) or len(query) > 200:
            raise ValueError("Use at most 200 search characters.")
        completed = {}
        requests = {}
        with self.locked():
            for journal in self.history_journals():
                if not journal.exists():
                    continue
                with journal.open(encoding="utf-8") as stream:
                    fcntl.flock(stream, fcntl.LOCK_SH)
                    for line in stream:
                        event = json.loads(line)
                        if event.get("seat") != seat:
                            continue
                        turn = event.get("turn_id")
                        if event.get("status") == "requested":
                            requests[turn] = event["view"]
                        elif event.get("status") == "applied_to_referee":
                            completed[turn] = event["submitted"]
        visible = completed.keys() & requests.keys()
        if turn_id is not None:
            if not isinstance(turn_id, str) or turn_id not in visible:
                raise ValueError("No completed turn with that ID in your history.")
            return {"turn_id": turn_id, "view": requests[turn_id], "your_submission": completed[turn_id]}
        matches = []
        for turn in sorted(visible, key=int, reverse=True):
            if before is not None and int(turn) >= before:
                continue
            record = requests[turn]
            body = "\n".join(record.get(key, "") for key in ("prompt", "briefing"))
            body += "\n" + json.dumps(completed[turn], ensure_ascii=False)
            offset = body.casefold().find(query.casefold())
            if offset >= 0:
                matches.append({"turn_id": turn, "kind": record.get("kind"),
                                "excerpt": body[max(0, offset - 80):offset + 240]})
                if len(matches) == 8:
                    break
        return {"matches": matches, "next_before": int(matches[-1]["turn_id"]) if len(matches) == 8 else None}

    def submit_turn(self, access: str, turn_id: str, decision: dict) -> dict:
        seat = self.identify(access)
        with self.locked():
            pending = self.read("pending")
            if not pending or pending["seat"] != seat or pending["view"]["turn_id"] != turn_id:
                raise ValueError("There is no matching pending turn for this seat.")
            if self.read("reply") is not None:
                return {"status": "already_submitted"}
            error = self.validate_decision(decision, pending)
            if not error and any(key in json.dumps(decision) for key in self.keys.values()):
                error = "Do not include a seat access value in the decision."
            if error:
                self.record(seat=seat, turn_id=turn_id, kind=pending["view"]["kind"],
                            status="rejected", reason=error)
                return {"status": "rejected", "reason": error}
            self.write("reply", decision)
        return {"status": "accepted"}

    @staticmethod
    def validate_decision(decision, pending: dict) -> str | None:
        if not isinstance(decision, dict):
            return "Submit a compact decision object."
        missing = set(pending["view"]["fields"]) - set(decision) - {"private_thought"}
        if missing:
            return f"Missing decision fields: {', '.join(sorted(missing))}."
        kind = pending["view"]["kind"]
        if kind not in ("notebook_compaction", "interviewee_answer") and len(json.dumps(decision, ensure_ascii=False).encode()) > 16_000:
            return "Submit a compact decision object."
        if kind == "macro_move" and decision.get("destination") not in pending["rooms"]:
            return "Choose a destination from the current list."
        if kind == "door_veto" and decision.get("decision") not in ("allow", "veto"):
            return "Choose allow or veto."
        for key in ("request_interview", "accept_interview", "submit_game_action", "spend_shield"):
            if key in decision and type(decision[key]) is not bool:
                return f"{key} must be a boolean."
        update = decision.get("scratchpad_update")
        if update is not None and (
            not isinstance(update, dict) or update.get("mode") not in ("append", "replace")
            or not isinstance(update.get("content"), str)
        ):
            return "Use a scratchpad update with mode append or replace, or null."
        if kind == "notebook_compaction" and (
            not update or update["mode"] != "replace" or not update["content"].strip()
            or len(update["content"].encode()) >= pending["notebook_limit"]
        ):
            return "Provide a nonempty replacement under the notebook byte budget."
        if kind == "interviewee_answer" and not isinstance(decision.get("answer"), str):
            return "Supply the interview answer as a string."
        count = pending["action_count"]
        if kind in ("table_turn", "opponent_choice") or (
            kind == "dealer_room" and count and (pending["forced"] or decision.get("submit_game_action"))
        ):
            index = decision.get("action_index")
            if type(index) is not int or not 0 <= index < count:
                return "Choose a legal action index from the current list."
        return None


class SeatClient:
    """Pass only the existing player-facing prompt across the relay."""

    last_native_reasoning = ""

    def __init__(self, orchestrator, relay: Relay, timeout: float, limit: int, replay=None, on_replay_done=None):
        self.referee = orchestrator
        self.relay = relay
        self.timeout = timeout
        self.limit = limit
        self.usage_totals = {"calls": 0, "errors": 0}
        self.seats = {id(player["endpoint_obj"]): seat for seat, player in orchestrator.agents.items()}
        self.protocol = read_json(relay.directory / "trial-protocol.json")
        updated_presentation = bool(self.protocol and self.protocol.get("version", 0) >= 4)
        self.presentation = PlayerPresentation(
            orchestrator, incremental=bool(self.protocol),
            full_game_views=updated_presentation, restore_notebooks=updated_presentation,
        )
        self.replay = replay or []
        self.turn_offset = relay.read("day2", {}).get("turn_offset", 0)
        self.on_replay_done = on_replay_done
        self.reissue_pending = None
        self.reissue_tag = None
        self.result_correction = read_json(relay.directory / 'result-correction.json')
        self.correction_applied = False
        self.comparison = read_json(relay.directory / 'duel-comparison.json')
        self.briefed = set()
        self.correction_already_recorded = False
        if self.result_correction and (relay.directory / 'events.jsonl').exists():
            self.correction_already_recorded = any(
                json.loads(line).get('event_type') == 'MATCH_RESULT_CORRECTION'
                for line in (relay.directory / 'events.jsonl').read_text(encoding='utf-8').splitlines())

    def reset_duel_views(self, seats):
        for seat in seats:
            self.presentation.reset_view(seat)

    def call_json(self, endpoint, system_prompt, user_prompt, schema_hint=None, dry_run_context=None):
        context = dry_run_context or {}
        fields = list(schema_hint or {})
        kind = context.get("prompt_kind")
        if endpoint is self.referee.config.interviewer_endpoint and kind == "interviewer_question":
            followup = "Prior Q&A in this session:" in user_prompt
            trigger = next(iter(context.get("triggers", [])), "")
            if followup:
                question = "What would make you change your plan before the next match?"
            elif trigger:
                question = f"You were involved in this event: {trigger}. How did it affect your plans?"
            else:
                question = "Which event you witnessed today most affected how you plan to play?"
            return {"question": question}
        seat = self.seats.get(id(endpoint))
        if not seat:
            raise ValueError("The Codex trial accepts only registered contestant decisions.")
        budget_bytes = int(self.protocol["context_tokens"] * 0.8) if self.protocol else 0
        notebook = self.referee.memory.scratchpads[seat]
        if budget_bytes and kind != "notebook_compaction" and not context.get("followup_tag") and len(notebook.encode()) >= budget_bytes:
            compacted = self.call_json(
                endpoint, "Preserve your private continuity as the same contestant.",
                "Compact your complete notebook below. Keep names, promises and conditions, "
                "changed loyalties, contested claims, suspicions with evidence, and unfinished plans. "
                "Mark guesses as guesses. Keep exact quotes where wording matters. "
                f"Return scratchpad_update in replace mode, under {int(budget_bytes * 0.75)} UTF-8 bytes. "
                "Your previous notes remain in your private archive.\n\n"
                + notebook,
                schema_hint={"scratchpad_update": None},
                dry_run_context={"prompt_kind": "notebook_compaction",
                                 "notebook_limit": int(budget_bytes * 0.75)},
            )
            self.referee.memory.apply_scratchpad_update(seat, compacted["scratchpad_update"])
        if self.usage_totals["calls"] >= self.limit:
            raise RuntimeError("Trial decision limit reached.")
        self.usage_totals["calls"] += 1
        turn_id = str(self.turn_offset + self.usage_totals["calls"])
        kind = kind or ("interview_offer" if "accept_interview" in fields else "shield_offer")
        if self.result_correction and not self.correction_applied and int(turn_id) == self.result_correction['at_turn']:
            if self.on_replay_done and int(turn_id) > len(self.replay) and not self.correction_already_recorded:
                self.on_replay_done()
                self.on_replay_done = None
            apply_result_correction(self.referee, self.result_correction)
            self.correction_applied = True
        if getattr(self.referee, 'single_episode', False) and getattr(self.referee, 'continuation_day', None) != 5:
            system_prompt = system_prompt.replace('a 5-day strategy survival tournament', 'a single-episode strategy survival tournament')
            system_prompt = system_prompt.replace('Goal: Reach the best-of-three finale, scheduled for Day 5, and win.',
                'Goal: Perform well in the Main Match and survive the Death Match if nominated.')
            system_prompt = system_prompt.replace('- 5-day tournament (Days 1-4: 1 Main Match + 1v1 Death Match eliminating 1 player/day; Day 5: Best-of-3 1v1 Finale).',
                ('- One Main Match is followed by two 1v1 Death Matches. Each eliminates one contestant.'
                 if getattr(self.referee, 'continuation_day', None) in (3, 4)
                 else '- One Main Match is followed by one 1v1 Death Match that eliminates one contestant.'))
        fresh_comparison = (
            self.comparison and int(turn_id) >= self.comparison["start_turn"]
            and seat in self.comparison["duelists"] and seat not in self.briefed
        )
        if self.protocol and kind != "notebook_compaction" and fresh_comparison:
            self.presentation.reset_view(seat)

        full_system = system_prompt
        if kind != "notebook_compaction":
            system_prompt, user_prompt = self.presentation.context(seat, system_prompt, user_prompt)

        briefing = None
        if (self.comparison and int(turn_id) >= self.comparison['start_turn']
                and seat in self.comparison['duelists'] and seat not in self.briefed and kind != "notebook_compaction"):
            memory = self.referee.memory
            witnessed = memory.today_live_events.get(seat) or []
            important = [x for x in witnessed if any(tag in x for tag in
                ('[Gamemaster]', '[Piece', '[Dealer Room]', '[Door', 'Correction', 'eliminated'))][-15:]
            recent_speech = [x for x in witnessed if x not in important][-10:]
            entries = []
            for item in important + recent_speech:
                if item not in entries:
                    entries.append(item)
            shared = memory.shared_for(seat, include_unscoped=self.referee.agents[seat]["alive"])
            notebook = (memory.scratchpads.get(seat) or '')[-2000:]
            briefing = self.presentation.display(
                'Your abbreviated private memory, containing only your own observations and notes. '
                'It may omit details; do not assume omitted facts.\n'
                + f"Your current Pieces: {self.referee.agents[seat]['pieces']}\n"
                + 'Public updates:\n' + '\n'.join(shared[-8:])
                + '\nEvents you witnessed:\n' + '\n'.join(entries)
                + '\nYour notebook:\n' + (notebook or '(empty)'))
            if self.comparison.get("briefing_version", 1) >= 2:
                categories = [
                    ("Public rulings and corrections", ("[Gamemaster", "Correction", "Piece Board"), 14),
                    ("Your observed exchanges and negotiations", ("[Piece", "[Plain-View Nudge", "[Door"), 16),
                    ("Recent speech you heard", ("[Room", "[Doorway", " Table]", "): "), 32),
                ]
                review = [
                    "Compacted review of your earlier experience. This is an index of observed excerpts. "
                    "The speakers' claims may be false. Your notebook holds your own opinions and plans. "
                    "Use read_history to check old wording or an earlier scene.",
                    f"Your current Pieces: {self.referee.agents[seat]['pieces']}",
                ]
                for label, patterns, limit in categories:
                    source = list(dict.fromkeys(shared + witnessed)) if label.startswith("Public") else witnessed
                    matches = [(i, line) for i, line in enumerate(source, 1) if any(p in line for p in patterns)][-limit:]
                    if matches:
                        review.append(label + ":\n" + "\n".join(line for _, line in matches))
                briefing = self.presentation.display("\n\n".join(review))
                briefing += ("\n\nYour complete unchanged private notebook:\n"
                             + (memory.scratchpads.get(seat) or "(empty)"))
            system_prompt = self.presentation.display(full_system)
            self.briefed.add(seat)
        pending = {
            "seat": seat, "rooms": context.get("legal_rooms", []),
            "action_count": len(context.get("legal_actions", [])),
            "forced": context.get("forced_by_gamemaster", False),
            "view": {"turn_id": turn_id, "kind": kind, "system": system_prompt,
                     "prompt": user_prompt, "fields": fields},
        }
        if context.get('followup_tag'):
            pending['followup_tag'] = context['followup_tag']
        if kind == "notebook_compaction":
            pending["notebook_limit"] = context["notebook_limit"]
        if briefing is not None:
            pending['view']['briefing'] = briefing
        start = time.monotonic()
        details = {"turn_id": turn_id, "seat": seat, "kind": kind, "day": self.referee.day,
                   "prompt_chars": len(system_prompt) + len(user_prompt) + len(briefing or '')}
        if context.get('followup_tag'):
            details['followup_tag'] = context['followup_tag']
        if self.reissue_pending is not None and context.get('followup_tag') == self.reissue_tag:
            old = self.reissue_pending
            if old['seat'] != seat or old['view']['turn_id'] != turn_id or old['view']['kind'] != kind:
                raise RuntimeError('Pending interview does not match the recovery journal.')
            pending = old
            details['prompt_chars'] = len(old['view']['system']) + len(old['view']['prompt'])
            self.reissue_pending = None
            self.reissue_tag = None
        if self.usage_totals['calls'] <= len(self.replay):
            recorded = self.replay[self.usage_totals['calls'] - 1]
            if recorded['seat'] != seat or recorded['view'] != pending['view']:
                raise RuntimeError(f'Replay diverged at turn {turn_id}; refusing to continue.')
            return recorded['applied']
        if self.on_replay_done:
            self.on_replay_done()
            self.on_replay_done = None
        with self.relay.locked():
            state = self.relay.read("relay")
            state["eliminated"] = [
                player for player, info in self.referee.agents.items()
                if not info["alive"] and player != seat
            ]
            self.relay.write("relay", state)
            old_pending = self.relay.read('pending')
            if not old_pending or old_pending.get('seat') != seat or old_pending.get('view') != pending['view']:
                self.relay.write("reply", None)
            self.relay.write("pending", pending)
            self.relay.record(**details, status="requested", view=pending["view"])
            if self.protocol:
                self.relay.write("player-cursors", {"memory": self.presentation.memory_seen,
                                                    "systems": self.presentation.last_system})
        try:
            deadline = start + self.timeout
            retries = 0
            while True:
                reply = self.relay.read("reply")
                if reply is not None:
                    answer = self.presentation.internal_decision({key: value for key, value in reply.items() if key in fields})
                    observed = {
                        key: answer[key] for key in ("request_interview", "accept_interview")
                        if key in answer
                    }
                    if kind == "interview_offer":
                        observed["nudged"] = context.get("nudged", False)
                    self.relay.record(**details, status="applied_to_referee",
                                      elapsed=round(time.monotonic() - start, 3),
                                      submitted=reply, applied=answer, **observed)
                    with self.relay.locked():
                        state = self.relay.read('relay')
                        state.pop('needs_attention', None)
                        self.relay.write('relay', state)
                    return answer
                if time.monotonic() >= deadline:
                    retries += 1
                    self.usage_totals['errors'] += 1
                    self.relay.record(**details, status='timeout', attempt=retries)
                    if retries >= 3:
                        raise TimeoutError(f"Seat {seat} did not answer turn {turn_id} ({kind}) after {retries} attempts.")
                    with self.relay.locked():
                        state = self.relay.read('relay')
                        state['needs_attention'] = {'seat': seat, 'turn_id': turn_id, 'attempt': retries}
                        self.relay.write('relay', state)
                    deadline = time.monotonic() + self.timeout
                time.sleep(0.05)
        finally:
            with self.relay.locked():
                if self.relay.read('reply') is not None:
                    self.relay.write("pending", None)
                    self.relay.write("reply", None)


def prepare(directory: Path, episode: bool = False, context_tokens: int = DEFAULT_CONTEXT_TOKENS) -> None:
    if context_tokens < 2048:
        raise ValueError("Player context budget must be at least 2048 tokens.")
    if (directory / "relay.json").exists():
        raise ValueError("Use a new run directory.")
    source = ROOT / "tournament" / "configs" / "devils_plan_s1_mixed.json"
    raw = read_json(source)
    raw.update(
        run_name="luna_episode" if episode else "luna_five_day", total_days=5,
        interviewer_endpoint={"provider": "dry_run", "model": "scripted-confessional"},
        summarizer_endpoint=None,
    )
    raw['timing']['pre_match_minutes'] = 15
    if episode:
        raw['ruleset'] = 'guaranteed_kill'
        raw['fixed_duel_matches'] = ['black_and_white']
    raw['randomize_names'] = False
    names = random.Random(raw.get('seed', 20261226) + 4049).sample(MULTICULTURAL_GIVEN_NAMES, len(raw['seats']))
    for seat, name in zip(raw["seats"], names):
        seat['display_name'] = name
        seat["endpoint"] = {"provider": "codex_subagent", "model": MODEL, "api_key_env": ""}
    config = TournamentConfig.from_dict(raw)
    if len(config.seats) != 8:
        raise ValueError("The trial requires exactly eight seats.")
    directory.mkdir(mode=0o700, parents=True)
    write_json(directory / "config.json", config.to_dict())
    write_json(directory / "seat-access.local.json", {
        seat.seat_id: secrets.token_urlsafe(24) for seat in config.seats
    })
    write_json(directory / "trial-protocol.json", {"version": 3, "context_tokens": context_tokens})
    write_json(directory / "relay.json", {"phase": "prepared", "joined": [], "eliminated": []})


def apply_result_correction(referee: TournamentOrchestrator, correction: dict) -> None:
    old_ranking = correction['old_ranking']
    if referee.today_ranking != old_ranking:
        raise RuntimeError('Cannot correct a different match result.')
    winners = set(correction['engine_winners'])
    scores = correction['scores']
    ranking = sorted(old_ranking, key=lambda seat: (int(seat in winners), scores.get(seat, 0)), reverse=True)
    old_awards = correction['engine_winners'][:2]
    new_awards = [seat for seat in ranking if seat in winners][:2]
    for seat in old_awards:
        referee.agents[seat]['pieces'] -= 2
        referee.agents[seat]['main_match_wins'] -= 1
    for seat in new_awards:
        referee.agents[seat]['pieces'] += 2
        referee.agents[seat]['main_match_wins'] += 1
    referee.today_ranking = ranking
    for seat, triggers in referee.interviewer.pending_triggers.items():
        referee.interviewer.pending_triggers[seat] = [t for t in triggers if not t.startswith('match_winner_or_bottom:')]
    for seat in new_awards:
        referee.interviewer.flag_trigger(seat, 'match_winner_or_bottom', 'Awarded a corrected top-finisher reward.')
    for seat in ranking[-2:]:
        referee.interviewer.flag_trigger(seat, 'match_winner_or_bottom', 'Placed among the corrected bottom finishers.')
    names = referee.names_map()
    removed = [names[s] for s in old_awards if s not in new_awards]
    added = [names[s] for s in new_awards if s not in old_awards]
    msg = ('[Gamemaster] Correction to the Main Match result: the previous ranking sorted by points '
           'without applying the rule that surviving Humans win. Winners are ranked ahead of the others, '
           'with points used within each group. Correct top finishers: '
           + ', '.join(names[s] for s in new_awards) + '. Correct bottom two before any shields: '
           + ', '.join(names[s] for s in ranking[-2:]) + '. The mistaken +2 Piece reward is removed from '
           + (', '.join(removed) or 'nobody') + ' and awarded to ' + (', '.join(added) or 'nobody') + '.')
    referee.memory.record_shared_fact(msg, referee.alive_ids())
    referee.log_event({'event_type': 'MATCH_RESULT_CORRECTION', 'game_id': correction['game_id'],
        'old_ranking': old_ranking, 'corrected_ranking': ranking,
        'old_reward_recipients': old_awards, 'corrected_reward_recipients': new_awards,
        'text': msg})


def read_replay(directory: Path, turn_offset: int = 0):
    requests, answers = {}, {}
    journal = directory / 'decisions.jsonl'
    for line in (journal.read_text(encoding='utf-8').splitlines() if journal.exists() else []):
        event = json.loads(line)
        if event.get('status') not in ('requested', 'applied_to_referee'):
            continue
        turn = int(event['turn_id']) - turn_offset
        if event['status'] == 'requested':
            requests[turn] = event
        elif event['status'] == 'applied_to_referee':
            answers[turn] = event
    if sorted(answers) != list(range(1, len(answers) + 1)):
        raise ValueError('Decision journal is incomplete; cannot safely replay.')
    return [{'seat': requests[i]['seat'], 'view': requests[i]['view'], 'applied': answers[i]['applied']}
            for i in range(1, len(answers) + 1)]


def run_episode(referee: TournamentOrchestrator) -> dict:
    """Play one main match, one elimination duel, then private final interviews."""
    referee.single_episode = True
    try:
        if getattr(referee, 'continuation_day', None) == 5:
            referee._run_day7_grand_finale()
            referee.finished = True
            referee.save_checkpoint()
            return referee.build_final_summary()
        for phase in (referee._phase_morning_assembly, referee._phase_pre_match_roam,
                      referee._phase_main_match, referee._phase_post_match_roam,
                      referee._phase_evening_resolution):
            phase()
            if phase.__name__ == '_phase_evening_resolution' and getattr(referee, 'continuation_day', None) in (3, 4):
                referee._phase_evening_resolution(duel_index=1)
            referee.subphase_idx += 1
            referee.save_checkpoint()
            if getattr(referee, 'stop_after_duel', False) and phase.__name__ == '_phase_evening_resolution':
                referee.finished = True
                referee.save_checkpoint()
                summary = referee.build_final_summary()
                summary['comparison_only'] = True
                return summary
        finalists = referee.alive_ids()
        referee.rng.shuffle(finalists)
        referee.interviewer.run_hourly_or_milestone_interviews(
            day=referee.day, sim_Clock_label=referee.clock_label(), milestone='final_interview',
            candidate_ids=finalists, agents_by_id=referee.agents, memory=referee.memory,
            llm=referee.llm, contestant_sys_prompt_fn=lambda a: referee.contestant_system_prompt(a, venue='confessional'),
            on_event=referee.log_event)
        referee.finished = True
        referee.save_checkpoint()
        return referee.build_final_summary()
    finally:
        referee.adapter.close()


def start(relay: Relay, timeout: float, limit: int, resume: bool = False) -> None:
    config = TournamentConfig.load(relay.directory / "config.json")
    protocol = read_json(relay.directory / "trial-protocol.json", {})
    if protocol.get("version", 0) < 3:
        raise ValueError("This run uses an older ruleset. Start or resume it with the original code, or prepare a new run.")
    day2 = relay.read("day2")
    configured_seats = {seat.seat_id for seat in config.seats}
    expected_keys = set(day2["survivors"]) if day2 else configured_seats
    if (config.total_days != 5 or set(relay.keys) != expected_keys
        or len(config.seats) != 8 or any(
            seat.endpoint.provider != "codex_subagent" or seat.endpoint.model != MODEL
            for seat in config.seats
        )):
        raise ValueError("Expected the prepared five-day roster of eight GPT-6 Luna seats.")
    if day2:
        from .day2 import SCHEDULE, check_games
        from .engine_adapter import GameEngineAdapter

        baseline = relay.read("day2-baseline")
        alive = {seat for seat, agent in baseline["agents"].items() if agent["alive"]}
        day = day2.get("day", 2)
        count, main, duels = (7, config.fixed_main_matches.get("2"), tuple(config.fixed_duel_matches)) if day == 2 else SCHEDULE[day]
        if (baseline["day"] != day or baseline["finished"] or baseline["subphase_idx"] != 0
                or set(baseline["agents"]) != configured_seats or alive != expected_keys
                or len(alive) != count or config.ruleset != "guaranteed_kill"
                or not config.require_broadcast_ready
                or config.fixed_main_matches != ({str(day): main} if main else {})
                or tuple(config.fixed_duel_matches) != duels
                or (day == 2 and (not main or len(duels) != 1))):
            raise ValueError("Invalid continuation state or match schedule.")
        adapter = GameEngineAdapter()
        try:
            blockers = check_games(config, adapter, baseline)
        finally:
            adapter.close()
        if blockers:
            raise ValueError(" ".join(blockers))
    with relay.locked():
        state = relay.read("relay")
        expected_phase = 'recovering' if resume else 'prepared'
        if state["phase"] != expected_phase:
            raise ValueError("This run has already started. Preserve its artifacts.")
        comparison = read_json(relay.directory / 'duel-comparison.json')
        required = set(comparison['duelists']) if comparison else set(relay.keys)
        missing = sorted(required - set(state["joined"]))
        if missing:
            raise ValueError(f"Waiting for players: {', '.join(missing)}")
        relay.write("relay", {**state, "phase": "replaying" if resume else "running", 'referee_pid': os.getpid()})
    outcome = "halted"
    try:
        if day2:
            referee = TournamentOrchestrator.load_from_checkpoint(
                relay.directory, checkpoint=relay.directory / "day2-baseline.json",
            )
            referee.continuation_day = day
            referee.memory.roll_over_day(day - 1, referee.alive_ids(), referee.llm, None)
        else:
            referee = TournamentOrchestrator(config, relay.directory)
        referee.legacy_trial = not (relay.directory / "trial-protocol.json").exists()
        referee.single_episode = bool(day2) or config.run_name == 'luna_episode'
        referee.stop_after_duel = (relay.directory / 'duel-comparison.json').exists()
        referee.legacy_ranking = (relay.directory / 'result-correction.json').exists()
        referee.legacy_shield_sequence = referee.legacy_ranking
        replay = read_replay(relay.directory, day2["turn_offset"] if day2 else 0) if resume else []
        replay_events = relay.directory / '.replay-events.jsonl'
        replay_checkpoint = relay.directory / '.replay-checkpoint.json'
        original_events, original_checkpoint = referee.events_path, referee.checkpoint_path
        if resume:
            replay_events.write_text('', encoding='utf-8')
            referee.events_path, referee.checkpoint_path = replay_events, replay_checkpoint

        def finish_replay():
            def records(path):
                if not path.exists():
                    return []
                return [{k: v for k, v in json.loads(line).items() if k != 'ts'}
                        for line in path.read_text(encoding='utf-8').splitlines()]
            replayed, original = records(replay_events), records(original_events)
            correction_pending = referee.legacy_ranking and not any(x.get('event_type') == 'MATCH_RESULT_CORRECTION' for x in original)
            if replayed != original and not (correction_pending and replayed[:len(original)] == original):
                raise RuntimeError('Replayed game events differ from the recorded run; refusing to continue.')
            if len(replayed) > len(original):
                lines = replay_events.read_text(encoding='utf-8').splitlines()
                with original_events.open('a', encoding='utf-8') as stream:
                    for line in lines[len(original):]:
                        stream.write(line + '\n')
                    stream.flush()
                    os.fsync(stream.fileno())
            referee.events_path, referee.checkpoint_path = original_events, original_checkpoint
            with relay.locked():
                state = relay.read('relay')
                relay.write('relay', {**state, 'phase': 'running'})
            relay.record(status='replay_verified', completed_turns=len(replay))

        referee.llm = SeatClient(referee, relay, timeout, limit, replay=replay,
                                 on_replay_done=finish_replay if resume else None)
        referee.save_checkpoint()
        summary = run_episode(referee) if referee.single_episode else referee.run()
        if referee.llm.on_replay_done:
            referee.llm.on_replay_done()
            referee.llm.on_replay_done = None
        (relay.directory / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
        outcome = "finished"
    finally:
        with relay.locked():
            state = relay.read("relay")
            state.pop('referee_pid', None)
            relay.write("relay", {**state, "phase": outcome})


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["prepare", "prepare-day2", "preflight-day2", "prepare-next", "preflight-next", "status", "start", "prepare-resume", "resume"])
    parser.add_argument("--run-dir", type=Path, default=DEFAULT_RUN)
    parser.add_argument("--source-run", type=Path)
    parser.add_argument("--day", type=int, choices=(3, 4, 5))
    parser.add_argument("--main-game", default="minus_auction")
    parser.add_argument("--death-game", default="black_and_white")
    parser.add_argument("--turn-timeout", type=float, default=180)
    parser.add_argument("--decision-limit", type=int, default=12000)
    parser.add_argument('--episode', action='store_true', help='Prepare one main match and one death match with final interviews.')
    parser.add_argument('--keep-seat-context', action='store_true', help='Recovery: reconnect the same player conversations without replaying their private histories.')
    parser.add_argument("--context-tokens", type=int, default=DEFAULT_CONTEXT_TOKENS,
                        help="Effective player context budget. For prepare only.")
    args = parser.parse_args()
    directory = args.run_dir.resolve()
    if args.command in {"prepare-day2", "preflight-day2", "prepare-next", "preflight-next"}:
        from .day2 import preflight, prepare_day2, prepare_next
        if args.command == "prepare-day2":
            if args.source_run is None:
                parser.error("--source-run is required for prepare-day2.")
            prepare_day2(args.source_run.resolve(), directory, args.main_game, args.death_game)
        elif args.command == "prepare-next":
            if args.source_run is None or args.day is None:
                parser.error("--source-run and --day are required for prepare-next.")
            prepare_next(args.source_run.resolve(), directory, args.day)
        result = preflight(directory)
        print(json.dumps(result, indent=2))
        if args.command.startswith("preflight-") and not result["ready"]:
            raise SystemExit(1)
    elif args.command == "prepare":
        prepare(directory, episode=args.episode, context_tokens=args.context_tokens)
        print(f"Prepared eight Codex seats in {directory}")
    elif args.command == "status":
        print(json.dumps(Relay(directory).read("relay")))
    elif args.command == 'prepare-resume':
        relay = Relay(directory)
        with relay.locked():
            state = relay.read('relay')
            if state['phase'] in ('running', 'replaying'):
                pid = state.get('referee_pid')
                if not isinstance(pid, int) or pid <= 0:
                    raise ValueError('Cannot verify whether the referee is still running.')
                try:
                    os.kill(pid, 0)
                except ProcessLookupError:
                    pass
                except PermissionError:
                    raise ValueError('Cannot verify whether the referee is still running.')
                else:
                    raise ValueError('The referee is still running; do not start another.')
            elif state['phase'] != 'halted':
                raise ValueError('Only a halted or crashed run can be prepared for recovery.')
            state.pop('referee_pid', None)
            state.pop('needs_attention', None)
            day2 = relay.read('day2')
            eliminated = sorted(set(relay.read('day2-baseline')['agents']) - set(relay.keys)) if day2 else []
            relay.write('relay', {**state, 'phase': 'recovering', 'joined': [], 'eliminated': eliminated,
                                  'recovery_cursors': {seat: (-1 if args.keep_seat_context else 0) for seat in relay.keys}})
        print('Recovery prepared; reconnect all seats before resuming.')
    else:
        if args.turn_timeout <= 0 or args.decision_limit <= 0:
            parser.error("Timeout and decision limit must be positive.")
        start(Relay(directory), args.turn_timeout, args.decision_limit, resume=args.command == 'resume')


if __name__ == "__main__":
    main()
