import { PRIMITIVE_NAMES } from '../core/types.js';

export function renderPrimitiveSvg(primitiveIndex, color = '#FFFFFF', size = 16) {
  const name = PRIMITIVE_NAMES[primitiveIndex % PRIMITIVE_NAMES.length];
  let shape = '';
  if (name === 'circle') {
    shape = `<circle cx="16" cy="16" r="8" fill="${color}" />`;
  } else if (name === 'triangle') {
    shape = `<polygon points="16,6 26,24 6,24" fill="${color}" />`;
  } else if (name === 'square') {
    shape = `<rect x="8" y="8" width="16" height="16" rx="2" fill="${color}" />`;
  } else if (name === 'diamond') {
    shape = `<polygon points="16,5 27,16 16,27 5,16" fill="${color}" />`;
  } else if (name === 'plus') {
    shape = `<path d="M13,6 H19 V13 H26 V19 H19 V26 H13 V19 H6 V13 H13 Z" fill="${color}" />`;
  } else {
    shape = `<polygon points="16,5 26,13 22,25 10,25 6,13" fill="${color}" />`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">${shape}</svg>`;
}

/**
 * Twelve Chess piece icon with explicit directional perimeter arrow chevrons & distinct role codes (KING, GEN, MIN, MAN, LORD)
 */
export function renderTwelveChessPieceSvg(type, ownerIdx, playerColor, label) {
  const fill = playerColor;
  const stroke = '#26292B';
  const fwd = ownerIdx === 0 ? -1 : 1;

  const dirMap = {
    king: [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]],
    minister: [[-1,-1],[-1,1],[1,-1],[1,1]],
    general: [[-1,0],[1,0],[0,-1],[0,1]],
    man: [[fwd, 0]],
    feudal_lord: [[fwd,-1],[fwd,0],[fwd,1],[0,-1],[0,1],[-fwd,0]],
  };

  // Render crisp directional triangular arrow pointers on the outer perimeter
  const arrows = (dirMap[type] || []).map(([dr, dc]) => {
    const angle = Math.atan2(dr, dc) * (180 / Math.PI) + 90;
    const tx = 16 + dc * 12.2;
    const ty = 16 + dr * 12.2;
    return `<polygon points="0,-2.8 2.4,1.8 -2.4,1.8" transform="translate(${tx.toFixed(1)},${ty.toFixed(1)}) rotate(${angle.toFixed(0)})" fill="#26292B" />`;
  }).join('');

  let inner = '';
  if (type === 'king') {
    inner = `<polygon points="16,6.5 24,12.5 21.5,23.5 10.5,23.5 8,12.5" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
  } else if (type === 'feudal_lord') {
    inner = `<rect x="7.5" y="7.5" width="17" height="17" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="2" />
             <circle cx="23.5" cy="8.5" r="3" fill="#F2B705" stroke="${stroke}" stroke-width="1.3" />`;
  } else if (type === 'general') {
    inner = `<rect x="8.5" y="8.5" width="15" height="15" rx="2.5" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
  } else if (type === 'minister') {
    inner = `<polygon points="16,7 25,16 16,25 7,16" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
  } else {
    inner = `<circle cx="16" cy="16" r="7.5" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
  }

  const codeMap = { king: 'KNG', general: 'GEN', minister: 'MIN', man: 'MAN', feudal_lord: 'LRD' };
  const code = codeMap[type] || (label || type).slice(0, 3).toUpperCase();
  return `<svg width="52" height="52" viewBox="0 0 32 32" aria-label="${label || type}">
    <title>${label || type}</title>
    ${arrows}
    ${inner}
    <text x="16" y="18.6" text-anchor="middle" font-size="6.4" font-weight="800" letter-spacing="-0.2" fill="#FFFFFF" font-family="JetBrains Mono, Inter, sans-serif">${code}</text>
  </svg>`;
}

/**
 * Number Chess Token SVG: distinct Crown for King, Spiked Mine for Mine, bold numeral for Soldiers 1–10,
 * and a top-right movement dot on hidden opponent pieces that have moved (proving they are NOT immobile Mines).
 */
