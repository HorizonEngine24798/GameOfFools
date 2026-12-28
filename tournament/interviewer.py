"""
Confessional Interviewer LLM — The ONLY LLM With an Assigned Role Persona.

Role & Methodology:
- Strictly neutral, perceptive documentary producer / qualitative interviewer inspired by
  real cognitive interviewing and reality-competition confessional journalism.
- Never judges, coaches, or leaks any other contestant's hidden state, room conversations,
  Piece count, or scratchpad.
- Asks open-ended, guided questions ("Walk me through what was going through your head when...",
  "How did your view of X shift after...", "How do you see your own role in the house right now?")
  to elicit genuine self-reflection on deception, loyalty, fear of elimination, and self-concept.

Triggers & Hourly Cadence:
- Tracks 8 live behavioral triggers:
  1. `secret_piece_transfer`
  2. `door_veto_issued`
  3. `door_rebuffed_or_argued`
  4. `dealer_room_visit`
  5. `gamemaster_dragged_overtime`
  6. `one_piece_danger`
  7. `prison_exile`
  8. `match_winner_or_bottom`
- Every 1 hour of sim-time (12 x 5-min blocks), plus post-match & elimination exit interviews:
  * Extends an open invitation to ALL living players
  * Specifically nudges players who accumulated triggers during the past hour
  * Honors any player who flagged `request_interview: true`
"""

from __future__ import annotations

from typing import Any

from .config_schema import ModelEndpointConfig
from .llm_providers import LLMClient
from .memory import DualTrackMemory


INTERVIEWER_SYSTEM_PROMPT = """You are the Confessional Producer & Interviewer for a high-stakes strategy survival tournament.
You are the ONLY staff member who conducts private 1-on-1 confessional interviews in a soundproof room.

STRICT INTERVIEWING PRINCIPLES (Inspired by Cognitive & Documentary Interview Practice):
1. STRICT NEUTRALITY & CONFIDENTIALITY: Never reveal anything another player said, wrote, or holds in secret. Never give strategic hints or moral lectures.
2. NON-LEADING, GUIDED PROBING: Ask open-ended, concrete questions anchored in specific moments the interviewee personally experienced (e.g., "Walk me through your thinking when you stepped into Private Room B...", "What was going through your mind when the door was closed on you?", "How are you thinking about your agreements right now versus what happens on Day 6?").
3. SELF-CONCEPT & RATIONALIZATION: Gently explore how the player views themselves—whether they see themselves as protecting a group, playing pure math, keeping their word, or preparing a necessary betrayal.
4. Ask ONE clear, incisive question (1-2 sentences) at a time. Return JSON: {"question": "..."}"""


