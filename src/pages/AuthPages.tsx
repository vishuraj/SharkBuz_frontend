import { FormEvent, ReactNode, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError, errorMessage } from '../api/client';
import { Logo } from '../components/Layout';
import { ErrorBox, Spinner } from '../components/ui';
import { useAuth, useToast } from '../context/AppContext';

function AuthLayout({ children, title, subtitle }: { children: ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="auth">
      <div className="auth-side">
        <h2>Create merch people actually want to wear.</h2>
        <p>Design custom T-shirts and more in minutes. We handle printing, quality checks and delivery — you take the credit.</p>
        <ul className="stack" style={{ paddingLeft: 18, gap: 6 }}>
          <li>No minimum order — print just one</li><li>Smart print-finish recommendations</li><li>Free reprint on misprints</li>
        </ul>
      </div>
      <div className="auth-main">
        <div className="auth-card">
          <div className="mb"><Logo /></div>
          <h1 style={{ fontSize: '1.7rem' }}>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : null);

export function LoginPage() {
  const { login } = useAuth();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [identifier, setId] = useState('');
  const [password, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const u = await login(identifier.trim(), password);
      const staff = u.roles.some((r) => r !== 'CUSTOMER');
      nav(safeNext(params.get('next')) ?? (staff ? '/admin' : '/'), { replace: true });
    } catch (ex) { setErr(errorMessage(ex)); } finally { setBusy(false); }
  };
  const demo = (e: string, p: string) => { setId(e); setPw(p); };
  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue designing and track your orders.">
      <form onSubmit={submit} className="stack">
        <ErrorBox error={err} />
        <div className="field"><label htmlFor="id">Email or mobile</label><input id="id" className="input" autoComplete="username" required value={identifier} onChange={(e) => setId(e.target.value)} /></div>
        <div className="field"><label htmlFor="pw">Password</label><input id="pw" type="password" className="input" autoComplete="current-password" required value={password} onChange={(e) => setPw(e.target.value)} /></div>
        <div className="row between"><span /><Link to="/forgot-password" className="small" style={{ color: 'var(--teal-d)' }}>Forgot password?</Link></div>
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <Spinner /> : 'Sign in'}</button>
        <p className="small center">New to SharkBuz? <Link to={`/register${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`} style={{ color: 'var(--teal-d)', fontWeight: 600 }}>Create an account</Link></p>
        <div className="demo-creds">
          <b>Demo accounts</b> (local sandbox):<br />
          <button type="button" onClick={() => demo('demo@sharkbuz.com', 'Demo@1234')}>Customer</button> ·{' '}
          <button type="button" onClick={() => demo('admin@sharkbuz.com', 'Admin@123')}>Admin</button> ·{' '}
          <button type="button" onClick={() => demo('ops@sharkbuz.com', 'Ops@12345')}>Operations</button> ·{' '}
          <button type="button" onClick={() => demo('support@sharkbuz.com', 'Support@123')}>Support</button> ·{' '}
          <button type="button" onClick={() => demo('partner@printhub.test', 'Partner@123')}>Print partner</button>
        </div>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [f, setF] = useState({ fullName: '', email: '', mobile: '', password: '', acceptTerms: false, marketingConsent: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null); setErrors({});
    try {
      await register(f);
      toast('Welcome to SharkBuz!');
      nav(safeNext(params.get('next')) ?? '/', { replace: true });
    } catch (ex) {
      if (ex instanceof ApiError && ex.fieldErrors) setErrors(ex.fieldErrors);
      setErr(errorMessage(ex));
    } finally { setBusy(false); }
  };
  const input = (k: 'fullName' | 'email' | 'mobile' | 'password', label: string, props: Record<string, unknown>) => (
    <div className="field"><label htmlFor={k}>{label}</label>
      <input id={k} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} />
      {errors[k] && <span className="field-error">{errors[k]}</span>}</div>
  );
  return (
    <AuthLayout title="Create your account" subtitle="Save designs, check out faster and track every order.">
      <form onSubmit={submit} className="stack">
        <ErrorBox error={err} />
        {input('fullName', 'Full name', { required: true, autoComplete: 'name' })}
        {input('email', 'Email', { required: true, type: 'email', autoComplete: 'email' })}
        {input('mobile', 'Mobile (optional)', { inputMode: 'numeric', maxLength: 10, autoComplete: 'tel-national' })}
        {input('password', 'Password', { required: true, type: 'password', minLength: 8, autoComplete: 'new-password' })}
        <span className="tiny muted" style={{ marginTop: -6 }}>At least 8 characters with letters and numbers.</span>
        <label className="check"><input type="checkbox" checked={f.acceptTerms} onChange={(e) => setF({ ...f, acceptTerms: e.target.checked })} />
          <span>I agree to the <Link to="/help#terms" style={{ textDecoration: 'underline' }}>Terms</Link> and <Link to="/help#privacy" style={{ textDecoration: 'underline' }}>Privacy Policy</Link></span></label>
        {errors.acceptTerms && <span className="field-error">{errors.acceptTerms}</span>}
        <label className="check"><input type="checkbox" checked={f.marketingConsent} onChange={(e) => setF({ ...f, marketingConsent: e.target.checked })} /> Send me offers and new product launches (optional)</label>
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <Spinner /> : 'Create account'}</button>
        <p className="small center">Already have an account? <Link to="/login" style={{ color: 'var(--teal-d)', fontWeight: 600 }}>Sign in</Link></p>
      </form>
    </AuthLayout>
  );
}

export function ForgotPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { setMsg((await api.post<{ message: string }>('/auth/forgot-password', { email })).message); }
    catch (ex) { setMsg(errorMessage(ex)); } finally { setBusy(false); }
  };
  return (
    <AuthLayout title="Reset your password" subtitle="Enter your email and we'll send you a reset link.">
      <form onSubmit={submit} className="stack">
        {msg && <div className="alert alert-info">{msg}</div>}
        <div className="field"><label htmlFor="em">Email</label><input id="em" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy ? <Spinner /> : 'Send reset link'}</button>
        <p className="tiny muted">In the local sandbox, the reset link is written to the backend log instead of being emailed.</p>
        <Link to="/login" className="small center">Back to sign in</Link>
      </form>
    </AuthLayout>
  );
}

export function ResetPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await api.post('/auth/reset-password', { token: params.get('token'), newPassword: pw });
      toast('Password updated — please sign in');
      nav('/login');
    } catch (ex) { setErr(errorMessage(ex)); } finally { setBusy(false); }
  };
  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={submit} className="stack">
        <ErrorBox error={err} />
        <div className="field"><label htmlFor="np">New password</label><input id="np" type="password" minLength={8} required className="input" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
        <button className="btn btn-primary btn-lg" disabled={busy || !params.get('token')}>{busy ? <Spinner /> : 'Update password'}</button>
      </form>
    </AuthLayout>
  );
}
