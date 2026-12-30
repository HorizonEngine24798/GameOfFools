import { PLAYABLE_GAMES } from '../core/registry.js';
import { localizeGameName } from '../data/catalog.js';
import { BOARD_RENDERERS } from './boards/index.js';
import { captureFlipSnapshot, playFlipTransition } from './animator.js';
import { renderPlayerStrip } from './components.js';
import { TUTORIAL_CONTENT } from './tutorialContent.js';
import { buildExample, VIEWER } from './tutorialScenario.js';
import { explainOpening, explainResult } from './tutorialResult.js';
import { soundFx } from './sound.js';

const REDEALS = new Set([
  'betting_black_and_white', 'indian_poker', 'indian_holdem', 'double_sided_poker', 'betting_rps',
  'sun_moon_star', 'chain_auction', 'expression_auction', 'seed_poker', 'coop_holdem', 'equation_hi_lo',
]);

const HANDLING_VERBS = {
  ASK: 'Ask the selected question',
  BANK: 'Bank the haul',
  CALL_DOUBT: 'Show the challenge',
  CHOOSE_ROLE: 'Choose Play',
  CLEAR_MISS: 'Turn the tiles back over',
  DRAW_NUM: 'Draw a number tile',
  FINISH_MEMORIZE: 'Hide the digits',
  KEEP: 'Keep the card and add a seed',
  LOCK_SETUP: 'Lock the tile order and bets',
  MATCH_BET: 'Match the bet',
  MOVE: 'Move the marked piece',
  MOVE_PATH: 'Walk the route',
  NOMINATE_JURY: 'Seat the selected jurors',
  OPEN: 'Open the card into a slot',
  PASS_CARD: 'Pass the next card',
  PLACE: 'Place the marked stone',
  PLACE_TILES: 'Place the marked track',
  REMOVE: 'Remove the marked stone',
  ROLL_DIE: 'Roll the die',
  ROLL_MOVE: 'Roll and move',
  ROTATE: 'Turn the marked mirror',
  TAKE: 'Take the cube',
  THROW_YUT: 'Throw the sticks',
  VOTE_ROYALTY: 'Submit the two guesses',
};

function idForCell(index) {
  return String.fromCharCode(65 + index);
}

function titleForAction(action, view) {
  switch (action.type) {
    case 'ATTACK': return `Attack with the ${action.hand} hand`;
    case 'BET': return `Bet ${action.amount}${action.symbol ? ` on ${action.symbol}` : ' chips'}`;
    case 'BET_HORSE': return `Bet ${action.amount} on horse ${action.horse}`;
    case 'BID': return `Bid ${action.amount} coins`;
    case 'BID_CUBE': return `Spend the ${action.cube} cube`;
    case 'BID_POINTS': return `Spend ${action.amount} points`;
    case 'BID_PRICE': return `Bid $${action.price}`;
    case 'BUY': return `Buy one ${action.ticker} share`;
    case 'CALL': return action.amount ? `Call for ${action.amount} chips` : 'Check for free';
    case 'CHOOSE_FIELD': return `Enter the ${action.field} field`;
    case 'DECLARE': return action.mode ? `Choose ${action.mode.toLowerCase()}` : `Claim ${action.val} steps`;
    case 'DISPATCH': return `Send ${action.power} power to ${action.route}`;
    case 'FLIP_FIRST':
    case 'FLIP_SECOND': return `Turn over tile ${idForCell(action.index)}`;
    case 'HAP': return `Call Hap on ${action.indices.map((index) => index + 1).join(', ')}`;
    case 'MOVE_CARD': return `Move ${action.steps} spaces`;
    case 'MOVE_HABITAT': return `Move to ${action.habitat}`;
    case 'MOVE_PIECE': return `Move token ${action.pieceIdx + 1}`;
    case 'PLAY_CARD': return `Play a ${action.card}`;
    case 'PLAY_SIGN': return `Play ${action.sign}`;
    case 'PLAY_TILE': return `Play the ${action.tile} tile`;
    case 'QUERY': return `Test ${action.a} and ${action.b}`;
    case 'RESEARCH': return `Scan ${view.players.find(({ id }) => id === action.targetId).displayName}`;
    case 'SET_PRICE': return `List ${action.fruit} at $${action.price}`;
    case 'SIGNAL': return `Announce ${action.claim}`;
    case 'SIDE': return `Choose the ${action.side}`;
    case 'SUBMIT_LINE': return `Submit ${action.indices.map(idForCell).join('–')}`;
    case 'SWAP': return `Swap hand card ${action.handIdx + 1} with pool card ${action.poolIdx + 1}`;
    case 'TOUCH': return `Touch ${view.players.find(({ id }) => id === action.targetId).displayName}`;
    case 'VOTE_VERDICT': return `Vote ${action.vote.replace('_', ' ')}`;
    default: return HANDLING_VERBS[action.type] || action.type.toLowerCase().replaceAll('_', ' ');
  }
}