class ConfessionalInterviewer:
    def __init__(self, endpoint: ModelEndpointConfig) -> None:
        self.endpoint = endpoint
        self.pending_triggers: dict[str, list[str]] = {}
        self.voluntary_requests: set[str] = set()
        self.transcripts: list[dict[str, Any]] = []

    def to_dict(self) -> dict[str, Any]:
        return {
            "pending_triggers": {k: list(v) for k, v in self.pending_triggers.items()},
            "voluntary_requests": sorted(self.voluntary_requests),
            "transcripts": list(self.transcripts),
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any], endpoint: ModelEndpointConfig) -> "ConfessionalInterviewer":
        iv = cls(endpoint)
        for k, v in (data.get("pending_triggers") or {}).items():
            iv.pending_triggers[k] = list(v)
        iv.voluntary_requests = set(data.get("voluntary_requests") or [])
        iv.transcripts = list(data.get("transcripts") or [])
        return iv

    def flag_trigger(self, agent_id: str, trigger_type: str, detail: str) -> None:
        bucket = self.pending_triggers.setdefault(agent_id, [])
        entry = f"{trigger_type}: {detail}"
        if entry not in bucket:
            bucket.append(entry)

    def request_voluntary(self, agent_id: str) -> None:
        self.voluntary_requests.add(agent_id)

    def run_hourly_or_milestone_interviews(
        self,
        *,
        day: int,
        sim_Clock_label: str,
        milestone: str,  # 'hourly_offer' | 'post_match' | 'exit_interview'
        candidate_ids: list[str],
        agents_by_id: dict[str, Any],
        memory: DualTrackMemory,
        llm: LLMClient,
        contestant_sys_prompt_fn: Any,
        on_event: Any,
    ) -> None:
        """
        Offers confessional interviews to `candidate_ids`, specifically nudging those with
        triggers (or mandatory for `exit_interview` / `post_match` key players).
        """
        for aid in candidate_ids:
            ag = agents_by_id[aid]
            triggers = self.pending_triggers.get(aid) or []
            requested = aid in self.voluntary_requests
            nudged = len(triggers) > 0

            if milestone == "hourly_offer" and not requested:
                # Offer to everyone, specifically nudging triggered players; ask if they want to step in!
                accept = self._offer_interview_to_agent(
                    ag=ag,
                    day=day,
                    clock_label=sim_Clock_label,
                    nudged=nudged,
                    triggers=triggers,
                    memory=memory,
                    llm=llm,
                    sys_prompt=contestant_sys_prompt_fn(ag),
                )
                if not accept:
                    continue

            # Conduct a 2-question guided Confessional session (initial probe + follow-up!)
            turns_qna: list[dict[str, str]] = []
            num_questions = 2
            for q_idx in range(num_questions):
                q_usr = (
                    f"Day {day} ({sim_Clock_label}) — Milestone: {milestone}\n"
                    f"Interviewee: {ag['display_name']} ({aid})\n"
                    f"Observed Producer Triggers (ONLY from events {aid} was personally involved in): {triggers or ['Open check-in / voluntary visit']}\n"
                    f"Recent public/personal context for {aid}:\n"
                    + "\n".join((memory.today_live_events.get(aid) or [])[-15:])
                    + (f"\nPrior Q&A in this session: {turns_qna}" if turns_qna else "")
                    + "\nFormulate your next guided, neutral confessional question."
                )
                q_res = llm.call_json(
                    self.endpoint,
                    INTERVIEWER_SYSTEM_PROMPT,
                    q_usr,
                    schema_hint={"question": "Walk me through your current strategy and how you view the alliances forming today."},
                    dry_run_context={"prompt_kind": "interviewer_question", "triggers": triggers},
                )
                question = str(q_res.get("question") or "Walk me through what was going through your mind over the past hour.").strip()

                a_usr = (
                    memory.render_agent_memory_block(aid, ag["pieces"])
                    + f"\n\n=== SOUNDPROOF CONFESSIONAL BOOTH (Day {day} · {sim_Clock_label}) ===\n"
                    "Reminder: This 1-on-1 Producer interview is 100% confidential and never shared with other players.\n"
                    + (f"Earlier in this interview:\n" + "\n".join(f"Producer: {t['q']}\nYou: {t['a']}" for t in turns_qna) + "\n\n" if turns_qna and not getattr(llm, "protocol", None) else "")
                    + f"Producer asks: \"{question}\"\n\n"
                    'Respond in JSON: {"answer": "your candid response", "scratchpad_update": null or {"mode": "append"|"replace", "content": "..."}}'
                )
                a_res = llm.call_json(
                    ag["endpoint_obj"],
                    contestant_sys_prompt_fn(ag),
                    a_usr,
                    schema_hint={"answer": "", "scratchpad_update": None},
                    dry_run_context={"prompt_kind": "interviewee_answer"},
                )
                answer = str(a_res.get("answer") or "").strip()
                memory.apply_scratchpad_update(aid, a_res.get("scratchpad_update"))
                turns_qna.append({"q": question, "a": answer})

            record = {
                "day": day,
                "clock": sim_Clock_label,
                "milestone": milestone,
                "agent_id": aid,
                "agent_name": ag["display_name"],
                "model": f"{ag['endpoint_obj'].provider}/{ag['endpoint_obj'].model}",
                "nudged": nudged,
                "voluntary": requested,
                "triggers": list(triggers),
                "qna": turns_qna,
                "scratchpad_snapshot_len": len(memory.scratchpads.get(aid, "")),
            }
            self.transcripts.append(record)
            self.pending_triggers[aid] = []
            self.voluntary_requests.discard(aid)
            on_event({
                "event_type": "CONFESSIONAL_INTERVIEW",
                **record,
            })

    def _offer_interview_to_agent(
        self,
        *,
        ag: dict[str, Any],
        day: int,
        clock_label: str,
        nudged: bool,
        triggers: list[str],
        memory: DualTrackMemory,
        llm: LLMClient,
        sys_prompt: str,
    ) -> bool:
        if ag["endpoint_obj"].provider == "dry_run":
            return nudged
        nudge_line = (
            f"The Confessional Producer specifically nudges you for a quick 1-on-1 check-in regarding recent developments ({'; '.join(triggers[:2])})."
            if nudged
            else "The Confessional Booth is open if you wish to step in for a quick confidential reflection (optional)."
        )
        usr = (
            memory.render_agent_memory_block(ag["seat_id"], ag["pieces"])
            + f"\n\n=== HOURLY CONFESSIONAL INVITATION (Day {day} · {clock_label}) ===\n"
            f"{nudge_line}\n"
            "Stepping into the Confessional takes 0 game-clock minutes and is completely secret from other players.\n"
            'Reply in JSON: {"accept_interview": true or false}'
        )
        res = llm.call_json(
            ag["endpoint_obj"], sys_prompt, usr, schema_hint={"accept_interview": nudged},
            dry_run_context={"prompt_kind": "interview_offer", "nudged": nudged},
        )
        return bool(res.get("accept_interview", nudged))
