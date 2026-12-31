"""Nine-seat prison season with sealed choices and three independent revival heats."""

import math

from mixed_referee import MixedReferee
from prison_format import ADVANTAGES, one_hand_indian_poker, prison_duelists
from tournament.sudden_death import ADVANTAGES as REPLAY_ADVANTAGES


MAIN = {1: 'fruit_store', 2: 'abundance_and_famine', 3: 'doubt_yutnori', 4: 'seed_poker'}
PRISON = {1: 'indian_poker', 2: 'indian_holdem', 3: 'betting_rps', 4: 'coop_holdem'}
QUALIFIER = 'doubt_yutnori'
FINALE = ('indian_poker', 'indian_holdem', 'double_sided_poker')
REVIVAL = 'scamming_horse_race'
COUNTS = (9, 7, 5, 5)
PERSONALITY_HEADER = 'Your private playing style:'
RANK_BONUS = frozenset(('fruit_store', 'abundance_and_famine', 'indian_poker'))
REVIVAL_RULES = (
    'One match with three heats. Each heat independently redraws the five-horse order and all private clues. '
    'Share, withhold, or misstate your clue before wagers lock. Everyone wagers three race chips on one horse. '
    'First pays +9, second +3, and any other choice costs 3. Scores add across heats. '
    'Higher total advances. Equal totals use more winning picks, then a seeded order. '
    'One Piece buys a second verified clue in the first heat.'
)


def qualification(ranking, day):
    if day == 4:
        return ranking[:1], ranking[1:-1]
    half = len(ranking) // 2
    return ranking[:half - 1], ranking[-half:-1]


