# Terra Low documentation

The season is complete. The [Terra results](../../results/terra/README.md) link to reports and evidence for all five days and the season interviews.

- [Original Day 1 handoff](history/DAY_1_HANDOFF.md) preserves the launch and recording instructions used before the false start.
- [Original halt report](../../results/archive/TERRA_HALT.md) explains the wrong duel announcement and recovery boundary. [Recovery provenance](../../app/review/?replay=terra&stream=day-01) records the verified source files.
- [Episode setup and recovery](../luna/CODEX_EPISODE_RESTART.md) documents the shared referee and seat relay. [Day 2 rules](../DAY_2_MATCH_RULES.md) and the [Days 3–5 schedule](../DAYS_3_TO_5.md) document the continuation format.

In the original recording workspace, the historical launcher checks pinned source before inspecting a continuation. Use the archive revision for those commands:

```sh
python3 -B experiments/terra/terra_low_launcher.py status --run-dir experiments/terra/season/day-05
```

For sources named by historical manifests, see the [experiment path map](../experiment-paths.json). Both models use the shared default relay in `experiments/luna-five-day/`.