const escape = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function buildTutorial(gameId) {
  const example = buildExample(gameId);
  return { ...example, opening: explainOpening(example), result: explainResult(example), index: -1 };
}

function guideForFrame(tutorial) {
  const { frames, index, gameId } = tutorial;
  const current = frames[index];
  const next = frames[index + 1];
  if (current.resolved) return tutorial.result;

  if (index === 0) return tutorial.opening;
  if (gameId === 'black_and_white' && current.view.currentPlay) {
    return {
      title: 'Your lead is on the table',
      text: 'You played 4. The opponent sees black, which tells them the number is even. Show their reply.',
      facts: [{ label: 'You see', value: '4', tone: 'black' }, { label: 'The opponent sees', value: 'Black tile', tone: 'black' }],
    };
  }
  if (gameId === 'black_and_white_2' && current.view.currentPlay) {
    return {
      title: 'The spend comes out of your balance',
      text: 'You spent 12 points. The announcement is white and your lamp still has five bars.',
      facts: [{ label: 'Start', value: '99' }, { label: 'Spend', value: '−12', tone: 'loss' }, { label: 'Remaining', value: current.view.points[VIEWER], tone: 'white' }],
    };
  }
  if (gameId === 'hexagon' && current.view.digits === null) {
    const line = tutorial.transcript.find(({ action }) => action.type === 'SUBMIT_LINE').action.indices;
    return {
      title: 'Find the same three cells',
      text: `The digits are hidden. The target is ${current.view.targetSum}. Submit the line you studied.`,
      facts: line.map((cell) => ({ label: 'Cell', value: idForCell(cell), tone: 'hidden' })),
    };
  }
  if (gameId === 'doubt_yutnori' && current.view.secretRoll !== null) {
    return {
      title: 'Compare the private roll and public claim',
      text: current.view.declaredVal === null
        ? 'Only you can see the die. The example makes a different claim so you can see what a challenge does.'
        : 'The challenger sees the distance you claimed. The true roll is still private.',
      facts: [
        { label: 'Your die', value: current.view.secretRoll, tone: 'white' },
        ...(current.view.declaredVal === null ? [] : [{ label: 'Declared', value: current.view.declaredVal, tone: 'loss' }]),
      ],
    };
  }
  if (gameId === 'nine_mens_morris' && current.view.pendingCapture) {
    return {
      title: 'Three stones form a mill',
      text: 'Your stones fill a connected line. The rule awards one removal, so pick an opposing stone outside a mill.',
      facts: [{ label: 'Stones in your line', value: 3 }, { label: 'Removal earned', value: 1, tone: 'gain' }],
    };
  }
  if (gameId === 'miner_game' && current.action?.type === 'DRAW') {
    return {
      title: 'The cart is worth points you haven’t kept yet',
      text: 'You drew a mineral. Banking on your next turn moves the cart’s value to your score.',
      facts: [{ label: 'Unbanked haul', value: current.view.roundHaul[VIEWER], tone: 'white' }, { label: 'Banked score', value: current.view.scores[VIEWER] }],
    };
  }

  if (current.action) {
    const action = titleForAction(current.action, frames[index - 1].view);
    return {
      title: 'Your move is recorded',
      text: `You chose “${action}”. ${next.action ? 'The next decision is yours.' : 'See how the table responds.'}`,
    };
  }
  return {
    title: 'The table replies',
    text: `${current.otherTurns === 1 ? 'One other player acted.' : `${current.otherTurns} other players acted.`} Compare the highlighted position before continuing.`,
  };
}

