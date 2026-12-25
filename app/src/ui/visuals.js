/**
 * Visual Card, Chip, & Symbol SVG Primitives (Transit Logic UI)
 */

const SUIT_PIP = {
  red: '◆',
  blue: '●',
  green: '▲',
  yellow: '■',
  black: '⬢',
  white: '○',
};

export function renderPlayingCard(value, options = {}) {
  const {
    color = null, // 'red' | 'blue' | 'green' | 'yellow' | 'black' | 'white'
    faceDown = false,
    subLabel = '',
    width = 58,
    height = 80,
  } = options;

  const colorMap = {
    red: '#E53935',
    blue: '#0088CC',
    green: '#008D4C',
    yellow: '#C79100',
    black: '#26292B',
    white: '#26292B',
  };

  if (faceDown || value === null || value === '?') {
    const backTint = color && colorMap[color] ? colorMap[color] : '#455A64';
    return `
      <div class="tile-btn tile-hidden" style="width:${width}px;height:${height}px;border-color:${backTint};position:relative;cursor:default;padding:4px;" aria-label="Face-down card ${subLabel}">
        <svg width="${Math.max(20, width - 16)}" height="${Math.max(24, height - 28)}" viewBox="0 0 36 48" aria-hidden="true">
          <rect x="2" y="2" width="32" height="44" rx="4" fill="none" stroke="${backTint}" stroke-width="2" stroke-dasharray="4 2"/>
          <polygon points="18,14 25,24 18,34 11,24" fill="${backTint}" opacity="0.85"/>
          <circle cx="18" cy="24" r="3" fill="#FFFFFF"/>
        </svg>
        ${subLabel ? `<span style="font-size:8.5px;font-weight:800;letter-spacing:0.05em;color:${backTint};margin-top:1px;">${subLabel}</span>` : ''}
      </div>
    `;
  }

  const ink = color ? (colorMap[color] || '#26292B') : '#26292B';
  const bg = color === 'black' ? '#26292B' : '#FFFFFF';
  const textColor = color === 'black' ? '#FFFFFF' : ink;
  const pip = color && SUIT_PIP[color] ? SUIT_PIP[color] : '';
  const displayVal = value === '*' ? '×' : value === '/' ? '÷' : value === '-' ? '−' : value;

  return `
    <div class="tile-btn" style="width:${width}px;height:${height}px;background:${bg};color:${textColor};border-color:${ink};position:relative;cursor:default;">
      <span style="position:absolute;top:3px;left:5px;font-size:9.5px;font-weight:800;line-height:1;">${displayVal}${pip ? `<span style="font-size:8px;margin-left:1px;">${pip}</span>` : ''}</span>
      <span style="font-size:${String(displayVal).length > 2 ? 16 : 21}px;font-weight:800;line-height:1;">${displayVal}</span>
      ${subLabel ? `<span style="font-size:8.5px;font-weight:700;letter-spacing:0.04em;opacity:0.85;margin-top:2px;">${subLabel}</span>` : ''}
      <span style="position:absolute;bottom:3px;right:5px;font-size:9px;font-weight:800;line-height:1;opacity:0.65;">${displayVal}</span>
    </div>
  `;
}

export function renderSymbolSvg(sym, size = 32) {
  if (sym === 'sun') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-label="Sun"><circle cx="16" cy="16" r="7" fill="#F2B705" stroke="#26292B" stroke-width="2"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3" stroke="#26292B" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (sym === 'moon') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-label="Moon"><path d="M21 6a10 10 0 1 0 5 18 8 8 0 0 1-5-18z" fill="#0088CC" stroke="#26292B" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }
  if (sym === 'star') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-label="Star"><polygon points="16,4 19.5,11.5 28,12.5 21.8,18.2 23.4,26.5 16,22.4 8.6,26.5 10.2,18.2 4,12.5 12.5,11.5" fill="#7B3F9E" stroke="#26292B" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }
  if (sym === 'rock') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-label="Rock"><polygon points="9,10 23,10 26,18 20,25 12,25 6,18" fill="#546E7A" stroke="#26292B" stroke-width="2"/></svg>`;
  }
  if (sym === 'paper') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-label="Paper"><rect x="7" y="5" width="18" height="22" rx="2" fill="#FFFFFF" stroke="#26292B" stroke-width="2"/><line x1="11" y1="11" x2="21" y2="11" stroke="#0088CC" stroke-width="2"/><line x1="11" y1="16" x2="21" y2="16" stroke="#0088CC" stroke-width="2"/></svg>`;
  }
  if (sym === 'scissors') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-label="Scissors"><path d="M8 8l16 16M24 8L8 24" stroke="#E53935" stroke-width="3" stroke-linecap="round"/><circle cx="9" cy="23" r="3" fill="#FFF" stroke="#26292B" stroke-width="2"/><circle cx="23" cy="23" r="3" fill="#FFF" stroke="#26292B" stroke-width="2"/></svg>`;
  }
  return '';
}

export function renderChipStack(count, label = 'Chips') {
  const layers = Math.max(1, Math.min(4, Math.ceil((Number(count) || 1) / 8)));
  const discs = Array.from({ length: layers }, (_, i) => {
    const cy = 14 - i * 2.5;
    return `<ellipse cx="10" cy="${cy}" rx="7.5" ry="3.6" fill="${count === 0 ? '#CFD8DC' : '#0088CC'}" stroke="#26292B" stroke-width="1.4"/>`;
  }).join('');
  return `
    <span class="badge" style="gap:6px;padding:4px 10px;background:#FFFFFF;">
      <svg width="18" height="18" viewBox="0 0 20 19" aria-hidden="true">${discs}<circle cx="10" cy="${14 - (layers - 1) * 2.5}" r="2" fill="#FFFFFF"/></svg>
      <span class="tabular-nums"><strong>${count}</strong> ${label}</span>
    </span>
  `;
}
