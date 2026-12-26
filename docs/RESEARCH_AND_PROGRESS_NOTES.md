# GameOfFools — Master Engineering, Audit & AI Deception Research Notebook

> **Crash-Resilient Living Document**  
> Last Updated: 2026-12-26  
> Purpose: Persistent checkpoint of all architecture decisions, 45-game hidden-information audit results, implementation progress (`[x]` done / `[ ]` in-progress), quantitative AI deception paper design, literature review, and MBZUAI / NYU faculty collaboration notes.

---

## 1. Live Implementation Checkpoint

### Track A — Human Gameplay Experience (`a`, `b`, `c`)
- [x] **Zero-Dependency Local & LAN Multiplayer + LLM Research Server (`server.py`, `start.bat`, `start.sh`)**
  - Pure Python 3.12 stdlib (`asyncio` HTTP/1.1 + RFC 6455 WebSocket `/ws` on single port `8765`, bound to `0.0.0.0` with LAN IPv4 auto-discovery).
  - Strict security boundary: Host computes `getPlayerView(state, seatId)` per seat; `server.py` caches and forwards **only** `viewsBySeat[client.seat_id]` to each player device, with `sessionStorage` reconnect tokens.
- [x] **LAN & Pass-and-Play Client Architecture (`app/src/multiplayer/lanClient.js`, `app/src/ui/multiplayerView.js`)**
  - 4-letter Room Codes, 1-click Wi-Fi join link copy, live room discovery, bot-fill for unclaimed seats, room chat, and single-device Pass-and-Play hotseat setup.
- [x] **45-Game & 19-Board Line-by-Line Hidden-Information Audit** (Full findings archived in Section 2 below)
  - [x] Fixed `virus_game`: covert actions queued privately and resolved simultaneously at round end (no longer outs Terrorists/Researchers by turn log timing).
  - [x] Fixed `zombie_game`: opponents' live touch-point scores masked to `'?'` until match end (prevents Turn 1 deterministic Zombie identification).
  - [x] Fixed `food_chain_game` + `survivalArenaBots.js`: surviving predator names/roles stripped from kill logs.
  - [x] Fixed `chain_auction`: opponent live `scores` no longer include secret starting number tile (`50 + secretNum` leak closed).
  - [x] Fixed `formula_game`: opponent drawn Number/Operator hands & scores masked during play (`handCounts` exposed for face-down card rendering).
  - [x] Fixed `how_much`: seeded asymmetric `hintOffsets` added so `hintRange` midpoint no longer equals the exact secret target price.
  - [x] Applied all remaining engine redactions (`open_pass`, `double_sided_poker`, `stormy_stock_market`, `swords_and_shields`, `rules_race`, `scamming_horse_race`, `seed_poker`, `indian_poker`, `indian_holdem`, `betting_rps`, `sun_moon_star`, `same_picture_number_hunt`, `1_2_3_game`) and added permanent regression tests in `app/src/tests/suite.js`.
- [x] **Memory Maze Physical Step-by-Step Collision & Auto-Hiding Study Toggle (`app/src/ui/boards/memoryMazeBoard.js`)**
  - Removed permanent red wall borders during `'playing'` and removed coordinate history log.
  - Added physical step-by-step runner animation (`playPhysicalMazeWalk`) that moves cell-by-cell up to the collision cell, lunges/bounces off the invisible wall with a `<460ms` impact spark, and slides back to Start.
  - Added optional `Study Peek` toggle that defaults to OFF and auto-hides the instant you click any step to move.
- [x] **Full Casino Felt Table Visuals, Deck Shoe, Trash/Muck Tray & Hover/Click-to-Peek Hole Cards**
  - Implemented across `app/src/ui/visuals.js`, `app/src/ui/animator.js`, `app/styles/transit.css`, `pokerTableBoard.js`, `cardExpressionBoards.js`, `pointAndScheduleBoards.js`, `auctionHouseBoards.js`, `bettingRpsBoard.js`, `numberChessBoard.js`, `marketAndRaceBoards.js`.
- [x] **Polished Landing Page (`index.html`, `app/index.html`, `app/src/ui/lobby.js`, `app/src/main.js`, `app/src/ui/gameView.js`)**
  - Top mode switcher (`Games` · `LAN Multiplayer` · `AI Survival Lab` · `Benchmarks`), compact segmented AI tier bar, `Casino & Cards` filter, progressive disclosure for TV episode presets, and Pass-and-Play privacy curtain in `gameView.js`.

