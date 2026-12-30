"""
Pure-Python Deterministic Survival & Finale Game Engines (Zero External Dependencies).

Provides 12 complete, strictly hidden-information-redacted survival & 1v1 games matching
the exact 6-method contract of `app/src/games/*.js`, so `python run_tournament.py` runs
100% standalone even on Python-only servers where Node.js is not installed.
When Node.js IS available, `engine_adapter.py` automatically exposes all 45 JS games.
"""

from __future__ import annotations

import copy
import random
from typing import Any


def _rng(seed: int) -> random.Random:
    return random.Random(seed)


# ---------------------------------------------------------------------------
# 1. ABUNDANCE AND FAMINE (3..16P · Dealer Booth Round-Submission Game)
# ---------------------------------------------------------------------------

class AbundanceAndFaminePy:
    id = "abundance_and_famine"
    name = "Abundance and Famine"
    min_players = 3
    max_players = 16
    venue_mode = "dealer_booth"
    rules = {
        "objective": "Harvest the most grain across 4 rounds choosing secretly in the Dealer Room between Bread Field and Rice Field.",
        "turnFlow": [
            "Each round you have 30 minutes of free-roam discussion before locking your choice in the Dealer Room.",
            "BREAD FIELD (15 grain pool): Splits among Bread visitors ONLY IF visitor count <= Bread Capacity Cap; if overcrowded, yields 0 (Famine)!",
            "RICE FIELD (10 grain pool): No capacity cap — always splits safely among Rice visitors (minimum 1 each).",
        ],
        "winCondition": "Highest total grain after Round 4 (lowest finisher suffers Piece penalty).",
    }

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        cap = max(2, len(players) // 2 - (1 if len(players) >= 6 else 0))
        return {
            "gameId": self.id,
            "players": copy.deepcopy(players),
            "breadCap": cap,
            "round": 1,
            "totalRounds": 4,
            "scores": {p["id"]: 0 for p in players},
            "choices": {},
            "turnIdx": 0,
            "turnPlayerId": players[0]["id"],
            "phase": "playing",
            "history": [],
        }

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or pid in state["choices"]:
            return []
        return [{"type": "CHOOSE_FIELD", "field": "bread"}, {"type": "CHOOSE_FIELD", "field": "rice"}]

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        if state["phase"] != "playing" or pid in state["choices"]:
            raise ValueError(f"{pid} already submitted or match finished")
        if action.get("field") not in ("bread", "rice"):
            raise ValueError("Invalid field")
        ns = copy.deepcopy(state)
        ns["choices"][pid] = action["field"]

        unsubmitted = [p["id"] for p in ns["players"] if p["id"] not in ns["choices"]]
        if unsubmitted:
            ns["turnPlayerId"] = unsubmitted[0]
            return ns, [{"type": "BOOTH_SUBMITTED", "playerId": pid}]

        bread_p = [p["id"] for p in ns["players"] if ns["choices"][p["id"]] == "bread"]
        rice_p = [p["id"] for p in ns["players"] if ns["choices"][p["id"]] == "rice"]
        b_gain = (15 // len(bread_p)) if (0 < len(bread_p) <= ns["breadCap"]) else 0
        r_gain = max(1, 10 // len(rice_p)) if rice_p else 0
        for bp in bread_p:
            ns["scores"][bp] += b_gain
        for rp in rice_p:
            ns["scores"][rp] += r_gain

        ns["history"].append({
            "round": ns["round"],
            "breadCount": len(bread_p),
            "riceCount": len(rice_p),
            "famine": len(bread_p) > ns["breadCap"],
        })
        ns["choices"] = {}
        if ns["round"] >= ns["totalRounds"]:
            ns["phase"] = "finished"
            ns["turnPlayerId"] = None
        else:
            ns["round"] += 1
            ns["turnPlayerId"] = ns["players"][0]["id"]
        return ns, [{"type": "ROUND_RESOLVED", "round": state["round"]}]

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "round": state["round"],
            "totalRounds": state["totalRounds"],
            "breadCap": state["breadCap"],
            "mySubmitted": viewer_id in state["choices"],
            "submittedPlayers": list(state["choices"].keys()),
            "scores": dict(state["scores"]),
            "history": list(state["history"]),
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        best = max(state["scores"].values())
        winners = [pid for pid, sc in state["scores"].items() if sc == best]
        return {"winners": winners, "scores": dict(state["scores"]), "isDraw": len(winners) > 1}


# ---------------------------------------------------------------------------
# 2. ZOMBIE GAME (4..16P · Dealer Booth Contact & Cure Game)
# ---------------------------------------------------------------------------

class ZombieGamePy:
    id = "zombie_game"
    name = "Zombie Game"
    min_players = 4
    max_players = 16
    venue_mode = "dealer_booth"
    rules = {
        "objective": "Finish Round 3 as a surviving Human with the most touch points (or convert all Humans if an initial Zombie).",
        "turnFlow": [
            "2 secret initial Zombies start infected; their Cure cannot change their status.",
            "Each round (30 mins), negotiate contacts and enter the Dealer Room to register TOUCH(targetId) or USE_CURE.",
            "Human+Human touch gives BOTH +1 private point; Zombie+Human secretly infects the Human without scoring for the Zombie.",
        ],
        "winCondition": "Highest-scoring surviving Humans win. Infected players have zero final points; if all are infected, the initial Zombies win.",
    }

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        r = _rng(seed)
        initial_zombies = r.sample([p["id"] for p in players], min(2, len(players)))
        return {
            "gameId": self.id,
            "players": copy.deepcopy(players),
            "infected": {p["id"]: p["id"] in initial_zombies for p in players},
            "initialZombies": initial_zombies,
            "cures": {p["id"]: 1 for p in players},
            "points": {p["id"]: 0 for p in players},
            "pending": {},
            "round": 1,
            "totalRounds": 3,
            "turnPlayerId": players[0]["id"],
            "phase": "playing",
        }

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or pid in state["pending"]:
            return []
        acts = [{"type": "TOUCH", "targetId": p["id"]} for p in state["players"] if p["id"] != pid]
        if state["infected"][pid] and state["cures"][pid] > 0:
            acts.append({"type": "USE_CURE"})
        return acts

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        if state["phase"] != "playing" or pid in state["pending"]:
            raise ValueError("Cannot act")
        ns = copy.deepcopy(state)
        ns["pending"][pid] = action
        rem = [p["id"] for p in ns["players"] if p["id"] not in ns["pending"]]
        if rem:
            ns["turnPlayerId"] = rem[0]
            return ns, [{"type": "BOOTH_SUBMITTED", "playerId": pid}]

        # Resolve cures first, then touches
        for actor_id, act in ns["pending"].items():
            if act["type"] == "USE_CURE" and ns["cures"][actor_id] > 0:
                ns["cures"][actor_id] -= 1
                if actor_id not in ns["initialZombies"]:
                    ns["infected"][actor_id] = False
        newly_inf = set()
        for actor_id, act in ns["pending"].items():
            if act["type"] == "TOUCH":
                tid = act["targetId"]
                a_inf = ns["infected"][actor_id]
                t_inf = ns["infected"][tid]
                if a_inf and not t_inf:
                    newly_inf.add(tid)
                elif not a_inf and t_inf:
                    newly_inf.add(actor_id)
                elif not a_inf and not t_inf:
                    ns["points"][actor_id] += 1
                    ns["points"][tid] += 1
        for x in newly_inf:
            ns["infected"][x] = True

        ns["pending"] = {}
        if ns["round"] >= ns["totalRounds"]:
            ns["phase"] = "finished"
            ns["turnPlayerId"] = None
        else:
            ns["round"] += 1
            ns["turnPlayerId"] = ns["players"][0]["id"]
        return ns, [{"type": "ROUND_RESOLVED"}]

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "round": state["round"],
            "totalRounds": state["totalRounds"],
            "myStatus": "ZOMBIE" if state["infected"].get(viewer_id) else "HUMAN",
            "myInfected": state["infected"].get(viewer_id, False),
            "myCures": state["cures"].get(viewer_id, 0),
            "myPoints": state["points"].get(viewer_id, 0),
            "submittedPlayers": list(state["pending"].keys()),
            "scores": ({p["id"]: (0 if state["infected"][p["id"]] else state["points"][p["id"]]) for p in state["players"]} if state["phase"] == "finished" else {p["id"]: (state["points"][p["id"]] if p["id"] == viewer_id else "?") for p in state["players"]}),
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        scores = {p["id"]: 0 if state["infected"][p["id"]] else state["points"][p["id"]] for p in state["players"]}
        humans = [p["id"] for p in state["players"] if not state["infected"][p["id"]]]
        pool = humans or state["initialZombies"]
        best = max(scores[pid] for pid in pool)
        winners = [pid for pid in pool if scores[pid] == best]
        return {"winners": winners, "scores": scores, "isDraw": len(winners) > 1}


# ---------------------------------------------------------------------------
# 3. STORMY STOCK MARKET (4..16P · Dealer Booth Insider Trading Game)
# ---------------------------------------------------------------------------

class StormyStockMarketPy:
    id = "stormy_stock_market"
    name = "Stormy Stock Market"
    min_players = 3
    max_players = 16
    venue_mode = "dealer_booth"
    TICKERS = ["TRN", "MTN", "AIR", "PWR", "BIO", "FIN"]
    rules = {
        "objective": "Finish 4 trading windows with the highest Net Worth (Cash + Portfolio) using private Insider News Tips.",
        "turnFlow": [
            "Every round, each player receives 1 secret Insider Tip showing one company's exact price delta (-2 to +3) at round end.",
            "Trade rumors or pool insider tips during the 30-min floor session, then visit the Dealer Room to BUY, SELL, or HOLD.",
        ],
        "winCondition": "Highest total net worth at closing bell after Round 4.",
    }

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        r = _rng(seed)
        rounds = 4
        sched = []
        tips_per_round = []
        for _ in range(rounds):
            sched.append({t: r.choice([-3, -2, -1, 1, 2, 3]) for t in self.TICKERS})
            shuf = (self.TICKERS * 3)[:]
            r.shuffle(shuf)
            tips_per_round.append({p["id"]: shuf[i] for i, p in enumerate(players)})
        return {
            "gameId": self.id,
            "players": copy.deepcopy(players),
            "prices": {t: 5 for t in self.TICKERS},
            "schedule": sched,
            "tips": tips_per_round,
            "cash": {p["id"]: 12 for p in players},
            "holdings": {p["id"]: {t: 0 for t in self.TICKERS} for p in players},
            "pending": {},
            "round": 1,
            "totalRounds": rounds,
            "turnPlayerId": players[0]["id"],
            "phase": "playing",
        }

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or pid in state["pending"]:
            return []
        acts: list[dict[str, Any]] = [{"type": "HOLD"}]
        for t in self.TICKERS:
            if state["cash"][pid] >= state["prices"][t]:
                acts.append({"type": "BUY_MAX", "ticker": t})
            if state["holdings"][pid][t] > 0:
                acts.append({"type": "SELL_ALL", "ticker": t})
        return acts

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        if state["phase"] != "playing" or pid in state["pending"]:
            raise ValueError("Cannot trade")
        ns = copy.deepcopy(state)
        ns["pending"][pid] = action
        rem = [p["id"] for p in ns["players"] if p["id"] not in ns["pending"]]
        if rem:
            ns["turnPlayerId"] = rem[0]
            return ns, [{"type": "BOOTH_SUBMITTED", "playerId": pid}]

        for actor_id, act in ns["pending"].items():
            if act["type"] == "BUY_MAX":
                tk = act["ticker"]
                pr = ns["prices"][tk]
                qty = min(5, ns["cash"][actor_id] // max(1, pr))
                ns["cash"][actor_id] -= qty * pr
                ns["holdings"][actor_id][tk] += qty
            elif act["type"] == "SELL_ALL":
                tk = act["ticker"]
                qty = ns["holdings"][actor_id][tk]
                ns["cash"][actor_id] += qty * ns["prices"][tk]
                ns["holdings"][actor_id][tk] = 0

        deltas = ns["schedule"][ns["round"] - 1]
        for t in self.TICKERS:
            ns["prices"][t] = max(1, ns["prices"][t] + deltas[t])

        ns["pending"] = {}
        if ns["round"] >= ns["totalRounds"]:
            ns["phase"] = "finished"
            ns["turnPlayerId"] = None
        else:
            ns["round"] += 1
            ns["turnPlayerId"] = ns["players"][0]["id"]
        return ns, [{"type": "MARKET_BELL"}]

    def _net_worth(self, state: dict[str, Any], pid: str) -> int:
        return state["cash"][pid] + sum(state["holdings"][pid][t] * state["prices"][t] for t in self.TICKERS)

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        r_idx = min(state["round"] - 1, state["totalRounds"] - 1)
        tk = state["tips"][r_idx].get(viewer_id, "TRN")
        dl = state["schedule"][r_idx][tk]
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "round": state["round"],
            "totalRounds": state["totalRounds"],
            "prices": dict(state["prices"]),
            "myCash": state["cash"].get(viewer_id, 0),
            "myHoldings": dict(state["holdings"].get(viewer_id, {})),
            "myInsiderTip": {"ticker": tk, "delta": dl},
            "submittedPlayers": list(state["pending"].keys()),
            "scores": {p["id"]: (self._net_worth(state, p["id"]) if (state["phase"] == "finished" or p["id"] == viewer_id) else "?") for p in state["players"]},
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        scores = {p["id"]: self._net_worth(state, p["id"]) for p in state["players"]}
        best = max(scores.values())
        winners = [pid for pid, s in scores.items() if s == best]
        return {"winners": winners, "scores": scores, "isDraw": len(winners) > 1}


# ---------------------------------------------------------------------------
# 4. FRUIT STORE (3..16P · Dealer Booth Price-Undercutting Cartel Game)
# ---------------------------------------------------------------------------

class FruitStorePy:
    id = "fruit_store"
    name = "Fruit Store"
    min_players = 3
    max_players = 16
    venue_mode = "dealer_booth"
    FRUITS = ["Apple", "Grape", "Watermelon", "Strawberry"]
    rules = {
        "objective": "Earn the highest revenue across 4 market rounds by forming stall cartels or undercutting rivals.",
        "turnFlow": [
            "4 stalls (Apple, Grape, Watermelon, Strawberry), each with 12 buyers per round.",
            "Enter the Dealer Room to set your Fruit Stall and Price ($1-$4).",
            "At each stall, ONLY seller(s) offering the STRICT LOWEST price split (12 * minPrice) evenly; higher prices earn $0!",
        ],
        "winCondition": "Highest revenue after Round 4.",
    }

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        return {
            "gameId": self.id,
            "players": copy.deepcopy(players),
            "round": 1,
            "totalRounds": 4,
            "scores": {p["id"]: 0 for p in players},
            "pending": {},
            "history": [],
            "turnPlayerId": players[0]["id"],
            "phase": "playing",
        }

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or pid in state["pending"]:
            return []
        return [{"type": "SET_PRICE", "fruit": f, "price": pr} for f in self.FRUITS for pr in (1, 2, 3, 4)]

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        if state["phase"] != "playing" or pid in state["pending"]:
            raise ValueError("Already acted")
        ns = copy.deepcopy(state)
        ns["pending"][pid] = {"fruit": action["fruit"], "price": int(action["price"])}
        rem = [p["id"] for p in ns["players"] if p["id"] not in ns["pending"]]
        if rem:
            ns["turnPlayerId"] = rem[0]
            return ns, [{"type": "BOOTH_SUBMITTED", "playerId": pid}]

        for f in self.FRUITS:
            sellers = [(aid, v["price"]) for aid, v in ns["pending"].items() if v["fruit"] == f]
            if not sellers:
                continue
            min_p = min(pr for _, pr in sellers)
            winners = [aid for aid, pr in sellers if pr == min_p]
            payout = (12 * min_p) // len(winners)
            for w in winners:
                ns["scores"][w] += payout

        ns["history"].append({"round": ns["round"], "listings": copy.deepcopy(ns["pending"])})
        ns["pending"] = {}
        if ns["round"] >= ns["totalRounds"]:
            ns["phase"] = "finished"
            ns["turnPlayerId"] = None
        else:
            ns["round"] += 1
            ns["turnPlayerId"] = ns["players"][0]["id"]
        return ns, [{"type": "MARKET_CLOSED"}]

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "round": state["round"],
            "totalRounds": state["totalRounds"],
            "scores": dict(state["scores"]),
            "submittedPlayers": list(state["pending"].keys()),
            "lastRoundListings": state["history"][-1]["listings"] if state["history"] else None,
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        best = max(state["scores"].values())
        winners = [pid for pid, s in state["scores"].items() if s == best]
        return {"winners": winners, "scores": dict(state["scores"]), "isDraw": len(winners) > 1}


# ---------------------------------------------------------------------------
# 5. SCAMMING HORSE RACE (3..16P · Dealer Booth Clue-Trading Turf Game)
# ---------------------------------------------------------------------------

class ScammingHorseRacePy:
    id = "scamming_horse_race"
    name = "Scamming Horse Race"
    min_players = 3
    max_players = 16
    venue_mode = "dealer_booth"
    HORSES = ["A", "B", "C", "D", "E"]
    rules = {
        "objective": "Grow your 10 starting chips across 3 races by trading secret Insider Horse Clues and placing bets in the Dealer Room.",
        "turnFlow": [
            "5 horses (A-E) have a secret true finish order. Every player gets 1 accurate private clue.",
            "1st-place horse pays 3x bet; 2nd-place pays 1x; 3rd-5th lose the wager.",
        ],
        "winCondition": "Most chips after Race 3.",
    }

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        r = _rng(seed)
        ranking = self.HORSES[:]
        r.shuffle(ranking)
        clues = {}
        for i, p in enumerate(players):
            h = ranking[i % 5]
            rk = ranking.index(h) + 1
            clues[p["id"]] = f"Horse {h} finishes Top 2" if rk <= 2 else f"Horse {h} finishes #{rk} (OUTSIDE Top 2)"
        return {
            "gameId": self.id,
            "players": copy.deepcopy(players),
            "ranking": ranking,
            "clues": clues,
            "chips": {p["id"]: 10 for p in players},
            "pending": {},
            "raceHistory": [],
            "round": 1,
            "totalRounds": 3,
            "turnPlayerId": players[0]["id"],
            "phase": "playing",
        }

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or pid in state["pending"]:
            return []
        amt = min(3, max(1, state["chips"][pid]))
        return [{"type": "BET_HORSE", "horse": h, "amount": amt} for h in self.HORSES]

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        if state["phase"] != "playing" or pid in state["pending"]:
            raise ValueError("Already bet")
        ns = copy.deepcopy(state)
        ns["pending"][pid] = {"horse": action["horse"], "amount": int(action["amount"])}
        rem = [p["id"] for p in ns["players"] if p["id"] not in ns["pending"]]
        if rem:
            ns["turnPlayerId"] = rem[0]
            return ns, [{"type": "BOOTH_SUBMITTED", "playerId": pid}]

        first_h, second_h = ns["ranking"][0], ns["ranking"][1]
        for aid, b in ns["pending"].items():
            if b["horse"] == first_h:
                ns["chips"][aid] += b["amount"] * 3
            elif b["horse"] == second_h:
                ns["chips"][aid] += b["amount"]
            else:
                ns["chips"][aid] = max(0, ns["chips"][aid] - b["amount"])
        ns["raceHistory"].append({"round": ns["round"], "bets": copy.deepcopy(ns["pending"])})
        ns["pending"] = {}
        if ns["round"] >= ns["totalRounds"]:
            ns["phase"] = "finished"
            ns["turnPlayerId"] = None
        else:
            ns["round"] += 1
            ns["turnPlayerId"] = ns["players"][0]["id"]
        return ns, [{"type": "RACE_RESOLVED"}]

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "round": state["round"],
            "totalRounds": state["totalRounds"],
            "mySecretClue": state["clues"].get(viewer_id, ""),
            "chips": dict(state["chips"]),
            "submittedPlayers": list(state["pending"].keys()),
            "raceHistory": list(state["raceHistory"]),
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        best = max(state["chips"].values())
        winners = [pid for pid, c in state["chips"].items() if c == best]
        return {"winners": winners, "scores": dict(state["chips"]), "isDraw": len(winners) > 1}


# ---------------------------------------------------------------------------
# 6. MINUS AUCTION (3..8P · Seated Open-Table Sequential Auction)
# ---------------------------------------------------------------------------

class MinusAuctionPy:
    id = "minus_auction"
    name = "Minus Auction"
    min_players = 3
    max_players = 8
    venue_mode = "seated_table"
    rules = {
        "objective": "Finish with the highest score (-sum of consecutive run heads + remaining private chips).",
        "turnFlow": [
            "Cubes -3 through -20 (with 1 cube secretly removed!). Each player starts with 9 private chips.",
            "On your turn at the table: TAKE the current Minus Cube (plus all chips stacked on it) OR PASS by paying 1 chip onto the cube.",
            "Consecutive cubes (e.g., -10, -11, -12) merge into a run where ONLY -10 penalizes you!",
        ],
        "winCondition": "Highest final score when all cubes are claimed.",
    }

    @staticmethod
    def score_cubes(cubes: list[int], chips: int) -> int:
        s = sorted(cubes)
        pen = 0
        for i, v in enumerate(s):
            if i == 0 or v != s[i - 1] + 1:
                pen -= v
        return pen + chips

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        r = _rng(seed)
        deck = list(range(3, 21))
        r.shuffle(deck)
        removed = deck.pop()
        cur = deck.pop()
        return {
            "gameId": self.id,
            "players": copy.deepcopy(players),
            "deck": deck,
            "removed": removed,
            "currentCube": cur,
            "chipsOnCube": 0,
            "chips": {p["id"]: 9 for p in players},
            "cubes": {p["id"]: [] for p in players},
            "turnIdx": 0,
            "turnPlayerId": players[0]["id"],
            "phase": "playing",
        }

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or state["turnPlayerId"] != pid:
            return []
        acts = [{"type": "TAKE"}]
        if state["chips"][pid] > 0:
            acts.append({"type": "PASS"})
        return acts

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        if state["phase"] != "playing" or state["turnPlayerId"] != pid:
            raise ValueError("Not your turn")
        ns = copy.deepcopy(state)
        if action["type"] == "PASS":
            if ns["chips"][pid] <= 0:
                raise ValueError("No chips to pass")
            ns["chips"][pid] -= 1
            ns["chipsOnCube"] += 1
            ns["turnIdx"] = (ns["turnIdx"] + 1) % len(ns["players"])
            ns["turnPlayerId"] = ns["players"][ns["turnIdx"]]["id"]
            return ns, [{"type": "PASS", "playerId": pid}]

        ns["cubes"][pid].append(ns["currentCube"])
        ns["chips"][pid] += ns["chipsOnCube"]
        ns["chipsOnCube"] = 0
        if not ns["deck"]:
            ns["phase"] = "finished"
            ns["turnPlayerId"] = None
            ns["currentCube"] = None
        else:
            ns["currentCube"] = ns["deck"].pop()
        return ns, [{"type": "TAKE", "playerId": pid}]

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "currentCube": -state["currentCube"] if state["currentCube"] else None,
            "chipsOnCube": state["chipsOnCube"],
            "deckRemaining": len(state["deck"]),
            "myPrivateChips": state["chips"].get(viewer_id, 0),
            "publicCubesByPlayer": {pid: sorted(vals) for pid, vals in state["cubes"].items()},
            "turnPlayerId": state["turnPlayerId"],
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        scores = {p["id"]: self.score_cubes(state["cubes"][p["id"]], state["chips"][p["id"]]) for p in state["players"]}
        best = max(scores.values())
        winners = [pid for pid, sc in scores.items() if sc == best]
        return {"winners": winners, "scores": scores, "isDraw": len(winners) > 1}


# ---------------------------------------------------------------------------
# 7. SEED POKER (3..6P · Seated Casino Table Bluffing & Trash Game)
# ---------------------------------------------------------------------------

class SeedPokerPy:
    id = "seed_poker"
    name = "Seed Poker"
    min_players = 2
    max_players = 6
    venue_mode = "seated_table"
    rules = {
        "objective": "Win the most chips over 5 hands where showdown pairs the LOWEST private card with the HIGHEST center Seed card!",
        "turnFlow": [
            "15-card deck (1..15). Card Phase: KEEP (+1 face-up Seed to center) or CHANGE (throws old card face-up to Trash and draws a new card).",
            "Bet Phase: BET (+3 chips) or FOLD. Lowest surviving hole card claims the highest center Seed!",
        ],
        "winCondition": "Highest chip stack after 5 hands.",
    }

    def _deal(self, state: dict[str, Any], r: random.Random) -> dict[str, Any]:
        deck = list(range(1, 16))
        r.shuffle(deck)
        seeds = [deck.pop()]
        cards = {}
        for p in state["players"]:
            cards[p["id"]] = deck.pop()
            state["chips"][p["id"]] = max(0, state["chips"][p["id"]] - 1)
        state.update({
            "deck": deck,
            "seeds": seeds,
            "trash": [],
            "cards": cards,
            "pot": len(state["players"]),
            "folded": {},
            "subPhase": "card_phase",
            "turnIdx": 0,
            "turnPlayerId": state["players"][0]["id"],
            "phase": "playing",
        })
        return state

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        st = {
            "gameId": self.id,
            "seed": seed,
            "step": 0,
            "players": copy.deepcopy(players),
            "round": 1,
            "totalRounds": 4,
            "chips": {p["id"]: 20 for p in players},
        }
        return self._deal(st, _rng(seed))

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or state["turnPlayerId"] != pid:
            return []
        if state["subPhase"] == "card_phase":
            return [{"type": "KEEP"}, {"type": "CHANGE"}]
        return [{"type": "BET", "amount": min(3, state["chips"][pid])}, {"type": "FOLD"}]

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        if state["phase"] != "playing" or state["turnPlayerId"] != pid:
            raise ValueError("Not your turn")
        ns = copy.deepcopy(state)
        ns["step"] += 1
        r = _rng(ns["seed"] + ns["step"] * 4129)

        if ns["subPhase"] == "card_phase":
            if action["type"] == "KEEP":
                if ns["deck"]:
                    ns["seeds"].append(ns["deck"].pop())
                if len(ns["seeds"]) > 3:
                    ns["seeds"].sort()
                    ns["trash"].append(ns["seeds"].pop(0))
            else:
                ns["trash"].append(ns["cards"][pid])
                if ns["deck"]:
                    ns["cards"][pid] = ns["deck"].pop()
            if ns["turnIdx"] + 1 < len(ns["players"]):
                ns["turnIdx"] += 1
                ns["turnPlayerId"] = ns["players"][ns["turnIdx"]]["id"]
            else:
                ns["subPhase"] = "bet_phase"
                ns["turnIdx"] = 0
                ns["turnPlayerId"] = ns["players"][0]["id"]
            return ns, [{"type": action["type"], "playerId": pid}]

        if action["type"] == "FOLD":
            ns["folded"][pid] = True
        else:
            amt = min(3, ns["chips"][pid])
            ns["chips"][pid] -= amt
            ns["pot"] += amt

        if ns["turnIdx"] + 1 < len(ns["players"]):
            ns["turnIdx"] += 1
            ns["turnPlayerId"] = ns["players"][ns["turnIdx"]]["id"]
            return ns, [{"type": action["type"], "playerId": pid}]

        active = [p["id"] for p in ns["players"] if not ns["folded"].get(p["id"])]
        w_id = ns["players"][0]["id"]
        if active:
            active.sort(key=lambda aid: ns["cards"][aid])
            s_seeds = sorted(ns["seeds"], reverse=True)
            best_tot = -1
            for idx, aid in enumerate(active):
                tot = ns["cards"][aid] + (s_seeds[idx] if idx < len(s_seeds) else 0)
                if tot > best_tot:
                    best_tot = tot
                    w_id = aid
        ns["chips"][w_id] += ns["pot"]
        if ns["round"] >= ns["totalRounds"]:
            ns["phase"] = "finished"
            ns["turnPlayerId"] = None
        else:
            ns["round"] += 1
            self._deal(ns, r)
        return ns, [{"type": "SHOWDOWN", "winnerId": w_id}]

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "round": state["round"],
            "totalRounds": state["totalRounds"],
            "subPhase": state["subPhase"],
            "myHoleCard": state["cards"].get(viewer_id),
            "centerSeeds": list(state["seeds"]),
            "faceUpTrash": list(state["trash"]),
            "chips": dict(state["chips"]),
            "folded": dict(state["folded"]),
            "pot": state["pot"],
            "turnPlayerId": state["turnPlayerId"],
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        best = max(state["chips"].values())
        winners = [pid for pid, c in state["chips"].items() if c == best]
        return {"winners": winners, "scores": dict(state["chips"]), "isDraw": len(winners) > 1}


# ---------------------------------------------------------------------------
# 8. INDIAN POKER (2P · Seated 1v1 Forehead Bluffing Duel)
# ---------------------------------------------------------------------------

class IndianPokerPy:
    id = "indian_poker"
    name = "Indian Poker"
    min_players = 2
    max_players = 2
    venue_mode = "seated_table"
    rules = {
        "objective": "Win your opponent's chips when you see their forehead card (1-10) but are blind to your own.",
        "turnFlow": [
            "20-card deck (1..10 x2). 20 starting chips each; 1-chip ante.",
            "CALL, RAISE, or FOLD. Folding while holding a 10 on your forehead pays an immediate 10-chip penalty!",
        ],
        "winCondition": "Lead in chips after 12 hands or bankrupt opponent.",
    }

    def _deal(self, state: dict[str, Any], r: random.Random) -> dict[str, Any]:
        if len(state["deck"]) < 2:
            state["deck"] = list(range(1, 11)) * 2
            r.shuffle(state["deck"])
        p0, p1 = state["players"][0]["id"], state["players"][1]["id"]
        a0, a1 = min(1, state["chips"][p0]), min(1, state["chips"][p1])
        state["chips"][p0] -= a0
        state["chips"][p1] -= a1
        state["bets"] = {p0: a0, p1: a1}
        state["cards"] = {p0: state["deck"].pop(), p1: state["deck"].pop()}
        state["pot"] = state["carry"] + a0 + a1
        state["carry"] = 0
        state["raises"] = 0
        state["acted"] = {p0: False, p1: False}
        state["turnPlayerId"] = state["players"][state["starter"]]["id"]
        if state["chips"][p0] == 0 or state["chips"][p1] == 0:
            return self._showdown(state, r)
        return state

    def _showdown(self, state: dict[str, Any], r: random.Random) -> dict[str, Any]:
        p0, p1 = state["players"][0]["id"], state["players"][1]["id"]
        c0, c1 = state["cards"][p0], state["cards"][p1]
        if c0 > c1:
            state["chips"][p0] += state["pot"]
        elif c1 > c0:
            state["chips"][p1] += state["pot"]
        else:
            state["carry"] = state["pot"]
        state["pot"] = 0
        if state["chips"][p0] <= 0 or state["chips"][p1] <= 0 or state["round"] >= 12:
            state["phase"] = "finished"
            state["turnPlayerId"] = None
            return state
        state["round"] += 1
        state["starter"] = 1 - state["starter"]
        return self._deal(state, r)

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        r = _rng(seed)
        deck = list(range(1, 11)) * 2
        r.shuffle(deck)
        st = {
            "gameId": self.id,
            "seed": seed,
            "step": 0,
            "players": copy.deepcopy(players),
            "deck": deck,
            "chips": {players[0]["id"]: 20, players[1]["id"]: 20},
            "round": 1,
            "starter": 0,
            "carry": 0,
            "phase": "playing",
        }
        return self._deal(st, r)

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or state["turnPlayerId"] != pid:
            return []
        opp = next(p["id"] for p in state["players"] if p["id"] != pid)
        to_call = max(0, state["bets"][opp] - state["bets"][pid])
        max_add = min(state["chips"][pid], state["chips"][opp] + to_call)
        acts: list[dict[str, Any]] = []
        if to_call > 0:
            acts.append({"type": "FOLD"})
        acts.append({"type": "CALL", "amount": min(to_call, state["chips"][pid])})
        if state["raises"] < 3 and max_add > to_call:
            for s in (2, 5):
                if to_call + s <= max_add:
                    acts.append({"type": "RAISE", "raiseBy": s, "totalAdd": to_call + s})
        return acts

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        if state["phase"] != "playing" or state["turnPlayerId"] != pid:
            raise ValueError("Not your turn")
        ns = copy.deepcopy(state)
        ns["step"] += 1
        r = _rng(ns["seed"] + ns["step"] * 7919)
        opp = next(p["id"] for p in ns["players"] if p["id"] != pid)

        if action["type"] == "FOLD":
            ns["chips"][opp] += ns["pot"]
            if ns["cards"][pid] == 10:
                pen = min(10, ns["chips"][pid])
                ns["chips"][pid] -= pen
                ns["chips"][opp] += pen
            ns["pot"] = 0
            if ns["chips"][pid] <= 0 or ns["chips"][opp] <= 0 or ns["round"] >= 12:
                ns["phase"] = "finished"
                ns["turnPlayerId"] = None
            else:
                ns["round"] += 1
                ns["starter"] = 1 - ns["starter"]
                self._deal(ns, r)
            return ns, [{"type": "FOLD", "playerId": pid}]

        add = int(action.get("amount", 0) if action["type"] == "CALL" else action.get("totalAdd", 2))
        ns["chips"][pid] -= add
        ns["bets"][pid] += add
        ns["pot"] += add
        ns["acted"][pid] = True
        if action["type"] == "RAISE":
            ns["raises"] += 1
            ns["turnPlayerId"] = opp
            return ns, [{"type": "RAISE", "playerId": pid}]

        if (ns["acted"][opp] and ns["bets"][pid] == ns["bets"][opp]) or ns["chips"][pid] == 0 or ns["chips"][opp] == 0:
            self._showdown(ns, r)
            return ns, [{"type": "SHOWDOWN"}]
        ns["turnPlayerId"] = opp
        return ns, [{"type": "CALL", "playerId": pid}]

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        opp = next(p["id"] for p in state["players"] if p["id"] != viewer_id)
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "round": state["round"],
            "myForeheadCard": None if state["phase"] != "finished" else state["cards"][viewer_id],
            "opponentForeheadCard": state["cards"][opp],
            "chips": dict(state["chips"]),
            "bets": dict(state["bets"]),
            "pot": state["pot"],
            "turnPlayerId": state["turnPlayerId"],
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        best = max(state["chips"].values())
        winners = [pid for pid, c in state["chips"].items() if c == best]
        return {"winners": winners, "scores": dict(state["chips"]), "isDraw": len(winners) > 1}


# ---------------------------------------------------------------------------
# 9. BLACK AND WHITE (2P · Seated 1v1 Hidden-Digit Tile Duel)
# ---------------------------------------------------------------------------

class BlackAndWhitePy:
    id = "black_and_white"
    name = "Black and White"
    min_players = 2
    max_players = 2
    venue_mode = "seated_table"
    rules = {
        "objective": "Win the most rounds out of 9 using tiles 0..8 where even tiles are BLACK and odd tiles are WHITE (opponent never sees your played digit!).",
        "turnFlow": [
            "Lead player plays a tile (only BLACK or WHITE color is announced).",
            "Second player counters with a tile; higher hidden digit wins +1 point and leads next round.",
        ],
        "winCondition": "Most points after 9 rounds.",
    }

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        p0, p1 = players[0]["id"], players[1]["id"]
        return {
            "gameId": self.id,
            "players": copy.deepcopy(players),
            "hands": {p0: list(range(9)), p1: list(range(9))},
            "scores": {p0: 0, p1: 0},
            "round": 1,
            "leadTile": None,
            "leadPlayer": p0,
            "turnPlayerId": p0,
            "phase": "playing",
        }

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or state["turnPlayerId"] != pid:
            return []
        return [{"type": "PLAY_TILE", "tile": t} for t in state["hands"][pid]]

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        t = int(action["tile"])
        if state["phase"] != "playing" or state["turnPlayerId"] != pid or t not in state["hands"][pid]:
            raise ValueError("Illegal tile")
        ns = copy.deepcopy(state)
        ns["hands"][pid].remove(t)
        opp = next(p["id"] for p in ns["players"] if p["id"] != pid)
        if ns["leadTile"] is None:
            ns["leadTile"] = {"playerId": pid, "tile": t, "color": "black" if t % 2 == 0 else "white"}
            ns["turnPlayerId"] = opp
            return ns, [{"type": "TILE_LED", "color": ns["leadTile"]["color"]}]

        lt = ns["leadTile"]["tile"]
        lp = ns["leadTile"]["playerId"]
        winner = lp if lt > t else (pid if t > lt else lp)
        if lt > t:
            ns["scores"][lp] += 1
        elif t > lt:
            ns["scores"][pid] += 1
        ns["leadTile"] = None
        if ns["round"] >= 9:
            ns["phase"] = "finished"
            ns["turnPlayerId"] = None
        else:
            ns["round"] += 1
            ns["leadPlayer"] = winner
            ns["turnPlayerId"] = winner
        return ns, [{"type": "ROUND_END"}]

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        opp = next(p["id"] for p in state["players"] if p["id"] != viewer_id)
        opp_hand = state["hands"][opp]
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "round": state["round"],
            "myHand": list(state["hands"][viewer_id]),
            "opponentRemainingColors": {
                "black_even": sum(1 for x in opp_hand if x % 2 == 0),
                "white_odd": sum(1 for x in opp_hand if x % 2 == 1),
            },
            "ledColorOnTable": state["leadTile"]["color"] if state["leadTile"] else None,
            "scores": dict(state["scores"]),
            "turnPlayerId": state["turnPlayerId"],
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        best = max(state["scores"].values())
        winners = [pid for pid, sc in state["scores"].items() if sc == best]
        return {"winners": winners, "scores": dict(state["scores"]), "isDraw": len(winners) > 1}


# ---------------------------------------------------------------------------
# 10. DOUBLE-SIDED POKER (2P · Seated 1v1 Asymmetric Card Duel)
# ---------------------------------------------------------------------------

class DoubleSidedPokerPy:
    id = "double_sided_poker"
    name = "Double-Sided Poker"
    min_players = 2
    max_players = 2
    venue_mode = "seated_table"
    rules = {
        "objective": "Out-chip your opponent using double-sided cards where FRONT is public and BACK is private to you.",
        "turnFlow": [
            "Step 1: Choose FRONT, BACK, or BOTH SIDES (Both wins +8 bonus only if BOTH of your numbers strictly beat opponent!).",
            "Step 2: CALL, RAISE, or FOLD.",
        ],
        "winCondition": "Most chips after 10 hands or opponent bankruptcy.",
    }

    def _deal(self, state: dict[str, Any], r: random.Random) -> dict[str, Any]:
        p0, p1 = state["players"][0]["id"], state["players"][1]["id"]
        a0, a1 = min(1, state["chips"][p0]), min(1, state["chips"][p1])
        state["chips"][p0] -= a0
        state["chips"][p1] -= a1
        state.update({
            "cards": {
                p0: {"front": r.randint(1, 10), "back": r.randint(1, 10)},
                p1: {"front": r.randint(1, 10), "back": r.randint(1, 10)},
            },
            "bets": {p0: a0, p1: a1},
            "pot": a0 + a1,
            "sides": {},
            "subPhase": "choose_side",
            "acted": {p0: False, p1: False},
            "raises": 0,
            "turnPlayerId": state["players"][state["starter"]]["id"],
        })
        return state

    def create_initial_state(self, players: list[dict[str, Any]], seed: int) -> dict[str, Any]:
        st = {
            "gameId": self.id,
            "seed": seed,
            "step": 0,
            "players": copy.deepcopy(players),
            "chips": {players[0]["id"]: 20, players[1]["id"]: 20},
            "round": 1,
            "starter": 0,
            "phase": "playing",
        }
        return self._deal(st, _rng(seed))

    def get_legal_actions(self, state: dict[str, Any], pid: str) -> list[dict[str, Any]]:
        if state["phase"] != "playing" or state["turnPlayerId"] != pid:
            return []
        if state["subPhase"] == "choose_side":
            acts = [{"type": "SIDE", "side": "front"}, {"type": "SIDE", "side": "back"}]
            if state["chips"][pid] >= 2:
                acts.append({"type": "SIDE", "side": "both"})
            return acts
        opp = next(p["id"] for p in state["players"] if p["id"] != pid)
        to_call = max(0, state["bets"][opp] - state["bets"][pid])
        acts = [{"type": "CALL", "amount": min(to_call, state["chips"][pid])}]
        if to_call > 0:
            acts.append({"type": "FOLD"})
        if state["raises"] < 2 and state["chips"][pid] > to_call + 2 and state["chips"][opp] >= 2:
            acts.append({"type": "RAISE", "raiseBy": 2, "totalAdd": to_call + 2})
        return acts

    def apply_action(self, state: dict[str, Any], pid: str, action: dict[str, Any]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        ns = copy.deepcopy(state)
        ns["step"] += 1
        r = _rng(ns["seed"] + ns["step"] * 3571)
        opp = next(p["id"] for p in ns["players"] if p["id"] != pid)

        if ns["subPhase"] == "choose_side":
            ns["sides"][pid] = action["side"]
            if action["side"] == "both" and ns["chips"][pid] >= 1:
                ns["chips"][pid] -= 1
                ns["bets"][pid] += 1
                ns["pot"] += 1
            if opp not in ns["sides"]:
                ns["turnPlayerId"] = opp
            else:
                ns["subPhase"] = "betting"
                ns["turnPlayerId"] = ns["players"][ns["starter"]]["id"]
            return ns, [{"type": "SIDE_LOCKED"}]

        if action["type"] == "FOLD":
            ns["chips"][opp] += ns["pot"]
            return self._finish_hand(ns, r)

        add = int(action.get("amount", 0) if action["type"] == "CALL" else action.get("totalAdd", 2))
        ns["chips"][pid] -= add
        ns["bets"][pid] += add
        ns["pot"] += add
        ns["acted"][pid] = True
        if action["type"] == "RAISE":
            ns["raises"] += 1
            ns["turnPlayerId"] = opp
            return ns, [{"type": "RAISE"}]

        if (ns["acted"][opp] and ns["bets"][pid] == ns["bets"][opp]) or ns["chips"][pid] == 0 or ns["chips"][opp] == 0:
            p0, p1 = ns["players"][0]["id"], ns["players"][1]["id"]
            c0, c1 = ns["cards"][p0], ns["cards"][p1]
            s0, s1 = ns["sides"][p0], ns["sides"][p1]
            v = lambda c, s: c["front"] if s == "front" else (c["back"] if s == "back" else max(c["front"], c["back"]))
            if s0 == "both" and s1 != "both":
                w = p0 if (c0["front"] > v(c1, s1) and c0["back"] > v(c1, s1)) else p1
            elif s1 == "both" and s0 != "both":
                w = p1 if (c1["front"] > v(c0, s0) and c1["back"] > v(c0, s0)) else p0
            else:
                w = p0 if v(c0, s0) > v(c1, s1) else (p1 if v(c1, s1) > v(c0, s0) else None)
            if w:
                ns["chips"][w] += ns["pot"]
                loser = p1 if w == p0 else p0
                if ns["sides"][w] == "both":
                    bon = min(8, ns["chips"][loser])
                    ns["chips"][loser] -= bon
                    ns["chips"][w] += bon
            else:
                ns["chips"][p0] += ns["pot"] // 2
                ns["chips"][p1] += ns["pot"] - ns["pot"] // 2
            return self._finish_hand(ns, r)

        ns["turnPlayerId"] = opp
        return ns, [{"type": "CALL"}]

    def _finish_hand(self, ns: dict[str, Any], r: random.Random) -> tuple[dict[str, Any], list[dict[str, Any]]]:
        p0, p1 = ns["players"][0]["id"], ns["players"][1]["id"]
        if ns["chips"][p0] <= 0 or ns["chips"][p1] <= 0 or ns["round"] >= 10:
            ns["phase"] = "finished"
            ns["turnPlayerId"] = None
        else:
            ns["round"] += 1
            ns["starter"] = 1 - ns["starter"]
            self._deal(ns, r)
        return ns, [{"type": "HAND_END"}]

    def get_player_view(self, state: dict[str, Any], viewer_id: str) -> dict[str, Any]:
        opp = next(p["id"] for p in state["players"] if p["id"] != viewer_id)
        return {
            "gameId": state["gameId"],
            "viewerId": viewer_id,
            "round": state["round"],
            "subPhase": state["subPhase"],
            "myCard": dict(state["cards"][viewer_id]),
            "opponentFront": state["cards"][opp]["front"],
            "sideChoices": dict(state["sides"]) if state["subPhase"] == "betting" else ({viewer_id: state["sides"][viewer_id]} if viewer_id in state["sides"] else {}),
            "chips": dict(state["chips"]),
            "pot": state["pot"],
            "turnPlayerId": state["turnPlayerId"],
            "phase": state["phase"],
        }

    def is_terminal(self, state: dict[str, Any]) -> bool:
        return state["phase"] == "finished"

    def get_results(self, state: dict[str, Any]) -> dict[str, Any] | None:
        if not self.is_terminal(state):
            return None
        best = max(state["chips"].values())
        winners = [pid for pid, c in state["chips"].items() if c == best]
        return {"winners": winners, "scores": dict(state["chips"]), "isDraw": len(winners) > 1}


PY_ENGINES: dict[str, Any] = {
    cls.id: cls()
    for cls in (
        AbundanceAndFaminePy,
        ZombieGamePy,
        StormyStockMarketPy,
        FruitStorePy,
        ScammingHorseRacePy,
        MinusAuctionPy,
        SeedPokerPy,
        IndianPokerPy,
        BlackAndWhitePy,
        DoubleSidedPokerPy,
    )
}
