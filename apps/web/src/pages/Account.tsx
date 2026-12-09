import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { Eye, EyeOff, KeyRound, LogOut, ShieldCheck, ShoppingBasket, Store, UserRound } from 'lucide-react';
import { EmptyState, ErrorState, Field, PageIntro, Skeleton, Stars, StatusMessage, useSubmitGuard } from '../components/ui';
import { reviewPanelIllustration } from '../content/assets';
import { ROLE_LABEL } from '../content/site';
import type { ApiError } from '../lib/api';
import { safeReturnPath, useAuth } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { formatDate, formatNT, plural } from '../lib/format';
import type { Role } from '../lib/types';

/** `next` (current) or `returnTo` (older links), always a same-site path. */
function useReturnPath() {
  const [sp] = useSearchParams();
  const raw = sp.get('next') ?? sp.get('returnTo');
  return { raw, path: safeReturnPath(raw) };
}

const homeFor = (role: Role) => (role === 'owner' ? '/owner' : role === 'admin' ? '/admin' : '/');

const ROLE_CHOICES: { value: Role; label: string; icon: typeof UserRound; signin: string; register: string }[] = [
  { value: 'user', label: 'User', icon: UserRound, signin: 'Plan snacks and write reviews', register: 'Review food and build snack plans.' },
  { value: 'owner', label: 'Stall Owner', icon: Store, signin: 'Manage your stalls and menus', register: 'Apply to list your stall. An admin approves each stall before it goes public.' },
  { value: 'admin', label: 'Admin', icon: ShieldCheck, signin: 'Review applications and content', register: 'Needs an invitation code from an existing administrator.' },
];

