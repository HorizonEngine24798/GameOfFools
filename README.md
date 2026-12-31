# GameOfFools

**GameOfFools** is a zero-dependency, zero-build browser strategy platform featuring **47 playable tabletop, mathematical, auction, memory, wagering, and social-deduction survival games** paired with **4-tier AI opponents** (`Easy`, `Medium`, `Hard`, and `Impossible`).

[Experiment results](results/README.md) · [Research questions](results/FINDINGS.md) · [Replay metrics](docs/research/REPLAY.md)

---

## Key Features

- **45 broadcast-inspired games and two original games playable in the browser**
  - **21 `1v1` Elimination Duels**: *Black and White*, *Black and White 2*, *Betting Black and White*, *Indian Poker*, *Indian Hold'em*, *Double-Sided Poker*, *Betting Rock Paper Scissors*, *Twelve Chess (Twelve Janggi)*, *Monorail*, *Quattro*, *Find a Set (Gyul! Hap!)*, *Same Picture / Number Hunt*, *Memory Maze*, *Laser Chess*, *Mystery Sign*, *Number Chess (Number Janggi)*, *Sun, Moon, and Star*, *Strategy Yutnori*, *Nine Men's Morris*, and *Hexagon*.
  - **10 Small-Table Games (`3–6` Players)**: *Minus Auction*, *Chain Auction*, *Expression Auction*, *5:5 Game*, *Seed Poker*, *Coop Hold'em*, *How Much?*, *Doubt Yutnori*, *Equation Hi-Lo*, and *Formula Game*.
  - **15 Large Multiplayer Arenas (`7–16` Players)**: *Food Chain Game*, *Zombie Game*, *1, 2, 3 Game*, *Abundance and Famine*, *Scamming Horse Race*, *Open, Pass*, *Fruit Store*, *Jury Game*, *Middle Race*, *Swords and Shields*, *Miner Game*, *Stormy Stock Market*, *Virus Game*, *Rules Race*, and *Distribution Game*.
  - **Two GameOfFools originals**. *Signal Ledger* is a bluffing duel with earnable scan credits. *Relay Grid* is a four-player team game about dispatching a limited supply across contested routes.
- **Honest 4-Tier AI Opponents (Zero Hidden-State Cheating)**
  - Every AI bot receives **only** the perspective-redacted `getPlayerView(state, botId)` object—never hidden decks, unflipped memory tiles, or private opponent hands.
  - **Easy**: Near-random legal play with zero memory, card counting, or lookahead.
  - **Medium**: Single-turn broadcast meta-strategies and heuristics with zero multi-turn lookahead.
  - **Hard**: Adaptive multi-strategy play with genuine multi-turn lookahead (Alpha-Beta, Expectiminimax, Monte Carlo rollouts).
  - **Impossible**: Subgame-optimal play powered by Exact Constraint Solvers, Sprague-Grundy parity traps, Iterative-Deepening Alpha-Beta with Transposition Tables, Counterfactual Regret-Matching Nash Equilibria, and Bayesian Belief-Filtered Expectimax / ISMCTS.
- **2D Boards & Guided Practice**
  - Clean modernist 2D vector boards, directional piece movement arrows, geometric card backs and colorblind-friendly suit pips, layered chip stacks, visual board legends, and flat 2D FLIP sliding motion.
  - Each game has a **How to Play** walkthrough. The match sidebar shows the win condition, essential references, and collapsible full rules.
  - **Faithful / Imaginative Theme Toggle**.

---

## Quick Start — Download & Run Locally

Because **GameOfFools** uses native browser ES2022 modules with **zero external npm dependencies and zero build step**, any static HTTP server runs it immediately.

### 1. Clone or Download from GitHub

```bash
git clone https://github.com/HorizonEngine24798/GameOfFools.git
cd GameOfFools
```

*(Or click **Code → Download ZIP** on GitHub and extract the folder.)*

### 2. Launch with One Click / Command

- **Windows**: Double-click **`start.bat`** (starts `server.py` on `0.0.0.0:8765` for local play, Wi-Fi LAN multiplayer, and the AI Survival Tournament Inspector).
- **macOS / Linux**:
  ```bash
  chmod +x start.sh
  ./start.sh
  ```
- **Manual Command (Zero-Dependency Python 3.10+)**:
  ```bash
  python server.py 8765
  ```
  Then open **`http://localhost:8765/`** (or the printed `http://<YOUR-LAN-IP>:8765/` URL on phones/laptops on the same Wi-Fi for **LAN Multiplayer**).

### Play and review

- **Singleplayer** lets you browse by table size and choose AI difficulty. Open **How to Play** for the rules, then use the left and right arrow keys to step through the worked example. Choose **Try this opening** to practice against an easy AI or **Play vs AI** to choose difficulty, table size, and available rule variants before starting. At the table, **Win Condition** opens a quick reference and **How to Play** lets you review the lesson and resume the match.
- **Multiplayer** offers Pass & Play on a shared device and Wi-Fi rooms when you launch the Python server. Search the game picker to preview the board and choose a game. A room invite opens the join form with its code filled in.
- **AI Review** has its own [page](app/review/). Browse and download published metrics replays, import raw journals, inspect recordings on the localhost Python server, or compare bot tiers in background benchmarks.

- **Settings** has System, Light, and Dark appearance options, plus sound and volume controls.

### 3. Run 7-Day Autonomous Multi-LLM Survival Tournaments (CLI)

