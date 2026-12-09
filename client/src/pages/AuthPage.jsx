import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { ErrorBox } from '../components/ui.jsx';

const firebaseMessage = (e) => (e.code ? e.code.replace('auth/', '').replace(/-/g, ' ') : e.message);

export default function AuthPage({ mode }) {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const from = useLocation().state?.from || '/dashboard';
  const [f, setF] = useState({ email: '', password: '', displayName: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const isReg = mode === 'register';
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (isReg) await register(f.email, f.password, f.displayName); else await login(f.email, f.password);
      nav(from, { replace: true });
    } catch (ex) { setErr(firebaseMessage(ex)); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="mb-4 text-3xl font-bold">{isReg ? 'Create your account' : 'Welcome back'}</h1>
      <form onSubmit={submit} className="card" aria-busy={busy}>
        <ErrorBox message={err} />
        {isReg && (<><label htmlFor="name">Full name</label><input id="name" required minLength={2} maxLength={60} autoComplete="name" value={f.displayName} onChange={set('displayName')} /></>)}
        <label htmlFor="email">Email</label>
        <input id="email" type="email" required autoComplete="email" value={f.email} onChange={set('email')} />
        <label htmlFor="pw">Password {isReg && <span className="font-normal text-slate-400">(min 8 characters)</span>}</label>
        <input id="pw" type="password" required minLength={isReg ? 8 : 1} autoComplete={isReg ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} />
        <button className="btn mt-6 w-full" disabled={busy}>{busy ? 'Please wait…' : isReg ? 'Create account' : 'Sign in'}</button>
        <p className="mt-4 text-sm text-slate-300">
          {isReg ? <>Already registered? <Link className="underline" to="/login">Sign in</Link></> : <>New here? <Link className="underline" to="/register">Create an account</Link></>}
        </p>
      </form>
    </div>
  );
}
