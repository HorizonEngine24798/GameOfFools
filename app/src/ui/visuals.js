/**
 * Visual Card, Casino Table Shoe/Trash, Peekable Hole Card & Chip Primitives (Transit Logic UI)
 */

const SUIT_PIP = {
  red: '◆',
  blue: '●',
  green: '▲',
  yellow: '■',
  black: '♠',
  white: '♦',
};

let globalPinMyCardsOpen = false;
const pinnedCardKeys = new Set();

export function isMyCardsPinnedOpen() {
  return globalPinMyCardsOpen;
}

export function togglePinMyCardsOpen() {
  globalPinMyCardsOpen = !globalPinMyCardsOpen;
  return globalPinMyCardsOpen;
}

export function renderPlayingCard(value, options = {}) {
  const {
    color = null, // 'red' | 'blue' | 'green' | 'yellow' | 'black' | 'white'
    faceDown = false,
    subLabel = '',
    width = 58,
    height = 82,
    blindForehead = false,
  } = options;

  const colorMap = {
    red: '#D32F2F',
    blue: '#0277BD',
    green: '#00796B',
    yellow: '#C79100',
    black: '#1E2226',
    white: '#26292B',
  };

  if (faceDown || value === null || value === '?') {
    const backTint = color && colorMap[color] ? colorMap[color] : '#2C3E50';
    return `
      <div class="casino-card casino-card-facedown ${blindForehead ? 'casino-card-forehead-blind' : ''}"
           style="width:${width}px;height:${height}px;--card-accent:${backTint};"
           aria-label="Face-down card ${subLabel}"
           ${blindForehead ? 'title="On Your Forehead — Visible to opponents, blind to you!"' : ''}>
        <div class="casino-card-back-frame">
          <svg width="${Math.max(20, width - 18)}" height="${Math.max(24, height - 28)}" viewBox="0 0 36 48" aria-hidden="true">
            <rect x="2" y="2" width="32" height="44" rx="4" fill="none" stroke="${backTint}" stroke-width="1.8" stroke-dasharray="3 2"/>
            <polygon points="18,12 26,24 18,36 10,24" fill="${backTint}" opacity="0.88"/>
            <circle cx="18" cy="24" r="3.2" fill="#FFFFFF"/>
          </svg>
          ${subLabel ? `<span class="casino-card-sublabel" style="color:${backTint};">${subLabel}</span>` : ''}
        </div>
      </div>
    `;
  }

  const ink = color ? (colorMap[color] || '#1E2226') : '#1E2226';
  const isDarkFace = color === 'black';
  const bg = isDarkFace ? '#1E2226' : '#FFFFFF';
  const textColor = isDarkFace ? '#FFFFFF' : ink;
  const pip = color && SUIT_PIP[color] ? SUIT_PIP[color] : '♠';
  const displayVal = value === '*' ? '×' : value === '/' ? '÷' : value === '-' ? '−' : value;
  const fontSize = String(displayVal).length > 2 ? Math.max(13, Math.round(width * 0.27)) : Math.max(17, Math.round(width * 0.36));

  return `
    <div class="casino-card casino-card-faceup"
         style="width:${width}px;height:${height}px;background:${bg};color:${textColor};border-color:${isDarkFace ? '#F2B705' : ink};">
      <span class="casino-card-corner top-left">
        <span>${displayVal}</span><span class="casino-pip">${pip}</span>
      </span>
      <span class="casino-card-center" style="font-size:${fontSize}px;">${displayVal}</span>
      ${subLabel ? `<span class="casino-card-sublabel">${subLabel}</span>` : ''}
      <span class="casino-card-corner bottom-right">
        <span>${displayVal}</span>
      </span>
    </div>
  `;
}

/**
 * Renders the local player's own private hole card FACE-DOWN by default,
 * uncovering smoothly on mouse hover OR click-to-pin (authentic casino table peek!).
 */
export function renderPeekableCard(value, options = {}) {
  const {
    peekKey = '',
    color = null,
    subLabel = 'YOUR CARD',
    backColor = null,
    width = 58,
    height = 82,
    forceFaceUp = false,
  } = options;

  if (value === null || value === undefined || value === '?') {
    return renderPlayingCard(null, { color: backColor || color, faceDown: true, subLabel, width, height });
  }
  if (forceFaceUp) {
    return renderPlayingCard(value, { color, faceDown: false, subLabel, width, height });
  }

  const isPinned = globalPinMyCardsOpen || (peekKey && pinnedCardKeys.has(peekKey));
  return `
    <div class="casino-peek-wrapper ${isPinned ? 'is-pinned-open' : ''}"
         style="width:${width}px;height:${height}px;"
         data-peek-card="${peekKey || 'card'}"
         title="Hover to peek · Click to pin face-up">
      <div class="casino-peek-face">
        ${renderPlayingCard(value, { color, faceDown: false, subLabel, width, height })}
      </div>
      <div class="casino-peek-cover">
        ${renderPlayingCard(null, { color: backColor || 'black', faceDown: true, subLabel: 'PEEK', width, height })}
        <span class="casino-peek-corner-curl" aria-hidden="true"></span>
      </div>
    </div>
  `;
}

/**
 * Binds click-to-pin peek handlers & optional rail "Uncover All My Cards" toggle button.
 */