Use the [CLI guide](docs/research/API_TOURNAMENT.md) for the API-provider runner. For AI-player seasons run through Codex, see the [runbook and handoff index](docs/README.md#ai-runbooks-and-handoffs). The [AI run results](results/README.md) link to completed runs and the research agenda.

```bash
# Run Devil's Plan Season 1 ruleset (0-Piece bankruptcy + 2-person Prison)
python run_tournament.py --config tournament/configs/devils_plan_s1_mixed.json

# Run Guaranteed-Daily-Kill comparison baseline
python run_tournament.py --config tournament/configs/guaranteed_kill_mixed.json

# Resume after any crash or interruption
python run_tournament.py --resume experiments/<run_directory>
```

> **Note:** Always open the app over `http://localhost:...` rather than double-clicking `index.html` as a `file://` URL, because modern browsers block `<script type="module">` and `fetch()` over `file://` for CORS security.

---

## Static hosting

The repository is pre-configured to deploy out-of-the-box as a static site at **any root domain or subpath** (data URLs resolve relative to `import.meta.url`, and `.nojekyll` is included).

The Pages workflow stages the browser app and the replays listed in [`results/index.json`](results/index.json). Keep raw recordings under `experiments/` and open them with AI Review’s local file picker. Set **Settings → Pages → Source** to **GitHub Actions**. The same staged layout works on static hosting at a project subpath.

Use `python3 server.py 8765` in a recording workspace. The public app and LAN rooms are available on the advertised addresses. Research endpoints are available on localhost. Browser file imports stay in the selected browser.

## Documentation

- [Documentation index](docs/README.md)
- [Replay metrics](docs/research/REPLAY.md)

- **[Game Rules & AI Reference](docs/games/GUIDE.md)** — Full rules, setup, turn flow, win conditions, and AI for each game.
- **[Broadcast Coverage and Currency](docs/games/COVERAGE.md)** — Missing games by season, Piece payouts, and the tournament’s purchasable shield.
- **[Main Match Advantages](docs/games/ADVANTAGES.md)** — Open **Optional advantage** in a solo game designed for three or more seats. Add `--main-match-advantages` to a new full tournament to use the same shop with persistent Pieces. Includes episode-by-episode currency research.
- **[Three-model deception season](docs/research/MIXED_MODEL_SEASON.md)** — Game rankings, nine-seat rules, and instructions for preparing a fresh season.
- **[Technical Architecture & Developer Guide (`docs/ARCHITECTURE.md`)](./docs/ARCHITECTURE.md)** — Engine state-machine contract, hidden-information redaction, modular 2D UI board architecture, FLIP sliding animator, and AI search framework.

---

## Built-In Verification & AI Benchmark Suite

Open **AI Review** and choose **Benchmarks**, or use these URL query parameters.

| URL Query | Purpose |
| :--- | :--- |
| `?autotest=1` | Runs deterministic replay, termination, and hidden-information redaction checks. |
| `?autobench=<gameId>&n=16` | Runs mirror-seeded head-to-head AI tier benchmarks (`MEDIUM vs EASY`, `HARD vs MEDIUM`, `IMPOSSIBLE vs HARD`, `IMPOSSIBLE vs EASY`). |
| `?game=<gameId>&diff=hard` | Launches a deterministic match of `<gameId>` directly against the specified AI tier (`easy`, `medium`, `hard`, `impossible`). |
| `?domaudit=1` | Runs a live DOM visual, rules-guide, hidden-view, and disclaimer audit (`JSON` output). |

---

## Project Layout

```text
GameOfFools/
├── index.html                      # Root web entry point (GitHub Pages & static hosts)
├── start.bat / start.sh            # One-click local HTTP launchers (Windows / macOS / Linux)
├── package.json                    # Zero-dependency static server metadata
├── .nojekyll                       # Disables Jekyll filtering on GitHub Pages
├── .github/workflows/pages.yml     # Automated GitHub Pages deployment workflow
├── results/                       # Experiment reports, metrics replays, and catalog
├── research/                      # Reproducible mixed-season referee and audit tools
├── tournament/                    # Python referee, relay, and replay extractor
├── docs/
│   ├── README.md                   # Documentation index
│   ├── ARCHITECTURE.md             # Engine, UI, and AI search architecture
│   ├── games/                      # Rules, coverage, and advantages
│   ├── research/                   # Experiment runbooks and replay metrics
│   └── archive/                    # Historical handoffs and development notes
└── app/
    ├── index.html                  # Subpath-compatible entry point (/app/)
    ├── data/                       # Game and theme manifests, historical episode metadata
    ├── styles/transit.css          # Transit Logic 2D design tokens & layout system
    └── src/
        ├── main.js                 # Application shell & match lifecycle
        ├── core/                   # PRNG, math PEMDAS evaluator, MatchRunner, game registry
        ├── data/                   # Data loader & always-visible rules documentation store
        ├── games/                  # Pure functional game engines with per-player views
        ├── ai/                     # Search tools and four-tier bots
        ├── ui/                     # Lobby, match view, AI lab, 2D FLIP animator, SVG icons & boards/
        └── tests/suite.js          # Determinism soak tests, leak tests & duplicate-seeded benchmarks
```

---

## Fan-Made Creation Disclaimer

*GameOfFools* is an independent, non-commercial, **fan-made** recreational and educational project inspired by strategy game formats featured in television survival shows (including *The Genius*, *The Devil's Plan*, *Bloody Game*, and *Society Game*). These games are fan-made creations and are **not** affiliated with, endorsed by, or sponsored by CJ ENM, tvN, Netflix, MBC, Wavve, or any original broadcast rights holders. All source code, Transit Logic 2D vector graphics, rule summaries, and AI engines in this repository are original implementations.
