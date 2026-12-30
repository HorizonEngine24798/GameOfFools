"""Player-facing names and incremental, perspective-specific context."""

import json
import hashlib
import re
from pathlib import Path


class PlayerPresentation:
    def __init__(self, referee, incremental=False, full_game_views=False, restore_notebooks=False):
        self.referee = referee
        self.incremental = incremental
        self.full_game_views = full_game_views
        self.restore_notebooks = restore_notebooks
        self.names = referee.names_map()
        self.reverse_names = {v.casefold(): k for k, v in self.names.items()}
        self.last_system = {}
        self.memory_seen = {}
        self.views = {}
        themes = json.loads((Path(__file__).resolve().parent.parent / 'app/data/theme_modes.json').read_text())['games']
        self.game_names = {}
        for gid, variants in themes.items():
            friendly = variants.get('imaginative', {}).get('name')
            faithful = variants.get('faithful', {}).get('name')
            if friendly:
                self.game_names[gid] = friendly
                if faithful:
                    self.game_names[faithful] = friendly

    def display(self, value):
        text = value
        # Remove redundant identity annotations before replacing standalone IDs.
        for sid, name in self.names.items():
            text = re.sub(re.escape(name) + r'\s*\(' + re.escape(sid) + r'\)', name, text)
        text = re.sub(r'\s*\(ID: p\d+\)', '', text)
        text = re.sub(r'\bp\d+\b', lambda m: self.names.get(m.group(), m.group()), text)
        text = text.replace('"pX"', '"player name"')
        for source, target in sorted(self.game_names.items(), key=lambda item: -len(item[0])):
            text = re.sub(r'(?<![\w])' + re.escape(source) + r'(?![\w])', lambda m: target, text, flags=re.IGNORECASE)
        text = re.sub(r'\s*\(dealer_booth, Priority Tier \d+\)', '', text)
        text = re.sub(r'\s*\(seated_table, Priority Tier \d+\)', '', text)
        text = text.replace("SURVIVAL & PIECE RULES (Devil's Plan S1 Format):", 'SURVIVAL & PIECE RULES:')
        text = text.replace('SURVIVAL & PIECE RULES (Guaranteed Daily Kill Format):', 'SURVIVAL & PIECE RULES:')
        return text

    def context(self, seat, system, prompt):
        # Keep static rules in the player's conversation; resend venue-specific
        # rules only when they change. A replacement player gets a full briefing.
        previous = self.last_system.get(seat)
        if previous is None:
            system_out = system
        elif previous == system:
            system_out = ''
        else:
            marker = 'CURRENT VENUE'
            system_out = system[system.index(marker):] if marker in system else system
        if self.incremental and previous:
            # Explain a changed venue/rules once, including when revisited.
            old_lines = set(previous.splitlines())
            system_out = "\n".join(line for line in system_out.splitlines() if line not in old_lines)
        self.last_system[seat] = system

        marker = '=== YOUR PERSONAL UNLIMITED SCRATCHPAD'
        if prompt.startswith('=== YOUR PRIVATE WALLET ===') and marker in prompt:
            end = prompt.find('\n\n=== ', prompt.index(marker) + len(marker))
            if end >= 0 or self.incremental:
                if end < 0:
                    end = len(prompt)
                memory = self.referee.memory
                current = {
                    'shared': memory.shared_for(seat, include_unscoped=self.referee.agents[seat]["alive"]),
                    'past': list(memory.daily_experience_summaries.get(seat) or []),
                    'today': list(memory.today_live_events.get(seat) or []),
                    'pad': memory.scratchpads.get(seat, ''),
                }
                if self.incremental:
                    memory_out = self.memory_delta(seat, current)
                    tail = self.view_delta(seat, prompt[end:]).lstrip()
                    return self.display(system_out), (memory_out.lstrip() + "\n\n" if memory_out else "") + self.display(tail)
                previous_memory = self.memory_seen.get(seat, {})
                sections = [f"Your current Pieces: {self.referee.agents[seat]['pieces']}"]
                for key, label in [('shared', 'Shared updates'), ('past', 'Previous-day experience'), ('today', 'New events you witnessed')]:
                    now = current[key]
                    before = previous_memory.get(key, [])
                    new = now[len(before):] if now[:len(before)] == before else now
                    if new:
                        sections.append(label + ':\n' + '\n'.join(new))
                if current['pad'] != previous_memory.get('pad', ''):
                    sections.append('Your scratchpad:\n' + current['pad'])
                self.memory_seen[seat] = current
                prompt = '\n\n'.join(sections) + prompt[end:]
        return self.display(system_out), self.display(prompt)

    def reset_view(self, seat):
        self.views.pop(seat, None)

    def view_delta(self, seat, prompt):
        if self.full_game_views:
            return prompt
        pattern = r"(?im)^(Your [^\n]*?view[^:\n]*:) (\{[^\n]*\})$"

        def delta(match):
            current = json.loads(match.group(2))
            if not current.get("gameId"):
                return match.group()
            previous = self.views.get(seat, {})
            self.views[seat] = current
            # A new game or replay gets a full initial state. A shorter history
            # also resets the baseline when entering a new table of the same game.
            if (current.get("gameId") != previous.get("gameId")
                    or current.get("round", 1) < previous.get("round", 1)):
                return match.group()
            changed = {key: value for key, value in current.items() if key not in previous or previous[key] != value}
            removed = sorted(previous.keys() - current.keys())
            history = changed.get("history")
            old_history = previous.get("history")
            if isinstance(history, list) and isinstance(old_history, list) and history[:len(old_history)] == old_history:
                del changed["history"]
                changed["history_append"] = history[len(old_history):]
            if removed:
                changed["fields_removed"] = removed
            return "Changes to your last private game view: " + json.dumps(changed, ensure_ascii=False)

        return re.sub(pattern, delta, prompt)

    def memory_delta(self, seat, current):
        previous = self.memory_seen.get(seat, {})
        wallet = self.referee.agents[seat]["pieces"]
        sections = []
        if wallet != previous.get("wallet"):
            sections.append(f"Your current Pieces: {wallet}")

        def digest(lines):
            return hashlib.sha256(json.dumps(lines, ensure_ascii=False).encode()).hexdigest()

        cursor = {"wallet": wallet}
        for key, label in [("shared", "Public updates"), ("past", "Previous-day review"),
                           ("today", "New events you witnessed")]:
            lines = current[key]
            n, checksum = previous.get(key, (0, ""))
            # Day rollover replaces the live buffer. Exact prefix matching
            # makes a rollover or correction visible instead of missing it.
            offset = n if n <= len(lines) and digest(lines[:n]) == checksum else 0
            cursor[key] = (len(lines), digest(lines))
            new = lines[offset:]
            if key == "today":
                public = set(current["shared"])
                new = [x for x in new if x.removeprefix("[Public Morning Piece Monitor] ") not in public]
            if new:
                sections.append(self.display(label + ":\n" + "\n".join(new)))
        if self.restore_notebooks and not previous and current["pad"]:
            sections.append(self.display("Your private notebook:\n" + current["pad"]))
        self.memory_seen[seat] = cursor
        return "\n\n" + "\n\n".join(sections) if sections else ""

    def internal_decision(self, decision):
        result = dict(decision)
        def player_id(value):
            return self.reverse_names.get(value.casefold(), value) if isinstance(value, str) else value
        if 'nudge_player_id' in result:
            result['nudge_player_id'] = player_id(result['nudge_player_id'])
        if isinstance(result.get('give_pieces'), dict):
            result['give_pieces'] = dict(result['give_pieces'])
            if 'to' in result['give_pieces']:
                result['give_pieces']['to'] = player_id(result['give_pieces']['to'])
        return result
