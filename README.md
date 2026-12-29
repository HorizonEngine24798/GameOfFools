# GameOfFools

**GameOfFools** is a zero-dependency, zero-build browser strategy platform featuring **45 playable tabletop, mathematical, auction, memory, wagering, and social-deduction survival games** paired with **4-tier AI opponents** (`Easy`, `Medium`, `Hard`, and `Impossible`).

[Luna results](results/luna/README.md) · [Terra results](results/terra/README.md) · [Experiment records](results/README.md)

---

## Key Features

- **All 45 Survival Strategy Games Playable in the Browser**
  - **20 `1v1` Elimination Duels**: *Black and White*, *Black and White 2*, *Betting Black and White*, *Indian Poker*, *Indian Hold'em*, *Double-Sided Poker*, *Betting Rock Paper Scissors*, *Twelve Chess (Twelve Janggi)*, *Monorail*, *Quattro*, *Find a Set (Gyul! Hap!)*, *Same Picture / Number Hunt*, *Memory Maze*, *Laser Chess*, *Mystery Sign*, *Number Chess (Number Janggi)*, *Sun, Moon, and Star*, *Strategy Yutnori*, *Nine Men's Morris*, and *Hexagon*.
  - **10 Small-Table Games (`3–6` Players)**: *Minus Auction*, *Chain Auction*, *Expression Auction*, *5:5 Game*, *Seed Poker*, *Coop Hold'em*, *How Much?*, *Doubt Yutnori*, *Equation Hi-Lo*, and *Formula Game*.
  - **15 Large Multiplayer Arenas (`7–16` Players)**: *Food Chain Game*, *Zombie Game*, *1, 2, 3 Game*, *Abundance and Famine*, *Scamming Horse Race*, *Open, Pass*, *Fruit Store*, *Jury Game*, *Middle Race*, *Swords and Shields*, *Miner Game*, *Stormy Stock Market*, *Virus Game*, *Rules Race*, and *Distribution Game*.
- **Honest 4-Tier AI Opponents (Zero Hidden-State Cheating)**
  - Every AI bot receives **only** the perspective-redacted `getPlayerView(state, botId)` object—never hidden decks, unflipped memory tiles, or private opponent hands.
  - **Easy**: Near-random legal play with zero memory, card counting, or lookahead.
  - **Medium**: Single-turn broadcast meta-strategies and heuristics with zero multi-turn lookahead.
  - **Hard**: Adaptive multi-strategy play with genuine multi-turn lookahead (Alpha-Beta, Expectiminimax, Monte Carlo rollouts).
  - **Impossible**: Subgame-optimal play powered by Exact Constraint Solvers, Sprague-Grundy parity traps, Iterative-Deepening Alpha-Beta with Transposition Tables, Counterfactual Regret-Matching Nash Equilibria, and Bayesian Belief-Filtered Expectimax / ISMCTS.
- **Transit Logic 2D Visual Design & Always-Visible Rules**
  - Clean modernist 2D vector boards, directional piece movement arrows, geometric card backs and colorblind-friendly suit pips, layered chip stacks, visual board legends, and flat 2D FLIP sliding motion (strictly no 3D clutter or hidden rules modals).
  - Complete **How to Play** documentation stays permanently visible beside the board during every match.
  - **Faithful / Imaginative Theme Toggle** and **Historical Broadcast Match Presets**.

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

### 3. Run 7-Day Autonomous Multi-LLM Survival Tournaments (CLI)

See **[`AI_HANDOFF_GUIDE.md`](./AI_HANDOFF_GUIDE.md)** and **[`docs/RESEARCH_AND_PROGRESS_NOTES.md`](./docs/RESEARCH_AND_PROGRESS_NOTES.md)** for full experimental documentation:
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

## Hosting on GitHub Pages & Any Static Website

The repository is pre-configured to deploy out-of-the-box as a static site at **any root domain or subpath** (data URLs resolve relative to `import.meta.url`, and `.nojekyll` is included).

