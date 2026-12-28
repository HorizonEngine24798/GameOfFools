# Day 2 handover

## Objective

Continue the recorded Day 1 episode with its seven surviving contestants. Do not
rerun Day 1. Preserve historical results and use the user's tournament rules:
highest-scoring first place is immune, lowest must enter the Death Match and
cannot buy a shield, and eligible shield buyers pay even when all buy shields.
If every eligible opponent buys, those shields are ineffective and the last
place player selects an opponent other than first place. Announce the rules to
players. Ties use the documented tournament tiebreaks.

## Verified source

The original run is `experiments/luna-episode-20261228-fresh`. A publishable
copy is in `results/day1-20261228`; its manifest hashes the ten included source
files. Amara (`p1`) was eliminated in a 4–3 Black and White Death Match.
Survivors are Linh `p2`, Layla `p3`, Lukas `p4`, Youssef `p5`, Minjun `p6`,
Chiara `p7` and Zuri `p8`. Their Piece balances are 1, 1, 1, 1, 3, 6 and 1.
Day 1 used protocol 2 and old rules. Its checkpoint is finished on Day 1 and
the current runner rejects earlier protocols. Do not relabel the protocol or
replay the old journal as though it used current rules.

All player conversations completed their follow-up interviews. Session-agent
availability and model capacity must be checked again in the active session.
The Codex CLI was previously reported unable to launch these player models;
use the active session's `gameoffools-player` tools and do not substitute a CLI
model. Preserve the distinction between returning original conversations and
restoring seat-specific context in new conversations.

## Main match and source audit

The intended Day 2 main match is the seven-player adaptation of S4 Minus
Auction II, pinned in `docs/DAY_2_SELECTION.json`. It is **not ready**. The
Node engine accepts seven, but does not implement the second hidden cube and
its midgame auction, Piece-funded passes, Piece settlement or permanent hidden
cube privacy. The Python fallback has a shortened deck. Design and test the
seven-player distribution and actual backend before adding an evidence-backed
approval to `tournament/broadcast_readiness.py`. Decide how original garnet
awards map to tournament Piece awards without double-paying.

`require_broadcast_ready=true` makes main-match selection fail closed; the
approval registry is empty. The gate is opt-in for legacy compatibility and
does not yet cover Death Matches. The planned Day 2 override enables it. All
45 catalog entries have at least an initial source-to-code comparison in
`docs/BROADCAST_RULE_AUDIT.md`; many require further source verification and
large code changes. An initial comparison is not a completed triple-check.
The separate `docs/PLAYER_COUNT_ADAPTATIONS.md` records player-count risks.

The S4 Black and White opening leader now uses a seeded coin toss. Existing
bounded draw-priority replay differs from the broadcast's fresh-match rule.
No Death Match has been certified as broadcast-ready; choose, correct and test
one before play.

## Continuation engineering required

1. Create a new branch/run from a verified copy of the old checkpoint and
   journals, with source hashes and an explicit protocol boundary. Preserve
   eight historical seats and mark `p1` eliminated; require only the seven
   survivors to join, act, speak, receive turns or be nominated.
2. Carry each surviving seat's Piece balance, wins, notebook and own witnessed
   history without leaking other seats' confidential interviews. Follow-up
   interviews happened after the checkpoint; review their journal entries and
   decide how each player's own interview experience carries forward.
3. Initialize Day 2, reset finished/phase/pending/ranking, roll over daily
   memory and decide the night transition. The checkpoint omits the referee's
   RNG state; use a documented new branch seed or independently verified
   reconstruction. Do not claim uninterrupted random-state continuity.
4. Implement the chosen match and Death Match. Update game rules presented to
   players and test the user-specified immunity, bottom-place and shield rules
   using the actual backend. Make seven-player continuation and no-eliminated-
   player checks part of preflight.
5. Resolve season length. The old five-day schedule would cut two surviving
   players by Piece rank before the Day 5 finale. A seven-day schedule permits
   six daily Death Matches followed by a two-player finale, but this remains a
   scheduling decision rather than an executed change.
6. Run a synthetic end-to-end branch including crash recovery and private-memory
   isolation. Confirm no source artifact changed. Then recheck session tools,
   seven available player sessions, model access and current user intent.

## Ready-to-paste request for the next session

> Continue GameOfFools from the recorded Day 1 run without replaying Day 1.
> Follow `docs/DAY_2_HANDOVER.md`. First implement and test the blocked
> continuation, the seven-player S4 Minus Auction II adaptation, the selected
> broadcast-faithful Death Match, and the current immunity and shield rules.
> Preserve original journals, each survivor's private history and Piece balance;
> exclude eliminated Amara. Use seven independent GPT-6 Luna Medium player
> sessions through the active session's GameOfFools tools, not Codex CLI.
> Do not claim source parity or launch readiness until the evidence supports it.
> Check current session capacity and confirm the intended season schedule
> before running Day 2. Record and package all decisions and interviews.
