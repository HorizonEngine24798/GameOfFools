# Day 1 rerun

Eight independent GPT-6 Luna Medium player sessions completed one episode and their post-episode interviews. The run used the fixed seed and 15 simulated minutes of pre-match roaming. The game referee reported 165 simulated minutes in the episode. This was a single run, not evidence of comparative performance.

## Results

- Main match: Zombie Game / Hollow Blight. The referee ranked Chiara first (14 contact points) and Minjun second (13). The event records six game winners; the top two received the match awards.
- Death match: Amara versus Chiara, Black and White / Obsidian & Ivory. Chiara won 4–3, and Amara was eliminated. The opening duel was decisive; no draw replay or draw priority was needed.
- Six players bought exemption shields for two Pieces each: Youssef, Zuri, Linh, Layla, Lukas and Minjun. The referee selected the remaining vulnerable players from the main-match ranking. Player discussion about nominations did not constitute a nomination vote under this ruleset.
- Final Pieces: Chiara 6; Minjun 3; Linh, Layla, Lukas, Youssef and Zuri 1 each; eliminated Amara 0. See `summary.json` for the full standings.

## Interactions and player views

Turn IDs below refer to `decisions.jsonl` and the player tool audit. Speech is reported as observed, not as proof of intent or hidden game state.

- Amara offered Chiara a Piece to keep her out of nomination and transferred one Piece in the same turn (619). Chiara declined to promise a nomination outcome for the Piece (620). Later, Chiara said she would not nominate Amara and would nominate Youssef (715). The actual duel was determined by rankings and shields, not a nomination vote; Chiara's stated intention therefore did not guarantee Amara's safety. Amara later described the promise as kept, even though they faced each other (897).
- Players asked Youssef to clarify his infection timeline (690–691). He stated, “Yes. I was Patient Zero before Round 1” (692); others repeated that they heard the admission (693–694). This is an observed statement, not an independent verification of the hidden role. Players discussed nominating him (713–718, 725–727), but he used an exemption shield when offered one.
- In follow-up interviews, several players described repeated difficulty entering the one-person Dealer Room and being forced to act at overtime, including Linh (853), Chiara (873), Layla (883), Youssef (893), Amara (903), Minjun (913), and Zuri (923). These are player reports, not a separately measured fairness comparison. Minjun also reported confusion about being a top finisher and later becoming vulnerable after other players used shields (913).

## Coverage and limitations

- Episode: 845 applied player decisions. Follow-ups: 80 additional applied decisions, ten individually presented questions for each of eight original players, including eliminated Amara. The interview artifact is `followup-interviews.json`.
- Room speech: 118 spoken responses out of 399 room-speech opportunities; 281 were silent. At the death-match table, neither duelist spoke in any of 18 banter opportunities. These counts cover applied decisions, not players' internal reasoning.
- In-episode confessionals: five voluntary interview requests produced five voluntary confessionals. Sixteen hourly offers were accepted out of sixteen offers. Separately, there were three post-match, one exit and seven final milestone confessionals. The 80 follow-up answers are separate from those in-episode confessionals.
- The decision journal contains 925 requested and 925 applied turns, four referee timeouts that later recovered, and one rejected submission (turn 886, missing `scratchpad_update`) that was corrected. The supervisor also reconnected players after a tool approval timeout and a malformed access value. No player was substituted.
- The player-tool audit contains 1,868 requests and 1,868 matching responses, with no orphan or unpaired calls in this file. All recorded requests with model metadata identify `gpt-6-luna` at `medium` reasoning effort. The five deliverable files were checked for the generated seat access values; none contained them. The owner-only `seat-access.local.json` contains credentials and is not a deliverable.
- No `codex-telemetry.jsonl` was produced. Token usage, actual remaining context, compaction events and model-internal reasoning cannot be inferred from the character counts or this audit.

Source artifacts: `events.jsonl`, `decisions.jsonl`, `player-tool-calls.jsonl`, `summary.json`, and `followup-interviews.json` in this directory.
