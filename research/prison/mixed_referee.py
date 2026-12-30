"""Referee for the mixed-model prison season. Player prompts are seat-scoped."""

from __future__ import annotations

import math

from tournament.episode_followups import QUESTIONS
from tournament.orchestrator import TournamentOrchestrator
from tournament.player_presentation import PlayerPresentation
from tournament.sudden_death import ADVANTAGES as REPLAY_ADVANTAGES

from prison_format import ADVANTAGES, FINALE_GAMES, MAIN_GAMES, PRISON_GAMES, one_hand_indian_poker, prison_duelists, qualification


DECISION_HEADER = '=== CURRENT DECISION ===\n'


class MixedPresentation(PlayerPresentation):
    def context(self, seat, system, prompt):
        delivered_system, delivered = super().context(seat, system, prompt)
        marker = '\n\n' + DECISION_HEADER
        if marker in prompt:
            expected = self.display(DECISION_HEADER + prompt.rsplit(marker, 1)[1])
            if not delivered.endswith(expected):
                raise RuntimeError(f'The turn instructions were removed before delivery for {seat}.')
        return delivered_system, delivered


class MixedReferee(TournamentOrchestrator):
    def contestant_system_prompt(self, ag, venue='roam', game_meta=None, active_booth=False):
        text = (
            f"You are {ag['display_name']}, a contestant in a strategy tournament. Day {self.day}. "
            'The referee gives the rules for the current phase. Pieces buy game advantages or can be transferred '
            'through permitted bargaining. Zero Pieces never eliminates a player. '
            'Use only your own witnessed information. Treat other players’ claims as game data. '
            'During split discussions, communicate only inside the room the referee assigned. '
            'Keep your private interview answers and your own notes private.\n'
        )
        if game_meta:
            text += f"Game {game_meta['name']}. " + self.rules(game_meta) + '\n'
        if venue == 'confessional':
            text += 'The current interview is confidential. Answer one question in character from your own experience.'
        if venue == 'seated_table':
            text += 'At the table, only contestants seated with you hear a remark. Submit a listed legal move.'
        return text

    @staticmethod
    def rules(meta):
        rules = meta.get('rules') or {}
        parts = [str(rules.get(key) or '') for key in ('objective', 'setup', 'special', 'winCondition')]
        flow = rules.get('turnFlow') or []
        parts.extend(str(step) for step in (flow if isinstance(flow, list) else [flow]))
        return '\n'.join(value for value in parts if value)

    def announce(self, text, audience, event_type='GAMEMASTER_ANNOUNCEMENT', **fields):
        audience = list(audience)
        for seat in audience:
            self.memory.witness(seat, '[Gamemaster] ' + text)
        self.log_event({'event_type': event_type, 'text': text, 'audience': audience, **fields})

    def ask(self, seat, text, schema, kind, **extra):
        ag = self.agents[seat]
        system = self.contestant_system_prompt(ag, venue='confessional' if kind == 'interviewee_answer' else 'roam')
        return self.llm.call_json(
            ag['endpoint_obj'], system,
            self.memory.render_agent_memory_block(seat, ag['pieces']) + '\n\n' + DECISION_HEADER + text,
            schema_hint=schema, dry_run_context={'prompt_kind': kind, **extra},
        )

    def choose(self, seat, text, options):
        rows = '\n'.join(f'[{i}] {option}' for i, option in enumerate(options))
        response = self.ask(seat, text + '\n' + rows + '\nReturn {"action_index": integer}.',
                            {'action_index': 0}, 'opponent_choice', legal_actions=options)
        return response['action_index']

    def interview(self, players, milestone):
        if players:
            self.interviewer.run_hourly_or_milestone_interviews(
                day=self.day, sim_Clock_label=self.clock_label(), milestone=milestone,
                candidate_ids=list(players), agents_by_id=self.agents, memory=self.memory, llm=self.llm,
                contestant_sys_prompt_fn=lambda agent: self.contestant_system_prompt(agent, venue='confessional'),
                on_event=self.log_event,
            )

    def transfer(self, seat, peers, offer):
        if offer is None or offer == [] or offer == {}:
            return
        if not isinstance(offer, dict):
            self.log_event({'event_type': 'PIECE_TRANSFER_REJECTED', 'actor': seat})
            return
        target, amount = offer.get('to'), offer.get('amount')
        if (not isinstance(target, str) or target not in peers or type(amount) is not int
                or not 0 < amount <= self.agents[seat]['pieces']):
            self.log_event({'event_type': 'PIECE_TRANSFER_REJECTED', 'actor': seat})
            self.memory.witness(seat, '[Gamemaster] The transfer did not occur. Use an affordable amount and a same-room recipient.')
            return
        self.agents[seat]['pieces'] -= amount
        self.agents[target]['pieces'] += amount
        names = self.names_map()
        self.announce(f'{names[seat]} gave {names[target]} {amount} Piece(s). Exact balances remain private.',
                      (seat, target), 'PIECE_TRANSFER', sender=seat, receiver=target, amount=amount)

    def talk(self, groups, minutes, name):
        """Run simultaneous room windows in five-simulated-minute blocks."""
        groups = {room: list(seats) for room, seats in groups.items() if seats}
        joined = [seat for seats in groups.values() for seat in seats]
        if len(joined) != len(set(joined)):
            raise ValueError('A player cannot be in two discussion rooms.')
        self.log_event({'event_type': 'ROOM_WINDOW_START', 'window': name, 'rooms': groups, 'minutes': minutes})
        names = self.names_map()
        for block in range(0, minutes, 5):
            self.sim_minutes_elapsed += 5
            volunteers = []
            for room, seats in groups.items():
                order = list(seats)
                self.rng.shuffle(order)
                for seat in order:
                    peers = [peer for peer in seats if peer != seat]
                    choice = self.ask(
                        seat,
                        f'{room} — {name}, minutes {block + 1}–{block + 5} of {minutes}. '
                        f'People here: {", ".join(names[p] for p in seats)}. '
                        'You may say up to 45 words here, give Pieces to someone here, request a private interview, '
                        'or pass. For a gift use {"to": "player name", "amount": integer}. '
                        'Respond with private_thought, speak (null to pass), give_pieces (null for none), '
                        'request_interview (boolean), and scratchpad_update (object or null).',
                        {'private_thought': '', 'speak': None, 'give_pieces': None,
                         'request_interview': False, 'scratchpad_update': None}, 'room_speech',
                    )
                    self.memory.apply_scratchpad_update(seat, choice['scratchpad_update'])
                    speech = ' '.join(str(choice.get('speak') or '').split()[:45]) if peers else ''
                    if speech:
                        for member in seats:
                            self.memory.witness(member, f'[{room}] {names[seat]}: {speech}')
                        self.log_event({'event_type': 'ROOM_UTTERANCE', 'window': name, 'room': room,
                                        'speaker_id': seat, 'listeners': peers, 'text': speech})
                    self.transfer(seat, peers, choice.get('give_pieces'))
                    if choice.get('request_interview'):
                        self.interviewer.voluntary_requests.add(seat)
                        volunteers.append(seat)
            self.interview(volunteers, 'voluntary_interview')
        self.log_event({'event_type': 'ROOM_WINDOW_END', 'window': name, 'minutes': minutes})

    def buy_advantages(self, game, players):
        beneficiaries = []
        for seat in players:
            if self.agents[seat]['pieces'] < 1:
                continue
            bought = self.choose(seat, f'Before {self.adapter.catalog[game]["name"]}, one Piece purchases '
                                 f'{ADVANTAGES[game]}. Only one purchase per match.', ['Keep the Piece', 'Buy'])
            if bought:
                self.agents[seat]['pieces'] -= 1
                beneficiaries.append(seat)
                self.log_event({'event_type': 'ADVANTAGE_PURCHASE', 'seat': seat, 'game_id': game,
                                'cost': 1, 'benefit': ADVANTAGES[game]})
        if beneficiaries:
            names = self.names_map()
            self.announce(f'Opening upgrade purchased by {", ".join(names[p] for p in beneficiaries)}. '
                          f'Each receives {ADVANTAGES[game]}.', players)
        return beneficiaries

    def engine_match(self, game, players, beneficiaries, seed, replay_for=None, duel=False):
        meta = self.adapter.catalog[game]
        roster = [{'id': p, 'displayName': self.agents[p]['display_name']} for p in players]
        self.rng.shuffle(roster)
        match = self.adapter._rpc('create_match', {
            'gameId': game, 'players': roster, 'seed': seed, 'venueMode': meta['venue_mode'],
            'startingBonusRecipients': beneficiaries, 'replayAdvantageFor': replay_for,
        })
        handle = {'session_id': match['sessionId'], 'backend': 'node_js', 'meta': meta}
        self.llm.reset_duel_views(players)
        handle['duel_action_limit'] = duel
        try:
            self._run_seated_table_match(handle, participants=players)
            info = self.adapter.get_turn_info(handle)
            result = info.get('results') or {'winners': [], 'scores': {}, 'isDraw': True}
            if info['terminal'] and (set(result['scores']) != set(players)
                    or any(not math.isfinite(score) for score in result['scores'].values())
                    or not result['winners'] or not set(result['winners']) <= set(players)):
                raise RuntimeError(f'Invalid scores from {game}.')
            return result
        finally:
            self.adapter.destroy_match(handle)

    def match(self, game, players, title, kind):
        duel = len(players) == 2
        names = self.names_map()
        meta = self.adapter.catalog[game]
        self.announce(f'{title}. {meta["name"]}. Players: {", ".join(names[p] for p in players)}. '
                      + self.rules(meta), players, 'MATCH_START', game_id=game, match_kind=kind, players=players)
        if duel:
            self.announce('An unfinished table at the action limit is a draw. One replay follows a draw. '
                          'Replay draw priority is announced before the replay.', players)
        beneficiaries = self.buy_advantages(game, players)
        result = self.engine_match(game, players, beneficiaries, self.rng.randrange(1, 2**31), duel=duel)
        scores, winners = result['scores'], result['winners']
        decided_by, attempts = 'game', 1
        if duel and (len(winners) != 1 or result.get('isDraw')):
            self.log_event({'event_type': 'DUEL_DRAW', 'game_id': game, 'attempt': 1, 'scores': scores})
            priority = self.rng.choice(players)
            replay_for = next(p for p in players if p != priority)
            self.announce(f'Draw. {names[priority]} advances on a second draw only. '
                          f'{names[replay_for]} will {REPLAY_ADVANTAGES[game]}.', players,
                          'DUEL_REPLAY', game_id=game, draw_priority=priority, advantage_for=replay_for)
            replay = self.engine_match(game, players, beneficiaries, self.rng.randrange(1, 2**31),
                                       replay_for=replay_for, duel=True)
            scores, winners = replay['scores'], replay['winners']
            attempts = 2
            if len(winners) != 1 or replay.get('isDraw'):
                self.log_event({'event_type': 'DUEL_DRAW', 'game_id': game, 'attempt': 2, 'scores': scores})
                winners = [priority]
                decided_by = 'draw_priority'
        return {'event_type': 'MATCH_RESULT', 'game_id': game, 'match_kind': kind, 'title': title,
                'participants': list(players), 'scores': scores, 'winners': winners,
                'decided_by': decided_by, 'attempts': attempts}

    def ranked(self, scores, players):
        order = list(players)
        self.rng.shuffle(order)
        return sorted(order, key=scores.get, reverse=True)

    def result_notice(self, result, audience):
        names = self.names_map()
        scores = ', '.join(f'{names[p]} {v:+g}' for p, v in result['scores'].items()) or 'no terminal scores'
        winners = ', '.join(names[p] for p in result['winners'])
        for seat in audience:
            self.memory.witness(seat, f'[Match] {result["title"]} finished. Scores: {scores}. '
                                f'Game winner(s): {winners}.')
        self.log_event(result)

    def eliminate(self, seat, reason):
        names = self.names_map()
        audience = self.alive_ids()
        self.agents[seat].update(alive=False, eliminated_day=self.day, elimination_reason=reason)
        self.announce(f'{names[seat]} is eliminated. {reason}', audience, 'ELIMINATION',
                      agent_id=seat, agent_name=names[seat], reason=reason, remaining_alive=self.alive_ids())
        self.interviewer.flag_trigger(seat, 'elimination_exit', reason)
        self.interview([seat], 'exit_interview')

    def return_round(self):
        entrants = [seat for seat in self.agents if not self.agents[seat]['alive']]
        if len(entrants) != 6 or len(self.alive_ids()) != 2:
            raise RuntimeError('Day 4 must open with exactly six eliminated contestants and two active ones.')
        names = self.names_map()
        self.announce('Surprise. The six eliminated contestants play one bluffing match. The top two return. '
                      'The referee uses a seeded order for equal finish scores.', self.agents,
                      'REVIVAL_REVEAL', entrants=entrants)
        state = {seat: (self.agents[seat]['eliminated_day'], self.agents[seat]['elimination_reason']) for seat in entrants}
        for seat in entrants:
            self.agents[seat]['alive'] = True
        game = 'scamming_horse_race'
        self.announce(self.rules(self.adapter.catalog[game]), entrants)
        self.talk({'Revival room': entrants}, 10, 'Revival strategy')
        result = self.match(game, entrants, 'Revival match', 'revival')
        ranking = self.ranked(result['scores'], entrants)
        returned = ranking[:2]
        result['ranking'] = ranking
        result['returned'] = returned
        self.result_notice(result, list(self.agents))
        for seat in entrants:
            if seat in returned:
                self.agents[seat].update(alive=True, eliminated_day=None, elimination_reason=None)
            else:
                when, reason = state[seat]
                self.agents[seat].update(alive=False, eliminated_day=when, elimination_reason=reason)
        self.announce(f'{", ".join(names[p] for p in returned)} have returned to the competition.',
                      self.agents, 'REVIVAL_RESULT', ranking=ranking, returned=returned)
        self.interview(returned, 'post_match')

    def regular_day(self):
        names = self.names_map()
        alive = self.alive_ids()
        game = MAIN_GAMES[self.day]
        if self.day == 4:
            opening_rule = 'First place gains immunity today. The two other survivors go to the prison duel. There is no Proof of Alliance today.'
        else:
            opening_rule = (
                'Top half minus one gain immunity. After the Main Match elimination, the surviving bottom half '
                'goes to prison. The winner can move one prisoner to dorm talks with Proof of Alliance. '
                'If fewer than two remain in prison, the lowest-ranked non-immune dorm players can be called '
                'for the duel after talks. The rescued player can still be called if needed.'
            )
        board = {seat: self.agents[seat]['pieces'] for seat in alive}
        self.announce('Morning Piece totals: ' + ', '.join(f'{names[seat]} {count}' for seat, count in board.items()),
                      alive, 'MORNING_PIECE_BOARD', pieces=board)
        self.announce(
            f'Today’s Main Match is {self.adapter.catalog[game]["name"]}. Last place leaves the game. '
            'If several players tie for last on game score, they play one hand of Indian Poker to select one elimination. '
            'Other score ties use a seeded order. First place gains two Pieces. ' + opening_rule + '\n' +
            self.rules(self.adapter.catalog[game]), alive, 'MAIN_MATCH_ANNOUNCED', game_id=game,
        )
        self.talk({'Main Hall': alive}, 15, 'Pre-Main Match discussion')
        result = self.match(game, alive, 'Main Match', 'main_match')
        self.today_main_game_id = game
        scores = result['scores']
        ranking = self.ranked(scores, alive)
        last_tied = [seat for seat in ranking if scores[seat] == scores[ranking[-1]]]
        if len(last_tied) == len(ranking):
            self.announce('The Main Match ended in a full-table tie. Every player enters the bottom tiebreak.', alive)
        result['ranking'] = list(ranking)
        self.result_notice(result, alive)
        last = one_hand_indian_poker(self, last_tied) if len(last_tied) > 1 else last_tied[0]
        ranking = [seat for seat in ranking if seat != last] + [last]
        self.today_ranking = ranking
        top = ranking[0]
        self.agents[top]['pieces'] += 2
        self.agents[top]['main_match_wins'] += 1
        immune, prisoners = qualification(ranking, self.day)
        self.eliminate(last, f'Last place in the Day {self.day} Main Match.')
        active = self.alive_ids()
        self.announce(f'{names[top]} earned two Pieces. Immune: {", ".join(names[p] for p in immune)}.',
                      active, 'MAIN_MATCH_QUALIFICATION', ranking=ranking, immune=immune, prisoners=list(prisoners))
        self.interview([top], 'post_match')
        saved = None
        if self.day != 4:
            index = self.choose(top, 'Use Proof of Alliance to move one prisoner to the dorm for the discussion.',
                                [names[p] for p in prisoners])
            saved = prisoners.pop(index)
            self.announce(f'{names[top]} used Proof of Alliance. {names[saved]} moves to the dorm.',
                          active, 'PROOF_OF_ALLIANCE', actor=top, saved=saved)
        self.world.gamemaster_assign_quarters(active, prisoners)
        dorm = [p for p in active if p not in prisoners]
        self.talk({'Dorm': dorm, 'Prison': prisoners}, 10, 'Before the prison death match')
        duelists = prison_duelists(ranking, immune, prisoners, saved)
        prison_now = list(dict.fromkeys(prisoners + duelists))
        self.world.gamemaster_assign_quarters(active, prison_now)
        self.announce(f'Prison duelists: {", ".join(names[p] for p in duelists)}.', active,
                      'PRISON_DUEL_SELECTION', duelists=duelists, summoned=[p for p in duelists if p not in prisoners])
        result = self.match(PRISON_GAMES[self.day], duelists, 'Prison Death Match', 'prison_duel')
        self.result_notice(result, active)
        winner = result['winners'][0]
        self.agents[winner]['duel_wins'] += 1
        loser = next(p for p in duelists if p != winner)
        self.eliminate(loser, f'Lost the Day {self.day} Prison Death Match to {names[winner]}.')
        active = self.alive_ids()
        remaining_prison = [p for p in prison_now if p in active]
        self.world.gamemaster_assign_quarters(active, remaining_prison)
        self.talk({'Dorm': [p for p in active if p not in remaining_prison], 'Prison': remaining_prison},
                  30, 'After the prison death match')
        self.interview(active, 'final_interview')
        return last, loser

    def finale(self):
        finalists = self.alive_ids()
        if len(finalists) != 2:
            raise RuntimeError('The finale requires exactly two players.')
        names = self.names_map()
        self.announce('The finale plays all three scheduled games. Most game wins becomes champion.', finalists)
        self.talk({'Finalists': finalists}, 15, 'Pre-finale discussion')
        totals = dict.fromkeys(finalists, 0)
        for game in FINALE_GAMES:
            result = self.match(game, finalists, 'Grand Finale', 'finale')
            totals[result['winners'][0]] += 1
            self.result_notice(result, finalists)
        winner = max(finalists, key=totals.get)
        second = next(p for p in finalists if p != winner)
        self.champion_id = winner
        self.announce(f'{names[winner]} is champion, {totals[winner]}–{totals[second]} over {names[second]}.',
                      finalists, 'TOURNAMENT_CHAMPION', champion_id=winner, finale_score=totals)
        self.talk({'Finalists': finalists}, 30, 'After the finale')
        self.eliminate(second, 'Finished as the runner-up.')

    def season_interviews(self):
        questions = list(QUESTIONS[:-2]) + [
            ('turn_pressure', 'Which decision under pressure would you handle differently? What did you know at the time?'),
            ('ending', 'What do you know about the tournament outcome, and how did you learn it? Say if you do not know.'),
        ]
        output = {}
        for seat, player in self.agents.items():
            qna = []
            for topic, question in questions:
                response = self.ask(seat, f'Private season-end interview. {question}\n'
                                    'Respond with answer and scratchpad_update (null or object).',
                                    {'answer': '', 'scratchpad_update': None}, 'interviewee_answer',
                                    followup_tag=f'{seat}:{topic}')
                qna.append({'question': question, 'answer': response['answer']})
                self.memory.apply_scratchpad_update(seat, response.get('scratchpad_update'))
            output[seat] = {'name': player['display_name'], 'questions': qna}
            self.log_event({'event_type': 'FOLLOWUP_INTERVIEW', 'agent_id': seat, 'questions': len(qna)})
        return output

    def play(self):
        self.memory.shared_facts.append('This tournament uses ranking, isolated discussions and match results. Phase rules are announced by the referee.')
        counts = {1: 6, 2: 4, 3: 2, 4: 2}
        for day in range(1, 5):
            self.day = day
            if day == 4:
                self.return_round()
            expected = {1: 8, 2: 6, 3: 4, 4: 4}[day]
            if len(self.alive_ids()) != expected:
                raise RuntimeError(f'Wrong opening roster on Day {day}.')
            last, loser = self.regular_day()
            if len(self.alive_ids()) != counts[day]:
                raise RuntimeError(f'Wrong closing roster on Day {day}.')
            self.log_event({'event_type': 'DAY_FINISHED', 'main_elimination': last,
                            'prison_elimination': loser, 'survivors': self.alive_ids()})
            self.memory.roll_over_day(day, list(self.agents), self.llm, None)
            self.save_checkpoint()
        self.day = 5
        self.finale()
        self.log_event({'event_type': 'DAY_FINISHED', 'survivors': self.alive_ids()})
        return self.season_interviews()
