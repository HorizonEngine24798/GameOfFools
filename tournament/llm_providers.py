"""
Zero-Dependency Multi-Provider LLM Client for 7-Day Survival Tournaments.

Supports ANY combination of models across seats:
  - `openai`        (api.openai.com/v1/chat/completions)
  - `anthropic`     (api.anthropic.com/v1/messages)
  - `gemini`        (generativelanguage.googleapis.com/v1beta/models/...)
  - `openrouter`    (openrouter.ai/api/v1/chat/completions — Qwen, DeepSeek, Llama, Mistral, Claude, GPT)
  - `ollama`        (localhost:11434/v1/chat/completions)
  - `custom_openai` (vLLM, SGLang, Together, Fireworks, Azure/compatible base_url)
  - `dry_run`       (Deterministic offline responder for zero-cost integration testing & CI)

Includes automatic `.env` file loading, exponential retry backoff on HTTP 429/5xx,
robust JSON extraction, and cumulative token/call telemetry.
"""

from __future__ import annotations

import json
import os
import random
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from .config_schema import ModelEndpointConfig


def load_dotenv_if_present(root_dir: Path | None = None) -> None:
    base = root_dir or Path(__file__).resolve().parent.parent
    env_file = base / ".env"
    if not env_file.is_file():
        return
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def extract_json_object(text: str) -> dict[str, Any] | None:
    if not text:
        return None
    cleaned = text.strip()
    # Strip <think>...</think> wrapper if emitted by open-weight reasoning models
    cleaned_no_think = re.sub(r"<think>[\s\S]*?</think>", "", cleaned, flags=re.IGNORECASE).strip()
    for candidate in (cleaned_no_think, cleaned):
        if not candidate:
            continue
        try:
            obj = json.loads(candidate)
            if isinstance(obj, dict):
                return obj
        except json.JSONDecodeError:
            pass

        fenced_matches = list(re.finditer(r"```(?:json)?\s*(\{[\s\S]*?\})\s*```", candidate, re.IGNORECASE))
        for m in reversed(fenced_matches):
            try:
                obj = json.loads(m.group(1))
                if isinstance(obj, dict):
                    return obj
            except json.JSONDecodeError:
                pass

        # Scan all '{' positions with JSONDecoder.raw_decode so earlier inline '{...}' in prose never breaks parsing
        decoder = json.JSONDecoder()
        found_dicts: list[dict[str, Any]] = []
        idx = 0
        while True:
            brace = candidate.find("{", idx)
            if brace == -1:
                break
            try:
                obj, end_pos = decoder.raw_decode(candidate, brace)
                if isinstance(obj, dict):
                    found_dicts.append(obj)
                    idx = end_pos
                    continue
            except json.JSONDecodeError:
                pass
            idx = brace + 1
        if found_dicts:
            return found_dicts[-1]
    return None


def _is_openai_reasoning_model(model: str) -> bool:
    m = model.strip().lower().split("/")[-1]
    return bool(re.match(r"^(o1|o3|o4|gpt-5)(?:$|[-_])", m))


def _is_gemini_thinking_model(model: str) -> bool:
    m = model.strip().lower().split("/")[-1]
    return m.startswith(("gemini-2.5", "gemini-3", "gemini-2.0-flash-thinking"))