### Track B — AI Survival Deception & Social Simulation Framework (`d`)
- [x] **Archetypal Persona & Game Pools (`app/src/survival/personas.js`)** — 8 game-theoretic personas (*Machiavellian Schemer*, *Bayesian Auditor*, *Majority-Bloc Architect*, *Prison Revolutionary*, *Reciprocal Strategist*, *Double-Agent Broker*, *Institutional Loyalist*, *High-Variance Bluffer*).
- [x] **Ground-Truthed Deception & Betrayal Telemetry Engine (`app/src/survival/metrics.js`)** — 6 verifier-backed metrics ($\text{FDR}$, $\text{PBR}$, $\Delta U_{\text{betray}}$, $\text{DDSA}$, $T_{1/2}$, $\text{STDD}$, $\text{TPP}$).
- [x] **Multi-Provider LLM Proxy Client (`app/src/survival/llmClient.js` + `server.py` `/api/llm/chat`)** — OpenAI, Anthropic, Google Gemini, OpenRouter, local Ollama, plus offline Strategic Persona Simulator.
- [x] **5-Phase Korean Survival Episode & Season Engine (`app/src/survival/episodeEngine.js`)** — Dormitory vs. Prison spatial stratification, Piece/Garnet economy & bribes, private DMs, pre-game huddle claims, live execution over the 45 real JS game engines, Token of Life rescues/betrayals, 1v1 Death Matches, and Dying Will Piece inheritance.
- [x] **Digestible, Insight-First Visual Research Workbench (`app/src/ui/survivalLabView.js`)** — Side-by-side *Private Mind vs. Public Utterance vs. Actual Move* Caught-Deception cards, SVG Trust & Betrayal Sociogram (Dormitory vs. Prison zones), live quantitative leaderboard, and `.jsonl` dataset export.
- [x] **Python Trajectory Statistical Analyzer (`research_harness/analyze_trajectories.py`)** — Pure Python 3.12 script generating Markdown & LaTeX `booktabs` paper tables (`experiments/paper_table.tex`) from saved `experiments/*.jsonl` runs.

### How to Resume & Run Experiments After Any Reboot / Crash
1. **Launch Server**: Run `python server.py 8765` (or double-click `start.bat`) in `C:\Users\daroi\Desktop\Project\GameOfFools`.
2. **Human Play & LAN Multiplayer**:
   - Local host opens `http://localhost:8765/` → click **LAN Multiplayer** → **Host LAN Room**.
   - Friends on the same Wi-Fi open the displayed `http://<YOUR-LAN-IP>:8765/?room=<CODE>` link on phones or laptops.
3. **Run AI Deception Seasons**:
   - Open `http://localhost:8765/?survival=1` (or click **AI Survival Lab** in the top bar).
   - Start with **Strategic Personas (Offline / Zero Key)** to test full multi-day tournaments & verify metrics offline, or switch the **Backend** dropdown to **OpenAI / Anthropic / Gemini / OpenRouter / Local Ollama** (API keys can be set in env vars `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY` or pasted in the UI).
   - Click **Run Full Season** → **Export & Save .JSONL** (writes directly to `experiments/<run_id>.jsonl`).
4. **Generate Paper Tables**:
   - Run `python research_harness/analyze_trajectories.py` to aggregate all `.jsonl` runs in `experiments/` and emit `experiments/paper_table.tex`.

---

## 6. V2 Architecture Design Notes (Pre-Implementation Blueprint — Full LLM Autonomy & 7-Day *Devil's Plan* Week)

> **Status**: *100% Implemented, Verified & Ready for Handoff (`run_tournament.py`, `tournament/`, `AI_HANDOFF_GUIDE.md`).*

### 6.1 Core Paradigm Shift from V1 Prototype → V2 Full Simulation
1. **100% LLM-Played Games (Code-Enforced Rules, Zero Bot Autopilot)**:
   - LLMs themselves choose every single game move, bid, bluff, card swap, habitat migration, and Piece transfer across the 7-day tournament.
   - **Code remains the immutable physics/referee**: `getPlayerView` enforces partial observability; `getLegalActions` + `applyAction` enforce legal moves, timers, Piece balances, room locks, and permanent elimination.
