// Short procedural foley cues. Each voice is [oscillator, start Hz, end Hz, length, level, delay].
const cues = {
  select: [['sine', 780, 600, .043, .15, 0]],
  open: [['triangle', 420, 580, .086, .13, 0], ['sine', 680, 730, .09, .07, .045]],
  deal: [['noise', 1350, 760, .12, .18, 0], ['triangle', 200, 75, .095, .17, .07]],
  move: [['noise', 840, 400, .064, .22, 0], ['sine', 205, 70, .075, .22, 0]],
  card: [['noise', 2250, 900, .092, .22, 0]],
  chip: [['triangle', 1430, 780, .065, .16, 0], ['sine', 1870, 1110, .045, .085, .035]],
  reveal: [['noise', 490, 1900, .105, .16, 0], ['sine', 630, 870, .12, .12, .075]],
  turn: [['sine', 520, 730, .12, .13, 0]],
  chat: [['sine', 890, 630, .08, .14, 0]],
  win: [['triangle', 255, 330, .15, .16, 0], ['sine', 555, 940, .23, .18, .095]],
  loss: [['sine', 340, 155, .24, .18, 0]],
  draw: [['sine', 470, 370, .13, .14, 0], ['sine', 370, 470, .13, .13, .105]],
  error: [['triangle', 240, 185, .095, .14, 0]],
};

const cardActions = /DRAW|CARD|FLIP|KEEP|SWAP|OPEN|TILE/;
const chipActions = /BET|CALL|RAISE|BID|FOLD|BANK|BUY|SELL|PRICE/;
const resultEvents = /ROUND_END|ROUND_WIN|ROUND_RESOLV|SIGNAL_RESOLVED|RELAY_RESOLVED|SHOWDOWN|TRICK_WON|HAND_OVER|REVEAL/;

function storedVolume() {
  if (typeof window === 'undefined') return .55;
  try {
    const value = localStorage.getItem('gof-volume');
    return value === null ? .55 : Math.min(1, Math.max(0, Number(value) || 0));
  } catch { return .55; }
}

class SoundEngine {
  #context;
  #master;
  #noise;
  #last = new Map();
  #volume = storedVolume();
  #enabled = false;

  constructor() {
    if (typeof window === 'undefined') return;
    try { this.#enabled = localStorage.getItem('gof-sound') === 'on'; } catch {}
  }

  get enabled() { return this.#enabled; }

  set enabled(value) {
    this.#enabled = value;
    try { localStorage.setItem('gof-sound', value ? 'on' : 'off'); } catch {}
    this.#syncVolume();
  }

  get volume() { return this.#volume; }

  set volume(value) {
    this.#volume = Math.min(1, Math.max(0, value));
    try { localStorage.setItem('gof-volume', String(this.#volume)); } catch {}
    this.#syncVolume();
  }

  #syncVolume() {
    if (this.#master) this.#master.gain.setTargetAtTime(
      this.enabled ? this.volume * .36 : 0, this.#context.currentTime, .012
    );
  }

  async play(name) {
    const voices = cues[name];
    if (!this.enabled || !this.volume || !voices || typeof window === 'undefined') return;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      if (!this.#context) {
        this.#context = new AudioContext();
        this.#master = this.#context.createGain();
        this.#master.gain.value = this.volume * .36;
        this.#master.connect(this.#context.destination);
      }
      if (this.#context.state !== 'running') {
        if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
        await this.#context.resume();
      }
      const timestamp = performance.now();
      if (!this.enabled || timestamp - (this.#last.get(name) ?? -Infinity) < 42) return;
      this.#last.set(name, timestamp);
      const audioTime = this.#context.currentTime;
      for (const voice of voices) this.#playVoice(audioTime, voice);
    } catch {
      // Sound must not interrupt a match when audio output is unavailable.
    }
  }

  #playVoice(now, [type, from, to, length, level, delay]) {
    const context = this.#context;
    const start = now + delay;
    const end = start + length;
    const envelope = context.createGain();
    let source;
    if (type === 'noise') {
      if (!this.#noise) {
        this.#noise = context.createBuffer(1, Math.ceil(context.sampleRate * .2), context.sampleRate);
        const channel = this.#noise.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
      }
      source = context.createBufferSource();
      source.buffer = this.#noise;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = .8;
      filter.frequency.setValueAtTime(from, start);
      filter.frequency.exponentialRampToValueAtTime(to, end);
      source.connect(filter).connect(envelope);
    } else {
      source = context.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(from, start);
      source.frequency.exponentialRampToValueAtTime(to, end);
      source.connect(envelope);
    }
    envelope.connect(this.#master);
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.linearRampToValueAtTime(level, start + .008);
    envelope.gain.exponentialRampToValueAtTime(.0001, end);
    source.start(start);
    source.stop(end);
    source.onended = () => envelope.disconnect();
  }
}

export const soundFx = new SoundEngine();

export function playMatchSound({ results, viewerId, action, events = [], isYourTurn = false }) {
  if (results) return soundFx.play(results.isDraw ? 'draw' : !viewerId || results.winners.includes(viewerId) ? 'win' : 'loss');
  if (events.some(({ type }) => resultEvents.test(type))) return soundFx.play('reveal');
  if (chipActions.test(action?.type || '')) return soundFx.play('chip');
  if (cardActions.test(action?.type || '')) return soundFx.play('card');
  return soundFx.play(isYourTurn ? 'turn' : 'move');
}
