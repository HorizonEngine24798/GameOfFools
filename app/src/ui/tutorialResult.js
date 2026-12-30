import { VIEWER } from './tutorialScenario.js';

const cell = (index) => String.fromCharCode(65 + index);
const square = ([row, column]) => `${cell(column)}${row + 1}`;
const describeCard = ({ color, num }) => `${color} ${num}`;
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

function pair(label, value, tone = '') {
  return { label, value, tone };
}

function result(title, text, ...facts) {
  return { title, text, facts };
}

// Every comparison comes from a resolved move in the staged match. Board renderers still
// receive the learner's normal view, including hidden tiles and unrevealed roles.
export function explainResult({ gameId, frames, transcript }) {
  const start = frames[0].view;
  const end = frames.at(-1).view;
  const previous = frames.at(-2).view;
  const yours = transcript.filter(({ actor }) => actor === VIEWER);
  const first = yours[0].action;
  const last = yours.at(-1).action;
  const enemy = start.players[1].id;
  const events = transcript.flatMap(({ events: list }) => list);
  const event = (type) => events.findLast((item) => item.type === type);
  const name = (id) => start.players.find((player) => player.id === id)?.displayName || 'Tie';
  const history = end.history?.at(-1);
  const points = (id = VIEWER) => end.scores[id] - start.scores[id];

  switch (gameId) {
    case 'signal_ledger':
      return result('A scan catches the bluff',
        `The opponent spent two credits to see ${history.value % 2 ? 'odd' : 'even'}. Your announcement had the opposite parity, so they challenged and earned three points and one credit.`,
        pair('Your announcement', history.claim), pair('Revealed number', history.value),
        pair('Opponent’s credits', `${start.credits[enemy]} → ${end.credits[enemy]}`));
    case 'relay_grid': {
      const north = history.routes.find(({ route }) => route === 'North');
      return result('Your team wins North',
        `Your 3-power tile beats the orange team’s 2 on North. Your teammate also claims Central with no opposition. Orange takes South.`,
        pair('North strength', north.strength.join('–')), pair('Blue points', history.points[0]),
        pair('Orange points', history.points[1]));
    }
    case 'black_and_white': {
      const mine = history.plays[VIEWER].tile;
      const theirs = history.plays[enemy].color;
      const possible = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((value) => value > mine && value % 2 === (theirs === 'white' ? 1 : 0));
      return result('The higher number wins',
        `Their ${theirs} tile beat your ${mine}, so it could be ${possible.join(' or ')}. The opponent gets one point and leads next.`,
        pair('Your black tile', mine, 'black'), pair('Their white tile', '?', 'white'), pair('Opponent’s score', end.scores[enemy], 'gain'));
    }
    case 'black_and_white_2':
      return result('The higher bid wins, and both players pay',
        `Both bids showed white. The opponent bid more than your ${first.amount}, so they win the round. Their exact spend stays hidden.`,
        pair('Your spend', first.amount), pair('Your remaining points', end.points[VIEWER]), pair('Their lamp bars', end.lamps[enemy]), pair('Their round wins', end.wins[enemy], 'gain'));
    case 'betting_black_and_white':
      return result('Matching reveals both tiles',
        `Your opening bet was ${history.b0} and the other bet was ${history.b1}. You matched it. Both tiles are ${history.tiles[VIEWER]}, so the chips in the pot are split.`,
        pair('Your tile', history.tiles[VIEWER], 'black'), pair('Their tile', history.tiles[enemy], 'black'), pair('You collect', end.wonChips[VIEWER], 'gain'));
    case 'indian_poker': {
      const deal = end.lastResolution;
      return result('Compare the cards from the hand you just watched',
        `Checking cost zero. At the reveal your ${deal.cards[VIEWER]} beat ${deal.cards[enemy]}, so you took the ${deal.potWon} chips already in the pot.`,
        pair('Your revealed card', deal.cards[VIEWER], 'white'), pair('Opponent’s revealed card', deal.cards[enemy], 'white'), pair('Chips won', deal.potWon, 'gain'));
    }
    case 'indian_holdem': {
      const deal = end.lastResolution;
      return result('Add one hidden card to the two shared cards',
        `Both hands have the same rank and the same highest card. The opponent’s ${deal.cards[enemy]} beats your ${deal.cards[VIEWER]} on the next comparison.`,
        pair('Shared cards', deal.community.join(' · '), 'white'),
        pair('Your card', deal.cards[VIEWER], 'white'), pair('Their card', deal.cards[enemy], 'white'), pair('Hand winner', name(deal.winnerId), 'gain'));
    }
    case 'double_sided_poker':
      return result('Compare only the chosen sides',
        `Both players chose Front. The other side of each card stays out of the comparison. Your higher front takes the pot.`,
        pair('Your front', start.visibleCards[VIEWER].front, 'white'), pair('Opponent’s front', start.visibleCards[enemy].front, 'white'),
        pair('Hand winner', name(event('SHOWDOWN').winnerId), 'gain'));
    case 'betting_rps': {
      const round = event('ROUND_RESOLVED').entry;
      return result('Matching signs draw',
        `The spectator revealed ${round.specSign}, matching your sign. The opponent backed a player win, so a draw returns their stake without a profit.`,
        pair('Your sign', round.chosenSign, 'white'), pair('Spectator', round.specSign, 'white'), pair('Round result', round.outcome), pair('Bettor’s stake', 'Returned'));
    }
    case 'twelve_chess':
      return result('Land on the opposing King',
        `Two forward moves took your Man to ${square(last.to)}, the square occupied by the opposing King. The capture ends the match immediately.`,
        pair('Your first move', square(first.to)), pair('Capture square', square(last.to), 'loss'), pair('Match winner', name(end.winnerId), 'gain'));
    case 'monorail':
      return result('The last two pieces close the loop',
        'Follow the track from either station piece. Every opening connects and the path returns to the start. All placed pieces belong to the same loop.',
        pair('Placed tiles', Object.keys(end.board).length), pair('Open track ends', 0), pair('Match winner', name(end.winnerId), 'gain'));
    case 'quattro': {
      const out = start.visibleHands[VIEWER][first.handIdx];
      const incoming = start.pool[first.poolIdx];
      const hand = end.visibleHands[VIEWER];
      const colors = new Set(hand.map((card) => card.color)).size;
      const numbers = new Set(hand.map((card) => card.num)).size;
      const valid = colors === 4 && numbers === 4;
      return result('Check colors and numbers after a swap',
        valid ? 'This hand has four different colors and numbers. It would score the sum if the game ended now.'
          : 'This hand still has a repeated color or number. It would score zero if the game ended now.',
        pair('Gave up', describeCard(out)), pair('Took', describeCard(incoming), 'white'),
        pair('Different colors', `${colors} / 4`), pair('Different numbers', `${numbers} / 4`));
    }
    case 'gyul_hap': {
      const trio = first.indices.map((index) => start.cards[index]);
      return result('Check each feature separately',
        'All three shapes differ, all three colors differ, and all three backgrounds differ. Each feature passes its own check, so the set scores a point.',
        pair('Shapes', trio.map(({ shape }) => shape).join(' · ')), pair('Colors', trio.map(({ color }) => color).join(' · ')),
        pair('Backgrounds', trio.map(({ bg }) => bg).join(' · ')), pair('Your points', `+${points()}`, 'gain'));
    }
    case 'same_picture_number_hunt': {
      const match = history;
      return result('Matching tiles stay face up',
        'The two locations show the same picture. You gain one point and keep your turn.',
        ...match.indices.map((index, i) => pair(`Tile ${cell(index)}`, match.items[i].sym, 'white')), pair('Your points', `+${points()}`, 'gain'));
    }
    case 'memory_maze': {
      const walk = history;
      const wall = walk.hitWallEdge.split('-').map((position) => square(position.split(',').map(Number))).join(' / ');
      return result('The hidden wall sends your runner back',
        'Your route hit the marked wall. The wall stays visible for later turns and your runner returns to the start.',
        pair('Attempted route', last.steps.map((step) => ({ U: 'Up', D: 'Down', L: 'Left', R: 'Right' })[step]).join(' · ')), pair('Wall between', wall, 'loss'), pair('Back at start', square(walk.to)));
    }
    case 'laser_chess':
      return result('The beam fires immediately after the rotation',
        'The red trace shows the path after your turn. It ends without reaching a King, so play continues.',
        pair('Mirror', square(first.at)), pair('Rotation', '90°'), pair('Beam', 'Follow the red trace'), pair('Kings hit', 0));
    case 'mystery_sign': {
      const hint = event('HINT');
      return result('The test gives one piece of evidence',
        'Keep any formula that gives the displayed answer with these inputs. Test another pair before guessing if several formulas still fit.',
        pair('First input', hint.a), pair('Second input', hint.b), pair('Machine answer', hint.out, 'gain'));
    }
    case 'number_chess':
      return result('The lower piece wins this battle',
        'Your attack came from a pink square, so it uses the minus rule. Your 7 defeats their 10. Without a pink square their total of 17 would favor the higher number.',
        pair('Your soldier', 7, 'white'), pair('Their soldier', 10, 'white'), pair('Pink starting square', square(last.from)), pair('Pieces they lost', start.scores[enemy] - end.scores[enemy], 'gain'));
    case 'sun_moon_star':
      return result('A winning bet returns three times its stake',
        `The cup showed ${history.cup}. Your Sun bet loses one chip. The opponent put two on Moon and gets six back, for a net gain of four.`,
        pair('Your bet', '1 on Sun'), pair('Cup', history.cup, 'white'), pair('Their bet', '2 on Moon'), pair('Their balance', end.chips[enemy], 'gain'));
    case 'strategy_yutnori':
      return result('The throw sets the token’s move',
        `${history.roll} moves this token ${history.to - history.from} spaces. The other token stays at Start. Both tokens have to finish to win.`,
        pair('Throw', history.roll), pair('From', history.from), pair('To', history.to, 'gain'));
    case 'nine_mens_morris':
      return result('A line of three earns a removal',
        'Your first three stones line up across the top of the outer square. That mill earned a removal, so the opponent now has eight stones left.',
        pair('Connected stones', 3), pair('Opponent before', start.scores[enemy]), pair('Opponent after', end.scores[enemy], 'loss'));
    case 'hexagon': {
      const numbers = last.indices.map((index) => start.digits[index]);
      return result('A straight line reaches the target',
        `The three cells you studied add to ${end.targetSum}. A new straight line with that total earns one point.`,
        ...last.indices.map((index, i) => pair(cell(index), numbers[i], 'white')),
        pair('Your points', `+${points()}`, 'gain'));
    }
    case 'minus_auction':
      return result('Passing puts a chip on the cube',
        `You paid one to pass. ${name(history.playerId)} takes a −${history.cube} cube and collects the chip left on it. Taking also keeps the turn.`,
        pair('Your chips before', start.chips[VIEWER]), pair('Your chips now', end.chips[VIEWER]),
        pair('Cube taken', `−${history.cube}`, 'loss'), pair('Chip collected', history.gainedChips, 'gain'));
    case 'chain_auction': {
      const lot = event('LOT_WON').lot;
      return result('Only the winning bidder pays',
        `You outbid the others and add the ${lot.val} tile to your equation. Five coins cost ten points of the savings bonus. Compare that cost with the new equation score.`,
        pair('Your bid', first.amount), pair('Tile won', lot.val, 'white'), pair('Coins left', end.coins[VIEWER]), pair('Your total', `${start.scores[VIEWER]} → ${end.scores[VIEWER]}`));
    }
    case 'expression_auction':
      return result('A tied high bid cancels out',
        'Two players spent 10. Neither gets the tile. Your 8 is the highest value used once, so you take it. All three bid cubes are spent.',
        pair('Your cube', first.cube, 'gain'), pair('Player 2', 10, 'loss'), pair('Player 3', 10, 'loss'), pair('Tile won', start.currentLot.val, 'white'));
    case 'five_five_game':
      return result('An exact split earns a point',
        `Five guests answer yes to ${history.trait} and five answer no. That adds one point. A miss would show only that the split was inexact.`,
        pair('Yes', 5), pair('No', 5), pair('Your points', `+${points()}`, 'gain'));
    case 'seed_poker': {
      const { cards, seeds } = transcript.at(-1).reveal;
      const ranked = Object.entries(cards).sort((a, b) => a[1] - b[1]);
      const values = seeds.slice().sort((a, b) => b - a);
      const winner = event('ROUND_WIN').winnerId;
      return result('Lowest private card gets the highest seed',
        `Match the private cards in ascending order to the seeds in descending order. Add the two numbers in each pair. ${name(winner)} has the largest total.`,
        ...ranked.map(([id, value], idx) => pair(name(id), `${value} + ${values[idx]} = ${value + values[idx]}`, id === winner ? 'gain' : '')));
    }
    case 'coop_holdem': {
      const { hole, community } = transcript.at(-1).reveal;
      const winner = event('ROUND_WIN').winnerId;
      const describe = (id) => {
        const matches = [...hole[id], ...community].filter((value, i, cards) => cards.indexOf(value) !== i);
        return `${hole[id].join(' · ')} · ${matches.length ? `pair of ${matches[0]}s` : 'high card'}`;
      };
      return result('Compare the hands from the resolved pot',
        `Combine each seat’s two private cards with the three shared cards. ${name(winner)} wins the hand. Equal ranks are settled by five times the higher private card plus the lower one.`,
        pair('Shared cards', community.join(' · '), 'white'), ...start.players.map(({ id }) => pair(name(id), describe(id), id === winner ? 'gain' : '')));
    }
    case 'how_much': {
      const { target, bestBid } = history;
      return result('Closest valid bid wins',
        `Your $${bestBid} bid is below the $${target} ceiling. The larger bid is over the ceiling and scores zero. Your winning bid adds its full amount to your score.`,
        pair('Your bid', first.price, 'gain'), pair('Other high bid', transcript[1].action.price, 'loss'),
        pair('Hidden ceiling', target), pair('Your points', `+${points()}`, 'gain'));
    }
    case 'doubt_yutnori': {
      const actual = frames[1].view.secretRoll;
      return result('Doubt catches a false claim',
        `You claimed ${last.val}. The die showed ${actual}. The challenger caught the mismatch, so your runner returns to Start.`,
        pair('Private roll', actual), pair('Public claim', last.val, 'loss'), pair('Challenger', name(history.doubtedBy)), pair('Your position', end.pos[VIEWER]));
    }
    case 'equation_hi_lo': {
      const { pot, highHand } = transcript.at(-1).reveal;
      return result('High and Low each pay a share',
        `You chose High and Player 2 chose Low. Each wins their own target and receives ${Math.floor(pot / 2)} chips from the pot. The remaining odd chip is unawarded.`,
        pair('Your numbers', highHand.join(' · '), 'white'), pair('Your target', 20), pair('Their target', 1), pair('Each share', Math.floor(pot / 2), 'gain'));
    }
    case 'formula_game':
      return result('The new number improves your equation score',
        'The drawn number joins your existing tiles. The game recalculates the closest result it can make to 37 with the tiles you own.',
        pair('Numbers before', start.nums[VIEWER].join(' · ')), pair('Numbers after', end.nums[VIEWER].join(' · '), 'white'),
        pair('Score before', start.scores[VIEWER]), pair('Score now', end.scores[VIEWER], 'gain'));
    case 'food_chain_game':
      return result('Animals in the same habitat can hunt one another',
        `${history.kills.join('. ')}. Your animal survives this round.`,
        pair('Your animal', start.visibleRoles[VIEWER]), pair('Your habitat', first.habitat), pair('Animals hunted', history.kills.length, 'loss'),
        pair('You', end.alive[VIEWER] ? 'Survived' : 'Eliminated'));
    case 'zombie_game':
      return result('Contact can spread an infection without scoring',
        'You started this round healthy and ended it infected. The private status shows the change. Your one cure is still available.',
        pair('Before', start.myInfected ? 'Infected' : 'Healthy'), pair('After', end.myInfected ? 'Infected' : 'Healthy', 'loss'),
        pair('Cures left', end.myCures), pair('Your points from contact', points()));
    case '1_2_3_game':
      return result('The larger card wins your duel',
        'You locked a 3 and your paired opponent played a 1. You earn one point and the 3 leaves your hand.',
        pair('Your card', first.card, 'white'), pair('Their card', transcript[1].action.card, 'white'), pair('Your points', `+${points()}`, 'gain'));
    case 'abundance_and_famine': {
      const rice = Math.floor(10 / history.riceCount);
      return result('Bread is overcrowded. Rice still pays.',
        `${history.breadCount} players chose bread, over its limit of ${end.breadCap}. They get zero. The ${history.riceCount} rice players share 10 grain and get ${rice} each after rounding down.`,
        pair('Bread visitors', `${history.breadCount} / ${end.breadCap}`, 'loss'), pair('Bread payout each', 0),
        pair('Rice visitors', history.riceCount), pair('Rice payout each', points(), 'gain'));
    }
    case 'scamming_horse_race': {
      const winner = event('RACE_FINISHED').winnerHorse;
      return result('First place adds three times the stake',
        `Horse ${winner} won this race. Your bet of ${first.amount} on ${first.horse} increased your balance by ${points()} chips.`,
        pair('Race winner', winner), pair('Your stake', first.amount), pair('Your gain', `+${points()}`, 'gain'), pair('New balance', end.chips[VIEWER]));
    }
    case 'open_pass':
      return result('Open uses a slot. Pass uses an allowance.',
        'You opened the first card to fill a slot. You passed the next card, which sent it to the discards without filling a slot.',
        pair('Filled slots', `${start.slotCounts[VIEWER]} → ${end.slotCounts[VIEWER]}`, 'white'),
        pair('Passes left', `${start.myPassesLeft} → ${end.myPassesLeft}`), pair('Cards left', end.myDeckRemaining));
    case 'fruit_store':
      return result('Customers buy from the cheaper apple seller',
        'You charge two dollars and the other apple seller charges three. All 12 apple customers buy from you, so your revenue is 24 dollars.',
        pair('Your apple price', '$2', 'white'), pair('Other apple price', '$3'), pair('Your revenue', `$${points()}`, 'gain'),
        pair('Their revenue', `$${points(enemy)}`));
    case 'jury_game':
      return result('One Not Guilty ballot changes the verdict',
        `Your jury cast ${history.jury.length} votes. ${history.notGuiltyBallots} was Not Guilty. That prevents a unanimous Guilty verdict.`,
        pair('Jurors', history.jury.length), pair('Guilty votes', history.jury.length - history.notGuiltyBallots),
        pair('Not Guilty votes', history.notGuiltyBallots, 'loss'), pair('Verdict', history.verdict));
    case 'middle_race': {
      const positions = Object.values(end.pos).sort((a, b) => a - b);
      const median = positions[Math.floor(positions.length / 2)];
      return result('The middle is the target',
        `Sort the seven positions. The fourth entry is ${median}. You are on that space, so your distance from the middle is zero.`,
        pair('Positions in order', positions.join(' · ')), pair('Middle', median, 'white'),
        pair('You', end.pos[VIEWER]), pair('Your score', end.scores[VIEWER], 'gain'));
    }
    case 'swords_and_shields':
      return result('An unshielded target falls to a sword',
        `You used your ${first.hand} hand, which held a sword. ${name(first.targetId)} had no shield, so that seat is eliminated.`,
        pair('Hand used', first.hand), pair('Target', name(first.targetId)), pair('Target after attack', end.alive[first.targetId] ? 'Still in' : 'Eliminated', 'loss'));
    case 'miner_game': {
      const haul = frames[1].view.roundHaul[VIEWER];
      return result('Banking makes the haul safe',
        `Your draw added ${plural(haul, 'point')} to the cart. Banking transfers the haul to your score. Later bombs cannot take those points away.`,
        pair('Haul after draw', haul, 'white'), pair('Cart after banking', end.roundHaul[VIEWER]), pair('Points banked', points(), 'gain'));
    }
    case 'stormy_stock_market': {
      const ticker = first.ticker;
      const shares = end.myHoldings[ticker];
      return result('The market reprices the share after your trade',
        `You spent $${start.prices[ticker]} to buy a share. Cash fell by that amount. Your portfolio now includes the share at the updated price.`,
        pair('Stock bought', ticker), pair('Buy price', `$${start.prices[ticker]}`, 'white'), pair('Updated price', `$${end.prices[ticker]}`),
        pair('Cash + share value', `$${end.myCash} + $${shares * end.prices[ticker]}`));
    }
    case 'virus_game':
      return result('Scanning the antibody carrier advances the cure',
        `You scanned ${name(first.targetId)}. When the round resolved, the lab confirmed the carrier and added a cure step. A second successful scan completes the cure.`,
        pair('Your role', 'Researcher'), pair('Scan target', name(first.targetId)), pair('Cure before', `${start.cureProgress}/2`),
        pair('Cure now', `${end.cureProgress}/2`, 'gain'));
    case 'rules_race': {
      const zone = ['Blue', 'Yellow', 'Red', 'Green', 'Purple', 'Office', 'Prison'][end.pos[VIEWER]];
      return result('The landing zone decides the reward',
        `You landed on ${zone}. The board uses your personal color to decide if you get four points. Other zones give two, except Prison.`,
        pair('Your bonus color', start.myRuleZone), pair('Where you landed', zone), pair('Points earned', `+${points()}`, 'gain'));
    }
    case 'distribution_game': {
      const { kingId, queenId } = end.knownRoyals;
      const correct = transcript.filter(({ actor, action }) => actor !== kingId && actor !== queenId
        && (action.kingGuess === kingId || action.queenGuess === queenId)).length;
      return result('The regular players identify the royals',
        `${correct} of ${start.players.length - 2} regular players named at least one royal in the correct role. That exceeds half, so the regular players win.`,
        pair('King revealed', name(kingId), 'white'), pair('Queen revealed', name(queenId), 'white'),
        pair('Correct regular players', `${correct} / ${start.players.length - 2}`, 'gain'));
    }
    default:
      throw new Error(`Missing result explanation for ${gameId}.`);
  }
}

