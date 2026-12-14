import { useCallback, useEffect, useRef, useState } from 'react';
import { matchPath, useLocation } from 'react-router';
import { motion } from 'motion/react';
import { Link } from '../AppLink';
import { MOTION, prefersReducedMotion } from '../../lib/motion';

export interface TabNavItem {
  to: string;
  label: string;
  /** Current only on exactly this path (an Overview tab), not on pages below it. */
  end?: boolean;
  /** Also current on these path patterns, e.g. an editor opened from this tab. */
  also?: string[];
  /** A small count after the label, e.g. pending applications. */
  badge?: number | null;
  /** What the badge means, read by screen readers, e.g. "2 waiting for review". */
  badgeLabel?: string;
}

/** The tab for this path: the one whose matching pattern is the most specific. */
function currentIndex(items: TabNavItem[], pathname: string) {
  let best = -1;
  let bestLength = -1;
  items.forEach((item, i) => {
    const patterns = [item.end ? item.to : `${item.to}/*`, ...(item.also ?? [])];
    for (const pattern of patterns) {
      if (matchPath({ path: pattern, end: true }, pathname) && pattern.length > bestLength) {
        best = i;
        bestLength = pattern.length;
      }
    }
  });
  return best;
}

/**
 * The Stall Owner and Admin section tabs (Update 3): a column on computers,
 * a strip you can swipe on phones. A pill slides to the current tab while
 * the nav itself stays still (it keeps its own view-transition name, see
 * styles.css), and on phones the current tab is scrolled into view.
 */
export function TabNav({
  id,
  label,
  title,
  items,
  current: forced,
}: {
  id: string;
  label: string;
  title?: string;
  items: TabNavItem[];
  /** The `to` of the tab to mark current, when the path alone cannot tell (a stall's editor opened from Applications). */
  current?: string | null;
}) {
  const { pathname } = useLocation();
  const list = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  const forcedIndex = forced ? items.findIndex((i) => i.to === forced) : -1;
  const current = forcedIndex >= 0 ? forcedIndex : currentIndex(items, pathname);

  const measure = useCallback(() => {
    const ul = list.current;
    if (!ul) return;
    const more = ul.scrollWidth - ul.clientWidth > 2;
    setEdges({ start: more && ul.scrollLeft > 2, end: more && ul.scrollLeft < ul.scrollWidth - ul.clientWidth - 2 });
  }, []);

  useEffect(() => {
    const ul = list.current;
    if (!ul || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(ul);
    return () => observer.disconnect();
  }, [measure]);

  // On the phone strip, bring the current tab to the middle.
  useEffect(() => {
    const ul = list.current;
    const link = ul?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!ul || !link || ul.scrollWidth <= ul.clientWidth) return;
    const box = ul.getBoundingClientRect();
    const tab = link.getBoundingClientRect();
    ul.scrollBy({ left: tab.left - box.left - (box.width - tab.width) / 2, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [current]);

  return (
    <nav aria-label={label} data-area-nav className="tab-nav min-w-0 lg:sticky lg:top-24 lg:self-start">
      {title && <p className="mb-2 text-xs font-bold tracking-[0.14em] text-muted uppercase">{title}</p>}
      <ul ref={list} className="tab-nav-list" data-more-start={edges.start || undefined} data-more-end={edges.end || undefined} onScroll={measure}>
        {items.map((item, i) => {
          const active = i === current;
          return (
            <li key={item.to}>
              <Link to={item.to} className="tab-nav-link" aria-current={active ? 'page' : undefined}>
                {active && <motion.span layoutId={`${id}-pill`} className="tab-pill" transition={MOTION.pill} aria-hidden="true" />}
                <span className="tab-nav-text">
                  {item.label}
                  {item.badge ? (
                    <span className="tab-badge">
                      <span aria-hidden="true">{item.badge}</span>
                      <span className="sr-only">{`, ${item.badgeLabel ?? item.badge}`}</span>
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
