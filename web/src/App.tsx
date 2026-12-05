import type { ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { configured, supabase } from './lib/supabase';
import Login from './pages/Login';
import Characters from './pages/Characters';
import CharacterEdit from './pages/CharacterEdit';
import CharacterView from './pages/CharacterView';
import Boards from './pages/Boards';
import BoardView from './pages/BoardView';
import Terms from './pages/Terms';
import Landing from './pages/Landing';
import Logo from './components/Logo';

function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <p className="muted pad">Loading…</p>;
  if (!session) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  return <>{children}</>;
}

export default function App() {
  const { session, loading } = useAuth();

  if (!configured) {
    return (
      <main className="page narrow">
        <h1>Almost there</h1>
        <p>
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to <code>.env.local</code> (or to your
          Vercel project settings), then restart. See the README for the steps.
        </p>
      </main>
    );
  }

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand"><Logo /> OC Studio</Link>
        {session && (
          <nav className="nav">
            <NavLink to="/" end>Characters</NavLink>
            <NavLink to="/boards">Boards</NavLink>
          </nav>
        )}
        <div className="spacer" />
        {session ? (
          <button className="btn ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
        ) : (
          <div className="row">
            <Link className="btn ghost" to="/login">Sign in</Link>
            <Link className="btn" to="/login?mode=up">Get started</Link>
          </div>
        )}
      </header>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/" element={loading ? null : session ? <Characters /> : <Landing />} />
        <Route path="/characters/new" element={<RequireAuth><CharacterEdit /></RequireAuth>} />
        <Route path="/characters/:id/edit" element={<RequireAuth><CharacterEdit /></RequireAuth>} />
        {/* Viewing works signed out for public characters and boards, so share links work. */}
        <Route path="/c/:id" element={<CharacterView />} />
        <Route path="/boards" element={<RequireAuth><Boards /></RequireAuth>} />
        <Route path="/b/:id" element={<BoardView />} />
        <Route path="*" element={<main className="page"><h1>Page not found</h1><Link to="/">Go home</Link></main>} />
      </Routes>
      <footer className="footer">
        <span className="brand small-brand"><Logo size={22} /> OC Studio</span>
        <span className="muted">A home for original characters.</span>
        <Link to="/terms">Terms &amp; content rules</Link>
      </footer>
    </>
  );
}
