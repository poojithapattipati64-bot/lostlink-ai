import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Empty, ErrorBox, ItemCard, Notice, Spinner } from '../components/ui.jsx';
import { useLoad } from '../hooks.js';

export default function Dashboard() {
  const { user, setUser } = useAuth();
  const state = useLocation().state;
  const items = useLoad(() => api.items(true));
  const matches = useLoad(() => api.matches(true));
  const [name, setName] = useState(user.displayName);
  const [phone, setPhone] = useState(user.phone || '');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function saveProfile(e) {
    e.preventDefault(); setMsg(''); setErr('');
    try { setUser((await api.updateMe({ displayName: name, phone })).user); setMsg('Profile saved.'); } catch (ex) { setErr(ex.message); }
  }

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Hello, {user.displayName}</h1>
      {state?.reported && <Notice>“{state.reported}” was reported. {state.matchCount ? `${state.matchCount} possible match(es) found.` : 'No matches yet; we will notify you.'}</Notice>}
      <div className="flex flex-wrap gap-3">
        <Link className="btn" to="/report/lost">Report lost item</Link>
        <Link className="btn-ghost" to="/report/found">Report found item</Link>
      </div>
      <section aria-labelledby="mm">
        <h2 id="mm" className="mb-3 text-xl font-bold">My matches</h2>
        {matches.loading ? <Spinner /> : <ErrorBox message={matches.error} onRetry={matches.reload} />}
        {matches.data && (matches.data.matches.length ? (
          <ul className="grid gap-3 md:grid-cols-2">
            {matches.data.matches.map((m) => (
              <li key={m.id} className="card"><Link className="font-semibold underline" to={`/matches/${m.id}`}>{m.lost.name} ↔ {m.found.name}</Link><p className="text-sm text-slate-300">{Math.round(m.score * 100)}% · {m.status.replaceAll('_', ' ')}</p></li>
            ))}
          </ul>
        ) : <Empty>No matches yet.</Empty>)}
      </section>
      <section aria-labelledby="mi">
        <h2 id="mi" className="mb-3 text-xl font-bold">My reports</h2>
        {items.loading ? <Spinner /> : <ErrorBox message={items.error} onRetry={items.reload} />}
        {items.data && (items.data.items.length ? <div className="grid gap-3 md:grid-cols-2">{items.data.items.map((i) => <ItemCard key={i.id} item={i} />)}</div> : <Empty>You have not reported anything yet.</Empty>)}
      </section>
      <section aria-labelledby="pr" className="max-w-md">
        <h2 id="pr" className="mb-3 text-xl font-bold">Profile</h2>
        <form className="card" onSubmit={saveProfile}>
          <ErrorBox message={err} /><Notice>{msg}</Notice>
          <label htmlFor="pn" className="mt-0">Display name</label><input id="pn" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} />
          <label htmlFor="pp">Phone</label><input id="pp" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
          <p className="mt-2 text-sm text-slate-400">{user.email} · {user.role}</p>
          <button className="btn mt-4">Save profile</button>
        </form>
      </section>
    </div>
  );
}
