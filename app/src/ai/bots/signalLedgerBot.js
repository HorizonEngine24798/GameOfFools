import { pickRandom } from '../../core/rng.js';
import { chooseEasyRandom, makeDecision } from '../framework.js';

export function chooseSignalLedgerAction(view, legal, rng, difficulty) {
  if (difficulty === 'easy') return chooseEasyRandom(legal, rng, 'Signal Ledger');
  const { viewerId, history } = view;
  const decide = (action, strategy, reasoning) => makeDecision(action, { tier: difficulty, strategy, reasoning });
  if (view.phase === 'signal') {
    const truth = legal.find(({ claim }) => claim === view.myValue);
    const replies = history.filter(({ reader }) => reader !== viewerId);
    const challenges = replies.filter(({ challenged }) => challenged).length;
    const challengeRate = (challenges + 2) / (replies.length + 4);
    const honestRate = difficulty === 'medium' ? 0.7 : challengeRate > 0.44 ? 0.83 : 0.44;
    if (rng() < honestRate) return decide(truth, 'mixed_signal', 'Send the accurate number.');
    let bluffs = legal.filter(({ claim }) => claim !== view.myValue);
    if (difficulty === 'impossible' && replies.some(({ scanned }) => scanned)) {
      bluffs = bluffs.filter(({ claim }) => claim % 2 === view.myValue % 2);
    }
    return decide(pickRandom(bluffs, rng), 'mixed_signal', 'Make a false announcement.');
  }

  const signals = history.filter(({ sender }) => sender !== viewerId);
  const honest = signals.filter(({ claim, value }) => claim === value).length;
  const sameParityBluffs = signals.filter(({ claim, value }) => claim !== value && claim % 2 === value % 2).length;
  const hard = difficulty === 'hard' || difficulty === 'impossible';
  let chanceHonest = hard ? (honest + 3) / (signals.length + 4) : 0.72;
  const sameParity = difficulty === 'impossible' ? (sameParityBluffs + 2) / (signals.length - honest + 5) : 0.4;
  const clueMatch = view.myClue && (view.claim % 2 ? 'Odd' : 'Even') === view.myClue;
  const chanceSame = chanceHonest + (1 - chanceHonest) * sameParity;
  if (view.myClue) chanceHonest = clueMatch ? chanceHonest / chanceSame : 0;

  const acceptValue = (p) => -2 * (1 - p);
  const challengeValue = (p) => 3 * (1 - p) - 2 * p;
  const bestValue = (p) => Math.max(acceptValue(p), challengeValue(p));
  const scan = legal.find(({ type }) => type === 'SCAN');
  if (scan && hard) {
    const afterScan = (1 - chanceSame) * challengeValue(0) + chanceSame * bestValue(chanceHonest / chanceSame);
    const price = view.round >= view.totalRounds - 1 ? 0 : 0.5;
    if (afterScan > bestValue(chanceHonest) + price) {
      return decide(scan, 'clue_value', 'The expected gain from a parity clue justifies the scan.');
    }
  }
  const response = challengeValue(chanceHonest) > acceptValue(chanceHonest) ? 'CHALLENGE' : 'ACCEPT';
  return decide(legal.find(({ type }) => type === response), 'signal_read',
    `Estimated chance the signal is honest: ${Math.round(chanceHonest * 100)}%.`);
}
