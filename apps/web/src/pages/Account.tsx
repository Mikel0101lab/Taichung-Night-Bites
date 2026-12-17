import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type Ref } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { Link } from '../components/AppLink';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, KeyRound, LogOut, PenLine, ShieldCheck, ShoppingBasket, Store, UserRound } from 'lucide-react';
import { Avatar } from '../components/Avatar';
import { AnimatedHeight } from '../components/controls/AnimatedHeight';
import { AnimatedNumber } from '../components/controls/AnimatedNumber';
import { CountUp } from '../components/controls/CountUp';
import { Tabs, tabPanelProps } from '../components/controls/Tabs';
import { DishThumb } from '../components/DishThumb';
import { EditSheet, rowIndex, useLaterToast, useRowMotion, useSticky } from '../components/panel';
import { REVIEW_MESSAGES, ReviewForm, type ReviewOutcome } from '../components/ReviewForm';
import { EmptyState, ErrorState, Field, Skeleton, Stars, StatusMessage, useSubmitGuard } from '../components/ui';
import { reviewPanelIllustration } from '../content/assets';
import { noteFor } from '../content/marketNotes';
import { ROLE_LABEL } from '../content/site';
import type { ApiError } from '../lib/api';
import { safeReturnPath, useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { MOTION, prefersReducedMotion } from '../lib/motion';
import { passwordStrength } from '../lib/password';
import { useApi } from '../lib/useApi';
import { formatDate, formatNT, formatRating, monthYear, parseUtc, plural } from '../lib/format';
import type { Market, Role, User } from '../lib/types';

/** `next` (current) or `returnTo` (older links), always a same-site path. */
function useReturnPath() {
  const [sp] = useSearchParams();
  const raw = sp.get('next') ?? sp.get('returnTo');
  return { raw, path: safeReturnPath(raw) };
}

const homeFor = (role: Role) => (role === 'owner' ? '/owner' : role === 'admin' ? '/admin' : '/');

const ROLE_CHOICES: { value: Role; label: string; icon: typeof UserRound; signin: string; register: string }[] = [
  { value: 'user', label: 'User', icon: UserRound, signin: 'Plan snacks and write reviews.', register: 'Review food and build snack plans.' },
  { value: 'owner', label: 'Stall Owner', icon: Store, signin: 'Manage your stalls and menus.', register: 'Apply to list your stall. An admin approves each stall before it goes public.' },
  { value: 'admin', label: 'Admin', icon: ShieldCheck, signin: 'Review applications and content.', register: 'Needs an invitation code from an existing administrator.' },
];

/**
 * The account type as three tokens (Update 3) with a highlight that slides
 * to the one picked, and one line under them saying what that account
 * does. Native radio buttons underneath (arrow keys, screen readers).
 */
function AccountTypePicker({ value, onChange, mode }: { value: Role; onChange: (r: Role) => void; mode: AuthMode }) {
  const descId = useId();
  const choice = ROLE_CHOICES.find((c) => c.value === value) ?? ROLE_CHOICES[0];
  return (
    <fieldset>
      <legend className="field-label">{mode === 'signin' ? 'Sign in as' : 'Account type'}</legend>
      <div className="type-tokens">
        {ROLE_CHOICES.map((c) => {
          const Icon = c.icon;
          const checked = value === c.value;
          return (
            <label key={c.value} className="type-token" data-checked={checked || undefined}>
              <input
                type="radio"
                name={`${mode}-role`}
                value={c.value}
                checked={checked}
                onChange={() => onChange(c.value)}
                className="seg-input"
                aria-describedby={descId}
              />
              {checked && <motion.span layoutId={`${mode}-type-pill`} className="type-token-pill" transition={MOTION.pill} aria-hidden="true" />}
              <span className="type-token-icon" aria-hidden="true">
                <Icon size={19} />
              </span>
              <span className="type-token-label">{c.label}</span>
            </label>
          );
        })}
      </div>
      <p id={descId} key={value} className="swap-in mt-2 text-sm text-muted">
        {mode === 'signin' ? choice.signin : choice.register}
      </p>
    </fieldset>
  );
}

const LANTERNS = [0.07, 0.21, 0.35, 0.5, 0.65, 0.79, 0.93];

/** The night-market illustration with its string of glowing lanterns; a band across the top on phones. */
function AuthArt() {
  const art = reviewPanelIllustration;
  return (
    <div className="auth-art on-night">
      <img
        src={art.src}
        srcSet={art.srcSet}
        sizes="(min-width: 1024px) 640px, 100vw"
        width={art.width}
        height={art.height}
        alt=""
        decoding="async"
        className="auth-art-img"
      />
      <div className="auth-art-shade" />
      <div className="auth-lanterns" aria-hidden="true">
        <svg viewBox="0 0 100 10" preserveAspectRatio="none" focusable="false">
          <path d="M0 1 Q50 16 100 1" />
        </svg>
        {LANTERNS.map((x, i) => (
          // The string is a curve that sags 30·x·(1−x) units in a 10-unit-high box 40px tall.
          <span key={x} style={{ left: `${x * 100}%`, top: `${(1 + 30 * x * (1 - x)) * 4}px`, '--n': i } as CSSProperties} />
        ))}
      </div>
      <p className="auth-caption">Rate the bites you loved, so the next newcomer knows where to queue.</p>
    </div>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  error,
  describedBy,
  inputRef,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  error?: string;
  describedBy?: string;
  inputRef?: Ref<HTMLInputElement>;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        className="input pr-12"
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : describedBy}
      />
      <button
        type="button"
        className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-fg"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

function StrengthMeter({ id, password }: { id: string; password: string }) {
  const { score, label } = passwordStrength(password);
  const tone = password.length < 8 ? 'danger' : score <= 2 ? 'warning' : 'success';
  return (
    <div className="strength" data-tone={tone} aria-hidden={!label || undefined}>
      <span className="strength-bars" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} data-on={n <= score || undefined} />
        ))}
      </span>
      <span id={id} className="strength-label">
        {label ? `Strength: ${label}` : ''}
      </span>
    </div>
  );
}

