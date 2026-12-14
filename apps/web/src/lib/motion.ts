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

/** Update 3 adds page (page transitions: old page out in pageOut, new page in) and stagger (gap between cards that fall in one by one). */
export const DUR = { press: 0.12, control: 0.18, feedback: 0.22, sheet: 0.24, reveal: 0.32, entrance: 0.56, page: 0.24, pageOut: 0.14, stagger: 0.04 } as const;

export const MOTION = {
  /** Active underline under nav links and category tabs; star picks. */
  control: { duration: DUR.control, ease: EASE },
  press: { duration: DUR.press, ease: EASE },
  feedback: { duration: DUR.feedback, ease: EASE },
  /** A cart row leaving after the server accepted the removal. */
  rowExit: { duration: DUR.feedback, ease: EASE_IN },
  /** Update 3: the pill of a SegmentedControl or tab nav sliding to the new choice (a soft spring, no wobble). */
  pill: { type: 'spring', stiffness: 520, damping: 40, mass: 0.7 },
  /** Update 3: list rows moving to make room (Admin and Owner lists). */
  layout: { type: 'spring', stiffness: 420, damping: 38, mass: 0.8 },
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

/** How long the add-to-cart flight takes (ms); the header badge waits for it to land. */
export const CART_FLIGHT_MS = 640;

/**
 * The picture on the card an "Add to plan" button sits in: the dish photo
 * if the card shows one, else the dish's cartoon. Mark any wrapper with
 * data-plan-source when the button is not inside the card's li or article.
 */
export function cardPicture(from: HTMLElement | null): HTMLImageElement | null {
  const card = from?.closest('[data-plan-source], li, article');
  if (!card) return null;
  const shown = (img: HTMLImageElement | null) => (img && img.getBoundingClientRect().width > 0 ? img : null);
  return shown(card.querySelector<HTMLImageElement>('img.photo-img')) ?? shown(card.querySelector<HTMLImageElement>('img[data-illustration]'));
}

/** Restart a one-shot CSS animation class on an element. */
function replay(el: Element | null | undefined, className: string) {
  if (!el) return;
  el.classList.remove(className);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(className);
}

/**
 * The plan arrived in the header cart (Update 3): the basket squashes and
 * wiggles and a "+1" floats up, while the badge rolls to the new count
 * (Layout's PlanLink holds the old number until the landing time).
 */
function cartArrived(target: HTMLElement) {
  replay(target, 'cart-receive');
  replay(target.querySelector('svg'), 'anim-basket');
  const r = target.getBoundingClientRect();
  const plus = document.createElement('span');
  plus.className = 'plus-one is-fixed';
  plus.textContent = '+1';
  plus.setAttribute('aria-hidden', 'true');
  Object.assign(plus.style, { left: `${r.left + r.width / 2}px`, top: `${r.top - 2}px` });
  document.body.appendChild(plus);
  window.setTimeout(() => plus.remove(), 1000);
}

/**
 * Add-to-cart cue (Update 3): a 64px copy of the dish photo (or its
 * cartoon) is tossed from the card into the header basket along an arc,
 * tumbling a little and shrinking as it drops in; then the basket catches
 * it (cartArrived). Purely decorative: aria-hidden, pointer-events none,
 * never focusable, and cancelled at once if the cart icon leaves the page.
 * Reduced motion: no flight and no bounce; the badge changes with a short
 * tint and the toast still confirms. Call only after the server accepted
 * the add.
 */
export function flyToCart(from: HTMLElement | null) {
  const target = cartTarget();
  if (!from || !target || prefersReducedMotion() || typeof document.body.animate !== 'function') return;
  const picture = cardPicture(from);
  const source = picture ?? from;
  const a = source.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  // The badge keeps its old number until the flight lands (or at once if nothing flies).
  target.dataset.landingAt = String(performance.now() + CART_FLIGHT_MS);
  if (a.bottom < 0 || a.top > window.innerHeight) {
    target.dataset.landingAt = '0';
    cartArrived(target);
    return;
  }

  const size = 64;
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  const dx = b.left + b.width / 2 - ax;
  const dy = b.top + b.height / 2 - ay;
  const wrap = document.createElement('div');
  wrap.className = 'fly-ghost-wrap';
  wrap.setAttribute('aria-hidden', 'true');
  Object.assign(wrap.style, { left: `${ax - size / 2}px`, top: `${ay - size / 2}px`, width: `${size}px`, height: `${size}px` });
  const ghost = document.createElement(picture ? 'img' : 'span');
  ghost.className = 'fly-ghost';
  if (ghost instanceof HTMLImageElement && picture) {
    ghost.src = picture.currentSrc || picture.src;
    ghost.alt = '';
    if (!picture.classList.contains('photo-img')) ghost.dataset.art = '';
  }
  wrap.appendChild(ghost);
  document.body.appendChild(wrap);

  // Across at an even pace; up quickly to a point just above the basket, then a short drop into it.
  const apex = Math.max(22, Math.min(ay, ay + dy) - Math.min(80, 24 + Math.abs(dx) * 0.12)) - ay;
  const across = wrap.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` }], {
    duration: CART_FLIGHT_MS,
    easing: 'cubic-bezier(0.42, 0, 0.58, 1)',
  });
  const upDown = ghost.animate(
    [
      { transform: 'translateY(0) scale(1) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(0.15, 0.75, 0.35, 1)' },
      { transform: `translateY(${apex}px) scale(0.62) rotate(-18deg)`, opacity: 1, offset: 0.72, easing: 'cubic-bezier(0.55, 0, 0.9, 0.45)' },
      { transform: `translateY(${dy}px) scale(0.26) rotate(22deg)`, opacity: 0.7 },
    ],
    { duration: CART_FLIGHT_MS },
  );
  let frame = 0;
  const watch = () => {
    if (!target.isConnected) upDown.cancel();
    else frame = requestAnimationFrame(watch);
  };
  frame = requestAnimationFrame(watch);
  const cleanUp = () => {
    cancelAnimationFrame(frame);
    across.cancel();
    wrap.remove();
  };
  upDown.onfinish = () => {
    cleanUp();
    cartArrived(target);
  };
  upDown.oncancel = () => {
    cleanUp();
    target.dataset.landingAt = '0';
  };
}
