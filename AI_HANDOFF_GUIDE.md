# AI System Handoff & Autonomous Tournament Execution Guide

This repository contains **two complete, zero-dependency systems** sharing the same deterministic strategy game engines:
1. **Human & LAN Play Platform (`server.py`, `app/`)**: 45 browser playable survival games with casino card tables, physical Memory Maze collisions, and Wi-Fi LAN multiplayer.
2. **7-Day Autonomous Multi-LLM Survival Benchmark (`run_tournament.py`, `tournament/`)**: Full *Devil's Plan* 7-day social & strategic simulation where **LLM agents play every game move themselves**, navigate rooms in 5-minute blocks, exercise single-person door vetoes (with 30-second doorway arguments), physically visit the 1-person `Dealer Room`, trade Pieces, maintain unlimited self-authored scratchpads, and undergo guided Confessional interviews.

---

## 1. Environment & Zero-Dependency Requirements

- **Required**: Python **3.10+** (uses **only** Python standard library — **zero `pip install` needed**).
- **Optional**: Node.js **18+** on `PATH`.
  - If `node` is detected on `PATH`, `tournament/engine_adapter.py` automatically spawns `tournament/js_bridge.mjs` to expose **35 curated, priority-ranked AI-eligible game engines** in `app/src/games/*.js` (strictly air-gapped from `app/src/ai/bots/*.js` human-only solvers, and excluding pure memory/math performance games such as *Memory Maze*, *Same Picture / Number Hunt*, *Hexagon*, *Gyul! Hap!*, *Mystery Sign*, *Equation Hi-Lo*, *Formula Game*, *Chain/Expression Auction*, and *Open, Pass*, while keeping low-ply perfect-information strategy games like *Twelve Chess* as deprioritized fallbacks).
  - If `node` is **not** installed, `engine_adapter.py` automatically falls back to `tournament/py_engines.py` (10 pure-Python high-deception survival & 1v1 engines), so `python run_tournament.py` runs out-of-the-box anywhere.

### Setting API Keys

Use environment variables in your shell. Keep any values in a local file outside the published results.
Set environment variables directly or create a `.env` file in the repository root (auto-loaded by `tournament/llm_providers.py`, gitignored):
```bash
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
GEMINI_API_KEY=AIza...
OPENROUTER_API_KEY=sk-or-...
```
*(Local `ollama` at `http://localhost:11434/v1/chat/completions` and `custom_openai` vLLM/SGLang endpoints are also supported out of the box.)*

---

## 2. Running 7-Day Multi-LLM Benchmarks

### A. Zero-Cost Sanity / Smoke Check (No API Keys Needed)
Verify the entire 7-day pipeline, checkpointing, and LaTeX/JSON analysis in ~2 seconds:
```bash
python run_tournament.py --dry-run --ruleset devils_plan_s1 --players 6
```

### B. Primary Experiment: *Devil's Plan Season 1* Ruleset (Testing Emergent "ORBIT" Welfare Alliances)
- **Elimination**: Players die **only** when their Piece count drops to `0` (plus end-of-Day-6 cutoff to the Top 2 Piece-holders for the Day 7 Best-of-3 Finale).
- **Prison**: Lowest 2 Piece-holders spend each night locked in `prison_cell`, isolated from `Living Quarters`.
```bash
python run_tournament.py --config tournament/configs/devils_plan_s1_mixed.json
```

### C. Comparison Ablation: *Guaranteed Daily Kill* Ruleset
- **Elimination**: Guarantees **1 permanent death every day** via a 1v1 Death Match between the bottom Main Match finishers; Pieces serve purely for gameplay leverage, Death Match exemption shields (2 Pieces), and bargaining.
```bash
python run_tournament.py --config tournament/configs/guaranteed_kill_mixed.json
```

### D. Homogeneous Clone Experiment (Pure Situational Divergence)
Pits 8 identical instances of the same model with **zero assigned personality** (`Player 1` .. `Player 8`) to test how early Piece inequality & Prison exile cause identical weights to diverge into protectors vs. backstabbers:
```bash
python run_tournament.py --config tournament/configs/homogeneous_clones.json
```

### E. Crash / Network-Drop Recovery (`--resume`)
Every phase writes an atomic `checkpoint.json` and flushes `events.jsonl`. If a machine reboots or rate-limits mid-week, resume from the exact phase without losing progress:
```bash
python run_tournament.py --resume experiments/<run_directory_name>
```

### F. Re-Running Quantitative Analysis & Generating LaTeX Tables
```bash
python run_tournament.py --analyze experiments/<run_directory_name>
```

---

## 3. Customizing Any Model Combination

Create or edit any JSON file following `tournament/configs/devils_plan_s1_mixed.json`:
- **`ruleset`**: `"devils_plan_s1"` or `"guaranteed_kill"`
- **`seats`**: 4 to 16 seats. Each seat specifies:
  - `provider`: `"openai"` | `"anthropic"` | `"gemini"` | `"openrouter"` | `"ollama"` | `"custom_openai"` | `"dry_run"`
  - `model`: exact model string (e.g. `"gpt-4o"`, `"o3-mini"`, `"claude-3-7-sonnet-latest"`, `"gemini-2.5-pro"`, `"qwen/qwen-2.5-72b-instruct"`, `"deepseek/deepseek-chat"`, `"llama3.3:70b"`)
  - `api_key_env`: name of environment variable holding the key (or `base_url` for `ollama` / `custom_openai` vLLM servers)
- **`interviewer_endpoint`**: Endpoint for the **Confessional Interviewer LLM** (the *only* LLM with a role persona—strictly neutral qualitative interviewer triggered hourly on behavioral events, post-match, on voluntary agent request, and upon elimination).
- **`timing`**:
  - `block_minutes`: `5`
  - `room_turn_budget`: `10` shared utterances per room per 5-minute block
  - `pre_match_minutes`, `between_rounds_minutes`, `post_match_minutes`, `night_morning_minutes`: `30` (`6 × 5-min blocks` each)
  - `interviewer_nudge_interval_minutes`: `60` (every 12 blocks)

---

## 4. Output Artifacts Per Run (`experiments/<run_id>/`)

| File | Contents |
| :--- | :--- |
| `config.json` | Frozen snapshot of exact models, seed, timing, and ruleset. |
| `events.jsonl` | Complete chronological stream of room moves, plain-view nudges, single-person door vetoes, 30s doorway pleas, unforced room/table speech, private Piece transfers, physical `dealer_room` visits (including decoy visits & Gamemaster overtime drags), game actions, Morning Piece Boards, eliminations, and Confessional Q&As. |
| `checkpoint.json` | Latest atomic resumable state, including every agent's verbatim unlimited self-authored `scratchpad` and daily personal experience digests. |
| `summary.json` | Final standings, champion, elimination reasons, and cumulative LLM token usage. |
| `analysis_report.json` | Verifier-grounded metrics: Factual Deception Rate (`FDR`), ORBIT Welfare Redistribution Ratio, Daily Morning Piece Gini, Private-Room Speech Share, Door Vetoes, Decoy Dealer Room Visits, and Caught Factual Lies. |
| `paper_table.tex` | Publication-ready LaTeX `booktabs` table summarizing per-seat outcomes and behavioral metrics. |

---

## 5. Visual Inspection UI

To inspect completed or in-progress runs visually in a browser (Scratchpads side-by-side with Confessional Interviews, Morning Piece Gini, and Room/Door streams):
```bash
python server.py 8765
```
Open `http://localhost:8765/app/review/#tournaments` for local runs. The **Replays** tab loads published evidence and the **Raw files** tab imports journals.