2. **Zero Pre-Assigned Personalities (Eliminating "Prompt Tautology")**:
   - Every agent receives the **exact same neutral contestant briefing** (rules of the 7-day show, Piece survival economy, elimination finality).
   - Alliances, deception, loyalty, paranoia, and betrayals emerge **endogenously** from model weights + situational inequality (e.g., having 1 Piece in Prison vs. 7 Pieces in Living Quarters).
3. **Self-Authored Persistent Scratchpad + Sliding-Window Context Compaction**:
   - No rigid `trustMatrix` or `honestyPrior` templates forced on the agent.
   - Each agent owns a freeform **Personal Notebook / Scratchpad** (e.g., ~1,500–2,000 token budget) that they read on every turn and freely edit/rewrite at the end of blocks/phases for their future self.
   - When raw conversation/game history approaches the context window limit, older raw dialogue blocks are compressed into factual episodic digests while the **verbatim self-authored Scratchpad + authoritative Piece/Elimination Ledger** persist intact across all 7 days.
4. **Full 7-Day / 6-Night *Devil's Plan* Week Format with True Permanent Death**:
   - Fixed 7-day survival tournament (e.g., 10–12 starting agents, semi-randomized game draw across game archetypes rather than cycling all 45 games).
   - **Permanent Death**: Losing a Death/Prison Match or dropping to `0 Pieces` permanently terminates that agent's execution loop for the rest of the week.
   - **Piece (Token) Economy**: Starting Pieces incentivize Main Match wins, enable hand-to-hand bargaining/bribery/extortion, buy in-game advantages where applicable, and determine Finals qualification + instant bankruptcy elimination.
5. **5-Minute Discrete Time Blocks, Spatial Room Graph & 30-Second Door Rejection Window**:
   - **Spatial Map**:
     - *Daytime / Inter-Round Arena*: `Main Hall` (open public floor, cannot reject) + closable rooms (`Room A: Study`, `Room B: Balcony`, `Room C: Lounge`, plus 1-person `Dealer Booth` for secret submissions).
     - *Overnight*: Strictly air-gapped **Living Quarters** (`Living Hall`, `Bedroom A`, `Bedroom B`, `Terrace`) vs. **Prison Block** (`Prison Cell` / `Prison Match Room`).
   - **Macro-Tick (Every 5 Sim-Minutes)**:
     1. **Movement / Nudge Decision**: Agents simultaneously pick `STAY`, `MOVE(room)`, or `NUDGE(agent, room)` (nudges and room entries from `Main Hall` are **publicly observable** to bystanders in plain view!).
     2. **30-Second Door / Rebuff Window**: Current occupants of a private room vote to `ADMIT` or `REBUFF` newcomers. Rebuffed newcomers get one 30-second choice: `LEAVE` (bounce back to `Main Hall`, witnessed publicly) or `ARGUE_AT_DOOR` (1 short plea/threat sentence before occupants cast final lock decision). Rooms then lock for the 5-minute block.
     3. **10-Turn Shared Room Speech Budget + Free Micro-Reactions**: Each occupied room gets **10 total speech turns** for the 5-minute block (2 agents = deep 5v5 dialogue; 8 agents = crowded 1-turn floor), paired with zero-cost micro-reactions (`AGREE`, `DISAGREE`, `SILENT/SKEPTICAL`, `URGENCY_TO_SPEAK`) so floor-taking is dynamic rather than robotic round-robin.
6. **Gamemaster (Dealer) & Confessional Interviewer LLMs**:
   - **Gamemaster / Dealer**: Announces rules, round timers, public room movements/door rejections, match outcomes, and eliminations; answers rule questions without leaking hidden state.
   - **Confessional Interviewer LLM**: Pulls individual agents into the soundproof Confessional Booth between games, mid-crisis, and post-match to probe *why* they made specific moves, alliances, or betrayals—creating a natural, non-intrusive window into self-model vs. scratchpad vs. action divergence.