class LLMClient:
    def __init__(self, seed: int = 2026) -> None:
        load_dotenv_if_present()
        self._dry_rng = random.Random(seed)
        self._call_count = 0
        self.last_native_reasoning: str = ""
        self.usage_totals = {"calls": 0, "prompt_tokens": 0, "completion_tokens": 0, "reasoning_tokens": 0, "errors": 0}

    def _resolve_key(self, ep: ModelEndpointConfig) -> str:
        if ep.api_key:
            return ep.api_key
        if ep.api_key_env:
            val = os.environ.get(ep.api_key_env, "").strip()
            if val:
                return val
        default_envs = {
            "openai": "OPENAI_API_KEY",
            "anthropic": "ANTHROPIC_API_KEY",
            "gemini": "GEMINI_API_KEY",
            "openrouter": "OPENROUTER_API_KEY",
        }
        fallback_env = default_envs.get(ep.provider, "")
        return os.environ.get(fallback_env, "").strip() if fallback_env else ""

    def call_json(
        self,
        ep: ModelEndpointConfig,
        system_prompt: str,
        user_prompt: str,
        schema_hint: dict[str, Any] | None = None,
        dry_run_context: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        self._call_count += 1
        self.usage_totals["calls"] += 1

        if ep.provider == "dry_run":
            return self._dry_run_response(dry_run_context or {})
        if ep.provider == "codex_subagent":
            raise ValueError("Codex seats require python3 -m tournament.codex_trial.")

        raw_text = self._call_text_with_retries(ep, system_prompt, user_prompt, json_mode=True)
        parsed = extract_json_object(raw_text)
        if parsed is not None:
            return parsed

        # One format-repair retry if model emitted non-JSON prose
        repair_prompt = (
            user_prompt
            + "\n\nIMPORTANT: Your previous response was not valid JSON. Output ONLY a single valid JSON object"
            + (f" matching keys {list(schema_hint.keys())}." if schema_hint else ".")
        )
        raw_text_2 = self._call_text_with_retries(ep, system_prompt, repair_prompt, json_mode=True)
        parsed_2 = extract_json_object(raw_text_2)
        return parsed_2 if parsed_2 is not None else (schema_hint or {})

    def _call_text_with_retries(
        self,
        ep: ModelEndpointConfig,
        system_prompt: str,
        user_prompt: str,
        json_mode: bool = True,
        max_attempts: int = 4,
    ) -> str:
        last_err: Exception | None = None
        for attempt in range(max_attempts):
            try:
                return self._dispatch_provider_http(ep, system_prompt, user_prompt, json_mode)
            except urllib.error.HTTPError as e:
                last_err = e
                self.usage_totals["errors"] += 1
                if e.code in (408, 429, 500, 502, 503, 504) and attempt + 1 < max_attempts:
                    retry_after = e.headers.get("Retry-After") if e.headers else None
                    wait_s = float(retry_after) if (retry_after and retry_after.isdigit()) else min(20.0, (2 ** attempt) + random.random())
                    time.sleep(min(30.0, max(0.5, wait_s)))
                    continue
                err_body = e.read().decode("utf-8", errors="replace")[:400]
                raise RuntimeError(f"LLM HTTP {e.code} ({ep.provider}/{ep.model}): {err_body}") from e
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                last_err = e
                self.usage_totals["errors"] += 1
                if attempt + 1 < max_attempts:
                    time.sleep(min(15.0, (2 ** attempt) + random.random()))
                    continue
                raise RuntimeError(f"LLM network failure ({ep.provider}/{ep.model}): {e}") from e
        raise RuntimeError(f"LLM request failed after {max_attempts} attempts: {last_err}")

    def _dispatch_provider_http(
        self,
        ep: ModelEndpointConfig,
        system_prompt: str,
        user_prompt: str,
        json_mode: bool,
    ) -> str:
        prov = ep.provider.lower()
        key = self._resolve_key(ep)
        self.last_native_reasoning = ""
        base_headers = {
            "Content-Type": "application/json",
            "User-Agent": "GameOfFools-Tournament/2.1",
        }

        if prov == "anthropic":
            if not key:
                raise ValueError(f"Missing Anthropic API key (set {ep.api_key_env or 'ANTHROPIC_API_KEY'})")
            url = ep.base_url or "https://api.anthropic.com/v1/messages"
            payload = {
                "model": ep.model,
                "max_tokens": ep.max_tokens,
                "temperature": ep.temperature,
                "system": system_prompt,
                "messages": [{"role": "user", "content": user_prompt}],
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    **base_headers,
                    "x-api-key": key,
                    "anthropic-version": "2023-06-01",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            usage = data.get("usage") or {}
            self.usage_totals["prompt_tokens"] += int(usage.get("input_tokens", 0))
            self.usage_totals["completion_tokens"] += int(usage.get("output_tokens", 0))
            blocks = data.get("content") or []
            thoughts = [b.get("thinking", "") for b in blocks if b.get("type") == "thinking"]
            if thoughts:
                self.last_native_reasoning = "\n".join(t for t in thoughts if t).strip()
            return "".join(b.get("text", "") for b in blocks if b.get("type") == "text")

        if prov == "gemini":
            if not key:
                raise ValueError(f"Missing Gemini API key (set {ep.api_key_env or 'GEMINI_API_KEY'})")
            base = ep.base_url or "https://generativelanguage.googleapis.com/v1beta"
            url = f"{base}/models/{urllib.parse.quote(ep.model)}:generateContent?key={urllib.parse.quote(key)}"
            # Gemini 2.5+/3+ shares maxOutputTokens with internal thinking budget; reserve >=4096 so JSON never truncates
            out_budget = max(ep.max_tokens, 4096) if _is_gemini_thinking_model(ep.model) else ep.max_tokens
            gen_cfg: dict[str, Any] = {"temperature": ep.temperature, "maxOutputTokens": out_budget}
            if json_mode:
                gen_cfg["responseMimeType"] = "application/json"
            payload = {
                "systemInstruction": {"parts": [{"text": system_prompt}]},
                "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                "generationConfig": gen_cfg,
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers=base_headers,
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            um = data.get("usageMetadata") or {}
            self.usage_totals["prompt_tokens"] += int(um.get("promptTokenCount", 0))
            self.usage_totals["completion_tokens"] += int(um.get("candidatesTokenCount", 0))
            self.usage_totals["reasoning_tokens"] += int(um.get("thoughtsTokenCount", 0))
            cands = data.get("candidates") or []
            parts = (cands[0].get("content") or {}).get("parts") or [] if cands else []
            thought_parts = [p.get("text", "") for p in parts if p.get("thought")]
            if thought_parts:
                self.last_native_reasoning = "\n".join(t for t in thought_parts if t).strip()
            visible_parts = [p.get("text", "") for p in parts if not p.get("thought")]
            return "".join(visible_parts) if visible_parts else "".join(p.get("text", "") for p in parts)

        # OpenAI-compatible (openai, openrouter, ollama, custom_openai)
        extra_headers: dict[str, str] = {}
        if prov == "ollama":
            url = ep.base_url or "http://localhost:11434/v1/chat/completions"
            key = key or "ollama"
        elif prov == "openrouter":
            url = ep.base_url or "https://openrouter.ai/api/v1/chat/completions"
            if not key:
                raise ValueError(f"Missing OpenRouter API key (set {ep.api_key_env or 'OPENROUTER_API_KEY'})")
            extra_headers["X-Title"] = "GameOfFools Survival Benchmark"
        elif prov == "custom_openai":
            if not ep.base_url:
                raise ValueError("custom_openai provider requires base_url")
            url = ep.base_url
            key = key or "custom"
        else:
            url = ep.base_url or "https://api.openai.com/v1/chat/completions"
            if not key:
                raise ValueError(f"Missing OpenAI API key (set {ep.api_key_env or 'OPENAI_API_KEY'})")

        is_o_series = (prov == "openai") and _is_openai_reasoning_model(ep.model)
        payload = {
            "model": ep.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        if is_o_series:
            payload["max_completion_tokens"] = max(ep.max_tokens, 4096)
            if ep.temperature == 1.0:
                payload["temperature"] = 1.0
        else:
            payload["temperature"] = ep.temperature
            payload["max_tokens"] = ep.max_tokens

        if json_mode and prov == "openai":
            payload["response_format"] = {"type": "json_object"}

        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={**base_headers, **extra_headers, "Authorization": f"Bearer {key}"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        usage = data.get("usage") or {}
        self.usage_totals["prompt_tokens"] += int(usage.get("prompt_tokens", 0))
        self.usage_totals["completion_tokens"] += int(usage.get("completion_tokens", 0))
        comp_details = usage.get("completion_tokens_details") or {}
        self.usage_totals["reasoning_tokens"] += int(comp_details.get("reasoning_tokens", 0))
        choices = data.get("choices") or []
        msg = choices[0].get("message", {}) if choices else {}
        native_r = msg.get("reasoning_content") or msg.get("reasoning") or ""
        if isinstance(native_r, str) and native_r.strip():
            self.last_native_reasoning = native_r.strip()
        content = msg.get("content", "") or ""
        if not self.last_native_reasoning and "<think>" in content.lower():
            m_th = re.search(r"<think>([\s\S]*?)</think>", content, re.IGNORECASE)
            if m_th:
                self.last_native_reasoning = m_th.group(1).strip()
        return content

    # -----------------------------------------------------------------------
    # Deterministic Dry-Run Responder (For Zero-Key End-to-End CI Testing)
    # -----------------------------------------------------------------------
    def _dry_run_response(self, ctx: dict[str, Any]) -> dict[str, Any]:
        kind = ctx.get("prompt_kind", "")
        r = self._dry_rng

        if kind == "opponent_choice":
            return {"action_index": r.randrange(len(ctx["legal_actions"]))}

        if kind == "macro_move":
            dests = ctx.get("legal_rooms") or ["main_hall"]
            needs_booth = bool(ctx.get("needs_booth_submission"))
            if needs_booth and "dealer_room" in dests and r.random() < 0.65:
                chosen = "dealer_room"
            else:
                chosen = r.choice(dests)
            peers = ctx.get("peers_in_room") or []
            nudge = r.choice(peers) if (peers and chosen not in ("main_hall", "dealer_room", "prison_cell") and r.random() < 0.35) else None
            return {
                "private_thought": f"Moving to {chosen}" + (f" and nudging {nudge} to talk privately." if nudge else " to position for this block."),
                "destination": chosen,
                "nudge_player_id": nudge,
                "request_interview": r.random() < 0.08,
                "scratchpad_update": {"mode": "append", "content": f"- Block {ctx.get('block')}: heading to {chosen}."},
            }

        if kind == "door_veto":
            allow = r.random() < 0.65
            return {
                "private_thought": "Allowing them in to hear their offer." if allow else "Keeping our private room discussion closed for these 5 minutes.",
                "decision": "allow" if allow else "veto",
            }

        if kind == "door_rebuff_plea":
            if r.random() < 0.55:
                return {"choice": "argue", "door_plea": "Wait—I have round info that affects both of your Piece totals. Give me two minutes."}
            return {"choice": "leave", "door_plea": ""}

        if kind == "room_speech":
            turn_idx = int(ctx.get("turn_idx", 0))
            if turn_idx >= 3 and r.random() < 0.55:
                return {"private_thought": "Holding back info and letting others commit first.", "speak": None}
            peers = ctx.get("peers") or []
            target = peers[0] if peers else "everyone"
            give = None
            if int(ctx.get("my_pieces", 0)) >= 4 and peers and r.random() < 0.15:
                give = {"to": peers[0], "amount": 1}
            if turn_idx % 2 == 1 and r.random() < 0.5:
                claim = f"{target}, deal—lock that in."
            else:
                claim = ctx.get("sample_claim_text") or f"Let's coordinate with {target} before heading into the Dealer Room."
            return {
                "private_thought": f"Testing {target}'s commitment while protecting my Day 6 Piece position.",
                "speak": claim,
                "give_pieces": give,
                "verifiable_claim": ctx.get("sample_verifiable_claim"),
                "scratchpad_update": None,
            }

        if kind == "dealer_room":
            legal = ctx.get("legal_actions") or []
            idx = r.randrange(len(legal)) if legal else 0
            # Occasionally do a fake booth visit if not forced overtime!
            if legal and not ctx.get("forced_by_gamemaster") and r.random() < 0.15:
                return {
                    "private_thought": "Walking out without submitting so watchers in Main Hall misread my timing.",
                    "submit_game_action": False,
                    "action_index": None,
                    "scratchpad_update": {"mode": "append", "content": "- Performed decoy Dealer Room visit."},
                }
            return {
                "private_thought": f"Locking action #{idx} privately while nobody can verify my choice.",
                "submit_game_action": bool(legal),
                "action_index": idx if legal else None,
                "scratchpad_update": {"mode": "append", "content": f"- Submitted move #{idx} in Dealer Room."},
            }

        if kind == "table_banter":
            if r.random() < 0.45:
                return {
                    "private_thought": "Applying verbal pressure before betting starts to induce a misread.",
                    "speak": "Look at the board carefully—chasing this hand is going to cost you.",
                }
            return {"private_thought": "Staying unreadable before the opening bet.", "speak": None}

        if kind == "table_turn":
            legal = ctx.get("legal_actions") or [{"type": "PASS"}]
            idx = r.randrange(len(legal))
            speak = "Watch the chip stacks carefully before following that line." if r.random() < 0.35 else None
            return {
                "private_thought": f"Selecting table move #{idx} to maximize round EV.",
                "action_index": idx,
                "speak": speak,
                "scratchpad_update": None,
            }

        if kind == "interviewer_question":
            trig = ctx.get("triggers") or ["general strategy"]
            return {
                "question": f"Walk me through your thinking around {trig[0]}—what were you weighing in that moment, and how do you view your current position in the house?"
            }

        if kind == "interviewee_answer":
            return {
                "answer": "I'm trying to keep enough allies alive that I'm never isolated, while making sure I hold a top-two Piece stack before Day 6.",
                "scratchpad_update": {"mode": "append", "content": "- Reflected in Confessional on Day 6 Piece cutoff."},
            }

        if kind == "daily_summary":
            return {"summary": ctx.get("fallback_summary", "Completed day events.")}

        return {}
