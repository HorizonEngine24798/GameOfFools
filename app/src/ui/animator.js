/**
 * 2D Tabletop FLIP Animator (First, Last, Invert, Play)
 * Strictly flat 2D sliding for pieces, tokens, cards, and chips.
 * Handles both HTML elements (auto-promoting inline spans so CSS transform applies)
 * and SVG elements (scaling screen-pixel deltas by inverse getScreenCTM()).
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
  return rects;
}

export function playFlipTransition(container, prevRects) {
  if (!container || REDUCED_MOTION) return;

  if (prevRects && prevRects.size > 0) {
    const moving = [];
    container.querySelectorAll('[data-flip-id]').forEach((el) => {
      const id = el.getAttribute('data-flip-id');
      const prev = prevRects.get(id);
      if (!prev) {
        if (el.hasAttribute('data-slide-enter')) {
          ensureTransformable(el);
          const [lx, ly] = toLocalDelta(el, -16, -10);
          moving.push({ el, dx: lx, dy: ly, isEnter: true });
        }
        return;
      }
      const cur = el.getBoundingClientRect();
      const sDx = prev.left - cur.left;
      const sDy = prev.top - cur.top;
      if (Math.abs(sDx) > 1.5 || Math.abs(sDy) > 1.5) {
        ensureTransformable(el);
        const [lx, ly] = toLocalDelta(el, sDx, sDy);
        moving.push({ el, dx: lx, dy: ly, isEnter: false });
      }
    });

    if (moving.length > 0) {
      for (const { el, dx, dy, isEnter } of moving) {
        el.style.transition = 'none';
        el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
        if (isEnter) el.style.opacity = '0.25';
      }
      void container.offsetHeight;
      for (const { el, isEnter } of moving) {
        el.style.transition = 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms ease-out';
        el.style.transform = 'translate(0px, 0px)';
        if (isEnter) el.style.opacity = '1';
        const cleanup = () => {
          el.style.transition = '';
          el.style.transform = '';
          el.removeEventListener('transitionend', cleanup);
        };
        el.addEventListener('transitionend', cleanup);
      }
    }
  } else {
    const enters = Array.from(container.querySelectorAll('[data-slide-enter]'));
    if (enters.length > 0) {
      enters.forEach((el, idx) => {
        ensureTransformable(el);
        const [lx, ly] = toLocalDelta(el, -14, -8);
        el.style.transition = 'none';
        el.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`;
        el.style.opacity = '0';
        void container.offsetHeight;
        const delay = Math.min(idx * 22, 180);
        el.style.transition = `transform 190ms cubic-bezier(0.2, 0.8, 0.2, 1) ${delay}ms, opacity 160ms ease ${delay}ms`;
        el.style.transform = 'translate(0px, 0px)';
        el.style.opacity = '1';
      });
    }
  }
}
