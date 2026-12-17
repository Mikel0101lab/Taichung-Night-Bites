import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from './AppLink';
import * as Dialog from '@radix-ui/react-dialog';
import { Check, Minus, Plus, X } from 'lucide-react';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { takePendingAction, useCart } from '../lib/cart';
import { formatNT } from '../lib/format';
import { cardPicture, flyToCart } from '../lib/motion';
import { useRequireAuth } from './AuthPrompt';
import { useToast } from './Toast';

export const MAX_BUDGET = 20000;

/** Ask for a budget (first use of the plan). */
export function BudgetDialog({
  open,
  onOpenChange,
  initial = 300,
  title = 'Set your snack budget',
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial?: number;
  title?: string;
  onSaved?: () => void;
}) {
  const cart = useCart();
  const [value, setValue] = useState(String(initial));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setValue(String(initial));
      setError('');
    }
  }, [open, initial]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > MAX_BUDGET) {
      setError(`Enter a whole number from NT$1 to NT$${MAX_BUDGET.toLocaleString('en-US')}.`);
      return;
    }
    setBusy(true);
    try {
      await cart.setBudget(n);
      onOpenChange(false);
      onSaved?.();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-night/60" />
        <Dialog.Content className="dialog-center fixed top-1/2 left-1/2 z-50 w-[min(92vw,420px)] rounded-[20px] border border-line bg-surface p-6 shadow-2xl">
          <Dialog.Title className="text-2xl">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-muted">
            How much do you want to spend tonight? You can change it at any time.
          </Dialog.Description>
          <form onSubmit={submit} noValidate className="mt-5">
            <label htmlFor="budget-input" className="field-label">
              Budget (NT$)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true">
                NT$
              </span>
              <input
                id="budget-input"
                className="input tabular pl-12 text-lg"
                inputMode="numeric"
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, ''))}
                aria-invalid={!!error}
                aria-describedby={error ? 'budget-error' : 'budget-hint'}
              />
            </div>
            {error ? (
              <p id="budget-error" className="field-error" role="alert">
                {error}
              </p>
            ) : (
              <p id="budget-hint" className="mt-1 text-sm text-muted">
                Whole New Taiwan dollars, up to NT${MAX_BUDGET.toLocaleString('en-US')}.
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {[150, 200, 300, 500].map((n) => (
                <button key={n} type="button" className="chip hover:bg-accent-soft" onClick={() => setValue(String(n))}>
                  NT${n}
                </button>
              ))}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Dialog.Close className="btn btn-secondary" type="button">
                Cancel
              </Dialog.Close>
              <button className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save budget'}
              </button>
            </div>
          </form>
          <Dialog.Close className="absolute top-3 right-3 flex h-10 w-10 items-center justify-center rounded-full hover:bg-raised" aria-label="Close">
            <X size={18} />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * "Add to plan". Guests get the sign-in prompt (and the add resumes after
 * signing in); first-time users are asked for a budget first. The server
 * refuses anything that would go over budget and says by how much.
 *
 * `toggle` (Compare stall cards only, round 2 D16): an ink pill that turns
 * into "Remove from plan" once the listing is in the plan. Everywhere else
 * the button keeps adding portions and shows "In plan ×N".
 */
export function AddToPlanButton({
  menuItemId,
  itemName,
  available,
  small = false,
  className = '',
  toggle = false,
}: {
  menuItemId: number;
  itemName: string;
  available: boolean;
  small?: boolean;
  className?: string;
  toggle?: boolean;
}) {
  const { user, ready } = useAuth();
  const cart = useCart();
  const requireAuth = useRequireAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [askBudget, setAskBudget] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const resumed = useRef(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const line = cart.state?.lines.find((l) => l.menu_item_id === menuItemId);

  const add = async () => {
    setBusy(true);
    try {
      const next = await cart.add(menuItemId);
      flyToCart(buttonRef.current); // only after the server accepted it
      setJustAdded(true);
      window.setTimeout(() => setJustAdded(false), 1600);
      const picture = cardPicture(buttonRef.current);
      toast(`Added ${itemName}. ${formatNT(next.remaining)} left of your ${formatNT(next.cart?.budget_ntd)} budget.`, 'success', {
        image: picture ? picture.currentSrc || picture.src : null,
      });
    } catch (err) {
      const e = err as ApiError;
      if (e.code === 'no_budget') setAskBudget(true);
      else toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!line) return;
    setBusy(true);
    try {
      await cart.remove(line.cart_item_id);
      toast(`Removed ${itemName} from your plan.`);
    } catch (err) {
      toast((err as ApiError).message, 'error'); // the button stays as it was
    } finally {
      setBusy(false);
    }
  };

  const start = () => {
    if (!requireAuth('plan', { type: 'add-to-plan', menuItemId })) return;
    if (!cart.state?.cart) setAskBudget(true);
    else void add();
  };

  // Finish an "Add to plan" a guest started before signing in.
  useEffect(() => {
    if (resumed.current || !ready || !user || cart.loading || cart.state === null) return;
    resumed.current = true;
    if (available && takePendingAction('add-to-plan', menuItemId)) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user, cart.loading, cart.state]);

  if (!available) {
    return (
      <span className={`chip chip-warning ${className}`} title="This stall has marked the item as sold out">
        Sold out
      </span>
    );
  }
  if (toggle && line && !justAdded) {
    return (
      <span className={`inline-flex items-center ${className}`}>
        <button
          type="button"
          className={`btn ${small ? 'btn-sm' : ''} btn-secondary anim-fade`}
          onClick={() => void remove()}
          disabled={busy}
          aria-busy={busy || undefined}
          aria-label={`Remove ${itemName} from your snack plan`}
        >
          <Minus size={16} aria-hidden="true" />
          {busy ? 'Removing…' : 'Remove from plan'}
        </button>
      </span>
    );
  }
  return (
    <span className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
      <button
        type="button"
        ref={buttonRef}
        className={`btn ${small ? 'btn-sm' : ''} ${justAdded ? 'btn-secondary btn-added anim-ring' : toggle ? 'btn-ink' : 'btn-primary'}`}
        onClick={start}
        disabled={busy}
        aria-label={`Add ${itemName} to your snack plan`}
      >
        {justAdded ? <Check size={16} aria-hidden="true" className="anim-pop" /> : <Plus size={16} aria-hidden="true" />}
        {busy ? 'Adding…' : justAdded ? 'Added' : 'Add to plan'}
      </button>
      {line && !toggle && (
        <Link to="/plan" className="text-sm font-semibold text-accent hover:underline">
          In plan ×{line.quantity}
        </Link>
      )}
      <BudgetDialog open={askBudget} onOpenChange={setAskBudget} onSaved={() => void add()} />
    </span>
  );
}
