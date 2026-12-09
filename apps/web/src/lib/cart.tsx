import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import type { CartState } from './types';

/**
 * The signed-in user's Budget Cart ("snack plan"). All money arithmetic
 * happens on the server; this context only mirrors the latest answer.
 */
interface CartValue {
  state: CartState | null;
  loading: boolean;
  /** True when the last load failed (state stays null). */
  failed: boolean;
  refresh: () => Promise<void>;
  setBudget: (budget: number) => Promise<CartState>;
  add: (menuItemId: number, quantity?: number) => Promise<CartState>;
  setQuantity: (cartItemId: number, quantity: number) => Promise<CartState>;
  remove: (cartItemId: number) => Promise<CartState>;
  acknowledge: (cartItemId: number) => Promise<CartState>;
  removeUnavailable: () => Promise<CartState>;
  clear: () => Promise<CartState>;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const [state, setState] = useState<CartState | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  // Ignore answers to requests made for an earlier session (sign-out/in races).
  const generation = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++generation.current;
    if (!user) {
      setState(null);
      setFailed(false);
      return;
    }
    setLoading(true);
    try {
      const next = await api<CartState>('/cart');
      if (mine !== generation.current) return;
      setState(next);
      setFailed(false);
    } catch {
      if (mine !== generation.current) return;
      setFailed(true); // the plan page shows an error; the header badge just stays empty
    } finally {
      if (mine === generation.current) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (ready) void refresh();
  }, [ready, refresh]);

  const run = useCallback(async (p: Promise<CartState>) => {
    const next = await p;
    setState(next);
    return next;
  }, []);

  const value = useMemo<CartValue>(
    () => ({
      state,
      loading,
      failed,
      refresh,
      setBudget: (budget) => run(api('/cart/budget', { method: 'PUT', body: { budget_ntd: budget } })),
      add: (menuItemId, quantity = 1) => run(api('/cart/items', { method: 'POST', body: { menu_item_id: menuItemId, quantity } })),
      setQuantity: (id, quantity) => run(api(`/cart/items/${id}`, { method: 'PATCH', body: { quantity } })),
      remove: (id) => run(api(`/cart/items/${id}`, { method: 'DELETE' })),
      acknowledge: (id) => run(api(`/cart/items/${id}/acknowledge`, { method: 'POST' })),
      removeUnavailable: () => run(api('/cart/remove-unavailable', { method: 'POST' })),
      clear: () => run(api('/cart/items', { method: 'DELETE' })),
    }),
    [state, loading, failed, refresh, run],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}

/* ---- an action a guest started before signing in ("pending action") ---- */
const PENDING_KEY = 'tnb-pending-action';
const PENDING_MAX_AGE = 30 * 60 * 1000;

export interface PendingAction {
  type: 'add-to-plan' | 'review';
  menuItemId: number;
  path: string;
  at: number;
}

export function savePendingAction(a: Omit<PendingAction, 'at'>) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ...a, at: Date.now() }));
  } catch {
    /* storage blocked: the visitor simply returns to the same page */
  }
}

/** Read and clear the pending action if it matches. */
export function takePendingAction(type: PendingAction['type'], menuItemId: number): boolean {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return false;
    const a = JSON.parse(raw) as PendingAction;
    if (Date.now() - a.at > PENDING_MAX_AGE) {
      sessionStorage.removeItem(PENDING_KEY);
      return false;
    }
    if (a.type !== type || a.menuItemId !== menuItemId) return false;
    sessionStorage.removeItem(PENDING_KEY);
    return true;
  } catch {
    return false;
  }
}