export function explainOpening({ gameId, frames, transcript }) {
  const start = frames[0].view;
  const action = transcript[0].action;
  const me = VIEWER;
  const other = start.players[1].id;
  const preview = (text, ...facts) => ({ title: 'Set up the example', text, facts });

  switch (gameId) {
    case 'signal_ledger':
      return preview('Start with a bluff. Your opponent can spend two credits to scan its parity.',
        pair('Your secret number', start.myValue), pair('What you announce', action.claim));
    case 'relay_grid':
      return preview('Commit three power to North. Your teammate can see your dispatch before choosing a route.',
        pair('Your tile', action.power), pair('North points available', start.values[0]));
    case 'black_and_white':
      return preview('Start with the 4. It is even, so the other player will see a black tile.',
        pair('Your tile', action.tile, 'black'), pair('Visible to opponent', 'Black', 'black'));
    case 'black_and_white_2':
      return preview('Choose to spend 12 from your 99 points. That bid announces white.',
        pair('Starting points', start.points[me]), pair('Amount to spend', action.amount, 'white'));
    case 'betting_black_and_white':
      return preview('Both players lock their full schedules. Read the first slot to see what you will stake on the first comparison.',
        pair('First tile', action.queue[0], 'black'), pair('Chips on it', action.alloc[0]), pair('Slots', action.queue.length));
    case 'indian_poker':
      return preview('You can see the opponent’s card. Check to stay in without adding any chips.',
        pair('Their card', start.visibleCards[other], 'white'), pair('Your card', '?', 'hidden'), pair('Current pot', start.pot));
    case 'indian_holdem':
      return preview('There are two shared cards. Each player adds one card to make their hand. Check to stay in.',
        pair('Shared cards', start.community.join(' · '), 'white'), pair('Their private card', start.visibleCards[other], 'white'),
        pair('Your private card', '?', 'hidden'));
    case 'double_sided_poker':
      return preview('You can compare your two sides before choosing. In this hand, choose Front.',
        pair('Your front', start.visibleCards[me].front, 'white'), pair('Your back', start.visibleCards[me].back),
        pair('Their back', '?', 'hidden'));
    case 'betting_rps':
      return preview('Choose to play a sign yourself. The other seat will bet on what happens.',
        pair('Your role', 'Play'), pair('Opponent’s role', 'Bet'), pair('Spectator’s sign', '?', 'hidden'));
    case 'twelve_chess':
      return preview('Move the highlighted Man one square forward. The example shows how a later move can capture the King.',
        pair('From', square(action.from)), pair('To', square(action.to), 'white'));
    case 'monorail':
      return preview('Start from the two connected station tiles. The highlighted corners extend one end of the station toward the return route.',
        pair('Station tiles', Object.keys(start.board).length), pair('Add now', plural(action.tiles.length, 'corner')));
    case 'quattro':
      return preview('Trade one card with the pool. Recount both different colors and different numbers after the swap.',
        pair('Your outgoing card', describeCard(start.visibleHands[me][action.handIdx])),
        pair('Incoming card', describeCard(start.pool[action.poolIdx]), 'white'));
    case 'gyul_hap':
      return preview('Inspect the three marked cards. Compare shape, then color, then background.',
        ...action.indices.map((index) => pair(`Card ${index + 1}`, Object.values(start.cards[index]).join(' · '), 'white')));
    case 'same_picture_number_hunt':
      return preview('Choose the first tile by its letter. Its picture stays secret until the flip.',
        pair('Flip first', cell(action.index)), pair('Picture', '?', 'hidden'));
    case 'memory_maze':
      return preview('Start in the corner. The cells toward the top look open because their walls are hidden.',
        pair('Start', square(start.positions[me])), pair('Goal', square(start.goals[me]), 'white'), pair('Path', 'Up three steps'));
    case 'laser_chess':
      return preview('Rotate the marked mirror one quarter turn. The beam will fire as soon as the turn is complete.',
        pair('Mirror', square(action.at)), pair('Rotate', '90°'));
    case 'mystery_sign':
      return preview('Enter these two numbers to ask the machine for an answer. One answer is a clue, not a formula guess.',
        pair('First input', action.a), pair('Second input', action.b), pair('Secret formula', '?', 'hidden'));
    case 'number_chess':
      return preview('Move the marked piece forward onto a pink square. A battle involving that square compares numbers using the minus rule.',
        pair('From', square(action.from)), pair('To', square(action.to), 'white'));
    case 'sun_moon_star':
      return preview('Bet one chip on Sun. The other player must choose a different sign before the cup opens.',
        pair('Your bet', '1 on Sun'), pair('Symbol in the cup', '?', 'hidden'));
    case 'strategy_yutnori':
      return preview('Both tokens start at zero. Throw first, then decide which token moves.',
        pair('Your tokens', start.pieces[me].join(' · ')), pair('Home', start.trackLen));
    case 'nine_mens_morris':
      return preview('Use the marked corner first. Then place more stones along its own straight line.',
        pair('Stones in reserve', start.toPlace[me]), pair('Stones needed for a mill', 3));
    case 'hexagon':
      return preview('Read the three highlighted cells before hiding the digits.',
        ...transcript.find(({ action: move }) => move.type === 'SUBMIT_LINE').action.indices
          .map((index) => pair(cell(index), start.digits[index], 'white')));
    case 'minus_auction':
      return preview('Pass on this cube by putting one of your chips on it. The next player can collect that chip by taking the cube.',
        pair('Current cube', `−${start.currentCube}`, 'loss'), pair('Your chips', start.chips[me]), pair('Pass costs', 1));
    case 'chain_auction':
      return preview('Bid five for the number tile. You will pay only if your bid wins.',
        pair('Number on offer', start.currentLot.val, 'white'), pair('Your bid', action.amount), pair('Starting coins', start.coins[me]));
    case 'expression_auction':
      return preview('Commit the 8 cube to this lot. You will spend it even if someone else wins.',
        pair('Tile on offer', start.currentLot.val, 'white'), pair('Your cube', action.cube));
    case 'five_five_game':
      return preview('Ask the question about coffee. The guests’ individual answers remain hidden.',
        pair('Question', 'Coffee?'), pair('Guests', 10), pair('Exact target', '5 yes · 5 no', 'white'));
    case 'seed_poker':
      return preview('Keep your private card. This choice adds a public seed to the table before betting.',
        pair('Your private card', start.visibleCards[me], 'white'), pair('Starting seed', start.seeds[0], 'white'));
    case 'coop_holdem':
      return preview('Read your two cards and the shared ones. Calling adds two chips to the common pot.',
        pair('Your cards', start.visibleHole[me].join(' · '), 'white'), pair('Shared cards', start.community.join(' · '), 'white'),
        pair('Entry pot', start.pot));
    case 'how_much':
      return preview('Use the hint to choose a bid. The exact limit stays hidden until all players commit.',
        pair('Your bid', `$${action.price}`, 'white'), pair('Hidden ceiling', '?', 'hidden'));
    case 'doubt_yutnori':
      return preview('Roll first. You see the die result. The other seats only see the distance you claim afterward.',
        pair('Your position', start.pos[me]), pair('Die', '?', 'hidden'));
    case 'equation_hi_lo':
      return preview('Enter High. Your equation will be compared to 20. Low players compare their equations to 1.',
        pair('Your numbers', [start.visibleHidden[me], ...start.open[me]].join(' · '), 'white'), pair('Your target', 20));
    case 'formula_game':
      return preview('Draw a number and watch how it changes your best equation.',
        pair('Target', 37), pair('Number tiles', start.nums[me].join(' · '), 'white'), pair('Current score', start.scores[me]));
    case 'food_chain_game':
      return preview('Read your own animal. Choose a habitat before the other animals reveal where they went.',
        pair('Your animal', start.visibleRoles[me]), pair('Habitat to visit', action.habitat, 'white'));
    case 'zombie_game':
      return preview('Your status starts healthy. Touch another seat. You cannot see whether they are infected.',
        pair('Your status', start.myInfected ? 'Infected' : 'Healthy'), pair('Their status', '?', 'hidden'));
    case '1_2_3_game':
      return preview('Commit one of your 3s. It is removed from your hand even if the duel ties.',
        pair('Your card', action.card, 'white'), pair('Their card', '?', 'hidden'));
    case 'abundance_and_famine':
      return preview('Choose Rice. The final visitor counts will show which field pays.',
        pair('Bread visitor limit', start.breadCap, 'white'), pair('Rice total', 10), pair('Your choice', 'Rice'));
    case 'scamming_horse_race':
      return preview('Read the clue before backing a horse. The example will show who finished first and how your chips change.',
        pair('Your clue', start.myClue), pair('Your bet', `${action.amount} on ${action.horse}`, 'white'));
    case 'open_pass':
      return preview('Read the back color. Open this card to add it to the next expression slot.',
        pair('Back color', start.myNextBackColor), pair('Open slots', 10 - start.slotCounts[me]), pair('Passes left', start.myPassesLeft));
    case 'fruit_store':
      return preview('List apples for two dollars. This only competes with other apple prices.',
        pair('Fruit', action.fruit), pair('Your price', `$${action.price}`, 'white'), pair('Buyers at the stall', 12));
    case 'jury_game':
      return preview('Choose the seats for this jury. Only those seats will vote.',
        pair('Jury size', start.jurySize), pair('Votes needed for Guilty', start.jurySize, 'white'));
    case 'middle_race':
      return preview('Move three spaces. Look for the middle of the group after the others move.',
        pair('Your position', start.pos[me]), pair('Steps', action.steps, 'white'));
    case 'swords_and_shields':
      return preview('Use the hand shown holding a sword. Other seats’ defensive items are still hidden.',
        pair('Attack hand', action.hand), pair('Your item', start.visibleHands[me][action.hand], 'white'), pair('Their shield', '?', 'hidden'));
    case 'miner_game':
      return preview('Draw one token from the bag, then bank what you found so it can’t be lost to a bomb.',
        pair('Cart', start.roundHaul[me]), pair('Banked', start.scores[me]), pair('Bombs drawn', start.bombs[me]));
    case 'stormy_stock_market':
      return preview('Use your news to pick the stock. Buy one share before its price changes.',
        pair('News', `${start.myInsiderTip.ticker} +${start.myInsiderTip.delta}`), pair('Buy price', `$${start.prices[action.ticker]}`, 'white'),
        pair('Your cash', `$${start.myCash}`));
    case 'virus_game':
      return preview('You are a researcher. Queue one scan, then wait for all the secret actions to resolve.',
        pair('Your role', 'Researcher'), pair('Scan', start.players.find(({ id }) => id === action.targetId).displayName, 'white'),
        pair('Cure progress', `${start.cureProgress}/2`));
    case 'rules_race':
      return preview('Roll and move. Match the landing zone to your bonus color to find the reward.',
        pair('Your bonus color', start.myRuleZone, 'white'), pair('Target score', start.targetScore));
    case 'distribution_game':
      return preview('Your seat is a regular player. Use the payout order to choose two different seats as your guesses.',
        pair('Your payout', start.shares[me]), pair('King guess', start.players.find(({ id }) => id === action.kingGuess).displayName, 'white'),
        pair('Queen guess', start.players.find(({ id }) => id === action.queenGuess).displayName, 'white'));
    default:
      throw new Error(`Missing opening explanation for ${gameId}.`);
  }
}
