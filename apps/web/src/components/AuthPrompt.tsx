import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { LogIn, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { savePendingAction, type PendingAction } from '../lib/cart';

type Reason = 'plan' | 'review';

const COPY: Record<Reason, { title: string; body: string }> = {
  plan: { title: 'Sign in to build your snack plan.', body: 'Your plan and budget are saved to your account, so they are there on any device.' },
  review: { title: 'Sign in to share your review.', body: 'Reviews carry your nickname, so other visitors know they come from a real person.' },
};

interface Prompt {
  reason: Reason;
  pending?: Omit<PendingAction, 'at' | 'path'>;
}

/** Returns true when signed in; otherwise opens the sign-in prompt. */
const AuthPromptContext = createContext<(reason: Reason, pending?: Prompt['pending']) => boolean>(() => false);

export function AuthPromptProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const requireAuth = useCallback(
    (reason: Reason, pending?: Prompt['pending']) => {
      if (user) return true;
      returnFocus.current = document.activeElement as HTMLElement | null;
      setPrompt({ reason, pending });
      return false;
    },
    [user],
  );

  const here = `${location.pathname}${location.search}${location.hash}`;
  const go = (to: 'signin' | 'register') => {
    if (prompt?.pending) savePendingAction({ ...prompt.pending, path: here });
    setPrompt(null);
    navigate(`/${to}?next=${encodeURIComponent(here)}`);
  };

  const copy = prompt ? COPY[prompt.reason] : COPY.plan;
  return (
    <AuthPromptContext.Provider value={requireAuth}>
      {children}
      <Dialog.Root open={!!prompt} onOpenChange={(o) => !o && setPrompt(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-night/60" />
          <Dialog.Content
            onCloseAutoFocus={(e) => {
              if (returnFocus.current?.isConnected) {
                e.preventDefault();
                returnFocus.current.focus();
              }
            }}
            className="dialog-center fixed top-1/2 left-1/2 z-50 w-[min(92vw,440px)] rounded-[20px] border border-line bg-surface p-6 shadow-2xl"
          >
            <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent" aria-hidden="true">
              <LogIn size={20} />
            </span>
            <Dialog.Title className="text-2xl">{copy.title}</Dialog.Title>
            <Dialog.Description className="mt-2 text-muted">{copy.body} Guests can keep browsing every market and menu.</Dialog.Description>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
              <button className="btn btn-primary" onClick={() => go('signin')}>
                Sign in
              </button>
              <button className="btn btn-secondary" onClick={() => go('register')}>
                Create account
              </button>
              <Dialog.Close className="btn btn-quiet sm:mr-auto">Keep browsing</Dialog.Close>
            </div>
            <Dialog.Close className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full hover:bg-raised" aria-label="Close">
              <X size={18} />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AuthPromptContext.Provider>
  );
}

export const useRequireAuth = () => useContext(AuthPromptContext);
