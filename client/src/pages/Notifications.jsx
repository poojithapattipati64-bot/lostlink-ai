import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Empty, ErrorBox, Spinner, fmtDate } from '../components/ui.jsx';
import { useLoad } from '../hooks.js';

export default function Notifications() {
  const { data, error, loading, reload } = useLoad(() => api.notifications());
  async function read(n) { await api.markRead(n.id).catch(() => {}); reload(); }
  return (
    <div>
      <h1 className="mb-4 text-3xl font-bold">Notifications</h1>
      {loading && <Spinner />}
      <ErrorBox message={error} onRetry={reload} />
      {data && (data.notifications.length ? (
        <ul className="space-y-3">
          {data.notifications.map((n) => (
            <li key={n.id} className={`card ${n.read ? 'opacity-70' : 'border-accent-400/60'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold">{!n.read && <span className="mr-2 text-accent-400" aria-label="Unread">●</span>}{n.title}</h2>
                <span className="text-xs text-slate-400">{fmtDate(n.createdAt)}</span>
              </div>
              <p className="mt-1 text-sm">{n.message}</p>
              <div className="mt-3 flex gap-2">
                {n.link && <Link className="btn" to={n.link} onClick={() => read(n)}>View</Link>}
                {!n.read && <button className="btn-ghost" onClick={() => read(n)}>Mark as read</button>}
              </div>
            </li>
          ))}
        </ul>
      ) : <Empty>You're all caught up.</Empty>)}
    </div>
  );
}
