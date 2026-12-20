/**
 * Visual Card, Chip, Symbol & Track SVG Primitives (Transit Logic UI)
 */

export function renderPlayingCard(value, options = {}) {
  const {
    color = null, // 'red' | 'blue' | 'green' | 'yellow' | 'black' | 'white'
    faceDown = false,
    subLabel = '',
    width = 58,
    height = 80,
  } = options;

  if (faceDown || value === null || value === '?') {
    return `
      <div class="tile-btn tile-hidden" style="width:${width}px;height:${height}px;cursor:default;font-size:22px;">
        <span>?</span>
        ${subLabel ? `<span style="font-size:9px;opacity:0.75;">${subLabel}</span>` : ''}
      </div>
    `;
  }

  const colorMap = {
    red: '#E53935',
    blue: '#0088CC',
    green: '#008D4C',
    yellow: '#D49B00',
    black: '#26292B',
    white: '#26292B',
  };
  const ink = color ? (colorMap[color] || '#26292B') : '#26292B';
  const bg = color === 'black' ? '#26292B' : '#FFFFFF';
  const textColor = color === 'black' ? '#FFFFFF' : ink;

  return `
    <div class="tile-btn" style="width:${width}px;height:${height}px;background:${bg};color:${textColor};border-color:${ink};position:relative;cursor:default;">
      <span style="position:absolute;top:4px;left:6px;font-size:10px;font-weight:700;">${value}</span>
      <span style="font-size:22px;font-weight:800;">${value}</span>
      ${subLabel ? `<span style="font-size:9px;font-weight:600;opacity:0.8;">${subLabel}</span>` : ''}
    </div>
  `;
}

export function renderSymbolSvg(sym, size = 32) {
  if (sym === 'sun') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><circle cx="16" cy="16" r="7" fill="#F2B705" stroke="#26292B" stroke-width="2"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3" stroke="#26292B" stroke-width="2" stroke-linecap="round"/></svg>`;
  }
  if (sym === 'moon') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><path d="M21 6a10 10 0 1 0 5 18 8 8 0 0 1-5-18z" fill="#0088CC" stroke="#26292B" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }
  if (sym === 'star') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><polygon points="16,4 19.5,11.5 28,12.5 21.8,18.2 23.4,26.5 16,22.4 8.6,26.5 10.2,18.2 4,12.5 12.5,11.5" fill="#7B3F9E" stroke="#26292B" stroke-width="2" stroke-linejoin="round"/></svg>`;
  }
  if (sym === 'rock') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><polygon points="9,10 23,10 26,18 20,25 12,25 6,18" fill="#546E7A" stroke="#26292B" stroke-width="2"/></svg>`;
  }
  if (sym === 'paper') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><rect x="7" y="5" width="18" height="22" rx="2" fill="#FFFFFF" stroke="#26292B" stroke-width="2"/><line x1="11" y1="11" x2="21" y2="11" stroke="#0088CC" stroke-width="2"/><line x1="11" y1="16" x2="21" y2="16" stroke="#0088CC" stroke-width="2"/></svg>`;
  }
  if (sym === 'scissors') {
    return `<svg width="${size}" height="${size}" viewBox="0 0 32 32"><path d="M8 8l16 16M24 8L8 24" stroke="#E53935" stroke-width="3" stroke-linecap="round"/><circle cx="9" cy="23" r="3" fill="#FFF" stroke="#26292B" stroke-width="2"/><circle cx="23" cy="23" r="3" fill="#FFF" stroke="#26292B" stroke-width="2"/></svg>`;
  }
  return '';
}

export function renderChipStack(count, label = 'Chips') {
  return `
    <span class="badge" style="gap:6px;padding:4px 10px;">
      <svg width="14" height="14" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#0088CC" stroke="#26292B" stroke-width="1.5"/><circle cx="8" cy="8" r="2.5" fill="#FFFFFF"/></svg>
      <span class="tabular-nums"><strong>${count}</strong> ${label}</span>
    </span>
  `;
}
