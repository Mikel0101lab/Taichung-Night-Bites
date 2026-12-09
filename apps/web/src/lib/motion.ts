/**
 * Shared motion presets (Update 2, U2-05).
 *
 * One place for timing so every surface moves the same way. The CSS side
 * mirrors these as --dur-* custom properties in styles.css; keep the two in
 * step. Durations (seconds here, ms in CSS):
 *
 *   press     120  button/card press feedback
 *   control   180  hover, focus, nav/tab indicator, theme toggle
 *   feedback  220  status messages, result-set swap, cart row exit, badge
 *   sheet     240  drawer/sheet/dialog entrance (exit is ~25% shorter)
 *   reveal    320  section fade-in on scroll, once per visit
 *   entrance  560  first-visit hero sequence, end to end
 *
 * Rules: animate opacity/transform only; content is visible by default and
 * never waits on JavaScript; with "reduce motion" travel, scaling and the
 * thumbnail flight are dropped while fades and state changes remain
 * (MotionConfig reducedMotion="user" in main.tsx does the same for Motion).
 */
export const EASE = [0.22, 1, 0.36, 1] as const;
export const EASE_IN = [0.4, 0, 1, 1] as const;

export const DUR = { press: 0.12, control: 0.18, feedback: 0.22, sheet: 0.24, reveal: 0.32, entrance: 0.56 } as const;

export const MOTION = {
  /** Active underline under nav links and category tabs; star picks. */
  control: { duration: DUR.control, ease: EASE },
  press: { duration: DUR.press, ease: EASE },
  feedback: { duration: DUR.feedback, ease: EASE },
  /** A cart row leaving after the server accepted the removal. */
  rowExit: { duration: DUR.feedback, ease: EASE_IN },
} as const;

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** The visible cart icon in the header (desktop or mobile), if any. */
function cartTarget() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-cart-target]')) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height) return el;
  }
  return null;
}

/**
 * Add-to-cart cue: a small copy of the dish photo (or a dot) glides from the
 * button's card to the header cart icon, then is removed. Purely decorative:
 * aria-hidden, pointer-events none, never focusable, skipped with reduced
 * motion, and cancelled at once if the source or the cart icon leaves the page.
 * Call only after the server accepted the add.
 */
export function flyToCart(from: HTMLElement | null) {
  if (!from || prefersReducedMotion() || typeof document.body.animate !== 'function') return;
  const target = cartTarget();
  if (!target) return;
  const img = from.closest('[data-plan-source], li, article')?.querySelector<HTMLImageElement>('img.photo-img');
  const source = img && img.getBoundingClientRect().width ? img : from;
  const a = source.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (a.bottom < 0 || a.top > window.innerHeight) return; // source scrolled away: nothing to connect

  const size = img === source ? 56 : 18;
  const ghost = document.createElement(img === source ? 'img' : 'span');
  if (ghost instanceof HTMLImageElement && img) {
    ghost.src = img.currentSrc || img.src;
    ghost.alt = '';
  }
  ghost.setAttribute('aria-hidden', 'true');
  ghost.className = 'fly-ghost';
  Object.assign(ghost.style, {
    width: `${size}px`,
    height: `${size}px`,
    left: `${a.left + a.width / 2 - size / 2}px`,
    top: `${a.top + a.height / 2 - size / 2}px`,
  });
  document.body.appendChild(ghost);

  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = ghost.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 0.95 },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 24}px) scale(0.7)`, opacity: 0.9, offset: 0.6 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.25)`, opacity: 0.2 },
    ],
    { duration: 340, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  );
  let frame = 0;
  const watch = () => {
    if (!target.isConnected) anim.cancel();
    else frame = requestAnimationFrame(watch);
  };
  frame = requestAnimationFrame(watch);
  const done = () => {
    cancelAnimationFrame(frame);
    ghost.remove();
    target.classList.remove('cart-receive');
    void target.offsetWidth; // restart the receive pulse
    target.classList.add('cart-receive');
  };
  anim.onfinish = done;
  anim.oncancel = () => {
    cancelAnimationFrame(frame);
    ghost.remove();
  };
}