export function renderNumberChessTokenSvg(piece, ownerColor) {
  const border = piece.revealed ? '#F2B705' : '#26292B';
  const movedPip = piece.moved
    ? `<circle cx="29" cy="7" r="3.2" fill="#008D4C" stroke="#FFFFFF" stroke-width="1.2"><title>Moved (Cannot be a Mine)</title></circle>`
    : '';

  let glyph = '';
  if (piece.val === 'king') {
    glyph = `
      <polygon points="10,23 8,13 13,17 18,10 23,17 28,13 26,23" fill="#F2B705" stroke="#26292B" stroke-width="1.5" stroke-linejoin="round"/>
      <text x="18" y="30" text-anchor="middle" font-size="6.5" font-weight="800" fill="#FFFFFF" font-family="Inter, sans-serif">KING</text>
    `;
  } else if (piece.val === 'mine') {
    glyph = `
      <circle cx="18" cy="18" r="6" fill="#26292B" stroke="#FFFFFF" stroke-width="1.5"/>
      <path d="M18,8v3M18,25v3M8,18h3M25,18h3M11,11l2.2,2.2M22.8,22.8L25,25M25,11l-2.2,2.2M13.2,22.8L11,25" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="16.2" cy="16.2" r="1.5" fill="#E53935"/>
    `;
  } else if (piece.val === '?') {
    glyph = `
      <circle cx="18" cy="18" r="3.5" fill="rgba(255,255,255,0.85)" />
    `;
  } else {
    glyph = `
      <text x="18" y="23" text-anchor="middle" font-size="14" font-weight="800" fill="#FFFFFF" font-family="JetBrains Mono, monospace">${piece.val}</text>
    `;
  }

  return `<svg width="38" height="38" viewBox="0 0 36 36" aria-label="Piece ${piece.val}">
    <rect x="2" y="2" width="32" height="32" rx="6" fill="${ownerColor}" stroke="${border}" stroke-width="${piece.revealed ? 2.8 : 2}" />
    ${glyph}
    ${movedPip}
  </svg>`;
}

/**
 * Monorail Track SVG (5px transit path, rounded bends + rail ties)
 */
export function renderMonorailTileSvg(shape, isStation = false, color = '#0088CC', size = 56) {
  const stroke = isStation ? '#26292B' : color;
  let path = '';
  if (shape === 'LR') path = `<line x1="0" y1="16" x2="32" y2="16" />`;
  else if (shape === 'UD') path = `<line x1="16" y1="0" x2="16" y2="32" />`;
  else if (shape === 'UR') path = `<path d="M16,0 Q16,16 32,16" />`;
  else if (shape === 'RD') path = `<path d="M32,16 Q16,16 16,32" />`;
  else if (shape === 'DL') path = `<path d="M16,32 Q16,16 0,16" />`;
  else if (shape === 'LU') path = `<path d="M0,16 Q16,16 16,0" />`;

  const stationBadge = isStation
    ? `<rect x="8.5" y="8.5" width="15" height="15" rx="3" fill="#FFFFFF" stroke="#26292B" stroke-width="2.5" />
       <circle cx="16" cy="16" r="3" fill="#E53935" />`
    : '';

  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">
    <g fill="none" stroke="${stroke}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
      ${path}
    </g>
    ${stationBadge}
  </svg>`;
}

export function renderGyulHapCardSvg(card, size = 52) {
  const colorMap = { red: '#E53935', blue: '#0088CC', yellow: '#F2B705' };
  const c = colorMap[card.color];
  const strokeCol = card.bg === 'dark' ? '#FFFFFF' : '#26292B';
  let shape = '';
  if (card.shape === 'circle') {
    shape = `<circle cx="16" cy="16" r="9" fill="${c}" stroke="${strokeCol}" stroke-width="2.2" />`;
  } else if (card.shape === 'triangle') {
    shape = `<polygon points="16,6 26,25 6,25" fill="${c}" stroke="${strokeCol}" stroke-width="2.2" stroke-linejoin="round" />`;
  } else {
    shape = `<rect x="7" y="7" width="18" height="18" rx="3" fill="${c}" stroke="${strokeCol}" stroke-width="2.2" />`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">${shape}</svg>`;
}

/**
 * Weapon & Equipment SVGs for Swords & Shields
 */
export function renderWeaponSvg(kind, size = 20) {
  if (kind === 'sword') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 4l-1 5-8 8-3-3 8-8 5-1z" fill="#E53935" stroke="#26292B" stroke-width="1.8" stroke-linejoin="round"/><path d="M5 19l3-3M6 13l5 5" stroke="#26292B" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (kind === 'dual_sword') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4l14 14M19 4L5 18" stroke="#E53935" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="11" r="2.5" fill="#F2B705" stroke="#26292B" stroke-width="1.5"/></svg>`;
  }
  if (kind === 'shield') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8.2-8 9.8C7.5 20.2 4 17 4 12V6l8-3z" fill="#0088CC" stroke="#26292B" stroke-width="1.8"/></svg>`;
  }
  if (kind === 'empty') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="#90A4AE" stroke-width="1.8" stroke-dasharray="3 2"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="#E8EAEB" stroke="#646B70" stroke-width="1.6"/><circle cx="12" cy="12" r="2.2" fill="#646B70"/></svg>`;
}

/**
 * Mineral & Bomb SVGs for Miner Game
 */
export function renderMineralSvg(kind, size = 22) {
  if (kind === 'gold') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6,17 9,8 15,8 18,17" fill="#F2B705" stroke="#26292B" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  }
  if (kind === 'silver') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6,17 9,8 15,8 18,17" fill="#CFD8DC" stroke="#26292B" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  }
  if (kind === 'bronze') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6,17 9,8 15,8 18,17" fill="#D9822B" stroke="#26292B" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="14" r="6.5" fill="#E53935" stroke="#26292B" stroke-width="1.8"/><path d="M15 8l3-3" stroke="#26292B" stroke-width="2" stroke-linecap="round"/><circle cx="19" cy="4.5" r="1.8" fill="#F2B705"/></svg>`;
}
