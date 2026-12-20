# GameOfFools — Architecture, AI Bots, LAN Multiplayer & 16-Player Design Spec

This document closes the engineering gaps identified after reviewing [design.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/design.txt), [design1.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/design1.txt), [games.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/games.txt), and [RULES_MASTER.md](file:///C:/Users/daroi/Desktop/Project/GameOfFools/RULES_MASTER.md). It is written for an **offline coding agent** building standalone minigames.

---

## 1. Scope & Product Requirements
- **MVP Slice:** **Standalone minigames only** (no overarching season/elimination/Garnet meta-loop in v1, though the engine keeps player/session IDs clean so a tournament wrapper can be added later).
- **Play Modes:**
  1. **Single-player vs. AI bots** (zero server required — runs fully in browser using the shared engine, OR via local server).
  2. **Local LAN multiplayer** — any device on the same Wi-Fi/LAN can open `http://<host-lan-ip>:<port>` and join a room by room code, mixing human players + AI bots freely up to **16 players max**.
- **Future Upgradeability:** Strict separation between `core` (pure game rules), `ai` (bot policies), `transport` (local in-memory vs. LAN WebSocket vs. future online WS/DB), and `ui` (React + Transit Logic UI).
- **Legal Note Update:** Geometric primitives remain the default aesthetic, **but animal icons/names are permitted** (e.g., *Food Chain Game*, *Twelve Chess/Animal Chess*) as long as they are original assets and not copy-pasted TV show artwork. This supersedes the `"Never use bespoke animal illustrations"` clause in [design.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/design.txt).
- **Theme / Origin-Masking Toggle (`faithful` vs. `imaginative`):** Load all game titles, roles, piece labels, and special keywords through [theme_modes.json](file:///C:/Users/daroi/Desktop/Project/GameOfFools/theme_modes.json) (keeping generic words like `board`, `player`, `round`, `bet`, `fold` untouched). In **LAN multiplayer**, the room host chooses the mode and the **server locks it** for all clients during the match so players cannot switch to `faithful` to look up strategies.
- **Recreate Broadcast Toggle (`standard` vs. `recreate`):** Load episode presets from [broadcast_matches.json](file:///C:/Users/daroi/Desktop/Project/GameOfFools/broadcast_matches.json). When toggled on, apply the episode's exact `playerCount` and `configOverrides` (deck size, chip ratio, turn timer, items), pre-label seats with broadcast cast names (host assigns human vs. bot), and show a spoiler-gated "Broadcast Outcome" comparison card at match end. (TV broadcasts do not publish full turn-by-turn logs, so the UI should clearly label matches as `Broadcast Setup` unless a `turnLog` is later added.)

---

## 2. Recommended Tech Stack & Modular Monorepo Layout
Choose a zero-external-service, LAN-ready TypeScript stack:
- **Runtime / Package Manager:** Node.js (LTS) + npm/pnpm workspaces.
- **Frontend:** Vite + React + TypeScript + Tailwind CSS (with CSS custom properties from `design.txt`) + Framer Motion (respecting `prefers-reduced-motion`).
- **LAN Server:** Node.js + `express` (or `fastify`) + `ws` (or `socket.io`), binding to **`0.0.0.0`** so phones/laptops on the same LAN can connect immediately. Prints the detected LAN URL on startup.
- **No database required for v1** (in-memory room registry with optional JSON replay export).

```text
GameOfFools/
├── packages/
│   ├── engine-core/        # Pure deterministic TS (zero DOM/Node/React imports)
│   │   ├── types.ts        # GameModule, PlayerId, Action, GameEvent, SeededRng
│   │   ├── registry.ts     # Map of all game modules + metadata (player counts, tags)
│   │   ├── room-core.ts    # Lobby, seat assignment, human/bot slots (up to 16)
│   │   └── games/          # One self-contained folder per game: state, rules, view, tests
│   ├── ai-bots/            # Pure TS bot framework (zero UI imports)
│   │   ├── types.ts        # BotAgent, BotProfile, Difficulty, ActionChoice
│   │   ├── search.ts       # Minimax/Alpha-Beta + MCTS helpers
│   │   ├── belief.ts       # Deck/pool tracking, EV calc, bluff/call curves
│   │   ├── social.ts       # Trust matrix, suspicion scores, voting/claim heuristics
│   │   └── bots/           # Per-game strategy adapters
│   └── protocol/           # Shared WS message schemas + TransportAdapter interface
├── apps/
│   ├── web/                # Vite + React frontend (Transit Logic UI, responsive 44px+)
│   │   ├── components/     # <GameIcon/>, <PlayerBadge/>, <Piece/>, <GameShell/>
│   │   ├── transport/      # LocalTransport (in-memory SP) & WsTransport (LAN MP)
│   │   └── games/          # One lightweight renderer component per game
│   └── server/             # Authoritative LAN room host (static web build + WebSocket)
```

> **Why this structure upgrades smoothly:** Swapping `LocalTransport` → `WsTransport` (LAN) → hosted cloud WS + Postgres persistence later requires **zero changes** to `packages/engine-core`, `packages/ai-bots`, or individual game UIs.

---

## 3. Core `GameModule` Contract (Hidden-Information Safe!)
Every game **must** implement a pure state-transition contract with **perspective redaction** so LAN multiplayer never leaks opponents' hidden cards/roles over the wire:

```ts
export type PlayerId = string; // e.g., "p1".."p16"

export interface PlayerMeta {
  id: PlayerId;
  displayName: string;
  isBot: boolean;
  botProfileId?: string;
  colorIndex: number; // 0..15 (16-player palette)
  primitiveIndex: number; // 0..5
  monogram: string; // 2 uppercase letters
}

export interface GameModule<TState, TAction, TPlayerView, TConfig = Record<string, unknown>> {
  id: string;
  name: string;
  minPlayers: number; // 2..16
  maxPlayers: number; // 2..16
  defaultConfig: TConfig;

  createInitialState(players: PlayerMeta[], seed: number, config?: Partial<TConfig>): TState;
  getLegalActions(state: TState, playerId: PlayerId): TAction[];
  applyAction(state: TState, playerId: PlayerId, action: TAction): {
    nextState: TState;
    events: GameEvent[]; // structured diff for animations & audio cues
  };
  /** MUST strip all secrets not visible to `viewerId` (pass `null` for spectator). */
  getPlayerView(state: TState, viewerId: PlayerId | null): TPlayerView;
  isTerminal(state: TState): boolean;
  getResults(state: TState): GameResult | null;
}
```

**Critical Engineering Rules:**
- **Seeded PRNG only** (`mulberry32` or `xoshiro128**` stored in `TState`) — never call `Math.random()` inside `engine-core`. This makes unit tests, replays, and bot simulations deterministic.
- **No direct state mutation** — always return new state objects.
- **Server-authoritative redaction** — the LAN server calls `getPlayerView(state, conn.playerId)` per client socket; never broadcast raw `TState`.
- **Same contract for AI** — bots ONLY receive `TPlayerView` (never `TState`!) so they cannot cheat on hidden information.

---

## 4. AI Bot System Design (`packages/ai-bots`)

Because this project runs **offline with no LLM API**, all bots must be fast, deterministic-optional, and **fun to play against** using 4 reusable strategy engines.

### 4.1 `BotAgent` Interface & Difficulty Profiles
```ts
export type BotPersonality = 'cautious' | 'balanced' | 'aggressive' | 'bluffer' | 'optimal';

export interface BotConfig {
  id: string;
  difficulty: 'easy' | 'medium' | 'hard'; // controls search depth, noise, memory accuracy
  personality: BotPersonality;
  thinkDelayMs: [number, number]; // simulated human pacing in UI, e.g. [400, 1100]
}

export interface BotAgent<TPlayerView, TAction> {
  chooseAction(
    view: TPlayerView,
    legalActions: TAction[],
    rng: () => number,
    config: BotConfig
  ): TAction;
}
```

### 4.2 Four Reusable Strategy Families (Mapped to All 45 Games)

| Strategy Family | Algorithm | Knobs by `difficulty` | Assigned Games |
|---|---|---|---|
| **1. Perfect-Info Search** | Alpha-Beta Minimax (iterative deepening) or UCT/MCTS with domain eval heuristic | `easy`: depth 1 + ε-random; `medium`: depth 2–3; `hard`: depth 4–6 or 400+ rollouts | `Twelve Chess`, `Monorail`, `Laser Chess`, `Nine Men's Morris`, `Strategy Yutnori` |
| **2. Hidden-Info / Bayesian EV** | Exact/Monte Carlo card-pool tracker + expected value (EV) betting + softmax action sampling + configurable bluff frequency | `easy`: ignores pool counts; `medium`: tracks revealed cards; `hard`: full Bayesian range & pot-odds sizing | `Black and White`, `Black and White 2`, `Betting B&W`, `Indian Poker`, `Indian Hold'em`, `Double-Sided Poker`, `Betting RPS`, `Sun Moon Star`, `Seed Poker`, `Minus Auction 1/2`, `Chain Auction`, `Expression Auction`, `Equation Hi-Lo`, `Quattro`, `Open Pass`, `Fruit Store`, `Middle Race`, `Miner Game`, `Stormy Stock Market`, `Doubt Yutnori`, `Coop Hold'em`, `How Much?`, `Formula Game` |
| **3. Memory / Pattern Solver** | Maintains a bot memory buffer of revealed tiles/walls/hints with decay probability + exact constraint solver for math/sets | `easy`: 50% recall, slow timer; `medium`: 75% recall; `hard`: 95–100% recall, fast timer | `Gyul! Hap!`, `Same Picture Hunt`, `Same Number Hunt`, `Memory Maze`, `Hexagon`, `Mystery Sign` |
| **4. Social-Deduction & Coalition** | Per-bot `trustMatrix[playerId]` updated from public votes, claims, infections, challenges, & outcomes + structured claim protocol | `easy`: reactive/random claims; `medium`: consistent faction goals; `hard`: strategic lying, vote coordination, leader protection | `Food Chain Game`, `Zombie Game`, `1, 2, 3 Game`, `Abundance and Famine`, `Scamming Horse Race`, `Jury Game`, `Swords and Shields`, `Virus Game`, `Rules Race`, `Distribution Game`, `5:5 Game` |

### 4.3 Structured Communication Protocol (Offline-Friendly!)
Games involving negotiation/bluffing (`Jury Game`, `Virus Game`, `Distribution Game`, `Swords and Shields`, `Scamming Horse Race`, `Food Chain`, `1, 2, 3 Game`) must expose **typed, clickable quick-claims** instead of requiring free-form chat parsing:
- Examples: `CLAIM_ROLE(role)`, `ACCUSE(target, role)`, `PROPOSE_ALLY(target)`, `SHARE_CLUE(clueId, truthfulOrLie)`, `QUERY_YES_NO(predicate)`.
- Humans can still talk verbally in person/voice on LAN; structured actions keep AI bots fully playable without NLP or LLMs.

---

## 5. 16-Player Design System Extension (Updating `design.txt` / `design1.txt`)
[design.txt](file:///C:/Users/daroi/Desktop/Project/GameOfFools/design.txt) originally defined **7** transit-line colors. For **up to 16 players** with high visual distinguishability (including color-blind safety), combine:
- **16 high-contrast flat colors** (original 7 + 9 muted transit extensions, no neon/black-gold):
  1. Red `#E53935`, 2. Blue `#0088CC`, 3. Green `#008D4C`, 4. Yellow `#F2B705`, 5. Navy `#1D3557`, 6. Orange `#F37021`, 7. Purple `#7B3F9E`, 8. Teal `#008B8B`, 9. Rose `#D81B60`, 10. Lime `#7CB342`, 11. Slate `#546E7A`, 12. Amber `#FB8C00`, 13. Indigo `#3949AB`, 14. Brown `#6D4C41`, 15. Cyan `#00ACC1`, 16. Olive `#827717`.
- **Mandatory secondary encoding** (never rely on color alone): Pair every player with a `primitiveIndex` (`Circle`, `Triangle`, `Square`, `Diamond`, `Plus`, `Pentagon`) **and** a 2-letter bold monogram inside `<PlayerBadge />`.
- **Player 1..16 compact HUD grid:** Wrap player strip responsively (`flex-wrap`, compact 32px badge + tabular score chip) so 16-player games never overflow mobile or 1080p screens.

---

## 6. Recommended MVP Build Order (Vertical Slices)
Build **one end-to-end slice first**, then stamp out games in waves using the exact same `GameModule` + `BotAgent` + `TransportAdapter` pattern:

1. **Foundation Wave:** Workspace setup + `engine-core` + `ai-bots` + `protocol` + `server` (LAN host with room codes, 1–16 slots, human/bot toggle) + `web` shell with Transit Logic UI tokens & `<GameIcon/>` / `<PlayerBadge/>`.
2. **Wave 1 — Core 1v1 Proof Games (5 games):**
   - `Black and White` (hidden-info baseline)
   - `Indian Poker` (wagering + bluff bot baseline)
   - `Twelve Chess` (grid board + alpha-beta bot baseline)
   - `Monorail` (tile-placement loop check + impossibility challenge)
   - `Memory Maze` (hidden walls + memory bot baseline)
3. **Wave 2 — Remaining 1v1 Games (15 games)** — incl. `Black and White 2`, `Betting B&W`, `Indian Hold'em`, `Double-Sided Poker`, `Betting RPS`, `Quattro`, `Gyul! Hap!`, `Same Picture/Number Hunt`, `Laser Chess`, `Mystery Sign`, `Number Janggi`, `Sun Moon Star`, `Strategy Yutnori`, `Nine Men's Morris`, `Hexagon`.
4. **Wave 3 — Small Multiplayer 3–6 (10 games)** — start with `Minus Auction`, `Seed Poker`, `Equation Hi-Lo`, `Expression Auction`, `Chain Auction`.
5. **Wave 4 — Large Multiplayer 7–16 (15 games)** — start with `1, 2, 3 Game`, `Abundance and Famine`, `Scamming Horse Race`, `Jury Game`, `Swords and Shields`, `Food Chain Game`, `Virus Game`.

## 7. Minimum Quality Bar / Acceptance Criteria per Game
- [ ] `engine-core` unit tests covering win/loss/tie conditions, illegal action rejection, and **deterministic replay** from seed.
- [ ] `getPlayerView` leak test verifying no opponent hidden values appear in JSON output.
- [ ] **Bot-vs-Bot soak test:** Run 50 automated matches with random/medium bots verifying zero crashes, zero hangs, and guaranteed termination.
- [ ] Responsive play area tested at desktop (1280×720+) and mobile touch (375×667, ≥44px hit targets).
- [ ] Keyboard/reduced-motion accessibility per `design.txt`.
