import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';

export type Theme = 'light' | 'dark';
const KEY = 'tnb-theme';

interface ThemeValue {
  theme: Theme;
  /** True once the visitor has picked a theme themselves (it then stops following the OS). */
  explicit: boolean;
  setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeValue | null>(null);

function readSaved(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

const systemTheme = (): Theme => (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

function apply(theme: Theme, animate: boolean) {
  const root = document.documentElement;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (animate && !reduce) {
    root.classList.add('theme-transition');
    window.setTimeout(() => root.classList.remove('theme-transition'), 260);
  }
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', theme === 'dark' ? '#1b1815' : '#f5efe6'));
}

/**
 * Theme state. public/theme-init.js already set data-theme before the first
 * paint (saved choice, else the OS setting), so React only reads it here.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'));
  const [explicit, setExplicit] = useState(() => readSaved() !== null);

  // Follow the OS while the visitor has not chosen.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onChange = () => {
      if (readSaved() !== null) return;
      const next = systemTheme();
      apply(next, true);
      setThemeState(next);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const setTheme = useCallback((t: Theme) => {
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* private mode: still switch for this visit */
    }
    apply(t, true);
    setThemeState(t);
    setExplicit(true);
  }, []);

  const value = useMemo(() => ({ theme, explicit, setTheme }), [theme, explicit, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

/** A real toggle button: "Dark theme", pressed or not. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const dark = theme === 'dark';
  return (
    <button
      type="button"
      className={`icon-btn ${className}`}
      aria-pressed={dark}
      aria-label="Dark theme"
      title={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      <span className="relative block h-5 w-5" aria-hidden="true">
        <Sun size={20} className={`absolute inset-0 transition-all duration-200 ${dark ? 'scale-50 rotate-90 opacity-0' : 'opacity-100'}`} />
        <Moon size={20} className={`absolute inset-0 transition-all duration-200 ${dark ? 'opacity-100' : 'scale-50 -rotate-90 opacity-0'}`} />
      </span>
    </button>
  );
}
