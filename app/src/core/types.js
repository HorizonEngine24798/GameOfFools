export const TRANSIT_PALETTE = [
  '#E53935', // 0 Red
  '#0088CC', // 1 Blue
  '#008D4C', // 2 Green
  '#F2B705', // 3 Yellow
  '#1D3557', // 4 Navy
  '#F37021', // 5 Orange
  '#7B3F9E', // 6 Purple
  '#008B8B', // 7 Teal
  '#D81B60', // 8 Rose
  '#7CB342', // 9 Lime
  '#546E7A', // 10 Slate
  '#FB8C00', // 11 Amber
  '#3949AB', // 12 Indigo
  '#6D4C41', // 13 Brown
  '#00ACC1', // 14 Cyan
  '#827717', // 15 Olive
];

export const PRIMITIVE_NAMES = ['circle', 'triangle', 'square', 'diamond', 'plus', 'pentagon'];

export const AI_DIFFICULTIES = [
  {
    id: 'easy',
    label: 'Easy',
    badgeClass: 'badge-tier-easy',
    summary: 'Near-random legal moves. Ignores card counts, meta heuristics, and future turns.',
  },
  {
    id: 'medium',
    label: 'Medium',
    badgeClass: 'badge-tier-medium',
    summary: 'Broadcast meta-strategies & single-step EV/heuristics. Zero multi-turn lookahead.',
  },
  {
    id: 'hard',
    label: 'Hard',
    badgeClass: 'badge-tier-hard',
    summary: 'Multi-strategy switching + multi-turn lookahead (Alpha-Beta / Expectiminimax / ISMCTS).',
  },
  {
    id: 'impossible',
    label: 'Impossible',
    badgeClass: 'badge-tier-impossible',
    summary: 'Theoretical best play (Exact DP / Nash Equilibrium / Deep TT Search where tractable).',
  },
];

export function makePlayerMeta(index, name, isBot = false, difficulty = 'medium') {
  const clean = (name || `P${index + 1}`).trim();
  const parts = clean.split(/\s+/);
  const monogram = parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : clean.slice(0, 2).toUpperCase();
  return {
    id: `p${index + 1}`,
    displayName: clean,
    isBot,
    difficulty,
    colorIndex: index % 16,
    primitiveIndex: index % 6,
    monogram,
  };
}

/**
 * Minimalist procedural Web Audio API tones (muted by default).
 */
class SoundEngine {
  constructor() {
    this.enabled = false;
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
  }

  play(type) {
    if (!this.enabled) return;
    this._ensureCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.ctx.destination);

    if (type === 'select') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'confirm') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (type === 'loss') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }
}

export const soundFx = new SoundEngine();
