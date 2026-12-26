/**
 * 2D Tabletop & Casino FLIP Animator (First, Last, Invert, Play)
 * - Slides pieces, tokens, chips, and swapped cards smoothly between positions.
 * - Deals new cards (`[data-deal-from-shoe]` / `[data-slide-enter]`) directly out of `[data-casino-shoe]` if present on the table!
 * - Tosses newly discarded cards (`[data-trash-enter]`) across the felt into `[data-casino-trash]`.
 */

const REDUCED_MOTION = typeof window !== 'undefined'
  && window.matchMedia
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function toLocalDelta(el, screenDx, screenDy) {
  if (typeof SVGElement !== 'undefined' && el instanceof SVGElement && el.ownerSVGElement) {
    const ctm = el.ownerSVGElement.getScreenCTM();
    if (ctm && ctm.a && ctm.d) {
      return [screenDx / ctm.a, screenDy / ctm.d];
    }
  }
  return [screenDx, screenDy];
}

function ensureTransformable(el) {
  if (typeof HTMLElement !== 'undefined' && el instanceof HTMLElement) {
    const disp = window.getComputedStyle(el).display;
    if (disp === 'inline') {
      el.style.display = 'inline-block';
    }
  }
}

export function captureFlipSnapshot(container) {
  const rects = new Map();
  if (!container || REDUCED_MOTION) return rects;
  container.querySelectorAll('[data-flip-id]').forEach((el) => {
    const id = el.getAttribute('data-flip-id');
    if (!id) return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      rects.set(id, { left: r.left, top: r.top });
    }
  });
  const potEl = container.querySelector('.poker-center-pot') || container.querySelector('.board-canvas');
  if (potEl) {
    const pr = potEl.getBoundingClientRect();
    rects.set('__table_center__', { left: pr.left + pr.width / 2 - 22, top: pr.top + pr.height / 2 - 30 });
  }
  return rects;
}

export function playFlipTransition(container, prevRects) {
  if (!container || REDUCED_MOTION) return;

  const shoeEl = container.querySelector('[data-casino-shoe]');
  const shoeRect = shoeEl ? shoeEl.getBoundingClientRect() : null;
  const centerPrev = prevRects?.get('__table_center__');

  const moving = [];
  let dealStagger = 0;

  container.querySelectorAll('[data-flip-id]').forEach((el) => {
    const id = el.getAttribute('data-flip-id');
    const prev = prevRects ? prevRects.get(id) : null;
    const cur = el.getBoundingClientRect();
    if (cur.width === 0 && cur.height === 0) return;

    if (!prev) {
      if (el.hasAttribute('data-trash-enter') && centerPrev) {
        ensureTransformable(el);
        const [lx, ly] = toLocalDelta(el, centerPrev.left - cur.left, centerPrev.top - cur.top);
        moving.push({ el, dx: lx, dy: ly, isEnter: true, isTrash: true, delay: 0 });
        return;
      }
      if (el.hasAttribute('data-slide-enter') || el.hasAttribute('data-deal-card')) {
        ensureTransformable(el);
        let sDx = -18;
        let sDy = -12;
        if (shoeRect && shoeRect.width > 0) {
          sDx = (shoeRect.left + 8) - cur.left;
          sDy = (shoeRect.top + 6) - cur.top;
        }
        const [lx, ly] = toLocalDelta(el, sDx, sDy);
        moving.push({
          el,
          dx: lx,
          dy: ly,
          isEnter: true,
          isDeal: Boolean(shoeRect),
          delay: Math.min(dealStagger * 45, 240),
        });
        dealStagger++;
      }
      return;
    }

    const sDx = prev.left - cur.left;
    const sDy = prev.top - cur.top;
    if (Math.abs(sDx) > 1.5 || Math.abs(sDy) > 1.5) {
      ensureTransformable(el);
      const [lx, ly] = toLocalDelta(el, sDx, sDy);
      moving.push({ el, dx: lx, dy: ly, isEnter: false, delay: 0 });
    }
  });

  if (moving.length === 0) return;

  for (const item of moving) {
    const { el, dx, dy, isEnter, isTrash } = item;
    el.style.transition = 'none';
    const baseRot = el.style.getPropertyValue('--trash-rot') || '0deg';
    el.style.transform = isTrash
      ? `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(-28deg) scale(1.08)`
      : `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)${baseRot !== '0deg' ? ` rotate(${baseRot})` : ''}`;
    if (isEnter) el.style.opacity = '0.2';
  }

  void container.offsetHeight;

  for (const item of moving) {
    const { el, isEnter, isDeal, isTrash, delay } = item;
    const dur = isDeal || isTrash ? 290 : 210;
    const baseRot = el.style.getPropertyValue('--trash-rot');
    el.style.transition = `transform ${dur}ms cubic-bezier(0.2, 0.85, 0.25, 1) ${delay}ms, opacity 190ms ease-out ${delay}ms`;
    el.style.transform = baseRot ? `rotate(${baseRot})` : 'translate(0px, 0px)';
    if (isEnter) el.style.opacity = '1';
    const cleanup = () => {
      el.style.transition = '';
      if (!baseRot) el.style.transform = '';
      el.removeEventListener('transitionend', cleanup);
    };
    el.addEventListener('transitionend', cleanup);
  }
}