function RolePicker({ value, onChange, mode }: { value: Role; onChange: (r: Role) => void; mode: 'signin' | 'register' }) {
  return (
    <fieldset>
      <legend className="field-label">{mode === 'signin' ? 'Sign in as' : 'Account type'}</legend>
      <div className={`grid gap-2 ${mode === 'signin' ? 'grid-cols-3' : ''}`}>
        {ROLE_CHOICES.map((c) => {
          const Icon = c.icon;
          const checked = value === c.value;
          return (
            <label
              key={c.value}
              className={`relative flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors ${
                checked ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:border-line-strong'
              } ${mode === 'signin' ? 'flex-col items-center text-center' : 'items-start'}`}
            >
              <input type="radio" name={`${mode}-role`} value={c.value} checked={checked} onChange={() => onChange(c.value)} className="peer sr-only" />
              <Icon size={20} className={`shrink-0 ${checked ? 'text-accent' : 'text-muted'}`} aria-hidden="true" />
              <span>
                <span className="block text-sm font-bold">{c.label}</span>
                <span className={`block text-xs text-muted ${mode === 'signin' ? 'sr-only sm:not-sr-only' : ''}`}>{mode === 'signin' ? c.signin : c.register}</span>
              </span>
              <span className="pointer-events-none absolute inset-0 rounded-xl peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function AuthShell({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  const art = reviewPanelIllustration;
  return (
    <div className="container-page grid gap-10 py-10 lg:grid-cols-[1fr_1.05fr] lg:py-16">
      <div className="on-night relative hidden min-h-[560px] overflow-hidden rounded-[20px] bg-night lg:block">
        <img
          src={art.src}
          srcSet={art.srcSet}
          sizes="(min-width: 1024px) 600px, 0px"
          loading="lazy" // the panel is display:none below 1024px, so phones never download it
          width={art.width}
          height={art.height}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-top"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/30 via-35% to-transparent" />
        <p className="absolute right-8 bottom-8 left-8 text-3xl font-bold text-on-night">Rate the bites you loved, so the next newcomer knows where to queue.</p>
      </div>
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-4xl md:text-5xl" tabIndex={-1} data-page-heading>
          {title}
        </h1>
        <div className="mt-3 text-muted">{intro}</div>
        {children}
      </div>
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
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  error?: string;
  describedBy?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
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

export function SignIn() {
  const { login, logout, user } = useAuth();
  const navigate = useNavigate();
  const { raw, path } = useReturnPath();
  const [role, setRole] = useState<Role>('user');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState<Role | null>(null);
  const [busy, setBusy] = useState(false);
  const guard = useSubmitGuard();
  const query = raw ? `?next=${encodeURIComponent(path)}` : '';

  if (user && !busy) return <Navigate to={raw ? path : homeFor(user.role)} replace />;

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
        navigate(raw ? path : homeFor(signedIn.role), { replace: true });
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
    <AuthShell
      title="Welcome back"
      intro={
        <>
          New here?{' '}
          <Link className="link" to={`/register${query}`}>
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <RolePicker value={role} onChange={setRole} mode="signin" />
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
      <div className="mt-6 border-t border-line pt-5 text-center">
        <button type="button" className="btn btn-quiet w-full" onClick={() => navigate(path, { replace: true })}>
          Continue as guest
        </button>
        <p className="mt-1 text-xs text-muted">Guests can browse every market, menu, and review.</p>
      </div>
    </AuthShell>
  );
}

export function Register() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const { raw, path } = useReturnPath();
  const [accountType, setAccountType] = useState<Role>('user');
  const [form, setForm] = useState({ first_name: '', last_name: '', nickname: '', email: '', phone: '', password: '', invite_code: '' });
  const [fields, setFields] = useState<Record<string, string[] | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const guard = useSubmitGuard();
  const query = raw ? `?next=${encodeURIComponent(path)}` : '';

  if (user && !busy) return <Navigate to={raw ? path : homeFor(user.role)} replace />;
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const err = (k: string) => fields[k]?.[0];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void guard(async () => {
      setBusy(true);
      setError(null);
      setFields({});
      try {
        const { invite_code, ...rest } = form;
        const created = await register({ ...rest, account_type: accountType, ...(accountType === 'admin' ? { invite_code } : {}) });
        navigate(created.role === 'user' ? path : homeFor(created.role), { replace: true });
      } catch (e) {
        const apiErr = e as ApiError;
        setFields(apiErr.fields ?? {});
        setError(apiErr.message);
        setBusy(false); // values stay in the form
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
      />
    </Field>
  );

  return (
    <AuthShell
      title="Create your account"
      intro={
        <>
          Already have one?{' '}
          <Link className="link" to={`/signin${query}`}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <RolePicker value={accountType} onChange={setAccountType} mode="register" />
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
        <div className="grid gap-5 sm:grid-cols-2">
          {input('first_name', 'First name', 'text', 'given-name')}
          {input('last_name', 'Last name', 'text', 'family-name')}
        </div>
        {input('nickname', 'Nickname', 'text', 'nickname', 'Shown publicly on your reviews.')}
        {input('email', 'Email', 'email', 'email', 'Never shown publicly.')}
        {input('phone', 'Phone (optional)', 'tel', 'tel')}
        <Field id="new-password" label="Password" error={err('password')} hint="At least 8 characters.">
          <PasswordInput
            id="new-password"
            value={form.password}
            onChange={(v) => setForm({ ...form, password: v })}
            autoComplete="new-password"
            error={err('password')}
            describedBy="new-password-hint"
          />
        </Field>
        <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
        <button className="btn btn-primary w-full" type="submit" disabled={busy}>
          {busy ? 'Creating account…' : `Create ${ROLE_LABEL[accountType]} account`}
        </button>
      </form>
      <div className="mt-6 border-t border-line pt-5 text-center">
        <button type="button" className="btn btn-quiet w-full" onClick={() => navigate(path, { replace: true })}>
          Continue as guest
        </button>
      </div>
    </AuthShell>
  );
}

interface MyReview {
  review_id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  menu_item_id: number;
  price_ntd: number;
  dish_name: string;
  stall_name: string;
  market_name: string;
}

export function Account() {
  const { user, ready, logout } = useAuth();
  const navigate = useNavigate();
  const reviews = useApi<{ reviews: MyReview[] }>(user ? `/me/reviews` : null);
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

  return (
    <div className="container-page">
      <PageIntro eyebrow="Your account" title={`Hi, ${user.first_name}`} />
      <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
        <aside className="card self-start p-6">
          <h2 className="text-sm font-bold tracking-[0.12em] uppercase">Profile</h2>
          <dl className="mt-4 space-y-3 text-[0.95rem]">
            <div>
              <dt className="text-muted">Name</dt>
              <dd className="font-semibold">
                {user.first_name} {user.last_name}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Nickname (public)</dt>
              <dd className="font-semibold">{user.nickname}</dd>
            </div>
            <div>
              <dt className="text-muted">Email (private)</dt>
              <dd className="font-semibold break-all">{user.email}</dd>
            </div>
            {user.phone && (
              <div>
                <dt className="text-muted">Phone (private)</dt>
                <dd className="font-semibold">{user.phone}</dd>
              </div>
            )}
            <div>
              <dt className="text-muted">Member since</dt>
              <dd className="font-semibold">{formatDate(user.created_at)}</dd>
            </div>
            <div>
              <dt className="text-muted">Account type</dt>
              <dd className="font-semibold">{ROLE_LABEL[user.role]}</dd>
            </div>
          </dl>
          <div className="mt-6 grid gap-2">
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
            <button className="btn btn-quiet" onClick={signOut}>
              <LogOut size={16} aria-hidden="true" /> Sign out
            </button>
          </div>
          <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
        </aside>

        <section aria-labelledby="my-reviews">
          <h2 id="my-reviews" className="text-3xl">
            My reviews
          </h2>
          {reviews.error ? (
            <ErrorState error={reviews.error} onRetry={reviews.reload} />
          ) : !reviews.data ? (
            <Skeleton className="mt-4 h-40" />
          ) : reviews.data.reviews.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="You haven’t reviewed anything yet"
                action={
                  <Link className="btn btn-primary" to="/explore">
                    Find something to try
                  </Link>
                }
              />
            </div>
          ) : (
            <>
              <p className="mt-1 text-muted">{plural(reviews.data.reviews.length, 'review')}</p>
              <ul className="mt-4 space-y-3">
                {reviews.data.reviews.map((r) => (
                  <li key={r.review_id} className="card flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xl font-bold">
                        {r.dish_name} <span className="font-normal text-muted">at</span> {r.stall_name}
                      </p>
                      <p className="text-sm text-muted">
                        {r.market_name} · {formatNT(r.price_ntd)} · {formatDate(r.created_at)}
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <Stars value={r.rating} />
                        <span className="text-sm font-semibold">{r.rating}/5</span>
                      </div>
                      {r.comment && <p className="mt-1 text-[0.95rem]">{r.comment}</p>}
                    </div>
                    <Link className="btn btn-secondary btn-sm shrink-0" to={`/menu-items/${r.menu_item_id}#review`}>
                      Edit or delete
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
