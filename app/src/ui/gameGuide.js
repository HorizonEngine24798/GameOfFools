import { PLAYABLE_GAMES } from '../core/registry.js';
import { getMatchVariant } from '../core/gameVariants.js';
import { soundFx } from './sound.js';

const QUICK_RULES = {
  black_and_white: ['Tile colors', ['Black is even (0, 2, 4, 6, 8). White is odd (1, 3, 5, 7).']],
  black_and_white_2: ['Bid colors', ['Black spends 0–9. White spends 10 or more.']],
  betting_black_and_white: ['Tile colors', ['Black is even. White is odd. A fold forfeits your bet.']],
  indian_poker: ['Card ranking', ['10 is highest and 1 is lowest. Equal cards carry the pot forward.', 'Folding a 10 costs 10 chips.']],
  indian_holdem: ['Hand ranking · strongest first', ['Three of a kind (7–7–7)', 'Straight (4–5–6)', 'Pair (8–8–3)', 'High card']],
  double_sided_poker: ['Side ranking', ['Front or Back compares the selected number.', 'Both must beat a single opposing side with both numbers. If both players choose Both, compare their lower numbers.']],
  seed_poker: ['Showdown', ['Lowest private card gets the highest Seed. The next-lowest gets the next Seed.', 'Highest private card plus assigned Seed takes the pot.']],
  coop_holdem: ['Hand ranking · strongest first', ['Pair (two of the same number)', 'High card'], 'Within a rank, compare 5 × higher private card + lower private card.'],
  equation_hi_lo: ['Showdown targets', ['High aims for 20. Low aims for 1.', 'Swing enters both targets. Win both to take the full pot.']],
  gyul_hap: ['Valid set', ['For each feature, all three cards must match or all three must differ.']],
};

const ADDITIONAL_RULES = {
  indian_holdem: 'Folding a straight or three of a kind costs up to 10 chips.',
  double_sided_poker: 'Choosing Both adds one chip to the pot. Winning with Both can earn up to ten extra chips.',
  twelve_chess: 'Captured Feudal Lords return to the reserve as Men.',
  monorail: 'After a player declares Impossible, the opponent must complete the loop or concede.',
  quattro: 'A hand with a repeated color or number scores zero.',
  gyul_hap: 'A set that has already been found cannot be claimed again.',
  number_chess: 'Hitting a Mine destroys both pieces. The King loses to any Soldier or Mine. Two Kings cannot capture each other.',
  minus_auction: 'A consecutive run counts only the cube closest to zero. Each chip is worth one point.',
  jury_game: 'A Guilty verdict requires every juror to vote Guilty.',
};

function rulesForVariant(doc, gameId, variant) {
  if (!variant) return doc;
  const config = PLAYABLE_GAMES[gameId].module.defaultConfig;
  const numberUnits = {
    rounds: '(?:rounds|races)', totalRounds: 'rounds', startingChips: 'chips',
    startingCoins: 'coins', targetScore: 'points', trackTiles: '(?:track )?tiles', wallCount: 'walls',
  };
  const revise = (line) => {
    for (const [key, value] of Object.entries(variant.config)) {
      if (!numberUnits[key] || !Number.isInteger(config[key])) continue;
      const number = config[key];
      line = line.replace(new RegExp(`\\b${number}(?= (?:target |market |harvest )?${numberUnits[key]}\\b)`, 'gi'), String(value));
      if (key === 'rounds' || key === 'totalRounds') line = line.replace(new RegExp(`\\b(round )${number}\\b`, 'gi'), `$1${value}`);
    }
    return line;
  };
  const turnFlow = variant.config.allowDrawBet === false ? [
    'The lead player chooses whether to play against the spectator or bet on the result.',
    'The player locks Rock, Paper, or Scissors.',
    'The bettor wagers on a win or loss. A correct bet pays 1:1. A draw refunds the bet.',
  ] : doc.turnFlow.map(revise);
  const setup = gameId === 'minus_auction'
    ? doc.setup.replace('nine private chips', `${variant.config.startingChips} private chips`)
    : revise(doc.setup);
  return { winCondition: revise(doc.winCondition), setup, turnFlow };
}

function ruleSections(defaultDoc, gameId, variantId) {
  const variant = getMatchVariant(gameId, variantId);
  const doc = rulesForVariant(defaultDoc, gameId, variant);
  const quick = QUICK_RULES[gameId];
  const extra = ADDITIONAL_RULES[gameId];
  const handRank = gameId === 'indian_holdem' || gameId === 'coop_holdem';
  const tag = handRank ? 'ol' : 'ul';

  return `
      <p>${doc.winCondition}</p>
      ${variant ? `<p>${variant.detail}</p>` : ''}
      ${quick ? `
        <section class="rules-reference">
          <h3>${quick[0]}</h3>
          <${tag}>${quick[1].map((rule) => `<li>${rule}</li>`).join('')}</${tag}>
          ${quick[2] ? `<p>${quick[2]}</p>` : ''}
        </section>` : ''}
      <details data-guide="rules">
        <summary>Full rules</summary>
        <h3>Setup</h3><p>${doc.setup}</p>
        <h3>Turn order</h3><ol>${doc.turnFlow.map((line) => `<li>${line}</li>`).join('')}</ol>
        ${extra ? `<p>${extra}</p>` : ''}
      </details>`;
}

export function renderGameGuide(doc, gameId, variantId) {
  return `
    <aside id="table-guide" class="surface-card rules-guide" aria-labelledby="win-condition">
      <h2 id="win-condition">Win Condition</h2>
      ${ruleSections(doc, gameId, variantId)}
    </aside>`;
}

export function openGameGuide(root, doc, gameId, variantId) {
  const page = root.ownerDocument;
  const dialog = page.createElement('dialog');
  dialog.className = 'surface-card rules-guide rules-dialog';
  dialog.setAttribute('aria-labelledby', 'win-condition-dialog-title');
  dialog.innerHTML = `
    <header>
      <h2 id="win-condition-dialog-title">Win Condition</h2>
      <form method="dialog"><button class="btn btn-sm" autofocus>Close</button></form>
    </header>
    ${ruleSections(doc, gameId, variantId)}`;
  dialog.addEventListener('close', () => {
    dialog.remove();
    root.querySelector('#btn-win-condition')?.focus({ preventScroll: true });
  }, { once: true });
  page.body.append(dialog);
  dialog.showModal();
  soundFx.play('open');
}