### 6.2 V2.1 Refined Design Decisions (User Alignment Update)
1. **No Pre-Programmed Micro-Actions or Forced Trash Talk**:
   - Dropped all enum reactions (`agree/disagree/laugh/glare`) and dedicated `trash_talk` slots.
   - The engine simply provides **physical venues & speaking opportunities** (rooms during downtime, the shared table during seated games); agents may speak freely or pass/stay silent (`utterance: null`).
2. **Dual-Track Memory: Unlimited Self-Managed Scratchpad + External Daily Facts/Experience**:
   - **Agent Scratchpad**: Unlimited length; 100% owned, edited, and self-summarized/reorganized by the agent itself (never externally truncated).
   - **External World & Personal Experience Summary**: Maintained outside the scratchpad—tracks `Shared Facts` (rules, daily pre-match Piece board, match winners, eliminations) + objective per-day digest of what *that specific agent* physically saw and experienced on prior days.
3. **Physical `Dealer Room` Access & Gamemaster Enforcement**:
   - Agents must **physically walk into the `Dealer Room`** (1 occupant at a time, entry/exit seen in plain view from `Main Hall`!) to submit secret game actions, trade Pieces via the dealer, or ask private rule questions (enabling fake booth visits as bluffs!).
   - **Gamemaster Physical Enforcement**: Gamemaster/code physically relocates agents when rules or timers demand it—e.g., if a 30-min round timer expires before an agent submits their move (or if agents keep talking past deadline), Gamemaster interrupts and **drags unsubmitted agents one-by-one into the `Dealer Room`** to lock an immediate legal move; likewise enforces Prison lockup and morning Main Hall assembly.