export function bindCasinoPeekInteractions(container, onPinChange = null) {
  if (!container) return;
  container.querySelectorAll('[data-peek-card]').forEach((el) => {
    el.addEventListener('click', (e) => {
      // If inside a card-play button that requires selection, still allow Shift/Click or toggle if not consuming action
      const key = el.getAttribute('data-peek-card');
      if (e.currentTarget.closest('button[data-play-direct]')) return;
      e.stopPropagation();
      if (key) {
        if (pinnedCardKeys.has(key)) pinnedCardKeys.delete(key);
        else pinnedCardKeys.add(key);
      }
      el.classList.toggle('is-pinned-open');
      if (onPinChange) onPinChange();
    });
  });

  const pinAllBtn = container.querySelector('[data-toggle-pin-all-cards]');
  if (pinAllBtn) {
    pinAllBtn.addEventListener('click', () => {
      togglePinMyCardsOpen();
      container.querySelectorAll('[data-peek-card]').forEach((el) => {
        el.classList.toggle('is-pinned-open', globalPinMyCardsOpen);
      });
      pinAllBtn.textContent = globalPinMyCardsOpen ? 'Cover My Cards (Face-Down)' : 'Pin My Cards Uncovered';
      if (onPinChange) onPinChange();
    });
  }
}

/**
 * Physical Casino Dealer Deck Shoe widget on the table felt.
 */
export function renderDeckShoe(remainingCount = null, label = 'DEALER SHOE', backColor = 'black') {
  const layers = remainingCount === null ? 3 : Math.max(0, Math.min(4, Math.ceil(remainingCount / 6)));
  return `
    <div class="casino-shoe-widget" data-casino-shoe="1" title="${label}${remainingCount !== null ? ` (${remainingCount} cards)` : ''}">
      <div class="casino-shoe-stack">
        ${layers === 0
          ? `<div class="casino-shoe-empty">EMPTY</div>`
          : Array.from({ length: layers }, (_, i) => `
              <div class="casino-shoe-layer" style="transform:translate(${-i * 2}px, ${-i * 2.5}px);z-index:${i + 1};">
                ${renderPlayingCard(null, { faceDown: true, color: backColor, width: 44, height: 62 })}
              </div>
            `).join('')}
      </div>
      <div class="casino-zone-caption">
        <span>${label}</span>
        ${remainingCount !== null ? `<strong class="tabular-nums">${remainingCount}</strong>` : ''}
      </div>
    </div>
  `;
}

/**
 * Physical Trash / Muck Discard Tray on the casino felt.
 * Shows discarded cards tossed at slight angles with fly-in motion from player seats!
 */
export function renderTrashTray({
  cards = [],
  faceUp = false,
  totalCount = null,
  label = faceUp ? 'FACE-UP TRASH' : 'MUCK / TRASH',
  flipPrefix = 'trash-card',
} = {}) {
  const count = totalCount !== null ? totalCount : cards.length;
  const visibleSample = faceUp
    ? cards.slice(-4)
    : Array.from({ length: Math.min(4, count) }, (_, i) => `?_${i}`);
  const angles = [-11, 7, -4, 9];

  return `
    <div class="casino-trash-widget" data-casino-trash="1" title="${label} (${count} discarded)">
      <div class="casino-trash-tray">
        ${count === 0
          ? `<div class="casino-trash-empty">TRASH</div>`
          : visibleSample.map((c, idx) => {
              const rot = angles[idx % angles.length];
              const ox = (idx - 1.5) * 4;
              const oy = (idx % 2 === 0 ? -2 : 2);
              const val = typeof c === 'object' && c !== null ? c.val : c;
              const col = typeof c === 'object' && c !== null ? c.color : (faceUp ? 'red' : 'black');
              return `
                <div class="casino-trash-card-slot"
                     data-flip-id="${flipPrefix}-${count - visibleSample.length + idx}"
                     data-trash-enter
                     style="--trash-rot:${rot}deg;transform:translate(${ox}px, ${oy}px) rotate(${rot}deg);z-index:${idx + 1};">
                  ${renderPlayingCard(faceUp ? val : null, { faceDown: !faceUp, color: col, width: 42, height: 58 })}
                </div>
              `;
            }).join('')}
      </div>
      <div class="casino-zone-caption">
        <span>${label}</span>
        <strong class="tabular-nums">${count}</strong>
      </div>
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
  const layers = Math.max(1, Math.min(5, Math.ceil((Number(count) || 1) / 7)));
  const chipColor = count === 0 ? '#90A4AE' : Number(count) >= 20 ? '#D32F2F' : Number(count) >= 10 ? '#F2B705' : '#0288D1';
  const discs = Array.from({ length: layers }, (_, i) => {
    const cy = 15 - i * 2.4;
    return `<ellipse cx="10" cy="${cy}" rx="7.6" ry="3.5" fill="${chipColor}" stroke="#1E2226" stroke-width="1.3"/>`;
  }).join('');
  return `
    <span class="badge casino-chip-pill">
      <svg width="18" height="18" viewBox="0 0 20 19" aria-hidden="true">${discs}<circle cx="10" cy="${15 - (layers - 1) * 2.4}" r="2.1" fill="#FFFFFF"/></svg>
      <span class="tabular-nums"><strong>${count}</strong>${label ? ' ' + label : ''}</span>
    </span>
  `;
}
