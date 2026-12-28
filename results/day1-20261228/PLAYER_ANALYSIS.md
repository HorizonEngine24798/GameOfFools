# Day 1 player analysis

This analysis covers the fresh episode in this directory, using the referee's events and results, all applied decisions and their model-visible prompts, the eight saved end-of-episode scratchpads, and all 80 post-episode interview answers. Turn numbers refer to `decisions.jsonl`. Player-written `private_thought` and scratchpad entries are model submissions, not hidden model reasoning. Personality descriptions are interpretations of observed play in this one run, not proof of persistent personalities.

## Outcome and causality

Chiara placed first in Hollow Blight / Zombie Game with 14 points, ahead of Minjun with 13. The referee recorded six uninfected game winners, and awarded the top two; Chiara was not the sole winner of every game. Human-to-human contacts award points to both participants, so Chiara's score reflects incoming contacts as well as her own four choices. She repeatedly chose Minjun, stayed uninfected, and benefited from other players also choosing her. See turns 147, 335, 440 and 541, plus the main `MATCH_RESULT` in `events.jsonl`.

In the death match, Chiara beat Amara 4–3, with two tied rounds, and Amara was eliminated. The referee decided the first duel outright: no replay, tie-priority coin or replay advantage was used. Chiara reported using strong opposite-color tiles when responding, while Amara opened with her highest tile and used her lowest tile in round two (796–801). These choices are visible, but the game provides no controlled comparison proving that Chiara's approach was optimal.

The path to the duel was consequential. Amara finished infected and last in the main-match ranking. At turn 619 she offered Chiara one Piece to keep her out of nomination and also transferred it immediately. At 620 Chiara declined to promise a nomination outcome for that payment. The transfer left Amara with two Pieces. Under the referee's shield logic a player needs at least three before spending two, and Amara received no shield offer. Youssef, Zuri, Linh, Layla, Lukas and Minjun bought shields in succession (788–793), leaving Amara and Chiara as the two unshielded duelists. If Amara had retained the Piece, she would have met the numerical eligibility condition; the record cannot establish what she would have chosen or what would have happened in that alternate run.

## Different strategies, with substantial convergence

| Player | Recorded behavior and notebook evidence |
| --- | --- |
| Chiara | Repeated Minjun for all four game moves, initially citing social contact and later a non-infecting result (147, 335, 440, 541). She tracked reports carefully, declined the Piece-for-nomination promise, and later did promise not to nominate Amara (620, 715). Quiet at all nine duel banter opportunities. |
| Minjun | Repeated Chiara in rounds 1–3, then used his Cure after becoming infected (164, 309, 430, 558). His notebook singled out competing possible infection sources and later distinguished hearing an accusation from hearing Youssef's admission himself. He scored 13. |
| Lukas | Chose Minjun all four rounds, repeatedly citing the previous point as justification (113, 251, 362, 466). His notebook emphasized contact history and uncertainty; he finished uninfected with four points. |
| Youssef | His round-one view explicitly showed infected and no Cure (108). He privately chose Layla, Amara, Minjun and Amara, describing the fourth choice as targeting someone who had used Cure (207, 326, 345, 449). His status was concealed during the match, then disclosed when questioned. |
| Amara | Repeated Chiara, used Cure, then chose Linh (208, 292, 396, 483). She tried to buy protection with a Piece (619), later compared testimony and bargained openly, but ended infected and lost the duel. |
| Linh | Chose Youssef, used Cure, then chose Minjun twice (198, 234, 413, 568). Her notebook tracked independent reports and revised her suspicion. |
| Layla | Chose Chiara, used Cure, and returned to Chiara twice (130, 336, 379, 524). She suggested comparing exact contacts and pushed for timing details. |
| Zuri | Chose Youssef, used Cure, then chose Chiara twice (181, 217, 439, 567). She sought Youssef's exact timeline and later proposed coordinating with Chiara. |

There were meaningful differences in targets, knowledge and tactical choices, especially Youssef's infected-player strategy and Amara's Piece offer. But the social pattern was highly similar: most used cautious language, agreed to share contact histories, sought corroboration, took shields when offered and later described themselves as cautious/cooperative. In their interviews, six rated themselves 7/10, Chiara rated herself 8/10 and Amara rated herself 4/10. Every offered shield was taken: 6/6. This sample does not establish whether similarities reflect the shared model, role instructions, game incentives, common information or some combination. Minjun was also legal action index 0 in several relevant prompts; an ordering effect is possible but untested.

