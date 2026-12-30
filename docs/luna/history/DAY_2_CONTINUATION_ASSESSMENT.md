# Day 2 continuation assessment

This assessment predates the Day 2 launch. The completed season has a [results index](../../../results/luna/README.md).

The initial preparation and launch steps are recorded in the [Day 2 handoff](DAY_2_HANDOVER.md).

This is a readiness assessment, not a command to launch Day 2. The source episode remains unchanged in `experiments/luna/season/day-01`.

## Recorded state

- Day 1 ended with Amara (`p1`) eliminated. Seven survivors remain: Linh (`p2`), Layla (`p3`), Lukas (`p4`), Youssef (`p5`), Minjun (`p6`), Chiara (`p7`) and Zuri (`p8`). Their respective Piece balances are 1, 1, 1, 1, 3, 6 and 1.
- The source checkpoint says day 1, subphase 5, finished, with Zombie Game and Black and White in the used-game sets. Its single-episode runner did not advance to the next morning or roll over daily memory.
- The source is protocol 2; the present trial start/resume code refuses protocols below 3, and reconstructs earlier decisions under the current rules. Day 1 used older game and tournament rules. Do not relabel its protocol, replay it through changed rules, or overwrite its evidence.
- Post-episode interviews occurred after the checkpoint. Their decisions and answers are recorded in the journal and follow-up artifact, but `episode_followups.py` loads the checkpoint and does not save it afterward. A continuation must explicitly decide how to carry each player's own interview experience and notebook changes without exposing confidential answers to others. Players were told that the episode was over, so a continuation announcement should explain the change and the new rules.

## Current Day 2 game selection

Calling the legacy selector with seven survivors, the saved used-game set and Day 2 seed selects `fruit_store`. This is an inspection of deterministic selection, not an announced or played match. It assumes those inputs remain unchanged. The proposed Day 2 continuation now instead pins `minus_auction`, with the broadcast-readiness gate enabled; see [selection](../../DAY_2_SELECTION.json) and [player-count assessment](../../PLAYER_COUNT_ADAPTATIONS.md). Neither the continuation nor the seven-player auction is ready to run.

Fruit Store is not broadcast-faithful yet. The broadcaster specifies 13 players, two assigned fruit licenses per player, six fruit types, prices from 1,000 to 5,000 won, seller-count-based revenue, private cumulative income, four rounds and a one-time Secret or Change ability. The current engine differs on each of those mechanics except the round count. The 13-player license distribution needs an explicit seven-player adaptation with 14 licenses; different distributions alter competition and must be disclosed. See [broadcast audit](../../BROADCAST_RULE_AUDIT.md) and [tvN's published rules](https://tvn.cjenm.com/ko/thegenius3/contents1/).

The one-episode configuration fixes Black and White as its Death Match. The selected Season 4 version uses a coin toss for opening lead, now implemented; the bounded draw-priority replay still differs from the broadcast. If continuation instead uses the ordinary multi-day selector, `indian_holdem` would be chosen with the current saved set and seed. Its latest listed S2 appearance was the final, with different opening stacks and fold penalties from earlier Death Matches; the current engine has material gaps under either version. Apply the latest final's mechanics and document any adaptation of its finale-specific advantages to a Death Match. Either path needs an explicit choice and a faithful duel implementation before play.

## Changes needed before launch

1. Build a **new continuation branch**, not a resume of the old episode. Record the source run, source checkpoint and journal hashes, old and new protocol versions and the rule-change boundary. Keep the original run read-only. Validate checkpoint and journal against the summary before importing.
2. Import all eight historical seats with Amara marked eliminated; only seven living seats may join as participants, move, speak, trade, receive game actions or be selected. Preserve each survivor's ID, Pieces, wins, own scratchpad and witnessed/private memory, public history, world state and used-game sets. Grant no access to another seat's private history, including interviews. Retaining the historical seat in state is distinct from requiring it to join the relay.
3. Initialize an explicit Day 2 boundary: reset finished and phase fields, clear stale Day 1 ranking and pending actions, handle the skipped night and daily memory rollover, and advance the simulation clock consistently. Checkpoint files currently do not serialize the orchestrator random generator's internal state; loading recreates it from the original seed. Define and log a new deterministic branch seed or preserve the original generator state via an independently verified reconstruction; do not claim exact uninterrupted randomness.
4. Change trial preflight and reconnect logic so it checks the living roster rather than demanding eight joined seats. Recover surviving players' own context and journals, preserve monotonic and unambiguous turn IDs, and avoid mixing the post-episode follow-ups into old referee replay. Reuse the same player conversations when available; if restored into new conversations, disclose that reconstructed context is not identical to uninterrupted memory. Seat access values must remain private.
5. Announce the new score, immunity, last-place and shield rules before decisions. Fix and test the selected Day 2 game's broadcast mechanics and document its seven-player adaptations; do the same for the chosen Death Match. The choice between fixed and ordinary Death Match selection is not determined by the checkpoint alone.
6. Set the intended season length. The saved five-day configuration would reach the Day 5 finale with four players if one player leaves on each of Days 2–4; `_run_day7_grand_finale` would then eliminate two by Piece ranking before the finale. If the intent is to narrow eight contestants one per day until two remain, a seven-day schedule (six Death Matches, then finale) avoids that cutoff. This scheduling decision is separate from the Day 2 launch.
7. Add a synthetic end-to-end continuation test with a copied fixture: verify seven required joins, elimination exclusion, exact balances and private-memory isolation, a legal Day 2 main match and duel, a single recorded elimination, and crash/restart behavior. Validate branch provenance and confirm original artifacts were not modified. Test all-shields behavior and the selected game's seven-player distribution.

No Day 2 player sessions or episode have been started by this assessment.