function highlight(board, tutorial, frame, next) {
  const action = next?.action;
  const selectors = [];
  if (tutorial.gameId === 'hexagon') {
    const line = tutorial.transcript.find(({ action }) => action.type === 'SUBMIT_LINE').action.indices;
    selectors.push(...line.map((index) => `[data-hex="${index}"], [data-hex-study="${index}"]`));
  }
  if (action) {
    switch (action.type) {
      case 'PLAY_TILE': selectors.push(`[data-tile="${action.tile}"]`); break;
      case 'BID_POINTS': selectors.push('#btn-bnw2-confirm'); break;
      case 'QUERY': selectors.push('#btn-ms-query'); break;
      case 'TAKE': selectors.push('#btn-ma-take'); break;
      case 'HAP': selectors.push(...action.indices.map((i) => `[data-card-idx="${i}"]`)); break;
      case 'FLIP_FIRST':
      case 'FLIP_SECOND': selectors.push(`[data-sp-tile="${action.index}"]`); break;
      case 'PLACE':
      case 'REMOVE': selectors.push(`[data-nmm="${action.node}"]`); break;
      case 'MOVE':
        for (const [r, c] of [action.from, action.to]) {
          selectors.push(`[data-r="${r}"][data-c="${c}"]`, `[data-nr="${r}"][data-nc="${c}"]`);
        }
        break;
      case 'PLACE_TILES':
        selectors.push(...action.tiles.map(({ r, c }) => `[data-mr="${r}"][data-mc="${c}"]`)); break;
      case 'SWAP': selectors.push(`[data-q-hand="${action.handIdx}"]`, `[data-q-pool="${action.poolIdx}"]`); break;
      case 'CHOOSE_FIELD': selectors.push(`[data-field="${action.field}"]`); break;
      case 'MOVE_HABITAT': selectors.push(`[data-hab="${action.habitat}"]`); break;
      case 'TOUCH': selectors.push(`[data-touch="${action.targetId}"]`); break;
      case 'BUY': selectors.push(`[data-buy="${action.ticker}"]`); break;
      case 'SET_PRICE': selectors.push(`[data-fruit="${action.fruit}"][data-price="${action.price}"]`); break;
      case 'ATTACK': selectors.push(`[data-strike="${action.targetId}"][data-hand="${action.hand}"]`); break;
      case 'ROTATE': selectors.push(`[data-lr="${action.at[0]}"][data-lc="${action.at[1]}"]`); break;
      case 'MOVE_PATH': {
        const vectors = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
        let [r, c] = frame.view.positions[VIEWER];
        for (const direction of action.steps) {
          const [dr, dc] = vectors[direction];
          r += dr;
          c += dc;
          selectors.push(`[data-mr="${r}"][data-mc="${c}"]`);
        }
        break;
      }
      default: {
        const index = frame.legal.findIndex((candidate) => JSON.stringify(candidate) === JSON.stringify(action));
        if (index >= 0) {
          const indexed = ['data-poker-act', 'data-yut-act', 'data-rps-idx', 'data-auc-idx', 'data-ff-idx', 'data-race-idx', 'data-horse-idx'];
          selectors.push(...indexed.map((attribute) => `button[${attribute}="${index}"]`));
        }
      }
    }
  }
  if (selectors.length) board.querySelectorAll(selectors.join(', ')).forEach((element) => element.classList.add('tutorial-target'));
}

function renderFacts(facts) {
  if (!facts?.length) return '';
  return `<dl class="tutorial-facts" aria-label="Example values">${facts.map(({ label, value, tone = '' }) => `
    <div class="tutorial-fact" data-tone="${tone}"><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>
  `).join('')}</dl>`;
}

function renderRulePage(lesson) {
  return `
    <section class="tutorial-rules" aria-labelledby="tutorial-step-title">
      <header class="tutorial-rule-head">
        <h2 id="tutorial-step-title" tabindex="-1">Rules</h2>
        <p>${escape(lesson.goal)}</p>
      </header>
      <ol class="tutorial-rule-list">
        <li><h3>Set up</h3><p>${escape(lesson.setup)}</p></li>
        <li><h3>Take a turn</h3><p>${escape(lesson.turns)}</p></li>
        <li><h3>What happens next</h3><p>${escape(lesson.scoring)}</p></li>
      </ol>
      <button class="btn btn-primary" data-tutorial-nav="next" aria-keyshortcuts="ArrowRight">Watch the worked example</button>
    </section>`;
}

