import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import Logo from '../components/Logo';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';

export default function Login() {
  const { session } = useAuth();
  const loc = useLocation();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'in' | 'up'>(params.get('mode') === 'up' ? 'up' : 'in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [is13, setIs13] = useState(false);
  const [agree, setAgree] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (session) return <Navigate to={(loc.state as { from?: string } | null)?.from || '/'} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (mode === 'up') {
      if (!/^[a-zA-Z0-9_]{3,30}$/.test(username)) return setMsg({ kind: 'error', text: 'Usernames are 3–30 letters, numbers or underscores.' });
      if (!is13) return setMsg({ kind: 'error', text: 'You need to be 13 or older to use OC Studio.' });
      if (!agree) return setMsg({ kind: 'error', text: 'Please agree to the terms and content rules.' });
    }
    setBusy(true);
    const { error } = mode === 'in'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { username } } });
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: error.message });
    if (mode === 'up') setMsg({ kind: 'ok', text: 'Check your email to confirm your account, then sign in.' });
  }

  return (
    <main className="auth">
      <aside className="auth-art" aria-hidden="true">
        <Logo size={48} />
        <p className="display-sm">Your characters, their looks and their worlds, all in one place.</p>
        <div className="auth-swatches"><span /><span /><span /><span /><span /></div>
      </aside>
      <div className="auth-form">
      <h1 className="display-sm">{mode === 'in' ? 'Welcome back' : 'Create your account'}</h1>
      <p className="muted">A home for your original characters, their boards and their people.</p>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={mode === 'in'} onClick={() => setMode('in')}>Sign in</button>
        <button role="tab" aria-selected={mode === 'up'} onClick={() => setMode('up')}>Sign up</button>
      </div>
      <form className="stack" onSubmit={submit}>
        {mode === 'up' && (
          <label className="field">Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </label>
        )}
        <label className="field">Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label className="field">Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8}
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'} required />
        </label>
        {mode === 'up' && (
          <>
            <label className="check"><input type="checkbox" checked={is13} onChange={(e) => setIs13(e.target.checked)} /> I’m 13 or older</label>
            <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I agree to the <Link to="/terms">terms and content rules</Link></label>
          </>
        )}
        {msg && <p className={msg.kind === 'error' ? 'error' : 'ok'} role="status">{msg.text}</p>}
        <button className="btn" disabled={busy}>{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
      </form>
      </div>
    </main>
  );
}
