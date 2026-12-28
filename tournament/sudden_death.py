"""Tournament replay rules for the current two-player catalog."""

ADVANTAGES = {
    "black_and_white": "respond to the opening tile after seeing its color",
    "black_and_white_2": "start with two extra bidding points",
    "betting_black_and_white": "start with one chip available to borrow or keep",
    "indian_poker": "start with one extra chip",
    "indian_holdem": "start with one extra chip",
    "double_sided_poker": "start with one extra chip",
    "betting_rps": "choose the opening play/bet role",
    "sun_moon_star": "start with one extra chip",
    "number_chess": "make the opening move",
    "quattro": "privately see one card from the opponent's opening hand",
    "twelve_chess": "start with one extra man in reserve",
    "strategy_yutnori": "start with one token one space ahead",
    "laser_chess": "make the opening move",
    "nine_mens_morris": "place the first stone",
}

# Each terminal Monorail path explicitly awards a winner. Its board fills or a
# challenge ends the game, so no sudden-death setup is needed.
DECISIVE_DUELS = {"monorail"}
