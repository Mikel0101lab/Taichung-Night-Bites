import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { Eye, EyeOff, LogOut } from 'lucide-react';
import { NightStreet } from '../components/Art';
import { EmptyState, ErrorState, Field, PageIntro, Skeleton, Stars, StatusMessage, useSubmitGuard } from '../components/ui';
import type { ApiError } from '../lib/api';
import { safeReturnPath, useAuth } from '../lib/auth';
import { useApi } from '../lib/useApi';
import { formatDate, formatNT, plural } from '../lib/format';

function AuthShell({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="container-page grid gap-10 py-10 lg:grid-cols-[1fr_1.05fr] lg:py-16">
      <div className="relative hidden overflow-hidden rounded-[24px] bg-ink lg:block">
        <NightStreet seed={3} className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
        <p className="absolute right-8 bottom-8 left-8 font-display text-3xl text-paper">Rate the bites you loved, so the next newcomer knows where to queue.</p>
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

function PasswordInput({ id, value, onChange, autoComplete, error, describedBy }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; error?: string; describedBy?: string }) {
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
        className="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-ink"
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
  const { login, user } = useAuth();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = safeReturnPath(sp.get('returnTo'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const guard = useSubmitGuard();

  if (user && !busy) return <Navigate to={returnTo} replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void guard(async () => {
      setBusy(true);
      setError(null);
      try {
        await login(email, password);
        navigate(returnTo, { replace: true });
      } catch (err) {
        setError((err as ApiError).message);
        setBusy(false);
      }
    });
  };

  return (
    <AuthShell
      title="Welcome back"
      intro={
        <>
          New here?{' '}
          <Link className="link" to={`/register${sp.get('returnTo') ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`}>
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <Field id="email" label="Email">
          <input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field id="password" label="Password">
          <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
        </Field>
        <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
        <button className="btn btn-primary w-full" type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}

export function Register() {
  const { register, user } = useAuth();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  const returnTo = safeReturnPath(sp.get('returnTo'));
  const [form, setForm] = useState({ first_name: '', last_name: '', nickname: '', email: '', phone: '', password: '' });
  const [fields, setFields] = useState<Record<string, string[] | undefined>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const guard = useSubmitGuard();

  if (user && !busy) return <Navigate to={returnTo} replace />;
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const err = (k: string) => fields[k]?.[0];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void guard(async () => {
      setBusy(true);
      setError(null);
      setFields({});
      try {
        await register({ ...form, phone: form.phone });
        navigate(returnTo, { replace: true });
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
          <Link className="link" to={`/signin${sp.get('returnTo') ? `?returnTo=${encodeURIComponent(returnTo)}` : ''}`}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          {input('first_name', 'First name', 'text', 'given-name')}
          {input('last_name', 'Last name', 'text', 'family-name')}
        </div>
        {input('nickname', 'Nickname', 'text', 'nickname', 'Shown publicly on your reviews.')}
        {input('email', 'Email', 'email', 'email', 'Never shown publicly.')}
        {input('phone', 'Phone (optional)', 'tel', 'tel')}
        <Field id="new-password" label="Password" error={err('password')} hint="At least 8 characters.">
          <PasswordInput id="new-password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} autoComplete="new-password" error={err('password')} describedBy="new-password-hint" />
        </Field>
        <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
        <button className="btn btn-primary w-full" type="submit" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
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

  if (!ready) return <div className="container-page py-16"><Skeleton className="h-40" /></div>;
  if (!user) return <Navigate to="/signin?returnTo=%2Faccount" replace />;

  const signOut = async () => {
    try {
      await logout();
      navigate('/');
    } catch (e) {
      setError((e as ApiError).message);
    }
  };

  return (
    <div className="container-page">
      <PageIntro eyebrow="Your account" title={`Hi, ${user.first_name}`} />
      <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
        <aside className="card self-start p-6">
          <h2 className="font-sans text-sm font-bold tracking-[0.12em] uppercase">Profile</h2>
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
              <dt className="text-muted">Role</dt>
              <dd className="font-semibold capitalize">{user.role}</dd>
            </div>
          </dl>
          <button className="btn btn-secondary mt-6 w-full" onClick={signOut}>
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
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
                      <p className="font-display text-xl">
                        {r.dish_name} <span className="text-muted">at</span> {r.stall_name}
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
