# Terra-low Day 1 halt report

**Subsequent outcome:** The user approved a separate recovery branch. The branch
verified the 887-turn prefix, corrected the duel, and completed Day 1 and its
interviews. A Day 2 continuation and its interviews also completed. See the
[two-day comparison](../terra/reports/TWO_DAY_COMPARISON.md). The
original run and journals remain preserved as described below.

**Later-discovered recovery defect:** The recovery wrapper ran the correct
Black and White duel, but its caller retained the cancelled `indian_holdem`
identifier when generating Chiara's elimination reason. The Day 1 elimination
notice and later checkpoint copies therefore name the wrong game. The recorded
duel result remains Zuri 5–3 Chiara in Black and White. Several contestants
reported the conflicting notice in the post-season interviews. The original
event and checkpoints have not been rewritten.

The run was halted during Death Match setup because the referee selected Indian
Hold'em instead of the prepared Obsidian & Ivory match. The original journals,
configuration, and player sessions are preserved. No duel game action or
elimination was recorded.

The prepared configuration uses `run_name: terra_low_day1` and specifies
`fixed_duel_matches: [black_and_white]`. In `tournament/codex_trial.py`, the
single-episode flag is set only when `run_name == 'luna_episode'` or for a
continuation. Consequently, this run used the five-day flow and did not apply
the configured fixed duel. Initial player prompts included five-day tournament
instructions. This mismatch was not caught before starting.

The Main Match finished at 10:45. Layla, Zuri, Youssef, and Lukas scored six
points; the referee ranked Layla first. The recorded Death Match selection
made Layla immune and paired last-place Chiara against Zuri. Shield offers
completed through turn 887. The referee then announced Indian Hold'em. Zuri
received a game view and submitted a silent table-banter response at turn 888;
turn 889 was requested but not applied. This false start is part of the
original evidence and may affect subsequent player behavior.

Three referee timeouts, on turns 82, 555, and 865, were recovered using the
same player sessions. The referee was interrupted during turn 889 and its
relay reports `halted`. The eight original sessions are available for
follow-up. The initial seat-eight access typo was corrected in that same
session before the referee started.

The documented recovery procedure requires the same code and run configuration
and validates the recorded event and prompt prefix. Replaying that exact
prefix would reproduce the wrong match and five-day flow. A corrected
continuation therefore needs a separately authorized deviation: preserve this
run as evidence, reconstruct a separate branch through the completed shield
decisions, announce the correction, and use a reviewed single-episode recovery
path to play Obsidian & Ivory and conduct the interviews. The branch would need
testing and an explicit account of the wrong initial instructions and false
duel start; it could not be presented as an uninterrupted matched comparison.