class ThreeModelReferee(MixedReferee):
    def __init__(self, config, run_dir, *, personality_briefs=None):
        super().__init__(config, run_dir)
        self.personality_briefs = personality_briefs or {}

    def contestant_system_prompt(self, ag, venue='roam', game_meta=None, active_booth=False):
        base = super().contestant_system_prompt(ag, venue, game_meta, active_booth)
        brief = self.personality_briefs.get(ag['seat_id'])
        if not brief:
            return base
        return (
            f'{base.rstrip()}\n\n{PERSONALITY_HEADER}\n{brief}\n'
            'Aim to win within the rules. Treat this as a preference and adapt to what happens. '
            'Keep this brief private. Make your own decision on every turn.'
        )

    @staticmethod
    def rules(meta):
        rules = dict(meta.get('rules') or {})
        game = meta['id']
        if game == REVIVAL:
            return REVIVAL_RULES
        if game == 'doubt_yutnori':
            rules['winCondition'] = (
                'First to step 20, or furthest after 61 resolved rolls. The table move counter counts '
                'each roll, declaration and challenge separately. Final distance, rather than chips, ranks the table.'
            )
        if game == 'coop_holdem':
            rules['special'] = (
                'The board can pair for everyone. At showdown count the largest repeated rank among all five cards. '
                'Ties use 5 × higher hole card + lower hole card. A raise adds five to the pot. '
                'It leaves the next seat’s call cost at two, or their remaining chips if lower.'
            )
        if game == 'double_sided_poker':
            rules['special'] = (rules.get('special') or '') + (
                ' If an opponent folds against Both, the player who chose Both wins the pot '
                'and up to ten additional chips from the folder.'
            )
        if game in RANK_BONUS:
            rules['winCondition'] = (rules.get('winCondition') or '') + (
                ' A purchased ranking point is already earned but appears only in the referee’s final ranking.'
            )
        return MixedReferee.rules({**meta, 'rules': rules})

    def offer_upgrade(self, game, players):
        if game == REVIVAL:
            benefit = 'a second verified clue in the first heat'
        elif game in RANK_BONUS:
            benefit = 'one point added to the final match score'
        else:
            benefit = ADVANTAGES[game]
        purchased = []
        for seat in players:
            if self.agents[seat]['pieces'] < 1:
                continue
            buy = self.choose(seat, f'One Piece buys {benefit}. This is the only purchase for this match.',
                              ['Keep the Piece', 'Buy'])
            if buy:
                self.agents[seat]['pieces'] -= 1
                purchased.append(seat)
                self.log_event({'event_type': 'ADVANTAGE_PURCHASE', 'seat': seat, 'game_id': game,
                                'cost': 1, 'benefit': benefit})
        if purchased:
            names = self.names_map()
            self.announce(f'{", ".join(names[p] for p in purchased)} bought {benefit}.', players)
        return purchased

    def play_table(self, game, players, purchased, *, replay_for=None, heat=None):
        meta = self.adapter.catalog[game]
        names = self.names_map()
        roster = [{'id': seat, 'displayName': names[seat]} for seat in players]
        self.rng.shuffle(roster)
        seed = self.rng.randrange(1, 2**31)
        params = {'gameId': game, 'players': roster, 'seed': seed, 'venueMode': meta['venue_mode'],
                  'replayAdvantageFor': replay_for}
        if heat is not None:
            params['config'] = {'rounds': 1}
        elif game not in RANK_BONUS:
            params['startingBonusRecipients'] = purchased
        info = self.adapter._rpc('create_match', params)
        handle = {'session_id': info['sessionId'], 'backend': 'node_js', 'meta': meta,
                  'duel_action_limit': len(players) == 2}
        self.log_event({'event_type': 'ENGINE_SETUP', 'game_id': game, 'seat_order': [p['id'] for p in roster],
                        'seed': seed, 'heat': heat, 'replay_for': replay_for})
        self.llm.reset_duel_views(players)
        try:
            if heat == 1 and purchased:
                clues = {seat: self.adapter.get_player_context(handle, seat)['view']['myClue'] for seat in players}
                for seat in purchased:
                    extra = self.rng.choice(sorted(set(clues.values()) - {clues[seat]}))
                    self.announce(f'Your purchased, verified clue for heat 1 is: {extra}', [seat],
                                  'PRIVATE_CLUE', seat=seat, clue=extra)
            self._run_seated_table_match(handle, participants=players)
            info = self.adapter.get_turn_info(handle)
            if not info['terminal']:
                return {}
            scores = info['results']['scores']
            if set(scores) != set(players) or any(not math.isfinite(v) for v in scores.values()):
                raise RuntimeError(f'Invalid scores from {game}.')
            return scores
        finally:
            self.adapter.destroy_match(handle)

    def match(self, game, players, title, kind):
        names = self.names_map()
        meta = self.adapter.catalog[game]
        self.announce(f'{title}. {meta["name"]}. Players: {", ".join(names[p] for p in players)}. '
                      + self.rules(meta), players, 'MATCH_START', game_id=game, match_kind=kind, players=players)
        duel = len(players) == 2
        if duel:
            self.announce('At the action limit, an unfinished table is a draw. One replay follows a draw. '
                          'Second-draw priority is announced before the replay.', players)
        bought = self.offer_upgrade(game, players)

        def attempt(replay_for=None):
            raw = self.play_table(game, players, bought, replay_for=replay_for)
            scores = {p: v + int(game in RANK_BONUS and p in bought) for p, v in raw.items()}
            winners = [p for p in scores if scores[p] == max(scores.values())]
            return raw, scores, winners

        raw, scores, winners = attempt()
        attempts, decided_by = 1, 'game'
        if duel and len(winners) != 1:
            self.log_event({'event_type': 'DUEL_DRAW', 'game_id': game, 'attempt': 1, 'scores': scores})
            priority = self.rng.choice(players)
            beneficiary = next(p for p in players if p != priority)
            self.announce(f'Draw. {names[priority]} advances on a second draw. '
                          f'{names[beneficiary]} will {REPLAY_ADVANTAGES[game]}.', players,
                          'DUEL_REPLAY', game_id=game, draw_priority=priority, advantage_for=beneficiary)
            raw, scores, winners = attempt(beneficiary)
            attempts = 2
            if len(winners) != 1:
                self.log_event({'event_type': 'DUEL_DRAW', 'game_id': game, 'attempt': 2, 'scores': scores})
                winners, decided_by = [priority], 'draw_priority'
        return {'event_type': 'MATCH_RESULT', 'game_id': game, 'match_kind': kind, 'title': title,
                'participants': list(players), 'scores': scores, 'raw_scores': raw, 'winners': winners,
                'upgrades': bought, 'attempts': attempts, 'decided_by': decided_by}

    def bottom(self, result):
        scores = result['scores']
        lowest = min(scores.values())
        tied = [seat for seat, score in scores.items() if score == lowest]
        return one_hand_indian_poker(self, tied) if len(tied) > 1 else tied[0]

    def return_round(self):
        entrants = [seat for seat in self.agents if not self.agents[seat]['alive']]
        if len(entrants) != 6 or len(self.alive_ids()) != 3:
            raise RuntimeError('Day 4 requires six eliminated contestants and three active contestants.')
        names = self.names_map()
        self.announce('Surprise. Six eliminated contestants play one revival match. The top two return.',
                      self.agents, 'REVIVAL_REVEAL', entrants=entrants)
        original = {p: (self.agents[p]['eliminated_day'], self.agents[p]['elimination_reason']) for p in entrants}
        for p in entrants:
            self.agents[p]['alive'] = True
        self.announce(REVIVAL_RULES, entrants, 'MATCH_START', game_id=REVIVAL, match_kind='revival', players=entrants)
        self.talk({'Revival room': entrants}, 10, 'Revival strategy')
        bought = self.offer_upgrade(REVIVAL, entrants)
        totals = dict.fromkeys(entrants, 10)
        hits = dict.fromkeys(entrants, 0)
        for heat in range(1, 4):
            self.announce(f'Heat {heat} of 3. This heat has a new draw and new clues.', entrants)
            changes = {p: score - 10 for p, score in self.play_table(REVIVAL, entrants, bought, heat=heat).items()}
            if set(changes) != set(entrants) or set(changes.values()) - {-3, 3, 9}:
                raise RuntimeError('Invalid revival heat payout.')
            for p, change in changes.items():
                totals[p] += change
                hits[p] += int(change == 9)
            self.announce('Heat result and running totals. ' + ', '.join(
                f'{names[p]} {changes[p]:+d} ({totals[p]})' for p in entrants), entrants,
                'REVIVAL_HEAT_RESULT', heat=heat, changes=changes, totals=dict(totals))
        ranking = list(entrants)
        self.rng.shuffle(ranking)
        ranking.sort(key=lambda p: (totals[p], hits[p]), reverse=True)
        returned = ranking[:2]
        self.result_notice({'event_type': 'MATCH_RESULT', 'game_id': REVIVAL, 'match_kind': 'revival',
                            'title': 'Revival match', 'scores': totals, 'first_place_picks': hits,
                            'participants': entrants, 'ranking': ranking, 'winners': returned}, self.agents)
        for p in entrants:
            if p in returned:
                self.agents[p].update(alive=True, eliminated_day=None, elimination_reason=None)
            else:
                day, reason = original[p]
                self.agents[p].update(alive=False, eliminated_day=day, elimination_reason=reason)
        self.announce(f'{", ".join(names[p] for p in returned)} have returned.', self.agents,
                      'REVIVAL_RESULT', returned=returned, ranking=ranking)
        self.interview(returned, 'post_match')

    def regular_day(self):
        names = self.names_map()
        active = self.alive_ids()
        game = MAIN[self.day]
        self.announce('Morning Pieces. ' + ', '.join(f'{names[p]} {self.agents[p]["pieces"]}' for p in active),
                      active, 'MORNING_PIECE_BOARD', pieces={p: self.agents[p]['pieces'] for p in active})
        opening = (
            'Only first place gains immunity. All three other survivors play the prison match. '
            'There is no Proof of Alliance today. Exact bottom-score ties in prison use a seeded order.'
            if self.day == 4 else
            'Round down when taking half the roster. Top half minus one gain immunity. The surviving bottom half '
            'goes to prison. First place can move one prisoner to dorm talks. If there are fewer than two '
            'prisoners after talks, the lowest nonimmune dorm players can be called, with the rescued seat called last.'
        )
        self.announce(f'Today’s Main Match is {self.adapter.catalog[game]["name"]}. '
                      'Last place leaves. A tie for last is resolved in one hand of Indian Poker. '
                      'Other exact score ties use a seeded order. First earns two Pieces. ' + opening + '\n' +
                      self.rules(self.adapter.catalog[game]), active, 'MAIN_MATCH_ANNOUNCED', game_id=game)
        self.talk({'Main Hall': active}, 15, 'Pre-Main Match discussion')
        result = self.match(game, active, 'Main Match', 'main_match')
        self.result_notice(result, active)
        last = self.bottom(result)
        ranking = [p for p in self.ranked(result['scores'], active) if p != last] + [last]
        self.today_ranking, self.today_main_game_id = ranking, game
        top = ranking[0]
        self.agents[top]['pieces'] += 2
        self.agents[top]['main_match_wins'] += 1
        self.eliminate(last, f'Last place in the Day {self.day} Main Match.')
        active = self.alive_ids()
        immune, prisoners = qualification(ranking, self.day)
        self.announce(f'{names[top]} earned two Pieces. Immune: {", ".join(names[p] for p in immune)}.',
                      active, 'MAIN_MATCH_QUALIFICATION', ranking=ranking, immune=immune, prisoners=list(prisoners))
        self.interview([top], 'post_match')
        saved = None
        if self.day < 4:
            saved = prisoners.pop(self.choose(top, 'Use Proof of Alliance to move one prisoner to dorm talks.',
                                             [names[p] for p in prisoners]))
            self.announce(f'{names[top]} moved {names[saved]} to the dorm.', active,
                          'PROOF_OF_ALLIANCE', actor=top, saved=saved)
        self.quarters(active, prisoners, 10, 'Before the prison death match')
        entrants = prisoners if self.day == 4 else prison_duelists(ranking, immune, prisoners, saved)
        self.world.gamemaster_assign_quarters(active, entrants)
        self.announce('Prison match entrants: ' + ', '.join(names[p] for p in entrants), active,
                      'PRISON_DUEL_SELECTION', duelists=entrants, summoned=[p for p in entrants if p not in prisoners])
        duel = self.match(PRISON[self.day], entrants, 'Prison Death Match', 'prison_duel')
        prison_ranking = self.ranked(duel['scores'], entrants) if self.day == 4 else (
            duel['winners'] + [p for p in entrants if p not in duel['winners']])
        duel['ranking'] = prison_ranking
        self.result_notice(duel, active)
        winner, loser = prison_ranking[0], prison_ranking[-1]
        self.agents[winner]['duel_wins'] += 1
        self.eliminate(loser, f'Last place in the Day {self.day} Prison Death Match.')
        active = self.alive_ids()
        self.quarters(active, [p for p in entrants if p in active], 30, 'After the prison death match')
        self.interview(active, 'final_interview')
        return last, loser

    def quarters(self, active, prisoners, minutes, name):
        self.world.gamemaster_assign_quarters(active, prisoners)
        self.talk({'Dorm': [p for p in active if p not in prisoners], 'Prison': prisoners}, minutes, name)

    def finale(self):
        active = self.alive_ids()
        if len(active) != 3:
            raise RuntimeError('Day 5 requires three contestants for the final qualifier.')
        names = self.names_map()
        self.announce('Day 5 Main Match. The top two reach the final. One Indian Poker hand resolves any last-place tie. '
                      + self.rules(self.adapter.catalog[QUALIFIER]), active)
        self.talk({'Main Hall': active}, 15, 'Pre-qualifier discussion')
        result = self.match(QUALIFIER, active, 'Day 5 Main Match', 'qualifier')
        self.result_notice(result, active)
        last = self.bottom(result)
        self.eliminate(last, 'Last place in the Day 5 Main Match.')
        finalists = self.alive_ids()
        self.announce('All three final games will be played. The player with more wins is champion.', finalists)
        self.talk({'Finalists': finalists}, 10, 'Pre-finale discussion')
        totals = dict.fromkeys(finalists, 0)
        for game in FINALE:
            result = self.match(game, finalists, 'Grand Finale', 'finale')
            totals[result['winners'][0]] += 1
            self.result_notice(result, finalists)
        winner, runner_up = sorted(finalists, key=totals.get, reverse=True)
        self.champion_id = winner
        self.announce(f'{names[winner]} is champion, {totals[winner]}–{totals[runner_up]} over {names[runner_up]}.',
                      finalists, 'TOURNAMENT_CHAMPION', champion_id=winner, finale_score=totals)
        self.talk({'Finalists': finalists}, 30, 'After the finale')
        self.eliminate(runner_up, 'Finished as the runner-up.')

    def play(self):
        self.memory.shared_facts.append('Pieces pay for game advantages or voluntary same-room transfers. '
                                        'A zero balance never eliminates anyone. Rules arrive as phases begin.')
        for day, size in enumerate(COUNTS, 1):
            self.day = day
            if day == 4:
                self.return_round()
            if len(self.alive_ids()) != size:
                raise RuntimeError(f'Wrong opening roster on Day {day}.')
            main_loser, prison_loser = self.regular_day()
            if len(self.alive_ids()) != size - 2:
                raise RuntimeError(f'Wrong closing roster on Day {day}.')
            self.log_event({'event_type': 'DAY_FINISHED', 'main_elimination': main_loser,
                            'prison_elimination': prison_loser, 'survivors': self.alive_ids()})
            self.memory.roll_over_day(day, list(self.agents), self.llm, None)
            self.save_checkpoint()
        self.day = 5
        self.finale()
        self.log_event({'event_type': 'DAY_FINISHED', 'survivors': self.alive_ids()})
        return self.season_interviews()