function renderReplay(tutorial, canPractice) {
  const { frames, index, gameId } = tutorial;
  const frame = frames[index];
  const next = frames[index + 1];
  const guide = guideForFrame(tutorial);
  const nextAction = next?.action;
  const hideBoard = frame.resolved && REDEALS.has(gameId);

  return `
    <section class="tutorial-replay" aria-label="Worked example">
      <div class="surface-card tutorial-step">
        <div>
          <p class="tutorial-progress">Worked example · ${index + 1} of ${frames.length}</p>
          <h2 id="tutorial-step-title" tabindex="-1">${escape(guide.title)}</h2>
          <p>${escape(guide.text)}</p>
        </div>
        <div class="tutorial-controls">
          <button class="btn" data-tutorial-nav="back" aria-keyshortcuts="ArrowLeft">${index === 0 ? 'Back to rules' : 'Previous board'}</button>
          ${next
            ? `<button class="btn btn-primary" data-tutorial-nav="next" aria-keyshortcuts="ArrowRight">${escape(nextAction ? titleForAction(nextAction, frame.view) : 'Show the reply')}</button>`
            : `<button class="btn" data-tutorial-nav="restart">Restart example</button>
                ${canPractice ? '<button class="btn btn-primary" id="tutorial-practice">Try this opening</button>' : ''}`}
        </div>
      </div>
      ${renderFacts(guide.facts)}
      ${hideBoard ? '' : `
        <section class="tutorial-table" data-game="${gameId}" data-opening="${index === 0}" aria-label="Example board">
          <div class="tutorial-board-view">
            ${renderPlayerStrip(frame.view.players, null, frame.scores)}
            <div id="tutorial-board" class="board-canvas"></div>
          </div>
        </section>`}
    </section>`;
}

export function renderTutorial(root, appState, callbacks) {
  const { onPlay, onPractice, onBack } = callbacks;
  const tutorial = appState.tutorial;
  const { gameId, index, frames, fromMatch } = tutorial;
  const showingRules = index < 0;
  const title = localizeGameName(gameId, PLAYABLE_GAMES[gameId].module.name, appState.themeModes, appState.themeMode);
  const lesson = TUTORIAL_CONTENT[gameId];
  const previousBoard = root.querySelector('.tutorial-table');
  const flip = previousBoard ? captureFlipSnapshot(previousBoard) : null;

  root.innerHTML = `
    <article class="tutorial-lesson">
      <header class="match-heading">
        <div><p class="tutorial-mode">How to Play</p><h1>${escape(title)}</h1></div>
        ${fromMatch ? '' : '<button class="btn btn-sm" id="tutorial-exit">Back to games</button>'}
      </header>
      <div class="tutorial-path">
        <nav class="club-segment" aria-label="How to Play">
          <button data-tutorial-nav="rules" ${showingRules ? 'aria-current="step"' : ''}>Rules</button>
          <button data-tutorial-nav="example" ${showingRules ? '' : 'aria-current="step"'}>Worked example</button>
        </nav>
        <span class="tutorial-keys"><kbd>←</kbd><kbd>→</kbd> Browse steps</span>
        <button class="btn btn-sm" id="tutorial-play">${fromMatch ? 'Resume match' : 'Play vs AI'}</button>
      </div>
      ${showingRules ? renderRulePage(lesson) : renderReplay(tutorial, Boolean(onPractice))}
    </article>`;

  const board = root.querySelector('#tutorial-board');
  if (board) {
    const frame = frames[index];
    const next = frames[index + 1];
    BOARD_RENDERERS[gameId](board, frame.view, frame.legal, () => {}, {
      humanId: VIEWER, themeModes: appState.themeModes, themeMode: appState.themeMode, tutorial: true,
      exampleAction: next?.action, stateKey: tutorial,
    });
    board.querySelectorAll('.situation-prompt, .situation-banner .badge').forEach((element) => element.remove());
    board.querySelectorAll('button, input, select, textarea').forEach((control) => { control.disabled = true; });
    board.querySelectorAll('[tabindex]').forEach((element) => { element.tabIndex = -1; });
    board.addEventListener('click', (event) => event.stopImmediatePropagation(), { capture: true });
    highlight(board, tutorial, frame, next);
    if (flip) playFlipTransition(root.querySelector('.tutorial-table'), flip);
  }

  root.querySelectorAll('[data-tutorial-nav]').forEach((button) => {
    button.addEventListener('click', () => {
      const direction = button.dataset.tutorialNav;
      if (direction === 'example' && !showingRules) return;
      if (direction === 'rules' && showingRules) return;
      if (direction === 'rules') tutorial.index = -1;
      else if (direction === 'restart' || direction === 'example') tutorial.index = 0;
      else tutorial.index += direction === 'next' ? 1 : -1;
      soundFx.play(tutorial.frames[tutorial.index]?.resolved ? 'reveal' : 'select');
      renderTutorial(root, appState, callbacks);
      root.querySelector('#tutorial-step-title').focus();
    });
  });
  root.querySelector('#tutorial-exit')?.addEventListener('click', onBack);
  root.querySelector('#tutorial-play').addEventListener('click', onPlay);
  root.querySelector('#tutorial-practice')?.addEventListener('click', onPractice);
}
