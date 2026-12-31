# GameOfFools — Technical Architecture & Developer Guide

This document describes the modular architecture, pure engine state contract, hidden-information security boundary, 2D visual board system, and 4-tier AI search framework powering **GameOfFools**.

---

## 1. Design Principles

1. **Zero Build, Zero External Dependencies**: Pure browser-native ES2022 modules (`<script type="module">`) and inline SVG vector graphics. Any static HTTP server or static host (GitHub Pages, Cloudflare Pages, Netlify, Vercel, Nginx) serves the repository as-is.
2. **Strict Hidden-Information Integrity**: Game state transitions operate on an authoritative `state` inside `MatchRunner` (`app/src/core/runner.js`), while both the human UI renderer and every AI bot receive **only** `game.getPlayerView(state, viewerId)`. Secret decks, face-down memory digits, unflipped tiles, hidden walls, and private opponent hands are stripped before any UI or AI code executes.
3. **Deterministic Seeded Execution**: Every random shuffle, deal, die throw, and AI tie-break uses the seeded `mulberry32` PRNG (`app/src/core/rng.js`). Identical `(seed, actions)` sequences produce bit-identical replays across browsers.
4. **Always-Visible Rules & Instant Visual Clarity**: Every active game renders a `.situation-banner` at the top of the board (stating exact phase, active turn badge, legal-action prompt, and key metric), inline `.legend-bar` visual key strips where symbols/zones apply, and the permanent `.rules-dock` beside the board.
5. **Flat 2D Tabletop Motion**: `app/src/ui/animator.js` performs flat 2D FLIP (`First, Last, Invert, Play`) `translate(dx, dy)` sliding transitions across both HTML elements and SVG `<g data-flip-id="...">` elements (via `getScreenCTM()`), with zero 3D perspective transforms or parabolic piece arcing.

---

## 2. Module Directory Map

### Core (`app/src/core/`)
- `rng.js` — Deterministic `mulberry32` PRNG, `pickRandom`, and Fisher–Yates `shuffleWithRng`.
- `types.js` — 16-player Transit Line color palette, geometric player primitives, AI tier descriptors, and optional procedural Web Audio feedback (`soundFx`).
- `mathEval.js` — Safe recursive-descent / PEMDAS arithmetic evaluator (`+`, `-`, `*`, `/`) and combinatorial target-equation search (`bestEquationValue`) shared by *Open, Pass*, *Equation Hi-Lo*, *Chain Auction*, *Expression Auction*, and *Formula Game*.
- `runner.js` — `MatchRunner` orchestrating turn validation, bot scheduling, and event subscriptions.
- `registry.js` — Central `PLAYABLE_GAMES` registry mapping game IDs to `{ module, bot, aiFamily, impossibleSummary }`.

### Data (`app/data/` & `app/src/data/`)
- `app/data/games.json` — Browser catalog grouped into `1v1_elimination`, `small_multiplayer_elimination_3_to_6`, and `many_multiplayer_elimination_7_plus`.
- `app/data/theme_modes.json` — Localization dictionary supporting **Faithful** (broadcast terminology) and **Imaginative** (Transit Original terminology) modes.
- `app/data/broadcast_matches.json` — Historical episode lineups, outcomes, and rule variants kept for reference.
- `app/src/data/catalog.js` — Loads JSON manifests via `new URL('../../data/...', import.meta.url)` so paths work identically from `/`, `/app/`, or any GitHub Pages subpath.
- `app/src/data/rulesDocs.js` — Structured rules (`objective`, `setup`, `turnFlow`, `special`, `winCondition`) for each game.

### Game Engines (`app/src/games/*.js`)
Every game module exports a pure object implementing six methods:
```js
export const exampleGame = {
  id: 'example_game',
  name: 'Example Game',
  minPlayers: 2,
  maxPlayers: 2,
  defaultConfig: {},

  createInitialState(players, seed, config) { /* -> state */ },
  getLegalActions(state, playerId)          { /* -> Action[] */ },
  applyAction(state, playerId, action)      { /* -> { nextState, events } (pure, immutable) */ },
  getPlayerView(state, viewerId)            { /* -> redacted PlayerView */ },
  isTerminal(state)                         { /* -> boolean */ },
  getResults(state)                         { /* -> { winners, scores, isDraw, reason? } */ },
};
```

