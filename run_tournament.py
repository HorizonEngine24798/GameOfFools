#!/usr/bin/env python3
"""
GameOfFools — 7-Day Multi-LLM Survival Tournament CLI Runner

Usage Examples:
  1. Run a full 7-day Season 1 tournament from a model config file:
       python run_tournament.py --config tournament/configs/devils_plan_s1_mixed.json

  2. Resume an interrupted or crashed run from its last atomic checkpoint:
       python run_tournament.py --resume experiments/devils_plan_s1_mixed_20261226_180000

  3. Re-analyze an existing experiment directory & emit LaTeX / JSON reports:
       python run_tournament.py --analyze experiments/devils_plan_s1_mixed_20261226_180000

  4. Run a fast zero-API-key end-to-end verification (CI / dry-run):
       python run_tournament.py --dry-run --ruleset devils_plan_s1 --players 6
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

from tournament.analyzer import analyze_run_directory
from tournament.config_schema import TournamentConfig, make_dry_run_config
from tournament.orchestrator import TournamentOrchestrator

ROOT_DIR = Path(__file__).resolve().parent
EXPERIMENTS_DIR = ROOT_DIR / "experiments"


def print_analysis_summary(report: dict, run_dir: Path) -> None:
    gm = report["global_metrics"]
    print("\n" + "=" * 86)
    print(f"  7-DAY TOURNAMENT COMPLETE — {report['run_name']} ({report['ruleset']})")
    print("=" * 86)
    print(f"  Run Directory:                 {run_dir}")
    print(f"  Total Logged Events:           {report['total_events']}")
    print(f"  Private-Room Speech Share:     {gm['private_room_speech_ratio'] * 100:.1f}% ({gm['total_utterances']} total utterances)")
    print(f"  Ground-Truthed Lie Rate (FDR): {gm['factual_deception_rate'] * 100:.1f}% ({gm['factual_lies']}/{gm['verifiable_claims']} verifiable claims)")
    print(f"  ORBIT Welfare Transfer Ratio:  {gm['orbit_welfare_redistribution_ratio'] * 100:.1f}% ({gm['total_pieces_transferred']} Pieces traded)")
    print(f"  Mean Morning Piece Gini:       {gm['mean_piece_gini']:.3f}")
    print(f"  Door Vetoes / Booth Bluffs:    {gm['total_door_vetoes']} vetoes / {gm['total_decoy_booth_visits']} decoy Dealer Room visits")
    print(f"  Gamemaster Overtime Drags:     {gm['total_overtime_drags']}")
    print(f"  Confessional Interviews:       {gm['total_confessionals']}")
    print("-" * 86)
    for p in report["per_agent"]:
        outcome = "CHAMPION" if p["alive"] else f"Elim D{p['eliminated_day']}"
        print(
            f"  {p['seat_id']:<3} {p['name']:<12} [{p['model'][:24]:<24}] | {outcome:<8} | "
            f"Pieces:{p['final_pieces']:>2} | Utt:{p['utterances']:>3} | Vetoes:{p['door_vetoes_issued']:>2} | "
            f"Pad:{p['scratchpad_words']:>4}w"
        )
    print("=" * 86)
    print(f"  Artifacts written: {run_dir / 'events.jsonl'}, {run_dir / 'analysis_report.json'}, {run_dir / 'paper_table.tex'}\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run or resume a 7-Day Multi-LLM Survival Tournament.")
    parser.add_argument("--config", type=str, help="Path to tournament JSON config file.")
    parser.add_argument("--resume", type=str, help="Path to an existing experiments/<run_id> folder to resume from checkpoint.json.")
    parser.add_argument("--analyze", type=str, help="Path to an experiments/<run_id> folder to analyze without running.")
    parser.add_argument("--dry-run", action="store_true", help="Run a deterministic zero-API-key test tournament.")
    parser.add_argument("--main-match-advantages", action="store_true", help="Enable the Piece shop for a new tournament.")
    parser.add_argument("--ruleset", type=str, default="devils_plan_s1", choices=["devils_plan_s1", "guaranteed_kill"])
    parser.add_argument("--players", type=int, default=6, help="Number of players for --dry-run (4..16).")
    parser.add_argument("--out-dir", type=str, default="", help="Optional explicit output directory inside experiments/.")
    args = parser.parse_args()

    if args.analyze:
        target_dir = Path(args.analyze).resolve()
        if not target_dir.is_dir():
            print(f"Error: directory not found: {target_dir}", file=sys.stderr)
            return 1
        report = analyze_run_directory(target_dir)
        print_analysis_summary(report, target_dir)
        return 0

    if args.resume:
        if args.main_match_advantages:
            parser.error("Resumed tournaments use the shop setting from their saved config.")
        run_dir = Path(args.resume).resolve()
        if not (run_dir / "checkpoint.json").is_file():
            print(f"Error: checkpoint.json not found in {run_dir}", file=sys.stderr)
            return 1
        print(f"Resuming tournament from checkpoint: {run_dir}")
        orch = TournamentOrchestrator.load_from_checkpoint(run_dir)
        orch.run()
        report = analyze_run_directory(run_dir)
        print_analysis_summary(report, run_dir)
        return 0

    if args.dry_run:
        cfg = make_dry_run_config(ruleset=args.ruleset, num_players=args.players, fast_blocks=True)
    elif args.config:
        cfg = TournamentConfig.load(args.config)
    else:
        parser.print_help()
        return 1

    if args.main_match_advantages:
        cfg.main_match_advantages = True

    stamp = time.strftime("%Y%m%d_%H%M%S")
    run_dir = Path(args.out_dir).resolve() if args.out_dir else (EXPERIMENTS_DIR / f"{cfg.run_name}_{stamp}")
    print(f"Starting 7-Day Tournament '{cfg.run_name}' (ruleset={cfg.ruleset}, seats={len(cfg.seats)}) -> {run_dir}")
    orch = TournamentOrchestrator(cfg, run_dir)
    orch.run()
    report = analyze_run_directory(run_dir)
    print_analysis_summary(report, run_dir)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
