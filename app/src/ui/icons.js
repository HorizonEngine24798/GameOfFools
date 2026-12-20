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
 * Twelve Chess piece icon with directional perimeter chevrons (design1.txt)
 */
export function renderTwelveChessPieceSvg(type, ownerIdx, playerColor, label) {
  const fill = playerColor;
  const stroke = '#26292B';
  // Forward direction: player 0 moves UP (-1), player 1 moves DOWN (+1)
  const fwd = ownerIdx === 0 ? -1 : 1;

  const dirMap = {
    king: [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]],
    minister: [[-1,-1],[-1,1],[1,-1],[1,1]],
    general: [[-1,0],[1,0],[0,-1],[0,1]],
    man: [[fwd, 0]],
    feudal_lord: [[fwd,-1],[fwd,0],[fwd,1],[0,-1],[0,1],[-fwd,0]],
  };

  const dirs = dirMap[type] || [];
  const dots = dirs.map(([dr, dc]) => {
    const cx = 16 + dc * 11;
    const cy = 16 + dr * 11;
    return `<circle cx="${cx}" cy="${cy}" r="1.8" fill="#26292B" />`;
  }).join('');

  let inner = '';
  if (type === 'king') {
    inner = `<polygon points="16,8 23,13 20,22 12,22 9,13" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
  } else if (type === 'feudal_lord') {
    inner = `<rect x="8" y="8" width="16" height="16" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="2" />
             <circle cx="24" cy="8" r="3" fill="#F2B705" stroke="${stroke}" stroke-width="1.2" />`;
  } else if (type === 'general') {
    inner = `<rect x="9" y="9" width="14" height="14" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
  } else if (type === 'minister') {
    inner = `<polygon points="16,8 24,16 16,24 8,16" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
  } else {
    inner = `<circle cx="16" cy="16" r="7" fill="${fill}" stroke="${stroke}" stroke-width="2" />`;
  }

  const shortChar = (label || type[0]).slice(0, 1).toUpperCase();
  return `<svg width="46" height="46" viewBox="0 0 32 32" aria-label="${label || type}">
    ${dots}
    ${inner}
    <text x="16" y="19.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF" font-family="Inter, sans-serif">${shortChar}</text>
  </svg>`;
}

/**
 * Monorail Track SVG (5px transit path, rounded bends)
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
    ? `<rect x="10" y="10" width="12" height="12" rx="3" fill="#FFFFFF" stroke="#26292B" stroke-width="2.5" />`
    : '';

  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">
    <g fill="none" stroke="${stroke}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
      ${path}
    </g>
    ${stationBadge}
  </svg>`;
}

export function renderGyulHapCardSvg(card, size = 52) {
  const colorMap = { red: '#E53935', blue: '#0088CC', yellow: '#F2B705' };
  const c = colorMap[card.color];
  let shape = '';
  if (card.shape === 'circle') {
    shape = `<circle cx="16" cy="16" r="9" fill="${c}" stroke="#26292B" stroke-width="2" />`;
  } else if (card.shape === 'triangle') {
    shape = `<polygon points="16,6 26,25 6,25" fill="${c}" stroke="#26292B" stroke-width="2" stroke-linejoin="round" />`;
  } else {
    shape = `<rect x="7" y="7" width="18" height="18" rx="3" fill="${c}" stroke="#26292B" stroke-width="2" />`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true">${shape}</svg>`;
}