### Modular 2D UI & Boards (`app/src/ui/`)
- `gamePicker.js` and `matchSetup.js` provide the searchable game chooser, board previews, and match setup controls. Match variants in `core/gameVariants.js` map to game engine options.
- `preferences.js` and `sound.js` handle appearance, volume, and procedural sound cues.
- `lobby.js` — Searchable game catalog with AI tier selector, category tabs, and entry points for tutorials and matches.
- `gameView.js` — Active match workspace pairing `#board-mount` with the permanent `How to Play` dock and FLIP transition hooks.
- `aiLabView.js` — Interactive test/benchmark UI and headless JSON automation hooks (`?autotest=1`, `?domaudit=1`, `?multibench=`, `?pairbench=`, `?autobench=`).
- `animator.js` — Flat 2D HTML + SVG FLIP sliding engine.
- `boardHelpers.js` — Shared `playerColor`, `playerColorById`, `renderSituationBanner`, `renderLegendBar`, `renderActionButtons`, and `renderLogBox`.
- `visuals.js` & `icons.js` — Geometric card faces/backs with colorblind-friendly suit pips, layered 2D chip stacks, directional piece arrows, number/mine/crown tokens, weapon SVGs, and mineral SVGs.
- `boards/index.js` — Unified `BOARD_RENDERERS` dispatch across 19 focused board modules:
  - Spatial & 1v1 Boards: `blackAndWhiteBoard.js`, `twelveChessBoard.js`, `monorailBoard.js`, `memoryMazeBoard.js`, `bettingRpsBoard.js`, `gyulHapBoard.js`, `laserChessBoard.js`, `numberChessBoard.js`, `nineMensMorrisBoard.js`, `yutnoriBoard.js`.
  - Multi-Seat Wagering: `pokerTableBoard.js`.
  - Point Dials, Schedules & Auctions: `pointAndScheduleBoards.js`, `auctionHouseBoards.js`.
  - Memory & Deduction: `memoryGridBoards.js`, `deductionMachineBoards.js`.
  - Multiplayer Arenas: `ecosystemAndFieldBoards.js`, `marketAndRaceBoards.js`, `cardExpressionBoards.js`, `socialRingAndTeamBoards.js`.

### 4-Tier AI Framework (`app/src/ai/`)
- `framework.js` — Shared decision envelope (`makeDecision`) and `chooseEasyRandom`.
- `search.js` — Reusable **Iterative-Deepening Alpha-Beta Search** with root alpha-pruning, transposition table support, and partial-depth abort protection (`alphaBetaSearch`), plus **Counterfactual Regret-Matching** for zero-sum simultaneous matrix subgames (`solveZeroSumMatrixGame`).
- `bots/*.js` — Dedicated four-tier policies for browser games:
  - `easy`: Near-random legal selection.
  - `medium`: Broadcast meta-heuristics with 0 multi-turn lookahead.
  - `hard`: Multi-strategy adaptive play with 2-ply lookahead / belief sampling / Monte Carlo rollouts.
  - `impossible`: Exact solvers (*Gyul! Hap!*, *Hexagon*, *Mystery Sign* Sprague-Grundy parity traps, *Same Picture* 100% recall), deep Alpha-Beta (*Twelve Chess*, *Nine Men's Morris*, *Laser Chess*, *Monorail*, *Quattro*), CFR Nash & Bayesian Side/History Posteriors (*Indian Poker*, *Double-Sided Poker*, *Betting RPS*, *Black and White*, *Seed Poker*), and Belief-State Expectimax / ISMCTS (*Number Chess*, *Minus Auction*, *Open, Pass*, *Jury Game*, *Virus Game*).

---

## 3. Testing & Adding a New Game

1. Implement the pure engine in `app/src/games/<newGame>.js` (ensuring `getPlayerView` strips all private state).
2. Implement the 4-tier bot in `app/src/ai/bots/<newGame>Bot.js`.
3. Add explicit rules in `app/src/data/rulesDocs.js`, register `{ module, bot }` in `app/src/core/registry.js`, and map its visual renderer in `app/src/ui/boards/index.js`.
4. Verify in any browser via `http://localhost:8765/?autotest=1`, `http://localhost:8765/?domaudit=1`, and `http://localhost:8765/?autobench=<new_game_id>&n=24`.

## Experiment review

The Python referee writes event journals and standings. Session-agent runs also record a decision journal and separate MCP request and response records. The replay extractor turns these inputs into a versioned, static JSON catalog and per-experiment replay. The browser reads these files relative to its module URL, so it works at a project subpath. See the [schema and metric definitions](research/REPLAY.md).

AI Review imports legacy summaries and journals from disk. Its Server runs view lists recorded checkpoints, including day folders, on the localhost research API. The public HTTP paths serve the game, documentation, and published results.