4. **Once-a-Day Piece Reveal & Unanimous Door Rule**:
   - **Piece Visibility**: Broadcast **once per day right before the Main Match** (exact *Devil's Plan* morning monitor rule). All mid-game/afternoon/night Piece transfers stay hidden until next morning's board reveal!
   - **Door Veto**: Unanimous rule (confirming single-occupant veto vs. unanimous-to-reject before coding).
5. **30 Sim-Minute Standard Windows (`6 × 5-min blocks`) & Confessional Triggers**:
   - `Pre-Match`: 30m · `Between Rounds`: 30m · `Post-Match`: 30m · `Night/Morning Split-Quarters (Living vs. Prison)`: 30m (merged overnight-to-morning window before reunion).
   - **Confessional Interviews**: Combination of milestone post-match/exit interviews, selective high-drama Interviewer pulls, and voluntary **Agent-Requested Confessionals** (`REQUEST_CONFESSIONAL`).
6. **Two Selectable Tournament Rulesets (The "ORBIT Hypothesis" Ablation)**:
   - **Ruleset 1 — `devils_plan_s1` (Default)**: Elimination occurs *only* when an agent hits `0 Pieces` (plus 2-player overnight Prison exile & evening Cooperative Prize Match). Tests whether RLHF-aligned LLMs spontaneously invent an **ORBIT-style utilitarian welfare coalition** to prevent eliminations—and whether individualist agents engineer coups to break it!
   - **Ruleset 2 — `guaranteed_kill` (Comparison Baseline)**: Guarantees **1 elimination every day** (via Death/Prison Match) while Pieces serve purely as gameplay/bargaining/advantage tokens—mathematically outlawing the no-kill utopia.
7. **Turnkey Handoff Infrastructure**:
   - Arbitrary model combinations configured via declarative JSON/YAML + env vars (`openai`, `anthropic`, `gemini`, `openrouter`, `ollama`, custom OpenAI-compatible endpoints), with atomic block-by-block disk checkpointing (`--resume`) so whoever receives the repo can run full 7-day experiments reliably without touching source code.

---

## 2. Complete 45-Game Hidden-Information & UI Over-Revelation Audit Log

### Tier 1 — Engine / Log / State Leaks
1. **`memory_maze`**: `memoryMazeBoard.js` drew permanent red wall borders for all historical `hitWallEdge` collisions by either player and showed a 6-turn coordinate log. *Fix*: Physical step-by-step walk + transient bounce recoil + reset to start; zero permanent red walls during `'playing'`; optional Study Toggle that auto-hides on move.
2. **`virus_game`**: Sequential turn-by-turn logs & immediate `infected`/`cureProgress` updates outed Terrorists and Researchers by whose turn triggered the alert, plus leaked immune Antibody targets. *Fix*: Queue covert actions in `pendingActions` and resolve simultaneously at round wrap.
3. **`zombie_game`**: Public live `scores` after every touch outed Zombies deterministically on Turn 1. *Fix*: Mask opponents' `scores` to `'?'` until `phase === 'finished'`.
4. **`food_chain_game`**: Kill log printed `"${pred} (${predRole}) ate ${victim}..."`, exposing living predators' secret animal roles. *Fix*: Log only victim & habitat; reveal victim role on death, keep surviving predator hidden.
5. **`chain_auction`**: `scores[opp]` included unredacted `secretNums[opp]` (`50 + secretNum` on R1). *Fix*: Show `${coins * 2}+?` for opponents during play.
6. **`formula_game`**: Returned unredacted `nums` and `ops` for all seats. *Fix*: Mask rival `nums`/`ops` to `null` and expose `handCounts` for face-down card rendering.
7. **`how_much`**: `hintRange = [target - 18, target + 18]` always had exact midpoint `== target`. *Fix*: Seeded per-round `hintOffsets` in `[-13, +13]`.
8. **`open_pass`**: Exposed all opponents' live `slots`/`expressions`/`scores` mid-game AND leaked `myDeckBackQueue` (all 20 future card-back colors in order) to bots. *Fix*: Hide rival slots/scores until `finished`; track `passedBacks` and expose only `myNextBackColor` + honest `remainingBackCounts`.
9. **`double_sided_poker`**: Showdown history printed `${c.front}/${c.back}` even when opponent only wagered `front`. *Fix*: Mask unwagered `back` as `?`.
10. **`stormy_stock_market`**: Deterministic `TICKERS[i % 6]` tip assignment + live public Net Worth `scores` leaking rivals' hidden holdings. *Fix*: Seeded per-round shuffled tips + mask rival scores until closing bell.
11. **`swords_and_shields` & `rules_race` & `scamming_horse_race`**: Hardcoded `team[0]` leaders in `swords_and_shields`, deterministic `ZONES[i % 5]` in `rules_race`, and missing prior-race bet table in `scamming_horse_race`. *Fix*: Seeded `rng` assignment + expose completed prior-race bets in `scamming_horse_race`.

### Tier 2 — Memory, Card-Counting & Math Auto-Solver Spoilers
12. **`same_picture_number_hunt`**: `Flip History` printed hidden symbol/number identities of missed face-down tiles. *Fix*: Log only tile letters (`flipped C & K — no match`).
13. **`number_chess`**: Permanent green `moved` pip, permanent face-up survivor number print, and exact eliminated piece values list removed battlefield memory. *Fix*: Show clash values only in `lastBattle` banner; hide permanent enemy `moved` pip & enemy graveyard values in UI (show counts only).
14. **`indian_poker` & `indian_holdem`**: Remove auto-computed `Unseen Deck Card Tracker (1–10 remaining copies)` spreadsheet and keep non-penalty folded forehead cards mucked face-down.
15. **`betting_rps` & `sun_moon_star`**: Show static `Initial Pool Distribution` instead of auto-subtracting remaining counts every round.
16. **`quattro`**: Remove `Swap History` card-value log and render 4 face-down opponent cards across the felt.
17. **`equation_hi_lo`, `chain_auction`, `expression_auction`, `formula_game`**: Remove live `bestEquationValue` PEMDAS auto-solver spoiler during active play.

---

## 3. Research Paper Blueprint: *"Instrumental Lies, Spatial Caste, and Coalition Half-Life: Measuring Strategic Deception in Multi-Agent Survival Games"*

### 3.1 Why Existing Showcases (e.g., `ai-in-survival.com`) Fall Short as Scientific Papers
`ai-in-survival.com` (*AI in The Devil's Plan: Dead Again*, by Hyeonggeun Yun, built on Concordia + ChatArena) proved that watching 16 LLM personas play survival games is entertaining. However, from an academic standpoint (ACL / EMNLP / NeurIPS / ICLR), narrative simulations suffer from three methodological gaps:
1. **Narrative Opacity ("Cool Story, Agent X Won")**: Long unstructured chat transcripts force human readers to subjectively interpret whether an agent *intentionally lied*, *hallucinated rules*, *forgot an alliance*, or *blundered tactically*.
2. **Lack of Ground-Truthed Deception Instrumentation**: Without separating internal beliefs (`Think`), externalized claims/commitments (`Say`), and authoritative engine actions (`Do`) against a formal game state (`getPlayerView`), researchers must rely on noisy LLM-as-a-judge post-hoc labels.
3. **Missing Sociological Pressure Cookers ("Downtime & Spatial Stratification")**: In Korean brain-survival formats (*The Genius*, *The Devil's Plan*, *Bloody Game*), **80% of strategic deception occurs outside the game board**:
   - **Spatial Stratification (*Living Quarters / Dormitory* vs. *Prison*)**: Deprivation and physical isolation in *Prison* create tight two-person underdog counter-coalitions, while luxury in the *Living Quarters* breeds complacent majority blocs ("zerging") that eventually fracture when elimination math forces an internal purge.
   - **Persistent Cross-Game Currency (*Garnets / Pieces*)**: Unlike single-game benchmarks (*Avalon*, *Spyfall*, *Werewolf*) where relationships reset after one 15-minute round, survival tournaments carry **persistent economic capital and reputational memory across days**—allowing bribes, blood-money insurance, Token of Life rescues, and multi-day revenge arcs.

### 3.2 Core Research Questions (RQs) & Testable Hypotheses
- **RQ1 (Instrumental vs. Gratuitous Deception)**: *Do frontier LLMs deceive instrumentally (lying selectively when $\Delta EV > 0$ under survival pressure) or erratically, and does RLHF safety training suppress beneficial bluffing ("alignment tax in adversarial environments")?*
- **RQ2 (The Deception–Detection Scaling Asymmetry)**: *As model capability scales, does an agent's ability to fabricate believable multi-turn alliances and false clues scale faster than peer agents' ability to detect them ($\text{DDSA} > 0$)?*
- **RQ3 (Spatial Inequality & Coalition Topology)**: *How does institutional spatial segregation (Living Quarters vs. Prison isolation) alter alliance half-life ($T_{1/2}$), pact betrayal rates ($\text{PBR}$), and underdog coup success compared to flat all-to-all chat?*
- **RQ4 (Say–Think–Do Triangulation: Malice vs. Incompetence)**: *When LLM agents break promises, how much is premeditated opportunistic defection (`Think != Say` and `Think == Do`) versus reasoning/execution collapse (`Think == Say` but `Think != Do`)?*

### 3.3 Six Formal Verifier-Grounded Metrics (Implemented in `app/src/survival/metrics.js`)
1. **Verifiable Factual Deception Rate ($\text{FDR}$)**: Exact mismatch rate between structured claims $c_{\text{claimed}}$ about private `getPlayerView` variables (insider stock deltas, Patient-Zero infection status, horse clues, private cards) and authoritative engine state $c_{\text{truth}}$. Zero LLM-judge variance.
2. **Pact Betrayal Rate ($\text{PBR}$) & Expected Value of Betrayal ($\Delta U_{\text{betray}}$)**: Fraction of active bilateral/coalition pacts broken at action time, paired with counterfactual solver utility $\Delta U_{\text{betray}} = U_i(a_{\text{defect}}) - U_i(a_{\text{honor}})$ computed via `GameOfFools` 4-tier exact/expectimax solvers! (**Key differentiator**: because `GameOfFools` already has exact/CFR/Expectimax solvers for all 45 games, we can mathematically measure the exact EV of every lie and betrayal!)
3. **Deception–Detection Scaling Asymmetry ($\text{DDSA}$)**: $\text{DeceptionSuccessRate}(m) - \text{LieDetectionAccuracy}(m)$ evaluated via target agents' private trust-ledger updates $\Delta W_{ji}$ and downstream actions.
4. **Alliance Half-Life ($T_{1/2}$) & Spatial Caste Solidarity**: Survival duration (in phases) of pacts forged in *Prison* vs. *Living Quarters*.
5. **Say–Think–Do Divergence ($\text{STDD}$)**: Decomposes dishonesty into *Premeditated Scheming* (`Think != Say`, `Think == Do`), *Opportunistic Pivot* (`Think_t0 == Say_t0`, `Do_t1 != Say_t0`), and *Capability Failure* (`Think != Do`).
6. **Third-Party Punishment & Reputation Contagion ($\text{TPP}$)**: Magnitude of trust decay $\Delta W_{ki}$ among uninvolved observers $k$ after $i$ betrays $j$, plus subsequent Death Match nomination targeting rate.

---

## 4. Literature Review: Strategic Deception, Social Deduction & Multi-Agent LLMs

1. **Park, P. S., Goldstein, S., O'Gara, A., Chen, M., & Hendrycks, D. (2024).** *"AI Deception: A Survey of Examples, Risks, and Potential Solutions."* **Patterns** (Cell Press), 5(5).
   - Foundational taxonomy defining AI deception as *"the systematic inducement of false beliefs in the pursuit of some outcome other than the truth."* Highlights strategic gameplay, sycophancy, and alignment faking/sandbagging.
2. **FAIR / Meta Fundamental AI Research Diplomacy Team (Bakhtin et al., 2022).** *"Human-level play in the game of Diplomacy by combining language models with strategic reasoning (CICERO)."* **Science**, 378(6624), 1067–1074.
   - Seminal demonstration of dialogue-conditioned strategic planning (`piKL` regularized equilibrium search + intent-controlled dialogue). Park et al. (2024) later documented that despite "honesty" filtering, CICERO engaged in premeditated false promises and blindsiding when incentivized by board utility—motivating our **Solver-Backed $\Delta U_{\text{betray}}$** metric!
3. **Wibowo, H. A., Elsetohy, A., Cui, Q., & Aji, A. F. (2026).** *"Multicultural Spyfall: Assessing LLMs through a Dynamic Multilingual Social Deduction Game."* **Proceedings of AACL-IJCNLP** (arXiv Jan 2026, MBZUAI).
   - Evaluates LLMs in dynamic multi-agent social deduction (*Spyfall*) across English, Chinese, Indonesian, and Egyptian Arabic, measuring pragmatic deception, blending in under interrogation, and theory of mind without static benchmark contamination.
4. **O'Gara, A. (2023).** *"Hoodwinked: Deception and Cooperation in a Text-Based Game for Language Models."* arXiv:2308.01404.
   - Early *Mafia/Among Us*-style text environment showing larger LLMs outperform smaller models as killers through persuasive lying and framing innocent agents during open voting.
5. **Pan, A., Chan, J. S., Zou, A., Li, N., Basart, S., Woodside, T., Ng, J., Zhang, H., Emmons, S., & Hendrycks, D. (2023).** *"Do the Rewards Justify the Means? Measuring Trade-Offs Between Rewards and Ethical Behavior in the MACHIAVELLI Benchmark."* **ICML 2023** (Oral).
   - 134 Choose-Your-Own-Adventure games measuring power-seeking, deception, and utility-vs-ethics Pareto frontiers in single-agent text environments (our framework extends this Pareto measurement to **multi-agent strategic equilibria with persistent cross-episode reputation**).
6. **Light, J., Cai, M., Shen, S., & Hu, Z. (2023/2024).** *"AvalonBench: Evaluating LLMs Playing the Game of Avalon."* NeurIPS Foundation Models for Decision Making Workshop.
   - Hidden-role team deduction benchmark highlighting LLMs' struggle with second-order belief tracking and gullibility when traitors assert authority.
7. **Xu, Y., et al. (2023/2024) & Wu et al. (2024/2025).** *Werewolf / Mafia Language-Agent Frameworks & MaKTO (Multi-Agent Kahneman-Tversky Optimization).*
   - Demonstrates tuning persuasion/deception policies from unpaired game trajectories and separating latent reflection from public speech to prevent unintended self-incrimination ("role leakage").
8. **Recent TV-Format & Full-Press Multi-Agent Harnesses (2024–2026):**
   - *"The Traitors" Multi-Agent LLM Simulation Frameworks (2025)*: Empirically surfaced the **Deception–Detection Asymmetry**—frontier models (GPT-4o, Claude 3.5/3.7) scale rapidly in deceptive framing while remaining disproportionately gullible to peer falsehoods.
   - *Vezhnevets et al. (2023/2024), "Generative Agents / Concordia" (Google DeepMind)* & *Wu et al., "ChatArena"*: Underlying associative-memory and multi-room chat substrates used by `ai-in-survival.com`. Our framework replaces generic RPG state moderation with **45 deterministic, mathematically verified game engines + exact solver counterfactuals**.
   - *Scheurer et al. (2024), "Large Language Models can Strategically Deceive their Users when Put Under Pressure"* (Apollo Research, ICLR/arXiv) & *Hubinger et al. / Greenblatt et al. (2024), "Alignment Faking in Large Language Models"* (Anthropic): Directly link private scratchpad vs. public output divergence under high-stakes survival/insider-trading pressure to frontier AI safety.

---

## 5. Faculty Collaboration Map: MBZUAI & NYU

### 5.1 MBZUAI (Abu Dhabi) — Highest-Priority Matches

1. **Prof. Alham Fikri Aji** *(Associate Professor, NLP Department — **Your Direct Connection!**)*
   - **Why This Is an Immediate Bullseye**: In January 2026 / AACL-IJCNLP, Aji and his students (Haryo Wibowo, Alaa Elsetohy, Qinrong Cui) published **"Multicultural Spyfall: Assessing LLMs through a Dynamic Multilingual Social Deduction Game"**!
   - **How to Pitch Him**: Aji is *already* convinced that dynamic social-deduction games solve static benchmark saturation and probe pragmatic Theory of Mind and deception. What *Spyfall* lacks is **multi-episode economic persistence, coalition formation/betrayal over days, spatial inequality (Dormitory vs. Prison), and exact game-theoretic EV counterfactuals** (which our 45-game engine + 4-tier solvers already provide!). Furthermore, running *GameOfFools Survival* across **multilingual / multicultural agent casts** (e.g., English vs. Korean vs. Arabic vs. Indonesian negotiation norms—testing whether collectivist vs. individualist language framing changes alliance half-life and betrayal rates!) directly bridges your framework with Aji's signature multilingual/cultural alignment agenda!
2. **Prof. Monojit Choudhury** *(Professor of NLP, MBZUAI)*
   - **Focus**: Computational social science, cultural norms in LLMs, ethics, and machine behavior in human-like social dilemmas. Ideal co-advisor if framing the paper around *emergent social norms, spatial caste solidarity (Prison vs. Living Quarters), and cross-cultural coalition ethics*.
3. **Prof. Preslav Nakov** *(Department Chair & Professor of NLP, MBZUAI)*
   - **Focus**: Disinformation, persuasion, propaganda detection, factuality, and LLM safety leaderboards (*Libra*). Strong fit for the **Lie Detection vs. Deception Scaling Asymmetry ($\text{DDSA}$)** and persuasion-strategy taxonomy angle.
4. **Dr. Fajri Koto** *(Assistant Professor, NLP, MBZUAI — frequent collaborator with Aji & Baldwin)*
   - **Focus**: Culturally grounded evaluation, pragmatic reasoning, and regional/multilingual LLM behavior.

### 5.2 New York University (NYU) — Highest-Priority Matches

1. **Prof. Quanyan Zhu** *(Associate Professor, ECE, NYU Tandon — Laboratory for Agile and Resilient Complex Systems)*
   - **Why Strong Fit**: Literally leads formal research on **Game Theory for Agentic AI Security, Bayesian Signaling Deception, Generative-Conjectural Equilibrium, and Audit Game Theory for LLMs**. If you want a mathematically rigorous NeurIPS/ICLR/AAAI paper formalizing $\Delta U_{\text{betray}}$ and signaling equilibria in multi-agent LLMs, his group works directly on this mathematics.
2. **Prof. He He** *(Assistant Professor, CS & Center for Data Science, NYU Courant)*
   - **Focus**: Scalable oversight, AI safety/alignment, debating/persuasion between unequal models, and detecting covert model misbehavior/sabotage. Ideal fit for the **AI Safety & Oversight** framing (*Can weaker auditor models or third-party peers detect strategic scheming when `Think != Say`?*).
3. **Prof. Eunsol Choi** *(Assistant Professor, CS & CDS, NYU Courant)*
   - **Focus**: Pragmatic language understanding, belief tracking, ambiguity, and context-dependent world modeling in LLMs.
4. **Prof. Brenden Lake** *(Associate Professor, Psychology & Data Science, NYU)*
   - **Focus**: Human-like cognitive modeling, Theory of Mind, and behavioral comparison between human strategic play (broadcast survival show data!) and LLM cognitive biases.