type AuthMode = 'signin' | 'register';
type Admit = (message: string, to: string) => void;

function SignInForm({ busy, setBusy, admit }: { busy: boolean; setBusy: (b: boolean) => void; admit: Admit }) {
  const { login, logout } = useAuth();
  const navigate = useNavigate();
  const { raw, path } = useReturnPath();
  const [role, setRole] = useState<Role>('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState<Role | null>(null);
  const guard = useSubmitGuard();

  const attempt = (asRole: Role) =>
    guard(async () => {
      setBusy(true);
      setError(null);
      setMismatch(null);
      try {
        const signedIn = await login(email, password);
        if (signedIn.role !== asRole) {
          // The account decides the role; never pretend otherwise.
          await logout();
          setMismatch(signedIn.role);
          setBusy(false);
          return;
        }
        admit(`Welcome back, ${signedIn.nickname}`, raw ? path : homeFor(signedIn.role));
      } catch (err) {
        setError((err as ApiError).message);
        setBusy(false);
      }
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void attempt(role);
  };

  return (
    <>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <AccountTypePicker value={role} onChange={setRole} mode="signin" />
        <Field id="email" label="Email">
          <input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field id="password" label="Password">
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
        </Field>
        <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
        {mismatch && (
          <div role="alert" className="anim-fade-up rounded-xl border border-line bg-warning-soft p-4 text-sm">
            <p className="font-semibold text-warning">
              This is a {ROLE_LABEL[mismatch]} account, not a {ROLE_LABEL[role]} account.
            </p>
            <p className="mt-1 text-muted">Your password was correct. Choose the matching account type to continue.</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm mt-3"
              onClick={() => {
                setRole(mismatch);
                void attempt(mismatch);
              }}
            >
              Sign in as {ROLE_LABEL[mismatch]}
            </button>
          </div>
        )}
        <button className="btn btn-primary w-full" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : `Sign in as ${ROLE_LABEL[role]}`}
        </button>
      </form>
      <GuestExit onLeave={() => navigate(path, { replace: true })} />
    </>
  );
}

function GuestExit({ onLeave }: { onLeave: () => void }) {
  return (
    <div className="ticket-guest">
      <p>Guests can browse every market, menu, and review.</p>
      <button type="button" className="btn btn-quiet btn-sm" onClick={onLeave}>
        Continue as guest
      </button>
    </div>
  );
}

/** The fields on step 1 ("About you"); a server error about any of them brings that step back. */
const STEP_ONE_FIELDS = ['account_type', 'invite_code', 'first_name', 'last_name', 'nickname'];
/** Longest values the server accepts. */
const MAX_LENGTH: Record<string, number> = { first_name: 40, last_name: 40, nickname: 30, email: 120 };

/**
 * Create an account in two short steps (Update 3): About you, then Login
 * details. Step 1 checks its own fields before moving on; a server error on
 * a step-1 field brings that step back with the field focused. Values are
 * kept when you go back and forth.
 */
function RegisterForm({
  busy,
  setBusy,
  admit,
  onProgress,
}: {
  busy: boolean;
  setBusy: (b: boolean) => void;
  admit: Admit;
  onProgress: (p: number) => void;
}) {
  const { register } = useAuth();
  const navigate = useNavigate();
  const { path } = useReturnPath();
  const [step, setStep] = useState<1 | 2>(1);
  const [accountType, setAccountType] = useState<Role>('user');
  const [form, setForm] = useState({ first_name: '', last_name: '', nickname: '', email: '', phone: '', password: '', invite_code: '' });
  const [fields, setFields] = useState<Record<string, string[] | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const guard = useSubmitGuard();
  // The field to focus once the step on screen has rendered.
  const focusNext = useRef<string | null>(null);

  useEffect(() => onProgress(step === 1 ? 0.5 : 1), [step, onProgress]);
  useEffect(() => {
    if (!focusNext.current) return;
    const id = focusNext.current;
    focusNext.current = null;
    document.getElementById(id)?.focus();
  }, [step, fields]);

  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const err = (k: string) => fields[k]?.[0];

  const next = (e: FormEvent) => {
    e.preventDefault();
    const missing: Record<string, string[]> = {};
    if (accountType === 'admin' && !form.invite_code.trim()) missing.invite_code = ['Enter the invitation code.'];
    if (!form.first_name.trim()) missing.first_name = ['Enter your first name.'];
    if (!form.last_name.trim()) missing.last_name = ['Enter your last name.'];
    // The same rules the server uses, so most mistakes show here rather than after step 2.
    const nick = form.nickname.trim();
    if (!nick) missing.nickname = ['Choose a nickname.'];
    else if (nick.length < 3) missing.nickname = ['Use at least 3 characters.'];
    else if (!/^[\p{L}\p{N}_.-]+$/u.test(nick)) missing.nickname = ['Use letters, numbers, dots, dashes or underscores.'];
    setError(null);
    setFields(missing);
    const first = Object.keys(missing)[0];
    if (first) {
      focusNext.current = first;
      return;
    }
    focusNext.current = 'email';
    setStep(2);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void guard(async () => {
      setBusy(true);
      setError(null);
      setFields({});
      try {
        const { invite_code, ...rest } = form;
        const created = await register({ ...rest, account_type: accountType, ...(accountType === 'admin' ? { invite_code } : {}) });
        admit(`Welcome, ${created.nickname}`, created.role === 'user' ? path : homeFor(created.role));
      } catch (e) {
        const apiErr = e as ApiError;
        const bad = apiErr.fields ?? {};
        setFields(bad);
        // A message the field already shows (a taken nickname or email) is not repeated under the form.
        setError(Object.values(bad).some((m) => m?.includes(apiErr.message)) ? null : apiErr.message);
        setBusy(false); // values stay in the form
        const onStepOne = STEP_ONE_FIELDS.find((k) => bad[k]?.length);
        const field = onStepOne ?? ['email', 'phone', 'password'].find((k) => bad[k]?.length);
        focusNext.current = field === 'password' ? 'new-password' : (field ?? null);
        if (onStepOne) setStep(1);
      }
    });
  };

  const input = (k: keyof typeof form, label: string, type: string, autoComplete: string, hint?: string) => (
    <Field id={k} label={label} error={err(k)} hint={hint}>
      <input
        id={k}
        className="input"
        type={type}
        autoComplete={autoComplete}
        value={form[k]}
        onChange={set(k)}
        aria-invalid={!!err(k)}
        aria-describedby={err(k) ? `${k}-error` : hint ? `${k}-hint` : undefined}
        required={k !== 'phone'}
        maxLength={MAX_LENGTH[k]}
      />
    </Field>
  );

  return (
    <>
      <p className="ticket-step">
        Step {step} of 2 · {step === 1 ? 'About you' : 'Login details'}
      </p>
      <AnimatedHeight>
        {step === 1 ? (
          <form key="about" onSubmit={next} className="swap-in mt-4 space-y-4" noValidate>
            <AccountTypePicker value={accountType} onChange={setAccountType} mode="register" />
            {accountType === 'admin' && (
              <Field id="invite_code" label="Invitation code" error={err('invite_code')} hint="Ask an existing administrator for a single-use code.">
                <div className="relative">
                  <KeyRound size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden="true" />
                  <input
                    id="invite_code"
                    className="input pl-10 font-mono"
                    autoComplete="off"
                    value={form.invite_code}
                    onChange={set('invite_code')}
                    aria-invalid={!!err('invite_code')}
                    aria-describedby={err('invite_code') ? 'invite_code-error' : 'invite_code-hint'}
                    required
                  />
                </div>
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {input('first_name', 'First name', 'text', 'given-name')}
              {input('last_name', 'Last name', 'text', 'family-name')}
            </div>
            {input('nickname', 'Nickname', 'text', 'nickname', 'Shown publicly on your reviews.')}
            <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
            <button className="btn btn-primary w-full" type="submit">
              Continue <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>
        ) : (
          <form key="login" onSubmit={submit} className="swap-in mt-4 space-y-4" noValidate>
            {input('email', 'Email', 'email', 'email', 'Never shown publicly.')}
            {input('phone', 'Phone (optional)', 'tel', 'tel')}
            <Field id="new-password" label="Password" error={err('password')} hint="At least 8 characters.">
              <PasswordInput
                id="new-password"
                value={form.password}
                onChange={(v) => setForm({ ...form, password: v })}
                autoComplete="new-password"
                error={err('password')}
                describedBy="new-password-hint new-password-strength"
              />
            </Field>
            <StrengthMeter id="new-password-strength" password={form.password} />
            <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
            <div className="flex gap-3">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => {
                  setError(null);
                  focusNext.current = 'first_name';
                  setStep(1);
                }}
              >
                <ArrowLeft size={16} aria-hidden="true" /> Back
              </button>
              <button className="btn btn-primary flex-1" type="submit" disabled={busy}>
                {busy ? 'Creating account…' : `Create ${ROLE_LABEL[accountType]} account`}
              </button>
            </div>
          </form>
        )}
      </AnimatedHeight>
      <GuestExit onLeave={() => navigate(path, { replace: true })} />
    </>
  );
}

/**
 * Sign in and Create account as one Night Market admission ticket
 * (Update 3), in front of the night-market illustration. Both addresses
 * render this same component, so switching between them slides the switch
 * and eases the ticket to its new height instead of reloading the page. On
 * success a "Welcome" stamp lands on the ticket before you move on.
 */
/** The route for both /signin and /register: one component, so switching keeps the same ticket. */
export function AuthRoute() {
  const { pathname } = useLocation();
  return <AuthPage mode={pathname.startsWith('/register') ? 'register' : 'signin'} />;
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { raw, path } = useReturnPath();
  const [busy, setBusy] = useState(false);
  const [welcome, setWelcome] = useState<string | null>(null);
  const [progress, setProgress] = useState(0.5);
  const leave = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(leave.current), []);
  const query = raw ? `?next=${encodeURIComponent(path)}` : '';

  const admit = useCallback<Admit>(
    (message, to) => {
      setWelcome(message);
      leave.current = window.setTimeout(() => navigate(to, { replace: true }), prefersReducedMotion() ? 350 : 900);
    },
    [navigate],
  );

  // Signed in already: straight on to where they were heading.
  if (user && !busy && !welcome) return <Navigate to={raw ? path : homeFor(user.role)} replace />;

  return (
    <div className="container-page py-8 lg:py-12">
      <div className="auth-stage">
        <AuthArt />
        <div className="ticket" data-mode={mode}>
          <div className="ticket-stub">
            <p className="ticket-kicker">
              <span>
                <span className="ticket-kicker-brand">Taichung Night Bites · </span>Admission
              </span>
              <span aria-hidden="true">No. {mode === 'signin' ? '0001' : '0002'}</span>
            </p>
            <h1 key={mode} className="ticket-title swap-in" tabIndex={-1} data-page-heading>
              {mode === 'signin' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-1 text-sm text-muted">Admit one hungry visitor.</p>
            <nav className="seg-track ticket-switch mt-4" aria-label="Sign in or create an account" data-area-nav>
              {(
                [
                  ['signin', 'Sign in'],
                  ['register', 'Create account'],
                ] as const
              ).map(([m, label]) => (
                <Link
                  key={m}
                  to={`/${m}${query}`}
                  viewTransition={false}
                  className="seg-option flex-1"
                  aria-current={mode === m ? 'page' : undefined}
                  onClick={() => setWelcome(null)}
                >
                  {mode === m && <motion.span layoutId="auth-mode-pill" className="seg-pill" transition={MOTION.pill} aria-hidden="true" />}
                  <span className="seg-text">{label}</span>
                </Link>
              ))}
            </nav>
          </div>
          <div className="ticket-main" style={{ '--progress': mode === 'register' ? progress : 0 } as CSSProperties}>
            <span className="ticket-progress" aria-hidden="true" />
            <AnimatedHeight>
              <div key={mode} className="swap-in">
                {mode === 'signin' ? (
                  <SignInForm busy={busy} setBusy={setBusy} admit={admit} />
                ) : (
                  <RegisterForm busy={busy} setBusy={setBusy} admit={admit} onProgress={setProgress} />
                )}
              </div>
            </AnimatedHeight>
            {welcome && (
              <div className="ticket-stamp-wrap">
                <p role="status" className="ticket-stamp">
                  <Check size={20} strokeWidth={3} aria-hidden="true" /> {welcome}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface MyReview {
  review_id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  menu_item_id: number;
  price_ntd: number;
  item_name: string;
  dish_id: number;
  dish_name: string;
  category: string;
  illustration_key: string | null;
  stall_id: number;
  stall_name: string;
  market_id: number;
  market_name: string;
  /** 0 once the listing or its stall is no longer on the site. */
  is_public: number;
  cover_key: string | null;
  ref_photo: string | null;
}

/**
 * Your reviews, each with its dish picture (Update 3). "Edit" opens the
 * review in a side panel on this page, so editing never leaves Account: a
 * saved review glows, a deleted one fades out, and a toast confirms it.
 */
function MyReviews({ list, reload }: { list: MyReview[]; reload: () => void }) {
  const toastLater = useLaterToast();
  const rows = useRowMotion(list.map((r) => r.review_id));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const editing = list.find((r) => r.review_id === editingId) ?? null;
  // The panel keeps showing this review while it slides away.
  const shown = useSticky(editing);

  const close = () => {
    setEditingId(null);
    setDirty(false);
  };
  const done = (outcome: ReviewOutcome) => {
    const id = editingId;
    close();
    toastLater(REVIEW_MESSAGES[outcome]);
    if (id !== null && outcome === 'deleted') rows.leave(id, reload);
    else {
      if (id !== null) rows.flash(id);
      reload();
    }
  };

  return (
    <>
      <ul className="stagger space-y-3">
        {list.map((r, i) => (
          <li key={r.review_id} className={`card my-review ${rows.rowClass(r.review_id)}`} style={rowIndex(i)}>
            <DishThumb
              coverKey={r.cover_key}
              refPhoto={r.ref_photo}
              illustrationKey={r.illustration_key}
              category={r.category}
              alt=""
              refLabel="short"
              className="my-review-thumb"
            />
            <div className="min-w-0 flex-1">
              <p className="text-lg leading-snug font-bold">
                {r.is_public ? (
                  <Link to={`/menu-items/${r.menu_item_id}`} className="hover:underline">
                    {r.item_name}
                  </Link>
                ) : (
                  r.item_name
                )}{' '}
                <span className="font-normal text-muted">at</span> {r.stall_name}
              </p>
              <p className="text-sm text-muted">
                {r.market_name} · {formatNT(r.price_ntd)} · {formatDate(r.created_at)}
              </p>
              <div className="mt-1 flex items-center gap-2">
                <Stars value={r.rating} />
                <span className="text-sm font-semibold">{r.rating}/5</span>
              </div>
              {r.comment && <p className="mt-1 text-[0.95rem] break-words">{r.comment}</p>}
              {!r.is_public && <p className="mt-1 text-xs text-muted">This listing is no longer on the site. You can still change or delete your review.</p>}
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm shrink-0 self-start"
              onClick={() => setEditingId(r.review_id)}
              aria-label={`Edit your review of ${r.item_name} at ${r.stall_name}`}
            >
              <PenLine size={15} aria-hidden="true" /> Edit
            </button>
          </li>
        ))}
      </ul>

      <EditSheet
        open={editing !== null}
        title="Edit your review"
        description={shown ? `${shown.item_name} at ${shown.stall_name}` : undefined}
        dirty={dirty}
        onClose={close}
      >
        {shown && (
          <>
            <div className="mb-5 flex items-center gap-3">
              <DishThumb
                coverKey={shown.cover_key}
                refPhoto={shown.ref_photo}
                illustrationKey={shown.illustration_key}
                category={shown.category}
                alt=""
                className="h-16 w-16 shrink-0 rounded-2xl"
              />
              <p className="min-w-0 text-sm text-muted">
                {shown.market_name} · {formatNT(shown.price_ntd)}
                <br />
                Reviewed {formatDate(shown.created_at)}
              </p>
            </div>
            <ReviewForm
              key={shown.review_id}
              menuItemId={shown.menu_item_id}
              existing={shown}
              onDone={done}
              onDirtyChange={setDirty}
              autoFocus
              cancel={<Dialog.Close className="btn btn-quiet">Cancel</Dialog.Close>}
            />
          </>
        )}
      </EditSheet>
    </>
  );
}

const STAMP_INK = ['#c8402f', '#1f7a74', '#3d4f9e'];
const STAMP_TILT = [-8, 6, -3];
const shortMarket = (name: string) => name.replace(' Night Market', '').replace(' Street', '');

/**
 * One stamp per market (Update 3). A market is stamped once you have
 * reviewed something there: the stamp thumps down in ink, dated with your
 * first review. Markets you haven't reviewed yet stay as dashed outlines
 * with a link to their food, a nudge to try all three.
 */
function MarketStamps({ markets, reviews }: { markets: Market[]; reviews: MyReview[] }) {
  return (
    <ul className="stamps" aria-label="Market stamps">
      {markets.map((m, i) => {
        const here = reviews.filter((r) => r.market_id === m.market_id);
        const first = here.reduce<string | null>((d, r) => (!d || parseUtc(r.created_at) < parseUtc(d) ? r.created_at : d), null);
        const local = noteFor(m.market_id).localName;
        return (
          <li key={m.market_id} className="stamp-slot">
            <span
              className={`stamp ${first ? 'stamp-inked' : 'stamp-empty'}`}
              style={{ '--ink': STAMP_INK[i % STAMP_INK.length], '--stamp-rot': `${STAMP_TILT[i % STAMP_TILT.length]}deg`, '--i': i } as CSSProperties}
              aria-hidden="true"
            >
              {local && <span className="stamp-local">{local}</span>}
              <span className="stamp-name">{shortMarket(m.name)}</span>
              <span className="stamp-date">{first ? monthYear(first) : 'Not yet'}</span>
            </span>
            <span className="stamp-caption">
              <strong className="block text-fg">
                <span className="sm:hidden">{shortMarket(m.name)}</span>
                <span className="hidden sm:inline">{m.name}</span>
              </strong>
              {first ? (
                <span>Stamped · {plural(here.length, 'review')}</span>
              ) : (
                <>
                  <span className="block">Not stamped yet</span>
                  <Link to={`/explore?market=${m.market_id}`} className="link">
                    Find food to try
                  </Link>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The Account header as a Night Market Passport (Update 3): your initials,
 * nickname, account type and member date, three numbers about your reviews,
 * and the market stamps.
 */
function Passport({ user, reviews, markets }: { user: User; reviews: MyReview[] | null; markets: Market[] | null }) {
  const list = reviews ?? [];
  const avg = list.length ? list.reduce((sum, r) => sum + r.rating, 0) / list.length : null;
  const visited = new Set(list.map((r) => r.market_id)).size;
  return (
    <header className="passport">
      <div className="passport-top">
        <span>Night Market Passport</span>
        <span className="tabular">No. TNB-{String(user.user_id).padStart(5, '0')}</span>
      </div>
      <div className="passport-main">
        <Avatar name={user.nickname} size={76} className="passport-avatar" />
        <div className="min-w-0">
          <h1 className="passport-title" tabIndex={-1} data-page-heading>
            Hi, {user.first_name}
          </h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-muted">
            <span className="font-semibold text-fg">@{user.nickname}</span>
            <span className="chip chip-accent">{ROLE_LABEL[user.role]}</span>
            <span>Member since {formatDate(user.created_at)}</span>
          </p>
        </div>
      </div>
      <dl className="passport-stats">
        <div>
          <dt>Reviews written</dt>
          <dd className="tabular">{reviews ? <AnimatedNumber value={list.length} /> : '–'}</dd>
        </div>
        <div>
          <dt>Average stars you give</dt>
          <dd className="flex flex-wrap items-center gap-x-2">
            <span className="tabular">{avg == null ? '–' : formatRating(avg)}</span>
            {avg != null && <Stars value={avg} size={16} />}
          </dd>
        </div>
        <div>
          <dt>Markets stamped</dt>
          <dd className="tabular">
            {reviews && markets ? (
              <>
                <AnimatedNumber value={visited} /> <span className="text-base font-semibold text-muted">of {markets.length}</span>
              </>
            ) : (
              '–'
            )}
          </dd>
        </div>
      </dl>
      {reviews && markets && markets.length > 0 && <MarketStamps markets={markets} reviews={list} />}
    </header>
  );
}

/** A peek at your snack plan: what's in it, the budget bar, and the way to the full plan. */
function PlanPeek() {
  const { state, failed, refresh } = useCart();
  if (failed)
    return (
      <div className="card p-6">
        <p className="font-semibold">Your snack plan could not load.</p>
        <button type="button" className="btn btn-secondary mt-3" onClick={() => void refresh()}>
          Try again
        </button>
      </div>
    );
  if (!state) return <Skeleton className="h-40" />;
  if (!state.lines.length)
    return (
      <EmptyState
        title="Your snack plan is empty"
        action={
          <Link className="btn btn-primary" to={state.cart ? '/explore' : '/plan'}>
            {state.cart ? 'Find something to add' : 'Start a snack plan'}
          </Link>
        }
      >
        Set a budget, add the bites you want to try, and see what is left.
      </EmptyState>
    );
  const budget = state.cart?.budget_ntd ?? 0;
  const used = budget ? Math.min(100, (state.subtotal / budget) * 100) : 0;
  const lines = state.lines.slice(0, 4);
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-2xl font-bold">
          <AnimatedNumber value={state.item_count} /> {state.item_count === 1 ? 'bite' : 'bites'} planned
        </p>
        <p className="tabular text-muted">
          <CountUp value={state.subtotal} format={formatNT} />
          {budget ? ` of ${formatNT(budget)}` : ''}
        </p>
      </div>
      {budget > 0 && (
        <div className="plan-peek-bar" aria-hidden="true">
          <span className={`anim-grow-x ${state.over_budget ? 'bg-danger' : 'bg-accent'}`} style={{ width: `${state.over_budget ? 100 : used}%` }} />
        </div>
      )}
      <p className={`mt-2 text-sm font-semibold ${state.over_budget ? 'text-danger' : 'text-accent'}`}>
        {state.over_budget ? `Over budget by ${formatNT(-state.remaining)}` : `${formatNT(state.remaining)} left to spend`}
      </p>
      <ul className="stagger mt-4 grid gap-2">
        {lines.map((l, i) => (
          <li key={l.cart_item_id} className="plan-peek-line" style={{ '--i': i } as CSSProperties}>
            <DishThumb coverKey={l.cover_key} refPhoto={l.ref_photo} illustrationKey={l.illustration_key} category={l.category} alt="" className="h-12 w-12 shrink-0 rounded-xl" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{l.item_name}</span>
              <span className="block truncate text-sm text-muted">
                {l.stall_name} · {l.market_name}
              </span>
            </span>
            <span className="tabular shrink-0 text-sm font-semibold">
              {l.quantity} × {l.price_ntd == null ? '–' : formatNT(l.price_ntd)}
            </span>
          </li>
        ))}
      </ul>
      {state.lines.length > lines.length && <p className="mt-2 text-sm text-muted">and {plural(state.lines.length - lines.length, 'more line')}</p>}
      <Link to="/plan" className="btn btn-primary mt-5">
        <ShoppingBasket size={16} aria-hidden="true" /> Open my snack plan
      </Link>
    </div>
  );
}

/** Your details (private ones are marked), the areas you can open, and Sign out. */
function ProfilePanel({ user, onSignOut, error }: { user: User; onSignOut: () => void; error: string | null }) {
  return (
    <div className="card p-5 sm:p-6">
      <dl className="profile-list">
        <div>
          <dt>Name</dt>
          <dd>
            {user.first_name} {user.last_name}
          </dd>
        </div>
        <div>
          <dt>Nickname (public)</dt>
          <dd>{user.nickname}</dd>
        </div>
        <div>
          <dt>Email (private)</dt>
          <dd className="break-all">{user.email}</dd>
        </div>
        {user.phone && (
          <div>
            <dt>Phone (private)</dt>
            <dd>{user.phone}</dd>
          </div>
        )}
        <div>
          <dt>Member since</dt>
          <dd>{formatDate(user.created_at)}</dd>
        </div>
        <div>
          <dt>Account type</dt>
          <dd>{ROLE_LABEL[user.role]}</dd>
        </div>
      </dl>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/plan" className="btn btn-secondary">
          <ShoppingBasket size={16} aria-hidden="true" /> My snack plan
        </Link>
        {user.role === 'owner' && (
          <Link to="/owner" className="btn btn-secondary">
            <Store size={16} aria-hidden="true" /> Stall Owner area
          </Link>
        )}
        {user.role === 'admin' && (
          <Link to="/admin" className="btn btn-secondary">
            <ShieldCheck size={16} aria-hidden="true" /> Admin
          </Link>
        )}
        <button type="button" className="btn btn-quiet" onClick={onSignOut}>
          <LogOut size={16} aria-hidden="true" /> Sign out
        </button>
      </div>
      <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
    </div>
  );
}

const ACCOUNT_TABS = ['reviews', 'plan', 'profile'] as const;
type AccountTab = (typeof ACCOUNT_TABS)[number];

export function Account() {
  const { user, ready, logout } = useAuth();
  const navigate = useNavigate();
  const reviews = useApi<{ reviews: MyReview[] }>(user ? `/me/reviews` : null);
  const markets = useApi<{ markets: Market[] }>('/markets');
  const [sp, setSp] = useSearchParams();
  const fromUrl = sp.get('tab');
  const [tab, setTabState] = useState<AccountTab>(ACCOUNT_TABS.includes(fromUrl as AccountTab) ? (fromUrl as AccountTab) : 'reviews');
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);

  if (!ready)
    return (
      <div className="container-page py-16">
        <Skeleton className="h-40" />
      </div>
    );
  if (!user) return <Navigate to={signedOut ? '/' : '/signin?next=%2Faccount'} replace />;

  const signOut = async () => {
    try {
      setSignedOut(true);
      await logout();
      navigate('/');
    } catch (e) {
      setSignedOut(false);
      setError((e as ApiError).message);
    }
  };
  // The tab is kept in the address (replacing it), so a refresh or a shared link opens the same tab.
  const setTab = (next: string) => {
    setTabState(next as AccountTab);
    setSp(next === 'reviews' ? {} : { tab: next }, { replace: true, preventScrollReset: true });
  };
  const list = reviews.data?.reviews ?? null;

  return (
    <div className="container-page pt-8">
      <Passport user={user} reviews={list} markets={markets.data?.markets ?? null} />
      <Tabs
        label="Your account"
        idBase="account"
        value={tab}
        onChange={setTab}
        className="mt-8"
        items={[
          { id: 'reviews', label: 'My reviews', count: list?.length ?? null },
          { id: 'plan', label: 'Snack plan' },
          { id: 'profile', label: 'Profile' },
        ]}
      />
      <AnimatedHeight className="mt-5">
        <div key={tab} {...tabPanelProps('account', tab)} className="swap-in rounded-[20px] outline-none focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-accent">
          {tab === 'reviews' ? (
            <section aria-labelledby="my-reviews">
              <h2 id="my-reviews" className="sr-only">
                My reviews
              </h2>
              {reviews.error ? (
                <ErrorState error={reviews.error} onRetry={reviews.reload} />
              ) : !list ? (
                <Skeleton className="h-40" />
              ) : list.length === 0 ? (
                <EmptyState
                  title="You haven’t reviewed anything yet"
                  action={
                    <Link className="btn btn-primary" to="/explore">
                      Find something to try
                    </Link>
                  }
                >
                  Your first review stamps that market in your passport.
                </EmptyState>
              ) : (
                <MyReviews list={list} reload={reviews.reload} />
              )}
            </section>
          ) : tab === 'plan' ? (
            <PlanPeek />
          ) : (
            <ProfilePanel user={user} onSignOut={signOut} error={error} />
          )}
        </div>
      </AnimatedHeight>
    </div>
  );
}