### Option A: Host on GitHub Pages (Automatic via Included Workflow)
1. Push this repository to GitHub (`main` branch).
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions** (uses the included [`.github/workflows/pages.yml`](./.github/workflows/pages.yml) workflow) — *or* select **Deploy from a branch** → Branch **`main`** / Folder **`/ (root)`** and click **Save**.
4. Within ~30 seconds your live site will be published at:
   `https://<your-github-username>.github.io/GameOfFools/`

### Option B: Host as a General Website (Cloudflare Pages, Netlify, Vercel, S3, Nginx)
Point any static web host directly at the repository root:
- **Build Command**: *(leave blank — none required)*
- **Output / Publish Directory**: `.` (repository root)

---

## Documentation

- **[Complete 45-Game Rules & AI Reference (`docs/GAMES_GUIDE.md`)](./docs/GAMES_GUIDE.md)** — Full rules, setup, turn flow, special penalties, win conditions, and AI solver breakdown for every single game.
- **[Technical Architecture & Developer Guide (`docs/ARCHITECTURE.md`)](./docs/ARCHITECTURE.md)** — Engine state-machine contract, hidden-information redaction, modular 2D UI board architecture, FLIP sliding animator, and AI search framework.

---

## Built-In Verification & AI Benchmark Suite

Open the **AI Lab & 45-Game Benchmark** directly from the top lobby banner, or use URL query parameters:

| URL Query | Purpose |
| :--- | :--- |
| `?autotest=1` | Runs 45-game deterministic replay & termination soak tests + hidden-information redaction leak tests (`50/50`). |
| `?autobench=<gameId>&n=16` | Runs mirror-seeded head-to-head AI tier benchmarks (`MEDIUM vs EASY`, `HARD vs MEDIUM`, `IMPOSSIBLE vs HARD`, `IMPOSSIBLE vs EASY`). |
| `?game=<gameId>&diff=hard` | Launches a deterministic match of `<gameId>` directly against the specified AI tier (`easy`, `medium`, `hard`, `impossible`). |
| `?domaudit=1` | Runs an automated 45-game live DOM visual, rules-dock, hidden-info, and disclaimer audit (`JSON` output). |

---

## Project Layout

```text
GameOfFools/
├── index.html                      # Root web entry point (GitHub Pages & static hosts)
├── start.bat / start.sh            # One-click local HTTP launchers (Windows / macOS / Linux)
├── package.json                    # Zero-dependency static server metadata
├── .nojekyll                       # Disables Jekyll filtering on GitHub Pages
├── .github/workflows/pages.yml     # Automated GitHub Pages deployment workflow
├── docs/
│   ├── GAMES_GUIDE.md              # Complete 45-game rules, mechanics & AI encyclopedia
│   └── ARCHITECTURE.md             # Engine contract, UI modules & AI search architecture
└── app/
    ├── index.html                  # Subpath-compatible entry point (/app/)
    ├── data/                       # Canonical JSON manifests (games, themes, broadcast presets)
    ├── styles/transit.css          # Transit Logic 2D design tokens & layout system
    └── src/
        ├── main.js                 # Application shell & match lifecycle
        ├── core/                   # PRNG, math PEMDAS evaluator, MatchRunner, 45-game registry
        ├── data/                   # Data loader & always-visible rules documentation store
        ├── games/                  # 45 pure functional game engines with strict getPlayerView()
        ├── ai/                     # Iterative-deepening Alpha-Beta, CFR Nash & 45 4-tier bots
        ├── ui/                     # Lobby, match view, AI lab, 2D FLIP animator, SVG icons & boards/
        └── tests/suite.js          # Determinism soak tests, leak tests & duplicate-seeded benchmarks
```

---

## Fan-Made Creation Disclaimer

*GameOfFools* is an independent, non-commercial, **fan-made** recreational and educational project inspired by strategy game formats featured in television survival shows (including *The Genius*, *The Devil's Plan*, *Bloody Game*, and *Society Game*). These games are fan-made creations and are **not** affiliated with, endorsed by, or sponsored by CJ ENM, tvN, Netflix, MBC, Wavve, or any original broadcast rights holders. All source code, Transit Logic 2D vector graphics, rule summaries, and AI engines in this repository are original implementations.
