import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import { useAuth } from './auth.jsx';
import { Spinner } from './components/ui.jsx';
import AdminPage from './pages/Admin.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Home from './pages/Home.jsx';
import MatchDetail from './pages/MatchDetail.jsx';
import Matches from './pages/Matches.jsx';
import Notifications from './pages/Notifications.jsx';
import { RecoveryDetail, RecoveryList } from './pages/Recovery.jsx';
import ReportItem from './pages/ReportItem.jsx';
import Verify from './pages/Verify.jsx';

function Protected({ children, admin }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

function Nav() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [unread, setUnread] = useState(0);
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (user) api.notifications().then((r) => setUnread(r.notifications.filter((n) => !n.read).length)).catch(() => {});
    setOpen(false);
  }, [user, loc.pathname]);
  const link = ({ isActive }) => `rounded px-2 py-1 ${isActive ? 'bg-white/15 font-semibold' : 'hover:bg-white/10'}`;
  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-navy-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between p-3">
        <Link to="/" className="text-lg font-extrabold tracking-tight"><span aria-hidden="true">🔗</span> LostLink <span className="text-accent-400">AI</span></Link>
        <button className="btn-ghost md:hidden" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>Menu</button>
        <nav id="main-nav" aria-label="Main" className={`${open ? 'flex' : 'hidden'} absolute left-0 right-0 top-full flex-col gap-1 bg-navy-950 p-3 md:static md:flex md:flex-row md:items-center md:bg-transparent md:p-0`}>
          {user ? (
            <>
              <NavLink className={link} to="/dashboard">Dashboard</NavLink>
              <NavLink className={link} to="/report/lost">Report lost</NavLink>
              <NavLink className={link} to="/report/found">Report found</NavLink>
              <NavLink className={link} to="/matches">Matches</NavLink>
              <NavLink className={link} to="/recovery">Recovery</NavLink>
              <NavLink className={link} to="/notifications">Notifications{unread > 0 && <span className="ml-1 rounded-full bg-rose-600 px-1.5 text-xs" aria-label={`${unread} unread`}>{unread}</span>}</NavLink>
              {user.role === 'admin' && <NavLink className={link} to="/admin">Admin</NavLink>}
              <button className="btn-ghost" onClick={async () => { await logout(); nav('/'); }}>Sign out</button>
            </>
          ) : (
            <>
              <NavLink className={link} to="/login">Sign in</NavLink>
              <Link className="btn" to="/register">Get started</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2 focus:text-black">Skip to main content</a>
      <Nav />
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl p-4 md:p-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
          <Route path="/report/:type" element={<Protected><ReportItem /></Protected>} />
          <Route path="/matches" element={<Protected><Matches /></Protected>} />
          <Route path="/matches/:id" element={<Protected><MatchDetail /></Protected>} />
          <Route path="/matches/:id/verify" element={<Protected><Verify /></Protected>} />
          <Route path="/notifications" element={<Protected><Notifications /></Protected>} />
          <Route path="/recovery" element={<Protected><RecoveryList /></Protected>} />
          <Route path="/recovery/:id" element={<Protected><RecoveryDetail /></Protected>} />
          <Route path="/admin" element={<Protected admin><AdminPage /></Protected>} />
          <Route path="*" element={<p className="card">Page not found. <Link className="underline" to="/">Go home</Link></p>} />
        </Routes>
      </main>
      <footer className="mx-auto max-w-6xl p-6 text-center text-sm text-slate-400">Powered by Google Gemini · Firebase · Cloud Run</footer>
    </>
  );
}
