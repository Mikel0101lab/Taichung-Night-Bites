import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

type Kind = 'success' | 'error';
interface ToastOptions {
  /** A small picture beside the message, e.g. the dish just added to the plan (decorative). */
  image?: string | null;
}
interface ToastItem extends ToastOptions {
  id: number;
  kind: Kind;
  message: string;
}

const ToastContext = createContext<(message: string, kind?: Kind, options?: ToastOptions) => void>(() => {});

/** Short, polite confirmations ("Added to your plan. NT$80 left."). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(1);
  const dismiss = (id: number) => setItems((all) => all.filter((t) => t.id !== id));
  const show = useCallback((message: string, kind: Kind = 'success', options: ToastOptions = {}) => {
    const id = next.current++;
    setItems((all) => [...all.slice(-2), { id, kind, message, image: options.image }]);
    window.setTimeout(() => dismiss(id), kind === 'error' ? 7000 : 4500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((t) => (
          <div
            key={t.id}
            role={t.kind === 'error' ? 'alert' : 'status'}
            className="anim-fade-up pointer-events-auto flex max-w-md items-start gap-2.5 rounded-xl border border-line bg-surface px-4 py-3 text-sm font-medium shadow-lg"
          >
            {t.kind === 'success' && t.image ? (
              <span className="toast-thumb" aria-hidden="true">
                <img src={t.image} alt="" />
                <CheckCircle2 size={16} className="toast-thumb-check" />
              </span>
            ) : t.kind === 'success' ? (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />
            )}
            <span className="flex-1">{t.message}</span>
            <button className="-m-1 rounded p-1 text-muted hover:text-fg" onClick={() => dismiss(t.id)} aria-label="Dismiss message">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
