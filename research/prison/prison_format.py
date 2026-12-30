"""Roster rules and the single-hand bottom-score tiebreak for this season."""

MAIN_GAMES = {1: 'stormy_stock_market', 2: 'coop_holdem', 3: 'doubt_yutnori', 4: 'seed_poker'}
PRISON_GAMES = {1: 'betting_rps', 2: 'indian_holdem', 3: 'betting_black_and_white', 4: 'double_sided_poker'}
FINALE_GAMES = ('indian_holdem', 'betting_black_and_white', 'double_sided_poker')
ADVANTAGES = {
    'stormy_stock_market': 'one extra opening cash',
    'coop_holdem': 'one extra opening game chip',
    'doubt_yutnori': 'a one-step head start on the track',
    'seed_poker': 'one extra opening game chip',
    'scamming_horse_race': 'one extra opening betting chip',
    'betting_rps': 'one extra opening game chip',
    'indian_holdem': 'one extra opening game chip',
    'betting_black_and_white': 'one extra banked chip',
    'double_sided_poker': 'one extra opening game chip',
}


def qualification(ranking, day):
    """Return immune seats and surviving prisoners after the last seat leaves."""
    half = len(ranking) // 2
    immunity = ranking[:1 if day == 4 else half - 1]
    return immunity, ranking[1 if day == 4 else half:-1]


def prison_duelists(ranking, immunity, prisoners, saved):
    """Fill short prison tables from the lowest non-immune active dorm players."""
    active = ranking[:-1]
    current = list(reversed(prisoners))
    available = [p for p in reversed(active) if p not in immunity and p not in current]
    available.sort(key=lambda p: p == saved)
    if len(current) < 2:
        current.extend(available[:2 - len(current)])
    if len(current) < 2:
        raise ValueError('The prison match requires two non-immune survivors.')
    return current[:2]


def one_hand_indian_poker(referee, tied):
    """One scaled Indian Poker hand selects exactly one of up to eight tied seats."""
    order = list(tied)
    referee.rng.shuffle(order)
    cards = dict(zip(order, referee.rng.sample(range(1, 11), len(order))))
    ante = {seat: 1 for seat in order}
    bankroll = 5
    active = list(order)
    pending = list(order)
    current_bet = 1
    limit = 3
    names = referee.names_map()
    referee.announce(
        'Bottom-score tie. The tied players play one hand of Indian Poker. Each sees the other forehead '
        'cards but their own card stays hidden. The hand starts with five game chips each, a one-chip '
        'ante, and a maximum total wager of three. Highest active card wins the pot. The lowest '
        'ending stack is eliminated. Equal ending stacks are ordered by lower forehead card. '
        'All cards have distinct values. The seating order and cards are seeded.',
        tied, 'BOTTOM_TIE_START', players=order,
    )
    while len(active) > 1 and pending:
        seat = pending.pop(0)
        actions = ['Match the current bet', 'Fold']
        if current_bet < limit:
            actions.append('Raise the current bet by one chip')
        visible = ', '.join(f'{names[p]} {cards[p]}' for p in order if p != seat)
        position = order.index(seat)
        decision = referee.choose(
            seat,
            f'Indian Poker one-hand tiebreak. Cards you see: {visible}. Your card is hidden. '
            f'Total bet to match: {current_bet}. You have paid {ante[seat]}. '
            f'Active players: {", ".join(names[p] for p in active)}.',
            actions,
        )
        if decision == 1:
            active.remove(seat)
        else:
            if decision == 2:
                current_bet += 1
                order_after = order[position + 1:] + order[:position]
                pending = [p for p in order_after if p in active]
            ante[seat] = current_bet
        action_notice = f'{names[seat]}: {actions[decision]}. Total paid {ante[seat]}.'
        for player in tied:
            referee.memory.witness(player, action_notice)
        referee.log_event({'event_type': 'BOTTOM_TIE_ACTION', 'seat': seat, 'action': actions[decision],
                           'paid': ante[seat]})
    winner = max(active, key=cards.get)
    scores = {seat: bankroll - ante[seat] for seat in order}
    scores[winner] += sum(ante.values())
    loser = min(order, key=lambda seat: (scores[seat], cards[seat]))
    referee.announce(
        f'Indian Poker tiebreak finished. Finishing stacks: '
        f'{", ".join(f"{names[p]} {scores[p]}" for p in order)}. '
        f'{names[loser]} is the Main Match elimination.',
        referee.alive_ids(), 'BOTTOM_TIE_RESULT', game_id='indian_poker',
        scores=scores, cards=cards, winner=winner, loser=loser, hands=1,
    )
    return loser