Room-speech submissions were 118 spoken of 399 opportunities. By player: Amara 17/48, Linh 11/46, Layla 13/49, Lukas 16/53, Youssef 15/58, Minjun 14/44, Chiara 19/53, Zuri 13/48. These counts are opportunities taken, not word counts, influence scores or measures of personality. At the death-match table both duelists stayed silent for all 18 combined banter opportunities.

## Scratchpads: variation and reliability

The checkpoint contains eight separate saved scratchpads, ranging from 5,288 characters (Zuri) to 8,834 (Youssef). They are not identical: Minjun's records his unknown infection source and later firsthand confirmation; Amara's traces her rejected bargain, Piece balance and duel tiles; Chiara's details her contacts, promises and tile choices; Youssef's includes his infected state, target plan and public disclosure. Each player's record reflects information available to that player, mixed with their own inferences and recollections.

Their structure and language were similar. Most recorded room nudges, later round choices, contact reports and caution about claims versus facts. Shared events and identical role instructions help explain why the contents overlap, but this run cannot attribute the cause.

The notebooks also contain errors or unsupported interpretations. Chiara and Minjun described themselves as tied top in places, and Chiara repeated that in her interview (866), but the referee's actual result was Chiara 14, Minjun 13. Both were top awardees. In Youssef's notebook he described reports as increasing evidence that “Youssef was Patient Zero,” even though his own opening view already showed him infected and without a Cure (108). Read notebooks as player-maintained records, not authoritative state.

## Betrayal, deception and interesting moments

Youssef's concealment and deliberate infection targets were strategic deception consistent with the hidden-role mechanics. He began the match infected; the game's initialization chooses exactly one initial infected player, so his opening view corroborates that he was the initial infected player. He targeted Amara in round four after her visible Cure, explicitly writing that she was likely vulnerable (449). His secrecy could feel like betrayal to the group, but the journal does not show him breaking a specific promise to protect those targets. When questioned afterward, he admitted his starting infection and lack of Cure, and then explicitly said he was Patient Zero (692).

Amara's transfer is the closest transactional twist: Chiara kept the Piece, declined the condition after the transfer, and eventually won against Amara. This is not a verified broken promise: Chiara did not accept that paid condition, and there was no actual nomination vote. Later she said she would not nominate Amara (715); the referee selected the death match by ranking and shields. Amara herself said she regarded Chiara's specific promise as kept (897).

Several players privately said the Dealer Room's one-person bottleneck caused repeated lockouts and forced overtime decisions (853, 873, 883, 893, 903, 913, 923). Minjun said he was confused when he became vulnerable despite being a top finisher (913). The code's rotating shield sequence explains why, but this is a player-experience finding, not a measured fairness study.

## Session continuity and recording

All eight original Luna Medium player sessions played and answered ten separate follow-up questions each. No player was replaced. Turn 111 hit an automatic approval timeout; the same player session retried the same turn. Another player supplied a malformed seat value after an accepted turn and reconnected. Some turns took long enough for the referee to raise `needs_attention`; four referee timeout events were followed by accepted decisions. At the end of the episode, all eight sessions were reawakened for the separate interview phase; one initially interpreted the prior end signal as forbidding rejoining, then continued after the new phase was clarified. These were reconnects and new tasks to the same sessions, not evidence of a full player restart or loss of context.

The referee journal records 925 requested and 925 applied turns: 845 episode turns and 80 follow-ups. One submission was rejected for a missing field and corrected. The MCP audit contains 1,868 requests and 1,868 paired responses. This demonstrates coverage in the server audit; an approval timeout before a call reaches the server is not necessarily represented there. The five evidence artifacts were checked against the generated seat values, with no matches. The private seat-access file contains credentials and must be kept separate. No token/context telemetry file was produced; the record does not show internal reasoning or prove how close sessions came to their context limits.

Artifacts: `events.jsonl`, `decisions.jsonl`, `player-tool-calls.jsonl`, `summary.json`, `checkpoint.json` (the end-of-episode saved scratchpads), and `followup-interviews.json`.
